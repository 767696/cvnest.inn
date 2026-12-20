export type TemplateId =
  | 'swiss'
  | 'sidebar'
  | 'classic'
  | 'minimal'
  | 'horizon'
  | 'technical'
  | 'crisp'
  | 'cascade';

export type FontStyle = 'sans' | 'serif' | 'mixed';
export type SpacingDensity = 'compact' | 'balanced' | 'airy';
export type PhotoShape = 'circle' | 'rounded' | 'square';
export type SectionKey =
  | 'summary'
  | 'experience'
  | 'education'
  | 'projects'
  | 'skills'
  | 'certifications'
  | 'languages';

export interface PersonalInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  summary: string;
  photoUrl: string;
  showPhoto: boolean;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  bullets: string[];
}

export interface EducationItem {
  id: string;
  degree: string;
  school: string;
  subject?: string;
  percentage?: string;
  location: string;
  startDate: string;
  endDate: string;
  details: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  role: string;
  link: string;
  year: string;
  description: string;
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  year: string;
}

export interface LanguageItem {
  id: string;
  name: string;
  level: string;
}

export interface CVDesign {
  templateId: TemplateId;
  accentColor: string;
  fontStyle: FontStyle;
  spacing: SpacingDensity;
  photoShape?: PhotoShape;
  sectionOrder: SectionKey[];
  hiddenSections: SectionKey[];
}

export interface CVDocument {
  id: string;
  title: string;
  updatedAt: string;
  personal: PersonalInfo;
  experience: ExperienceItem[];
  education: EducationItem[];
  projects: ProjectItem[];
  skills: string[];
  certifications: CertificationItem[];
  languages: LanguageItem[];
  design: CVDesign;
}

export interface TemplateMeta {
  id: TemplateId;
  name: string;
  category: 'modern' | 'classic' | 'technical';
  bestFor: string;
  supportsPhoto: boolean;
  description: string;
}

export interface AIReviewResult {
  overview: string;
  headlineSuggestion: string;
  strengths: string[];
  improvements: Array<{
    section: string;
    issue: string;
    suggestion: string;
  }>;
  missingKeywords: string[];
}

export interface AISkillSuggestions {
  technical: string[];
  tools: string[];
  soft: string[];
}

export type AppTab = 'home' | 'templates' | 'editor' | 'review' | 'saved';
