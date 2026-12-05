import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Search, 
  Sparkles, 
  ArrowLeft, 
  ArrowRight, 
  BookOpen, 
  Compass, 
  Layers, 
  FolderOpen, 
  FileText,
  AlertCircle
} from 'lucide-react';
import { Department, Project, ProjectType, Language, DepartmentId } from '../types';
import {
  enrichProjectsForSearch,
  countDocumentsWithExtractedText,
  countSearchableDocuments,
  projectsNeedTextEnrichment,
  toAiSearchPayload
} from '../utils/textExtraction';
import { getDocumentCategoriesForDepartment, getProjectTypesForDepartment } from '../data';

const METADATA_SCOPE = 'metadata';

interface AISearchScreenProps {
  lang: Language;
  projects: Project[];
  departments: Department[];
  projectTypes: ProjectType[];
  onBack: () => void;
  onOpenProjectDocuments: (projectId: string) => void;
  onUpdateProjects?: (projects: Project[]) => void;
}

interface Citation {
  projectId: string;
  projectNameAr?: string;
  projectNameEn?: string;
  documentId?: string;
  documentNameAr?: string;
  documentNameEn?: string;
}

interface AISearchResult {
  answer: string;
  citations: Citation[];
  usedExcerpts?: boolean;
}

export default function AISearchScreen({
  lang,
  projects,
  departments,
  projectTypes,
  onBack,
  onOpenProjectDocuments,
  onUpdateProjects
}: AISearchScreenProps) {
  const [query, setQuery] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState<string>('');
  const [selectedTypeId, setSelectedTypeId] = useState<string>('');
  const [selectedDocScope, setSelectedDocScope] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState<'extracting' | 'asking' | null>(null);
  const [result, setResult] = useState<AISearchResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasDocumentsWithExtractedText = countSearchableDocuments(projects) > 0;
  const hasSearchScope = Boolean(selectedDeptId && selectedTypeId && selectedDocScope);
  const visibleProjectTypes = selectedDeptId
    ? getProjectTypesForDepartment(selectedDeptId as DepartmentId)
    : [];
  const visibleDocCategories = selectedDeptId
    ? getDocumentCategoriesForDepartment(selectedDeptId as DepartmentId)
    : [];
  const scopedProjects = selectedDeptId && selectedTypeId
    ? projects.filter(
        (p) => p.departmentId === selectedDeptId && p.projectTypeId === selectedTypeId
      )
    : [];
  const selectedCategory = visibleDocCategories.find((c) => c.id === selectedDocScope);
  const scopedDocuments = selectedDocScope && selectedDocScope !== METADATA_SCOPE
    ? scopedProjects.flatMap((p) => (p.documents || []).filter((d) => d.type === selectedDocScope))
    : [];
  const canAskAi = Boolean(query.trim() && hasSearchScope && !isLoading);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const queryStr = query.trim();
    if (!queryStr) return;

    if (!selectedDeptId || !selectedTypeId || !selectedDocScope) {
      setError(
        lang === 'ar'
          ? 'اختر القسم ونوع المنشأة وفئة المستند أولاً.'
          : 'Select a department, facility type, and document category first.'
      );
      return;
    }

    console.log('[Browser Console AI Search Step 1] Query submitted:', queryStr);

    setIsLoading(true);
    setLoadingStage(selectedDocScope === METADATA_SCOPE ? 'asking' : 'extracting');
    setError(null);
    setResult(null);

    try {
      console.log('[Browser Console AI Search Step 2] Filtering projects. Dept:', selectedDeptId, 'Type:', selectedTypeId, 'Doc scope:', selectedDocScope);
      const filteredProjects = projects.filter(
        (p) => p.departmentId === selectedDeptId && p.projectTypeId === selectedTypeId
      );

      const scopedForAi = filteredProjects.map((project) => ({
        ...project,
        documents: selectedDocScope === METADATA_SCOPE
          ? []
          : (project.documents || []).filter((doc) => doc.type === selectedDocScope)
      }));
      console.log('[Browser Console AI Search Step 3] Active search context contains', scopedForAi.length, 'projects and', scopedForAi.reduce((n, p) => n + (p.documents?.length || 0), 0), 'documents');

      let projectsToSend = scopedForAi;
      if (selectedDocScope !== METADATA_SCOPE && projectsNeedTextEnrichment(scopedForAi)) {
        console.log('[Browser Console AI Search Step 4] Enriching selected category files only...');
        projectsToSend = await enrichProjectsForSearch(scopedForAi);
        const documentsWithText = countDocumentsWithExtractedText(projectsToSend);
        console.log('[Browser Console AI Search Step 5] Documents with extracted text in search context:', documentsWithText);

        if (onUpdateProjects) {
          const enrichedById = new Map(projectsToSend.map((p) => [p.id, p]));
          const mergedProjects = projects.map((p) => {
            const enriched = enrichedById.get(p.id);
            if (!enriched) return p;
            const otherDocs = (p.documents || []).filter((d) => d.type !== selectedDocScope);
            return { ...p, documents: [...otherDocs, ...(enriched.documents || [])] };
          });
          onUpdateProjects(mergedProjects);
        }
      } else {
        console.log('[Browser Console AI Search Step 4] Skipping extraction — text already available or metadata-only.');
      }

      setLoadingStage('asking');
      console.log('[Browser Console AI Search Step 6] Sending POST request to backend API endpoint "/api/ai-search"...');
      const response = await fetch('/api/ai-search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: queryStr,
          projects: toAiSearchPayload(projectsToSend, queryStr)
        })
      });

      console.log('[Browser Console AI Search Step 7] Received response from backend server. Status:', response.status, response.statusText);

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        const serverErrorMsg = errJson.error || errJson.message;
        const completeError = serverErrorMsg 
          ? `${lang === 'ar' ? 'خطأ من الخادم' : 'Server error'}: ${serverErrorMsg}`
          : (lang === 'ar' ? 'فشل الاتصال بخادم الذكاء الاصطناعي. يرجى التأكد من تكوين مفتاح API.' : 'Failed to connect to AI server. Please make sure ANTHROPIC_API_KEY is configured.');
        throw new Error(completeError);
      }

      const data = await response.json();
      console.log('[Browser Console AI Search Step 8] Successfully parsed search answer and citations JSON:', data);
      setResult(data);
    } catch (err: any) {
      console.error('[Browser Console AI Search Step Error] Search process failed:', err);
      const fallback = lang === 'ar' ? 'حدث خطأ أثناء البحث الذكي.' : 'An error occurred during AI search.';
      const networkMsg = lang === 'ar'
        ? 'تعذر الاتصال بالخادم. تأكد أن التطبيق يعمل عبر npm run dev على المنفذ 3000.'
        : 'Could not reach the server. Make sure the app is running via npm run dev on port 3000.';
      const message = err?.message?.includes('fetch failed') || err?.name === 'TypeError'
        ? networkMsg
        : (err.message || fallback);
      setError(message);
    } finally {
      setIsLoading(false);
      setLoadingStage(null);
    }
  };

  // Safe helper to render simple markdown tags (**bold**, # headers, * bullets)
  const renderBoldText = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="font-extrabold text-[#277D38] bg-emerald-50 px-1 rounded">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return part;
    });
  };

  const formatMarkdown = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      const content = line.trim();
      if (!content) return <div key={idx} className="h-3"></div>;

      // Headers
      if (content.startsWith('### ')) {
        return <h4 key={idx} className="text-xs font-black text-brand-gray mt-3 mb-1.5 flex items-center gap-1.5">{content.substring(4)}</h4>;
      }
      if (content.startsWith('## ')) {
        return <h3 key={idx} className="text-sm font-black text-brand-gray mt-4 mb-2 border-b border-brand-gray/5 pb-1 flex items-center gap-1.5">{content.substring(3)}</h3>;
      }
      if (content.startsWith('# ')) {
        return <h2 key={idx} className="text-base font-black text-[#277D38] mt-5 mb-2.5 flex items-center gap-1.5">{content.substring(2)}</h2>;
      }

      // Bullets
      if (content.startsWith('* ') || content.startsWith('- ')) {
        return (
          <li key={idx} className="list-disc list-inside text-xs leading-relaxed text-brand-gray/90 my-1 ms-2">
            {renderBoldText(content.substring(2))}
          </li>
        );
      }

      return (
        <p key={idx} className="text-xs leading-relaxed text-brand-gray/90 my-1.5">
          {renderBoldText(content)}
        </p>
      );
    });
  };

  return (
    <div className="w-full" id="ai_search_screen_root">
      {/* Back Button */}
      <div className="mb-6 flex justify-between items-center" id="search_nav">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-xs font-bold text-brand-gray/70 hover:text-brand-primary bg-white border border-brand-gray/10 px-4 py-2 rounded-xl hover:shadow-sm transition-all duration-200 cursor-pointer"
          id="search_back_btn"
        >
          {lang === 'ar' ? (
            <>
              <ArrowRight className="w-4 h-4 text-brand-primary" />
              <span>العودة للرئيسية</span>
            </>
          ) : (
            <>
              <ArrowLeft className="w-4 h-4 text-brand-primary" />
              <span>Back to Dashboard</span>
            </>
          )}
        </button>

        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#277D38] bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-100" id="ai_badge">
          <Sparkles className="w-3.5 h-3.5 animate-pulse text-[#277D38]" />
          <span>{lang === 'ar' ? 'محرك البحث المعزز بالذكاء الاصطناعي (RAG)' : 'AI-Powered RAG Engine'}</span>
        </div>
      </div>

      {/* Screen Title */}
      <div className="text-center max-w-2xl mx-auto mb-8" id="search_title_box">
        <h1 className="text-2xl md:text-3xl font-black text-brand-gray tracking-tight mb-2" style={{ fontFamily: 'var(--font-sans)' }}>
          {lang === 'ar' ? 'البحث الذكي في المخططات والمستندات المرفقة' : 'Semantic Search across Project Blueprints'}
        </h1>
        <p className="text-xs md:text-sm text-brand-gray/60 font-medium">
          {lang === 'ar' 
            ? 'اختر القسم، نوع المنشأة، ثم فئة المستند (أو بيانات المشروع فقط). المساعد يقرأ المقاطع الأقرب لسؤالك حتى يكون الجواب أسرع وضمن حد الرموز.'
            : 'Choose department, facility type, then a document category (or project details only). The assistant reads the passages closest to your question so answers stay faster and within the token limit.'}
        </p>
      </div>

      {/* No Extracted Documents Warn Alert */}
      {!hasDocumentsWithExtractedText && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-center text-amber-900 mb-8 max-w-3xl mx-auto relative overflow-hidden shadow-sm" id="no_documents_warning">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-100/30 rounded-full blur-xl pointer-events-none"></div>
          <AlertCircle className="w-8 h-8 text-amber-600 mx-auto mb-2" />
          <h3 className="font-extrabold text-sm mb-1 text-amber-800">
            {lang === 'ar' ? 'لا توجد وثائق مؤرشفة للبحث فيها بعد' : 'No archived documents to search yet'}
          </h3>
          <p className="text-xs text-amber-700/95 max-w-xl mx-auto leading-relaxed font-semibold">
            {lang === 'ar' 
              ? 'تنبيه: كافة المشاريع الحالية لا تحتوي على ملفات ذات نصوص مستخرجة للبحث فيها. يرجى الانتقال لتفاصيل أي مشروع ورفع مستندات (مثل PDF أو Word أو كودات) لاستخراج النصوص برمجياً وفهرستها تلقائياً بالذكاء الاصطناعي.'
              : 'Attention: Currently, none of the archived projects contain documents with programmatically extracted text. Please navigate to any project details and upload file attachments (like PDFs, Word files, or building codes) to auto-extract and index their texts.'}
          </p>
        </div>
      )}

      {/* Form and Filters */}
      <div className="bg-white rounded-3xl p-6 md:p-8 border border-brand-gray/10 shadow-sm mb-8" id="search_form_card">
        <form onSubmit={handleSearch} className="space-y-6" id="ai_search_form" autoComplete="off">
          {/* Filters Grid — required before asking so the full archive is not sent */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5" id="search_filters_section">
            {/* Department Filter */}
            <div className="space-y-2" id="filter_dept_group">
              <label className="block text-xs font-bold text-brand-gray/60 uppercase tracking-wider">
                {lang === 'ar' ? '1. القسم الهندسي (مطلوب)' : '1. Engineering Department (required)'}
              </label>
              <div className="flex flex-wrap gap-2" id="dept_filter_buttons">
                {departments.map(dept => (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => {
                      setSelectedDeptId(dept.id);
                      setSelectedTypeId('');
                      setSelectedDocScope('');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all duration-150 cursor-pointer ${
                      selectedDeptId === dept.id
                        ? 'bg-[#277D38] text-white border-[#277D38]'
                        : 'bg-white text-brand-gray/60 border-brand-gray/15 hover:border-brand-gray/30'
                    }`}
                    id={`filter_dept_btn_${dept.id}`}
                  >
                    {lang === 'ar' ? dept.nameAr : dept.nameEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Project Type Filter */}
            <div className="space-y-2" id="filter_type_group">
              <label className="block text-xs font-bold text-brand-gray/60 uppercase tracking-wider">
                {lang === 'ar' ? '2. نوع المنشأة (مطلوب)' : '2. Facility / Building Type (required)'}
              </label>
              <div className="flex flex-wrap gap-2" id="type_filter_buttons">
                {!selectedDeptId ? (
                  <p className="text-xs font-semibold text-brand-gray/45 py-1.5" id="type_filter_hint">
                    {lang === 'ar' ? 'اختر القسم أولاً لعرض أنواع المنشآت.' : 'Select a department first to see facility types.'}
                  </p>
                ) : (
                  visibleProjectTypes.map(type => (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => {
                        setSelectedTypeId(type.id);
                        setSelectedDocScope('');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all duration-150 cursor-pointer ${
                        selectedTypeId === type.id
                          ? 'bg-[#277D38] text-white border-[#277D38]'
                          : 'bg-white text-brand-gray/60 border-brand-gray/15 hover:border-brand-gray/30'
                      }`}
                      id={`filter_type_btn_${type.id}`}
                    >
                      {lang === 'ar' ? type.nameAr : type.nameEn}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Document category — required so files are not all extracted at once */}
          <div className="space-y-2" id="filter_doc_group">
            <label className="block text-xs font-bold text-brand-gray/60 uppercase tracking-wider">
              {lang === 'ar' ? '3. ماذا تريد أن يقرأ المساعد؟ (مطلوب)' : '3. What should the assistant read? (required)'}
            </label>
            {!selectedTypeId ? (
              <p className="text-xs font-semibold text-brand-gray/45 py-1.5" id="doc_filter_hint">
                {lang === 'ar' ? 'اختر نوع المنشأة أولاً لعرض فئات المستندات.' : 'Select a facility type first to see document categories.'}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2" id="doc_filter_buttons">
                <button
                  type="button"
                  onClick={() => setSelectedDocScope(METADATA_SCOPE)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all duration-150 cursor-pointer ${
                    selectedDocScope === METADATA_SCOPE
                      ? 'bg-[#277D38] text-white border-[#277D38]'
                      : 'bg-white text-brand-gray/60 border-brand-gray/15 hover:border-brand-gray/30'
                  }`}
                  id="filter_doc_metadata_btn"
                >
                  {lang === 'ar' ? 'بيانات المشروع فقط (أسرع)' : 'Project details only (fastest)'}
                </button>
                {visibleDocCategories.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => setSelectedDocScope(category.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all duration-150 cursor-pointer ${
                      selectedDocScope === category.id
                        ? 'bg-[#277D38] text-white border-[#277D38]'
                        : 'bg-white text-brand-gray/60 border-brand-gray/15 hover:border-brand-gray/30'
                    }`}
                    id={`filter_doc_btn_${category.id}`}
                  >
                    {lang === 'ar' ? category.labelAr : category.labelEn}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            className={`rounded-2xl px-4 py-3 text-xs font-semibold leading-relaxed ${
              hasSearchScope
                ? 'bg-emerald-50 text-[#277D38] border border-emerald-100'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
            id="search_scope_hint"
          >
            {!selectedDeptId || !selectedTypeId ? (
              lang === 'ar'
                ? 'ابدأ بالقسم ونوع المنشأة، ثم اختر فئة المستند. لا تُرسل كل الملفات دفعة واحدة.'
                : 'Start with department and facility type, then pick a document category. Not every file is sent at once.'
            ) : !selectedDocScope ? (
              lang === 'ar'
                ? `يوجد ${scopedProjects.length} مشروع في هذا النطاق. اختر فئة مستند (مثل ESIA) أو «بيانات المشروع فقط» للأسئلة العامة.`
                : `${scopedProjects.length} project${scopedProjects.length === 1 ? '' : 's'} in this scope. Pick a document category (for example ESIA) or “Project details only” for general questions.`
            ) : selectedDocScope === METADATA_SCOPE ? (
              lang === 'ar'
                ? `سيُجاب من بيانات ${scopedProjects.length} مشروع فقط — دون قراءة الملفات المرفقة.`
                : `Answer will use details from ${scopedProjects.length} project${scopedProjects.length === 1 ? '' : 's'} only — attached files will not be read.`
            ) : (
              lang === 'ar'
                ? `سيتم قراءة ${scopedDocuments.length} ملف من فئة «${selectedCategory?.labelAr || ''}» عبر ${scopedProjects.length} مشروع.`
                : `Will read ${scopedDocuments.length} file${scopedDocuments.length === 1 ? '' : 's'} in “${selectedCategory?.labelEn || ''}” across ${scopedProjects.length} project${scopedProjects.length === 1 ? '' : 's'}.`
            )}
          </div>

          {/* Main Search Bar */}
          <div className="pt-2 border-t border-brand-gray/10" id="search_input_container">
            <div className="relative">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'اكتب سؤالك هنا... (مثال: ما هي الأكواد المستخدمة لمشروع مستشفى النور؟)' : 'Ask anything... (e.g. What are the concrete quantities for hospitals?)'}
                className="w-full bg-brand-bg/40 border-2 border-brand-gray/10 focus:border-[#277D38] rounded-2xl px-12 py-4 text-sm font-semibold text-brand-gray focus:outline-none focus:bg-white transition-all duration-200 disabled:opacity-60"
                id="ai_query_input"
                name="ai_query"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                disabled={!hasSearchScope || isLoading}
              />
              <Search className="absolute right-4 top-4.5 w-5 h-5 text-brand-gray/40" style={{ left: lang === 'en' ? 'auto' : undefined, right: lang === 'en' ? undefined : '1rem' }} />
              <button
                type="submit"
                disabled={!canAskAi}
                className={`absolute left-3 top-2.5 px-5 py-2 rounded-xl text-xs font-black text-white flex items-center gap-1.5 transition-all duration-200 z-10 ${
                  canAskAi
                    ? 'bg-[#277D38] hover:bg-[#2B5930] cursor-pointer shadow-sm hover:-translate-y-0.5' 
                    : 'bg-brand-gray/20 cursor-not-allowed'
                }`}
                style={{ left: lang === 'ar' ? '0.75rem' : 'auto', right: lang === 'ar' ? 'auto' : '0.75rem' }}
                id="submit_query_btn"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'اسأل المساعد' : 'Ask AI'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="bg-white rounded-3xl p-12 text-center border border-brand-gray/10 shadow-sm flex flex-col items-center justify-center gap-4" id="search_loading_state">
          <div className="relative w-16 h-16" id="loading_spinner_wrapper">
            {/* Spinning outward rings mimicking layout blueprint scanning */}
            <div className="absolute inset-0 rounded-full border-4 border-[#277D38]/10 border-t-[#277D38] animate-spin"></div>
            <div className="absolute inset-2 rounded-full border-4 border-emerald-500/5 border-t-emerald-500 animate-spin" style={{ animationDirection: 'reverse' }}></div>
            <Sparkles className="absolute inset-0 m-auto w-5 h-5 text-[#277D38] animate-pulse" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-black text-brand-gray">
              {loadingStage === 'extracting'
                ? (lang === 'ar' ? 'جاري قراءة ملفات الفئة المختارة...' : 'Reading the selected document category...')
                : (lang === 'ar' ? 'جاري استنباط الإجابة...' : 'Compiling the answer...')}
            </h3>
            <p className="text-[11px] text-brand-gray/50 font-bold">
              {loadingStage === 'extracting'
                ? (lang === 'ar' ? 'يتم استخراج النص من الملفات المختارة فقط، وليس من كل الأرشيف' : 'Extracting text from the chosen files only, not the full archive')
                : (lang === 'ar' ? 'يتم إرسال مقاطع الملفات الأقرب لسؤالك فقط — وليس الملف كاملاً' : 'Only the file passages closest to your question are sent — not the full file')}
            </p>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200/50 rounded-2xl p-4 flex items-start gap-3 text-red-800" id="search_error_state">
          <AlertCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
          <div className="space-y-1">
            <h4 className="text-xs font-black">{lang === 'ar' ? 'خطأ في عملية البحث' : 'Search Process Failed'}</h4>
            <p className="text-xs font-medium leading-relaxed">{error}</p>
          </div>
        </div>
      )}

      {/* Results Area */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
          id="search_result_container"
        >
          {/* Main Answer Card */}
          <div className="bg-white rounded-3xl p-6 md:p-8 border-2 border-emerald-500/20 shadow-sm relative overflow-hidden" id="answer_card">
            {/* Glow accent */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>
            
            <div className="flex items-center gap-2 mb-4" id="answer_header">
              <div className="w-8 h-8 bg-emerald-50 text-[#277D38] rounded-xl flex items-center justify-center">
                <Sparkles className="w-4.5 h-4.5 text-[#277D38]" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-[#277D38] uppercase tracking-wider">{lang === 'ar' ? 'إجابة مساعد المستقبل الذكي' : 'MOSTAQBAL Intelligent AI Answer'}</h3>
                <p className="text-[10px] text-brand-gray/40 font-bold">{lang === 'ar' ? 'مبنية بالكامل على مستندات المشروع الأصلية' : 'Compiled strictly from verified documents'}</p>
              </div>
            </div>

            {/* Structured Text Display */}
            <div className="space-y-1 border-t border-brand-gray/5 pt-4 text-brand-gray" id="formatted_ai_answer">
              {formatMarkdown(result.answer)}
            </div>
            {result.usedExcerpts && (
              <p className="mt-4 text-[10px] font-semibold text-brand-gray/45 leading-relaxed" id="excerpt_scope_note">
                {lang === 'ar'
                  ? 'الملفات الكبيرة لا تُحلل كاملة. أُخذت فقط المقاطع الأقرب لسؤالك حتى لا يتجاوز حد الرموز.'
                  : 'Large files are not analyzed in full. Only the passages closest to your question were used, so the token limit is not exceeded.'}
              </p>
            )}
          </div>

          {/* Citations & Sources Section */}
          <div className="space-y-3" id="citations_section">
            <h3 className="text-xs font-extrabold text-brand-gray/60 uppercase tracking-wider flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#277D38]" />
              <span>{lang === 'ar' ? 'المستندات والمشاريع المرجعية المستخدمة كدليل' : 'Retrieved Reference Sources & Engineering Proofs'}</span>
            </h3>

            {result.citations && result.citations.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="citations_grid">
                {result.citations.map((cite, index) => {
                  return (
                    <div
                      key={index}
                      onClick={() => onOpenProjectDocuments(cite.projectId)}
                      className="bg-white rounded-2xl p-4 border border-brand-gray/10 hover:border-[#277D38] hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between gap-3 group"
                      id={`citation_card_${index}`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-brand-gray/40">
                          <FolderOpen className="w-3.5 h-3.5 text-[#277D38]/60" />
                          <span>{lang === 'ar' ? 'المشروع المرتبط' : 'Linked Project'}</span>
                        </div>
                        <h4 className="text-xs font-black text-brand-gray group-hover:text-[#277D38] transition-colors">
                          {lang === 'ar' ? (cite.projectNameAr || cite.projectId) : (cite.projectNameEn || cite.projectId)}
                        </h4>
                      </div>

                      {cite.documentId && (
                        <div className="bg-brand-bg/60 rounded-xl p-2.5 border border-brand-gray/5 flex items-start gap-2" id={`cite_doc_box_${index}`}>
                          <FileText className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                          <div className="min-w-0">
                            <span className="block text-[9px] font-black text-brand-gray/40 uppercase tracking-wide">{lang === 'ar' ? 'المستند الدليل' : 'Proof Document'}</span>
                            <span className="block text-[10px] font-extrabold text-brand-gray/80 truncate">
                              {lang === 'ar' ? (cite.documentNameAr || cite.documentId) : (cite.documentNameEn || cite.documentId)}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="text-[10px] font-bold text-[#277D38] flex items-center gap-1 justify-end pt-1 border-t border-brand-gray/5 mt-1 group-hover:underline">
                        <span>{lang === 'ar' ? 'تصفح مستندات هذا المشروع' : 'Browse Project Files'}</span>
                        {lang === 'ar' ? <ArrowLeft className="w-3 h-3" /> : <ArrowRight className="w-3 h-3" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-6 text-center border border-brand-gray/10 text-xs font-bold text-brand-gray/50" id="no_citations_box">
                {lang === 'ar' ? 'لا توجد مراجع محددة.' : 'No precise document reference cards returned.'}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}
