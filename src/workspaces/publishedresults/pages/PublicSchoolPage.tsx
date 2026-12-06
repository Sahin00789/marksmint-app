import React, { useEffect, useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  FileCheck2,
  FileText,
  GraduationCap,
  Landmark,
  MapPin,
  type LucideIcon,
} from 'lucide-react';
import { Spinner } from '../../../components/motion/Spinner.js';
import { SchoolBranchChip } from '../../../components/profile/SchoolBranchChip.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { PublishedGroupSection } from '../components/PublishedResultGroups.js';
import {
  findSchoolBySlug,
  groupPublishedEntries,
  listPublishedAcademicYears,
} from '../data/directory.js';
import { usePublicDirectory } from '../hooks/usePublicResults.js';

function InfoRow({
  label,
  value,
  href,
  stack = false,
}: {
  label: string;
  value: string | null | undefined;
  href?: string;
  stack?: boolean;
}) {
  const missing = !value;
  const content = value || 'Not shared';

  if (stack) {
    return (
      <div>
        <p className="text-[11px] font-medium text-[#64748B]">{label}</p>
        <p className="mt-0.5 break-words text-xs font-semibold leading-snug text-[#0F172A]">
          {content}
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="shrink-0 text-[11px] font-medium text-[#64748B]">{label}</span>
      {href && !missing ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="min-w-0 truncate text-right text-xs font-semibold text-[#0F766E] hover:underline"
        >
          {content}
        </a>
      ) : (
        <span
          className={`min-w-0 truncate text-right text-xs font-semibold ${
            missing ? 'text-[#94A3B8]' : 'text-[#0F172A]'
          }`}
        >
          {content}
        </span>
      )}
    </div>
  );
}

function InfoGroup({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white/80 p-2.5 shadow-[0_8px_20px_-18px_rgba(15,23,42,0.5)] sm:p-3">
      <div className="mb-2 flex items-center gap-1.5 border-b border-[#F1F5F9] pb-1.5 sm:mb-2.5 sm:pb-2">
        <Icon className="h-3.5 w-3.5 text-[#0F766E]" />
        <h2 className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#0F766E]">
          {title}
        </h2>
      </div>
      <div className="space-y-1.5 sm:space-y-2">{children}</div>
    </div>
  );
}

