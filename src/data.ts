/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Department,
  ProjectType,
  Project,
  ProjectDocument,
  DepartmentId,
  DocumentTypeId,
  DocumentCategoryMeta,
  FundedByOption
} from './types';

export const DEPARTMENTS: Department[] = [
  {
    id: 'structural',
    nameAr: 'الهندسة الإنشائية',
    nameEn: 'Structural Engineering',
    icon: 'StructuralFrame',
    colorClass: 'bg-dept-red/10 text-dept-red border-dept-red/20',
    textClass: 'text-dept-red',
    borderClass: 'border-dept-red',
    hoverBgClass: 'hover:bg-dept-red/5',
    hexColor: '#E13437'
  },
  {
    id: 'electrical',
    nameAr: 'الهندسة الكهربائية',
    nameEn: 'Electrical Engineering',
    icon: 'Zap',
    colorClass: 'bg-dept-yellow/10 text-dept-yellow border-dept-yellow/20',
    textClass: 'text-dept-yellow',
    borderClass: 'border-dept-yellow',
    hoverBgClass: 'hover:bg-dept-yellow/5',
    hexColor: '#E8C21A'
  },
  {
    id: 'mechanical',
    nameAr: 'الهندسة الميكانيكية',
    nameEn: 'Mechanical Engineering',
    icon: 'Cpu',
    colorClass: 'bg-dept-olive/10 text-dept-olive border-dept-olive/20',
    textClass: 'text-dept-olive',
    borderClass: 'border-dept-olive',
    hoverBgClass: 'hover:bg-dept-olive/5',
    hexColor: '#6A863C'
  },
  {
    id: 'architectural',
    nameAr: 'الهندسة المعمارية',
    nameEn: 'Architectural Engineering',
    icon: 'Ruler',
    colorClass: 'bg-dept-gold/10 text-dept-gold border-dept-gold/20',
    textClass: 'text-dept-gold',
    borderClass: 'border-dept-gold',
    hoverBgClass: 'hover:bg-dept-gold/5',
    hexColor: '#C9BE1F'
  },
  {
    id: 'environmental',
    nameAr: 'الهندسة البيئية',
    nameEn: 'Environmental Engineering',
    icon: 'Leaf',
    colorClass: 'bg-dept-green/10 text-dept-green border-dept-green/20',
    textClass: 'text-dept-green',
    borderClass: 'border-dept-green',
    hoverBgClass: 'hover:bg-dept-green/5',
    hexColor: '#3D9235'
  },
  {
    id: 'water',
    nameAr: 'المياه والصرف الصحي',
    nameEn: 'Water & Wastewater',
    icon: 'Droplet',
    colorClass: 'bg-dept-blue/10 text-dept-blue border-dept-blue/20',
    textClass: 'text-dept-blue',
    borderClass: 'border-dept-blue',
    hoverBgClass: 'hover:bg-dept-blue/5',
    hexColor: '#1E88E5'
  },
  {
    id: 'roads',
    nameAr: 'هندسة الطرق والنقل',
    nameEn: 'Roads & Transportation Engineering',
    icon: 'TrafficCone',
    colorClass: 'bg-dept-navy/10 text-dept-navy border-dept-navy/20',
    textClass: 'text-dept-navy',
    borderClass: 'border-dept-navy',
    hoverBgClass: 'hover:bg-dept-navy/5',
    hexColor: '#1B365D'
  }
];

export const STANDARD_PROJECT_TYPES: ProjectType[] = [
  {
    id: 'schools',
    nameAr: 'مدارس',
    nameEn: 'Schools',
    icon: 'GraduationCap'
  },
  {
    id: 'hospitals',
    nameAr: 'مستشفيات',
    nameEn: 'Hospitals',
    icon: 'Hospital'
  },
  {
    id: 'residential',
    nameAr: 'مبانٍ سكنية',
    nameEn: 'Residential Buildings',
    icon: 'Home'
  },
  {
    id: 'commercial',
    nameAr: 'مبانٍ تجارية',
    nameEn: 'Commercial Buildings',
    icon: 'Building2'
  }
];

export const STRUCTURAL_EXTRA_PROJECT_TYPES: ProjectType[] = [
  {
    id: 'industrial',
    nameAr: 'مشاريع صناعية',
    nameEn: 'Industrial Projects',
    icon: 'Factory'
  },
  {
    id: 'high_rise',
    nameAr: 'مبانٍ شاهقة',
    nameEn: 'High-Rise Buildings',
    icon: 'Building'
  },
  {
    id: 'retrofitting',
    nameAr: 'التدعيم وإعادة التأهيل',
    nameEn: 'Retrofitting and Rehabilitation',
    icon: 'Hammer'
  }
];

export const STRUCTURAL_PROJECT_TYPES: ProjectType[] = [
  ...STANDARD_PROJECT_TYPES,
  ...STRUCTURAL_EXTRA_PROJECT_TYPES
];

