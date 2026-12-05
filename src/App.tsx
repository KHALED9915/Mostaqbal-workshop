/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  LogOut, 
  MapPin, 
  Mail, 
  Phone, 
  Globe, 
  Lock, 
  ShieldCheck, 
  CheckCircle,
  HelpCircle,
  Trash2,
  FolderPlus,
  UploadCloud,
  X,
  Sparkles,
  RotateCcw,
  FileText,
  User,
  ChevronDown
} from 'lucide-react';
import { Language, DepartmentId, ProjectTypeId, AppState, Project, ProjectDocument, DocumentTypeId } from './types';
import { DEPARTMENTS, PROJECT_TYPES, PROJECTS, generateMockDocuments, getProjectTypesForDepartment } from './data';

// Component Imports
import Logo from './components/Logo';
import LoginScreen from './components/LoginScreen';
import MainDashboard from './components/MainDashboard';
import ProjectTypeScreen from './components/ProjectTypeScreen';
import ProjectsListScreen from './components/ProjectsListScreen';
import ProjectDocumentsScreen from './components/ProjectDocumentsScreen';
import AddProjectScreen from './components/AddProjectScreen';
import Toast from './components/Toast';
import UploadProgressOverlay, { UploadProgressState } from './components/UploadProgressOverlay';
import AISearchScreen from './components/AISearchScreen';
import { db, storage } from './firebase';
import { collection, onSnapshot, doc, setDoc, deleteDoc, updateDoc, writeBatch, getDocs, QuerySnapshot } from 'firebase/firestore';
import { clearOldFileLocalStorage, safeLocalStorageSetItem } from './utils/indexedDB';
import {
  DELETED_PROJECTS_COLLECTION,
  getDeletedProjectIds,
  loadProjectsFromLocalStorage,
  mergeProjectsWithLocal,
  persistProjectsLocally,
  recordDeletedProjectIds,
  removeProjectFromLocalArchive,
  toFirestoreProject
} from './utils/projectStorage';
import { extractTextFromFile, isReadableExtractedText, saveExtractedTextSidecar } from './utils/textExtraction';
import { mapWithConcurrency, uploadFileToStorage, sanitizeStorageFileName } from './utils/uploadHelpers';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: localStorage.getItem('mostaqbal_user_role') || 'unauthenticated',
      email: null,
      emailVerified: null,
      isAnonymous: true,
      tenantId: null,
      providerInfo: []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function saveProjectToCloud(project: Project): Promise<void> {
  const firestoreData = JSON.parse(JSON.stringify(toFirestoreProject(project)));
  await setDoc(doc(db, 'projects', project.id), firestoreData);
  // A live project must not stay hidden behind an old delete tombstone on other devices.
  try {
    await deleteDoc(doc(db, DELETED_PROJECTS_COLLECTION, project.id));
  } catch {
    // Tombstone collection may be missing or blocked; the project document is already saved.
  }
}

async function commitProjectDeletions(projectIds: string[], deletedBy: string): Promise<void> {
  const uniqueIds = [...new Set(projectIds.filter(Boolean))];
  if (uniqueIds.length === 0) return;

  const chunkSize = 250;
  let deletedCount = 0;
  let lastDeleteError: unknown = null;

  for (let i = 0; i < uniqueIds.length; i += chunkSize) {
    const chunk = uniqueIds.slice(i, i + chunkSize);

    // Delete the real project documents first. This is what other devices listen to.
    try {
      const deleteBatch = writeBatch(db);
      chunk.forEach((projectId) => {
        deleteBatch.delete(doc(db, 'projects', projectId));
      });
      await deleteBatch.commit();
      deletedCount += chunk.length;
    } catch (batchErr) {
      console.warn('Batch project delete failed, retrying one by one:', batchErr);
      for (const projectId of chunk) {
        try {
          await deleteDoc(doc(db, 'projects', projectId));
          deletedCount++;
        } catch (deleteErr) {
          lastDeleteError = deleteErr;
          console.warn('Failed to delete project document from Firestore:', deleteErr);
        }
      }
    }

    // Optional tombstones. Never fail the whole clear/delete if this collection is blocked by rules.
    try {
      const tombstoneBatch = writeBatch(db);
      chunk.forEach((projectId) => {
        tombstoneBatch.set(doc(db, DELETED_PROJECTS_COLLECTION, projectId), {
          deletedAt: Date.now(),
          deletedBy: deletedBy.slice(0, 128) || 'user'
        });
      });
      await tombstoneBatch.commit();
    } catch (tombstoneErr) {
      console.warn('Could not write delete tombstones; project documents were still removed:', tombstoneErr);
    }
  }

  if (deletedCount === 0 && lastDeleteError) {
    throw lastDeleteError;
  }
}

