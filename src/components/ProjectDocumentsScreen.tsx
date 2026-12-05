/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, 
  ArrowRight, 
  FileSpreadsheet, 
  FileText, 
  FileCode, 
  Layers, 
  Download, 
  Calendar, 
  User, 
  DollarSign, 
  ShieldCheck,
  CheckCircle,
  Clock,
  Trash2,
  UploadCloud,
  Plus,
  X,
  Maximize,
  Landmark,
  Map,
  SquareSplitVertical,
  Car
} from 'lucide-react';
import { Department, Project, ProjectDocument, DocumentTypeId, Language } from '../types';
import { storeLocalFile, getLocalFile } from '../utils/indexedDB';
import {
  DOCUMENT_CATEGORY_META,
  getDocumentCategoriesForDepartment,
  getFundedByLabel,
  isEnvironmentalDepartment
} from '../data';

interface ProjectDocumentsScreenProps {
  lang: Language;
  department: Department;
  project: Project;
  onTriggerDownload: (docName: string) => void;
  onBack: () => void;
  onDeleteProject?: (projectId: string) => void;
  onAddDocument?: (projectId: string, doc: ProjectDocument, file: File) => void;
  userRole?: 'admin' | 'user';
}

// Icon mapper per document category
const docIconMap: Record<DocumentTypeId, React.ComponentType<{ className?: string }>> = {
  boq: FileSpreadsheet,
  design_report: FileText,
  codes: FileCode,
  drawings: Layers,
  screening: FileText,
  tor: FileText,
  esia: FileText,
  esmps: FileText,
  sep: FileText,
  scoping_tor: FileText,
  geometric_drawings: Map,
  cross_sections: SquareSplitVertical,
  traffic_study: Car
};

const fallbackDocTheme = {
  bg: 'bg-slate-50 text-slate-600 border-slate-100',
  text: 'text-slate-700',
  labelAr: 'مستند',
  labelEn: 'Document',
  hexColor: '#64748B'
};

