import type { AIReviewResult, AISkillSuggestions, CVDocument } from '../types/cv';
import { DEFAULT_SECTION_ORDER, createId } from '../data/presets';
import { parseImportedCV } from './storage';

async function postJson<T>(url: string, body: Record<string, unknown>, retries = 1): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 45000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    let data: Record<string, unknown> = {};

    if (isJson) {
      try {
        data = (await res.json()) as Record<string, unknown>;
      } catch {
        data = {};
      }
    }

    if (!res.ok) {
      if (retries > 0 && (res.status === 502 || res.status === 503 || res.status === 504)) {
        window.clearTimeout(timer);
        await new Promise((resolve) => setTimeout(resolve, 600));
        return postJson<T>(url, body, retries - 1);
      }
      throw new Error(
        typeof data.error === 'string'
          ? data.error
          : 'AI service is busy right now. Please try again in a moment.',
      );
    }

    if (!isJson) {
      throw new Error('Could not reach the AI server. Please refresh the page and try again.');
    }

    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('AI took too long to respond. Please try again.');
    }
    if (err instanceof TypeError) {
      if (retries > 0) {
        window.clearTimeout(timer);
        await new Promise((resolve) => setTimeout(resolve, 600));
        return postJson<T>(url, body, retries - 1);
      }
      throw new Error('Connection lost while contacting AI. Please check your internet and try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function generateSummary(params: {
  role: string;
  currentSummary: string;
  skills: string[];
  experienceHighlights: string;
  tone: 'impactful' | 'concise' | 'executive';
}): Promise<string> {
  const res = await postJson<{ summary: string }>('/api/ai/summary', params);
  return res.summary;
}

export async function enhanceBullets(params: {
  title: string;
  organization: string;
  draft: string;
  targetRole: string;
}): Promise<string[]> {
  const res = await postJson<{ bullets: string[] }>('/api/ai/enhance-bullet', params);
  return res.bullets;
}

export async function suggestSkills(params: {
  role: string;
  jobDescription?: string;
  existingSkills: string[];
}): Promise<AISkillSuggestions> {
  return postJson<AISkillSuggestions>('/api/ai/suggest-skills', params);
}

export async function reviewCV(params: {
  cvText: string;
  targetRole: string;
  jobDescription: string;
}): Promise<AIReviewResult> {
  return postJson<AIReviewResult>('/api/ai/review-cv', params);
}

interface RawDraftCV {
  title?: string;
  personal?: Partial<CVDocument['personal']>;
  experience?: Array<{
    role?: string;
    company?: string;
    location?: string;
    startDate?: string;
    endDate?: string;
    current?: boolean;
    bullets?: string[];
  }>;
  education?: Array<{
    degree?: string;
    school?: string;
    subject?: string;
    percentage?: string;
    location?: string;
    startDate?: string;
    endDate?: string;
    details?: string;
  }>;
  projects?: Array<{
    name?: string;
    role?: string;
    link?: string;
    year?: string;
    description?: string;
  }>;
  skills?: string[];
  languages?: Array<{ name?: string; level?: string }>;
  certifications?: Array<{ name?: string; issuer?: string; year?: string }>;
}

function rawToCVDocument(raw: RawDraftCV, fallbackTitle: string): CVDocument {
  return {
    id: createId('cv'),
    title: raw.title?.trim() || fallbackTitle,
    updatedAt: new Date().toISOString(),
    personal: {
      fullName: raw.personal?.fullName ?? '',
      headline: raw.personal?.headline ?? '',
      email: raw.personal?.email ?? '',
      phone: raw.personal?.phone ?? '',
      location: raw.personal?.location ?? '',
      website: raw.personal?.website ?? '',
      linkedin: raw.personal?.linkedin ?? '',
      summary: raw.personal?.summary ?? '',
      photoUrl: '',
      showPhoto: false,
    },
    experience: (raw.experience ?? []).map((e) => ({
      id: createId('exp'),
      role: e.role ?? '',
      company: e.company ?? '',
      location: e.location ?? '',
      startDate: e.startDate ?? '',
      endDate: e.endDate ?? '',
      current: Boolean(e.current),
      bullets: Array.isArray(e.bullets) && e.bullets.length > 0 ? e.bullets : [''],
    })),
    education: (raw.education ?? []).map((e) => ({
      id: createId('edu'),
      degree: e.degree ?? '',
      school: e.school ?? '',
      subject: e.subject ?? '',
      percentage: e.percentage ?? '',
      location: e.location ?? '',
      startDate: e.startDate ?? '',
      endDate: e.endDate ?? '',
      details: e.details ?? '',
    })),
    projects: (raw.projects ?? []).map((p) => ({
      id: createId('proj'),
      name: p.name ?? '',
      role: p.role ?? '',
      link: p.link ?? '',
      year: p.year ?? '',
      description: p.description ?? '',
    })),
    skills: Array.isArray(raw.skills) ? raw.skills.filter(Boolean) : [],
    certifications: (raw.certifications ?? []).map((c) => ({
      id: createId('cert'),
      name: c.name ?? '',
      issuer: c.issuer ?? '',
      year: c.year ?? '',
    })),
    languages: (raw.languages ?? []).map((l) => ({
      id: createId('lang'),
      name: l.name ?? '',
      level: l.level ?? '',
    })),
    design: {
      templateId: 'swiss',
      accentColor: '#1D4ED8',
      fontStyle: 'mixed',
      spacing: 'balanced',
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      hiddenSections: [],
    },
  };
}

export async function draftCVFromPrompt(description: string): Promise<CVDocument> {
  const raw = await postJson<RawDraftCV>('/api/ai/draft-cv', { description });
  return rawToCVDocument(raw, 'AI Drafted CV');
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Could not read file.'));
        return;
      }
      const commaIdx = reader.result.indexOf(',');
      resolve(commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

export async function parseUploadedResume(file: File): Promise<CVDocument> {
  const maxBytes = 6 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('Please upload a file smaller than 6 MB.');
  }

  const lowerName = file.name.toLowerCase();
  const isJson = file.type === 'application/json' || lowerName.endsWith('.json');
  const isText = file.type === 'text/plain' || lowerName.endsWith('.txt') || lowerName.endsWith('.md');
  const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
  const isImage =
    ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type) ||
    /\.(png|jpe?g|webp)$/i.test(lowerName);

  if (isJson) {
    const text = await file.text();
    const imported = parseImportedCV(text);
    if (!imported) {
      throw new Error('That JSON file is not a valid CVNest backup.');
    }
    return imported;
  }

  if (isText) {
    const rawText = await file.text();
    if (!rawText.trim()) {
      throw new Error('That text file appears to be empty.');
    }
    const raw = await postJson<RawDraftCV>('/api/ai/parse-resume', {
      fileName: file.name,
      mimeType: 'text/plain',
      rawText,
    });
    return rawToCVDocument(raw, file.name.replace(/\.[^.]+$/, '') || 'Uploaded Resume');
  }

  if (isPdf || isImage) {
    const base64Data = await readFileAsBase64(file);
    const mimeType = isPdf
      ? 'application/pdf'
      : file.type || (lowerName.endsWith('.png') ? 'image/png' : lowerName.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
    const raw = await postJson<RawDraftCV>('/api/ai/parse-resume', {
      fileName: file.name,
      mimeType,
      base64Data,
    });
    return rawToCVDocument(raw, file.name.replace(/\.[^.]+$/, '') || 'Uploaded Resume');
  }

  throw new Error('Supported formats: PDF, JPG/PNG image, TXT, or CVNest JSON.');
}
