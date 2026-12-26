import { useEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { AppTab, CVDocument, TemplateId } from './types/cv';
import { TEMPLATES, createBlankCV, createId } from './libe/presets/';
import { loadWorkspace, saveWorkspace } from './lib/storage';
import { getLocalUser, type LocalUser } from './lib/authLocal';
import { TopBar } from './components/TopBar';
import { HomePage } from './components/HomePage';
import { EditorPanel } from './components/EditorPanel';
import { TemplatesGallery } from './components/TemplatesGallery';
import { AIReviewView } from './components/AIReviewView';
import { SavedCVsView } from './components/SavedCVsView';
import { ExportModal } from './components/ExportModal';
import { LoginModal } from './components/LoginModal';
import { OwnerDashboardModal } from './components/OwnerDashboardModal';
import { AIDraftModal } from './components/AIDraftModal';
import { CVRenderer } from './components/cv/CVTemplates';

export default function App() {
  const initial = useMemo(() => loadWorkspace(), []);
  const [docs, setDocs] = useState<CVDocument[]>(initial.docs);
  const [activeId, setActiveId] = useState<string>(initial.activeId);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');
  const [zoom, setZoom] = useState<number>(0.78);
  const [user, setUser] = useState<LocalUser | null>(() => getLocalUser());
  const [showLogin, setShowLogin] = useState(false);
  const [showOwner, setShowOwner] = useState(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('owner') === '1',
  );
  const [showExport, setShowExport] = useState(false);
  const [showAIDraft, setShowAIDraft] = useState(false);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  const activeCV = docs.find((d) => d.id === activeId) ?? docs[0];

  // Auto-save locally whenever CVs change
  useEffect(() => {
    saveWorkspace(docs, activeId);
  }, [docs, activeId]);

  // Keep canonical, OpenGraph, and Twitter card URLs synced with the active site URL
  useEffect(() => {
    const origin = window.location.origin;
    const url = `${origin}${window.location.pathname}`;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = url;

    const ensureMeta = (selector: string, attr: 'property' | 'name', key: string, content: string) => {
      let tag = document.querySelector<HTMLMetaElement>(selector);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.content = content;
    };

    const socialImg = `${origin}/src/assets/images/cvnest_social_card_1797666967490.jpg`;
    ensureMeta('meta[property="og:url"]', 'property', 'og:url', url);
    ensureMeta('meta[property="og:image"]', 'property', 'og:image', socialImg);
    ensureMeta('meta[name="twitter:image"]', 'name', 'twitter:image', socialImg);
  }, []);

  // Fit A4 sheet nicely inside the preview pane across phones, tablets, and desktops
  const handleFitZoom = () => {
    const el = previewContainerRef.current;
    if (!el || el.clientWidth <= 0) return;
    const pad = el.clientWidth < 640 ? 24 : 48;
    const availWidth = el.clientWidth - pad;
    const a4Px = 794; // 210mm @ 96dpi
    const fitted = Math.max(0.38, Math.min(1.05, Number((availWidth / a4Px).toFixed(2))));
    setZoom(fitted);
  };

  useEffect(() => {
    if (activeTab !== 'editor') return;
    const raf = window.requestAnimationFrame(handleFitZoom);
    window.addEventListener('resize', handleFitZoom);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleFitZoom);
    };
  }, [activeTab, mobilePane]);

  const updateActiveCV = (updater: (prev: CVDocument) => CVDocument) => {
    setDocs((prev) => prev.map((d) => (d.id === activeCV.id ? updater(d) : d)));
  };

  const handleSelectTemplate = (templateId: TemplateId) => {
    updateActiveCV((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      design: { ...prev.design, templateId },
    }));
    setActiveTab('editor');
  };

  const handleCreateBlank = () => {
    const fresh = createBlankCV(`New CV ${docs.length + 1}`);
    setDocs((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setActiveTab('editor');
  };

  const handleDuplicate = (id: string) => {
    const target = docs.find((d) => d.id === id);
    if (!target) return;
    const copy: CVDocument = {
      ...JSON.parse(JSON.stringify(target)) as CVDocument,
      id: createId('cv'),
      title: `${target.title} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    setDocs((prev) => [copy, ...prev]);
    setActiveId(copy.id);
  };

  const handleDelete = (id: string) => {
    setDocs((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((d) => d.id !== id);
      if (activeId === id) {
        setActiveId(next[0].id);
      }
      return next;
    });
  };

  const handleDraftCreated = (drafted: CVDocument) => {
    setDocs((prev) => [drafted, ...prev]);
    setActiveId(drafted.id);
    setShowAIDraft(false);
    setActiveTab('editor');
  };

  const activeTemplateName =
    TEMPLATES.find((t) => t.id === activeCV.design.templateId)?.name ?? 'Swiss Modern';

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F4F5F7]">
      {/* Interactive workspace hidden when printing */}
      <div className="no-print flex flex-col min-h-[100dvh]">
        <TopBar
          activeTab={activeTab}
          user={user}
          onTabChange={setActiveTab}
          onLoginClick={() => setShowLogin(true)}
          onExportClick={() => setShowExport(true)}
        />

        {activeTab === 'home' && (
          <main className="flex-1">
            <HomePage
              cv={activeCV}
              onSelectTemplate={handleSelectTemplate}
              onResumeUploaded={(doc) => {
                setDocs((prev) => [doc, ...prev]);
                setActiveId(doc.id);
                setActiveTab('editor');
              }}
              onCreateBlank={handleCreateBlank}
              onOpenDraftAI={() => setShowAIDraft(true)}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenOwner={() => setShowOwner(true)}
            />
          </main>
        )}

        {activeTab === 'editor' && (
          <main className="flex-1 flex flex-col lg:grid lg:grid-cols-[440px_1fr] xl:grid-cols-[470px_1fr] lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden">
            {/* Mobile Edit / Preview switch */}
            <div className="lg:hidden flex items-center gap-1 p-1.5 bg-white border-b border-slate-200">
              <button
                type="button"
                onClick={() => setMobilePane('edit')}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors ${
                  mobilePane === 'edit' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                Edit CV
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('preview')}
                className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors ${
                  mobilePane === 'preview' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                Live Preview
              </button>
            </div>

            {/* Left Editor Column */}
            <div
              className={`lg:h-full lg:overflow-hidden ${
                mobilePane === 'edit' ? 'block' : 'hidden lg:block'
              }`}
            >
              <EditorPanel
                cv={activeCV}
                onChange={updateActiveCV}
                onOpenDraftAI={() => setShowAIDraft(true)}
                onExportClick={() => setShowExport(true)}
              />
            </div>

            {/* Right Live A4 Preview Canvas */}
            <section
              ref={previewContainerRef}
              aria-label="Live CV preview"
              className={`flex-1 flex flex-col bg-[#EBEEF2] lg:h-full lg:overflow-hidden ${
                mobilePane === 'preview' ? 'flex' : 'hidden lg:flex'
              }`}
            >
              <div className="h-11 px-4 sm:px-6 bg-[#EBEEF2] border-b border-slate-200/80 flex items-center justify-between gap-4 shrink-0">
                <div className="text-xs text-slate-600 truncate">
                  <span className="font-medium text-slate-800">{activeTemplateName}</span>
                  <span aria-hidden="true" className="mx-2 text-slate-400">·</span>
                  <span>A4 portrait</span>
                  <span aria-hidden="true" className="mx-2 text-slate-400">·</span>
                  <span>Saved locally</span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
                    className="p-1 rounded hover:bg-slate-300/60 text-slate-700"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-11 text-center text-xs font-mono text-slate-700 tabular-nums">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(2))))}
                    className="p-1 rounded hover:bg-slate-300/60 text-slate-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleFitZoom}
                    className="ml-1 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-300/60 rounded transition-colors"
                  >
                    Fit
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto subtle-scroll p-6 flex justify-center items-start">
                <div
                  className="shadow-[0_12px_40px_rgba(15,23,42,0.12)] bg-white origin-top transition-transform duration-150 shrink-0"
                  style={{
                    transform: `scale(${zoom})`,
                    marginBottom: `calc((297mm * ${zoom}) - 297mm)`,
                  }}
                >
                  <CVRenderer cv={activeCV} />
                </div>
              </div>
            </section>
          </main>
        )}

        {activeTab === 'templates' && (
          <main className="flex-1">
            <TemplatesGallery
              cv={activeCV}
              onSelectTemplate={handleSelectTemplate}
              onChangeAccent={(accentColor) =>
                updateActiveCV((prev) => ({
                  ...prev,
                  updatedAt: new Date().toISOString(),
                  design: { ...prev.design, accentColor },
                }))
              }
              onTogglePhoto={(showPhoto) =>
                updateActiveCV((prev) => ({
                  ...prev,
                  updatedAt: new Date().toISOString(),
                  personal: { ...prev.personal, showPhoto },
                }))
              }
              onUploadPhoto={(photoUrl) =>
                updateActiveCV((prev) => ({
                  ...prev,
                  updatedAt: new Date().toISOString(),
                  personal: { ...prev.personal, photoUrl, showPhoto: true },
                }))
              }
              onResumeUploaded={(doc) => {
                setDocs((prev) => [doc, ...prev]);
                setActiveId(doc.id);
                setActiveTab('editor');
              }}
              onCreateBlank={handleCreateBlank}
              onOpenDraftAI={() => setShowAIDraft(true)}
            />
          </main>
        )}

        {activeTab === 'review' && (
          <main className="flex-1">
            <AIReviewView
              cv={activeCV}
              onApplyHeadline={(headline) =>
                updateActiveCV((prev) => ({
                  ...prev,
                  updatedAt: new Date().toISOString(),
                  personal: { ...prev.personal, headline },
                }))
              }
              onAddSkill={(skill) =>
                updateActiveCV((prev) => {
                  if (prev.skills.some((s) => s.toLowerCase() === skill.toLowerCase())) return prev;
                  return {
                    ...prev,
                    updatedAt: new Date().toISOString(),
                    skills: [...prev.skills, skill],
                  };
                })
              }
              onOpenEditor={() => setActiveTab('editor')}
            />
          </main>
        )}

        {activeTab === 'saved' && (
          <main className="flex-1">
            <SavedCVsView
              docs={docs}
              activeId={activeCV.id}
              onSelect={(id) => {
                setActiveId(id);
                setActiveTab('editor');
              }}
              onCreateBlank={handleCreateBlank}
              onOpenDraftAI={() => setShowAIDraft(true)}
              onDuplicate={handleDuplicate}
              onDelete={handleDelete}
              onImport={(doc) => {
                setDocs((prev) => [doc, ...prev]);
                setActiveId(doc.id);
                setActiveTab('editor');
              }}
            />
          </main>
        )}
      </div>

      {/* Dedicated clean print-only A4 CV sheet */}
      <div className="print-only-root" aria-hidden="true">
        <CVRenderer cv={activeCV} />
      </div>

      {showLogin && (
        <LoginModal
          user={user}
          onClose={() => setShowLogin(false)}
          onAuthChange={setUser}
          onOpenOwner={() => setShowOwner(true)}
        />
      )}
      {showOwner && (
        <OwnerDashboardModal onClose={() => setShowOwner(false)} />
      )}
      {showExport && (
        <ExportModal
          cv={activeCV}
          user={user}
          onAuthChange={setUser}
          onClose={() => setShowExport(false)}
        />
      )}
      {showAIDraft && (
        <AIDraftModal
          onClose={() => setShowAIDraft(false)}
          onDraftCreated={handleDraftCreated}
        />
      )}
    </div>
  );
}
