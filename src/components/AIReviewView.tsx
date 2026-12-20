import { useState } from 'react';
import { Check, Loader2, Plus, Wand2 } from 'lucide-react';
import type { AIReviewResult, CVDocument } from '../types/cv';
import { cvToPlainText } from '../data/presets';
import { reviewCV } from '../lib/aiClient';

interface AIReviewViewProps {
  cv: CVDocument;
  onApplyHeadline: (headline: string) => void;
  onAddSkill: (skill: string) => void;
  onOpenEditor: () => void;
}

export function AIReviewView({
  cv,
  onApplyHeadline,
  onAddSkill,
  onOpenEditor,
}: AIReviewViewProps) {
  const [targetRole, setTargetRole] = useState(cv.personal.headline || '');
  const [jobDescription, setJobDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AIReviewResult | null>(null);
  const [headlineApplied, setHeadlineApplied] = useState(false);

  const handleRunReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setHeadlineApplied(false);
    try {
      const text = cvToPlainText(cv);
      const data = await reviewCV({
        cvText: text,
        targetRole: targetRole.trim() || cv.personal.headline,
        jobDescription: jobDescription.trim(),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run AI review.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
      <div className="pb-8 border-b border-slate-200">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900">
          AI CV review
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl">
          Compare your current CV against any target job title or posting to get specific edits, stronger phrasing, and missing keywords.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-8 items-start">
        <form onSubmit={handleRunReview} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <label htmlFor="review-role" className="block text-xs font-medium text-slate-700 mb-1.5">
              Target job title
            </label>
            <input
              id="review-role"
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Senior Frontend Engineer"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="review-jd" className="block text-xs font-medium text-slate-700 mb-1.5">
              Job description (optional)
            </label>
            <textarea
              id="review-jd"
              rows={7}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job requirements here so AI can spot missing keywords and tailor advice..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Reviewing your CV...
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                Review CV with AI
              </>
            )}
          </button>

          <p className="text-xs text-slate-500">
            Reviewing <span className="font-medium text-slate-700">{cv.title}</span>
          </p>
        </form>

        <div className="space-y-6">
          {!result && !loading && (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <h2 className="text-base font-semibold text-slate-900">Ready when you are</h2>
              <p className="mt-2 text-sm text-slate-500 max-w-md mx-auto">
                Click &ldquo;Review CV with AI&rdquo; to receive candid, hiring-manager feedback on your clarity, structure, and keyword fit.
              </p>
            </div>
          )}

          {loading && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="h-4 w-40 bg-slate-200 rounded animate-pulse" />
              <div className="h-3 w-full bg-slate-100 rounded animate-pulse" />
              <div className="h-3 w-5/6 bg-slate-100 rounded animate-pulse" />
              <div className="pt-3 space-y-2.5">
                <div className="h-14 w-full bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-14 w-full bg-slate-100 rounded-lg animate-pulse" />
              </div>
            </div>
          )}

          {result && !loading && (
            <>
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Hiring manager summary</h2>
                  <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{result.overview}</p>
                </div>

                {result.headlineSuggestion && (
                  <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-slate-500">Suggested headline</p>
                      <p className="text-sm font-semibold text-slate-900">{result.headlineSuggestion}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onApplyHeadline(result.headlineSuggestion);
                        setHeadlineApplied(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 shrink-0 transition-colors"
                    >
                      {headlineApplied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Applied
                        </>
                      ) : (
                        'Apply headline'
                      )}
                    </button>
                  </div>
                )}
              </section>

              {result.strengths.length > 0 && (
                <section className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="text-base font-semibold text-slate-900 mb-3">What is working well</h2>
                  <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                    {result.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </section>
              )}

              {result.improvements.length > 0 && (
                <section className="bg-white border border-slate-200 rounded-xl p-6">
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <h2 className="text-base font-semibold text-slate-900">Recommended edits</h2>
                    <button
                      type="button"
                      onClick={onOpenEditor}
                      className="text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF]"
                    >
                      Open Editor
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {result.improvements.map((imp, i) => (
                      <div key={i} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                        <p className="text-xs font-semibold text-slate-500">{imp.section}</p>
                        <p className="text-sm font-medium text-slate-900">{imp.issue}</p>
                        <p className="text-sm text-slate-600 leading-relaxed">{imp.suggestion}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {result.missingKeywords.length > 0 && (
                <section className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="text-base font-semibold text-slate-900">Suggested keywords to add</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Click any relevant skill to add it directly to your CV (only add skills you genuinely have).
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {result.missingKeywords.map((kw) => {
                      const exists = cv.skills.some((s) => s.toLowerCase() === kw.toLowerCase());
                      return (
                        <button
                          key={kw}
                          type="button"
                          disabled={exists}
                          onClick={() => onAddSkill(kw)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                            exists
                              ? 'border-slate-100 bg-slate-50 text-slate-400'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                          }`}
                        >
                          {exists ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                          {kw}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
