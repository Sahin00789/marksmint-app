import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ChevronRight, Info, Mail, MessageCircle, ShieldCheck } from 'lucide-react';
import { LEGAL_PUBLIC_LINKS, SITE } from '../../../constants/site.js';
import type { InfoPageData, InfoSection } from '../data/info-pages.js';

const InfoSectionBlock: React.FC<{ section: InfoSection; index: number }> = ({
  section,
  index,
}) => (
  <section id={section.id} className="scroll-mt-28 border-b border-[#E2E8F0] px-5 py-6 last:border-b-0 sm:px-7 sm:py-7">
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[11px] font-bold text-[#0F766E]">
        {/^\d+\./.test(section.title) ? (
          <span className="h-1.5 w-1.5 rounded-full bg-[#0F766E]" />
        ) : (
          String(index + 1).padStart(2, '0')
        )}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-semibold tracking-tight text-[#0F172A]">{section.title}</h2>

        {section.paragraphs?.map((paragraph) => (
          <p key={paragraph} className="mt-3 text-sm leading-7 text-[#475569]">
            {paragraph}
          </p>
        ))}

        {section.bullets && (
          <ul className="mt-3 space-y-2">
            {section.bullets.map((bullet) => (
              <li key={bullet} className="flex gap-2.5 text-sm leading-6 text-[#475569]">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        )}

        {section.steps && (
          <ol className="mt-3 space-y-2.5">
            {section.steps.map((step, stepIndex) => (
              <li key={step} className="flex gap-3 text-sm leading-6 text-[#475569]">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0F766E] text-[10px] font-bold text-white">
                  {stepIndex + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}

        {section.note && (
          <div className="mt-4 flex gap-2.5 rounded-xl border border-teal-100 bg-teal-50/60 px-3.5 py-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
            <p className="text-xs leading-6 text-[#115E59]">{section.note}</p>
          </div>
        )}

        {section.links && section.links.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {section.links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F766E] transition-colors hover:border-[#99F6E4] hover:bg-teal-50"
              >
                {link.label}
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  </section>
);

/** Shared layout for all public information, help and legal pages. */
export const InfoPage: React.FC<{ page: InfoPageData }> = ({ page }) => {
  const Icon = page.icon;

  return (
    <div className="mx-auto w-full space-y-5">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#64748B]">
        <Link to="/publishedresults" className="transition-colors hover:text-[#0F766E]">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-[#CBD5E1]" />
        <span className="font-medium text-[#0F172A]">{page.title}</span>
      </nav>

      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B2E2A] via-[#0F5F58] to-[#0F766E] px-5 py-7 text-white shadow-sm sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-24 right-24 h-52 w-52 rounded-full bg-teal-300/10" />
        <div className="relative flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
            <Icon className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-teal-200">
              {page.eyebrow}
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-[28px]">
              {page.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-teal-50/90">
              {page.summary}
            </p>
            <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium text-teal-50">
              <ShieldCheck className="h-3.5 w-3.5" />
              Last updated {page.updated}
            </p>
          </div>
        </div>
      </section>

      <details className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 lg:hidden">
        <summary className="cursor-pointer text-xs font-semibold text-[#0F766E]">
          On this page
        </summary>
        <nav className="mt-2 flex flex-wrap gap-2 pb-1" aria-label="Page contents">
          {page.sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="rounded-lg bg-[#F1F5F9] px-2.5 py-1.5 text-[11px] font-medium text-[#475569]"
            >
              {section.title}
            </a>
          ))}
        </nav>
      </details>

      <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden space-y-4 lg:block">
          <nav
            aria-label="On this page"
            className="sticky top-24 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm"
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#94A3B8]">
              On this page
            </p>
            <div className="mt-3 space-y-0.5">
              {page.sections.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="block rounded-lg px-2.5 py-1.5 text-xs leading-5 text-[#64748B] transition-colors hover:bg-teal-50 hover:text-[#0F766E]"
                >
                  {section.title}
                </a>
              ))}
            </div>
            <div className="mt-4 border-t border-[#E2E8F0] pt-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#94A3B8]">
                Policies
              </p>
              <div className="mt-2 space-y-0.5">
                {LEGAL_PUBLIC_LINKS.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    className={({ isActive }) =>
                      `block rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                        isActive
                          ? 'bg-teal-50 font-semibold text-[#0F766E]'
                          : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F766E]'
                      }`
                    }
                  >
                    {link.label}
                  </NavLink>
                ))}
              </div>
            </div>
          </nav>
        </aside>

        <div className="min-w-0 space-y-5">
          <article className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
            {page.sections.map((section, index) => (
              <InfoSectionBlock key={section.id} section={section} index={index} />
            ))}
          </article>

          <section className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-5 py-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white">
                <Mail className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Still have a question?
                </h2>
                <p className="mt-0.5 max-w-lg text-xs leading-relaxed text-[#64748B]">
                  If this page did not answer it, tell us what you were trying to do. We can help
                  with account access, published results and privacy requests.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
              <a
                href={`mailto:${SITE.supportEmail}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#115E59]"
              >
                <Mail className="h-4 w-4" />
                {SITE.supportEmail}
              </a>
              <a
                href={SITE.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#99F6E4] bg-teal-50 px-4 py-2.5 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-teal-100"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
