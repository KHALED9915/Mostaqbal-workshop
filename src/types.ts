/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Language = 'ar' | 'en';

export type DepartmentId =
  | 'electrical'
  | 'mechanical'
  | 'architectural'
  | 'water'
  | 'structural'
  | 'environmental'
  | 'roads';

export type StandardProjectTypeId = 'schools' | 'hospitals' | 'residential' | 'commercial';

export type StructuralProjectTypeId =
  | StandardProjectTypeId
  | 'industrial'
  | 'high_rise'
  | 'retrofitting';

export type EnvironmentalProjectTypeId =
  | 'wastewater_treatment_plants'
  | 'water_wastewater_networks'
  | 'solid_waste_management'
  | 'master_plans';

export type RoadsProjectTypeId =
  | 'highways'
  | 'intersections'
  | 'bridges'
  | 'traffic_studies';

export type ProjectTypeId = StandardProjectTypeId | StructuralProjectTypeId | EnvironmentalProjectTypeId | RoadsProjectTypeId;

export type StandardDocumentTypeId = 'boq' | 'design_report' | 'codes' | 'drawings';

export type EnvironmentalDocumentTypeId =
  | 'screening'
  | 'tor'
  | 'esia'
  | 'esmps'
  | 'sep'
  | 'scoping_tor';

export type RoadsDocumentTypeId =
  | 'geometric_drawings'
  | 'cross_sections'
  | 'traffic_study'
  | 'boq';

export type DocumentTypeId = StandardDocumentTypeId | EnvironmentalDocumentTypeId | RoadsDocumentTypeId;

export type FundedById =
  | 'world_bank'
  | 'kfw'
  | 'undp'
  | 'ministry_of_environment_jordan'
  | 'royal_hashemite_court';

export interface Department {
  id: DepartmentId;
  nameAr: string;
  nameEn: string;
  icon: string;
  colorClass: string; // Tailwind class matching department theme colors
  textClass: string;
  borderClass: string;
  hoverBgClass: string;
  hexColor: string;
}

export interface ProjectType {
  id: ProjectTypeId;
  nameAr: string;
  nameEn: string;
  icon: string;
}

export interface FundedByOption {
  id: FundedById;
  nameAr: string;
  nameEn: string;
}

export interface DocumentCategoryMeta {
  id: DocumentTypeId;
  labelAr: string;
  labelEn: string;
  bg: string;
  text: string;
  hexColor: string;
}

export interface ProjectDocument {
  id: string;
  type: DocumentTypeId;
  titleAr: string;
  titleEn: string;
  fileName: string;
  fileSize: string;
  fileUrl?: string; // Real Firebase Storage or local fallback URL
  extractedText?: string; // Text content extracted by the backend server
  extractionError?: string; // Error message if extraction failed
  indexed?: boolean; // True if successfully indexed for AI search
}

export interface Project {
  id: string;
  nameAr: string;
  nameEn: string;
  departmentId: DepartmentId;
  projectTypeId: ProjectTypeId;
  year: number;
  clientAr: string;
  clientEn: string;
  valueAr: string;
  valueEn: string;
  descriptionAr: string;
  descriptionEn: string;
  floors?: number;
  totalArea?: number;
  fundedBy?: FundedById;
  documents: ProjectDocument[];
}

export interface AppState {
  currentScreen: 'login' | 'dashboard' | 'projectTypes' | 'projectsList' | 'projectDocuments' | 'addProject' | 'aiSearch';
  selectedDepartmentId: DepartmentId | null;
  selectedProjectTypeId: ProjectTypeId | null;
  selectedProjectId: string | null;
}
