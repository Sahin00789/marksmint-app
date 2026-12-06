import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  ChevronRight,
  FileCheck2,
  MapPin,
  Search,
} from 'lucide-react';
import { Spinner } from '../../../components/motion/Spinner.js';
import { SchoolBranchChip } from '../../../components/profile/SchoolBranchChip.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { PublishedGroupSection } from '../components/PublishedResultGroups.js';
import { usePublicDirectory } from '../hooks/usePublicResults.js';
import { groupPublishedEntries, type PublicSchool } from '../data/directory.js';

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
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
              Public results portal
            </p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Find your school and verify a published result with roll number and date of birth.
            </p>
          </div>
          <p className="text-[11px] font-medium text-[#64748B]">
            {filteredSchools.length} {filteredSchools.length === 1 ? 'school' : 'schools'} · {totalCards}{' '}
            {totalCards === 1 ? 'result' : 'results'}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 transition-colors focus-within:border-[#0F766E]/40 focus-within:ring-2 focus-within:ring-[#0F766E]/10">
          <Search className="h-4 w-4 shrink-0 text-[#94A3B8]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search school, city or examination..."
            aria-label="Search published results"
            className="min-w-0 flex-1 bg-transparent text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-[#0F766E] transition-colors hover:bg-[#F0FDFA]"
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
                  className="group flex w-full flex-col gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC]/60 px-4 py-3 transition-colors hover:bg-teal-50/70 sm:flex-row sm:items-center sm:gap-3 sm:px-5"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white">
                      <Building2 className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:flex-nowrap sm:gap-2">
                        <h2 className="min-w-0 truncate text-base font-semibold text-[#0F172A]">
                          {school.name}
                        </h2>
                        <SchoolBranchChip
                          branchName={school.info?.branchName}
                          truncate
                          className="max-w-[55%]"
                        />
                      </div>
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
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 self-start pl-[52px] text-xs font-semibold text-[#0F766E] sm:ml-auto sm:self-center sm:pl-0">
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
    </div>
  );
};
