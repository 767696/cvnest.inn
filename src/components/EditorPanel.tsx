import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AISkillSuggestions,
  CVDocument,
  FontStyle,
  PhotoShape,
  SectionKey,
  SpacingDensity,
} from '../types/cv';
import {
  ACCENT_COLORS,
  SAMPLE_AVATARS,
  SECTION_LABELS,
  TEMPLATES,
  createId,
} from '../data/presets';
import { enhanceBullets, generateSummary, suggestSkills } from '../lib/aiClient';

interface EditorPanelProps {
  cv: CVDocument;
  onChange: (updater: (prev: CVDocument) => CVDocument) => void;
  onOpenDraftAI: () => void;
  onExportClick?: () => void;
}

type BuilderStep = 'heading' | 'experience' | 'education' | 'skills' | 'summary' | 'extras' | 'design';

const STEPS: Array<{ id: BuilderStep; label: string; tip: string }> = [
  { id: 'heading', label: 'Heading', tip: 'Add your name, job title, and best ways for employers to reach you.' },
  { id: 'experience', label: 'Experience', tip: 'Lead each bullet with a strong action verb and real outcome.' },
  { id: 'education', label: 'Education', tip: 'List your most recent degree, school, or training first.' },
  { id: 'skills', label: 'Skills', tip: 'Include 6–10 skills that match the job you want.' },
  { id: 'summary', label: 'Summary', tip: 'Write 2–3 focused sentences showing why you are a great fit.' },
  { id: 'extras', label: 'More', tip: 'Add projects, certifications, or languages that help you stand out.' },
  { id: 'design', label: 'Design', tip: 'Pick a template, color, photo style, and spacing before exporting.' },
];

const ACTION_VERBS = ['Led', 'Built', 'Designed', 'Improved', 'Reduced', 'Launched', 'Managed', 'Trained'];

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none transition-colors';
const LABEL_CLASS = 'block text-xs font-medium text-slate-600 mb-1';