function CountChip({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[10px] font-semibold text-[#475569] sm:gap-1.5 sm:px-2.5 sm:text-[11px]">
      <Icon className="h-3 w-3 text-[#0F766E] sm:h-3.5 sm:w-3.5" />
      <span className="text-[#0F172A]">{value}</span>
      {label}
    </span>
  );
}

export const PublicSchoolPage: React.FC = () => {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const directory = usePublicDirectory();
  const school = findSchoolBySlug(directory.data ?? [], schoolSlug);

  const academicYears = useMemo(
    () => (school ? listPublishedAcademicYears(school) : []),
    [school],
  );
  const requestedYearId = searchParams.get('year');
  // Default to the school's ACTIVE year, falling back to a published year if
  // the active one has no results yet.
  const defaultYear = academicYears.find((year) => year.isActive) ?? academicYears[0];
  const selectedYear =
    academicYears.find((year) => year.id === requestedYearId) ?? defaultYear;

  // Keep the year filter in the URL so a filtered view can be shared/bookmarked.
  useEffect(() => {
    if (!school || !selectedYear || searchParams.get('year') === selectedYear.id) return;
    const next = new URLSearchParams(searchParams);
    next.set('year', selectedYear.id);
    setSearchParams(next, { replace: true });
  }, [school, selectedYear, searchParams, setSearchParams]);

  if (directory.isPending) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-6 py-12 text-sm text-[#64748B]">
        <Spinner />
        Loading school results…
      </div>
    );
  }

  if (directory.isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/80 px-6 py-10 text-center">
        <h1 className="text-base font-semibold text-rose-800">Could not load school results</h1>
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
    );
  }

  if (!school) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 text-[#64748B]">
          <Building2 className="h-6 w-6" />
        </span>
        <h1 className="mt-3 text-lg font-bold text-[#0F172A]">School not found</h1>
        <p className="mt-1 text-xs text-[#64748B]">
          This school is not registered in the published results directory.
        </p>
        <Link
          to="/publishedresults"
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Browse published results
        </Link>
      </div>
    );
  }

  const info = school.info;
  const scopedEntries = school.entries.filter((entry) => entry.academicYearId === selectedYear?.id);
  const examGroups = groupPublishedEntries(
    scopedEntries.filter((entry) => entry.type === 'EXAM'),
  );
  const overallGroups = groupPublishedEntries(
    scopedEntries.filter((entry) => entry.type === 'OVERALL'),
  );

  const classCount = new Set(scopedEntries.map((entry) => entry.classId)).size;
  const yearCount = academicYears.length;
  const examCount = new Set(scopedEntries.map((entry) => entry.examinationId).filter(Boolean)).size;

  // City/district are often repeated in address lines — keep each place once.
  const addressParts = [
    info?.addressLine1,
    info?.addressLine2,
    info?.block,
    info?.city,
    info?.district,
    [info?.state, info?.postalCode].filter(Boolean).join(' '),
    info?.country,
  ]
    .filter(Boolean)
    .flatMap((part) => part!.split(',').map((piece) => piece.trim()))
    .filter(Boolean) as string[];
  const seenParts = new Set<string>();
  const addressLines = addressParts
    .filter((part) => {
      const key = part.toLowerCase();
      if (seenParts.has(key)) return false;
      seenParts.add(key);
      return true;
    })
    .join(', ');

  const registeredLabel = info?.registeredOn
    ? new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date(info.registeredOn))
    : null;

  const websiteHref = info?.website
    ? /^https?:\/\//i.test(info.website)
      ? info.website
      : `https://${info.website}`
    : undefined;

  return (
    <div className="space-y-3 sm:space-y-5">
      <Link
        to="/publishedresults"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] transition-colors hover:text-[#0F766E]"
      >
        <ArrowLeft className="h-4 w-4" />
        All published results
      </Link>

      <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="relative overflow-hidden bg-gradient-to-br from-white via-teal-50/60 to-emerald-50/50 px-3 pb-3 pt-3 sm:px-5 sm:pb-4 sm:pt-4">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-teal-200/25 blur-3xl"
          />
          <div className="relative mb-2.5 flex items-start justify-between gap-2 sm:absolute sm:right-5 sm:top-4 sm:mb-0 sm:block">
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm sm:px-3 sm:py-1.5 sm:text-xs ${
                school.entries.length > 0
                  ? 'bg-[#0F766E] text-white'
                  : 'border border-[#E2E8F0] bg-white/90 text-[#475569]'
              }`}
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              {school.entries.length} published {school.entries.length === 1 ? 'result' : 'results'}
            </span>
          </div>

          <div className="relative flex items-start gap-2.5 sm:gap-3 sm:pr-44">
            {info?.logoUrl ? (
              <img
                src={info.logoUrl}
                alt={`${school.name} logo`}
                className="h-11 w-11 shrink-0 rounded-xl border border-white bg-white object-contain p-1 shadow-md sm:h-14 sm:w-14"
              />
            ) : (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white shadow-[0_14px_28px_-14px_rgba(15,118,110,0.9)] sm:h-14 sm:w-14">
                <Building2 className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <h1 className="min-w-0 break-words text-lg font-semibold leading-tight tracking-tight text-[#0F172A] sm:text-xl">
                  {school.name}
                </h1>
                <SchoolBranchChip branchName={info?.branchName} className="max-w-full" />
              </div>
              <p
                className={`mt-0.5 text-[11px] italic sm:text-xs ${
                  info?.motto ? 'text-[#64748B]' : 'text-[#94A3B8]'
                }`}
              >
                {info?.motto ? `"${info.motto}"` : 'Motto not shared'}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1 sm:gap-1.5">
                {registeredLabel && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-[#475569] sm:px-2.5 sm:py-1 sm:text-[11px]">
                    <CalendarDays className="h-3 w-3 text-[#0F766E] sm:h-3.5 sm:w-3.5" />
                    Registered {registeredLabel}
                  </span>
                )}
                {info?.affiliatedBoard && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/70 px-2 py-0.5 text-[10px] font-semibold text-[#475569] sm:px-2.5 sm:py-1 sm:text-[11px]">
                    <Landmark className="h-3 w-3 text-[#0F766E] sm:h-3.5 sm:w-3.5" />
                    {info.affiliatedBoard}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="relative mt-3 grid gap-2 sm:mt-4 sm:grid-cols-2">
            <InfoGroup icon={Landmark} title="Affiliation & identity">
              <InfoRow label="Affiliated board" value={info?.affiliatedBoard} />
              <InfoRow label="Registration number" value={info?.registrationNumber} />
              <InfoRow label="UDISE code" value={info?.udiseCode} />
              <InfoRow label="Run by" value={info?.trustName} />
            </InfoGroup>
            <InfoGroup icon={MapPin} title="Contact & address">
              <InfoRow label="Address" value={addressLines} stack />
              <InfoRow
                label="Mobile / phone"
                value={info?.phone}
                href={info?.phone ? `tel:${info.phone.replace(/\s/g, '')}` : undefined}
              />
              <InfoRow
                label="Email"
                value={info?.email}
                href={info?.email ? `mailto:${info.email}` : undefined}
              />
              <InfoRow label="Website" value={info?.website} href={websiteHref} />
            </InfoGroup>
          </div>
        </div>

        <div className="border-t border-[#E2E8F0] bg-white px-3 py-3.5 sm:px-5 sm:py-5">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#0F172A]">Published results</h2>
              <p className="text-[11px] text-[#64748B]">
                Select an examination or consolidated result to look up.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
              <CountChip icon={FileCheck2} label="results" value={scopedEntries.length} />
              <CountChip icon={GraduationCap} label="classes" value={classCount} />
              <CountChip icon={CalendarDays} label="years" value={yearCount} />
              <CountChip icon={FileText} label="exams" value={examCount} />
            </div>
          </div>

          {selectedYear && (
            <div className="mb-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 px-2.5 py-2.5 sm:mb-4 sm:px-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] sm:text-[11px]">
                  Academic year
                </span>
                <span className="text-[10px] text-[#64748B] sm:text-[11px]">
                  Showing {scopedEntries.length} {scopedEntries.length === 1 ? 'result' : 'results'}
                </span>
              </div>
              <div
                role="group"
                aria-label="Academic year"
                className="flex flex-wrap items-center gap-1.5 sm:gap-2"
              >
                {academicYears.map((year) => {
                  const active = year.id === selectedYear.id;
                  return (
                    <button
                      key={year.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        const next = new URLSearchParams(searchParams);
                        next.set('year', year.id);
                        setSearchParams(next, { replace: true });
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F766E] focus:ring-offset-1 sm:rounded-xl sm:px-3 sm:text-xs ${
                        active
                          ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-xs'
                          : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <span className="truncate">{year.name}</span>
                      {year.isActive && (
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                            active ? 'bg-white/20 text-white' : 'bg-teal-50 text-[#0F766E]'
                          }`}
                        >
                          Active
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {scopedEntries.length === 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC]/60 px-3 py-2.5 sm:items-center sm:px-3.5 sm:py-3">
              <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-[#94A3B8] sm:mt-0" />
              <p className="text-[12px] leading-snug text-[#64748B] sm:text-sm">
                No published results yet — check back after this school publishes a result.
              </p>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-5">
              <PublishedGroupSection school={school} title="Examination results" groups={examGroups} />
              <PublishedGroupSection school={school} title="Overall results" groups={overallGroups} />
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
