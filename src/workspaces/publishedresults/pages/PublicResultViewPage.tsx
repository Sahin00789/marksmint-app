import React, { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CalendarDays,
  Download,
  FileCheck2,
  GraduationCap,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { Spinner } from '../../../components/motion/Spinner.js';
import { TaskProgressLoader } from '../../../components/ui/TaskProgressLoader.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import type { PublicResultSubject } from '../../../types/results.js';
import { formatPublishedDate } from '../data/directory.js';
import { buildPublicResultPdfData } from '../data/result-pdf.js';
import { readResultSession, type ResultSession } from '../data/result-session.js';

type ResultIcon = React.ComponentType<{ className?: string }>;

function formatMark(obtained: number | null | undefined, fullMarks?: number): string {
  const value = obtained === null || obtained === undefined ? '—' : String(obtained);
  return fullMarks === undefined ? value : `${value} / ${fullMarks}`;
}

function formatEvaluationLabel(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

function ratioPercent(obtained: number | null | undefined, fullMarks?: number): number {
  if (obtained === null || obtained === undefined || !fullMarks || fullMarks <= 0) return 0;
  return Math.max(0, Math.min(100, (obtained / fullMarks) * 100));
}

function gradeChipClass(grade: string | null | undefined): string {
  const value = (grade ?? '').toUpperCase();
  if (value.startsWith('A')) return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (value.startsWith('B')) return 'border-teal-200 bg-teal-50 text-teal-700';
  if (value.startsWith('C')) return 'border-amber-200 bg-amber-50 text-amber-700';
  if (value.startsWith('D') || value.startsWith('E')) {
    return 'border-orange-200 bg-orange-50 text-orange-700';
  }
  if (value.startsWith('F')) return 'border-rose-200 bg-rose-50 text-rose-700';
  return 'border-slate-200 bg-slate-50 text-slate-600';
}

function statusChipClass(status: string | null | undefined): string {
  const value = (status ?? '').toUpperCase();
  if (value === 'PASS' || value === 'PRESENT' || value === 'EXEMPT') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (value === 'FAIL' || value === 'ABSENT') {
    return 'border-rose-200 bg-rose-50 text-rose-700';
  }
  return 'border-slate-200 bg-slate-50 text-slate-600';
}

function GradeChip({ grade }: { grade?: string | null }) {
  return (
    <span
      className={`inline-flex min-w-[2rem] items-center justify-center rounded-lg border px-2 py-1 text-[11px] font-bold ${gradeChipClass(grade)}`}
    >
      {grade || '—'}
    </span>
  );
}

function StatusChip({ status }: { status?: string | null }) {
  if (!status) return <span className="text-xs text-[#94A3B8]">—</span>;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${statusChipClass(status)}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {formatEvaluationLabel(status)}
    </span>
  );
}

function MetaChip({ icon: Icon, children }: { icon: ResultIcon; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white/85 backdrop-blur sm:text-[11px]">
      <Icon className="h-3.5 w-3.5 text-teal-100" />
      {children}
    </span>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
}: {
  icon: ResultIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-[#0F172A] shadow-[0_14px_28px_-26px_rgba(15,23,42,0.6)]">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[9px] font-bold uppercase tracking-[0.12em] text-[#94A3B8]">
          {label}
        </p>
        <Icon className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
      </div>
      <p className="mt-1 truncate text-base font-bold tracking-tight sm:text-lg">{value}</p>
    </div>
  );
}

function orderedEvaluations(
  evaluations: Array<{ type: string; obtained: number | null; fullMarks: number }>,
  evaluationTypes: string[],
) {
  const known = evaluationTypes
    .map((type) => evaluations.find((evaluation) => evaluation.type === type))
    .filter(
      (evaluation): evaluation is { type: string; obtained: number | null; fullMarks: number } =>
        Boolean(evaluation),
    );
  const extra = evaluations.filter((evaluation) => !evaluationTypes.includes(evaluation.type));
  return [...known, ...extra];
}

const evaluationBarColors = [
  'bg-gradient-to-r from-[#0F766E] to-[#14B8A6]',
  'bg-gradient-to-r from-[#6366F1] to-[#818CF8]',
  'bg-gradient-to-r from-[#F59E0B] to-[#FBBF24]',
  'bg-gradient-to-r from-[#EC4899] to-[#F472B6]',
];
const subjectTotalBarColor = 'bg-gradient-to-r from-[#7C3AED] to-[#A78BFA]';

function MarkBar({
  obtained,
  fullMarks,
  fillClass = evaluationBarColors[0],
  className = 'mt-1.5',
  showPercent = false,
  percentClass = 'text-[#64748B]',
}: {
  obtained: number | null | undefined;
  fullMarks: number;
  fillClass?: string;
  className?: string;
  showPercent?: boolean;
  percentClass?: string;
}) {
  const percent = Math.round(ratioPercent(obtained, fullMarks));
  return (
    <div className={`${className} flex items-center gap-2`}>
      {showPercent && (
        <span className={`w-9 shrink-0 text-right text-[9px] font-bold tabular-nums ${percentClass}`}>
          {percent}%
        </span>
      )}
      <span className="block h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100">
        <span
          className={`block h-full rounded-full ${fillClass}`}
          style={{ width: `${percent}%` }}
        />
      </span>
    </div>
  );
}

function SubjectPerformance({
  subjects,
  evaluationTypes,
  version,
}: {
  subjects: PublicResultSubject[];
  evaluationTypes: string[];
  version?: number;
}) {
  return (
    <div className="border-t border-[#E2E8F0] bg-[#FBFCFD] px-4 py-5 sm:px-7 sm:py-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#0F766E]">
            Official snapshot{version !== undefined ? ` · v${version}` : ''}
          </p>
          <h2 className="mt-1 text-base font-bold tracking-tight text-[#0F172A] sm:text-lg">
            Subject-wise performance
          </h2>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            Marks come from the active published snapshot; evaluation breakdowns sit inside each subject total
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-[#475569]">
          {subjects.length} {subjects.length === 1 ? 'subject' : 'subjects'}
        </span>
      </div>

      {subjects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white px-4 py-5 text-center text-xs text-[#64748B]">
          Subject-wise marks are not part of this publication.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {subjects.map((subject, index) => {
            const evaluations = subject.evaluations ?? [];
            return (
              <article
                key={`${subject.name}-${index}`}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_16px_36px_-32px_rgba(15,23,42,0.55)] transition-all hover:-translate-y-0.5 hover:shadow-[0_22px_40px_-30px_rgba(15,23,42,0.6)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-[#0F172A]">{subject.name}</h3>
                    <div className="mt-1.5">
                      <StatusChip status={subject.status} />
                    </div>
                  </div>
                  <GradeChip grade={subject.grade} />
                </div>

                <div className="mt-3 rounded-xl border border-teal-100 bg-teal-50/50 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-[#0F766E]">
                      Subject total
                    </span>
                    <span className="text-sm font-bold text-[#0F172A]">
                      {formatMark(subject.obtained, subject.fullMarks)}
                    </span>
                  </div>
                  <MarkBar
                    obtained={subject.obtained}
                    fullMarks={subject.fullMarks}
                    fillClass={subjectTotalBarColor}
                    className="mt-2"
                    showPercent
                    percentClass="text-[#7C3AED]"
                  />

                  {evaluations.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-teal-100 pt-2.5">
                      {orderedEvaluations(evaluations, evaluationTypes).map((evaluation, index) => (
                        <div
                          key={evaluation.type}
                          className="rounded-lg border border-[#E2E8F0] border-l-2 border-l-[#0F766E] bg-white px-2.5 py-2 shadow-[0_8px_18px_-16px_rgba(15,23,42,0.5)]"
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            <span className="truncate font-bold uppercase tracking-wide text-[#64748B]">
                              {formatEvaluationLabel(evaluation.type)}
                            </span>
                            <span className="shrink-0 font-bold text-[#0F172A]">
                              {formatMark(evaluation.obtained, evaluation.fullMarks)}
                            </span>
                          </div>
                          <MarkBar
                            obtained={evaluation.obtained}
                            fullMarks={evaluation.fullMarks}
                            fillClass={evaluationBarColors[index % evaluationBarColors.length]}
                            className="mt-1.5"
                            showPercent
                            percentClass="text-[#0F766E]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const PublicResultViewPage: React.FC = () => {
  const location = useLocation();
  const routeSession = (location.state ?? null) as ResultSession | null;
  const [storedSession] = useState<ResultSession | null>(() => readResultSession());
  const session = routeSession ?? storedSession;

  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  const result = session?.result;
  const subjects = result?.subjects ?? [];

  const lookupPath = useMemo(() => {
    if (!session) return '/publishedresults';
    const params = new URLSearchParams({
      year: session.lookupInput?.academicYearId ?? session.entry.academicYearId,
      type: session.lookupInput?.resultType ?? session.entry.type,
    });
    const examinationId = session.lookupInput?.examinationId ?? session.entry.examinationId;
    if (examinationId) params.set('exam', examinationId);
    params.set('class', session.lookupInput?.classId ?? session.entry.classId);
    return `/publishedresults/${session.school.slug}?${params.toString()}`;
  }, [session]);

  const evaluationTypes = useMemo(() => {
    if (result?.evaluationTypes?.length) return result.evaluationTypes;
    const types = new Set<string>();
    for (const subject of subjects) {
      for (const evaluation of subject.evaluations ?? []) {
        if (evaluation.type) types.add(evaluation.type);
      }
    }
    return [...types];
  }, [result, subjects]);

  const gradeBands = useMemo(
    () => [...(result?.gradeBands ?? [])].sort((a, b) => b.minPercentage - a.minPercentage),
    [result],
  );

  if (!session || !result) {
    return (
      <div className="mx-auto max-w-lg overflow-hidden rounded-[24px] border border-[#E2E8F0] bg-white p-8 text-center shadow-[0_24px_60px_-38px_rgba(15,23,42,0.6)]">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#14B8A6] text-white shadow-[0_14px_28px_-14px_rgba(15,118,110,0.9)]">
          <FileCheck2 className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-lg font-bold text-[#0F172A]">No result selected</h1>
        <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
          For privacy, results are only shown immediately after a successful lookup. Please look up
          the result again.
        </p>
        <Link
          to="/publishedresults"
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#115E59]"
        >
          <ArrowLeft className="h-4 w-4" />
          Browse published results
        </Link>
      </div>
    );
  }

  const handleDownload = async () => {
    setDownloading(true);
    setDownloadProgress(0);
    setDownloadError(null);
    try {
      const [{ downloadMarksheetPdf }] = await Promise.all([
        import('../../../services/pdf/marksheet-pdf.service.js'),
      ]);
      await downloadMarksheetPdf(buildPublicResultPdfData(session), setDownloadProgress);
      setDownloaded(true);
    } catch (error) {
      setDownloadError(apiErrorMessage(error, 'We could not prepare the PDF. Please try again.'));
    } finally {
      setDownloading(false);
    }
  };

  const examinationName = result.examination?.name ?? session.entry.title;
  const className = result.className ?? session.entry.className;
  const academicYear = result.academicYearName ?? session.entry.academicYearName;
  const studentName = session.student.fullName || result.studentName;
  const rollNumber = session.student.rollNumber || result.rollNumber;

  return (
    <>
      <TaskProgressLoader
        open={downloading}
        percent={downloadProgress}
        title="Preparing your marksheet"
        label={
          downloadProgress < 40
            ? 'Preparing the school logo and verification QR…'
            : 'Building the A4 PDF…'
        }
        detail={`${studentName} · Roll ${rollNumber}`}
      />
      <div className="mx-auto w-full max-w-5xl">
      <section className="relative overflow-hidden rounded-[26px] border border-[#E2E8F0] bg-white shadow-[0_36px_80px_-48px_rgba(15,23,42,0.7)]">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#071B2B] via-[#0B3D3A] to-[#0F766E] px-4 py-4 text-white sm:px-7 sm:py-5">
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-32 h-72 w-72 rounded-full border border-white/10" />
          <div aria-hidden className="pointer-events-none absolute -bottom-36 right-16 h-64 w-64 rounded-full bg-teal-300/10 blur-3xl" />

          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <Link
              to={lookupPath}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white/75 transition-colors hover:bg-white/15 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to lookup
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-white/85 backdrop-blur sm:text-[11px]">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-100" />
                Verified
              </span>
              <button
                type="button"
                onClick={() => void handleDownload()}
                disabled={downloading}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-[11px] font-bold text-[#0F766E] shadow-[0_12px_24px_-14px_rgba(0,0,0,0.85)] transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_28px_-14px_rgba(0,0,0,0.9)] disabled:translate-y-0 disabled:opacity-60 sm:px-3.5 sm:text-xs"
              >
                {downloading ? <Spinner /> : <Download className="h-4 w-4" />}
                {downloading
                  ? `Preparing… ${downloadProgress}%`
                  : downloaded
                    ? 'Download again'
                    : 'Download PDF'}
              </button>
            </div>
          </div>

          {downloadError && (
            <p
              className="relative mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700"
              role="alert"
            >
              {downloadError}
            </p>
          )}

          <div className="relative mt-5 flex items-start gap-3.5 sm:gap-4">
            {session.school.info?.logoUrl ? (
              <img
                src={session.school.info.logoUrl}
                alt={`${session.school.name} logo`}
                className="h-12 w-12 shrink-0 rounded-2xl border border-white/30 bg-white object-contain p-1 shadow-lg ring-2 ring-white/10 sm:h-14 sm:w-14"
              />
            ) : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white shadow-lg backdrop-blur ring-2 ring-white/10 sm:h-14 sm:w-14">
                <GraduationCap className="h-6 w-6" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.24em] text-teal-100/80 sm:text-[10px]">
                <span className="h-px w-5 bg-teal-300/70" />
                Published result
              </p>
              <h1 className="mt-1.5 text-xl font-semibold tracking-tight sm:text-3xl">
                {session.school.name}
              </h1>
              <p className="mt-1 text-xs font-medium text-white/75 sm:text-sm">{examinationName}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <MetaChip icon={GraduationCap}>{className}</MetaChip>
                <MetaChip icon={CalendarDays}>{academicYear}</MetaChip>
                <MetaChip icon={FileCheck2}>
                  Published {formatPublishedDate(result.publishedAt ?? session.entry.publishedAt)}
                </MetaChip>
              </div>
            </div>
          </div>
        </div>

        {result.notice && (
          <div className="flex items-start gap-2.5 border-b border-amber-100 bg-gradient-to-r from-amber-50 to-orange-50 px-5 py-3 text-xs leading-relaxed text-amber-800 sm:px-7">
            <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{result.notice}</p>
          </div>
        )}

        <div className="grid gap-4 border-b border-[#E2E8F0] px-5 py-5 sm:px-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#0F766E]">
              Student record
            </p>
            <h2 className="mt-1 truncate text-xl font-semibold tracking-tight text-[#0F172A] sm:text-2xl">
              {studentName || '—'}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-[#64748B]">
              <span>
                Roll no. <strong className="ml-1 font-bold text-[#0F172A]">{rollNumber || '—'}</strong>
              </span>
              {session.student.dateOfBirth && (
                <span>
                  DOB{' '}
                  <strong className="ml-1 font-bold text-[#0F172A]">
                    {session.student.dateOfBirth}
                  </strong>
                </span>
              )}
              {result.rank !== null && result.rank !== undefined && (
                <span className="inline-flex items-center gap-1">
                  <Trophy className="h-3.5 w-3.5 text-[#0F766E]" />
                  Rank <strong className="font-bold text-[#0F172A]">#{result.rank}</strong>
                </span>
              )}
              {result.promotionStatus && (
                <span>
                  Promotion{' '}
                  <strong className="ml-1 font-bold text-[#0F172A]">{result.promotionStatus}</strong>
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[600px]">
            <StatTile
              icon={Award}
              label="Total marks"
              value={formatMark(result.totalObtained, result.totalFull)}
            />
            <StatTile
              icon={Trophy}
              label="Percentage"
              value={result.percentage === undefined ? '—' : `${result.percentage}%`}
            />
            <StatTile icon={FileCheck2} label="Grade" value={result.grade || '—'} />
            <StatTile
              icon={ShieldCheck}
              label="Result"
              value={result.resultStatus || '—'}
            />
          </div>
        </div>

        <SubjectPerformance
          subjects={subjects}
          evaluationTypes={evaluationTypes}
          version={result.version}
        />

        {gradeBands.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[#E2E8F0] px-5 py-3 text-[11px] text-[#64748B] sm:px-7">
            <span className="font-bold uppercase tracking-[0.14em] text-[#94A3B8]">Grade scale</span>
            {gradeBands.map((band) => (
              <span key={band.grade} className="whitespace-nowrap">
                <strong className="font-bold text-[#0F172A]">{band.grade}</strong>
                <span className="mx-1 text-[#CBD5E1]">·</span>
                {band.minPercentage}–{band.maxPercentage}%
              </span>
            ))}
          </div>
        )}
      </section>
      </div>
    </>
  );
};
