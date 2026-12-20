import { useState } from 'react';
import { Loader2, Wand2, X } from 'lucide-react';
import type { CVDocument } from '../types/cv';
import { draftCVFromPrompt } from '../lib/aiClient';

interface AIDraftModalProps {
  onClose: () => void;
  onDraftCreated: (cv: CVDocument) => void;
}

const EXAMPLE_PROMPTS = [
  'I am a computer science graduate applying for a Junior Frontend Developer role. I know React, TypeScript, and Tailwind CSS, and built a student event booking app.',
  'Marketing Manager with 5 years of experience in SaaS email campaigns, SEO, and paid social. Looking for a Growth Lead position.',
  'Registered Nurse with 4 years in emergency care and patient triage seeking a senior hospital role.',
];

export function AIDraftModal({ onClose, onDraftCreated }: AIDraftModalProps) {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setError('Tell us a little about your background and the job you want.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const drafted = await draftCVFromPrompt(prompt.trim());
      onDraftCreated(drafted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not draft your CV right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-draft-title"
      onClick={loading ? undefined : onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="ai-draft-title" className="text-lg font-semibold text-slate-900">
              Create a starter CV with AI
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Describe your role, experience, and skills in plain English. We&apos;ll organize it into a complete editable CV.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="ai-draft-input" className="block text-xs font-medium text-slate-700 mb-1.5">
              Your background &amp; target job
            </label>
            <textarea
              id="ai-draft-input"
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Example: I'm a graphic designer with 3 years of freelance brand identity work looking for an in-house designer role..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <p className="text-xs text-slate-500">Try an example:</p>
            <div className="flex flex-col gap-1.5">
              {EXAMPLE_PROMPTS.map((sample, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPrompt(sample)}
                  className="text-left text-xs text-slate-600 hover:text-[#1D4ED8] hover:bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 transition-colors line-clamp-2"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Drafting CV...
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  Generate CV
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
