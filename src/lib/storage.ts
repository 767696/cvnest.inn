import type { CVDocument } from '../types/cv';
import {
  DEFAULT_SECTION_ORDER,
  OLD_SAMPLE_AVATAR_URL,
  SAMPLE_AVATAR_URL,
  createSampleCV,
} from '../data/presets';

const STORAGE_KEY = 'foliocv_documents_v1';
const ACTIVE_KEY = 'foliocv_active_id_v1';

export interface LoadedWorkspace {
  docs: CVDocument[];
  activeId: string;
}

function normalizeDoc(doc: Partial<CVDocument>): CVDocument | null {
  if (!doc || typeof doc !== 'object' || !doc.id || !doc.personal) return null;
  const fallback = createSampleCV();
  return {
    id: String(doc.id),
    title: typeof doc.title === 'string' && doc.title.trim() ? doc.title : 'Untitled CV',
    updatedAt: typeof doc.updatedAt === 'string' ? doc.updatedAt : new Date().toISOString(),
    personal: {
      fullName: doc.personal.fullName ?? '',
      headline: doc.personal.headline ?? '',
      email: doc.personal.email ?? '',
      phone: doc.personal.phone ?? '',
      location: doc.personal.location ?? '',
      website: doc.personal.website ?? '',
      linkedin: doc.personal.linkedin ?? '',
      summary: doc.personal.summary ?? '',
      photoUrl:
        doc.personal.photoUrl === OLD_SAMPLE_AVATAR_URL
          ? SAMPLE_AVATAR_URL
          : (doc.personal.photoUrl ?? ''),
      showPhoto: Boolean(doc.personal.showPhoto),
    },
    experience: Array.isArray(doc.experience) ? doc.experience : [],
    education: Array.isArray(doc.education) ? doc.education : [],
    projects: Array.isArray(doc.projects) ? doc.projects : [],
    skills: Array.isArray(doc.skills) ? doc.skills : [],
    certifications: Array.isArray(doc.certifications) ? doc.certifications : [],
    languages: Array.isArray(doc.languages) ? doc.languages : [],
    design: {
      templateId: doc.design?.templateId ?? fallback.design.templateId,
      accentColor: doc.design?.accentColor ?? fallback.design.accentColor,
      fontStyle: doc.design?.fontStyle ?? fallback.design.fontStyle,
      spacing: doc.design?.spacing ?? fallback.design.spacing,
      photoShape: doc.design?.photoShape,
      sectionOrder:
        Array.isArray(doc.design?.sectionOrder) && doc.design.sectionOrder.length > 0
          ? doc.design.sectionOrder
          : [...DEFAULT_SECTION_ORDER],
      hiddenSections: Array.isArray(doc.design?.hiddenSections) ? doc.design.hiddenSections : [],
    },
  };
}

export function loadWorkspace(): LoadedWorkspace {
  try {
    const rawDocs = localStorage.getItem(STORAGE_KEY);
    const rawActive = localStorage.getItem(ACTIVE_KEY);
    if (rawDocs) {
      const parsed = JSON.parse(rawDocs) as unknown;
      if (Array.isArray(parsed)) {
        const docs = parsed.map((d) => normalizeDoc(d as Partial<CVDocument>)).filter((d): d is CVDocument => d !== null);
        if (docs.length > 0) {
          const activeId = docs.some((d) => d.id === rawActive) ? (rawActive as string) : docs[0].id;
          return { docs, activeId };
        }
      }
    }
  } catch {
    // Fall back to sample CV if storage is unavailable or corrupted
  }
  const sample = createSampleCV();
  return { docs: [sample], activeId: sample.id };
}

export function saveWorkspace(docs: CVDocument[], activeId: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(docs));
    localStorage.setItem(ACTIVE_KEY, activeId);
  } catch {
    // Ignore quota errors gracefully
  }
}

export function parseImportedCV(rawJson: string): CVDocument | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<CVDocument>;
    const normalized = normalizeDoc(parsed);
    if (!normalized) return null;
    return {
      ...normalized,
      id: `cv_import_${Date.now().toString(36)}`,
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
