import { Project, ProjectDocument } from '../types';
import { safeLocalStorageSetItem } from './indexedDB';

const PROJECTS_STORAGE_KEY = 'mostaqbal_projects_data';
const DELETED_PROJECTS_KEY = 'mostaqbal_deleted_projects';

function loadDeletedProjectIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  const saved = localStorage.getItem(DELETED_PROJECTS_KEY);
  if (!saved) return new Set();
  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function persistDeletedProjectIds(ids: Set<string>): void {
  safeLocalStorageSetItem(DELETED_PROJECTS_KEY, JSON.stringify([...ids]));
}

export const DELETED_PROJECTS_COLLECTION = 'deletedProjects';

export function getDeletedProjectIds(): string[] {
  return [...loadDeletedProjectIds()];
}

export function markProjectDeleted(projectId: string): void {
  recordDeletedProjectIds([projectId]);
}

export function recordDeletedProjectIds(ids: Iterable<string>): void {
  const deleted = loadDeletedProjectIds();
  let changed = false;
  for (const id of ids) {
    if (!id || deleted.has(id)) continue;
    deleted.add(id);
    changed = true;
  }
  if (changed) persistDeletedProjectIds(deleted);
}

export function unmarkProjectsDeleted(ids: Iterable<string>): void {
  const deleted = loadDeletedProjectIds();
  let changed = false;
  for (const id of ids) {
    if (!id || !deleted.has(id)) continue;
    deleted.delete(id);
    changed = true;
  }
  if (changed) persistDeletedProjectIds(deleted);
}

export function clearDeletedProjectIds(): void {
  safeLocalStorageSetItem(DELETED_PROJECTS_KEY, JSON.stringify([]));
}

export function removeProjectFromLocalArchive(
  projects: Project[],
  projectId: string
): Project[] {
  markProjectDeleted(projectId);
  const updated = projects.filter((p) => p.id !== projectId);
  persistProjectsLocally(updated);
  return updated;
}

/** Firestore documents are capped at 1 MiB — keep metadata only, not full extracted text. */
export function toFirestoreProject(project: Project): Record<string, unknown> {
  const year = Number(project.year);
  const payload: Record<string, unknown> = {
    id: String(project.id || ''),
    nameAr: String(project.nameAr || '').slice(0, 500),
    nameEn: String(project.nameEn || '').slice(0, 500),
    departmentId: String(project.departmentId || ''),
    projectTypeId: String(project.projectTypeId || ''),
    year: Number.isFinite(year) ? year : new Date().getFullYear(),
    clientAr: String(project.clientAr || '').slice(0, 500),
    clientEn: String(project.clientEn || '').slice(0, 500),
    valueAr: String(project.valueAr || '').slice(0, 500),
    valueEn: String(project.valueEn || '').slice(0, 500),
    descriptionAr: String(project.descriptionAr || '').slice(0, 5000),
    descriptionEn: String(project.descriptionEn || '').slice(0, 5000),
    documents: (project.documents || []).slice(0, 100).map((doc) => ({
      id: String(doc.id || ''),
      type: doc.type,
      titleAr: String(doc.titleAr || '').slice(0, 500),
      titleEn: String(doc.titleEn || '').slice(0, 500),
      fileName: String(doc.fileName || ''),
      fileSize: String(doc.fileSize || ''),
      fileUrl: String(doc.fileUrl || ''),
      indexed: Boolean(doc.indexed)
    }))
  };

  if (typeof project.floors === 'number' && Number.isFinite(project.floors)) {
    payload.floors = project.floors;
  }
  if (typeof project.totalArea === 'number' && Number.isFinite(project.totalArea)) {
    payload.totalArea = project.totalArea;
  }
  if (project.fundedBy) {
    payload.fundedBy = String(project.fundedBy).slice(0, 128);
  }

  return payload;
}

function mergeDocumentLists(firestoreDocs: ProjectDocument[], localDocs: ProjectDocument[]): ProjectDocument[] {
  const localById = new Map(localDocs.map((d) => [d.id, d]));
  const merged = firestoreDocs.map((fd) => {
    const local = localById.get(fd.id);
    if (!local) return fd;
    return {
      ...fd,
      fileUrl: fd.fileUrl || local.fileUrl,
      extractedText: local.extractedText || fd.extractedText,
      extractionError: local.extractionError || fd.extractionError,
      indexed: local.indexed ?? fd.indexed
    };
  });

  const firestoreIds = new Set(firestoreDocs.map((d) => d.id));
  const localOnly = localDocs.filter((d) => !firestoreIds.has(d.id));
  return [...merged, ...localOnly];
}

/** Merge Firestore snapshot data with locally persisted projects so offline / failed writes are not lost. */
export function mergeProjectsWithLocal(
  firestoreProjects: Project[],
  localProjects: Project[],
  remoteDeletedIds: Iterable<string> = [],
  options?: { cloudIsSourceOfTruth?: boolean }
): Project[] {
  recordDeletedProjectIds(remoteDeletedIds);
  const deletedIds = loadDeletedProjectIds();
  for (const id of remoteDeletedIds) {
    if (id) deletedIds.add(id);
  }

  // A project that exists in Firestore is live. Stale local/remote tombstones must not hide it.
  const liveCloudIds = new Set(
    firestoreProjects
      .filter((p) => p?.id && !(p as Project & { deleted?: boolean }).deleted)
      .map((p) => p.id)
  );
  unmarkProjectsDeleted(liveCloudIds);
  for (const id of liveCloudIds) {
    deletedIds.delete(id);
  }

  const activeFirestore = firestoreProjects.filter((p) => liveCloudIds.has(p.id));
  const activeLocal = localProjects.filter((p) => !deletedIds.has(p.id) && !(p as Project & { deleted?: boolean }).deleted);

  const localById = new Map(activeLocal.map((p) => [p.id, p]));
  const firestoreIds = new Set(activeFirestore.map((p) => p.id));

  const mergedFromFirestore = activeFirestore.map((fp) => {
    const local = localById.get(fp.id);
    if (!local) return fp;
    return {
      ...fp,
      documents: mergeDocumentLists(fp.documents || [], local.documents || [])
    };
  });

  // When the cloud snapshot succeeded, missing projects were deleted elsewhere — do not restore them from this device's cache.
  if (options?.cloudIsSourceOfTruth) {
    return mergedFromFirestore;
  }

  const localOnly = activeLocal.filter((p) => !firestoreIds.has(p.id));
  return [...localOnly, ...mergedFromFirestore];
}

export function loadProjectsFromLocalStorage(): Project[] {
  if (typeof window === 'undefined') return [];
  const saved = localStorage.getItem(PROJECTS_STORAGE_KEY);
  if (!saved) return [];
  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistProjectsLocally(projects: Project[]): void {
  safeLocalStorageSetItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
}