export function EditorPanel({ cv, onChange, onOpenDraftAI, onExportClick }: EditorPanelProps) {
  const [step, setStep] = useState<BuilderStep>('heading');
  const [skillInput, setSkillInput] = useState('');
  const [summaryTone, setSummaryTone] = useState<'impactful' | 'concise' | 'executive'>('impactful');
  const [aiBusyKey, setAiBusyKey] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string>('');
  const [skillSuggestions, setSkillSuggestions] = useState<AISkillSuggestions | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const stepIndex = STEPS.findIndex((s) => s.id === step);
  const currentStepMeta = STEPS[stepIndex];

  // Honest completion checks based strictly on filled fields
  const completedMap: Record<BuilderStep, boolean> = {
    heading: Boolean(cv.personal.fullName.trim() && (cv.personal.email.trim() || cv.personal.phone.trim())),
    experience: cv.experience.some((e) => e.role.trim() && e.company.trim()),
    education: cv.education.some((e) => e.degree.trim() && e.school.trim()),
    skills: cv.skills.filter((s) => s.trim()).length >= 3,
    summary: cv.personal.summary.trim().length >= 30,
    extras:
      cv.projects.some((p) => p.name.trim()) ||
      cv.certifications.some((c) => c.name.trim()) ||
      cv.languages.some((l) => l.name.trim()),
    design: true,
  };

  const trackedSteps: BuilderStep[] = ['heading', 'experience', 'education', 'skills', 'summary', 'extras'];
  const doneCount = trackedSteps.filter((id) => completedMap[id]).length;
  const progressPct = Math.round((doneCount / trackedSteps.length) * 100);

  const updatePersonal = <K extends keyof CVDocument['personal']>(
    field: K,
    value: CVDocument['personal'][K],
  ) => {
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      personal: { ...prev.personal, [field]: value },
    }));
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setAiError('Please choose an image smaller than 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange((prev) => ({
          ...prev,
          updatedAt: new Date().toISOString(),
          personal: { ...prev.personal, photoUrl: reader.result as string, showPhoto: true },
        }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGenerateSummary = async () => {
    setAiBusyKey('summary');
    setAiError('');
    try {
      const highlights = cv.experience
        .filter((e) => e.role || e.company)
        .map((e) => `${e.role} at ${e.company}: ${e.bullets.filter(Boolean).slice(0, 2).join('; ')}`)
        .join(' | ');
      const text = await generateSummary({
        role: cv.personal.headline || cv.title,
        currentSummary: cv.personal.summary,
        skills: cv.skills,
        experienceHighlights: highlights,
        tone: summaryTone,
      });
      updatePersonal('summary', text);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not generate summary.');
    } finally {
      setAiBusyKey(null);
    }
  };

  const handleEnhanceExperience = async (expId: string) => {
    const item = cv.experience.find((e) => e.id === expId);
    if (!item) return;
    setAiBusyKey(`exp_${expId}`);
    setAiError('');
    try {
      const bullets = await enhanceBullets({
        title: item.role,
        organization: item.company,
        draft: item.bullets.filter(Boolean).join('\n'),
        targetRole: cv.personal.headline,
      });
      onChange((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        experience: prev.experience.map((e) => (e.id === expId ? { ...e, bullets } : e)),
      }));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not enhance bullets.');
    } finally {
      setAiBusyKey(null);
    }
  };

  const handleInsertVerb = (expId: string, verb: string) => {
    onChange((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      experience: prev.experience.map((e) => {
        if (e.id !== expId) return e;
        const clean = e.bullets.filter((b) => b.trim().length > 0);
        return { ...e, bullets: [...clean, `${verb} `] };
      }),
    }));
  };

  const handleSuggestSkills = async () => {
    setAiBusyKey('skills');
    setAiError('');
    try {
      const res = await suggestSkills({
        role: cv.personal.headline || cv.title,
        existingSkills: cv.skills,
      });
      setSkillSuggestions(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not suggest skills.');
    } finally {
      setAiBusyKey(null);
    }
  };

  const addSkill = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    onChange((prev) => {
      if (prev.skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) return prev;
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        skills: [...prev.skills, trimmed],
      };
    });
  };

  const moveSectionOrder = (key: SectionKey, direction: -1 | 1) => {
    onChange((prev) => {
      const order = [...prev.design.sectionOrder];
      const idx = order.indexOf(key);
      if (idx === -1) return prev;
      const nextIdx = idx + direction;
      if (nextIdx < 0 || nextIdx >= order.length) return prev;
      const [moved] = order.splice(idx, 1);
      order.splice(nextIdx, 0, moved);
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        design: { ...prev.design, sectionOrder: order },
      };
    });
  };

  const toggleSectionVisibility = (key: SectionKey) => {
    onChange((prev) => {
      const hidden = prev.design.hiddenSections.includes(key)
        ? prev.design.hiddenSections.filter((k) => k !== key)
        : [...prev.design.hiddenSections, key];
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        design: { ...prev.design, hiddenSections: hidden },
      };
    });
  };

  const nextStep = stepIndex < STEPS.length - 1 ? STEPS[stepIndex + 1] : null;
  const prevStep = stepIndex > 0 ? STEPS[stepIndex - 1] : null;

  return (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Shared hidden photo upload input */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoUpload}
        className="hidden"
      />

      {/* Top header: CV name + Draft with AI + Progress bar */}
      <div className="px-4 pt-3 pb-2.5 border-b border-slate-200 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <input
            type="text"
            aria-label="CV document title"
            value={cv.title}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, title: e.target.value, updatedAt: new Date().toISOString() }))
            }
            className="min-w-0 flex-1 text-sm font-semibold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-[#1D4ED8] focus:bg-white rounded-md px-2 py-1 -ml-2 focus:outline-none truncate"
          />
          <button
            type="button"
            onClick={onOpenDraftAI}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Draft with AI
          </button>
        </div>

        {/* Real completion progress meter */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>CV progress</span>
            <span className="font-medium text-slate-700 tabular-nums">
              {doneCount} of {trackedSteps.length} sections ready
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1D4ED8] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Guided step pills strip */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-0.5">
          {STEPS.map((s) => {
            const active = step === s.id;
            const complete = s.id !== 'design' && completedMap[s.id];
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 text-white'
                    : complete
                      ? 'bg-blue-50/70 text-[#1D4ED8] hover:bg-blue-100/70'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {complete && !active && <Check className="w-3 h-3" />}
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {aiError && (
        <div
          role="alert"
          className="mx-4 mt-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start justify-between gap-2 shrink-0"
        >
          <span>{aiError}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setAiError('')}
            className="text-red-500 hover:text-red-700 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Active step content */}
      <div className="flex-1 overflow-y-auto subtle-scroll px-4 py-5 space-y-5">
        <div>
          <p className="text-[11px] font-mono text-slate-400 tabular-nums">
            Step {stepIndex + 1} of {STEPS.length}
          </p>
          <h2 className="mt-0.5 text-lg font-semibold text-slate-900">
            {currentStepMeta.label}
          </h2>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            {currentStepMeta.tip}
          </p>
        </div>

        {/* STEP 1: HEADING */}
        {step === 'heading' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-12 h-12 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                {cv.personal.photoUrl ? (
                  <img
                    src={cv.personal.photoUrl}
                    alt="Profile preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <span className="text-xs font-medium text-slate-400">Photo</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {cv.personal.photoUrl ? 'Change photo' : 'Upload photo'}
                </button>
                <button
                  type="button"
                  onClick={() => updatePersonal('showPhoto', !cv.personal.showPhoto)}
                  className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 rounded-md transition-colors"
                >
                  {cv.personal.showPhoto ? 'Hide photo' : 'Show photo'}
                </button>
                <div className="flex items-center gap-1.5" aria-label="Sample portraits">
                  {SAMPLE_AVATARS.map((avatar) => {
                    const active = cv.personal.photoUrl === avatar.url;
                    return (
                      <button
                        key={avatar.url}
                        type="button"
                        title={avatar.label}
                        aria-label={`Use ${avatar.label}`}
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            updatedAt: new Date().toISOString(),
                            personal: { ...prev.personal, photoUrl: avatar.url, showPhoto: true },
                          }))
                        }
                        className={`w-7 h-7 rounded-full overflow-hidden border transition-transform shrink-0 ${
                          active
                            ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/30 scale-105'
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
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLASS}>Full name</label>
                <input
                  type="text"
                  value={cv.personal.fullName}
                  onChange={(e) => updatePersonal('fullName', e.target.value)}
                  placeholder="Claire Bennett"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Job title / headline</label>
                <input
                  type="text"
                  value={cv.personal.headline}
                  onChange={(e) => updatePersonal('headline', e.target.value)}
                  placeholder="Senior Product Designer"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Email</label>
                <input
                  type="email"
                  value={cv.personal.email}
                  onChange={(e) => updatePersonal('email', e.target.value)}
                  placeholder="name@example.com"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Phone</label>
                <input
                  type="text"
                  value={cv.personal.phone}
                  onChange={(e) => updatePersonal('phone', e.target.value)}
                  placeholder="+1 555 0100"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Location</label>
                <input
                  type="text"
                  value={cv.personal.location}
                  onChange={(e) => updatePersonal('location', e.target.value)}
                  placeholder="London, UK"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Website / portfolio</label>
                <input
                  type="text"
                  value={cv.personal.website}
                  onChange={(e) => updatePersonal('website', e.target.value)}
                  placeholder="yourname.com"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <label className={LABEL_CLASS}>LinkedIn</label>
              <input
                type="text"
                value={cv.personal.linkedin}
                onChange={(e) => updatePersonal('linkedin', e.target.value)}
                placeholder="linkedin.com/in/yourname"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}

        {/* STEP 2: EXPERIENCE */}
        {step === 'experience' && (
          <div className="space-y-5">
            {cv.experience.map((exp, idx) => (
              <div key={exp.id} className="space-y-2.5 pb-5 border-b border-slate-100 last:border-b-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">Role {idx + 1}</span>
                  <button
                    type="button"
                    aria-label={`Remove role ${idx + 1}`}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        experience: prev.experience.filter((e) => e.id !== exp.id),
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 transition-colors p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={LABEL_CLASS}>Job title</label>
                    <input
                      type="text"
                      value={exp.role}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          experience: prev.experience.map((it) =>
                            it.id === exp.id ? { ...it, role: e.target.value } : it,
                          ),
                        }))
                      }
                      placeholder="Product Designer"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Company</label>
                    <input
                      type="text"
                      value={exp.company}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          experience: prev.experience.map((it) =>
                            it.id === exp.id ? { ...it, company: e.target.value } : it,
                          ),
                        }))
                      }
                      placeholder="Company name"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Start date</label>
                    <input
                      type="text"
                      value={exp.startDate}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          experience: prev.experience.map((it) =>
                            it.id === exp.id ? { ...it, startDate: e.target.value } : it,
                          ),
                        }))
                      }
                      placeholder="2022"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>End date</label>
                    <input
                      type="text"
                      disabled={exp.current}
                      value={exp.current ? 'Present' : exp.endDate}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          experience: prev.experience.map((it) =>
                            it.id === exp.id ? { ...it, endDate: e.target.value } : it,
                          ),
                        }))
                      }
                      placeholder="2025"
                      className={`${INPUT_CLASS} disabled:bg-slate-50 disabled:text-slate-500`}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exp.current}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          experience: prev.experience.map((it) =>
                            it.id === exp.id ? { ...it, current: e.target.checked } : it,
                          ),
                        }))
                      }
                      className="rounded border-slate-300 text-[#1D4ED8]"
                    />
                    Currently working here
                  </label>
                  <input
                    type="text"
                    value={exp.location}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        experience: prev.experience.map((it) =>
                          it.id === exp.id ? { ...it, location: e.target.value } : it,
                        ),
                      }))
                    }
                    placeholder="Location"
                    className="w-36 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-medium text-slate-600">
                      Achievements (one per line)
                    </label>
                    <button
                      type="button"
                      onClick={() => handleEnhanceExperience(exp.id)}
                      disabled={aiBusyKey === `exp_${exp.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] disabled:opacity-60"
                    >
                      {aiBusyKey === `exp_${exp.id}` ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Wand2 className="w-3 h-3" />
                      )}
                      Enhance with AI
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={exp.bullets.join('\n')}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        experience: prev.experience.map((it) =>
                          it.id === exp.id ? { ...it, bullets: e.target.value.split('\n') } : it,
                        ),
                      }))
                    }
                    placeholder="Describe your key responsibilities and outcomes..."
                    className={INPUT_CLASS}
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-400 mr-0.5">Start a bullet:</span>
                    {ACTION_VERBS.map((verb) => (
                      <button
                        key={verb}
                        type="button"
                        onClick={() => handleInsertVerb(exp.id, verb)}
                        className="px-2 py-0.5 text-[11px] text-slate-600 border border-slate-200 hover:border-[#1D4ED8] hover:text-[#1D4ED8] rounded transition-colors"
                      >
                        + {verb}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  updatedAt: new Date().toISOString(),
                  experience: [
                    ...prev.experience,
                    {
                      id: createId('exp'),
                      role: '',
                      company: '',
                      location: '',
                      startDate: '',
                      endDate: '',
                      current: false,
                      bullets: [''],
                    },
                  ],
                }))
              }
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-slate-700 border border-dashed border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8] rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add experience
            </button>
          </div>
        )}

        {/* STEP 3: EDUCATION */}
        {step === 'education' && (
          <div className="space-y-4">
            {cv.education.map((edu, idx) => (
              <div key={edu.id} className="space-y-2.5 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Education {idx + 1}</span>
                  <button
                    type="button"
                    aria-label={`Remove education ${idx + 1}`}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        education: prev.education.filter((e) => e.id !== edu.id),
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={LABEL_CLASS}>Degree / Class</label>
                    <input
                      type="text"
                      value={edu.degree}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          education: prev.education.map((it) =>
                            it.id === edu.id ? { ...it, degree: e.target.value } : it,
                          ),
                        }))
                      }
                      placeholder="B.Tech / B.Sc / 12th / 10th"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>School / College / University</label>
                    <input
                      type="text"
                      value={edu.school}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          education: prev.education.map((it) =>
                            it.id === edu.id ? { ...it, school: e.target.value } : it,
                          ),
                        }))
                      }
                      placeholder="School, college, or university"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Subject / Stream</label>
                    <input
                      type="text"
                      value={edu.subject ?? ''}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          education: prev.education.map((it) =>
                            it.id === edu.id ? { ...it, subject: e.target.value } : it,
                          ),
                        }))
                      }
                      placeholder="Computer Science / PCM / Commerce"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Percentage / CGPA (%)</label>
                    <input
                      type="text"
                      value={edu.percentage ?? ''}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          education: prev.education.map((it) =>
                            it.id === edu.id ? { ...it, percentage: e.target.value } : it,
                          ),
                        }))
                      }
                      placeholder="e.g. 88% or 8.6 CGPA"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Start year</label>
                    <input
                      type="text"
                      value={edu.startDate}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          education: prev.education.map((it) =>
                            it.id === edu.id ? { ...it, startDate: e.target.value } : it,
                          ),
                        }))
                      }
                      placeholder="2018"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS}>Passing / graduation year</label>
                    <input
                      type="text"
                      value={edu.endDate}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          education: prev.education.map((it) =>
                            it.id === edu.id ? { ...it, endDate: e.target.value } : it,
                          ),
                        }))
                      }
                      placeholder="2022"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Honors or notes (optional)</label>
                  <input
                    type="text"
                    value={edu.details}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        education: prev.education.map((it) =>
                          it.id === edu.id ? { ...it, details: e.target.value } : it,
                        ),
                      }))
                    }
                    placeholder="First Division · Scholarships · Thesis"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  updatedAt: new Date().toISOString(),
                  education: [
                    ...prev.education,
                    {
                      id: createId('edu'),
                      degree: '',
                      school: '',
                      subject: '',
                      percentage: '',
                      location: '',
                      startDate: '',
                      endDate: '',
                      details: '',
                    },
                  ],
                }))
              }
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium text-slate-700 border border-dashed border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8] rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add education
            </button>
          </div>
        )}

        {/* STEP 4: SKILLS */}
        {step === 'skills' && (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addSkill(skillInput);
                setSkillInput('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                placeholder="Type a skill and press Enter"
                className={INPUT_CLASS}
              />
              <button
                type="submit"
                className="px-3.5 py-2 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-lg shrink-0 transition-colors"
              >
                Add
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {cv.skills.map((skill, idx) => (
                <span
                  key={`${skill}-${idx}`}
                  className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 text-xs bg-slate-100 text-slate-800 rounded-md"
                >
                  {skill}
                  <button
                    type="button"
                    aria-label={`Remove ${skill}`}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        skills: prev.skills.filter((_, i) => i !== idx),
                      }))
                    }
                    className="text-slate-400 hover:text-slate-800"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={handleSuggestSkills}
              disabled={aiBusyKey === 'skills'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1D4ED8] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors disabled:opacity-60"
            >
              {aiBusyKey === 'skills' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              Suggest skills for my role
            </button>

            {skillSuggestions && (
              <div className="pt-3 border-t border-slate-100 space-y-3">
                {(
                  [
                    ['Core Skills', skillSuggestions.technical],
                    ['Tools & Platforms', skillSuggestions.tools],
                    ['Soft Skills', skillSuggestions.soft],
                  ] as const
                ).map(([group, list]) =>
                  list.length > 0 ? (
                    <div key={group}>
                      <p className="text-[11px] font-medium text-slate-500 mb-1.5">{group}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {list.map((s) => {
                          const alreadyAdded = cv.skills.some((x) => x.toLowerCase() === s.toLowerCase());
                          return (
                            <button
                              key={s}
                              type="button"
                              disabled={alreadyAdded}
                              onClick={() => addSkill(s)}
                              className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                                alreadyAdded
                                  ? 'border-slate-100 bg-slate-50 text-slate-400'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                              }`}
                            >
                              {alreadyAdded ? s : `+ ${s}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null,
                )}
              </div>
            )}
          </div>
        )}

        {/* STEP 5: SUMMARY */}
        {step === 'summary' && (
          <div className="space-y-4">
            <textarea
              rows={6}
              value={cv.personal.summary}
              onChange={(e) => updatePersonal('summary', e.target.value)}
              placeholder="Write 2–3 sentences highlighting your experience, key skills, and what you're looking for next..."
              className={INPUT_CLASS}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                {(['impactful', 'concise', 'executive'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSummaryTone(t)}
                    className={`px-2.5 py-1 text-xs capitalize rounded transition-colors ${
                      summaryTone === t ? 'bg-white text-slate-900 font-medium shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleGenerateSummary}
                disabled={aiBusyKey === 'summary'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors disabled:opacity-60"
              >
                {aiBusyKey === 'summary' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Wand2 className="w-3.5 h-3.5" />
                )}
                {cv.personal.summary.trim() ? 'Polish with AI' : 'Write with AI'}
              </button>
            </div>
          </div>
        )}

        {/* STEP 6: EXTRAS (Projects, Certifications, Languages) */}
        {step === 'extras' && (
          <div className="space-y-6">
            {/* Projects */}
            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-900">Projects</h3>
              {cv.projects.map((pr, idx) => (
                <div key={pr.id} className="space-y-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">Project {idx + 1}</span>
                    <button
                      type="button"
                      aria-label={`Remove project ${idx + 1}`}
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          projects: prev.projects.filter((p) => p.id !== pr.id),
                        }))
                      }
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={pr.name}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          projects: prev.projects.map((it) =>
                            it.id === pr.id ? { ...it, name: e.target.value } : it,
                          ),
                        }))
                      }
                      placeholder="Project name"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={pr.year}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          projects: prev.projects.map((it) =>
                            it.id === pr.id ? { ...it, year: e.target.value } : it,
                          ),
                        }))
                      }
                      placeholder="Year"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={pr.description}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        projects: prev.projects.map((it) =>
                          it.id === pr.id ? { ...it, description: e.target.value } : it,
                        ),
                      }))
                    }
                    placeholder="What you built and why it mattered..."
                    className={INPUT_CLASS}
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    updatedAt: new Date().toISOString(),
                    projects: [
                      ...prev.projects,
                      { id: createId('proj'), name: '', role: '', link: '', year: '', description: '' },
                    ],
                  }))
                }
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-slate-700 border border-dashed border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8] rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add project
              </button>
            </section>

            {/* Certifications */}
            <section className="space-y-3 pt-4 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-900">Certifications</h3>
              {cv.certifications.map((c) => (
                <div key={c.id} className="grid grid-cols-[1fr_1fr_68px_28px] gap-2 items-center">
                  <input
                    type="text"
                    value={c.name}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        certifications: prev.certifications.map((it) =>
                          it.id === c.id ? { ...it, name: e.target.value } : it,
                        ),
                      }))
                    }
                    placeholder="Certificate"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={c.issuer}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        certifications: prev.certifications.map((it) =>
                          it.id === c.id ? { ...it, issuer: e.target.value } : it,
                        ),
                      }))
                    }
                    placeholder="Issuer"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={c.year}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        certifications: prev.certifications.map((it) =>
                          it.id === c.id ? { ...it, year: e.target.value } : it,
                        ),
                      }))
                    }
                    placeholder="Year"
                    className={INPUT_CLASS}
                  />
                  <button
                    type="button"
                    aria-label="Remove certification"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        certifications: prev.certifications.filter((it) => it.id !== c.id),
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    updatedAt: new Date().toISOString(),
                    certifications: [...prev.certifications, { id: createId('cert'), name: '', issuer: '', year: '' }],
                  }))
                }
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-slate-700 border border-dashed border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8] rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add certification
              </button>
            </section>

            {/* Languages */}
            <section className="space-y-3 pt-4 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-900">Languages</h3>
              {cv.languages.map((l) => (
                <div key={l.id} className="grid grid-cols-[1fr_1fr_28px] gap-2 items-center">
                  <input
                    type="text"
                    value={l.name}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        languages: prev.languages.map((it) =>
                          it.id === l.id ? { ...it, name: e.target.value } : it,
                        ),
                      }))
                    }
                    placeholder="Language"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={l.level}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        languages: prev.languages.map((it) =>
                          it.id === l.id ? { ...it, level: e.target.value } : it,
                        ),
                      }))
                    }
                    placeholder="Native / Fluent"
                    className={INPUT_CLASS}
                  />
                  <button
                    type="button"
                    aria-label="Remove language"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        languages: prev.languages.filter((it) => it.id !== l.id),
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    updatedAt: new Date().toISOString(),
                    languages: [...prev.languages, { id: createId('lang'), name: '', level: '' }],
                  }))
                }
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-slate-700 border border-dashed border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8] rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add language
              </button>
            </section>
          </div>
        )}

        {/* STEP 7: DESIGN */}
        {step === 'design' && (
          <div className="space-y-6">
            <section>
              <h3 className="text-xs font-semibold text-slate-900 mb-2.5">Template</h3>
              <div className="grid grid-cols-2 gap-2">
                {TEMPLATES.map((tpl) => {
                  const active = cv.design.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          design: { ...prev.design, templateId: tpl.id },
                        }))
                      }
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        active
                          ? 'border-[#1D4ED8] bg-blue-50/50 text-slate-900'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <div className="text-xs font-semibold">{tpl.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {tpl.supportsPhoto ? 'Photo option' : 'Text-only'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section>
              <h3 className="text-xs font-semibold text-slate-900 mb-2.5">Accent color</h3>
              <div className="flex flex-wrap items-center gap-2.5">
                {ACCENT_COLORS.map((color) => {
                  const active = cv.design.accentColor.toLowerCase() === color.value.toLowerCase();
                  return (
                    <button
                      key={color.value}
                      type="button"
                      title={color.name}
                      aria-label={`Set accent color to ${color.name}`}
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          updatedAt: new Date().toISOString(),
                          design: { ...prev.design, accentColor: color.value },
                        }))
                      }
                      className={`w-8 h-8 rounded-full transition-transform ${
                        active ? 'ring-2 ring-offset-2 ring-slate-900 scale-105' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: color.value }}
                    />
                  );
                })}
              </div>
            </section>

            <section>
              <h3 className="text-xs font-semibold text-slate-900 mb-2.5">Typography</h3>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    ['sans', 'Modern Sans'],
                    ['mixed', 'Editorial'],
                    ['serif', 'Classic Serif'],
                  ] as Array<[FontStyle, string]>
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        design: { ...prev.design, fontStyle: value },
                      }))
                    }
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors ${
                      cv.design.fontStyle === value
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>

            {/* Profile photo */}
            <section>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h3 className="text-xs font-semibold text-slate-900">Profile photo</h3>
                <button
                  type="button"
                  onClick={() => updatePersonal('showPhoto', !cv.personal.showPhoto)}
                  className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF]"
                >
                  {cv.personal.showPhoto ? 'Hide photo' : 'Show photo'}
                </button>
              </div>
              {(() => {
                const tplMeta = TEMPLATES.find((t) => t.id === cv.design.templateId);
                return tplMeta && !tplMeta.supportsPhoto ? (
                  <p className="text-xs text-slate-500">
                    {tplMeta.name} is a text-only layout. Switch to a photo-supported template above to display a headshot.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                        {cv.personal.photoUrl ? (
                          <img
                            src={cv.personal.photoUrl}
                            alt="Profile preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400">None</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => photoInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md transition-colors"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {cv.personal.photoUrl ? 'Change' : 'Upload'}
                        </button>
                        {cv.personal.photoUrl && (
                          <button
                            type="button"
                            onClick={() => updatePersonal('photoUrl', '')}
                            className="px-2 py-1.5 text-xs text-slate-500 hover:text-red-600 transition-colors"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                      {(
                        [
                          ['circle', 'Circle'],
                          ['rounded', 'Rounded'],
                          ['square', 'Square'],
                        ] as Array<[PhotoShape, string]>
                      ).map(([shape, label]) => (
                        <button
                          key={shape}
                          type="button"
                          onClick={() =>
                            onChange((prev) => ({
                              ...prev,
                              updatedAt: new Date().toISOString(),
                              design: { ...prev.design, photoShape: shape },
                            }))
                          }
                          className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors ${
                            (cv.design.photoShape ?? 'rounded') === shape
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </section>

            <section>
              <h3 className="text-xs font-semibold text-slate-900 mb-2.5">Density &amp; margins</h3>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    ['compact', 'Compact'],
                    ['balanced', 'Balanced'],
                    ['airy', 'Airy'],
                  ] as Array<[SpacingDensity, string]>
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        updatedAt: new Date().toISOString(),
                        design: { ...prev.design, spacing: value },
                      }))
                    }
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors ${
                      cv.design.spacing === value
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>

            <section>
              <h3 className="text-xs font-semibold text-slate-900 mb-2">Section order &amp; visibility</h3>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {cv.design.sectionOrder.map((key, idx) => {
                  const isHidden = cv.design.hiddenSections.includes(key);
                  return (
                    <div key={key} className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className={`text-xs font-medium ${isHidden ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                        {SECTION_LABELS[key]}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label={`Move ${SECTION_LABELS[key]} up`}
                          onClick={() => moveSectionOrder(key, -1)}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === cv.design.sectionOrder.length - 1}
                          aria-label={`Move ${SECTION_LABELS[key]} down`}
                          onClick={() => moveSectionOrder(key, 1)}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={isHidden ? `Show ${SECTION_LABELS[key]}` : `Hide ${SECTION_LABELS[key]}`}
                          onClick={() => toggleSectionVisibility(key)}
                          className="p-1 text-slate-400 hover:text-slate-700"
                        >
                          {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Zety-style guided Back / Next footer */}
      <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
        {prevStep ? (
          <button
            type="button"
            onClick={() => setStep(prevStep.id)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-200/70 rounded-lg transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {prevStep.label}
          </button>
        ) : (
          <span />
        )}

        {nextStep ? (
          <button
            type="button"
            onClick={() => setStep(nextStep.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
          >
            Next: {nextStep.label}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onExportClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
          >
            Finish &amp; Download PDF
          </button>
        )}
      </div>
    </div>
  );
}
