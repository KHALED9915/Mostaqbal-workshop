/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  ArrowLeft, 
  ArrowRight, 
  UploadCloud, 
  X, 
  CheckCircle, 
  Layers, 
  Maximize, 
  FileText, 
  Trash2,
  FileSpreadsheet,
  FileCode,
  Calendar,
  User,
  DollarSign,
  Briefcase,
  AlertCircle,
  Landmark
} from 'lucide-react';
import { Department, Project, ProjectDocument, DocumentTypeId, Language, DepartmentId, ProjectTypeId, FundedById } from '../types';
import { storeLocalFile } from '../utils/indexedDB';
import {
  FUNDED_BY_OPTIONS,
  getDocumentCategoriesForDepartment,
  getProjectTypesForDepartment,
  isEnvironmentalDepartment,
  isRoadsDepartment
} from '../data';

interface AddProjectScreenProps {
  lang: Language;
  departments: Department[];
  projectTypes: { id: ProjectTypeId; nameAr: string; nameEn: string; icon: string }[];
  onSave: (project: Project, files: { category: DocumentTypeId; file: File; docId: string }[]) => void | Promise<void>;
  onCancel: () => void;
}

type FileStorageStatus = 'storing' | 'ready' | 'error';

interface UploadedFileState {
  id: string;
  docId: string;
  name: string;
  size: string;
  progress: number;
  status: FileStorageStatus;
  fileObj: File;
}

