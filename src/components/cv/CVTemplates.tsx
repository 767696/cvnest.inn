import { useState } from 'react';
import type { CVDocument, SectionKey } from '../../types/cv';

interface CVRendererProps {
  cv: CVDocument;
  className?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function ProfileAvatar({
  src,
  name,
  sizeClass,
  roundedClass = 'rounded-full',
  accentColor,
  darkBg = false,
}: {
  src: string;
  name: string;
  sizeClass: string;
  roundedClass?: string;
  accentColor: string;
  darkBg?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} flex items-center justify-center font-semibold shrink-0 select-none`}
        style={{
          backgroundColor: darkBg ? 'rgba(255,255,255,0.16)' : `${accentColor}18`,
          color: darkBg ? '#FFFFFF' : accentColor,
        }}
        aria-label={name || 'Profile initials'}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name ? `Portrait of ${name}` : 'Profile portrait'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} ${roundedClass} object-cover object-top shrink-0`}
    />
  );
}

function getPhotoRoundedClass(
  shape: CVDocument['design']['photoShape'],
  fallback: string,
): string {
  if (shape === 'circle') return 'rounded-full';
  if (shape === 'square') return 'rounded-none';
  if (shape === 'rounded') return 'rounded-xl';
  return fallback;
}

function formatEducationMeta(edu: CVDocument['education'][number]): string {
  const pct = edu.percentage?.trim()
    ? edu.percentage.includes('%') || /cgpa|gpa/i.test(edu.percentage)
      ? edu.percentage.trim()
      : `${edu.percentage.trim()}%`
    : '';
  return [edu.subject?.trim(), pct, edu.details?.trim()].filter(Boolean).join(' · ');
}

function formatDateRange(start: string, end: string, current?: boolean): string {
  const s = start.trim();
  const e = current ? 'Present' : end.trim();
  if (s && e) return `${s} – ${e}`;
  return s || e;
}

function getFontClasses(fontStyle: CVDocument['design']['fontStyle']) {
  if (fontStyle === 'serif') {
    return {
      heading: 'font-cv-serif',
      body: 'font-cv-classic',
    };
  }
  if (fontStyle === 'mixed') {
    return {
      heading: 'font-cv-serif',
      body: 'font-cv-sans',
    };
  }
  return {
    heading: 'font-cv-sans',
    body: 'font-cv-sans',
  };
}

function getSpacingTokens(spacing: CVDocument['design']['spacing']) {
  if (spacing === 'compact') {
    return {
      pad: 'p-[12mm]',
      sectionGap: 'space-y-3.5',
      itemGap: 'space-y-2',
      bodyText: 'text-[10px] leading-[1.45]',
    };
  }
  if (spacing === 'airy') {
    return {
      pad: 'p-[18mm]',
      sectionGap: 'space-y-6',
      itemGap: 'space-y-4',
      bodyText: 'text-[11px] leading-[1.6]',
    };
  }
  return {
    pad: 'p-[15mm]',
    sectionGap: 'space-y-5',
    itemGap: 'space-y-3',
    bodyText: 'text-[10.5px] leading-[1.52]',
  };
}

function isSectionVisible(cv: CVDocument, key: SectionKey): boolean {
  if (cv.design.hiddenSections.includes(key)) return false;
  if (key === 'summary') return Boolean(cv.personal.summary.trim());
  if (key === 'experience') return cv.experience.some((e) => e.role.trim() || e.company.trim());
  if (key === 'education') return cv.education.some((e) => e.degree.trim() || e.school.trim());
  if (key === 'projects') return cv.projects.some((p) => p.name.trim());
  if (key === 'skills') return cv.skills.some((s) => s.trim());
  if (key === 'certifications') return cv.certifications.some((c) => c.name.trim());
  if (key === 'languages') return cv.languages.some((l) => l.name.trim());
  return false;
}