export const ENVIRONMENTAL_PROJECT_TYPES: ProjectType[] = [
  {
    id: 'wastewater_treatment_plants',
    nameAr: 'محطات معالجة مياه الصرف الصحي',
    nameEn: 'Wastewater Treatment Plants',
    icon: 'Factory'
  },
  {
    id: 'water_wastewater_networks',
    nameAr: 'شبكات المياه والصرف الصحي',
    nameEn: 'Water and Wastewater Networks',
    icon: 'Waves'
  },
  {
    id: 'solid_waste_management',
    nameAr: 'إدارة النفايات الصلبة',
    nameEn: 'Solid Waste Management',
    icon: 'Recycle'
  },
  {
    id: 'master_plans',
    nameAr: 'المخططات الشمولية',
    nameEn: 'Master Plans',
    icon: 'Map'
  }
];

export const ROAD_PROJECT_TYPES: ProjectType[] = [
  {
    id: 'highways',
    nameAr: 'الطرق السريعة والطرق',
    nameEn: 'Highways & Roads',
    icon: 'Signpost'
  },
  {
    id: 'intersections',
    nameAr: 'التقاطعات والتبادلات',
    nameEn: 'Intersections & Interchanges',
    icon: 'Waypoints'
  },
  {
    id: 'bridges',
    nameAr: 'الجسور والقناطر',
    nameEn: 'Bridges & Culverts',
    icon: 'Landmark'
  },
  {
    id: 'traffic_studies',
    nameAr: 'دراسات المرور والنقل',
    nameEn: 'Traffic & Transport Studies',
    icon: 'Car'
  }
];

export const PROJECT_TYPES: ProjectType[] = [
  ...STANDARD_PROJECT_TYPES,
  ...STRUCTURAL_EXTRA_PROJECT_TYPES,
  ...ENVIRONMENTAL_PROJECT_TYPES,
  ...ROAD_PROJECT_TYPES
];

export const FUNDED_BY_OPTIONS: FundedByOption[] = [
  { id: 'world_bank', nameAr: 'البنك الدولي', nameEn: 'World Bank' },
  { id: 'kfw', nameAr: 'KfW', nameEn: 'KfW' },
  { id: 'undp', nameAr: 'برنامج الأمم المتحدة الإنمائي', nameEn: 'UNDP' },
  { id: 'ministry_of_environment_jordan', nameAr: 'وزارة البيئة – الأردن', nameEn: 'Ministry of Environment – Jordan' },
  { id: 'royal_hashemite_court', nameAr: 'الديوان الملكي الهاشمي', nameEn: 'Royal Hashemite Court' }
];

export const STANDARD_DOCUMENT_CATEGORIES: DocumentCategoryMeta[] = [
  {
    id: 'drawings',
    labelAr: 'المخططات الهندسية',
    labelEn: 'Drawings',
    bg: 'bg-purple-50 text-purple-600 border-purple-100',
    text: 'text-purple-700',
    hexColor: '#8B5CF6'
  },
  {
    id: 'boq',
    labelAr: 'جداول الكميات (BOQ)',
    labelEn: 'Bill of Quantities (BOQ)',
    bg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    text: 'text-emerald-700',
    hexColor: '#10B981'
  },
  {
    id: 'design_report',
    labelAr: 'تقرير التصميم النهائي',
    labelEn: 'Final Design Report',
    bg: 'bg-blue-50 text-blue-600 border-blue-100',
    text: 'text-blue-700',
    hexColor: '#3B82F6'
  },
  {
    id: 'codes',
    labelAr: 'الأكواد المستخدمة',
    labelEn: 'Applied Codes',
    bg: 'bg-amber-50 text-amber-600 border-amber-100',
    text: 'text-amber-700',
    hexColor: '#F59E0B'
  }
];

export const ENVIRONMENTAL_DOCUMENT_CATEGORIES: DocumentCategoryMeta[] = [
  {
    id: 'screening',
    labelAr: 'الفحص الأولي',
    labelEn: 'Screening',
    bg: 'bg-teal-50 text-teal-600 border-teal-100',
    text: 'text-teal-700',
    hexColor: '#14B8A6'
  },
  {
    id: 'tor',
    labelAr: 'الشروط المرجعية',
    labelEn: 'Terms of Reference (TOR)',
    bg: 'bg-sky-50 text-sky-600 border-sky-100',
    text: 'text-sky-700',
    hexColor: '#0EA5E9'
  },
  {
    id: 'esia',
    labelAr: 'تقييم الأثر البيئي والاجتماعي',
    labelEn: 'Environmental and Social Impact Assessment (ESIA)',
    bg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    text: 'text-emerald-700',
    hexColor: '#10B981'
  },
  {
    id: 'esmps',
    labelAr: 'خطط الإدارة البيئية والاجتماعية',
    labelEn: 'Environmental and Social Management Plans (ESMPs)',
    bg: 'bg-lime-50 text-lime-600 border-lime-100',
    text: 'text-lime-700',
    hexColor: '#84CC16'
  },
  {
    id: 'sep',
    labelAr: 'خطة إشراك أصحاب المصلحة',
    labelEn: 'Stakeholder Engagement Plan (SEP)',
    bg: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    text: 'text-indigo-700',
    hexColor: '#6366F1'
  },
  {
    id: 'scoping_tor',
    labelAr: 'الشروط المرجعية لتحديد النطاق',
    labelEn: 'Scoping TOR',
    bg: 'bg-violet-50 text-violet-600 border-violet-100',
    text: 'text-violet-700',
    hexColor: '#8B5CF6'
  }
];

