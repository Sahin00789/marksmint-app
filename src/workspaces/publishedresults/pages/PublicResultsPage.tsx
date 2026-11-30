import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Building2,
  ChevronRight,
  FileCheck2,
  FileText,
  HelpCircle,
  MapPin,
  Search,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { HOMEPAGE_INFO_LINKS } from '../../../constants/site.js';
import { Spinner } from '../../../components/motion/Spinner.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { PublishedGroupSection } from '../components/PublishedResultGroups.js';
import { usePublicDirectory } from '../hooks/usePublicResults.js';
import { groupPublishedEntries, type PublicSchool } from '../data/directory.js';

const INFO_CARD_ICONS: Record<string, LucideIcon> = {
  '/about': Building2,
  '/faq': HelpCircle,
  '/privacy': ShieldCheck,
  '/terms': FileText,
};

export const PublicResultsPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const directory = usePublicDirectory(query.trim() || undefined);
  const schools = directory.data ?? [];

  const filteredSchools = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return schools;

    return schools
      .map((school) => {
        const schoolMatches =
          school.name.toLowerCase().includes(term) ||
          (school.city ?? '').toLowerCase().includes(term);

        if (schoolMatches) return school;

        const entries = school.entries.filter((entry) =>
          `${entry.title} ${entry.className} ${entry.academicYearName}`
            .toLowerCase()
            .includes(term),
        );

        return entries.length > 0 ? { ...school, entries } : null;
      })
      .filter((school): school is PublicSchool => school !== null);
  }, [query, schools]);

  const totalCards = filteredSchools.reduce((sum, school) => sum + school.entries.length, 0);

  return (
    <div className="space-y-4 sm:space-y-5">
      <section className="sticky top-[64px] z-30 rounded-xl border border-slate-800 bg-[#0F172A] px-3 py-2 shadow-lg shadow-slate-900/20 sm:top-[72px] sm:px-4 sm:py-3">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2.5">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F766E] text-white sm:h-9 sm:w-9">
              <Award className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-teal-300">
                Public results portal
              </p>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                  Published Results
                </h1>
                <p className="max-w-xl text-[10px] leading-snug text-slate-400 sm:text-[11px]">
                  Find your school, choose a published result, then verify it with your roll number and date of birth — no account needed.
                </p>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-[10px] font-medium text-slate-400 sm:gap-2.5 sm:pl-3 sm:text-[11px]">
            <span>
              {filteredSchools.length} {filteredSchools.length === 1 ? 'school' : 'schools'}
            </span>
            <span className="h-3 w-px bg-slate-700" />
            <span>
              {totalCards} {totalCards === 1 ? 'result' : 'results'}
            </span>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1 transition-colors focus-within:border-teal-500/60 focus-within:ring-2 focus-within:ring-teal-500/20 sm:mt-2.5 sm:py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search school, city or examination..."
            aria-label="Search published results"
            className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-teal-300 transition-colors hover:bg-teal-400/10 hover:text-teal-200"
            >
              Clear
            </button>
          )}
        </div>
      </section>

      {directory.isPending ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-12 text-sm text-[#64748B]">
          <Spinner />
          Loading published results…
        </div>
      ) : directory.isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/80 px-6 py-10 text-center">
          <h2 className="text-base font-semibold text-rose-800">
            Could not load published results
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-rose-700">
            {apiErrorMessage(directory.error, 'Please try again shortly.')}
          </p>
          <button
            type="button"
            onClick={() => void directory.refetch()}
            className="mt-4 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      ) : filteredSchools.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#64748B]">
            <Search className="h-5 w-5" />
          </span>
          <h2 className="mt-3 text-base font-semibold text-[#0F172A]">
            No published results found
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
            Try a different school name, city or examination. Only results a school has published
            appear here; schools without a release are still listed.
          </p>
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="mt-4 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#F0FDFA]"
            >
              Clear search
            </button>
          )}
        </div>
      ) : (
        <section
          aria-label="Published results by school"
          className="relative z-0 space-y-4 scroll-mt-[140px] pt-1"
        >
          {filteredSchools.map((school) => {
            const examGroups = groupPublishedEntries(
              school.entries.filter((entry) => entry.type === 'EXAM'),
            );
            const overallGroups = groupPublishedEntries(
              school.entries.filter((entry) => entry.type === 'OVERALL'),
            );

            return (
              <section
                key={school.id}
                className="scroll-mt-[140px] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm"
              >
                <Link
                  to={`/publishedresults/school/${school.slug}`}
                  aria-label={`View all published results for ${school.name}`}
                  className="group flex w-full flex-wrap items-center gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC]/60 px-4 py-3 transition-colors hover:bg-teal-50/70 sm:px-5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white">
                    <Building2 className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-base font-semibold text-[#0F172A]">
                      {school.name}
                    </h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#64748B]">
                      {school.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {school.city}
                        </span>
                      )}
                      <span>
                        {school.entries.length} published{' '}
                        {school.entries.length === 1 ? 'result' : 'results'}
                      </span>
                    </div>
                  </div>
                  <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0F766E]">
                    View school
                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>

                {school.entries.length === 0 ? (
                  <div className="flex items-center gap-2 px-4 py-4 sm:px-5">
                    <FileCheck2 className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                    <p className="text-sm text-[#64748B]">
                      No published results yet — check back after this school publishes a result.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 p-4 sm:p-5">
                    <PublishedGroupSection school={school} title="Examination results" groups={examGroups} />
                    <PublishedGroupSection school={school} title="Overall results" groups={overallGroups} />
                  </div>
                )}
              </section>
            );
          })}
        </section>
      )}

      <section className="relative overflow-hidden rounded-xl border border-[#16343B] bg-[#0B1F26] p-4 shadow-sm sm:p-5">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(ellipse at 8% 0%, rgba(20,184,166,0.16), transparent 55%), radial-gradient(ellipse at 95% 100%, rgba(13,148,136,0.13), transparent 50%)',
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#2DD4BF]/70 to-transparent"
        />

        <div className="relative flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between sm:gap-2">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-teal-300">
              About the platform
            </p>
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h2 className="text-base font-semibold tracking-tight text-white">
              Understand the record behind the result
              </h2>
              <p className="max-w-2xl text-[11px] leading-snug text-slate-400">
                See how marks are checked, frozen and released — and where to find help or the
                policies that govern your data.
              </p>
            </div>
          </div>
          <Link
            to="/academic-records-platform"
            className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-teal-300 hover:text-teal-200 hover:underline"
          >
            Explore the platform
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="relative mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {HOMEPAGE_INFO_LINKS.map((link) => {
            const Icon = INFO_CARD_ICONS[link.to] ?? FileText;
            return (
              <Link
                key={link.to}
                to={link.to}
                className="group rounded-lg border border-white/10 bg-white/[0.04] p-3 transition-all hover:-translate-y-0.5 hover:border-teal-300/30 hover:bg-teal-400/10 hover:shadow-md hover:shadow-teal-950/30"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-teal-400/15 text-teal-200 ring-1 ring-white/10">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <h3 className="mt-2 text-xs font-semibold text-white">{link.label}</h3>
                <p className="mt-0.5 text-[10px] leading-snug text-slate-400">{link.description}</p>
                <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-teal-300">
                  Read more
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
};
