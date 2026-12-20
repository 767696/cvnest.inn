import { useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  FilePlus2,
  FileUp,
  Loader2,
  Wand2,
} from 'lucide-react';
import type { AppTab, CVDocument, TemplateId } from '../types/cv';
import { TEMPLATES } from '../data/presets';
import { parseUploadedResume } from '../lib/aiClient';
import { CVThumbnail } from './cv/CVThumbnail';

interface HomePageProps {
  cv: CVDocument;
  onSelectTemplate: (templateId: TemplateId) => void;
  onResumeUploaded: (doc: CVDocument) => void;
  onCreateBlank: () => void;
  onOpenDraftAI: () => void;
  onNavigateTab: (tab: AppTab) => void;
  onOpenOwner: () => void;
}

const FEATURED_TEMPLATE_IDS: TemplateId[] = ['cascade', 'crisp', 'sidebar', 'swiss'];

const FAQ_ITEMS = [
  {
    q: 'How do I get my finished CV?',
    a: 'Creating, editing, saving drafts, and switching between all 8 templates online is completely free. When you are ready to download your finished A4 PDF, simply click Download PDF and sign in to continue.',
  },
  {
    q: 'Can I upload my old resume and edit it?',
    a: 'Yes. Upload a PDF, photo (JPG/PNG), TXT, or JSON backup. AI reads your existing details and places each section straight into the guided editor so you can update and restyle it fast.',
  },
  {
    q: 'Which templates allow a profile photo?',
    a: 'Six of our eight templates support an optional headshot: Swiss Modern, Executive Sidebar, Minimalist Grid, Bold Horizon, Crisp Two-Column, and Slate Cascade. You can toggle the photo on or off and choose Circle, Rounded, or Square.',
  },
  {
    q: 'Can I add my school, college, subject, and percentage?',
    a: 'Yes. Every education entry includes dedicated fields for degree or class, school/college/university, subject or stream, percentage or CGPA, years, and honors or notes.',
  },
  {
    q: 'How do I download my CV as a PDF?',
    a: 'Click Download PDF in the top bar and choose "Save as PDF". Turn on Background graphics and set Margins to None in the print dialog so every color and border exports crisply on A4 paper.',
  },
  {
    q: 'Are my CVs saved if I close the page?',
    a: 'Yes. Every edit saves automatically inside your browser. You can also download a JSON backup anytime to move your CV to another device.',
  },
];

