import { useRef, useState } from 'react';
import { Copy, FileUp, Plus, Trash2, Wand2 } from 'lucide-react';
import type { CVDocument } from '../types/cv';
import { TEMPLATES } from '../data/presets';
import { parseImportedCV } from '../lib/storage';
import { CVThumbnail } from './cv/CVThumbnail';

interface SavedCVsViewProps {
  docs: CVDocument[];
  activeId: string;
  onSelect: (id: string) => void;
  onCreateBlank: () => void;
  onOpenDraftAI: () => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onImport: (doc: CVDocument) => void;
}

export function SavedCVsView({
  docs,
  activeId,
  onSelect,
  onCreateBlank,
  onOpenDraftAI,
  onDuplicate,
  onDelete,
  onImport,
}: SavedCVsViewProps) {
  const [search, setSearch] = useState('');
  const [importError, setImportError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filtered = docs.filter(
    (d) =>
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.personal.fullName.toLowerCase().includes(search.toLowerCase()) ||
      d.personal.headline.toLowerCase().includes(search.toLowerCase()),
  );

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const parsed = parseImportedCV(reader.result);
        if (!parsed) {
          setImportError('That file does not look like a valid CVNest JSON backup.');
        } else {
          onImport(parsed);
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(
        new Date(iso),
      );
    } catch {
      return '';
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-200">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
            Saved CVs
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            All versions are saved automatically in this browser. Create tailored copies for different job applications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileUp className="w-4 h-4" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={onOpenDraftAI}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#1D4ED8] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <Wand2 className="w-4 h-4" />
            Draft with AI
          </button>
          <button
            type="button"
            onClick={onCreateBlank}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New blank CV
          </button>
        </div>
      </div>

      {importError && (
        <p role="alert" className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
          {importError}
        </p>
      )}

      {docs.length > 2 && (
        <div className="mt-6 max-w-sm">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter saved CVs..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
        {filtered.map((doc) => {
          const isActive = doc.id === activeId;
          const templateName = TEMPLATES.find((t) => t.id === doc.design.templateId)?.name ?? 'Swiss Modern';
          return (
            <article key={doc.id} className="flex flex-col">
              <button
                type="button"
                onClick={() => onSelect(doc.id)}
                className={`group relative w-full aspect-[210/297] rounded-xl overflow-hidden bg-white border text-left transition-all ${
                  isActive
                    ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/20'
                    : 'border-slate-200 hover:border-slate-400 hover:shadow-md'
                }`}
              >
                <CVThumbnail cv={doc} />
              </button>

              <div className="mt-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900 truncate">{doc.title}</h2>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {templateName} · Updated {formatDate(doc.updatedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Duplicate ${doc.title}`}
                    title="Duplicate"
                    onClick={() => onDuplicate(doc.id)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-200/70 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  {docs.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Delete ${doc.title}`}
                      title="Delete"
                      onClick={() => onDelete(doc.id)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="mt-10 text-center py-12 bg-white border border-slate-200 rounded-xl">
          <p className="text-sm text-slate-600">No CVs match &ldquo;{search}&rdquo;.</p>
        </div>
      )}
    </div>
  );
}
