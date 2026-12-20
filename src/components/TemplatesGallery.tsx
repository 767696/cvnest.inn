import { useRef, useState } from 'react';
import {
  Camera,
  Check,
  Eye,
  EyeOff,
  FilePlus2,
  FileUp,
  Loader2,
  Wand2,
} from 'lucide-react';
import type { CVDocument, TemplateId } from '../types/cv';
import { ACCENT_COLORS, SAMPLE_AVATARS, TEMPLATES } from '../data/presets';
import { parseUploadedResume } from '../lib/aiClient';
import { CVThumbnail } from './cv/CVThumbnail';

interface TemplatesGalleryProps {
  cv: CVDocument;
  onSelectTemplate: (templateId: TemplateId) => void;
  onChangeAccent: (color: string) => void;
  onTogglePhoto: (show: boolean) => void;
  onUploadPhoto: (dataUrl: string) => void;
  onResumeUploaded: (doc: CVDocument) => void;
  onCreateBlank: () => void;
  onOpenDraftAI: () => void;
}

type CategoryFilter = 'all' | 'photo' | 'modern' | 'classic' | 'technical';

export function TemplatesGallery({
  cv,
  onSelectTemplate,
  onChangeAccent,
  onTogglePhoto,
  onUploadPhoto,
  onResumeUploaded,
  onCreateBlank,
  onOpenDraftAI,
}: TemplatesGalleryProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [uploadError, setUploadError] = useState('');
  const [resumeBusy, setResumeBusy] = useState(false);
  const [resumeError, setResumeError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const resumeInputRef = useRef<HTMLInputElement | null>(null);

  const filtered =
    filter === 'all'
      ? TEMPLATES
      : filter === 'photo'
        ? TEMPLATES.filter((t) => t.supportsPhoto)
        : TEMPLATES.filter((t) => t.category === filter);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setUploadError('Please choose an image smaller than 3 MB.');
      e.target.value = '';
      return;
    }
    setUploadError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const processResumeFile = async (file: File) => {
    setResumeBusy(true);
    setResumeError('');
    try {
      const parsedDoc = await parseUploadedResume(file);
      onResumeUploaded(parsedDoc);
    } catch (err) {
      setResumeError(err instanceof Error ? err.message : 'Could not import that resume file.');
    } finally {
      setResumeBusy(false);
    }
  };

  const handleResumeSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processResumeFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="bg-[#F4F5F7] min-h-[calc(100vh-3.5rem)]">
      <input
        ref={resumeInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.json,application/pdf,image/*,text/plain,application/json"
        onChange={handleResumeSelect}
        className="hidden"
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-6">
        {/* Page Heading + Filters */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
              Choose a template
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 max-w-xl">
              Every design updates live with your CV details. Six layouts support an optional headshot you can shape and toggle anytime.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto no-scrollbar">
              {(
                [
                  ['all', 'All'],
                  ['photo', 'With Photo'],
                  ['modern', 'Modern'],
                  ['classic', 'Classic'],
                  ['technical', 'Technical'],
                ] as Array<[CategoryFilter, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    filter === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {ACCENT_COLORS.map((c) => {
                const active = cv.design.accentColor.toLowerCase() === c.value.toLowerCase();
                return (
                  <button
                    key={c.value}
                    type="button"
                    title={c.name}
                    aria-label={`Preview accent ${c.name}`}
                    onClick={() => onChangeAccent(c.value)}
                    className={`w-6 h-6 rounded-full transition-transform ${
                      active ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : 'hover:scale-110'
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Photo Studio Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 text-slate-500" />
              {cv.personal.photoUrl ? 'Change photo' : 'Upload photo'}
            </button>

            <button
              type="button"
              onClick={() => onTogglePhoto(!cv.personal.showPhoto)}
              aria-pressed={cv.personal.showPhoto}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                cv.personal.showPhoto
                  ? 'bg-blue-50 border-blue-200 text-[#1D4ED8]'
                  : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              {cv.personal.showPhoto ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {cv.personal.showPhoto ? 'Photo shown' : 'Photo hidden'}
            </button>

            <div className="flex items-center gap-1.5 pl-1" aria-label="Sample portraits">
              {SAMPLE_AVATARS.map((avatar) => {
                const active = cv.personal.photoUrl === avatar.url && cv.personal.showPhoto;
                return (
                  <button
                    key={avatar.url}
                    type="button"
                    title={avatar.label}
                    aria-label={`Use ${avatar.label}`}
                    onClick={() => onUploadPhoto(avatar.url)}
                    className={`w-7 h-7 rounded-full overflow-hidden border transition-transform shrink-0 ${
                      active
                        ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/30 scale-110'
                        : 'border-slate-300 hover:scale-105'
                    }`}
                  >
                    <img
                      src={avatar.url}
                      alt={avatar.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  </button>
                );
              })}
            </div>

            {uploadError && (
              <span role="alert" className="text-xs text-red-600">
                {uploadError}
              </span>
            )}
          </div>

          <p className="text-xs text-slate-500 tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'template' : 'templates'}
          </p>
        </div>

        {/* 8-Template Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {filtered.map((tpl) => {
            const isCurrent = cv.design.templateId === tpl.id;
            const previewDoc: CVDocument = {
              ...cv,
              design: { ...cv.design, templateId: tpl.id },
            };

            return (
              <article key={tpl.id} className="flex flex-col">
                <button
                  type="button"
                  onClick={() => onSelectTemplate(tpl.id)}
                  className={`group relative w-full aspect-[210/297] rounded-xl overflow-hidden bg-white border text-left transition-all ${
                    isCurrent
                      ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/20'
                      : 'border-slate-200 hover:border-slate-400 hover:shadow-md'
                  }`}
                >
                  <CVThumbnail cv={previewDoc} />

                  <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/10 transition-colors flex items-end justify-center pb-4 opacity-0 group-hover:opacity-100">
                    <span className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg shadow-md">
                      {isCurrent ? 'Open in Editor' : 'Use template'}
                    </span>
                  </div>
                </button>

                <div className="mt-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-sm font-semibold text-slate-900 truncate">{tpl.name}</h2>
                      {isCurrent && (
                        <Check className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" aria-label="Active template" />
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {tpl.supportsPhoto ? 'Photo option' : 'Text-only'} · {tpl.category}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Compact quick-start action bar */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Need a different starting point?</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Upload an existing resume to edit, draft a new CV with AI, or start from a blank page.
            </p>
            {resumeError && (
              <p role="alert" className="mt-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5">
                {resumeError}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={resumeBusy}
              onClick={() => resumeInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {resumeBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileUp className="w-3.5 h-3.5 text-slate-600" />}
              {resumeBusy ? 'Reading...' : 'Upload resume'}
            </button>
            <button
              type="button"
              onClick={onOpenDraftAI}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Draft with AI
            </button>
            <button
              type="button"
              onClick={onCreateBlank}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-slate-600" />
              Start blank
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
