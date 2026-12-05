/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { 
  ArrowLeft, 
  ArrowRight, 
  Search, 
  Calendar, 
  User, 
  DollarSign, 
  FileText, 
  FilterX, 
  Grid, 
  List,
  FolderOpen,
  Landmark
} from 'lucide-react';
import { Department, ProjectType, Project, Language } from '../types';
import { getFundedByLabel, isEnvironmentalDepartment } from '../data';

interface ProjectsListScreenProps {
  lang: Language;
  department: Department;
  projectType: ProjectType;
  projects: Project[];
  onSelectProject: (projectId: string) => void;
  onBack: () => void;
}

export default function ProjectsListScreen({
  lang,
  department,
  projectType,
  projects,
  onSelectProject,
  onBack
}: ProjectsListScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const isEnvironmental = isEnvironmentalDepartment(department.id);

  // Filter projects by current department AND project type
  const filteredProjectsByCombo = useMemo(() => {
    return projects.filter(
      p => p.departmentId === department.id && p.projectTypeId === projectType.id
    );
  }, [projects, department.id, projectType.id]);

  // Extract all unique years available in this combo for dropdown filter
  const availableYears = useMemo(() => {
    const years = filteredProjectsByCombo.map(p => p.year.toString());
    return (['all', ...Array.from(new Set(years))] as string[]).sort((a, b) => b.localeCompare(a));
  }, [filteredProjectsByCombo]);

  // Apply search query and year filter
  const finalFilteredProjects = useMemo(() => {
    return filteredProjectsByCombo.filter(project => {
      const matchesYear = selectedYear === 'all' || project.year.toString() === selectedYear;
      
      const query = searchQuery.toLowerCase().trim();
      if (!query) return matchesYear;

      const name = (lang === 'ar' ? project.nameAr : project.nameEn).toLowerCase();
      const client = (lang === 'ar' ? project.clientAr : project.clientEn).toLowerCase();
      const desc = (lang === 'ar' ? project.descriptionAr : project.descriptionEn).toLowerCase();
      const yearStr = project.year.toString();

      const matchesSearch = 
        name.includes(query) || 
        client.includes(query) || 
        desc.includes(query) || 
        yearStr.includes(query);

      return matchesYear && matchesSearch;
    });
  }, [filteredProjectsByCombo, searchQuery, selectedYear, lang]);

  return (
    <div className="w-full" id="projects_list_section">
      {/* Top Controls & Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8" id="projects_list_top_nav">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-xs font-bold text-brand-gray/70 hover:text-brand-primary bg-white border border-brand-gray/10 px-4 py-2 rounded-xl hover:shadow-sm transition-all duration-200 cursor-pointer"
          id="projects_list_back_btn"
        >
          {lang === 'ar' ? (
            <>
              <ArrowRight className="w-4 h-4 text-brand-primary" />
              <span>رجوع إلى التصنيفات</span>
            </>
          ) : (
            <>
              <ArrowLeft className="w-4 h-4 text-brand-primary" />
              <span>Back to Classifications</span>
            </>
          )}
        </button>

        {/* Current Path Indicator */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-brand-gray/60 font-semibold" id="projects_list_breadcrumb">
          <span>{lang === 'ar' ? department.nameAr : department.nameEn}</span>
          <span className="text-brand-gray/30">/</span>
          <span className="text-brand-primary font-bold">{lang === 'ar' ? projectType.nameAr : projectType.nameEn}</span>
        </div>
      </div>

      {/* Grid Filtering Header */}
      <div className="bg-white rounded-2xl p-5 border border-brand-gray/10 shadow-sm mb-8 space-y-4" id="projects_filter_bar">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4" id="filter_controls_wrapper">
          {/* Live Search Input */}
          <div className="relative flex-1" id="search_field_container">
            <span className={`absolute inset-y-0 ${lang === 'ar' ? 'right-0 pr-3.5' : 'left-0 pl-3.5'} flex items-center text-brand-gray/40 pointer-events-none`}>
              <Search className="w-4.5 h-4.5" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'ar' ? 'البحث باسم المشروع، العميل، السنة...' : 'Search project, client, year...'}
              className={`w-full ${lang === 'ar' ? 'pr-11 pl-4' : 'pl-11 pr-4'} py-2.5 rounded-xl border border-brand-gray/15 focus:outline-none focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/10 text-xs bg-brand-bg/40 font-medium`}
              id="projects_search_input"
            />
          </div>

          {/* Filtering Dropdown and Layout Toggles */}
          <div className="flex items-center gap-3 shrink-0" id="filter_actions_container">
            {/* Year filter dropdown */}
            <div className="flex items-center gap-1.5" id="year_dropdown_container">
              <span className="text-[11px] font-bold text-brand-gray/50 uppercase">
                {lang === 'ar' ? 'السنة:' : 'Year:'}
              </span>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="bg-brand-bg/60 border border-brand-gray/15 text-xs text-brand-gray font-bold px-3 py-2 rounded-xl focus:outline-none focus:border-brand-primary"
                id="projects_year_select"
              >
                {availableYears.map(year => (
                  <option key={year} value={year}>
                    {year === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : year}
                  </option>
                ))}
              </select>
            </div>

            {/* Layout Toggle Buttons */}
            <div className="h-9 p-1 bg-brand-bg rounded-xl border border-brand-gray/10 flex items-center gap-1 shrink-0" id="layout_toggle_wrap">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-white text-brand-primary shadow-sm' : 'text-brand-gray/40 hover:text-brand-gray/70'}`}
                title={lang === 'ar' ? 'عرض شبكي' : 'Grid View'}
                id="layout_grid_btn"
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-lg transition-all ${viewMode === 'list' ? 'bg-white text-brand-primary shadow-sm' : 'text-brand-gray/40 hover:text-brand-gray/70'}`}
                title={lang === 'ar' ? 'عرض قائمة' : 'List View'}
                id="layout_list_btn"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Dynamic filter tags / counts info */}
        <div className="flex items-center justify-between text-xs text-brand-gray/50 border-t border-brand-gray/5 pt-3.5" id="filter_summary_row">
          <div className="font-bold flex items-center gap-1.5" id="filter_results_count">
            <FolderOpen className="w-4 h-4 text-brand-primary" />
            <span>
              {lang === 'ar' 
                ? `تم العثور على ${finalFilteredProjects.length} مشروع من أصل ${filteredProjectsByCombo.length}` 
                : `Found ${finalFilteredProjects.length} projects out of ${filteredProjectsByCombo.length}`}
            </span>
          </div>
          
          {(searchQuery || selectedYear !== 'all') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedYear('all');
              }}
              className="text-xs font-bold text-brand-primary hover:text-brand-dark-green flex items-center gap-1 cursor-pointer"
              id="clear_filters_btn"
            >
              <FilterX className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'إعادة تعيين الفلاتر' : 'Reset Filters'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Grid/List Container */}
      {finalFilteredProjects.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-white rounded-2xl p-16 border border-brand-gray/10 text-center flex flex-col items-center justify-center"
          id="no_projects_fallback"
        >
          <div className="bg-brand-bg p-4 rounded-full mb-4 text-brand-gray/30" id="fallback_icon_circle">
            <FilterX className="w-10 h-10" />
          </div>
          <h4 className="font-extrabold text-base text-brand-gray" style={{ fontFamily: 'var(--font-sans)' }}>
            {lang === 'ar' ? 'لا توجد نتائج مطابقة' : 'No matching records'}
          </h4>
          <p className="text-xs text-brand-gray/40 mt-1 max-w-sm">
            {lang === 'ar'
              ? 'لم نعثر على أي مشاريع مطابقة لمعايير البحث الحالية. يرجى تعديل الكلمات المفتاحية أو تصفية السنوات.'
              : 'We could not find any projects matching your current query. Please modify your search parameters.'}
          </p>
        </motion.div>
      ) : viewMode === 'grid' ? (
        /* GRID LAYOUT */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6" id="projects_grid_container">
          {finalFilteredProjects.map((project, index) => (
            <motion.div
              key={project.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              className="bg-white rounded-xl border-x border-b border-brand-gray/10 hover:border-brand-primary/30 shadow-md hover:shadow-lg hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col h-full justify-between"
              style={{ borderTop: `4px solid ${department.hexColor}` }}
              id={`project_card_grid_${project.id}`}
            >
              <div className="p-6 space-y-4" id={`project_card_grid_body_${project.id}`}>
                {/* Year and Project Count Tag */}
                <div className="flex items-center justify-between" id={`project_card_grid_meta_top_${project.id}`}>
                  <span className="flex items-center gap-1 px-2.5 py-1 bg-brand-bg rounded-lg text-xs font-black text-brand-gray/70">
                    <Calendar className="w-3.5 h-3.5 text-brand-primary" />
                    <span>{project.year}</span>
                  </span>
                  
                  <span className="text-[10px] uppercase font-extrabold tracking-wide text-brand-gray/40 bg-brand-gray/5 px-2 py-0.5 rounded">
                    {lang === 'ar' ? `${project.documents.length} وثائق معتمدة` : `${project.documents.length} Signed Docs`}
                  </span>
                </div>

                {/* Project Title */}
                <h4 
                  className="font-extrabold text-base text-brand-gray line-clamp-2 leading-snug group-hover:text-brand-primary transition-colors" 
                  style={{ fontFamily: 'var(--font-sans)' }}
                  id={`project_title_grid_${project.id}`}
                >
                  {lang === 'ar' ? project.nameAr : project.nameEn}
                </h4>

                {/* Description */}
                <p className="text-xs text-brand-gray/50 line-clamp-3 leading-relaxed" id={`project_desc_grid_${project.id}`}>
                  {lang === 'ar' ? project.descriptionAr : project.descriptionEn}
                </p>

                {/* Meta details list */}
                <div className="space-y-2.5 pt-3 border-t border-brand-gray/5 text-xs font-semibold" id={`project_grid_details_${project.id}`}>
                  {/* Client */}
                  <div className="flex items-center gap-2.5" id={`project_grid_client_${project.id}`}>
                    <User className="w-4 h-4 text-brand-primary shrink-0" />
                    <span className="text-brand-gray/40 shrink-0">{lang === 'ar' ? 'العميل:' : 'Client:'}</span>
                    <span className="text-brand-gray/80 truncate">{lang === 'ar' ? project.clientAr : project.clientEn}</span>
                  </div>
                  {isEnvironmental ? (
                    <div className="flex items-center gap-2.5" id={`project_grid_funded_${project.id}`}>
                      <Landmark className="w-4 h-4 text-brand-primary shrink-0" />
                      <span className="text-brand-gray/40 shrink-0">{lang === 'ar' ? 'ممول من:' : 'Funded by:'}</span>
                      <span className="text-brand-primary font-bold">
                        {getFundedByLabel(project.fundedBy, lang) || (lang === 'ar' ? 'غير محدد' : 'N/A')}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5" id={`project_grid_value_${project.id}`}>
                      <DollarSign className="w-4 h-4 text-brand-primary shrink-0" />
                      <span className="text-brand-gray/40 shrink-0">{lang === 'ar' ? 'قيمة المشروع:' : 'Project Value:'}</span>
                      <span className="text-brand-primary font-bold">{lang === 'ar' ? project.valueAr : project.valueEn}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* View Documents CTA */}
              <div className="p-6 pt-0" id={`project_grid_footer_${project.id}`}>
                <button
                  onClick={() => onSelectProject(project.id)}
                  className="w-full py-2.5 rounded-xl font-bold text-xs text-white bg-brand-primary hover:bg-brand-dark-green transition-all duration-300 flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  id={`project_view_docs_btn_${project.id}`}
                >
                  <FileText className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'عرض الوثائق والمخططات' : 'View Documents & Blueprints'}</span>
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        /* LIST LAYOUT */
        <div className="space-y-4" id="projects_list_container">
          {finalFilteredProjects.map((project, index) => (
            <motion.div
              key={project.id}
              initial={{ opacity: 0, x: lang === 'ar' ? 15 : -15 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: index * 0.04 }}
              className="bg-white rounded-xl border border-brand-gray/10 hover:border-brand-primary/30 p-5 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              style={{
                borderRightWidth: lang === 'ar' ? '4px' : undefined,
                borderRightColor: lang === 'ar' ? department.hexColor : undefined,
                borderLeftWidth: lang === 'en' ? '4px' : undefined,
                borderLeftColor: lang === 'en' ? department.hexColor : undefined,
              }}
              id={`project_card_list_${project.id}`}
            >
              {/* Left Side: Title and basic specs */}
              <div className="flex-1 space-y-2.5" id={`project_card_list_left_${project.id}`}>
                <div className="flex items-center gap-3" id={`project_list_tags_${project.id}`}>
                  <span className="px-2 py-0.5 bg-brand-bg text-[10px] font-black text-brand-gray/60 rounded">
                    {project.year}
                  </span>
                  <span className="text-[10px] font-extrabold text-brand-primary bg-brand-primary/5 px-2 py-0.5 rounded">
                    {lang === 'ar' ? `${project.documents.length} وثائق` : `${project.documents.length} Docs`}
                  </span>
                </div>
                
                <h4 className="font-extrabold text-base text-brand-gray" style={{ fontFamily: 'var(--font-sans)' }} id={`project_title_list_${project.id}`}>
                  {lang === 'ar' ? project.nameAr : project.nameEn}
                </h4>

                {/* List metadata row */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-semibold text-brand-gray/60" id={`project_list_details_${project.id}`}>
                  <div className="flex items-center gap-1.5" id={`project_list_client_${project.id}`}>
                    <User className="w-3.5 h-3.5 text-brand-primary" />
                    <span>{lang === 'ar' ? `العميل: ${project.clientAr}` : `Client: ${project.clientEn}`}</span>
                  </div>
                  {isEnvironmental ? (
                    <div className="flex items-center gap-1.5" id={`project_list_funded_${project.id}`}>
                      <Landmark className="w-3.5 h-3.5 text-brand-primary" />
                      <span>
                        {lang === 'ar' ? 'ممول من:' : 'Funded by:'}{' '}
                        <span className="text-brand-primary font-bold">
                          {getFundedByLabel(project.fundedBy, lang) || (lang === 'ar' ? 'غير محدد' : 'N/A')}
                        </span>
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5" id={`project_list_value_${project.id}`}>
                      <DollarSign className="w-3.5 h-3.5 text-brand-primary" />
                      <span>
                        {lang === 'ar' ? 'القيمة:' : 'Value:'}{' '}
                        <span className="text-brand-primary font-bold">{lang === 'ar' ? project.valueAr : project.valueEn}</span>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Side: Navigation Action */}
              <div className="shrink-0" id={`project_card_list_right_${project.id}`}>
                <button
                  onClick={() => onSelectProject(project.id)}
                  className="w-full lg:w-auto px-5 py-2.5 rounded-xl font-bold text-xs text-white bg-brand-primary hover:bg-brand-dark-green transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  id={`project_view_docs_btn_list_${project.id}`}
                >
                  <FileText className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'عرض الوثائق' : 'View Documents'}</span>
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
