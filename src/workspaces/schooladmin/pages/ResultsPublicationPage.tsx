import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileWarning,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Users} from 'lucide-react';
import { PageHeader } from '../../../components/ui/PageHeader.js';


import { Button } from '../../../components/ui/Button.js';
import { Badge } from '../../../components/ui/Badge.js';
import { Modal } from '../../../components/ui/Modal.js';
import { Spinner } from '../../../components/motion/Spinner.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { ExamSelectorCard } from '../../../components/academic/ExamSelectorCard.js';
import { IncompleteEvaluationsModal } from '../components/IncompleteEvaluationsModal.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import { examApi } from '../../../services/endpoints/exams.api.js';
import { resultsApi } from '../../../services/endpoints/results.api.js';
import { resultsKeys } from '../../../services/endpoints/results.keys.js';
import { LIVE_REFRESH_MS } from '../../../services/cache/cache-policy.js';
import { useSelectionStore } from '../../../stores/selection.store.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import type {
  IncompleteStudent,
  MarksheetIssue,
  PublishInput,
  PublicationSummary,
  ReadinessBlocked,
  ReadinessSuccess} from '../../../types/results.js';

type Tone = 'success' | 'danger' | 'warning' | 'neutral';

const TONE_SURFACE: Record<Tone, string> = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  danger: 'border-rose-200 bg-rose-50 text-rose-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  neutral: 'border-[#E2E8F0] bg-slate-50 text-[#475569]',
};

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-[#E2E8F0] bg-white shadow-xs ${className}`}>{children}</section>;
}

function CardHeader({
  icon,
  title,
  subtitle,
  right,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F1F5F9] px-4 py-3.5 sm:px-5">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#0F766E]">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-[#0F172A]">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B]">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

function Pill({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${TONE_SURFACE[tone]}`}>
      {label}
    </span>
  );
}

function Meta({ label, value, full = false }: { label: string; value: React.ReactNode; full?: boolean }) {
  return (
    <div className={full ? 'col-span-2' : undefined}>
      <p className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">{label}</p>
      <p className="mt-0.5 truncate text-[11px] font-semibold text-[#334155]" title={typeof value === 'string' ? value : undefined}>
        {value}
      </p>
    </div>
  );
}

function MetricTile({ label, value, tone = 'neutral' }: { label: string; value: React.ReactNode; tone?: Tone }) {
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${TONE_SURFACE[tone]}`}>
      <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">{label}</p>
      <p className="mt-1 font-mono text-lg font-black leading-none">{value}</p>
    </div>
  );
}

const isReady = (value: unknown): value is ReadinessSuccess => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<ReadinessSuccess>;
  return candidate.success === true && Boolean(candidate.report && typeof candidate.report === 'object');
};

const isBlocked = (value: unknown): value is ReadinessBlocked => {
  if (!value || typeof value !== 'object') return false;
  return (value as ReadinessBlocked).success === false;
};