export default function App() {
  // Authentication & language states with localStorage persistence for smooth demo
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    const saved = localStorage.getItem('mostaqbal_auth');
    return saved === 'true';
  });
  
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('mostaqbal_lang');
    return (saved as Language) || 'ar';
  });

  // Role state for authorization: 'admin' (can add/edit) vs 'user' (view only)
  const [userRole, setUserRole] = useState<'admin' | 'user'>(() => {
    return (localStorage.getItem('mostaqbal_user_role') as 'admin' | 'user') || 'user';
  });

  const [username, setUsername] = useState<string>(() => {
    return localStorage.getItem('mostaqbal_username') || 'user';
  });

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Dynamic projects list state with local storage persistence
  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = localStorage.getItem('mostaqbal_projects_data');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        // fallback
      }
    }
    return PROJECTS; // initially empty [] from data.ts
  });
  const projectsRef = useRef<Project[]>(projects);
  projectsRef.current = projects;

  // Modal control states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'single' | 'bulk'>('single');

  // Single project form states
  const [formDept, setFormDept] = useState<DepartmentId>('electrical');
  const [formType, setFormType] = useState<ProjectTypeId>('schools');
  const [formYear, setFormYear] = useState<number>(2026);
  const [formNameAr, setFormNameAr] = useState('');
  const [formNameEn, setFormNameEn] = useState('');
  const [formClientAr, setFormClientAr] = useState('');
  const [formClientEn, setFormClientEn] = useState('');
  const [formValueAr, setFormValueAr] = useState('');
  const [formValueEn, setFormValueEn] = useState('');
  const [formDescAr, setFormDescAr] = useState('');
  const [formDescEn, setFormDescEn] = useState('');

  // Bulk JSON import states
  const [bulkJson, setBulkJson] = useState('');

  // Navigation states
  const [currentScreen, setCurrentScreen] = useState<AppState['currentScreen']>(() => {
    const savedScreen = localStorage.getItem('mostaqbal_screen');
    return (savedScreen as AppState['currentScreen']) || 'dashboard';
  });
  
  const [selectedDeptId, setSelectedDeptId] = useState<DepartmentId | null>(() => {
    return (localStorage.getItem('mostaqbal_dept') as DepartmentId) || null;
  });
  
  const [selectedTypeId, setSelectedTypeId] = useState<ProjectTypeId | null>(() => {
    return (localStorage.getItem('mostaqbal_type') as ProjectTypeId) || null;
  });
  
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(() => {
    return localStorage.getItem('mostaqbal_project') || null;
  });

  // Toast notification state
  const [toastMessage, setToastMessage] = useState<string>('');
  const [toastVisible, setToastVisible] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressState | null>(null);

  // Run legacy cleanup on startup to free up localStorage quota
  useEffect(() => {
    clearOldFileLocalStorage();
  }, []);

  // Sync state to local storage to maintain session during development refreshes
  useEffect(() => {
    safeLocalStorageSetItem('mostaqbal_auth', isAuthenticated.toString());
    safeLocalStorageSetItem('mostaqbal_lang', lang);
    safeLocalStorageSetItem('mostaqbal_screen', currentScreen);
    safeLocalStorageSetItem('mostaqbal_dept', selectedDeptId || '');
    safeLocalStorageSetItem('mostaqbal_type', selectedTypeId || '');
    safeLocalStorageSetItem('mostaqbal_project', selectedProjectId || '');
    safeLocalStorageSetItem('mostaqbal_user_role', userRole);
    safeLocalStorageSetItem('mostaqbal_username', username);
  }, [isAuthenticated, lang, currentScreen, selectedDeptId, selectedTypeId, selectedProjectId, userRole, username]);

  useEffect(() => {
    if (!userMenuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [userMenuOpen]);

  // Guard the "addProject" screen - only Admins can access
  useEffect(() => {
    if (isAuthenticated && currentScreen === 'addProject' && userRole !== 'admin') {
      setCurrentScreen('dashboard');
      if (lang === 'ar') {
        setToastMessage('هذه الصلاحية متاحة للمسؤول فقط');
      } else {
        setToastMessage('This action is available to the admin only');
      }
      setToastVisible(true);
    }
  }, [isAuthenticated, currentScreen, userRole, lang]);

  // Sync projects collection in real-time with Firebase Firestore (and auto-seed if empty)
  useEffect(() => {
    const firestoreProjectsRef: { current: Project[] | null } = { current: null };
    const remoteDeletedIdsRef = { current: new Set<string>() };
    let projectsReady = false;

    const applyCloudArchive = (cloudIsSourceOfTruth = false) => {
      if (!projectsReady || firestoreProjectsRef.current === null) return;

      recordDeletedProjectIds(remoteDeletedIdsRef.current);

      const storedProjects = loadProjectsFromLocalStorage();
      const localById = new Map<string, Project>();
      storedProjects.forEach((project) => localById.set(project.id, project));
      projectsRef.current.forEach((project) => localById.set(project.id, project));
      const firestoreProjects = firestoreProjectsRef.current;
      const merged = mergeProjectsWithLocal(
        firestoreProjects,
        [...localById.values()],
        remoteDeletedIdsRef.current,
        { cloudIsSourceOfTruth }
      );
      setProjects(merged);
      persistProjectsLocally(merged);

      setSelectedProjectId((current) => {
        if (current && !merged.some((project) => project.id === current)) {
          setCurrentScreen((screen) => (screen === 'projectDocuments' ? 'projectsList' : screen));
          return null;
        }
        return current;
      });

      // Seed only on a truly empty archive (no cloud projects, no tombstones, no local data)
      if (
        firestoreProjects.length === 0 &&
        remoteDeletedIdsRef.current.size === 0 &&
        merged.length === 0 &&
        PROJECTS &&
        PROJECTS.length > 0
      ) {
        const seedDatabase = async () => {
          try {
            for (const p of PROJECTS) {
              await saveProjectToCloud(p);
            }
          } catch (e) {
            console.error('Failed to seed firestore database:', e);
          }
        };
        seedDatabase();
      }
    };

    const ingestProjectSnapshot = (snapshot: QuerySnapshot) => {
      const projs: Project[] = [];
      snapshot.forEach((projectDoc) => {
        const data = projectDoc.data() as Project & { deleted?: boolean };
        const id = data.id || projectDoc.id;
        if (data.deleted) {
          remoteDeletedIdsRef.current.add(id);
          return;
        }
        projs.push({
          ...data,
          id
        });
      });
      firestoreProjectsRef.current = projs;
      projectsReady = true;
      applyCloudArchive(true);
    };

    const loadProjectsFromServer = () => {
      void getDocs(collection(db, 'projects'))
        .then((snapshot) => ingestProjectSnapshot(snapshot))
        .catch((error) => {
          console.warn('Firestore getDocs fallback failed, using localStorage projects database:', error);
        });
    };

    const unsubProjects = onSnapshot(collection(db, 'projects'), (snapshot) => {
      ingestProjectSnapshot(snapshot);
    }, (error) => {
      console.warn('Firestore subscription failed, trying one-time fetch:', error);
      loadProjectsFromServer();
    });

    const unsubDeleted = onSnapshot(collection(db, DELETED_PROJECTS_COLLECTION), (snapshot) => {
      const ids = new Set<string>();
      snapshot.forEach((deletedDoc) => ids.add(deletedDoc.id));
      remoteDeletedIdsRef.current = ids;
      applyCloudArchive(projectsReady);
    }, (error) => {
      console.warn('Failed to subscribe to deleted projects; deletions may stay device-local:', error);
    });

    const fallbackTimer = window.setTimeout(() => {
      if (projectsReady) return;
      loadProjectsFromServer();
    }, 2500);

    const refreshFromCloud = () => {
      loadProjectsFromServer();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshFromCloud();
    };
    window.addEventListener('focus', refreshFromCloud);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('focus', refreshFromCloud);
      document.removeEventListener('visibilitychange', onVisibility);
      unsubProjects();
      unsubDeleted();
    };
  }, []);

  // Push previously local-only deletions to Firestore so other devices can apply them
  useEffect(() => {
    const localDeleted = getDeletedProjectIds();
    if (localDeleted.length === 0) return;

    const deletedBy = localStorage.getItem('mostaqbal_username') || 'user';
    commitProjectDeletions(localDeleted, deletedBy).catch((error) => {
      console.warn('Failed to sync local deletions to Firestore:', error);
    });
  }, []);

  // Handle language toggle
  const handleLangToggle = () => {
    setLang(prev => (prev === 'ar' ? 'en' : 'ar'));
  };

  // Handle login success
  const handleLoginSuccess = (role: 'admin' | 'user', loginUsername: string) => {
    setIsAuthenticated(true);
    setUserRole(role);
    setUsername(loginUsername);
    setCurrentScreen('dashboard');
  };

  // Handle logout
  const handleLogout = () => {
    // Clear state
    setIsAuthenticated(false);
    setUserRole('user');
    setUsername('user');
    setUserMenuOpen(false);
    setCurrentScreen('dashboard');
    setSelectedDeptId(null);
    setSelectedTypeId(null);
    setSelectedProjectId(null);
    
    // Clear storage
    localStorage.removeItem('mostaqbal_auth');
    localStorage.removeItem('mostaqbal_dept');
    localStorage.removeItem('mostaqbal_type');
    localStorage.removeItem('mostaqbal_project');
    localStorage.removeItem('mostaqbal_user_role');
    localStorage.removeItem('mostaqbal_username');
  };

  // Trigger custom download toast
  const triggerDownloadToast = (docName: string) => {
    if (lang === 'ar') {
      setToastMessage(`سيتم التحميل: جارٍ تحضير ملف "${docName}"...`);
    } else {
      setToastMessage(`Download starting: Preparing file "${docName}"...`);
    }
    setToastVisible(true);
  };

  // Core navigation handlers
  const handleSelectDepartment = (deptId: DepartmentId) => {
    setSelectedDeptId(deptId);
    setSelectedTypeId(null);
    setCurrentScreen('projectTypes');
  };

  const handleSelectProjectType = (typeId: ProjectTypeId) => {
    setSelectedTypeId(typeId);
    setCurrentScreen('projectsList');
  };

  const handleSelectProject = (projectId: string) => {
    setSelectedProjectId(projectId);
    setCurrentScreen('projectDocuments');
  };

  // Administrative handlers
  const handleDeleteProject = async (projectId: string) => {
    // Remove locally first so the project list updates immediately and merge logic won't restore it
    setProjects(prev => removeProjectFromLocalArchive(prev, projectId));
    setCurrentScreen('projectsList');
    setSelectedProjectId(null);

    try {
      await commitProjectDeletions([projectId], username);
      if (lang === 'ar') {
        setToastMessage('تم حذف المشروع بنجاح من الأرشيف.');
      } else {
        setToastMessage('Project successfully deleted from archive.');
      }
    } catch (e: unknown) {
      console.warn('Failed to sync project deletion to Firestore:', e);
      if (lang === 'ar') {
        setToastMessage('تم حذف المشروع من هذا الجهاز فقط. تعذر المزامنة مع بقية الأجهزة.');
      } else {
        setToastMessage('Project removed on this device only. Could not sync the deletion to other devices.');
      }
    }
    setToastVisible(true);
  };

  const handleAddDocument = async (projectId: string, docMeta: ProjectDocument, file: File) => {
    try {
      setUploadProgress({
        completed: 0,
        total: 1,
        currentFile: file.name
      });

      const safeName = sanitizeStorageFileName(file.name);
      const storagePath = `projects/${projectId}/${docMeta.type}/${Date.now()}_${safeName}`;
      const { fileUrl: downloadUrl, success } = await uploadFileToStorage(
        storage,
        storagePath,
        file,
        (filePercent) => {
          setUploadProgress({
            completed: 0,
            total: 1,
            currentFile: file.name,
            filePercent
          });
        }
      );

      const extractedText = await extractTextFromFile(file, file.name);
      const readableText = isReadableExtractedText(extractedText) ? extractedText : '';
      if (readableText) {
        void saveExtractedTextSidecar(storagePath, readableText).catch((err) => {
          console.warn('Failed to save extracted text for other devices:', err);
        });
      }

      const completeDoc: ProjectDocument = {
        ...docMeta,
        fileUrl: success ? downloadUrl : '',
        extractedText: readableText,
        indexed: Boolean(readableText)
      };

      let updatedProjectDocs: ProjectDocument[] = [];

      setProjects(prev => {
        const updated = prev.map(p => {
          if (p.id === projectId) {
            updatedProjectDocs = [completeDoc, ...(p.documents || [])];
            return {
              ...p,
              documents: updatedProjectDocs
            };
          }
          return p;
        });
        persistProjectsLocally(updated);
        return updated;
      });

      try {
        if (updatedProjectDocs.length > 0) {
          const projectRef = doc(db, 'projects', projectId);
          const firestoreDocs = updatedProjectDocs.map(({ extractedText: _text, extractionError, indexed, ...rest }) => rest);
          await updateDoc(projectRef, {
            documents: firestoreDocs
          });
        }
      } catch (firestoreErr) {
        console.warn('Firestore updateDoc failed, document saved locally only:', firestoreErr);
      }

      if (!downloadUrl) {
        setToastMessage(
          lang === 'ar'
            ? `تم حفظ "${completeDoc.titleAr}" محلياً فقط — فشل الرفع السحابي (لن يتمكن الآخرون من تنزيله).`
            : `"${completeDoc.titleEn}" saved locally only — cloud upload failed (others cannot download it).`
        );
      } else if (lang === 'ar') {
        setToastMessage(`تمت إضافة وأرشفة المخطط/المستند "${completeDoc.titleAr}" بنجاح!`);
      } else {
        setToastMessage(`Blueprint/document "${completeDoc.titleEn}" successfully archived!`);
      }
      setToastVisible(true);
      setUploadProgress(null);
    } catch (err: any) {
      console.error(err);
      const completeDoc: ProjectDocument = {
        ...docMeta,
        fileUrl: '',
        extractedText: ''
      };
      setProjects(prev => {
        const updated = prev.map(p => {
          if (p.id === projectId) {
            return {
              ...p,
              documents: [completeDoc, ...(p.documents || [])]
            };
          }
          return p;
        });
        persistProjectsLocally(updated);
        return updated;
      });
      if (lang === 'ar') {
        setToastMessage(`تمت إضافة المستند "${completeDoc.titleAr}" محلياً.`);
      } else {
        setToastMessage(`Document "${completeDoc.titleEn}" added locally.`);
      }
      setToastVisible(true);
      setUploadProgress(null);
    }
  };

  const handleSaveNewProject = async (newProject: Project, filesToUpload: { category: DocumentTypeId; file: File; docId: string }[]) => {
    const perFileTimeoutMs = 60000;
    const totalFiles = filesToUpload.length;

    const initialDocs: ProjectDocument[] = totalFiles > 0
      ? filesToUpload.map((item) => {
          const originalDocMeta = newProject.documents.find(d => d.id === item.docId);
          return {
            id: item.docId,
            type: item.category,
            titleAr: originalDocMeta?.titleAr || item.file.name,
            titleEn: originalDocMeta?.titleEn || item.file.name,
            fileName: item.file.name,
            fileSize: originalDocMeta?.fileSize || `${(item.file.size / 1024).toFixed(1)} KB`,
            fileUrl: '',
            extractedText: '',
            indexed: false
          };
        })
      : newProject.documents;

    const completeProject: Project = {
      ...newProject,
      documents: initialDocs
    };

    const upsertLocalProject = (projectToSave: Project) => {
      setProjects(prev => {
        const updated = [projectToSave, ...prev.filter(p => p.id !== projectToSave.id)];
        persistProjectsLocally(updated);
        return updated;
      });
    };

    const finishAndOpenProject = async (projectToSave: Project, cloudOk: boolean) => {
      upsertLocalProject(projectToSave);
      setSelectedDeptId(projectToSave.departmentId);
      setSelectedTypeId(projectToSave.projectTypeId);
      setSelectedProjectId(projectToSave.id);
      setCurrentScreen('projectDocuments');
      setUploadProgress(null);

      if (cloudOk) {
        setToastMessage(
          lang === 'ar'
            ? `تمت أرشفة "${projectToSave.nameAr}" بنجاح على كل الأجهزة.`
            : `"${projectToSave.nameEn}" archived successfully on all devices.`
        );
      } else {
        setToastMessage(
          lang === 'ar'
            ? `تم حفظ "${projectToSave.nameAr}" على هذا الجهاز فقط. تعذر المزامنة السحابية.`
            : `"${projectToSave.nameEn}" saved on this device only. Cloud sync failed.`
        );
      }
      setToastVisible(true);
    };

    const runBackgroundExtraction = (archivedProject: Project) => {
      void (async () => {
        const withTimeout = async <T,>(promise: Promise<T>, ms: number, fallbackValue: T): Promise<T> => {
          let timeoutId: ReturnType<typeof setTimeout> | undefined;
          const timeoutPromise = new Promise<T>((resolve) => {
            timeoutId = setTimeout(() => resolve(fallbackValue), ms);
          });
          try {
            const result = await Promise.race([promise, timeoutPromise]);
            if (timeoutId) clearTimeout(timeoutId);
            return result;
          } catch (err) {
            if (timeoutId) clearTimeout(timeoutId);
            throw err;
          }
        };

        try {
          const enrichedDocs = await Promise.all(
            archivedProject.documents.map(async (doc, index) => {
              const item = filesToUpload[index];
              if (!item) return doc;
              const extractedText = await withTimeout(
                extractTextFromFile(item.file, item.file.name),
                perFileTimeoutMs,
                ''
              );
              const readableText = isReadableExtractedText(extractedText) ? extractedText : '';
              if (readableText && doc.fileUrl) {
                const marker = '/api/files/';
                const idx = doc.fileUrl.indexOf(marker);
                if (idx >= 0) {
                  const storagePath = doc.fileUrl
                    .slice(idx + marker.length)
                    .split('?')[0]
                    .split('/')
                    .filter(Boolean)
                    .map((part) => decodeURIComponent(part))
                    .join('/');
                  void saveExtractedTextSidecar(storagePath, readableText).catch((err) => {
                    console.warn('Failed to save extracted text for other devices:', err);
                  });
                }
              }
              return {
                ...doc,
                extractedText: readableText,
                indexed: readableText.length > 0
              };
            })
          );

          setProjects(prev => {
            const updated = prev.map(p =>
              p.id === completeProject.id ? { ...p, documents: enrichedDocs } : p
            );
            persistProjectsLocally(updated);
            return updated;
          });
        } catch (bgErr) {
          console.warn('Background text extraction failed:', bgErr);
        }
      })();
    };

    // Publish the project to Firestore first so other devices see it even if Storage uploads fail.
    let cloudSaved = false;
    try {
      await saveProjectToCloud(completeProject);
      cloudSaved = true;
    } catch (firestoreErr) {
      console.warn('Firestore setDoc failed, project kept in local state only:', firestoreErr);
    }
    upsertLocalProject(completeProject);

    if (totalFiles === 0) {
      await finishAndOpenProject(completeProject, cloudSaved);
      return;
    }

    setUploadProgress({
      completed: 0,
      total: totalFiles,
      currentFile: filesToUpload[0]?.file.name,
      projectName: lang === 'ar' ? completeProject.nameAr : completeProject.nameEn
    });

    const documents: ProjectDocument[] = initialDocs.map((doc) => ({ ...doc }));

    try {
      const uploadResults = await mapWithConcurrency(
        filesToUpload,
        1,
        async (item, index) => {
          setUploadProgress({
            completed: index,
            total: totalFiles,
            currentFile: item.file.name,
            projectName: lang === 'ar' ? completeProject.nameAr : completeProject.nameEn
          });

          const safeName = sanitizeStorageFileName(item.file.name);
          const storagePath = `projects/${newProject.id}/${item.category}/${Date.now()}_${safeName}`;
          const { fileUrl, success } = await uploadFileToStorage(
            storage,
            storagePath,
            item.file,
            (filePercent) => {
              setUploadProgress({
                completed: index,
                total: totalFiles,
                currentFile: item.file.name,
                projectName: lang === 'ar' ? completeProject.nameAr : completeProject.nameEn,
                filePercent
              });
            }
          );

          if (success && fileUrl) {
            const docIndex = documents.findIndex((doc) => doc.id === item.docId);
            if (docIndex >= 0) {
              documents[docIndex] = { ...documents[docIndex], fileUrl };
            }
          }

          setUploadProgress({
            completed: index + 1,
            total: totalFiles,
            currentFile: item.file.name,
            projectName: lang === 'ar' ? completeProject.nameAr : completeProject.nameEn
          });

          return { item, fileUrl, success: Boolean(success && fileUrl) };
        }
      );

      const uploadedCount = uploadResults.filter(r => r.success && r.fileUrl).length;
      const failedCount = uploadResults.filter(r => !r.success || !r.fileUrl).length;
      const archivedProject: Project = {
        ...completeProject,
        documents: documents.map((doc) => ({ ...doc }))
      };

      try {
        await saveProjectToCloud(archivedProject);
        cloudSaved = true;
      } catch (firestoreErr) {
        console.warn('Firestore setDoc failed after uploads:', firestoreErr);
      }

      await finishAndOpenProject(archivedProject, cloudSaved);

      if (failedCount > 0) {
        setToastMessage(
          uploadedCount > 0
            ? (lang === 'ar'
              ? `تم حفظ المشروع. رُفع ${uploadedCount} ملف، وفشل ${failedCount}. أعد رفع الملفات الفاشلة.`
              : `Project saved. ${uploadedCount} uploaded, ${failedCount} failed. Please re-upload the failed files.`)
            : (lang === 'ar'
              ? `تم حفظ المشروع لكن فشل رفع الملفات. أعد رفعها من صفحة المشروع.`
              : `Project saved but file upload failed. Re-upload them from the project page.`)
        );
        setToastVisible(true);
      }

      if (uploadedCount > 0) {
        runBackgroundExtraction(archivedProject);
      }
    } catch (err) {
      console.error('File upload failed after project was saved:', err);
      await finishAndOpenProject(completeProject, cloudSaved);
      setToastMessage(
        lang === 'ar'
          ? `تم حفظ المشروع، لكن فشل رفع الملفات. أعد رفعها من صفحة المشروع.`
          : `Project saved, but file upload failed. Re-upload them from the project page.`
      );
      setToastVisible(true);
    }
  };

  const handleAddProjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNameAr.trim() || !formNameEn.trim()) {
      alert(lang === 'ar' ? 'الرجاء إدخال اسم المشروع باللغتين العربية والإنجليزية.' : 'Please enter the project name in both Arabic and English.');
      return;
    }

    const newId = `proj_${Date.now()}`;
    const newProject: Project = {
      id: newId,
      departmentId: formDept,
      projectTypeId: formType,
      year: Number(formYear) || 2026,
      nameAr: formNameAr.trim(),
      nameEn: formNameEn.trim(),
      clientAr: formClientAr.trim() || (lang === 'ar' ? 'غير محدد' : 'N/A'),
      clientEn: formClientEn.trim() || 'N/A',
      valueAr: formValueAr.trim() || (lang === 'ar' ? 'غير محدد' : 'N/A'),
      valueEn: formValueEn.trim() || 'N/A',
      descriptionAr: formDescAr.trim() || '',
      descriptionEn: formDescEn.trim() || '',
      documents: generateMockDocuments(newId)
    };

    setProjects(prev => [newProject, ...prev]);
    setIsAddModalOpen(false);

    // Reset Form
    setFormNameAr('');
    setFormNameEn('');
    setFormClientAr('');
    setFormClientEn('');
    setFormValueAr('');
    setFormValueEn('');
    setFormDescAr('');
    setFormDescEn('');

    if (lang === 'ar') {
      setToastMessage('تمت إضافة المشروع الجديد بنجاح للأرشيف!');
    } else {
      setToastMessage('New project successfully added to the archive!');
    }
    setToastVisible(true);
  };

  const handleBulkImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = JSON.parse(bulkJson);
      if (!Array.isArray(parsed)) {
        alert(lang === 'ar' ? 'يجب أن يكون ملف الـ JSON عبارة عن مصفوفة مشاريع.' : 'JSON content must be an array of projects.');
        return;
      }

      const validated: Project[] = parsed.map((item: any, i: number) => {
        const id = item.id || `proj_${Date.now()}_${i}`;
        return {
          id,
          departmentId: item.departmentId || 'electrical',
          projectTypeId: item.projectTypeId || 'schools',
          year: Number(item.year) || 2026,
          nameAr: item.nameAr || `مشروع غير مسمى ${i + 1}`,
          nameEn: item.nameEn || `Unnamed Project ${i + 1}`,
          clientAr: item.clientAr || 'غير محدد',
          clientEn: item.clientEn || 'N/A',
          valueAr: item.valueAr || 'غير محدد',
          valueEn: item.valueEn || 'N/A',
          descriptionAr: item.descriptionAr || '',
          descriptionEn: item.descriptionEn || '',
          documents: Array.isArray(item.documents) ? item.documents : generateMockDocuments(id)
        };
      });

      setProjects(prev => [...validated, ...prev]);
      setIsAddModalOpen(false);
      setBulkJson('');

      if (lang === 'ar') {
        setToastMessage(`تم استيراد ${validated.length} مشروع بنجاح للأرشيف!`);
      } else {
        setToastMessage(`Successfully imported ${validated.length} projects to the archive!`);
      }
      setToastVisible(true);
    } catch (err: any) {
      alert(lang === 'ar' ? `خطأ في صيغة الـ JSON: ${err.message}` : `Invalid JSON format: ${err.message}`);
    }
  };

  const handleSeedData = () => {
    const seed: Project[] = [
      // {
      //   id: 'seed_elec_1',
      //   departmentId: 'electrical',
      //   projectTypeId: 'schools',
      //   year: 2025,
      //   nameAr: 'نظام الطاقة البديلة والإنارة الموفرة - مبنى المدارس الوطنية',
      //   nameEn: 'Alternative Power & Efficient Lighting - National Schools Campus',
      //   clientAr: 'مدارس المستقبل الأهلية',
      //   clientEn: 'Future National Schools Co.',
      //   valueAr: '٣٥٠,٠٠٠ دينار أردني',
      //   valueEn: '350,000 JOD',
      //   descriptionAr: 'دراسة وتصميم أنظمة طاقة شمسية كهروضوئية متكاملة لربطها بالشبكة مع تحسين الإنارة الداخلية بالاعتماد على مصابيح LED عالية الكفاءة وحساسات الحركة.',
      //   descriptionEn: 'Engineering of on-grid solar photovoltaic systems combined with daylight-integrated smart LED solutions to minimize carbon footprint.',
      //   documents: generateMockDocuments('seed_elec_1')
      // },
      // {
      //   id: 'seed_mech_1',
      //   departmentId: 'mechanical',
      //   projectTypeId: 'hospitals',
      //   year: 2024,
      //   nameAr: 'أنظمة التكييف والتهوية لغرف العمليات وعنابر العزل - مستشفى الأركان الدولي',
      //   nameEn: 'Specialized HVAC & Medical Air Exchange - Al-Arkan International Hospital',
      //   clientAr: 'شركة الشفاء للاستثمارات الطبية',
      //   clientEn: 'Al-Shifa Healthcare Investment Co.',
      //   valueAr: '١,٢٠٠,٠٠٠ دينار أردني',
      //   valueEn: '1,200,000 JOD',
      //   descriptionAr: 'تصميم شبكات تكييف الهواء متغيرة التدفق ومحطات سحب وضخ الهواء بمرشحات HEPA المتطورة لتلبية شروط الضغط التفاضلي لغرف العزل.',
      //   descriptionEn: 'Design of specialized positive and negative pressure HVAC systems equipped with medical-grade HEPA filters for infectious disease wards.',
      //   documents: generateMockDocuments('seed_mech_1')
      // },
      // {
      //   id: 'seed_arch_1',
      //   departmentId: 'architectural',
      //   projectTypeId: 'residential',
      //   year: 2026,
      //   nameAr: 'التصميم البيئي وتنسيق الموقع العام - فلل تل عمان الفاخرة',
      //   nameEn: 'Bioclimatic Design & Sustainable Landscaping - Amman Hills Luxury Villas',
      //   clientAr: 'الشركة العربية للتنمية والتشييد العقاري',
      //   clientEn: 'Arabian Property Developers & Construction Group',
      //   valueAr: '٩٥٠,٠٠٠ دينار أردني',
      //   valueEn: '950,000 JOD',
      //   descriptionAr: 'واجهات مستوحات من الحجر الأردني التقليدي مع زجاج ثلاثي العزل وملاقف هواء طبيعية لتحقيق الكفاءة الحرارية التامة.',
      //   descriptionEn: 'Architectural envelope utilizing native materials and dynamic solar shading to deliver exceptional indoor comfort with minimal HVAC reliance.',
      //   documents: generateMockDocuments('seed_arch_1')
      // },
      // {
      //   id: 'seed_water_1',
      //   departmentId: 'water',
      //   projectTypeId: 'commercial',
      //   year: 2024,
      //   nameAr: 'نظام الحصاد المائي ومحطة معالجة المياه الرمادية - بوليفارد العبدلي الجديد',
      //   nameEn: 'Rainwater Harvesting & Greywater Reclamation - Abdali Commercial Zone',
      //   clientAr: 'سلطة المياه والري والعبدلي للاستثمار',
      //   clientEn: 'Abdali Joint Urban Development Co.',
      //   valueAr: '٦٨٠,٠٠٠ دينار أردني',
      //   valueEn: '680,000 JOD',
      //   descriptionAr: 'تصميم قنوات تجميع مياه الأمطار وخزانات الترشيح الرملي لإعادة استخدام المياه المعالجة في ري المساحات الخضراء المغذية للمشروع.',
      //   descriptionEn: 'Potable water optimization and wastewater reuse plans integrating centralized biological filtration and disinfection networks.',
      //   documents: generateMockDocuments('seed_water_1')
      // },
      // {
      //   id: 'seed_struc_1',
      //   departmentId: 'structural',
      //   projectTypeId: 'commercial',
      //   year: 2025,
      //   nameAr: 'التصميم المقاوم للزلازل والبحور الواسعة - مركز المؤتمرات الجديد',
      //   nameEn: 'Seismic Structural Framework & Large Span Design - New Convention Hall',
      //   clientAr: 'وزارة الأشغال العامة والإسكان',
      //   clientEn: 'Ministry of Public Works and Housing',
      //   valueAr: '٢,٤٠٠,٠٠٠ دينار أردني',
      //   valueEn: '2,400,000 JOD',
      //   descriptionAr: 'تصميم هيكل خرساني ومعدني مركب ذو بحور واسعة تزيد عن 38 متراً خالية من الأعمدة مع تدقيق متقدم ضد الهزات الأرضية.',
      //   descriptionEn: 'Advanced finite element structural modeling of composite concrete-steel long-span systems resilient to dynamic seismic activities.',
      //   documents: generateMockDocuments('seed_struc_1')
      // }
    ];

    setProjects(seed);
    if (lang === 'ar') {
      setToastMessage('تم استيراد المشاريع النموذجية المحدودة لتوضيح كيفية عرض الأرشيف.');
    } else {
      setToastMessage('Imported limited sample projects to demonstrate the archive layout.');
    }
    setToastVisible(true);
  };

  const handleClearAllProjects = async () => {
    if (!confirm(lang === 'ar' ? 'هل أنت متأكد من مسح كافة المشاريع من الأرشيف؟' : 'Are you sure you want to clear all projects from the archive?')) {
      return;
    }

    const localIds = projects.map((project) => project.id);
    recordDeletedProjectIds(localIds);
    setProjects([]);
    persistProjectsLocally([]);
    setSelectedProjectId(null);
    setCurrentScreen('dashboard');

    try {
      const cloudIds: string[] = [];
      try {
        const snapshot = await getDocs(collection(db, 'projects'));
        snapshot.forEach((projectDoc) => cloudIds.push(projectDoc.id));
      } catch (listErr) {
        console.warn('Could not list cloud projects while clearing archive:', listErr);
      }

      const ids = [...new Set([...localIds, ...cloudIds])];
      recordDeletedProjectIds(ids);
      await commitProjectDeletions(ids, username);

      if (lang === 'ar') {
        setToastMessage('تم تفريغ الأرشيف بالكامل على كل الأجهزة.');
      } else {
        setToastMessage('Archive cleared on all devices.');
      }
    } catch (e) {
      console.warn('Failed to clear all projects from Firestore:', e);
      if (lang === 'ar') {
        setToastMessage('تم تفريغ الأرشيف على هذا الجهاز فقط. تعذر المزامنة مع بقية الأجهزة.');
      } else {
        setToastMessage('Archive cleared on this device only. Could not sync the deletion to other devices.');
      }
    }
    setToastVisible(true);
  };

  // Find entity helper references
  const currentDept = DEPARTMENTS.find(d => d.id === selectedDeptId);
  const currentType = PROJECT_TYPES.find(t => t.id === selectedTypeId);
  const currentProject = projects.find(p => p.id === selectedProjectId);

  // Render Login flow if unauthenticated
  if (!isAuthenticated) {
    return (
      <>
        <LoginScreen 
          onLoginSuccess={handleLoginSuccess} 
          lang={lang} 
          onLangToggle={handleLangToggle} 
        />
        <Toast 
          message={toastMessage} 
          isVisible={toastVisible} 
          onClose={() => setToastVisible(false)} 
          lang={lang} 
        />
      </>
    );
  }

  return (
    <div 
      className="min-h-screen bg-brand-bg text-brand-gray flex flex-col justify-between"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      id="app_root_layout"
    >
      {/* ========================================================
          1. HEADER (Logo + Language Toggle + Logout button)
          ======================================================== */}
      <header
        className="w-full sticky top-0 z-40 border-b border-brand-primary/12 bg-gradient-to-r from-[#eef4ee] via-[#f8fbf8] to-[#eef4ee] shadow-[0_2px_20px_rgba(39,125,56,0.07)]"
        id="app_header"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[5.25rem] flex items-center justify-between gap-4" id="header_container">

          <div className="cursor-pointer shrink-0" onClick={() => setCurrentScreen('dashboard')} id="header_logo_area">
            <Logo size="md" lang={lang} />
          </div>

          <div className="flex items-center gap-3" id="header_action_group">
            {/* Ask AI — kept outside the user menu */}
            <button
              onClick={() => setCurrentScreen('aiSearch')}
              className={`flex items-center gap-2 px-4 py-4.5 rounded-xl text-xs font-extrabold transition-all duration-200 cursor-pointer shadow-sm hover:-translate-y-0.5 ${
                currentScreen === 'aiSearch'
                  ? 'bg-brand-dark-green text-white shadow-brand-primary/25 shadow-md'
                  : 'bg-gradient-to-r from-brand-primary to-brand-dark-green text-white hover:shadow-md hover:shadow-brand-primary/20'
              }`}
              id="header_ai_search_btn"
              title={lang === 'ar' ? 'مساعد البحث الذكي بالذكاء الاصطناعي' : 'AI Semantic Search Assistant'}
            >
              <Sparkles className={`w-4 h-4 ${currentScreen === 'aiSearch' ? 'text-white' : 'text-white/90'}`} />
              <span className="hidden sm:inline">{lang === 'ar' ? 'اسأل الذكاء الاصطناعي' : 'Ask AI'}</span>
              <span className="sm:hidden">{lang === 'ar' ? 'AI' : 'AI'}</span>
            </button>

            {/* User account dropdown */}
            <div className="relative" ref={userMenuRef} id="header_user_menu">
              <button
                type="button"
                onClick={() => setUserMenuOpen(prev => !prev)}
                className={`flex items-center gap-2.5 ps-2.5 pe-3.5 py-2 rounded-xl border transition-all duration-200 cursor-pointer ${
                  userMenuOpen
                    ? 'border-brand-primary/30 bg-white shadow-sm'
                    : 'border-brand-gray/12 bg-white/90 hover:bg-white hover:border-brand-primary/20 hover:shadow-sm'
                }`}
                id="header_user_menu_trigger"
                aria-expanded={userMenuOpen}
                aria-haspopup="true"
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border ${
                    userRole === 'admin'
                      ? 'bg-brand-primary/10 border-brand-primary/20 text-brand-primary'
                      : 'bg-brand-gray/5 border-brand-gray/15 text-brand-gray/60'
                  }`}
                  id="header_user_avatar"
                >
                  <User className="w-4 h-4" />
                </div>
                <div className="hidden md:block text-start min-w-0">
                  <div className="text-xs font-extrabold text-brand-gray truncate max-w-[120px]" id="header_user_name">
                    {username}
                  </div>
                  {/* <div className="text-[10px] font-bold text-brand-gray/45">
                    {userRole === 'admin'
                      ? (lang === 'ar' ? 'مسؤول النظام' : 'Administrator')
                      : (lang === 'ar' ? 'مستخدم' : 'Standard User')}
                  </div> */}
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-brand-gray/40 shrink-0 transition-transform duration-200 ${userMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              <AnimatePresence>
                {userMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                    className="absolute top-[calc(100%+0.5rem)] end-0 w-72 bg-white rounded-2xl border border-brand-gray/10 shadow-xl shadow-brand-gray/10 overflow-hidden z-50"
                    id="header_user_menu_panel"
                  >
                    {/* User info */}
                    <div className="p-4 bg-gradient-to-br from-brand-primary/5 to-brand-dark-green/5 border-b border-brand-gray/8">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 border ${
                            userRole === 'admin'
                              ? 'bg-brand-primary/15 border-brand-primary/25 text-brand-primary'
                              : 'bg-brand-gray/5 border-brand-gray/15 text-brand-gray/60'
                          }`}
                        >
                          <User className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold text-brand-gray truncate">{username}</p>

                          <span
                            className={`inline-flex items-center gap-1 mt-2 text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                              userRole === 'admin'
                                ? 'bg-emerald-50 text-brand-primary border-emerald-200/50'
                                : 'bg-zinc-50 text-zinc-600 border-zinc-200/60'
                            }`}
                            id="header_menu_role_badge"
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${userRole === 'admin' ? 'bg-brand-primary' : 'bg-zinc-400'}`} />
                            {userRole === 'admin'
                              ? (lang === 'ar' ? 'صلاحيات مسؤول' : 'Admin Access')
                              : (lang === 'ar' ? 'صلاحيات مستخدم' : 'User Access')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Menu actions */}
                    <div className="p-2" id="header_menu_actions">
                      <button
                        type="button"
                        onClick={() => {
                          handleLangToggle();
                          setUserMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-brand-gray hover:bg-brand-bg/80 transition-colors cursor-pointer"
                        id="header_menu_lang_toggle"
                      >
                        <div className="w-8 h-8 rounded-lg bg-brand-bg border border-brand-gray/10 flex items-center justify-center shrink-0">
                          <Globe className="w-4 h-4 text-brand-primary" />
                        </div>
                        <div className="text-start flex-1">
                          <span className="block font-extrabold text-brand-gray">
                            {lang === 'ar' ? 'اللغة' : 'Language'}
                          </span>
                          <span className="block text-[10px] text-brand-gray/45 font-semibold mt-0.5">
                            {lang === 'ar' ? 'التبديل إلى English' : 'Switch to العربية'}
                          </span>
                        </div>
                      </button>

                      {userRole === 'admin' && projects.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            handleClearAllProjects();
                            setUserMenuOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                          id="header_menu_clear_btn"
                        >
                          <div className="w-8 h-8 rounded-lg bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
                            <Trash2 className="w-4 h-4 text-red-600" />
                          </div>
                          <div className="text-start flex-1">
                            <span className="block font-extrabold">{lang === 'ar' ? 'تفريغ الأرشيف' : 'Clear Archive'}</span>
                            <span className="block text-[10px] text-red-600/60 font-semibold mt-0.5">
                              {lang === 'ar' ? 'حذف جميع المشاريع المؤرشفة' : 'Remove all archived projects'}
                            </span>
                          </div>
                        </button>
                      )}

                      <div className="my-1.5 border-t border-brand-gray/8" />

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                        id="header_menu_logout_btn"
                      >
                        <div className="w-8 h-8 rounded-lg bg-red-50 border border-red-100 flex items-center justify-center shrink-0">
                          <LogOut className="w-4 h-4 text-red-600" />
                        </div>
                        <div className="text-start flex-1">
                          <span className="block font-extrabold">{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
                          <span className="block text-[10px] text-red-600/60 font-semibold mt-0.5">
                            {lang === 'ar' ? 'إنهاء الجلسة الحالية' : 'End your current session'}
                          </span>
                        </div>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

        </div>
      </header>

      {/* ========================================================
          2. CORE CONTENT SCREEN AREA (With slide transitions)
          ======================================================== */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12" id="app_main_content">
        
        {/* Dynamic empty archive notification & guides */}

        <AnimatePresence mode="wait">
          {currentScreen === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, x: lang === 'ar' ? 30 : -30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: lang === 'ar' ? -30 : 30 }}
              transition={{ duration: 0.35, ease: 'easeInOut' }}
            >
              <MainDashboard 
                lang={lang}
                onSelectDepartment={handleSelectDepartment}
                departments={DEPARTMENTS}
                projects={projects}
                onAddProjectClick={() => {
                  setCurrentScreen('addProject');
                }}
                userRole={userRole}
                onClearAllProjects={handleClearAllProjects}
              />
            </motion.div>
          )}

          {currentScreen === 'projectTypes' && currentDept && (
            <motion.div
              key="projectTypes"
              initial={{ opacity: 0, x: lang === 'ar' ? 30 : -30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: lang === 'ar' ? -30 : 30 }}
              transition={{ duration: 0.35, ease: 'easeInOut' }}
            >
              <ProjectTypeScreen 
                lang={lang}
                department={currentDept}
                projectTypes={getProjectTypesForDepartment(currentDept.id)}
                projects={projects}
                onSelectProjectType={handleSelectProjectType}
                onBack={() => {
                  setCurrentScreen('dashboard');
                  setSelectedDeptId(null);
                }}
              />
            </motion.div>
          )}

          {currentScreen === 'projectsList' && currentDept && currentType && (
            <motion.div
              key="projectsList"
              initial={{ opacity: 0, x: lang === 'ar' ? 30 : -30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: lang === 'ar' ? -30 : 30 }}
              transition={{ duration: 0.35, ease: 'easeInOut' }}
            >
              <ProjectsListScreen 
                lang={lang}
                department={currentDept}
                projectType={currentType}
                projects={projects}
                onSelectProject={handleSelectProject}
                onBack={() => {
                  setCurrentScreen('projectTypes');
                  setSelectedTypeId(null);
                }}
              />
            </motion.div>
          )}

          {currentScreen === 'projectDocuments' && currentDept && currentProject && (
            <motion.div
              key="projectDocuments"
              initial={{ opacity: 0, x: lang === 'ar' ? 30 : -30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: lang === 'ar' ? -30 : 30 }}
              transition={{ duration: 0.35, ease: 'easeInOut' }}
            >
              <ProjectDocumentsScreen 
                lang={lang}
                department={currentDept}
                project={currentProject}
                onTriggerDownload={triggerDownloadToast}
                onBack={() => {
                  setCurrentScreen('projectsList');
                  setSelectedProjectId(null);
                }}
                onDeleteProject={handleDeleteProject}
                onAddDocument={handleAddDocument}
                userRole={userRole}
              />
            </motion.div>
          )}

          {currentScreen === 'addProject' && (
            <motion.div
              key="addProject"
              initial={{ opacity: 0, x: lang === 'ar' ? 30 : -30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: lang === 'ar' ? -30 : 30 }}
              transition={{ duration: 0.35, ease: 'easeInOut' }}
            >
              <AddProjectScreen
                lang={lang}
                departments={DEPARTMENTS}
                projectTypes={PROJECT_TYPES}
                onSave={handleSaveNewProject}
                onCancel={() => {
                  setCurrentScreen('dashboard');
                }}
              />
            </motion.div>
          )}

          {currentScreen === 'aiSearch' && (
            <motion.div
              key="aiSearch"
              initial={{ opacity: 0, x: lang === 'ar' ? 30 : -30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: lang === 'ar' ? -30 : 30 }}
              transition={{ duration: 0.35, ease: 'easeInOut' }}
            >
              <AISearchScreen 
                lang={lang}
                projects={projects}
                departments={DEPARTMENTS}
                projectTypes={PROJECT_TYPES}
                onBack={() => {
                  setCurrentScreen('dashboard');
                }}
                onUpdateProjects={(updatedProjects) => {
                  setProjects(updatedProjects);
                  persistProjectsLocally(updatedProjects);
                }}
                onOpenProjectDocuments={(projectId) => {
                  const targetProj = projects.find(p => p.id === projectId);
                  if (targetProj) {
                    setSelectedDeptId(targetProj.departmentId);
                    setSelectedTypeId(targetProj.projectTypeId);
                    setSelectedProjectId(projectId);
                    setCurrentScreen('projectDocuments');
                  }
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ========================================================
          3. CORPORATE FOOTER
          ======================================================== */}


      {/* Global slide-up Toast Alert */}
      <Toast 
        message={toastMessage} 
        isVisible={toastVisible} 
        onClose={() => setToastVisible(false)} 
        lang={lang} 
      />
      <UploadProgressOverlay lang={lang} progress={uploadProgress} />
    </div>
  );
}
