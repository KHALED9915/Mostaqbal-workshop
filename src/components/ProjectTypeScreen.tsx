/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { 
  GraduationCap, 
  Hospital, 
  Home, 
  Building2,
  Building,
  Hammer,
  ArrowLeft, 
  ArrowRight, 
  Layers, 
  Zap, 
  Cpu, 
  Ruler, 
  Droplet, 
  Leaf,
  Factory,
  Waves,
  Recycle,
  Map,
  TrafficCone,
  Signpost,
  Waypoints,
  Landmark,
  Car
} from 'lucide-react';
import { Department, ProjectType, Project, ProjectTypeId, Language } from '../types';
import StructuralFrameIcon from './icons/StructuralFrameIcon';

interface ProjectTypeScreenProps {
  lang: Language;
  department: Department;
  projectTypes: ProjectType[];
  projects: Project[];
  onSelectProjectType: (typeId: ProjectTypeId) => void;
  onBack: () => void;
}

// Icon mappers
const typeIconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  schools: GraduationCap,
  hospitals: Hospital,
  residential: Home,
  commercial: Building2,
  industrial: Factory,
  high_rise: Building,
  retrofitting: Hammer,
  wastewater_treatment_plants: Factory,
  water_wastewater_networks: Waves,
  solid_waste_management: Recycle,
  master_plans: Map,
  highways: Signpost,
  intersections: Waypoints,
  bridges: Landmark,
  traffic_studies: Car
};

const deptIconMap: Record<string, React.ComponentType<{ className?: string; fill?: string; style?: React.CSSProperties }>> = {
  electrical: Zap,
  mechanical: Cpu,
  architectural: Ruler,
  water: Droplet,
  structural: StructuralFrameIcon,
  environmental: Leaf,
  roads: TrafficCone
};

const FILLED_DEPT_ICONS = new Set(['environmental', 'water']);

export default function ProjectTypeScreen({
  lang,
  department,
  projectTypes,
  projects,
  onSelectProjectType,
  onBack
}: ProjectTypeScreenProps) {
  
  // Calculate project count for this specific department AND project type
  const getCombinationCount = (typeId: ProjectTypeId) => {
    return projects.filter(
      p => p.departmentId === department.id && p.projectTypeId === typeId
    ).length;
  };

  const DeptIcon = deptIconMap[department.id] || Zap;

  return (
    <div className="w-full" id="project_type_screen_section">
      {/* Top Breadcrumb & Back Action Panel */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8" id="project_type_header_panel">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-xs font-bold text-brand-gray/70 hover:text-brand-primary bg-white border border-brand-gray/10 px-4 py-2 rounded-xl hover:shadow-sm transition-all duration-200 cursor-pointer"
          id="project_type_back_btn"
        >
          {lang === 'ar' ? (
            <>
              <ArrowRight className="w-4 h-4 text-brand-primary" />
              <span>رجوع إلى الأقسام</span>
            </>
          ) : (
            <>
              <ArrowLeft className="w-4 h-4 text-brand-primary" />
              <span>Back to Departments</span>
            </>
          )}
        </button>

        {/* Current Context Pill */}
        <div 
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold shadow-sm bg-white border"
          style={{ borderColor: `${department.hexColor}25` }}
          id="project_type_context_pill"
        >
          <span 
            className="w-2 h-2 rounded-full animate-ping shrink-0" 
            style={{ backgroundColor: department.hexColor }}
          ></span>
          <DeptIcon
            className="w-4 h-4"
            style={{ color: department.hexColor }}
            fill={FILLED_DEPT_ICONS.has(department.id) ? department.hexColor : 'none'}
          />
          <span className="text-brand-gray/50">
            {lang === 'ar' ? 'القسم الحالي:' : 'Active Dept:'}
          </span>
          <span className="font-extrabold" style={{ color: department.hexColor }}>
            {lang === 'ar' ? department.nameAr : department.nameEn}
          </span>
        </div>
      </div>

      {/* Guide Banner with department colored strip */}
      <motion.div
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl p-6 border border-brand-gray/10 shadow-sm mb-8 flex items-center gap-4 relative overflow-hidden"
        id="project_type_guide_banner"
      >
        <div 
          className="absolute top-0 bottom-0 w-2 shrink-0"
          style={{ 
            backgroundColor: department.hexColor,
            right: lang === 'ar' ? 0 : 'auto',
            left: lang === 'en' ? 0 : 'auto'
          }}
          id="project_type_strip"
        ></div>
        
        <div className={lang === 'ar' ? 'pr-4' : 'pl-4'} id="project_type_guide_text">
          <h3 className="text-base font-extrabold text-brand-gray" style={{ fontFamily: 'var(--font-sans)' }}>
            {lang === 'ar' ? 'تصنيفات مشاريع القسم' : 'Department Project Classifications'}
          </h3>
          <p className="text-xs text-brand-gray/50 mt-1">
            {lang === 'ar'
              ? 'الرجاء اختيار نوع المنشأة أو المشروع لعرض السجلات والمخططات الهندسية المطابقة.'
              : 'Please choose the facility type or structural classification to load the matching engineering records.'}
          </p>
        </div>
      </motion.div>

      {/* Project Types Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" id="project_types_grid">
        {projectTypes.map((type, index) => {
          const TypeIcon = typeIconMap[type.id] || Layers;
          const count = getCombinationCount(type.id);
          
          return (
            <motion.button
              key={type.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              onClick={() => onSelectProjectType(type.id)}
              className="group h-full bg-white rounded-xl border-x border-b border-brand-gray/10 hover:border-brand-primary/30 p-6 flex flex-col justify-between items-start text-start shadow-md hover:shadow-lg hover:-translate-y-1 transition-all duration-300 cursor-pointer relative overflow-hidden"
              style={{ borderTop: `6px solid ${department.hexColor}` }}
              id={`type_card_${type.id}`}
            >

              <div className="w-full" id={`type_card_top_${type.id}`}>
                {/* Type Icon Container */}
                <div 
                  className="w-12 h-12 rounded-xl flex items-center justify-center mb-6 text-brand-gray/60 group-hover:text-white transition-all duration-300"
                  style={{ 
                    backgroundColor: '#F5F6F4',
                  }}
                  id={`type_icon_wrapper_${type.id}`}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = department.hexColor;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#F5F6F4';
                  }}
                >
                  <TypeIcon className="w-6 h-6 transition-transform duration-300 group-hover:scale-110" />
                </div>

                {/* Classification Title */}
                <h4 className="font-extrabold text-base text-brand-gray group-hover:text-brand-primary transition-colors" style={{ fontFamily: 'var(--font-sans)' }}>
                  {lang === 'ar' ? type.nameAr : type.nameEn}
                </h4>
              </div>

              {/* Count Metadata Row */}
              <div className="w-full flex items-center justify-between mt-8 pt-4 border-t border-brand-gray/5" id={`type_card_bottom_${type.id}`}>
                <span className="text-xs font-bold text-brand-gray/40">
                  {lang === 'ar' ? 'المشاريع المتوفرة' : 'Available Projects'}
                </span>
                
                <span 
                  className="text-xs font-black px-2.5 py-1 rounded-lg transition-colors"
                  style={{ 
                    backgroundColor: count > 0 ? `${department.hexColor}10` : '#F5F6F4',
                    color: count > 0 ? department.hexColor : '#9CA3AF'
                  }}
                  id={`type_card_counter_${type.id}`}
                >
                  {count} {lang === 'ar' ? 'سجلات' : 'records'}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