export const ROAD_DOCUMENT_CATEGORIES: DocumentCategoryMeta[] = [
  {
    id: 'geometric_drawings',
    labelAr: 'مخططات التصميم الهندسي',
    labelEn: 'Geometric Design Drawings',
    bg: 'bg-sky-50 text-sky-600 border-sky-100',
    text: 'text-sky-700',
    hexColor: '#0EA5E9'
  },
  {
    id: 'cross_sections',
    labelAr: 'المقاطع العرضية النموذجية',
    labelEn: 'Typical Cross Sections',
    bg: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    text: 'text-indigo-700',
    hexColor: '#6366F1'
  },
  {
    id: 'traffic_study',
    labelAr: 'تقرير الدراسة المرورية',
    labelEn: 'Traffic Study Report',
    bg: 'bg-blue-50 text-blue-600 border-blue-100',
    text: 'text-blue-700',
    hexColor: '#2563EB'
  },
  {
    id: 'boq',
    labelAr: 'جداول الكميات (BOQ)',
    labelEn: 'Bill of Quantities (BOQ)',
    bg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    text: 'text-emerald-700',
    hexColor: '#10B981'
  }
];

export const DOCUMENT_CATEGORY_META: Record<DocumentTypeId, DocumentCategoryMeta> = [
  ...STANDARD_DOCUMENT_CATEGORIES,
  ...ENVIRONMENTAL_DOCUMENT_CATEGORIES,
  ...ROAD_DOCUMENT_CATEGORIES
].reduce((acc, category) => {
  acc[category.id] = category;
  return acc;
}, {} as Record<DocumentTypeId, DocumentCategoryMeta>);

export function isEnvironmentalDepartment(deptId: DepartmentId | null | undefined): boolean {
  return deptId === 'environmental';
}

export function isRoadsDepartment(deptId: DepartmentId | null | undefined): boolean {
  return deptId === 'roads';
}

export function isStructuralDepartment(deptId: DepartmentId | null | undefined): boolean {
  return deptId === 'structural';
}

export function getProjectTypesForDepartment(deptId: DepartmentId): ProjectType[] {
  if (isEnvironmentalDepartment(deptId)) return ENVIRONMENTAL_PROJECT_TYPES;
  if (isRoadsDepartment(deptId)) return ROAD_PROJECT_TYPES;
  if (isStructuralDepartment(deptId)) return STRUCTURAL_PROJECT_TYPES;
  return STANDARD_PROJECT_TYPES;
}

export function getDocumentCategoriesForDepartment(deptId: DepartmentId): DocumentCategoryMeta[] {
  if (isEnvironmentalDepartment(deptId)) return ENVIRONMENTAL_DOCUMENT_CATEGORIES;
  if (isRoadsDepartment(deptId)) return ROAD_DOCUMENT_CATEGORIES;
  return STANDARD_DOCUMENT_CATEGORIES;
}

export function getFundedByLabel(fundedBy: string | undefined, lang: 'ar' | 'en'): string {
  const option = FUNDED_BY_OPTIONS.find(item => item.id === fundedBy);
  if (!option) return '';
  return lang === 'ar' ? option.nameAr : option.nameEn;
}

// Helper to generate realistic documents for any project
export function generateMockDocuments(projectId: string): ProjectDocument[] {
  return [
    {
      id: `${projectId}_boq`,
      type: 'boq',
      titleAr: 'جدول الكميات والمواصفات المعتمد',
      titleEn: 'Approved Bill of Quantities (BOQ)',
      fileName: `${projectId}_BOQ_Final_v1.2.pdf`,
      fileSize: '4.8 MB'
    },
    {
      id: `${projectId}_design_report`,
      type: 'design_report',
      titleAr: 'تقرير التصميم الهندسي النهائي والشروحات',
      titleEn: 'Final Engineering Design Report',
      fileName: `${projectId}_Final_Design_Report_v2.0.pdf`,
      fileSize: '12.4 MB'
    },
    {
      id: `${projectId}_codes`,
      type: 'codes',
      titleAr: 'تقرير كودات البناء والمعايير البيئية المطبقة',
      titleEn: 'Applied Building Codes & Compliance Report',
      fileName: `${projectId}_Codes_Compliance_Checklist.pdf`,
      fileSize: '2.1 MB'
    },
    {
      id: `${projectId}_drawings`,
      type: 'drawings',
      titleAr: 'مجموعة المخططات الهندسية والمقاطع التفصيلية',
      titleEn: 'Complete Set of Engineering Drawings',
      fileName: `${projectId}_Engineering_Drawings_Set_Signed.dwg.pdf`,
      fileSize: '34.6 MB'
    }
  ];
}

export const PROJECTS: Project[] = [];
