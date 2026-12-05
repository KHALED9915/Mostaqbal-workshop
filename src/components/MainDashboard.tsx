/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { Zap, Cpu, Ruler, Droplet, ChevronLeft, ChevronRight, BookOpen, Archive, Plus, Trash2, Leaf, TrafficCone } from 'lucide-react';
import { Department, DepartmentId, Project, Language } from '../types';
import StructuralFrameIcon from './icons/StructuralFrameIcon';

interface MainDashboardProps {
  lang: Language;
  onSelectDepartment: (deptId: DepartmentId) => void;
  departments: Department[];
  projects: Project[];
  onAddProjectClick: () => void;
  userRole?: 'admin' | 'user';
  onClearAllProjects?: () => void;
}

const iconMap: Record<string, React.ComponentType<{ className?: string; fill?: string }>> = {
  Zap,
  Cpu,
  Ruler,
  Droplet,
  StructuralFrame: StructuralFrameIcon,
  Leaf,
  TrafficCone
};

const FILLED_DEPT_ICONS = new Set(['Leaf', 'Droplet']);

export default function MainDashboard({
  lang,
  onSelectDepartment,
  departments,
  projects,
  onAddProjectClick,
  userRole = 'user',
  onClearAllProjects
}: MainDashboardProps) {

  const getDeptProjectCount = (deptId: DepartmentId) => {
    return projects.filter(p => p.departmentId === deptId).length;
  };

  const uniqueClients = new Set(projects.flatMap(p => [p.clientAr, p.clientEn].filter(Boolean))).size;

  return (
    <div className="w-full" id="main_dashboard_section">
      {/* Welcome Hero */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="relative overflow-hidden rounded-3xl border border-brand-gray/10 shadow-xl shadow-brand-primary/5 mb-10 bg-white"
        id="dashboard_welcome_hero"
      >
        <div className="absolute top-0 end-0 w-72 h-72 bg-brand-primary/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 start-0 w-56 h-56 bg-brand-dark-green/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-6 p-6 md:p-8">
          <div id="dashboard_welcome_text" className=" flex flex-col justify-evenly space-y-4">

            <div>
              <h2
                className="text-2xl md:text-3xl font-black text-brand-gray tracking-tight leading-tight"
                style={{ fontFamily: 'var(--font-sans)' }}
              >
                {lang === 'ar' ? 'مرحباً بك في أرشيف المستقبل للمشاريع' : 'Welcome to MOSTAQBAL Project Archive'}
              </h2>
              <p className="text-sm text-brand-gray/55 mt-2 font-medium max-w-4xl leading-relaxed">
                {lang === 'ar'
                  ? 'تتيح لك هذه المنصة استعراض الوثائق والمخططات وجداول الكميات المعتمدة لكافة المشاريع التي تم إنجازها عبر الأقسام الهندسية المختلفة.'
                  : 'Browse and download approved engineering Drawings, design reports, and BOQs completed across all technical divisions.'}
              </p>
            </div>

            {userRole === 'admin' && (
              <div className="flex flex-wrap gap-3 pt-1" id="admin_hero_actions">
                <button
                  onClick={onAddProjectClick}
                  className="bg-brand-primary hover:bg-brand-dark-green text-white text-xs font-extrabold px-5 py-2.5 rounded-xl transition-all duration-200 flex items-center gap-2 shadow-md shadow-brand-primary/15 hover:-translate-y-0.5 cursor-pointer"
                  id="dashboard_add_project_btn"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'إضافة مشروع جديد' : 'Add New Project'}</span>
                </button>
                {onClearAllProjects && projects.length > 0 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onClearAllProjects();
                    }}
                    className="bg-red-50 hover:bg-red-100 text-red-700 text-xs font-extrabold px-5 py-2.5 rounded-xl border border-red-200/50 transition-all duration-200 flex items-center gap-2 cursor-pointer"
                    id="admin_clear_all_projects_btn"
                  >
                    <Trash2 className="w-4 h-4 text-red-600" />
                    <span>{lang === 'ar' ? 'تفريغ الأرشيف' : 'Clear Archive'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div
            className="relative bg-gradient-to-br from-[#1f6b2f] via-brand-primary to-brand-dark-green text-white rounded-2xl p-6 flex flex-col justify-center min-w-[220px] shadow-lg shadow-brand-primary/20 overflow-hidden"
            id="total_stats_pill"
          >
            <div className="absolute bottom-[-1.5rem] end-[-1.5rem] w-32 h-32 border-2 border-white/20 rounded-full pointer-events-none" />
            <div className="absolute top-[-1rem] start-[-1rem] w-24 h-24 border-2 border-white/15 rounded-full pointer-events-none" />

            <div className="relative z-10 flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-white/70">
                {lang === 'ar' ? 'إجمالي المشاريع' : 'Total Projects'}
              </span>
            </div>
            <div className="relative z-10 text-4xl font-black leading-none">
              {projects.length}
            </div>
            <p className="relative z-10 text-xs text-white/65 font-semibold mt-2">
              {lang === 'ar'
                ? ` ${departments.length} أقسام`
                : ` ${departments.length} departments`}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Section Title */}
      <div className="mb-6" id="select_department_header">
        <h3 className="text-sm font-black uppercase text-[#277D38] tracking-wider border-b border-[#277D38]/10 pb-1.5 inline-block">
          {lang === 'ar' ? 'اختر القسم الهندسي' : 'Select Engineering Department'}
        </h3>
        <p className="text-xs text-brand-gray/45 font-semibold mt-2">
          {lang === 'ar'
            ? 'اختر القسم للاطلاع على المشاريع والوثائق المؤرشفة'
            : 'Choose a department to browse archived projects and documents'}
        </p>
      </div>

      {/* Departments Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5" id="departments_grid">
        {departments.map((dept, index) => {
          const IconComponent = iconMap[dept.icon] || Zap;
          const projCount = getDeptProjectCount(dept.id);

          return (
            <motion.button
              key={dept.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: index * 0.05 }}
              onClick={() => onSelectDepartment(dept.id)}
              className="flex flex-col h-full bg-white rounded-2xl border border-brand-gray/10 hover:border-brand-primary/25 text-start group transition-all duration-300 shadow-md hover:shadow-xl hover:-translate-y-1 cursor-pointer relative overflow-hidden"
              style={{ borderTop: `6px solid ${dept.hexColor}` }}
              id={`dept_card_${dept.id}`}
            >
              <div
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
                style={{ background: `linear-gradient(135deg, ${dept.hexColor}08 0%, transparent 60%)` }}
              />

              <div className="p-5 flex-1 flex flex-col justify-between relative z-10" id={`dept_card_body_${dept.id}`}>
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110 border border-brand-gray/5"
                  style={{ backgroundColor: `${dept.hexColor}14`, color: dept.hexColor }}
                  id={`dept_icon_container_${dept.id}`}
                >
                  <IconComponent
                    className="w-6 h-6"
                    fill={FILLED_DEPT_ICONS.has(dept.icon) ? 'currentColor' : 'none'}
                  />
                </div>

                <div>
                  <h4
                    className="font-extrabold text-sm text-brand-gray leading-snug group-hover:text-brand-primary mb-3 transition-colors"
                    style={{ fontFamily: 'var(--font-sans)' }}
                  >
                    {lang === 'ar' ? dept.nameAr : dept.nameEn}
                  </h4>

                  <div
                    className="flex items-center justify-between pt-3 border-t border-brand-gray/8"
                    id={`dept_card_meta_${dept.id}`}
                  >
                    <span className="text-[11px] font-bold text-brand-gray/40 bg-brand-bg/80 px-2 py-1 rounded-lg">
                      {projCount} {lang === 'ar' ? 'مشاريع' : 'projects'}
                    </span>
                    <span
                      className="text-[11px] font-extrabold flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-x-1 group-hover:translate-x-0"
                      style={{ color: dept.hexColor }}
                      id={`dept_go_link_${dept.id}`}
                    >
                      <span>{lang === 'ar' ? 'استعراض' : 'Browse'}</span>
                      {lang === 'ar' ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                    </span>
                  </div>
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