export function HomePage({
  cv,
  onSelectTemplate,
  onResumeUploaded,
  onCreateBlank,
  onOpenDraftAI,
  onNavigateTab,
  onOpenOwner,
}: HomePageProps) {
  const [resumeBusy, setResumeBusy] = useState(false);
  const [resumeError, setResumeError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);
  const resumeInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (resumeBusy) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processResumeFile(file);
    }
  };

  const heroPrimaryPreview: CVDocument = {
    ...cv,
    design: { ...cv.design, templateId: 'cascade' },
  };
  const heroSecondaryPreview: CVDocument = {
    ...cv,
    design: { ...cv.design, templateId: 'crisp' },
  };

  const featuredTemplates = FEATURED_TEMPLATE_IDS.map((id) =>
    TEMPLATES.find((t) => t.id === id),
  ).filter((t): t is (typeof TEMPLATES)[number] => Boolean(t));

  return (
    <div className="bg-[#F4F5F7]">
      <input
        ref={resumeInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.json,application/pdf,image/*,text/plain,application/json"
        onChange={handleResumeSelect}
        className="hidden"
      />

      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-12 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-12 items-center">
          <div className="max-w-xl">
            <p className="text-xs sm:text-sm font-medium text-[#1D4ED8]">
              CVNest (CV Nest) · Online CV Maker &amp; Resume Maker
            </p>
            <h1
              className="mt-3 font-display font-semibold tracking-tight text-slate-900 leading-[1.06]"
              style={{ fontSize: 'clamp(2.35rem, 4.6vw, 3.8rem)', textWrap: 'balance' }}
            >
              Build a job-winning CV in minutes.
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed">
              Use the CVNest CV maker and resume maker to create and edit CVs free online, polish every line with AI, choose from 8 A4 templates, and export a print-ready PDF.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('templates')}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
              >
                Choose a template
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={resumeBusy}
                onClick={() => resumeInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                {resumeBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Reading resume...
                  </>
                ) : (
                  <>
                    <FileUp className="w-4 h-4 text-slate-600" />
                    Upload &amp; edit resume
                  </>
                )}
              </button>
            </div>

            {resumeError && (
              <p role="alert" className="mt-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 max-w-md">
                {resumeError}
              </p>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
              <span>Free to create &amp; edit</span>
              <span aria-hidden="true">·</span>
              <span>8 A4 templates</span>
              <span aria-hidden="true">·</span>
              <span>6 photo-ready layouts</span>
              <span aria-hidden="true">·</span>
              <span>AI writing help</span>
            </div>
          </div>

          <div className="hidden sm:flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[400px] aspect-[4/4.3]">
              <div className="absolute right-0 top-6 w-[68%] aspect-[210/297] rounded-xl overflow-hidden border border-slate-200 bg-white shadow-md rotate-[4deg]">
                <CVThumbnail cv={heroSecondaryPreview} />
              </div>
              <div className="absolute left-0 top-0 w-[72%] aspect-[210/297] rounded-xl overflow-hidden border border-slate-200 bg-white shadow-xl -rotate-[2deg]">
                <CVThumbnail cv={heroPrimaryPreview} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-12 sm:py-16 space-y-16">
        {/* Two clear starting paths */}
        <section aria-label="Start options">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-xl border p-6 bg-white flex flex-col justify-between gap-5 transition-colors ${
                isDragging
                  ? 'border-[#1D4ED8] bg-blue-50/40'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <p className="text-xs font-medium text-slate-500">01. Already have a resume?</p>
                <h2 className="mt-1.5 text-lg font-semibold text-slate-900">
                  Upload your resume &amp; edit
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Drop a PDF, JPG/PNG image, TXT, or JSON backup. AI extracts your roles, education, and skills straight into the editor so you can upgrade the design in seconds.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={resumeBusy}
                  onClick={() => resumeInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
                >
                  {resumeBusy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Reading your resume...
                    </>
                  ) : (
                    <>
                      <FileUp className="w-4 h-4" />
                      Choose resume file
                    </>
                  )}
                </button>
                <span className="text-xs text-slate-500">PDF, JPG, PNG, TXT, or JSON</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-5">
              <div>
                <p className="text-xs font-medium text-slate-500">02. Starting from scratch?</p>
                <h2 className="mt-1.5 text-lg font-semibold text-slate-900">
                  Create a brand-new CV
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Describe your background and let AI draft your first version, or open the guided step-by-step builder with a clean blank page.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenDraftAI}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
                >
                  <Wand2 className="w-4 h-4" />
                  Create with AI
                </button>
                <button
                  type="button"
                  onClick={onCreateBlank}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  <FilePlus2 className="w-4 h-4 text-slate-600" />
                  Start blank
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4-Step guided journey */}
        <section
          aria-label="How it works"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 py-8 border-y border-slate-200"
        >
          {[
            ['01', 'Pick a template', 'Choose from 8 recruiter-friendly A4 layouts with optional photos and colors.'],
            ['02', 'Follow guided steps', 'Complete Heading, Experience, Education, Skills, and Summary with live progress.'],
            ['03', 'Polish with AI', 'Insert action verbs, rewrite bullets, suggest skills, and review against job posts.'],
            ['04', 'Download & apply', 'Export a crisp A4 PDF, copy plain text for job portals, or save versions per role.'],
          ].map(([num, title, desc]) => (
            <div key={num}>
              <p className="text-xs font-mono text-[#1D4ED8] tabular-nums">{num}</p>
              <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{title}</h3>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">{desc}</p>
            </div>
          ))}
        </section>

        {/* Featured Templates Preview */}
        <section aria-label="Featured CV templates">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
                Popular A4 templates
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 max-w-xl">
                Clean, readable layouts tailored for freshers, experienced professionals, and technical roles.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('templates')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0"
            >
              View all 8 templates
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featuredTemplates.map((tpl) => {
              const previewDoc: CVDocument = {
                ...cv,
                design: { ...cv.design, templateId: tpl.id },
              };
              return (
                <div key={tpl.id} className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl.id)}
                    className="group relative w-full aspect-[210/297] rounded-xl overflow-hidden bg-white border border-slate-200 hover:border-[#1D4ED8] hover:shadow-md text-left transition-all"
                  >
                    <CVThumbnail cv={previewDoc} />
                    <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/10 transition-colors flex items-end justify-center pb-4 opacity-0 group-hover:opacity-100">
                      <span className="px-3.5 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium shadow">
                        Use template
                      </span>
                    </div>
                  </button>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{tpl.name}</h3>
                    <p className="text-xs text-slate-500">{tpl.bestFor}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Benefits & Interview CTA */}
        <section
          aria-label="Why use CVNest"
          className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6 items-stretch"
        >
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
                Built to save hours of formatting
              </h2>
              <p className="mt-2 text-sm text-slate-600 max-w-xl leading-relaxed">
                Standard word processors break margins whenever you add one line. CVNest keeps every heading, date, photo, and column aligned on A4 paper automatically.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
              <div>
                <h3 className="font-semibold text-slate-900">A4 PDF &amp; plain text</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Export print-ready A4 PDFs with exact colors or copy clean text for online job forms.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">Built-in AI writing help</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Polish summaries, upgrade rough work notes into strong bullets, and review against job descriptions.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">School, college &amp; % fields</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Dedicated education inputs for degree, school/college/university, subject or stream, and percentage.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">Private local saves</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Keep separate tailored versions for each role safely in your browser with JSON backup export.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-[#0F172A] text-white rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight leading-tight">
                Ready for your next interview?
              </h2>
              <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
                Test your current CV against any job posting using AI Review to catch missing keywords before you hit apply.
              </p>
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onNavigateTab('review')}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#2563EB] rounded-lg transition-colors"
              >
                Open AI Review
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('editor')}
                className="w-full py-2.5 px-4 text-sm font-medium text-white border border-white/25 hover:bg-white/10 rounded-lg transition-colors"
              >
                Open CV Editor
              </button>
            </div>
          </div>
        </section>

        {/* FAQ Accordion */}
        <section aria-label="Frequently asked questions" className="max-w-3xl mx-auto w-full">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 text-center">
            Common questions
          </h2>
          <div className="mt-6 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50 transition-colors"
                  >
                    <span className="text-sm font-semibold text-slate-900">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Quiet footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <span className="font-display text-base font-semibold text-slate-900">CVNest</span>
            <p className="mt-0.5 text-xs text-slate-500">
              CV Nest — online CV maker and resume maker with 8 A4 templates, photo-ready layouts, and AI writing tools.
            </p>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
            <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="hover:text-slate-900">
              Home
            </button>
            <button type="button" onClick={() => onNavigateTab('templates')} className="hover:text-slate-900">
              Templates
            </button>
            <button type="button" onClick={() => onNavigateTab('editor')} className="hover:text-slate-900">
              Editor
            </button>
            <button type="button" onClick={() => onNavigateTab('review')} className="hover:text-slate-900">
              AI Review
            </button>
            <button type="button" onClick={() => onNavigateTab('saved')} className="hover:text-slate-900">
              Saved CVs
            </button>
            <button type="button" onClick={onOpenOwner} className="text-slate-600 hover:text-[#1D4ED8]">
              Owner
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