export default function AddProjectScreen({
  lang,
  departments,
  onSave,
  onCancel
}: AddProjectScreenProps) {
  // Metadata states
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [deptId, setDeptId] = useState<DepartmentId>('structural');
  const [typeId, setTypeId] = useState<ProjectTypeId>('schools');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [clientAr, setClientAr] = useState('');
  const [clientEn, setClientEn] = useState('');
  const [valueAr, setValueAr] = useState('');
  const [valueEn, setValueEn] = useState('');
  const [floors, setFloors] = useState<string>('');
  const [totalArea, setTotalArea] = useState<string>('');
  const [fundedBy, setFundedBy] = useState<FundedById | ''>('');
  const [descAr, setDescAr] = useState('');
  const [descEn, setDescEn] = useState('');
  const isEnvironmental = isEnvironmentalDepartment(deptId);
  const isRoads = isRoadsDepartment(deptId);
  const showBuildingMetrics = !isEnvironmental && !isRoads;
  const availableProjectTypes = getProjectTypesForDepartment(deptId);
  const documentCategories = getDocumentCategoriesForDepartment(deptId);

  // Form error state
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // File upload states per document category
  const [uploads, setUploads] = useState<Record<DocumentTypeId, UploadedFileState[]>>({
    boq: [],
    design_report: [],
    codes: [],
    drawings: [],
    screening: [],
    tor: [],
    esia: [],
    esmps: [],
    sep: [],
    scoping_tor: [],
    geometric_drawings: [],
    cross_sections: [],
    traffic_study: []
  });

  // Dragging states per upload category
  const [draggingCategory, setDraggingCategory] = useState<DocumentTypeId | null>(null);

  const fileInputRefs = useRef<Partial<Record<DocumentTypeId, HTMLInputElement | null>>>({});

  useEffect(() => {
    if (!availableProjectTypes.some(type => type.id === typeId)) {
      setTypeId(availableProjectTypes[0].id);
    }
  }, [deptId, availableProjectTypes, typeId]);

  const cacheFileLocally = (docId: string, file: File) => {
    const localUrl = URL.createObjectURL(file);
    if (typeof window !== 'undefined') {
      if (!(window as any).localFilesCache) {
        (window as any).localFilesCache = new Map();
      }
      (window as any).localFilesCache.set(docId, localUrl);
    }
  };

  const persistFileLocally = async (category: DocumentTypeId, fileId: string, docId: string, file: File) => {
    try {
      cacheFileLocally(docId, file);
      await storeLocalFile(docId, file);
      setUploads(prev => ({
        ...prev,
        [category]: (prev[category] || []).map(f =>
          f.id === fileId ? { ...f, progress: 100, status: 'ready' as FileStorageStatus } : f
        )
      }));
    } catch (err) {
      console.error('Error saving file locally:', err);
      setUploads(prev => ({
        ...prev,
        [category]: (prev[category] || []).map(f =>
          f.id === fileId ? { ...f, progress: 0, status: 'error' as FileStorageStatus } : f
        )
      }));
    }
  };

  const handleFileAddition = (category: DocumentTypeId, file: File) => {
    // Validate file type: PDF, Word (.doc, .docx), Excel (.xls, .xlsx)
    const allowedExtensions = ['.pdf', '.doc', '.docx', '.xls', '.xlsx','.dwg'];
    const fileNameLower = file.name.toLowerCase();
    const hasAllowedExtension = allowedExtensions.some(ext => fileNameLower.endsWith(ext));

    if (!hasAllowedExtension) {
      alert(lang === 'ar' 
        ? 'عذراً، يسمح فقط بتحميل ملفات PDF أو Word أو Excel.' 
        : 'Sorry, only PDF, Word, or Excel files are allowed.'
      );
      return;
    }

    const fileId = `upload_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const docId = `doc_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const sizeStr = file.size > 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
      : `${(file.size / 1024).toFixed(1)} KB`;

    const newUpload: UploadedFileState = {
      id: fileId,
      docId,
      name: file.name,
      size: sizeStr,
      progress: 0,
      status: 'storing',
      fileObj: file
    };

    setUploads(prev => ({
      ...prev,
      [category]: [...(prev[category] || []), newUpload]
    }));

    void persistFileLocally(category, fileId, docId, file);
  };

  // Drag and Drop handlers
  const handleDragOver = (e: React.DragEvent, category: DocumentTypeId) => {
    e.preventDefault();
    setDraggingCategory(category);
  };

  const handleDragLeave = () => {
    setDraggingCategory(null);
  };

  const handleDrop = (e: React.DragEvent, category: DocumentTypeId) => {
    e.preventDefault();
    setDraggingCategory(null);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      for (const file of e.dataTransfer.files) {
        handleFileAddition(category, file);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, category: DocumentTypeId) => {
    if (e.target.files && e.target.files.length > 0) {
      for (const file of e.target.files) {
        handleFileAddition(category, file);
      }
      // Reset input value so the same file can be selected again if removed
      e.target.value = '';
    }
  };

  const handleRemoveFile = (category: DocumentTypeId, fileId: string) => {
    setUploads(prev => ({
      ...prev,
      [category]: (prev[category] || []).filter(f => f.id !== fileId)
    }));
  };

  const allUploadedFiles = documentCategories.flatMap(category => uploads[category.id] || []);
  const hasStoringFiles = allUploadedFiles.some(f => f.status === 'storing');
  const hasFailedFiles = allUploadedFiles.some(f => f.status === 'error');

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (hasStoringFiles) {
      setErrorMessage(lang === 'ar'
        ? 'يرجى الانتظار حتى يكتمل حفظ جميع الملفات محلياً قبل الأرشفة.'
        : 'Please wait until all files finish local storage before archiving.'
      );
      return;
    }

    if (hasFailedFiles) {
      setErrorMessage(lang === 'ar'
        ? 'فشل حفظ بعض الملفات محلياً. يرجى إزالتها وإعادة تحميلها.'
        : 'Some files failed local storage. Please remove and re-upload them.'
      );
      return;
    }

    // Validate inputs
    if (!nameAr.trim() || !nameEn.trim()) {
      setErrorMessage(lang === 'ar' 
        ? 'يرجى إدخال اسم المشروع باللغتين العربية والإنجليزية.' 
        : 'Please enter the project name in both Arabic and English.'
      );
      return;
    }
    if (!year || isNaN(year)) {
      setErrorMessage(lang === 'ar' ? 'يرجى إدخال سنة التنفيذ بشكل صحيح.' : 'Please enter a valid year.');
      return;
    }
    if (!clientAr.trim() || !clientEn.trim()) {
      setErrorMessage(lang === 'ar' 
        ? 'يرجى إدخال العميل باللغتين العربية والإنجليزية.' 
        : 'Please enter the client name in both Arabic and English.'
      );
      return;
    }
    if (isEnvironmental && !fundedBy) {
      setErrorMessage(lang === 'ar'
        ? 'يرجى اختيار الجهة الممولة.'
        : 'Please select who the project is funded by.'
      );
      return;
    }
    if (!isEnvironmental && !valueEn.trim()) {
      setErrorMessage(lang === 'ar' 
        ? 'يرجى إدخال قيمة المشروع باللغتين العربية والإنجليزية.' 
        : 'Please enter the project value in both Arabic and English.'
      );
      return;
    }
    if (!descAr.trim() || !descEn.trim()) {
      setErrorMessage(lang === 'ar' 
        ? 'يرجى إدخال نطاق العمل (الوصف) باللغتين العربية والإنجليزية.' 
        : 'Please enter the scope of work description in both Arabic and English.'
      );
      return;
    }

    const floorsNum = showBuildingMetrics && floors.trim() !== '' ? Number(floors) : undefined;
    const totalAreaNum = showBuildingMetrics && totalArea.trim() !== '' ? Number(totalArea) : undefined;

    if (showBuildingMetrics && floors.trim() !== '' && isNaN(Number(floors))) {
      setErrorMessage(lang === 'ar' ? 'يرجى إدخال عدد طوابق صالح كعدد.' : 'Please enter a valid number for floors.');
      return;
    }
    if (showBuildingMetrics && totalArea.trim() !== '' && isNaN(Number(totalArea))) {
      setErrorMessage(lang === 'ar' ? 'يرجى إدخال المساحة الإجمالية كعدد.' : 'Please enter a valid number for total area.');
      return;
    }

    // Convert uploads states to ProjectDocument schema (files already stored in IndexedDB)
    const allDocuments: ProjectDocument[] = [];
    const filesToUpload: { category: DocumentTypeId; file: File; docId: string }[] = [];

    documentCategories.forEach(category => {
      (uploads[category.id] || []).forEach(fileState => {
        allDocuments.push({
          id: fileState.docId,
          type: category.id,
          titleAr: fileState.name.substring(0, fileState.name.lastIndexOf('.')) || fileState.name,
          titleEn: fileState.name.substring(0, fileState.name.lastIndexOf('.')) || fileState.name,
          fileName: fileState.name,
          fileSize: fileState.size
        });
        filesToUpload.push({
          category: category.id,
          file: fileState.fileObj,
          docId: fileState.docId
        });
      });
    });

    const projectId = `proj_${Date.now()}`;
    const newProject: Project = {
      id: projectId,
      nameAr: nameAr.trim(),
      nameEn: nameEn.trim(),
      departmentId: deptId,
      projectTypeId: typeId,
      year: Number(year),
      clientAr: clientAr.trim(),
      clientEn: clientEn.trim(),
      valueAr: isEnvironmental ? '' : valueAr.trim(),
      valueEn: isEnvironmental ? '' : valueEn.trim(),
      descriptionAr: descAr.trim(),
      descriptionEn: descEn.trim(),
      floors: floorsNum,
      totalArea: totalAreaNum,
      fundedBy: isEnvironmental && fundedBy ? fundedBy : undefined,
      documents: allDocuments
    };

    setIsSubmitting(true);
    try {
      await onSave(newProject, filesToUpload);
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    'w-full bg-brand-bg/40 border border-brand-gray/10 rounded-lg px-3 py-2 text-sm font-semibold text-brand-gray focus:outline-none focus:border-[#277D38] focus:bg-white transition-all duration-200';
  const numberInputClass =
    `${inputClass} [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`;
  const preventNegativeNumberKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') {
      e.preventDefault();
    }
  };
  const selectClass = `${inputClass} cursor-pointer`;
  const labelClass = 'block text-xs font-extrabold text-brand-gray/70';

  return (
    <div className="w-full" id="add_project_screen">
      {/* Page Header and Back Link */}
      <div className="flex items-center justify-between gap-3 mb-4" id="add_project_nav">
        <button
          onClick={onCancel}
          className="flex items-center gap-2 text-xs font-bold text-brand-gray/70 hover:text-brand-primary bg-white border border-brand-gray/10 px-4 py-2 rounded-xl hover:shadow-sm transition-all duration-200 cursor-pointer"
          id="add_project_back_btn"
        >
          {lang === 'ar' ? (
            <>
              <ArrowRight className="w-4 h-4 text-brand-primary" />
              <span>رجوع إلى الأرشيف الرئيسي</span>
            </>
          ) : (
            <>
              <ArrowLeft className="w-4 h-4 text-brand-primary" />
              <span>Back to Main Archive</span>
            </>
          )}
        </button>

        <div className="text-xs font-bold bg-brand-primary/5 text-brand-primary px-3 py-1.5 rounded-full border border-brand-primary/10" id="form_mode_indicator">
          {lang === 'ar' ? 'سجل أرشفة جديد' : 'New Archive Entry'}
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-xl p-4 md:p-5 border border-brand-gray/10 shadow-md"
        id="add_project_card"
      >
        {/* Visual Title Header */}
        <div className="flex items-center gap-2.5 mb-4 border-b border-brand-gray/5 pb-3" id="add_project_title_block">
          <div className="w-1.5 h-5 bg-[#277D38] rounded-full shrink-0"></div>
          <div>
            <h2 className="text-lg md:text-xl font-black text-brand-gray" style={{ fontFamily: 'var(--font-sans)' }}>
              {lang === 'ar' ? 'أرشفة مشروع هندسي جديد' : 'Archive New Engineering Project'}
            </h2>
            <p className="text-[11px] text-brand-gray/50 font-semibold mt-0.5">
              {lang === 'ar' 
                ? 'يرجى ملء البيانات الفنية وتصنيف الملفات المرفقة بدقة للتخزين السليم.' 
                : 'Please fill out the technical specifications and upload documentation correctly.'}
            </p>
          </div>
        </div>

        {/* Error notification */}
        {errorMessage && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mb-4 p-3 rounded-lg bg-red-50 border border-red-100 flex items-start gap-2 text-red-700 text-xs font-bold"
            id="form_error_banner"
          >
            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
            <div className="flex-1">
              <span className="font-extrabold">{lang === 'ar' ? 'تنبيه التحقق:' : 'Validation Alert:'}</span> {errorMessage}
            </div>
          </motion.div>
        )}

        <form onSubmit={handleFormSubmit} autoComplete="off" className="space-y-5" id="archive_project_form">
          {/* Sections 1 & 2: Classification + Titles (single row on wide screens) */}
          <div className="space-y-2.5" id="section_classification">
            <h3 className="text-[13px] font-black uppercase text-[#277D38] tracking-wider border-b border-[#277D38]/10 pb-0.5 inline-block">
              {lang === 'ar' ? 'أولاً: التصنيف ومسمى المشروع' : '1. Classification & Project Titles'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3" id="classification_inputs">
              {/* Department Dropdown */}
              <div className="space-y-1" id="field_dept">
                <label className={labelClass}>
                  {lang === 'ar' ? 'القسم الهندسي *' : 'Department *'}
                </label>
                <select
                  value={deptId}
                  onChange={(e) => setDeptId(e.target.value as DepartmentId)}
                  className={selectClass}
                  id="select_dept"
                >
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>
                      {lang === 'ar' ? d.nameAr : d.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              {/* Project Type Dropdown */}
              <div className="space-y-1" id="field_type">
                <label className={labelClass}>
                  {lang === 'ar' ? 'نوع المشروع *' : 'Project Type *'}
                </label>
                <select
                  value={typeId}
                  onChange={(e) => setTypeId(e.target.value as ProjectTypeId)}
                  className={selectClass}
                  id="select_type"
                >
                  {availableProjectTypes.map(t => (
                    <option key={t.id} value={t.id}>
                      {lang === 'ar' ? t.nameAr : t.nameEn}
                    </option>
                  ))}
                </select>
              </div>

              {/* Project Name Arabic */}
              <div className="space-y-1" id="field_name_ar">
                <label className={labelClass}>
                  {lang === 'ar' ? 'اسم المشروع (عربي) *' : 'Project Name (Arabic) *'}
                </label>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  className={inputClass}
                  id="input_name_ar"
                />
              </div>

              {/* Project Name English */}
              <div className="space-y-1" id="field_name_en">
                <label className={labelClass}>
                  {lang === 'ar' ? 'اسم المشروع (إنجليزي) *' : 'Project Name (English) *'}
                </label>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className={inputClass}
                  id="input_name_en"
                  dir="ltr"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Technical Specifications */}
          <div className="space-y-2.5" id="section_specs">

            <div className={`grid grid-cols-2 sm:grid-cols-3 ${showBuildingMetrics ? 'lg:grid-cols-6' : 'lg:grid-cols-4'} gap-3`} id="specs_inputs">
              {/* Year */}
              <div className="space-y-1" id="field_year">
                <label className={`${labelClass} flex items-center gap-1`}>
                  <Calendar className="w-3 h-3 text-brand-primary shrink-0" />
                  <span>{lang === 'ar' ? 'سنة التنفيذ *' : 'Year *'}</span>
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  autoComplete="off"
                  value={year}
                  onKeyDown={preventNegativeNumberKey}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === '' || Number(value) >= 0) setYear(Number(value));
                  }}
                  placeholder="2026"
                  className={numberInputClass}
                  id="input_year"
                />
              </div>

              {showBuildingMetrics && (
                <>
                  {/* Floors */}
                  <div className="space-y-1" id="field_floors">
                    <label className={`${labelClass} flex items-center gap-1`}>
                      <Layers className="w-3 h-3 text-brand-primary shrink-0" />
                      <span>{lang === 'ar' ? 'الطوابق *' : 'Floors *'}</span>
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      autoComplete="off"
                      value={floors}
                      onKeyDown={preventNegativeNumberKey}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value === '' || Number(value) >= 0) setFloors(value);
                      }}
                      placeholder={lang === 'ar' ? '٥' : '5'}
                      className={numberInputClass}
                      id="input_floors"
                    />
                  </div>

                  {/* Area */}
                  <div className="space-y-1" id="field_area">
                    <label className={`${labelClass} flex items-center gap-1`}>
                      <Maximize className="w-3 h-3 text-brand-primary shrink-0" />
                      <span>{lang === 'ar' ? 'المساحة (م²) *' : 'Area (m²) *'}</span>
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      autoComplete="off"
                      value={totalArea}
                      onKeyDown={preventNegativeNumberKey}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value === '' || Number(value) >= 0) setTotalArea(value);
                      }}
                      placeholder={lang === 'ar' ? '٢٥٠٠' : '2500'}
                      className={numberInputClass}
                      id="input_area"
                    />
                  </div>
                </>
              )}

              {/* Client Arabic */}
              <div className="space-y-1" id="field_client_ar">
                <label className={`${labelClass} flex items-center gap-1`}>
                  <User className="w-3 h-3 text-brand-primary shrink-0" />
                  <span>{lang === 'ar' ? 'العميل (عربي) *' : 'Client (Arabic) *'}</span>
                </label>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={clientAr}
                  onChange={(e) => setClientAr(e.target.value)}
                  className={inputClass}
                  id="input_client_ar"
                />
              </div>

              {/* Client English */}
              <div className="space-y-1" id="field_client_en">
                <label className={`${labelClass} flex items-center gap-1`}>
                  <User className="w-3 h-3 text-brand-primary shrink-0" />
                  <span>{lang === 'ar' ? 'العميل (إنجليزي) *' : 'Client (English) *'}</span>
                </label>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  value={clientEn}
                  onChange={(e) => setClientEn(e.target.value)}
                  className={inputClass}
                  id="input_client_en"
                  dir="ltr"
                />
              </div>

              {isEnvironmental ? (
                <div className="space-y-1" id="field_funded_by">
                  <label className={`${labelClass} flex items-center gap-1`}>
                    <Landmark className="w-3 h-3 text-brand-primary shrink-0" />
                    <span>{lang === 'ar' ? 'ممول من *' : 'Funded by *'}</span>
                  </label>
                  <select
                    required
                    value={fundedBy}
                    onChange={(e) => setFundedBy(e.target.value as FundedById | '')}
                    className={selectClass}
                    id="select_funded_by"
                  >
                    <option value="">
                      {lang === 'ar' ? 'اختر الجهة الممولة' : 'Select funder'}
                    </option>
                    {FUNDED_BY_OPTIONS.map(option => (
                      <option key={option.id} value={option.id}>
                        {lang === 'ar' ? option.nameAr : option.nameEn}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-1" id="field_value_en">
                  <label className={`${labelClass} flex items-center gap-1`}>
                    <DollarSign className="w-3 h-3 text-brand-primary shrink-0" />
                    <span>{lang === 'ar' ? 'قيمة المشروع *' : 'Project Value *'}</span>
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="off"
                    value={valueEn}
                    onChange={(e) => setValueEn(e.target.value)}
                    placeholder="e.g. 750,000 JOD"
                    className={inputClass}
                    id="input_value_en"
                    dir="ltr"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Scope of Work Descriptions */}
          <div className="space-y-2.5" id="section_scopes">

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3" id="scopes_inputs">
              {/* Scope Ar */}
              <div className="space-y-1" id="field_scope_ar">
                <label className={`${labelClass} flex items-center gap-1`}>
                  <Briefcase className="w-3 h-3 text-brand-primary shrink-0" />
                  <span>{lang === 'ar' ? 'نطاق العمل (عربي) *' : 'Scope of Work (Arabic) *'}</span>
                </label>
                <textarea
                  rows={4}
                  required
                  autoComplete="off"
                  value={descAr}
                  onChange={(e) => setDescAr(e.target.value)}
                  placeholder="تفصيل نطاق عمل شركة المستقبل الاستشارية..."
                  className={`${inputClass} resize-none`}
                  id="textarea_scope_ar"
                />
              </div>

              {/* Scope En */}
              <div className="space-y-1" id="field_scope_en">
                <label className={`${labelClass} flex items-center gap-1`}>
                  <Briefcase className="w-3 h-3 text-brand-primary shrink-0" />
                  <span>{lang === 'ar' ? 'نطاق العمل (إنجليزي) *' : 'Scope of Work (English) *'}</span>
                </label>
                <textarea
                  rows={4}
                  required
                  autoComplete="off"
                  value={descEn}
                  onChange={(e) => setDescEn(e.target.value)}
                  placeholder="Architectural, MEP, structural consultancies..."
                  className={`${inputClass} resize-none`}
                  id="textarea_scope_en"
                  dir="ltr"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Grouped Upload zones */}
          <div className="space-y-2.5" id="section_uploads">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="text-[13px] font-black uppercase text-[#277D38] tracking-wider border-b border-[#277D38]/10 pb-0.5 inline-block">
                {lang === 'ar' ? 'ثانياً: أرشفة الملفات والمخططات' : '2. Document Uploads'}
              </h3>
              <p className="text-[10px] text-brand-gray/40 font-bold">
                {lang === 'ar'
                  ? 'PDF, Word, Excel ,DWG — حتى ٥٠ ميغابايت لكل ملف'
                  : 'PDF, Word, Excel, DWG — up to 50MB per file'}
              </p>
            </div>

            <div className={`grid grid-cols-1 sm:grid-cols-2 ${isEnvironmental ? 'xl:grid-cols-3' : 'xl:grid-cols-4'} gap-3`} id="uploads_grid">
              {documentCategories.map((category) => {
                const isDraggingThis = draggingCategory === category.id;
                const categoryFiles = uploads[category.id] || [];

                return (
                  <div key={category.id} className="space-y-2 bg-brand-bg/5 p-2.5 rounded-lg border border-brand-gray/5" id={`category_container_${category.id}`}>
                    <label className="block text-[11px] font-extrabold text-brand-gray/80 leading-tight">
                      {lang === 'ar' ? category.labelAr : category.labelEn}
                    </label>

                    {/* Draggable Zone Box */}
                    <div
                      onDragOver={(e) => handleDragOver(e, category.id)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, category.id)}
                      onClick={() => fileInputRefs.current[category.id]?.click()}
                      className={`border-2 border-dashed rounded-lg p-3 text-center transition-all duration-200 cursor-pointer flex flex-col items-center justify-center gap-1 min-h-[72px] ${
                        isDraggingThis 
                          ? 'border-[#277D38] bg-[#277D38]/5 shadow-inner' 
                          : 'border-brand-gray/15 hover:border-brand-gray/30 bg-white'
                      }`}
                      id={`dropzone_${category.id}`}
                    >
                      <input
                        type="file"
                        multiple
                        ref={(el) => {
                          fileInputRefs.current[category.id] = el;
                        }}
                        onChange={(e) => handleFileChange(e, category.id)}
                        className="hidden"
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.dwg"
                        id={`file_input_${category.id}`}
                      />
                      
                      <UploadCloud className="w-5 h-5 text-[#277D38]" />
                      <div className="text-[11px] font-extrabold text-brand-gray">
                        {lang === 'ar' ? 'اسحب أو تصفح' : 'Drag or browse'}
                      </div>
                    </div>

                    {/* Selected File Chips & Progress */}
                    {categoryFiles.length > 0 && (
                      <div className="flex flex-col gap-1.5 pt-1" id={`chips_container_${category.id}`}>
                        {categoryFiles.map((fileState) => {
                          const isComplete = fileState.status === 'ready';
                          const isError = fileState.status === 'error';
                          const isStoring = fileState.status === 'storing';

                          return (
                            <div 
                              key={fileState.id}
                              className={`flex flex-col bg-white border rounded-xl px-3 py-2 text-xs font-semibold text-brand-gray relative overflow-hidden ${
                                isError ? 'border-red-200' : 'border-brand-gray/10'
                              }`}
                              id={`file_chip_${fileState.id}`}
                            >
                              {/* Background progress indicator bar */}
                              <div 
                                className={`absolute top-0 bottom-0 right-0 transition-all duration-150 pointer-events-none ${
                                  isError ? 'bg-red-50' : 'bg-[#277D38]/5'
                                }`}
                                style={{ width: isComplete ? '100%' : isStoring ? '60%' : `${fileState.progress}%` }}
                              ></div>

                              <div className="flex items-center justify-between z-10">
                                <div className="flex items-center gap-2 truncate max-w-[200px]" title={fileState.name}>
                                  {isComplete ? (
                                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                                  ) : isError ? (
                                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                                  ) : (
                                    <FileText className="w-4 h-4 text-brand-gray/40 shrink-0 animate-pulse" />
                                  )}
                                  <span className="truncate font-bold text-brand-gray">{fileState.name}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] text-brand-gray/40 font-bold">{fileState.size}</span>
                                  
                                  {/* Remove file button */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveFile(category.id, fileState.id);
                                    }}
                                    className="text-red-500 hover:text-red-700 cursor-pointer p-0.5"
                                    id={`remove_btn_${fileState.id}`}
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Status text */}
                              {isStoring && (
                                <div className="text-[9px] text-[#277D38] font-bold z-10 mt-1">
                                  <span>{lang === 'ar' ? 'جاري الحفظ محلياً...' : 'Saving locally...'}</span>
                                </div>
                              )}
                              {isError && (
                                <div className="text-[9px] text-red-600 font-bold z-10 mt-1">
                                  <span>{lang === 'ar' ? 'فشل الحفظ — أعد التحميل' : 'Save failed — re-upload'}</span>
                                </div>
                              )}
                              {isComplete && (
                                <div className="text-[9px] text-emerald-600 font-bold z-10 mt-1">
                                  <span>{lang === 'ar' ? 'جاهز للأرشفة' : 'Ready to archive'}</span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Form Actions (Save, Cancel) */}
          <div className="flex justify-end gap-2.5 pt-3 border-t border-brand-gray/5" id="form_actions_buttons">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="px-5 py-2 rounded-lg border border-brand-gray/15 text-brand-gray hover:bg-brand-bg font-extrabold text-sm transition-all duration-200 cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              id="cancel_form_btn"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            
            <button
              type="submit"
              disabled={isSubmitting || hasStoringFiles || hasFailedFiles}
              className="px-6 py-2 rounded-lg bg-[#277D38] hover:bg-[#2B5930] text-white font-extrabold text-sm transition-all duration-200 cursor-pointer shadow-md flex items-center gap-2 hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
              id="save_form_btn"
            >
              <CheckCircle className="w-4.5 h-4.5" />
              <span>
                {isSubmitting
                  ? (lang === 'ar' ? 'جاري الأرشفة...' : 'Archiving...')
                  : (lang === 'ar' ? 'حفظ وأرشفة المشروع' : 'Save & Archive Project')}
              </span>
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