export const ResultsPublicationPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { year: activeYear } = useActiveAcademicYear();
  const rememberedExamId = useSelectionStore((state) => state.examId);
  const setRememberedExamId = useSelectionStore((state) => state.setExamId);
  // The academic year is owned by the topbar; this page only scopes to it.
  const academicYearId = activeYear?.id ?? '';
  const [examinationId, setExaminationId] = useState(rememberedExamId);
  const [page, setPage] = useState(1);
  const [incompleteClassId, setIncompleteClassId] = useState('');
  const [publishOpen, setPublishOpen] = useState(false);
  const [unpublishOpen, setUnpublishOpen] = useState(false);
  const [accessPin, setAccessPin] = useState('');
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<IncompleteStudent | null>(null);

  useEffect(() => {
    if (academicYearId) {
      setPage(1);
      setIncompleteClassId('');
    }
  }, [academicYearId]);

  useEffect(() => {
    setSelectedStudent(null);
  }, [examinationId, incompleteClassId, page]);

  const exams = useQuery({
    queryKey: ['examinations', { academicYearId }],
    queryFn: () => examApi.list({ academicYearId }),
    enabled: Boolean(academicYearId),
  });

  useEffect(() => {
    if (!exams.data?.length) return;
    const exists = exams.data.some((item) => item.id === examinationId);
    if (exists) return;
    const preferred =
      exams.data.find((item) => item.id === rememberedExamId) ??
      exams.data.find((item) => item.status === 'UNLOCKED') ??
      exams.data[0];
    if (preferred) setExaminationId(preferred.id);
  }, [examinationId, exams.data, rememberedExamId]);

  useEffect(() => {
    if (examinationId) setRememberedExamId(examinationId);
  }, [examinationId, setRememberedExamId]);

  const scopeReady = Boolean(academicYearId && examinationId);

  const readiness = useQuery({
    queryKey: resultsKeys.readiness({
      publicationType: 'EXAM_CLASS',
      academicYearId,
      examinationId,
      page,
      ...(incompleteClassId ? { incompleteClassId } : {}),
    }),
    queryFn: () =>
      resultsApi.readiness({
        publicationType: 'EXAM_CLASS',
        academicYearId,
        examinationId,
        page,
        ...(incompleteClassId ? { incompleteClassId } : {}),
      }),
    enabled: scopeReady,
    retry: false,
    placeholderData: keepPreviousData,
    // Publication state can change in another tab/session while this page is open.
    refetchInterval: LIVE_REFRESH_MS,
  });

  const publications = useQuery({
    queryKey: resultsKeys.publications({ academicYearId }),
    queryFn: () => resultsApi.listPublications({ academicYearId }),
    enabled: Boolean(academicYearId),
    refetchInterval: LIVE_REFRESH_MS,
  });

  const activePublication = useMemo<PublicationSummary | undefined>(() => {
    const list = publications.data ?? [];
    return list.find(
      (item) =>
        Boolean(item.id) &&
        item.examinationId === examinationId &&
        item.status === 'PUBLISHED',
    );
  }, [publications.data, examinationId]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: resultsKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['examinations'] });
    // Printable marksheets are rebuilt from the active publication snapshot,
    // so publishing or unpublishing must invalidate those cached previews too.
    void queryClient.invalidateQueries({ queryKey: ['student-marksheets'] });
    void queryClient.invalidateQueries({ queryKey: ['marksheets'] });
  };

  const publishMutation = useMutation({
    mutationFn: (input: PublishInput) => resultsApi.publish(input),
    meta: { toast: { success: 'Results published.', error: 'Could not publish results.' } },
    onSuccess: () => {
      setPublishOpen(false);
      setAccessPin('');
      setReason('');
      setActionError(null);
      invalidate();
    },
    onError: (error) => setActionError(apiErrorMessage(error, 'Publication failed.')),
  });

  const unpublishMutation = useMutation({
    mutationFn: ({ id, reason: why }: { id: string; reason: string }) =>
      resultsApi.unpublish(id, why),
    meta: { toast: { success: 'Results unpublished.', error: 'Could not unpublish results.' } },
    onSuccess: () => {
      setUnpublishOpen(false);
      setReason('');
      setActionError(null);
      invalidate();
    },
    onError: (error) => setActionError(apiErrorMessage(error, 'Unpublish failed.')),
  });

  const handlePublish = () => {
    publishMutation.mutate({
      publicationType: 'EXAM_CLASS',
      academicYearId,
      examinationId,
      accessPin: accessPin.trim() ? accessPin.trim() : null,
      ...(activePublication ? { reason: reason.trim() } : {}),
    });
  };

  const blocked = isBlocked(readiness.data) ? readiness.data : null;
  const ready = isReady(readiness.data) ? readiness.data : null;
  const incompleteGroups = useMemo(() => {
    const groups = new Map<string, IncompleteStudent[]>();
    for (const student of blocked?.incompleteStudents ?? []) {
      const className = student.className?.trim() || 'Unassigned class';
      const bucket = groups.get(className);
      if (bucket) bucket.push(student);
      else groups.set(className, [student]);
    }
    return Array.from(groups, ([className, students]) => ({ className, students })).sort((a, b) =>
      a.className.localeCompare(b.className, undefined, { numeric: true }),
    );
  }, [blocked?.incompleteStudents]);
  const classFilters = (blocked?.classBreakdown ?? []).filter(
    (entry) => entry.incompleteStudents > 0,
  );
  const selectedClass = classFilters.find((entry) => entry.classId === incompleteClassId) ?? null;
  const totalIncomplete = blocked?.summary?.incompleteStudents ?? blocked?.incompleteStudents?.length ?? 0;
  const completed = ready?.report?.completedEntries ?? 0;
  const expected = ready?.report?.expectedEntries ?? blocked?.summary?.expectedEntries ?? 0;
  const completionPct = Number.isFinite(ready?.report?.completionPercentage)
    ? ready!.report.completionPercentage
    : expected
      ? (completed / expected) * 100
      : 0;
  const ringValue = Math.max(0, Math.min(100, completionPct));
  const selectedExam = exams.data?.find((exam) => exam.id === examinationId);
  const totalStudents = ready?.report.totalStudents ?? blocked?.summary?.totalStudents ?? '—';
  const missingEntries = ready?.report.missingEntries ?? blocked?.summary?.missingEntries ?? '—';
  const incompleteCount = ready?.report.incompleteStudents ?? blocked?.summary?.incompleteStudents ?? '—';
  const pager = blocked?.pagination && blocked.pagination.totalPages > 1 ? (
    <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => setPage((value) => Math.max(1, value - 1))}
        className="rounded-lg border border-[#CBD5E1] px-2 py-1 font-semibold transition-colors hover:bg-slate-50 disabled:opacity-40"
      >
        Previous
      </button>
      <span className="font-mono">Page {blocked.pagination.page} of {blocked.pagination.totalPages}</span>
      <button
        type="button"
        disabled={page >= blocked.pagination.totalPages}
        onClick={() => setPage((value) => value + 1)}
        className="rounded-lg border border-[#CBD5E1] px-2 py-1 font-semibold transition-colors hover:bg-slate-50 disabled:opacity-40"
      >
        Next
      </button>
    </div>
  ) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Results Publication Workspace"
        description="Verify server-side readiness, publish immutable result snapshots and control public access."
        help="Readiness uses the active academic year from the top bar. Nothing appears on the public portal until a release is published."
        breadcrumbs={[
          { label: 'Publication' },
          { label: 'Results & Publish' },
        ]}
        iconAccent={SCREEN_ACCENTS.results}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void readiness.refetch()}
              disabled={!scopeReady || readiness.isFetching}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Re-run readiness
            </Button>
            {activePublication ? (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setActionError(null);
                  setReason('');
                  setUnpublishOpen(true);
                }}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Unpublish Results
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => {
                  setActionError(null);
                  setPublishOpen(true);
                }}
                disabled={!ready || ready.ready !== true}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Publish Results
              </Button>
            )}
          </div>
        }
      />

      {actionError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800" role="alert">
          {actionError}
        </div>
      )}

      {/* Scope selection — the academic year comes from the topbar */}
      <Card className="p-4 sm:p-5">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">Academic year</p>
            <p className="mt-1 text-sm font-bold text-[#0F172A]">{activeYear?.name ?? 'No active year'}</p>
            <p className="mt-1 text-[11px] text-[#64748B]">Change it from the academic year selector in the top bar.</p>
          </div>
          <ExamSelectorCard
            exams={exams.data ?? []}
            value={examinationId}
            onChange={(nextExamId) => {
              setExaminationId(nextExamId);
              setIncompleteClassId('');
              setPage(1);
            }}
            label="Examination"
            allowAll={false}
            loading={exams.isLoading}
            ariaLabel="Publication examination"
          />
        </div>
      </Card>

      {!scopeReady ? (
        <Card className="border-dashed px-6 py-14 text-center">
          <FileWarning className="mx-auto h-8 w-8 text-[#94A3B8]" />
          <h2 className="mt-3 text-sm font-semibold text-[#0F172A]">Select an examination</h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
            Readiness is computed by the server for every class of the selected examination in the
            active academic year.
          </p>
        </Card>
      ) : readiness.isPending ? (
        <Card className="flex items-center justify-center gap-2 px-6 py-14 text-sm text-[#64748B]">
          <Spinner />
          Computing publication readiness…
        </Card>
      ) : readiness.isError ? (
        <Card className="border-rose-200 bg-rose-50 px-6 py-10 text-center">
          <h2 className="text-sm font-semibold text-rose-800">Readiness check failed</h2>
          <p className="mt-1 text-xs text-rose-700">
            {apiErrorMessage(readiness.error, 'Please try again.')}
          </p>
        </Card>
      ) : (
        <>
          {/* Overview card grid */}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Card className="relative overflow-hidden p-4 sm:p-5">
              <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-teal-50" />
              <div className="relative flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#94A3B8]">
                    Publication state
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-3xl font-black leading-none text-[#0F172A]">
                      {activePublication ? `v${activePublication.currentVersion}` : '—'}
                    </span>
                    <Badge status={activePublication ? 'PUBLISHED' : 'UNPUBLISHED'} />
                  </div>
                  <p className="mt-2 text-xs font-semibold text-[#475569]">
                    {activePublication ? 'Active snapshot' : 'No active snapshot'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] text-white shadow-lg shadow-teal-900/10">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                </div>
              </div>
              <div className="relative mt-4 grid grid-cols-2 gap-3 border-t border-[#F1F5F9] pt-3">
                <Meta label="Examination" value={selectedExam?.name ?? '—'} />
                <Meta label="Academic year" value={activeYear?.name ?? '—'} />
                {activePublication?.publishedAt && (
                  <Meta
                    label="Published"
                    value={new Date(activePublication.publishedAt).toLocaleString()}
                    full
                  />
                )}
              </div>
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#0F766E]">
                  <ClipboardCheck className="h-4 w-4" />
                </span>
                <h2 className="text-sm font-bold text-[#0F172A]">Publication readiness</h2>
              </div>
              <div className="mt-4 flex items-center gap-4">
                <div className="relative h-20 w-20 shrink-0">
                  <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                    <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#E2E8F0" strokeWidth="3" />
                    <circle
                      cx="18"
                      cy="18"
                      r="15.9155"
                      fill="none"
                      stroke={ready ? '#0F766E' : '#E11D48'}
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={`${ringValue} 100`}
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-sm font-black text-[#0F172A]">
                    {Math.round(completionPct)}%
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-sm font-bold text-[#334155]">
                    {completed} / {expected} entries finalized
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
                    {ready
                      ? 'Strict completion rule satisfied. All required evaluations are approved.'
                      : blocked?.message ?? 'Publication is blocked.'}
                  </p>
                  <div className="mt-2">
                    <Pill
                      label={ready ? 'PASSED' : (blocked?.code ?? 'BLOCKED')}
                      tone={ready ? 'success' : 'danger'}
                    />
                  </div>
                </div>
              </div>
            </Card>

            <Card className="p-4 sm:p-5 md:col-span-2 xl:col-span-1">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#0F766E]">
                  <Users className="h-4 w-4" />
                </span>
                <h2 className="text-sm font-bold text-[#0F172A]">Completion coverage</h2>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <MetricTile label="Eligible students" value={totalStudents} />
                <MetricTile label="Missing entries" value={missingEntries} tone={missingEntries === 0 ? 'success' : 'warning'} />
                <MetricTile label="Incomplete students" value={incompleteCount} tone={incompleteCount === 0 ? 'success' : 'danger'} />
                <MetricTile label="Readiness" value={ready ? 'READY' : 'HOLD'} tone={ready ? 'success' : 'danger'} />
              </div>
            </Card>
          </div>

          {ready ? (
            <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-emerald-900">Ready to publish</h2>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                    All eligible student–subject outcomes are finalized and every required evaluation is
                    approved. All classes of this examination can be published together.
                  </p>
                </div>
              </div>
            </Card>
          ) : blocked ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">Publication blockers</h2>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    Resolve the items below to enable publishing.
                  </p>
                </div>
                <Pill label={blocked.code} tone="danger" />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {blocked.validationErrors && blocked.validationErrors.length > 0 && (
                  <Card>
                    <CardHeader
                      icon={<Settings2 className="h-4 w-4" />}
                      title="Configuration errors"
                      subtitle={`${blocked.validationErrors.length} issue(s) found in the exam setup`}
                    />
                    <ul className="max-h-72 divide-y divide-[#F1F5F9] overflow-y-auto p-2">
                      {blocked.validationErrors.map((item, index) => (
                        <li
                          key={`${item.code}-${index}`}
                          className="rounded-lg px-2.5 py-2 text-xs leading-relaxed text-rose-700"
                        >
                          {item.message}
                        </li>
                      ))}
                    </ul>
                  </Card>
                )}

                {blocked.marksheetIssues && blocked.marksheetIssues.length > 0 && (
                  <Card>
                    <CardHeader
                      icon={<ClipboardList className="h-4 w-4" />}
                      title="Evaluations awaiting approval"
                      subtitle={`${blocked.marksheetIssues.length} marksheet(s) have unapproved evaluations`}
                    />
                    <div className="grid max-h-72 gap-2 overflow-y-auto p-3 sm:grid-cols-2">
                      {blocked.marksheetIssues.map((issue: MarksheetIssue) => (
                        <Link
                          key={issue.marksheetId}
                          to={`/schooladmin/marks?marksheet=${issue.marksheetId}`}
                          className="group rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 transition-all hover:border-teal-200 hover:bg-white hover:shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate text-xs font-bold text-[#0F172A]">{issue.subjectName}</p>
                            <Pill label={issue.status.replaceAll('_', ' ')} tone="warning" />
                          </div>
                          <p className="mt-1 truncate text-[10px] text-[#64748B]">
                            {issue.className}
                            {issue.teacherName ? ` · ${issue.teacherName}` : ''}
                          </p>
                          <p className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#0F766E]">
                            Open marksheet
                            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                          </p>
                        </Link>
                      ))}
                    </div>
                  </Card>
                )}
              </div>

              {blocked.incompleteStudents && blocked.incompleteStudents.length > 0 && (
                <Card>
                  <CardHeader
                    icon={<Users className="h-4 w-4" />}
                    title="Incomplete students"
                    subtitle={`${blocked.pagination?.total ?? blocked.incompleteStudents.length} student(s) ${selectedClass ? `in ${selectedClass.className}` : 'on this examination'} have missing evaluations`}
                    right={pager}
                  />
                  {classFilters.length > 1 && (
                    <div className="flex flex-wrap items-center gap-2 border-b border-[#F1F5F9] px-4 py-3">
                      <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                        Filter by class
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIncompleteClassId('');
                          setPage(1);
                        }}
                        aria-pressed={!incompleteClassId}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          incompleteClassId
                            ? 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                            : 'border-teal-200 bg-teal-50 text-[#0F766E]'
                        }`}
                      >
                        All classes
                        <span
                          className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            incompleteClassId ? 'bg-[#F1F5F9] text-[#475569]' : 'bg-[#0F766E] text-white'
                          }`}
                        >
                          {totalIncomplete}
                        </span>
                      </button>
                      {classFilters.map((entry) => {
                        const active = incompleteClassId === entry.classId;
                        return (
                          <button
                            key={entry.classId}
                            type="button"
                            onClick={() => {
                              setIncompleteClassId(entry.classId);
                              setPage(1);
                            }}
                            aria-pressed={active}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'border-teal-200 bg-teal-50 text-[#0F766E]'
                                : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
                            }`}
                          >
                            {entry.className}
                            <span
                              className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                active ? 'bg-[#0F766E] text-white' : 'bg-[#F1F5F9] text-[#475569]'
                              }`}
                            >
                              {entry.incompleteStudents}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="space-y-5 p-4">
                    {incompleteGroups.map((group) => (
                      <section key={group.className} className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-2">
                          <h3 className="text-xs font-bold text-[#0F172A]">{group.className}</h3>
                          <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-bold text-[#475569]">
                            {group.students.length} student(s)
                          </span>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                          {group.students.map((student) => (
                            <article
                              key={student.studentId}
                              className="flex flex-col rounded-xl border border-[#E2E8F0] bg-gradient-to-b from-white to-slate-50/70 p-3.5 transition-all hover:border-teal-200 hover:shadow-sm"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#475569]">
                                    Roll {student.rollNumber || '—'}
                                  </span>
                                  <h3 className="mt-2 truncate text-sm font-bold text-[#0F172A]" title={student.studentName}>
                                    {student.studentName}
                                  </h3>
                                </div>
                                <Pill
                                  label={`${student.missingSubjects?.length ?? 0} subject(s)`}
                                  tone={student.missingSubjects?.length ? 'warning' : 'neutral'}
                                />
                              </div>

                              <div className="mt-3 flex flex-1 flex-wrap content-start gap-1.5">
                                {(student.missingSubjects ?? []).length > 0 ? (
                                  student.missingSubjects!.map((subject) => (
                                    <Link
                                      key={subject.subjectId}
                                      to={subject.marksheetId ? `/schooladmin/marks?marksheet=${subject.marksheetId}` : `/schooladmin/students?student=${student.studentId}`}
                                      title="Enter marks for this subject"
                                      className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 transition-colors hover:bg-amber-100"
                                    >
                                      {subject.subjectName}
                                    </Link>
                                  ))
                                ) : (
                                  <span className="text-[10px] text-[#94A3B8]">No eligible subject entries</span>
                                )}
                              </div>

                              <div className="mt-3 flex items-center justify-between border-t border-[#F1F5F9] pt-2.5">
                                <span className="text-[10px] text-[#94A3B8]">Evaluation breakdown</span>
                                <button
                                  type="button"
                                  onClick={() => setSelectedStudent(student)}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F766E] hover:underline"
                                >
                                  View evaluations
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              </div>
                            </article>
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          ) : null}
        </>
      )}

      <Modal
        open={publishOpen}
        onClose={() => {
          if (!publishMutation.isPending) setPublishOpen(false);
        }}
        title="Publish official snapshot"
        icon={<ShieldCheck className="h-5 w-5" />}
        description={`${selectedExam?.name ?? 'Examination'} · ${activeYear?.name ?? '—'}`}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setPublishOpen(false)} disabled={publishMutation.isPending}>
              Cancel
            </Button>
            <Button
              size="sm"
              loading={publishMutation.isPending}
              disabled={Boolean(activePublication) && !reason.trim()}
              onClick={handlePublish}
            >
              Confirm &amp; Activate Snapshot
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {publishMutation.isPending && (
            <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-white px-3.5 py-3 text-xs font-semibold text-[#0F766E]">
              <RefreshCw className="h-4 w-4 animate-spin" />
              Publishing snapshots and calculating ranks. Please wait...
            </div>
          )}
          <div className="rounded-xl border border-teal-100 bg-teal-50/60 px-3.5 py-3 text-xs leading-relaxed text-[#475569]">
            This freezes the current, approved marks for every class of the selected examination into
            one immutable snapshot and locks the examination. Public lookup will serve only this
            snapshot version.
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Optional lookup PIN (4–12 letters or digits)
              </span>
              <input
                type="text"
                value={accessPin}
                onChange={(event) => setAccessPin(event.target.value)}
                placeholder="Leave blank for no PIN"
                className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
              />
            </label>
            {activePublication && (
              <label className="block">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Reason for republishing
                </span>
                <input
                  type="text"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Required for a new version"
                  className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
                />
              </label>
            )}
          </div>
        </div>
      </Modal>

      <Modal
        open={unpublishOpen && Boolean(activePublication)}
        onClose={() => {
          if (!unpublishMutation.isPending) setUnpublishOpen(false);
        }}
        title="Unpublish results"
        icon={<AlertTriangle className="h-5 w-5" />}
        description={`${selectedExam?.name ?? 'Examination'} · ${activeYear?.name ?? '—'}`}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setUnpublishOpen(false)} disabled={unpublishMutation.isPending}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={unpublishMutation.isPending}
              disabled={reason.trim().length < 3}
              onClick={() =>
                unpublishMutation.mutate({
                  id: activePublication!.id as string,
                  reason: reason.trim(),
                })
              }
            >
              Unpublish
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {unpublishMutation.isPending && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-3.5 py-3 text-xs font-semibold text-rose-700">
              <RefreshCw className="h-4 w-4 animate-spin" />
              Unpublishing and refreshing overall snapshots. Please wait...
            </div>
          )}
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-800">
            Public lookup and all outstanding download links stop working immediately, and the
            examination is unlocked for marks corrections. Immutable snapshot metadata is preserved.
          </div>
          <label className="block">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Reason
            </span>
            <input
              type="text"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="At least 3 characters"
              className="mt-1 w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-200"
            />
          </label>
        </div>
      </Modal>

      <IncompleteEvaluationsModal
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        student={selectedStudent}
        examinationName={selectedExam?.name}
      />
    </div>
  );
};