function ContactRow({ cv, colorClass = 'text-slate-600' }: { cv: CVDocument; colorClass?: string }) {
  const p = cv.personal;
  const items = [p.email, p.phone, p.location, p.website, p.linkedin].filter((v) => v.trim());
  if (items.length === 0) return null;
  return (
    <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[9.5px] ${colorClass}`}>
      {items.map((item, idx) => (
        <span key={`${item}-${idx}`} className="inline-flex items-center gap-2.5">
          {idx > 0 && <span aria-hidden="true" className="opacity-40">·</span>}
          <span>{item}</span>
        </span>
      ))}
    </div>
  );
}

// ---------- TEMPLATE 1: SWISS MODERN ----------
function SwissTemplate({ cv }: { cv: CVDocument }) {
  const { accentColor, fontStyle, spacing, sectionOrder } = cv.design;
  const fonts = getFontClasses(fontStyle);
  const sp = getSpacingTokens(spacing);
  const p = cv.personal;

  const renderSection = (key: SectionKey) => {
    if (!isSectionVisible(cv, key)) return null;

    const Heading = ({ children }: { children: string }) => (
      <h2
        className={`${fonts.heading} text-[12px] font-semibold tracking-tight pb-1 mb-2 border-b`}
        style={{ color: accentColor, borderColor: `${accentColor}40` }}
      >
        {children}
      </h2>
    );

    switch (key) {
      case 'summary':
        return (
          <section key={key} className="cv-avoid-break">
            <Heading>Profile</Heading>
            <p className={`${sp.bodyText} text-slate-700`}>{p.summary}</p>
          </section>
        );
      case 'experience':
        return (
          <section key={key}>
            <Heading>Experience</Heading>
            <div className={sp.itemGap}>
              {cv.experience.filter((e) => e.role || e.company).map((exp) => (
                <div key={exp.id} className="cv-avoid-break">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <h3 className="text-[11px] font-semibold text-slate-900">
                        {exp.role || 'Role'}
                        {exp.company && <span className="font-normal text-slate-600"> · {exp.company}</span>}
                      </h3>
                    </div>
                    <div className="text-[9.5px] text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                      {formatDateRange(exp.startDate, exp.endDate, exp.current)}
                      {exp.location ? ` · ${exp.location}` : ''}
                    </div>
                  </div>
                  {exp.bullets.some((b) => b.trim()) && (
                    <ul className={`mt-1 space-y-0.5 list-disc pl-4 ${sp.bodyText} text-slate-700`}>
                      {exp.bullets.filter((b) => b.trim()).map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      case 'education':
        return (
          <section key={key} className="cv-avoid-break">
            <Heading>Education</Heading>
            <div className={sp.itemGap}>
              {cv.education.filter((e) => e.degree || e.school).map((edu) => (
                <div key={edu.id}>
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="text-[11px] font-semibold text-slate-900">
                      {edu.degree}
                      {edu.school && <span className="font-normal text-slate-600"> · {edu.school}</span>}
                    </h3>
                    <span className="text-[9.5px] text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                      {formatDateRange(edu.startDate, edu.endDate)}
                    </span>
                  </div>
                  {formatEducationMeta(edu) && <p className={`mt-0.5 ${sp.bodyText} text-slate-600`}>{formatEducationMeta(edu)}</p>}
                </div>
              ))}
            </div>
          </section>
        );
      case 'projects':
        return (
          <section key={key} className="cv-avoid-break">
            <Heading>Selected Projects</Heading>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2.5">
              {cv.projects.filter((pr) => pr.name).map((pr) => (
                <div key={pr.id}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[10.5px] font-semibold text-slate-900">{pr.name}</h3>
                    {pr.year && <span className="text-[9px] text-slate-500 tabular-nums">{pr.year}</span>}
                  </div>
                  {(pr.role || pr.link) && (
                    <p className="text-[9px] text-slate-500">
                      {[pr.role, pr.link].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  {pr.description && <p className={`mt-0.5 ${sp.bodyText} text-slate-700`}>{pr.description}</p>}
                </div>
              ))}
            </div>
          </section>
        );
      case 'skills':
        return (
          <section key={key} className="cv-avoid-break">
            <Heading>Skills</Heading>
            <p className={`${sp.bodyText} text-slate-700`}>
              {cv.skills.filter(Boolean).join('  ·  ')}
            </p>
          </section>
        );
      case 'certifications':
        return (
          <section key={key} className="cv-avoid-break">
            <Heading>Certifications</Heading>
            <div className="space-y-1">
              {cv.certifications.filter((c) => c.name).map((c) => (
                <div key={c.id} className="flex items-baseline justify-between gap-4 text-[10px]">
                  <span className="text-slate-900 font-medium">
                    {c.name}
                    {c.issuer && <span className="font-normal text-slate-600"> · {c.issuer}</span>}
                  </span>
                  {c.year && <span className="text-[9.5px] text-slate-500 tabular-nums">{c.year}</span>}
                </div>
              ))}
            </div>
          </section>
        );
      case 'languages':
        return (
          <section key={key} className="cv-avoid-break">
            <Heading>Languages</Heading>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[10px] text-slate-700">
              {cv.languages.filter((l) => l.name).map((l) => (
                <span key={l.id}>
                  <span className="font-medium text-slate-900">{l.name}</span>
                  {l.level ? ` (${l.level})` : ''}
                </span>
              ))}
            </div>
          </section>
        );
      default:
        return null;
    }
  };

  return (
    <div className={`cv-paper ${sp.pad} ${fonts.body} text-slate-900`}>
      <header className="flex items-center justify-between gap-6 pb-4 mb-5 border-b border-slate-200">
        <div className="min-w-0">
          <h1 className={`${fonts.heading} text-[28px] font-semibold tracking-tight leading-tight text-slate-900`}>
            {p.fullName || 'Your Name'}
          </h1>
          {p.headline && (
            <p className="mt-1 text-[12px] font-medium" style={{ color: accentColor }}>
              {p.headline}
            </p>
          )}
          <div className="mt-2.5">
            <ContactRow cv={cv} />
          </div>
        </div>
        {p.showPhoto && (
          <ProfileAvatar
            src={p.photoUrl}
            name={p.fullName}
            sizeClass="w-16 h-16 text-lg"
            roundedClass={getPhotoRoundedClass(cv.design.photoShape, 'rounded-xl')}
            accentColor={accentColor}
          />
        )}
      </header>
      <div className={sp.sectionGap}>{sectionOrder.map(renderSection)}</div>
    </div>
  );
}

// ---------- TEMPLATE 2: EXECUTIVE SIDEBAR ----------
function SidebarTemplate({ cv }: { cv: CVDocument }) {
  const { accentColor, fontStyle, spacing, sectionOrder } = cv.design;
  const fonts = getFontClasses(fontStyle);
  const sp = getSpacingTokens(spacing);
  const p = cv.personal;

  const sidebarKeys: SectionKey[] = ['skills', 'certifications', 'languages'];
  const mainOrder = sectionOrder.filter((k) => !sidebarKeys.includes(k));
  const sideOrder = sectionOrder.filter((k) => sidebarKeys.includes(k));

  return (
    <div className={`cv-paper ${fonts.body} text-slate-900 flex`}>
      <aside
        className="w-[64mm] shrink-0 p-[10mm] text-white flex flex-col gap-5"
        style={{ backgroundColor: accentColor }}
      >
        <div className="space-y-3">
          {p.showPhoto && (
            <ProfileAvatar
              src={p.photoUrl}
              name={p.fullName}
              sizeClass="w-20 h-20 text-xl"
              roundedClass={getPhotoRoundedClass(cv.design.photoShape, 'rounded-full')}
              accentColor={accentColor}
              darkBg
            />
          )}
          <div>
            <h1 className={`${fonts.heading} text-[21px] font-semibold leading-tight`}>
              {p.fullName || 'Your Name'}
            </h1>
            {p.headline && <p className="mt-1 text-[10.5px] text-white/85">{p.headline}</p>}
          </div>
        </div>

        <div className="space-y-1.5 text-[9.5px] text-white/90 border-t border-white/20 pt-4">
          <h2 className="text-[9.5px] font-semibold tracking-wider uppercase text-white/70 mb-2">Contact</h2>
          {p.email && <div className="break-all">{p.email}</div>}
          {p.phone && <div className="tabular-nums">{p.phone}</div>}
          {p.location && <div>{p.location}</div>}
          {p.website && <div className="break-all">{p.website}</div>}
          {p.linkedin && <div className="break-all">{p.linkedin}</div>}
        </div>

        {sideOrder.map((key) => {
          if (!isSectionVisible(cv, key)) return null;
          if (key === 'skills') {
            return (
              <section key={key} className="border-t border-white/20 pt-4">
                <h2 className="text-[9.5px] font-semibold tracking-wider uppercase text-white/70 mb-2">Skills</h2>
                <ul className="space-y-1 text-[9.5px] text-white/95">
                  {cv.skills.filter(Boolean).map((s, i) => (
                    <li key={`${s}-${i}`}>{s}</li>
                  ))}
                </ul>
              </section>
            );
          }
          if (key === 'certifications') {
            return (
              <section key={key} className="border-t border-white/20 pt-4">
                <h2 className="text-[9.5px] font-semibold tracking-wider uppercase text-white/70 mb-2">Certifications</h2>
                <div className="space-y-2 text-[9.5px]">
                  {cv.certifications.filter((c) => c.name).map((c) => (
                    <div key={c.id}>
                      <div className="font-medium text-white">{c.name}</div>
                      <div className="text-white/75 tabular-nums">
                        {[c.issuer, c.year].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          if (key === 'languages') {
            return (
              <section key={key} className="border-t border-white/20 pt-4">
                <h2 className="text-[9.5px] font-semibold tracking-wider uppercase text-white/70 mb-2">Languages</h2>
                <div className="space-y-1 text-[9.5px]">
                  {cv.languages.filter((l) => l.name).map((l) => (
                    <div key={l.id} className="flex justify-between gap-2">
                      <span className="font-medium">{l.name}</span>
                      <span className="text-white/75">{l.level}</span>
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          return null;
        })}
      </aside>

      <main className={`flex-1 p-[12mm] ${sp.sectionGap}`}>
        {mainOrder.map((key) => {
          if (!isSectionVisible(cv, key)) return null;
          const Heading = ({ children }: { children: string }) => (
            <h2
              className={`${fonts.heading} text-[12.5px] font-semibold text-slate-900 pb-1 mb-2.5 border-b border-slate-200`}
            >
              {children}
            </h2>
          );

          if (key === 'summary') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Summary</Heading>
                <p className={`${sp.bodyText} text-slate-700`}>{p.summary}</p>
              </section>
            );
          }
          if (key === 'experience') {
            return (
              <section key={key}>
                <Heading>Experience</Heading>
                <div className={sp.itemGap}>
                  {cv.experience.filter((e) => e.role || e.company).map((exp) => (
                    <div key={exp.id} className="cv-avoid-break">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-[11px] font-semibold text-slate-900">{exp.role}</h3>
                        <span className="text-[9px] text-slate-500 tabular-nums shrink-0">
                          {formatDateRange(exp.startDate, exp.endDate, exp.current)}
                        </span>
                      </div>
                      <p className="text-[9.5px] font-medium" style={{ color: accentColor }}>
                        {[exp.company, exp.location].filter(Boolean).join(' · ')}
                      </p>
                      {exp.bullets.some((b) => b.trim()) && (
                        <ul className={`mt-1 space-y-0.5 list-disc pl-4 ${sp.bodyText} text-slate-700`}>
                          {exp.bullets.filter((b) => b.trim()).map((b, i) => (
                            <li key={i}>{b}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          if (key === 'education') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Education</Heading>
                <div className={sp.itemGap}>
                  {cv.education.filter((e) => e.degree || e.school).map((edu) => (
                    <div key={edu.id}>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-[10.5px] font-semibold text-slate-900">{edu.degree}</h3>
                        <span className="text-[9px] text-slate-500 tabular-nums shrink-0">
                          {formatDateRange(edu.startDate, edu.endDate)}
                        </span>
                      </div>
                      <p className="text-[9.5px] text-slate-600">{edu.school}</p>
                      {formatEducationMeta(edu) && <p className={`mt-0.5 ${sp.bodyText} text-slate-600`}>{formatEducationMeta(edu)}</p>}
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          if (key === 'projects') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Projects</Heading>
                <div className={sp.itemGap}>
                  {cv.projects.filter((pr) => pr.name).map((pr) => (
                    <div key={pr.id}>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-[10.5px] font-semibold text-slate-900">
                          {pr.name}
                          {pr.role && <span className="font-normal text-slate-600"> · {pr.role}</span>}
                        </h3>
                        {pr.year && <span className="text-[9px] text-slate-500 tabular-nums">{pr.year}</span>}
                      </div>
                      {pr.description && <p className={`mt-0.5 ${sp.bodyText} text-slate-700`}>{pr.description}</p>}
                      {pr.link && <p className="text-[9px] text-slate-500">{pr.link}</p>}
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          return null;
        })}
      </main>
    </div>
  );
}

// ---------- TEMPLATE 3: EDITORIAL CLASSIC ----------
function ClassicTemplate({ cv }: { cv: CVDocument }) {
  const { accentColor, spacing, sectionOrder } = cv.design;
  const sp = getSpacingTokens(spacing);
  const p = cv.personal;

  return (
    <div className={`cv-paper ${sp.pad} font-cv-classic text-slate-900`}>
      <header className="text-center pb-4 mb-5 border-b border-slate-900">
        <h1 className="font-cv-serif text-[29px] font-semibold tracking-tight text-slate-900">
          {p.fullName || 'Your Name'}
        </h1>
        {p.headline && <p className="mt-1 text-[11.5px] text-slate-600 italic">{p.headline}</p>}
        <div className="mt-2 flex justify-center">
          <ContactRow cv={cv} colorClass="text-slate-600" />
        </div>
      </header>

      <div className={sp.sectionGap}>
        {sectionOrder.map((key) => {
          if (!isSectionVisible(cv, key)) return null;
          const Heading = ({ children }: { children: string }) => (
            <h2
              className="font-cv-serif text-[12px] font-semibold tracking-wide text-center pb-1 mb-2.5 border-b border-slate-300"
              style={{ color: accentColor }}
            >
              {children}
            </h2>
          );

          if (key === 'summary') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Professional Summary</Heading>
                <p className={`${sp.bodyText} text-slate-700 text-center max-w-[92%] mx-auto`}>{p.summary}</p>
              </section>
            );
          }
          if (key === 'experience') {
            return (
              <section key={key}>
                <Heading>Professional Experience</Heading>
                <div className={sp.itemGap}>
                  {cv.experience.filter((e) => e.role || e.company).map((exp) => (
                    <div key={exp.id} className="cv-avoid-break">
                      <div className="flex items-baseline justify-between gap-4">
                        <h3 className="text-[11px] font-bold text-slate-900">{exp.company || exp.role}</h3>
                        <span className="text-[9.5px] text-slate-600 tabular-nums">{exp.location}</span>
                      </div>
                      <div className="flex items-baseline justify-between gap-4 italic text-[10px] text-slate-700">
                        <span>{exp.role}</span>
                        <span className="tabular-nums">{formatDateRange(exp.startDate, exp.endDate, exp.current)}</span>
                      </div>
                      {exp.bullets.some((b) => b.trim()) && (
                        <ul className={`mt-1 space-y-0.5 list-disc pl-5 ${sp.bodyText} text-slate-800`}>
                          {exp.bullets.filter((b) => b.trim()).map((b, i) => (
                            <li key={i}>{b}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          if (key === 'education') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Education</Heading>
                <div className={sp.itemGap}>
                  {cv.education.filter((e) => e.degree || e.school).map((edu) => (
                    <div key={edu.id} className="flex items-baseline justify-between gap-4">
                      <div>
                        <h3 className="text-[10.5px] font-bold text-slate-900">{edu.school}</h3>
                        <p className="text-[10px] italic text-slate-700">{edu.degree}</p>
                        {formatEducationMeta(edu) && <p className="text-[9.5px] text-slate-600">{formatEducationMeta(edu)}</p>}
                      </div>
                      <span className="text-[9.5px] text-slate-600 tabular-nums shrink-0">
                        {formatDateRange(edu.startDate, edu.endDate)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          if (key === 'projects') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Projects &amp; Publications</Heading>
                <div className={sp.itemGap}>
                  {cv.projects.filter((pr) => pr.name).map((pr) => (
                    <div key={pr.id}>
                      <div className="flex items-baseline justify-between">
                        <span className="text-[10.5px] font-bold text-slate-900">
                          {pr.name}
                          {pr.role ? ` — ${pr.role}` : ''}
                        </span>
                        {pr.year && <span className="text-[9.5px] text-slate-600 tabular-nums">{pr.year}</span>}
                      </div>
                      {pr.description && <p className={`${sp.bodyText} text-slate-700`}>{pr.description}</p>}
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          if (key === 'skills') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Core Competencies</Heading>
                <p className={`${sp.bodyText} text-center text-slate-800`}>{cv.skills.filter(Boolean).join(' · ')}</p>
              </section>
            );
          }
          if (key === 'certifications') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Certifications</Heading>
                <div className="space-y-1 text-center text-[10px] text-slate-800">
                  {cv.certifications.filter((c) => c.name).map((c) => (
                    <div key={c.id}>
                      <span className="font-semibold">{c.name}</span>
                      {[c.issuer, c.year].filter(Boolean).length > 0 && (
                        <span className="text-slate-600"> — {[c.issuer, c.year].filter(Boolean).join(', ')}</span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          if (key === 'languages') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Languages</Heading>
                <p className={`${sp.bodyText} text-center text-slate-800`}>
                  {cv.languages.filter((l) => l.name).map((l) => `${l.name}${l.level ? ` (${l.level})` : ''}`).join(' · ')}
                </p>
              </section>
            );
          }
          return null;
        })}
      </div>
    </div>
  );
}

// ---------- TEMPLATE 4: MINIMALIST GRID ----------
function MinimalTemplate({ cv }: { cv: CVDocument }) {
  const { accentColor, fontStyle, spacing, sectionOrder } = cv.design;
  const fonts = getFontClasses(fontStyle);
  const sp = getSpacingTokens(spacing);
  const p = cv.personal;

  const sectionLabels: Record<SectionKey, string> = {
    summary: 'About',
    experience: 'Experience',
    education: 'Education',
    projects: 'Projects',
    skills: 'Skills',
    certifications: 'Credentials',
    languages: 'Languages',
  };

  return (
    <div className={`cv-paper ${sp.pad} ${fonts.body} text-slate-900`}>
      <header className="grid grid-cols-[120px_1fr] gap-6 pb-5 mb-6 border-b border-slate-200 items-end">
        <div className="space-y-2.5">
          {p.showPhoto && (
            <ProfileAvatar
              src={p.photoUrl}
              name={p.fullName}
              sizeClass="w-16 h-16 text-lg"
              roundedClass={getPhotoRoundedClass(cv.design.photoShape, 'rounded-lg')}
              accentColor={accentColor}
            />
          )}
          <div className="text-[9.5px] text-slate-500 space-y-0.5">
            {p.location && <div>{p.location}</div>}
            {p.phone && <div className="tabular-nums">{p.phone}</div>}
          </div>
        </div>
        <div>
          <h1 className={`${fonts.heading} text-[27px] font-semibold tracking-tight leading-none text-slate-900`}>
            {p.fullName || 'Your Name'}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px]">
            {p.headline && <span className="font-medium" style={{ color: accentColor }}>{p.headline}</span>}
            {p.email && <span className="text-slate-500">{p.email}</span>}
            {p.website && <span className="text-slate-500">{p.website}</span>}
          </div>
        </div>
      </header>

      <div className={sp.sectionGap}>
        {sectionOrder.map((key) => {
          if (!isSectionVisible(cv, key)) return null;
          return (
            <section
              key={key}
              className="grid grid-cols-[120px_1fr] gap-6 pt-1 cv-avoid-break"
            >
              <h2 className="text-[9.5px] font-semibold text-slate-400 tracking-wider uppercase pt-0.5">
                {sectionLabels[key]}
              </h2>
              <div>
                {key === 'summary' && <p className={`${sp.bodyText} text-slate-700`}>{p.summary}</p>}
                {key === 'experience' && (
                  <div className={sp.itemGap}>
                    {cv.experience.filter((e) => e.role || e.company).map((exp) => (
                      <div key={exp.id}>
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-[11px] font-semibold text-slate-900">
                            {exp.role}
                            {exp.company && <span className="font-normal text-slate-500">, {exp.company}</span>}
                          </h3>
                          <span className="text-[9px] font-mono text-slate-400 tabular-nums shrink-0">
                            {formatDateRange(exp.startDate, exp.endDate, exp.current)}
                          </span>
                        </div>
                        {exp.bullets.some((b) => b.trim()) && (
                          <ul className={`mt-1 space-y-0.5 list-disc pl-4 ${sp.bodyText} text-slate-700`}>
                            {exp.bullets.filter((b) => b.trim()).map((b, i) => (
                              <li key={i}>{b}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {key === 'education' && (
                  <div className={sp.itemGap}>
                    {cv.education.filter((e) => e.degree || e.school).map((edu) => (
                      <div key={edu.id}>
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-[10.5px] font-semibold text-slate-900">{edu.degree}</h3>
                          <span className="text-[9px] font-mono text-slate-400 tabular-nums shrink-0">
                            {formatDateRange(edu.startDate, edu.endDate)}
                          </span>
                        </div>
                        <p className="text-[9.5px] text-slate-600">{edu.school}</p>
                        {formatEducationMeta(edu) && <p className={`mt-0.5 ${sp.bodyText} text-slate-600`}>{formatEducationMeta(edu)}</p>}
                      </div>
                    ))}
                  </div>
                )}
                {key === 'projects' && (
                  <div className={sp.itemGap}>
                    {cv.projects.filter((pr) => pr.name).map((pr) => (
                      <div key={pr.id}>
                        <div className="flex items-baseline justify-between">
                          <h3 className="text-[10.5px] font-semibold text-slate-900">{pr.name}</h3>
                          {pr.year && <span className="text-[9px] font-mono text-slate-400 tabular-nums">{pr.year}</span>}
                        </div>
                        {pr.description && <p className={`mt-0.5 ${sp.bodyText} text-slate-700`}>{pr.description}</p>}
                      </div>
                    ))}
                  </div>
                )}
                {key === 'skills' && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-800">
                    {cv.skills.filter(Boolean).map((s, i) => (
                      <span key={`${s}-${i}`}>{s}</span>
                    ))}
                  </div>
                )}
                {key === 'certifications' && (
                  <div className="space-y-1 text-[10px]">
                    {cv.certifications.filter((c) => c.name).map((c) => (
                      <div key={c.id} className="flex justify-between gap-4">
                        <span className="font-medium text-slate-900">
                          {c.name}
                          {c.issuer && <span className="font-normal text-slate-500"> · {c.issuer}</span>}
                        </span>
                        {c.year && <span className="font-mono text-[9px] text-slate-400 tabular-nums">{c.year}</span>}
                      </div>
                    ))}
                  </div>
                )}
                {key === 'languages' && (
                  <div className="flex flex-wrap gap-x-5 text-[10px] text-slate-700">
                    {cv.languages.filter((l) => l.name).map((l) => (
                      <span key={l.id}>
                        <strong className="font-medium text-slate-900">{l.name}</strong> {l.level && `— ${l.level}`}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

// ---------- TEMPLATE 5: BOLD HORIZON ----------
function HorizonTemplate({ cv }: { cv: CVDocument }) {
  const { accentColor, fontStyle, spacing } = cv.design;
  const fonts = getFontClasses(fontStyle);
  const sp = getSpacingTokens(spacing);
  const p = cv.personal;

  return (
    <div className={`cv-paper ${fonts.body} text-slate-900`}>
      <header
        className="px-[15mm] py-[11mm] text-white flex items-center justify-between gap-6"
        style={{ backgroundColor: accentColor }}
      >
        <div>
          <h1 className={`${fonts.heading} text-[28px] font-semibold tracking-tight leading-tight`}>
            {p.fullName || 'Your Name'}
          </h1>
          {p.headline && <p className="mt-1 text-[12px] text-white/90">{p.headline}</p>}
          <div className="mt-3">
            <ContactRow cv={cv} colorClass="text-white/85" />
          </div>
        </div>
        {p.showPhoto && (
          <ProfileAvatar
            src={p.photoUrl}
            name={p.fullName}
            sizeClass="w-18 h-18 text-xl"
            roundedClass={getPhotoRoundedClass(cv.design.photoShape, 'rounded-lg')}
            accentColor={accentColor}
            darkBg
          />
        )}
      </header>

      <div className={`px-[15mm] py-[10mm] ${sp.sectionGap}`}>
        {isSectionVisible(cv, 'summary') && (
          <section className="cv-avoid-break pb-4 border-b border-slate-200">
            <h2 className={`${fonts.heading} text-[12px] font-semibold mb-1.5`} style={{ color: accentColor }}>
              Overview
            </h2>
            <p className={`${sp.bodyText} text-slate-700`}>{p.summary}</p>
          </section>
        )}

        <div className="grid grid-cols-[1.55fr_1fr] gap-8">
          <div className={sp.sectionGap}>
            {isSectionVisible(cv, 'experience') && (
              <section>
                <h2 className={`${fonts.heading} text-[12px] font-semibold pb-1 mb-2.5 border-b border-slate-200`} style={{ color: accentColor }}>
                  Experience
                </h2>
                <div className={sp.itemGap}>
                  {cv.experience.filter((e) => e.role || e.company).map((exp) => (
                    <div key={exp.id} className="cv-avoid-break">
                      <h3 className="text-[11px] font-semibold text-slate-900">{exp.role}</h3>
                      <p className="text-[9.5px] text-slate-500 tabular-nums">
                        {[exp.company, formatDateRange(exp.startDate, exp.endDate, exp.current)].filter(Boolean).join(' · ')}
                      </p>
                      {exp.bullets.some((b) => b.trim()) && (
                        <ul className={`mt-1 space-y-0.5 list-disc pl-4 ${sp.bodyText} text-slate-700`}>
                          {exp.bullets.filter((b) => b.trim()).map((b, i) => (
                            <li key={i}>{b}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {isSectionVisible(cv, 'projects') && (
              <section className="cv-avoid-break">
                <h2 className={`${fonts.heading} text-[12px] font-semibold pb-1 mb-2.5 border-b border-slate-200`} style={{ color: accentColor }}>
                  Key Projects
                </h2>
                <div className={sp.itemGap}>
                  {cv.projects.filter((pr) => pr.name).map((pr) => (
                    <div key={pr.id}>
                      <h3 className="text-[10.5px] font-semibold text-slate-900">
                        {pr.name}
                        {pr.year && <span className="font-normal text-slate-500 tabular-nums"> · {pr.year}</span>}
                      </h3>
                      {pr.description && <p className={`mt-0.5 ${sp.bodyText} text-slate-700`}>{pr.description}</p>}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          <div className={sp.sectionGap}>
            {isSectionVisible(cv, 'education') && (
              <section className="cv-avoid-break">
                <h2 className={`${fonts.heading} text-[12px] font-semibold pb-1 mb-2.5 border-b border-slate-200`} style={{ color: accentColor }}>
                  Education
                </h2>
                <div className={sp.itemGap}>
                  {cv.education.filter((e) => e.degree || e.school).map((edu) => (
                    <div key={edu.id}>
                      <h3 className="text-[10.5px] font-semibold text-slate-900">{edu.degree}</h3>
                      <p className="text-[9.5px] text-slate-600">{edu.school}</p>
                      {formatEducationMeta(edu) && <p className="text-[9px] text-slate-600 mt-0.5">{formatEducationMeta(edu)}</p>}
                      <p className="text-[9px] text-slate-500 tabular-nums">{formatDateRange(edu.startDate, edu.endDate)}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {isSectionVisible(cv, 'skills') && (
              <section className="cv-avoid-break">
                <h2 className={`${fonts.heading} text-[12px] font-semibold pb-1 mb-2.5 border-b border-slate-200`} style={{ color: accentColor }}>
                  Skills
                </h2>
                <ul className="space-y-1 text-[10px] text-slate-700">
                  {cv.skills.filter(Boolean).map((s, i) => (
                    <li key={`${s}-${i}`}>{s}</li>
                  ))}
                </ul>
              </section>
            )}

            {isSectionVisible(cv, 'certifications') && (
              <section className="cv-avoid-break">
                <h2 className={`${fonts.heading} text-[12px] font-semibold pb-1 mb-2.5 border-b border-slate-200`} style={{ color: accentColor }}>
                  Certifications
                </h2>
                <div className="space-y-1.5 text-[9.5px]">
                  {cv.certifications.filter((c) => c.name).map((c) => (
                    <div key={c.id}>
                      <div className="font-medium text-slate-900">{c.name}</div>
                      <div className="text-slate-500 tabular-nums">{[c.issuer, c.year].filter(Boolean).join(' · ')}</div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {isSectionVisible(cv, 'languages') && (
              <section className="cv-avoid-break">
                <h2 className={`${fonts.heading} text-[12px] font-semibold pb-1 mb-2.5 border-b border-slate-200`} style={{ color: accentColor }}>
                  Languages
                </h2>
                <div className="space-y-1 text-[10px] text-slate-700">
                  {cv.languages.filter((l) => l.name).map((l) => (
                    <div key={l.id} className="flex justify-between">
                      <span className="font-medium text-slate-900">{l.name}</span>
                      <span className="text-slate-500">{l.level}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- TEMPLATE 6: COMPACT TECHNICAL ----------
function TechnicalTemplate({ cv }: { cv: CVDocument }) {
  const { accentColor, sectionOrder } = cv.design;
  const p = cv.personal;

  return (
    <div className="cv-paper p-[12mm] font-cv-sans text-slate-900">
      <header className="pb-3 mb-4 border-b-2" style={{ borderColor: accentColor }}>
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="text-[24px] font-bold tracking-tight text-slate-900">
            {p.fullName || 'Your Name'}
          </h1>
          {p.headline && (
            <span className="text-[11px] font-mono font-medium" style={{ color: accentColor }}>
              {p.headline}
            </span>
          )}
        </div>
        <div className="mt-1.5 font-mono text-[9px] text-slate-600 flex flex-wrap gap-x-3 gap-y-0.5">
          {[p.email, p.phone, p.location, p.website, p.linkedin].filter(Boolean).map((item, i) => (
            <span key={i}>{item}</span>
          ))}
        </div>
      </header>

      <div className="space-y-3.5">
        {sectionOrder.map((key) => {
          if (!isSectionVisible(cv, key)) return null;
          const Heading = ({ children }: { children: string }) => (
            <h2
              className="text-[10px] font-mono font-semibold uppercase tracking-wider mb-1.5 pb-0.5 border-b border-slate-200"
              style={{ color: accentColor }}
            >
              {children}
            </h2>
          );

          if (key === 'summary') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Summary</Heading>
                <p className="text-[10px] leading-[1.45] text-slate-700">{p.summary}</p>
              </section>
            );
          }
          if (key === 'skills') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Technical Stack &amp; Skills</Heading>
                <p className="font-mono text-[9.5px] leading-[1.6] text-slate-800">
                  {cv.skills.filter(Boolean).join('  /  ')}
                </p>
              </section>
            );
          }
          if (key === 'experience') {
            return (
              <section key={key}>
                <Heading>Experience</Heading>
                <div className="space-y-2.5">
                  {cv.experience.filter((e) => e.role || e.company).map((exp) => (
                    <div key={exp.id} className="cv-avoid-break">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-[10.5px] font-semibold text-slate-900">
                          {exp.role}
                          {exp.company && <span className="font-normal text-slate-600"> — {exp.company}</span>}
                        </h3>
                        <span className="font-mono text-[8.8px] text-slate-500 tabular-nums shrink-0">
                          {formatDateRange(exp.startDate, exp.endDate, exp.current)}
                        </span>
                      </div>
                      {exp.bullets.some((b) => b.trim()) && (
                        <ul className="mt-0.5 space-y-0.5 list-disc pl-4 text-[9.8px] leading-[1.42] text-slate-700">
                          {exp.bullets.filter((b) => b.trim()).map((b, i) => (
                            <li key={i}>{b}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          if (key === 'projects') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Projects</Heading>
                <div className="space-y-1.5">
                  {cv.projects.filter((pr) => pr.name).map((pr) => (
                    <div key={pr.id} className="text-[9.8px] leading-[1.42]">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {pr.name}
                          {pr.link && <span className="font-mono font-normal text-[8.8px] text-slate-500"> · {pr.link}</span>}
                        </span>
                        {pr.year && <span className="font-mono text-[8.8px] text-slate-500 tabular-nums">{pr.year}</span>}
                      </div>
                      {pr.description && <p className="text-slate-700">{pr.description}</p>}
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          if (key === 'education') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Education</Heading>
                <div className="space-y-1">
                  {cv.education.filter((e) => e.degree || e.school).map((edu) => (
                    <div key={edu.id} className="text-[9.8px]">
                      <div className="flex items-baseline justify-between gap-4">
                        <span>
                          <strong className="font-semibold text-slate-900">{edu.degree}</strong>
                          {edu.school && <span className="text-slate-600"> — {edu.school}</span>}
                        </span>
                        <span className="font-mono text-[8.8px] text-slate-500 tabular-nums shrink-0">
                          {formatDateRange(edu.startDate, edu.endDate)}
                        </span>
                      </div>
                      {formatEducationMeta(edu) && (
                        <p className="text-[9px] text-slate-600">{formatEducationMeta(edu)}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          if (key === 'certifications') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Certifications</Heading>
                <div className="flex flex-wrap gap-x-5 gap-y-0.5 text-[9.5px] text-slate-700">
                  {cv.certifications.filter((c) => c.name).map((c) => (
                    <span key={c.id}>
                      <strong className="font-medium text-slate-900">{c.name}</strong>
                      {c.year && ` (${c.year})`}
                    </span>
                  ))}
                </div>
              </section>
            );
          }
          if (key === 'languages') {
            return (
              <section key={key} className="cv-avoid-break">
                <Heading>Languages</Heading>
                <p className="font-mono text-[9.5px] text-slate-700">
                  {cv.languages.filter((l) => l.name).map((l) => `${l.name}: ${l.level}`).join('  ·  ')}
                </p>
              </section>
            );
          }
          return null;
        })}
      </div>
    </div>
  );
}

// ---------- TEMPLATE 7: CRISP TWO-COLUMN ----------
function CrispTemplate({ cv }: { cv: CVDocument }) {
  const { accentColor, fontStyle, spacing } = cv.design;
  const fonts = getFontClasses(fontStyle);
  const sp = getSpacingTokens(spacing);
  const p = cv.personal;

  const SectionTitle = ({ children }: { children: string }) => (
    <h2
      className={`${fonts.heading} text-[11.5px] font-semibold uppercase tracking-wide pb-1 mb-2 border-b-2`}
      style={{ color: accentColor, borderColor: accentColor }}
    >
      {children}
    </h2>
  );

  return (
    <div className={`cv-paper ${sp.pad} ${fonts.body} text-slate-900`}>
      <header className="flex items-center justify-between gap-6 pb-4 mb-5 border-b border-slate-200">
        <div className="min-w-0">
          <h1
            className={`${fonts.heading} text-[28px] font-semibold tracking-tight leading-tight`}
            style={{ color: accentColor }}
          >
            {p.fullName || 'Your Name'}
          </h1>
          {p.headline && <p className="mt-1 text-[12px] font-medium text-slate-700">{p.headline}</p>}
          {p.summary && (
            <p className={`mt-2 ${sp.bodyText} text-slate-600 max-w-[96%]`}>{p.summary}</p>
          )}
        </div>
        {p.showPhoto && (
          <ProfileAvatar
            src={p.photoUrl}
            name={p.fullName}
            sizeClass="w-20 h-20 text-xl"
            roundedClass={getPhotoRoundedClass(cv.design.photoShape, 'rounded-full')}
            accentColor={accentColor}
          />
        )}
      </header>

      <div className="grid grid-cols-[1.65fr_1fr] gap-7">
        <div className={sp.sectionGap}>
          {isSectionVisible(cv, 'experience') && (
            <section>
              <SectionTitle>Experience</SectionTitle>
              <div className={sp.itemGap}>
                {cv.experience.filter((e) => e.role || e.company).map((exp) => (
                  <div key={exp.id} className="cv-avoid-break">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="text-[11px] font-semibold text-slate-900">{exp.role}</h3>
                      <span className="text-[9px] text-slate-500 tabular-nums shrink-0">
                        {formatDateRange(exp.startDate, exp.endDate, exp.current)}
                      </span>
                    </div>
                    <p className="text-[9.5px] text-slate-600">
                      {[exp.company, exp.location].filter(Boolean).join(' · ')}
                    </p>
                    {exp.bullets.some((b) => b.trim()) && (
                      <ul className={`mt-1 space-y-0.5 list-disc pl-4 ${sp.bodyText} text-slate-700`}>
                        {exp.bullets.filter((b) => b.trim()).map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {isSectionVisible(cv, 'projects') && (
            <section className="cv-avoid-break">
              <SectionTitle>Projects</SectionTitle>
              <div className={sp.itemGap}>
                {cv.projects.filter((pr) => pr.name).map((pr) => (
                  <div key={pr.id}>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-[10.5px] font-semibold text-slate-900">{pr.name}</h3>
                      {pr.year && <span className="text-[9px] text-slate-500 tabular-nums">{pr.year}</span>}
                    </div>
                    {pr.role && <p className="text-[9px] text-slate-500">{pr.role}</p>}
                    {pr.description && <p className={`mt-0.5 ${sp.bodyText} text-slate-700`}>{pr.description}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}

          {isSectionVisible(cv, 'education') && (
            <section className="cv-avoid-break">
              <SectionTitle>Education</SectionTitle>
              <div className={sp.itemGap}>
                {cv.education.filter((e) => e.degree || e.school).map((edu) => (
                  <div key={edu.id}>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-[10.5px] font-semibold text-slate-900">{edu.degree}</h3>
                      <span className="text-[9px] text-slate-500 tabular-nums shrink-0">
                        {formatDateRange(edu.startDate, edu.endDate)}
                      </span>
                    </div>
                    <p className="text-[9.5px] text-slate-600">{edu.school}</p>
                    {formatEducationMeta(edu) && <p className={`mt-0.5 ${sp.bodyText} text-slate-600`}>{formatEducationMeta(edu)}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className={`pl-6 border-l border-slate-200 ${sp.sectionGap}`}>
          <section>
            <SectionTitle>Contact</SectionTitle>
            <div className="space-y-1.5 text-[9.5px] text-slate-700">
              {p.email && <div className="break-all">{p.email}</div>}
              {p.phone && <div className="tabular-nums">{p.phone}</div>}
              {p.location && <div>{p.location}</div>}
              {p.website && <div className="break-all">{p.website}</div>}
              {p.linkedin && <div className="break-all">{p.linkedin}</div>}
            </div>
          </section>

          {isSectionVisible(cv, 'skills') && (
            <section className="cv-avoid-break">
              <SectionTitle>Skills</SectionTitle>
              <ul className="space-y-1 text-[9.5px] text-slate-800">
                {cv.skills.filter(Boolean).map((s, i) => (
                  <li key={`${s}-${i}`}>{s}</li>
                ))}
              </ul>
            </section>
          )}

          {isSectionVisible(cv, 'certifications') && (
            <section className="cv-avoid-break">
              <SectionTitle>Certifications</SectionTitle>
              <div className="space-y-2 text-[9.5px]">
                {cv.certifications.filter((c) => c.name).map((c) => (
                  <div key={c.id}>
                    <div className="font-medium text-slate-900">{c.name}</div>
                    <div className="text-slate-500 tabular-nums">
                      {[c.issuer, c.year].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {isSectionVisible(cv, 'languages') && (
            <section className="cv-avoid-break">
              <SectionTitle>Languages</SectionTitle>
              <div className="space-y-1 text-[9.5px]">
                {cv.languages.filter((l) => l.name).map((l) => (
                  <div key={l.id} className="flex justify-between gap-2">
                    <span className="font-medium text-slate-900">{l.name}</span>
                    <span className="text-slate-500">{l.level}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

// ---------- TEMPLATE 8: SLATE CASCADE ----------
function CascadeTemplate({ cv }: { cv: CVDocument }) {
  const { accentColor, fontStyle, spacing } = cv.design;
  const fonts = getFontClasses(fontStyle);
  const sp = getSpacingTokens(spacing);
  const p = cv.personal;

  const SideHeading = ({ children }: { children: string }) => (
    <h2 className="text-[9.5px] font-semibold uppercase tracking-wider text-white/95 pb-1 mb-2 border-b border-white/20">
      {children}
    </h2>
  );

  const MainHeading = ({ children }: { children: string }) => (
    <h2
      className={`${fonts.heading} text-[12px] font-semibold uppercase tracking-wide pb-1 mb-2.5 border-b border-slate-200`}
      style={{ color: accentColor }}
    >
      {children}
    </h2>
  );

  return (
    <div className={`cv-paper ${fonts.body} text-slate-900 flex`}>
      <aside className="w-[66mm] shrink-0 bg-[#0F172A] text-white p-[10mm] flex flex-col gap-5">
        <div className="space-y-3">
          {p.showPhoto && (
            <ProfileAvatar
              src={p.photoUrl}
              name={p.fullName}
              sizeClass="w-20 h-20 text-xl"
              roundedClass={getPhotoRoundedClass(cv.design.photoShape, 'rounded-xl')}
              accentColor={accentColor}
              darkBg
            />
          )}
          <div>
            <h1 className={`${fonts.heading} text-[21px] font-semibold leading-tight`}>
              {p.fullName || 'Your Name'}
            </h1>
            {p.headline && (
              <p className="mt-1 text-[10.5px] font-medium" style={{ color: '#93C5FD' }}>
                {p.headline}
              </p>
            )}
          </div>
        </div>

        <section>
          <SideHeading>Contact</SideHeading>
          <div className="space-y-1.5 text-[9.5px] text-slate-200">
            {p.email && <div className="break-all">{p.email}</div>}
            {p.phone && <div className="tabular-nums">{p.phone}</div>}
            {p.location && <div>{p.location}</div>}
            {p.website && <div className="break-all">{p.website}</div>}
            {p.linkedin && <div className="break-all">{p.linkedin}</div>}
          </div>
        </section>

        {isSectionVisible(cv, 'skills') && (
          <section>
            <SideHeading>Skills</SideHeading>
            <ul className="space-y-1.5 text-[9.5px] text-slate-200">
              {cv.skills.filter(Boolean).map((s, i) => (
                <li key={`${s}-${i}`} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: accentColor }}
                  />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {isSectionVisible(cv, 'languages') && (
          <section>
            <SideHeading>Languages</SideHeading>
            <div className="space-y-1 text-[9.5px]">
              {cv.languages.filter((l) => l.name).map((l) => (
                <div key={l.id} className="flex justify-between gap-2 text-slate-200">
                  <span className="font-medium text-white">{l.name}</span>
                  <span className="text-slate-400">{l.level}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {isSectionVisible(cv, 'certifications') && (
          <section>
            <SideHeading>Certifications</SideHeading>
            <div className="space-y-2 text-[9.5px] text-slate-200">
              {cv.certifications.filter((c) => c.name).map((c) => (
                <div key={c.id}>
                  <div className="font-medium text-white">{c.name}</div>
                  <div className="text-slate-400 tabular-nums">
                    {[c.issuer, c.year].filter(Boolean).join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </aside>

      <main className={`flex-1 p-[12mm] ${sp.sectionGap}`}>
        {isSectionVisible(cv, 'summary') && (
          <section className="cv-avoid-break">
            <MainHeading>Profile</MainHeading>
            <p className={`${sp.bodyText} text-slate-700`}>{p.summary}</p>
          </section>
        )}

        {isSectionVisible(cv, 'experience') && (
          <section>
            <MainHeading>Experience</MainHeading>
            <div className={sp.itemGap}>
              {cv.experience.filter((e) => e.role || e.company).map((exp) => (
                <div key={exp.id} className="grid grid-cols-[72px_1fr] gap-4 cv-avoid-break">
                  <div className="text-[8.8px] font-mono text-slate-500 tabular-nums pt-0.5 leading-snug">
                    <div>{exp.startDate}</div>
                    <div>{exp.current ? 'Present' : exp.endDate}</div>
                  </div>
                  <div>
                    <h3 className="text-[11px] font-semibold text-slate-900">{exp.role}</h3>
                    <p className="text-[9.5px] font-medium" style={{ color: accentColor }}>
                      {[exp.company, exp.location].filter(Boolean).join(' · ')}
                    </p>
                    {exp.bullets.some((b) => b.trim()) && (
                      <ul className={`mt-1 space-y-0.5 list-disc pl-4 ${sp.bodyText} text-slate-700`}>
                        {exp.bullets.filter((b) => b.trim()).map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {isSectionVisible(cv, 'education') && (
          <section className="cv-avoid-break">
            <MainHeading>Education</MainHeading>
            <div className={sp.itemGap}>
              {cv.education.filter((e) => e.degree || e.school).map((edu) => (
                <div key={edu.id} className="grid grid-cols-[72px_1fr] gap-4">
                  <div className="text-[8.8px] font-mono text-slate-500 tabular-nums pt-0.5">
                    {formatDateRange(edu.startDate, edu.endDate)}
                  </div>
                  <div>
                    <h3 className="text-[10.5px] font-semibold text-slate-900">{edu.degree}</h3>
                    <p className="text-[9.5px] text-slate-600">{edu.school}</p>
                    {formatEducationMeta(edu) && <p className={`mt-0.5 ${sp.bodyText} text-slate-600`}>{formatEducationMeta(edu)}</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {isSectionVisible(cv, 'projects') && (
          <section className="cv-avoid-break">
            <MainHeading>Projects</MainHeading>
            <div className={sp.itemGap}>
              {cv.projects.filter((pr) => pr.name).map((pr) => (
                <div key={pr.id} className="grid grid-cols-[72px_1fr] gap-4">
                  <div className="text-[8.8px] font-mono text-slate-500 tabular-nums pt-0.5">
                    {pr.year || 'Project'}
                  </div>
                  <div>
                    <h3 className="text-[10.5px] font-semibold text-slate-900">
                      {pr.name}
                      {pr.role && <span className="font-normal text-slate-600"> · {pr.role}</span>}
                    </h3>
                    {pr.description && <p className={`mt-0.5 ${sp.bodyText} text-slate-700`}>{pr.description}</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export function CVRenderer({ cv, className = '' }: CVRendererProps) {
  const wrap = (node: React.ReactNode) => <div className={className}>{node}</div>;
  switch (cv.design.templateId) {
    case 'sidebar':
      return wrap(<SidebarTemplate cv={cv} />);
    case 'classic':
      return wrap(<ClassicTemplate cv={cv} />);
    case 'minimal':
      return wrap(<MinimalTemplate cv={cv} />);
    case 'horizon':
      return wrap(<HorizonTemplate cv={cv} />);
    case 'technical':
      return wrap(<TechnicalTemplate cv={cv} />);
    case 'crisp':
      return wrap(<CrispTemplate cv={cv} />);
    case 'cascade':
      return wrap(<CascadeTemplate cv={cv} />);
    case 'swiss':
    default:
      return wrap(<SwissTemplate cv={cv} />);
  }
}