export default function ProjectDocumentsScreen({
  lang,
  department,
  project,
  onTriggerDownload,
  onBack,
  onDeleteProject,
  onAddDocument,
  userRole = 'user'
}: ProjectDocumentsScreenProps) {

  const isEnvironmental = isEnvironmentalDepartment(project.departmentId);
  const documentCategories = getDocumentCategoriesForDepartment(project.departmentId);
  const [uploadType, setUploadType] = useState<DocumentTypeId>(
    documentCategories[0]?.id || 'boq'
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showUploadPanel, setShowUploadPanel] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const getFileTitle = (file: File) =>
    file.name.substring(0, file.name.lastIndexOf('.')) || file.name;

  const applySelectedFile = (file: File) => {
    setSelectedFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      applySelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      applySelectedFile(e.target.files[0]);
    }
  };

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      alert(lang === 'ar' ? 'الرجاء اختيار ملف للتحميل أولاً.' : 'Please select a file to upload first.');
      return;
    }
    const fileTitle = getFileTitle(selectedFile);

    const docId = `doc_${Date.now()}`;
    const fileSizeStr = selectedFile.size > 1024 * 1024
      ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
      : `${(selectedFile.size / 1024).toFixed(1)} KB`;

    const newDoc: ProjectDocument = {
      id: docId,
      type: uploadType,
      titleAr: fileTitle,
      titleEn: fileTitle,
      fileName: selectedFile.name,
      fileSize: fileSizeStr
    };

    // Save locally to make sure it is download-able instantly
    try {
      const localUrl = URL.createObjectURL(selectedFile);
      if (typeof window !== 'undefined') {
        if (!(window as any).localFilesCache) {
          (window as any).localFilesCache = new Map();
        }
        (window as any).localFilesCache.set(docId, localUrl);
      }

      // Store in IndexedDB (handles any file size up to hundreds of MBs easily, without localStorage quota issues)
      storeLocalFile(docId, selectedFile);
    } catch (err) {
      console.error('Error saving file locally:', err);
    }

    if (onAddDocument) {
      onAddDocument(project.id, newDoc, selectedFile);
    }

    // Reset fields
    setSelectedFile(null);
    setShowUploadPanel(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const triggerBrowserDownload = (href: string, fileName: string, revokeAfter = false) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = fileName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (revokeAfter) {
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    }
  };

  const handleDownload = async (doc: ProjectDocument) => {
    const displayName = lang === 'ar' ? doc.titleAr : doc.titleEn;
    const fileName = doc.fileName || displayName;
    onTriggerDownload(displayName);

    // 1. Check memory cache (for recently uploaded files)
    let downloadUrl: string | null = null;
    if (typeof window !== 'undefined' && (window as any).localFilesCache) {
      const cached = (window as any).localFilesCache.get(doc.id);
      if (cached) {
        downloadUrl = cached;
      }
    }

    // 2. Check IndexedDB (persisted local files)
    if (!downloadUrl) {
      try {
        downloadUrl = await getLocalFile(doc.id);
      } catch (e) {
        console.warn('Error reading from IndexedDB:', e);
      }
    }

    // 3. Check legacy localStorage (for backwards compatibility)
    if (!downloadUrl) {
      try {
        const cachedBase64 = localStorage.getItem(`mostaqbal_file_${doc.id}`);
        if (cachedBase64) {
          downloadUrl = cachedBase64;
        }
      } catch (e) {
        console.warn('Error reading from localStorage:', e);
      }
    }

    // 4. Check official Firebase Storage URL
    if (!downloadUrl && doc.fileUrl) {
      downloadUrl = doc.fileUrl;
    }

    if (!downloadUrl) {
      alert(
        lang === 'ar'
          ? 'الملف غير متوفر في التخزين السحابي. اطلب من الشخص الذي رفعه إعادة رفع الملف بعد إصلاح التخزين.'
          : 'This file is not available in cloud storage. Ask the uploader to re-upload it after storage is fixed.'
      );
      return;
    }

    // Local blob:/data: URLs can use the download attribute directly
    if (downloadUrl.startsWith('blob:') || downloadUrl.startsWith('data:')) {
      triggerBrowserDownload(downloadUrl, fileName);
      return;
    }

    // Remote Storage URLs: fetch as blob so the browser keeps the real PDF/file type
    try {
      const response = await fetch(downloadUrl);
      if (!response.ok) throw new Error(`Download failed (${response.status})`);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      triggerBrowserDownload(blobUrl, fileName, true);
    } catch (err) {
      console.warn('Server file download failed:', err);
      alert(
        lang === 'ar'
          ? 'تعذر تنزيل الملف. إذا رُفع قبل تفعيل التخزين السحابي، اطلب إعادة رفعه.'
          : 'The file could not be downloaded. If it was uploaded before cloud storage was enabled, ask the uploader to re-upload it.'
      );
    }
  };

  const labelClass = 'block text-[11px] font-extrabold text-brand-gray/60 uppercase tracking-wider';

  const specItems = [
    {
      id: 'spec_year',
      icon: Calendar,
      label: lang === 'ar' ? 'سنة الإنجاز' : 'Year',
      value: String(project.year),
    },
    {
      id: 'spec_client',
      icon: User,
      label: lang === 'ar' ? 'العميل' : 'Client',
      value: lang === 'ar' ? project.clientAr : project.clientEn,
    },
    ...(isEnvironmental
      ? [{
          id: 'spec_funded_by',
          icon: Landmark,
          label: lang === 'ar' ? 'ممول من' : 'Funded by',
          value: getFundedByLabel(project.fundedBy, lang) || (lang === 'ar' ? 'غير محدد' : 'N/A'),
          highlight: true,
        }]
      : [{
          id: 'spec_value',
          icon: DollarSign,
          label: lang === 'ar' ? 'القيمة' : 'Value',
          value: lang === 'ar' ? project.valueAr : project.valueEn,
          highlight: true,
        }]),
    ...(!isEnvironmental && project.floors !== undefined
      ? [{
          id: 'spec_floors',
          icon: Layers,
          label: lang === 'ar' ? 'الطوابق' : 'Floors',
          value: `${project.floors} ${lang === 'ar' ? 'طوابق' : 'Floors'}`,
        }]
      : []),
    ...(!isEnvironmental && project.totalArea !== undefined
      ? [{
          id: 'spec_area',
          icon: Maximize,
          label: lang === 'ar' ? 'المساحة' : 'Area',
          value: `${project.totalArea.toLocaleString()} ${lang === 'ar' ? 'م²' : 'm²'}`,
        }]
      : []),
  ];

  return (
    <div className="w-full" id="project_documents_section">
      {/* Navigation and Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4" id="documents_nav_bar">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-xs font-bold text-brand-gray/70 hover:text-brand-primary bg-white border border-brand-gray/10 px-4 py-2 rounded-xl hover:shadow-sm transition-all duration-200 cursor-pointer"
          id="documents_back_btn"
        >
          {lang === 'ar' ? (
            <>
              <ArrowRight className="w-4 h-4 text-brand-primary" />
              <span>رجوع إلى المشاريع</span>
            </>
          ) : (
            <>
              <ArrowLeft className="w-4 h-4 text-brand-primary" />
              <span>Back to Projects List</span>
            </>
          )}
        </button>

        <div className="flex flex-wrap items-center gap-2" id="document_actions_right">
          <div className="flex items-center gap-1.5 text-[11px] font-bold bg-green-50 text-green-700 px-2.5 py-1 rounded-full border border-green-100" id="project_status_indicator">
            <CheckCircle className="w-3.5 h-3.5 shrink-0 text-green-600" />
            <span>{lang === 'ar' ? 'مؤرشف وموقع' : 'Signed & Archived'}</span>
          </div>

          {userRole === 'admin' && onAddDocument && (
            <button
              type="button"
              onClick={() => setShowUploadPanel((prev) => !prev)}
              className={`flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border transition-all duration-200 cursor-pointer ${
                showUploadPanel
                  ? 'bg-brand-gray/10 text-brand-gray/70 border-brand-gray/15 hover:bg-brand-gray/15'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200/50 hover:bg-emerald-100'
              }`}
              id="toggle_upload_panel_btn"
            >
              {showUploadPanel ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إضافة ملفات' : 'Add Files'}</span>
                </>
              )}
            </button>
          )}

          {userRole === 'admin' && onDeleteProject && (
            <button
              onClick={() => {
                if (confirm(lang === 'ar' ? 'هل أنت متأكد من حذف هذا المشروع نهائياً؟' : 'Are you sure you want to permanently delete this project?')) {
                  onDeleteProject(project.id);
                }
              }}
              className="flex items-center gap-1 text-[11px] font-bold bg-red-50 text-red-700 hover:bg-red-100 px-2.5 py-1 rounded-full border border-red-200/50 transition-all duration-200 cursor-pointer"
              title={lang === 'ar' ? 'حذف المشروع' : 'Delete Project'}
              id="delete_project_btn"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-600" />
              <span>{lang === 'ar' ? 'حذف' : 'Delete'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Project Meta Information Panel */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-xl p-4 md:p-5 border border-brand-gray/10 shadow-sm mb-4"
        id="project_info_panel"
      >
        <div className="space-y-3" id="project_info_grid">
          {/* Title row */}
          <div className="flex flex-wrap items-start justify-between gap-3" id="project_info_header">
            <div className="flex-1 min-w-0 space-y-1.5" id="project_info_left">
              <div className="flex flex-wrap items-center gap-2" id="project_badge_row">
                <span
                  className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded text-white"
                  style={{ backgroundColor: department.hexColor }}
                >
                  {lang === 'ar' ? department.nameAr : department.nameEn}
                </span>
                <span className="text-[10px] font-bold text-brand-gray/35 font-mono">
                  MST-{project.id.slice(-8).toUpperCase()}
                </span>
              </div>

              <h2
                className="text-lg md:text-xl font-black text-brand-gray leading-snug"
                style={{ fontFamily: 'var(--font-sans)' }}
              >
                {lang === 'ar' ? project.nameAr : project.nameEn}
              </h2>

              <p className="text-xs text-brand-gray/55 leading-relaxed font-medium line-clamp-2">
                {lang === 'ar' ? project.descriptionAr : project.descriptionEn}
              </p>
            </div>
          </div>

          {/* Compact specs strip */}
          <div
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 pt-3 border-t border-brand-gray/5"
            id="project_info_right"
          >
            {specItems.map((spec) => {
              const Icon = spec.icon;
              return (
                <div
                  key={spec.id}
                  className="flex items-center gap-2 bg-brand-bg/50 rounded-lg px-2.5 py-2 border border-brand-gray/5 min-w-0"
                  id={spec.id}
                >
                  <div className="w-7 h-7 rounded-md bg-white border border-brand-gray/8 flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5 text-brand-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] text-brand-gray/80 uppercase tracking-wider font-bold truncate">
                      {spec.label}
                    </div>
                    <div
                      className={`text-xs font-bold truncate ${spec.highlight ? 'text-brand-primary' : 'text-brand-gray/80'}`}
                      title={spec.value}
                    >
                      {spec.value}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* Upload New Document Panel (collapsible) */}
      <AnimatePresence>
        {userRole === 'admin' && onAddDocument && showUploadPanel && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden mb-4"
          >
            <div
              className="bg-white rounded-xl p-4 md:p-5 border border-brand-gray/10 shadow-sm"
              id="document_upload_panel"
            >
              <div className="flex items-center justify-between gap-2 mb-3" id="upload_header_row">
                <div className="flex items-center gap-2">
                  <div className="w-1 h-4 bg-[#277D38] rounded-full"></div>
                  <h3 className="text-sm font-extrabold text-brand-gray" style={{ fontFamily: 'var(--font-sans)' }}>
                    {lang === 'ar' ? 'أرشفة مستند جديد' : 'Archive New Document'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowUploadPanel(false)}
                  className="w-7 h-7 rounded-lg border border-brand-gray/10 text-brand-gray/50 hover:text-brand-gray hover:bg-brand-bg flex items-center justify-center cursor-pointer transition-colors"
                  id="close_upload_panel_btn"
                  title={lang === 'ar' ? 'إغلاق' : 'Close'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

          <form onSubmit={handleUploadSubmit} className="space-y-3" id="upload_form">
            {/* Document Type Selection */}
            <div className="space-y-1.5" id="upload_type_group">
              <label className={labelClass}>
                {lang === 'ar' ? 'تصنيف المستند' : 'Document Category'}
              </label>
              <div className={`grid grid-cols-2 ${isEnvironmental ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-2`} id="upload_type_grid">
                {documentCategories.map((theme) => {
                  const isSelected = uploadType === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setUploadType(theme.id)}
                      className={`px-2 py-2 rounded-lg border text-[11px] font-bold transition-all duration-200 cursor-pointer text-center flex items-center justify-center gap-1.5 ${
                        isSelected
                          ? 'border-[#277D38] bg-emerald-50/40 text-brand-gray shadow-sm font-black'
                          : 'border-brand-gray/10 hover:border-brand-gray/20 text-brand-gray/60 bg-transparent'
                      }`}
                      id={`upload_type_btn_${theme.id}`}
                    >
                      <span
                        className="w-2 h-2 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: theme.hexColor }}
                      ></span>
                      <span className="truncate">{lang === 'ar' ? theme.labelAr : theme.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* File drop zone + archive action */}
            <div
              className="rounded-lg border border-brand-gray/8 bg-brand-bg/25 p-3 space-y-2"
              id="upload_file_drop_group"
            >
              <label className={labelClass}>
                {lang === 'ar' ? 'الملف المرفق' : 'Attached File'}
              </label>

              <div className="flex flex-col sm:flex-row gap-2.5 sm:items-stretch">
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex-1 border-2 border-dashed rounded-lg px-3 py-3 transition-all duration-200 cursor-pointer flex items-center gap-3 min-h-[68px] ${
                    isDragging
                      ? 'border-[#277D38] bg-emerald-50/20 shadow-inner'
                      : selectedFile
                        ? 'border-emerald-500/50 bg-white'
                        : 'border-brand-gray/15 hover:border-brand-gray/30 bg-white'
                  }`}
                  id="upload_drag_drop_zone"
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    className="hidden"
                    id="hidden_file_input"
                  />

                  {selectedFile ? (
                    <div className="flex items-center gap-2.5 min-w-0 flex-1" id="selected_file_preview">
                      <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0">
                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold text-brand-gray truncate" title={selectedFile.name}>
                          {selectedFile.name}
                        </div>
                        <div className="text-[10px] text-brand-gray/45 font-bold mt-0.5">
                          {selectedFile.size > 1024 * 1024
                            ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
                            : `${(selectedFile.size / 1024).toFixed(1)} KB`}
                          {' · '}
                          {lang === 'ar' ? 'جاهز للأرشفة' : 'Ready to archive'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="shrink-0 w-7 h-7 rounded-md border border-red-100 bg-red-50 text-red-600 hover:bg-red-100 flex items-center justify-center cursor-pointer"
                        id="remove_file_btn"
                        title={lang === 'ar' ? 'إزالة الملف' : 'Remove file'}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5 w-full" id="file_uploader_prompt">
                      <div className="w-9 h-9 rounded-lg bg-brand-bg border border-brand-gray/10 flex items-center justify-center shrink-0">
                        <UploadCloud className="w-4 h-4 text-[#277D38]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-brand-gray">
                          {lang === 'ar' ? 'اسحب الملف هنا أو انقر للتصفح' : 'Drag file here or click to browse'}
                        </div>
                        <div className="text-[10px] text-brand-gray/40 font-bold mt-0.5">
                          PDF, DWG, XLSX, DOCX — 50MB max
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!selectedFile}
                  className={`sm:min-w-[132px] px-5 py-2.5 rounded-lg font-bold text-sm transition-all duration-200 shadow-sm flex items-center justify-center gap-2 whitespace-nowrap ${
                    selectedFile
                      ? 'bg-[#277D38] hover:bg-[#2B5930] text-white cursor-pointer hover:-translate-y-0.5'
                      : 'bg-brand-gray/10 text-brand-gray/30 cursor-not-allowed'
                  }`}
                  id="confirm_upload_btn"
                >
                  <UploadCloud className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'أرشفة الملف' : 'Archive File'}</span>
                </button>
              </div>
            </div>
          </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Document grid header */}
      <div className="mb-3 flex items-center justify-between gap-3" id="documents_list_header">
        <div className="flex items-center gap-2">
          <div className="w-1 h-4 bg-brand-primary rounded-full"></div>
          <h3 className="text-sm font-extrabold text-brand-gray" style={{ fontFamily: 'var(--font-sans)' }}>
            {lang === 'ar' ? 'المستندات والمخططات' : 'Documents & Blueprints'}
          </h3>
        </div>
        <span className="text-[11px] font-bold text-brand-gray/40 bg-brand-bg px-2 py-0.5 rounded-full border border-brand-gray/8">
          {project.documents.length} {lang === 'ar' ? 'ملف' : 'files'}
        </span>
      </div>

      {/* Documents Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3" id="documents_cards_grid">
        {project.documents.map((doc, index) => {
          const DocIcon = docIconMap[doc.type] || FileText;
          const theme = DOCUMENT_CATEGORY_META[doc.type] || fallbackDocTheme;
          
          return (
            <motion.div
              key={doc.id}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              className="bg-white rounded-lg border border-brand-gray/10 hover:border-brand-primary/20 p-3.5 flex flex-col shadow-sm hover:shadow-md transition-all duration-200 relative group overflow-hidden"
              style={{ borderTop: `3px solid ${theme.hexColor}` }}
              id={`document_card_${doc.id}`}
            >
              <div className="space-y-2.5 flex-1" id={`doc_card_body_${doc.id}`}>
                {/* Header: Document category label & Icon */}
                <div className="flex items-start justify-between gap-2" id={`doc_card_top_row_${doc.id}`}>
                  <div className="min-w-0 flex-1 space-y-0.5" id={`doc_category_wrap_${doc.id}`}>
                    <span className="text-[9px] font-black uppercase tracking-wider text-brand-gray/40 line-clamp-1">
                      {lang === 'ar' ? theme.labelAr : theme.labelEn}
                    </span>
                    <h4 className="font-extrabold text-sm text-brand-gray leading-snug line-clamp-2" id={`doc_title_${doc.id}`}>
                      {lang === 'ar' ? doc.titleAr : doc.titleEn}
                    </h4>
                  </div>

                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${theme.bg}`} id={`doc_icon_circle_${doc.id}`}>
                    <DocIcon className="w-4 h-4" />
                  </div>
                </div>

                {/* Inline metadata */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-semibold text-brand-gray/50" id={`doc_meta_box_${doc.id}`}>
                  <span className="font-mono truncate max-w-[140px]" title={doc.fileName} id={`doc_file_row_${doc.id}`}>
                    {doc.fileName}
                  </span>
                  <span className="text-brand-gray/25">•</span>
                  <span id={`doc_size_row_${doc.id}`}>{doc.fileSize}</span>
                  <span className="text-brand-gray/25">•</span>
                  <span className="text-emerald-700 font-bold flex items-center gap-0.5" id={`doc_security_row_${doc.id}`}>
                    <ShieldCheck className="w-2.5 h-2.5" />
                    {lang === 'ar' ? 'معتمد' : 'Authorized'}
                  </span>
                </div>
              </div>

              {/* Download CTA */}
              <div className="pt-2.5 mt-2.5 border-t border-brand-gray/5 flex items-center justify-between gap-2" id={`doc_card_footer_${doc.id}`}>
                <div className="flex items-center gap-1 text-[9px] text-brand-gray/30 font-bold" id={`doc_updated_watermark_${doc.id}`}>
                  <Clock className="w-2.5 h-2.5" />
                  <span>2026</span>
                </div>

                <button
                  onClick={() => handleDownload(doc)}
                  className="px-3 py-1.5 bg-brand-primary hover:bg-brand-dark-green text-white rounded-lg font-bold text-[11px] flex items-center gap-1.5 transition-all duration-200 shadow-sm cursor-pointer"
                  id={`doc_download_btn_${doc.id}`}
                >
                  <Download className="w-3 h-3" />
                  <span>{lang === 'ar' ? 'تحميل' : 'Download'}</span>
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
