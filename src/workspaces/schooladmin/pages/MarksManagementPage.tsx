import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Award, CalendarDays, ClipboardList, Clock3, FileUp, Keyboard, UserRound } from 'lucide-react';
import { ClassSelectorCard } from '../../../components/academic/ClassSelectorCard.js';
import { DraftedMarksModal } from '../../../components/academic/DraftedMarksModal.js';
import { ExcelDownloadButton } from '../../../components/academic/ExcelDownloadButton.js';
import { ExamSelectorCard } from '../../../components/academic/ExamSelectorCard.js';
import { ExcelImportModal } from '../../../components/academic/ExcelImportModal.js';
import { PageHeader } from '../../../components/ui/PageHeader.js';

import { Button } from '../../../components/ui/Button.js';
import { Badge } from '../../../components/ui/Badge.js';
import { EmptyState, ErrorBanner, LoadingState } from '../../../components/ui/Feedback.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { classApi } from '../../../services/endpoints/academic.api.js';
import { examApi } from '../../../services/endpoints/exams.api.js';
import { marksApi } from '../../../services/endpoints/marks.api.js';
import { useAuthStore } from '../../../stores/auth.store.js';
import { useSelectionStore } from '../../../stores/selection.store.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import { loadMarksExcelSheet, loadSingleMarksExcelSheet } from '../../../utils/excel-export.js';
import { formatDateTime } from '../../../utils/format.js';
import { formatExamHeldAt } from '../../../utils/marks-details.js';
import { getClassCardColors } from '../../../utils/class-colors.js';
import type {
  AssessmentComponent,
  ExamEvaluationType,
  MarksheetDetail,
  MarksheetListItem,
  MarksheetStatus,
  SubjectEvaluation,
} from '../../../types/domain.js';
import { SubjectDeadlineModal } from '../components/SubjectDeadlineModal.js';
import { evaluationLabel } from '../utils/marks-ui.js';
import { MarksUpdateModal } from './MarksUpdateModal.js';

/** Teacher-facing submission deadline: highlights overdue and soon-due marksheets. */
function submissionDeadline(endAt: string | null, status: MarksheetStatus) {
  if (!endAt) {
    return { classes: 'bg-slate-50 text-[#64748B]', text: 'No submission deadline set' };
  }
  const remaining = new Date(endAt).getTime() - Date.now();
  const actionable = status === 'DRAFT' || status === 'REJECTED';
  const soon = remaining <= 3 * 24 * 60 * 60 * 1000;
  if (actionable && remaining < 0) {
    return {
      classes: 'bg-rose-50 text-rose-700',
      text: `Submission overdue — was due ${formatDateTime(endAt)}`,
    };
  }
  if (actionable && soon) {
    return {
      classes: 'bg-amber-50 text-amber-800',
      text: `Due soon — last date to submit ${formatDateTime(endAt)}`,
    };
  }
  return {
    classes: 'bg-teal-50 text-[#0F766E]',
    text: `Last date to submit: ${formatDateTime(endAt)}`,
  };
}

interface EvaluationCompletionRow {
  key: string;
  label: string;
  type: string;
  name: string;
  maxMarks: number;
  completion: number;
  counts: { present: number; absent: number; exempted: number; missing: number; total: number };
  deadlineAt: string | null;
  status: MarksheetStatus | null;
  marksheetId: string | null;
}

interface SubjectMarksGroup {
  key: string;
  examId: string;
  examName: string;
  examStatus: MarksheetListItem['examStatus'];
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectConfigId: string | null;
  configEvaluations: SubjectEvaluation[];
  academicYearName: string;
  teacherName: string | null;
  fullMarks: number;
  marksEntryWindow: MarksheetListItem['marksEntryWindow'];
  marksEntryEndAt: string | null;
  lastModifiedAt: string | null;
  sheets: MarksheetListItem[];
  evaluationRows: EvaluationCompletionRow[];
  totalStudents: number;
  resolved: number;
  totalSlots: number;
  completion: number;
  status: MarksheetStatus;
  primaryMarksheetId: string | null;
}

function deriveEvaluationStatus(
  sheetStatus: MarksheetStatus | null | undefined,
  counts: EvaluationCompletionRow['counts'],
  lifecycleStatus?: MarksheetStatus | null,
): MarksheetStatus | null {
  const resolved = counts.present + counts.absent + counts.exempted;
  if (resolved === 0) return lifecycleStatus ?? null;
  const complete = counts.total > 0 && counts.missing === 0 && resolved >= counts.total;
  if (lifecycleStatus) return lifecycleStatus;
  if (complete) return sheetStatus ?? null;
  if (sheetStatus === 'REJECTED') return 'REJECTED';
  return 'DRAFT';
}

function deriveSubjectStatus(
  statuses: Array<MarksheetStatus | null>,
  allEvaluationsComplete: boolean,
): MarksheetStatus {
  const active = statuses.filter((status): status is MarksheetStatus => Boolean(status));
  const set = new Set(active);
  if (set.has('REJECTED')) return 'REJECTED';
  if (!allEvaluationsComplete) return 'DRAFT';
  if (set.has('SUBMITTED')) return 'SUBMITTED';
  const approved = new Set<MarksheetStatus>(['VERIFIED', 'APPROVED', 'COMPLETED', 'PUBLISHED']);
  if (active.length > 0 && active.every((status) => approved.has(status))) {
    return active.includes('PUBLISHED') ? 'PUBLISHED' : 'VERIFIED';
  }
  return 'DRAFT';
}

function RadialProgress({
  value,
  size = 40,
  stroke = 4,
  tone = 'default',
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  tone?: 'default' | 'success' | 'danger' | 'muted';
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const palette =
    tone === 'success'
      ? { track: 'stroke-emerald-100', bar: 'stroke-emerald-600', text: 'text-emerald-700' }
      : tone === 'danger'
        ? { track: 'stroke-rose-100', bar: 'stroke-rose-500', text: 'text-rose-700' }
        : tone === 'muted'
          ? { track: 'stroke-slate-200', bar: 'stroke-slate-400', text: 'text-[#64748B]' }
          : { track: 'stroke-indigo-100', bar: 'stroke-[#4F46E5]', text: 'text-[#4338CA]' };
  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={label ?? `${clamped}% complete`}
      title={label ?? `${clamped}% complete`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className={palette.track}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={`${palette.bar} transition-all duration-500`}
        />
      </svg>
      <span className={`absolute font-mono text-[9px] font-bold leading-none ${palette.text}`}>
        {clamped}
      </span>
    </div>
  );
}

const WORKFLOW_APPROVED = new Set<MarksheetStatus>(['VERIFIED', 'APPROVED', 'COMPLETED', 'PUBLISHED']);

function workflowStage(status: MarksheetStatus | null) {
  if (!status) return 'DRAFTED' as const;
  if (status === 'REJECTED') return 'RETURNED' as const;
  if (status === 'SUBMITTED') return 'SUBMITTED' as const;
  if (WORKFLOW_APPROVED.has(status)) return 'APPROVED' as const;
  return 'DRAFTED' as const;
}

function WorkflowFlow({
  rows,
}: {
  rows: Array<{ key: string; status: MarksheetStatus | null; completion: number }>;
}) {
  const total = rows.length;
  const counts = { DRAFTED: 0, SUBMITTED: 0, APPROVED: 0, RETURNED: 0 };
  for (const row of rows) counts[workflowStage(row.status)] += 1;
  const drafted = counts.DRAFTED + counts.RETURNED;
  const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 100));

  const stages = [
    {
      key: 'DRAFTED',
      label: 'Drafted',
      count: drafted,
      pct: pct(drafted),
      color: 'bg-[#0EA5A6]',
      track: 'bg-teal-100',
      text: 'text-teal-700',
      dot: 'bg-[#0EA5A6]',
      note: 'multi-user',
    },
    {
      key: 'SUBMITTED',
      label: 'Submitted',
      count: counts.SUBMITTED,
      pct: pct(counts.SUBMITTED),
      color: 'bg-amber-500',
      track: 'bg-amber-100',
      text: 'text-amber-700',
      dot: 'bg-amber-500',
      note: null,
    },
    {
      key: 'APPROVED',
      label: 'Approved',
      count: counts.APPROVED,
      pct: pct(counts.APPROVED),
      color: 'bg-emerald-500',
      track: 'bg-emerald-100',
      text: 'text-emerald-700',
      dot: 'bg-emerald-500',
      note: null,
    },
  ] as const;

  return (
    <div className="rounded-lg border border-[#EEF2F7] bg-white px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-wide text-[#94A3B8]">Workflow</p>
        <div className="flex items-center gap-2 text-[10px] text-[#64748B]">
          {counts.RETURNED > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
              {counts.RETURNED} returned
            </span>
          )}
          <span className="font-medium">{total} eval{total === 1 ? '' : 's'}</span>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-[minmax(0,1.2fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-1.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 shrink-0 rounded-full ${stages[0].dot}`} />
            <span className="truncate text-[10px] font-semibold text-[#475569]">{stages[0].label}</span>
          </div>
          <div className="mt-1.5 flex gap-0.5" aria-label="Draft branches">
            {total === 0 ? (
              <div className="h-2 w-full rounded-full bg-slate-100" />
            ) : (
              rows.map((row) => {
                const stage = workflowStage(row.status);
                const isDraftBranch = stage === 'DRAFTED' || stage === 'RETURNED';
                return (
                  <div
                    key={row.key}
                    title={`${stage === 'RETURNED' ? 'Returned/redraft' : stage === 'DRAFTED' ? 'Drafted' : stage.toLowerCase()}`}
                    className={`h-2 min-w-0 flex-1 rounded-full ${
                      stage === 'RETURNED'
                        ? 'bg-rose-400'
                        : isDraftBranch
                          ? 'bg-[#14B8A6]'
                          : 'bg-teal-100'
                    }`}
                  />
                );
              })
            )}
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-1">
            <span className={`font-mono text-[10px] font-bold ${stages[0].text}`}>{stages[0].pct}%</span>
            <span className="text-[10px] text-[#94A3B8]">{stages[0].count}/{total}</span>
          </div>
          <p className="mt-0.5 text-[9px] leading-tight text-[#94A3B8]">branch drafts before submit</p>
        </div>

        <div className="flex items-center self-center pt-3 text-[#CBD5E1]" aria-hidden="true">
          <svg width="18" height="12" viewBox="0 0 18 12" fill="none" className="shrink-0">
            <path d="M1 3H10M1 9H10M10 3C12 3 12 6 14 6M10 9C12 9 12 6 14 6M14 6H17" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 shrink-0 rounded-full ${stages[1].dot}`} />
            <span className="truncate text-[10px] font-semibold text-[#475569]">{stages[1].label}</span>
          </div>
          <div className={`mt-1.5 h-2 w-full overflow-hidden rounded-full ${stages[1].track}`}>
            <div className={`h-full rounded-full transition-all duration-500 ${stages[1].color}`} style={{ width: `${stages[1].pct}%` }} />
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-1">
            <span className={`font-mono text-[10px] font-bold ${stages[1].text}`}>{stages[1].pct}%</span>
            <span className="text-[10px] text-[#94A3B8]">{stages[1].count}/{total}</span>
          </div>
        </div>

        <div className="flex items-center self-center pt-3 text-[#CBD5E1]" aria-hidden="true">
          <ArrowRight className="h-3.5 w-3.5" />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 shrink-0 rounded-full ${stages[2].dot}`} />
            <span className="truncate text-[10px] font-semibold text-[#475569]">{stages[2].label}</span>
          </div>
          <div className={`mt-1.5 h-2 w-full overflow-hidden rounded-full ${stages[2].track}`}>
            <div className={`h-full rounded-full transition-all duration-500 ${stages[2].color}`} style={{ width: `${stages[2].pct}%` }} />
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-1">
            <span className={`font-mono text-[10px] font-bold ${stages[2].text}`}>{stages[2].pct}%</span>
            <span className="text-[10px] text-[#94A3B8]">{stages[2].count}/{total}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Each evaluation's deadline is the end of its own scheduled exam. */
function evaluationDeadlineAt(examDate: string | null | undefined, endTime: string | null | undefined) {
  if (!examDate || !endTime) return null;
  const normalized = /^\d{2}:\d{2}$/.test(endTime) ? `${endTime}:00` : endTime;
  const value = new Date(`${examDate}T${normalized}`);
  return Number.isNaN(value.getTime()) ? null : value.toISOString();
}

export const MarksManagementPage: React.FC = () => {
  const role = useAuthStore((state) => state.user?.role);
  const userId = useAuthStore((state) => state.user?.id);
  const rememberedExamId = useSelectionStore((state) => state.examId);
  const rememberedClassId = useSelectionStore((state) => state.classId);
  const setRememberedExamId = useSelectionStore((state) => state.setExamId);
  const setRememberedClassId = useSelectionStore((state) => state.setClassId);
  const [searchParams, setSearchParams] = useSearchParams();
  const marksheetParam = searchParams.get('marksheet');
  const [importOpen, setImportOpen] = useState(false);
  const [selectedMarksheetId, setSelectedMarksheetId] = useState<string | null>(marksheetParam);
  const [draftedMarksheetId, setDraftedMarksheetId] = useState<string | null>(null);
  const [deadlineSubject, setDeadlineSubject] = useState<SubjectMarksGroup | null>(null);
  const { year: activeYear } = useActiveAcademicYear();
  const examId = searchParams.get('exam') ?? rememberedExamId;
  const classId = searchParams.get('class') ?? rememberedClassId;
  const rapidEntryQuery = new URLSearchParams({
    ...(examId ? { exam: examId } : {}),
    ...(classId ? { class: classId } : {}),
  }).toString();
  const rapidEntryPath = `/${role === 'TEACHER' ? 'teacher' : 'schooladmin'}/marks/rapid${
    rapidEntryQuery ? `?${rapidEntryQuery}` : ''
  }`;

  const updateParams = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    if (marksheetParam) setSelectedMarksheetId(marksheetParam);
  }, [marksheetParam]);

  const setExamSelection = (nextExamId: string) => {
    setRememberedExamId(nextExamId);
    updateParams({ exam: nextExamId || undefined });
  };

  const setClassSelection = (nextClassId: string) => {
    setRememberedClassId(nextClassId);
    updateParams({ class: nextClassId || undefined });
  };

  const examsQuery = useQuery({
    queryKey: ['examinations', 'marks-filter', { academicYearId: activeYear?.id }],
    queryFn: () => examApi.list({ academicYearId: activeYear?.id }),
    staleTime: 30_000,
  });
  const classesQuery = useQuery({
    queryKey: ['classes', 'ACTIVE'],
    queryFn: () => classApi.list('ACTIVE'),
    staleTime: 5 * 60_000,
  });
  // Subject cards must aggregate every evaluation for the selected filters,
  // so fetch all pages instead of counting only the current paginated slice.
  const marksheetsQuery = useQuery({
    queryKey: ['marksheets', 'subject-cards', { examId, classId, academicYearId: activeYear?.id }],
    queryFn: async () => {
      const base = {
        examinationId: examId || undefined,
        classId: classId || undefined,
        academicYearId: activeYear?.id,
      };
      const first = await marksApi.list({ ...base, page: 1, pageSize: 100 });
      const extraPages = Math.max(0, first.meta.totalPages - 1);
      const rest = await Promise.all(
        Array.from({ length: extraPages }, (_, index) =>
          marksApi.list({ ...base, page: index + 2, pageSize: 100 }),
        ),
      );
      return [first, ...rest].flatMap((pageData) => pageData.data);
    },
    staleTime: 15_000,
  });
  const exportMarksheetsQuery = useQuery({
    queryKey: ['marksheets', 'single-export-list', { examId, classId, academicYearId: activeYear?.id }],
    queryFn: () =>
      marksApi.list({
        examinationId: examId || undefined,
        classId: classId || undefined,
        academicYearId: activeYear?.id,
        pageSize: 100,
      }),
    enabled: role === 'TEACHER' && Boolean(examId && classId),
    staleTime: 30_000,
  });
  const exportMarksheetIds = exportMarksheetsQuery.data?.data.map((sheet) => sheet.id) ?? [];
  const exportDetailsQuery = useQuery({
    queryKey: ['marksheets', 'single-export-details', exportMarksheetIds],
    queryFn: () => Promise.all(exportMarksheetIds.map((id) => marksApi.get(id))),
    enabled: role === 'TEACHER' && exportMarksheetIds.length > 0,
    staleTime: 30_000,
  });
  const exams = examsQuery.data ?? [];
  const classes = classesQuery.data ?? [];
  const marksheets = marksheetsQuery.data ?? [];

  const subjectConfigs = useMemo(() => {
    const map = new Map<string, { id: string; evaluations: SubjectEvaluation[] }>();
    for (const exam of exams) {
      for (const examClass of exam.classes ?? []) {
        for (const subject of examClass.subjects ?? []) {
          map.set(`${exam.id}:${examClass.classId}:${subject.subjectId}`, {
            id: subject.id,
            evaluations: subject.evaluations ?? [],
          });
        }
      }
    }
    return map;
  }, [exams]);

  const evaluationOptions = Array.from(
    new Set((exams.find((exam) => exam.id === examId)?.evaluations ?? []).map((item) => item.type)),
  ).map((type) => ({
    value: type,
    label: type === 'WRITTEN' ? 'Written marks' : 'Oral marks',
  }));

  const singleExportTargets = useMemo(() => {
    const targets = new Map<string, { detail: MarksheetDetail; component: AssessmentComponent }>();
    for (const detail of exportDetailsQuery.data ?? []) {
      if (role === 'TEACHER' && detail.teacher?.id !== userId) continue;
      for (const component of detail.components) {
        targets.set(`${detail.id}:${component.id}`, { detail, component });
      }
    }
    return targets;
  }, [exportDetailsQuery.data, role, userId]);
  const singleExportOptions = useMemo(
    () =>
      Array.from(singleExportTargets, ([value, { detail, component }]) => ({
        value,
        label: `${detail.subject.name} · ${component.name} (${component.maxMarks})`,
      })),
    [singleExportTargets],
  );

  const marksheetsByClass = useMemo(() => {
    const classMap = new Map<string, { classId: string; className: string; items: SubjectMarksGroup[] }>();
    const subjectMap = new Map<string, SubjectMarksGroup>();

    for (const marksheet of marksheets) {
      const subjectKey = `${marksheet.examId}:${marksheet.classId}:${marksheet.subjectId}`;
      let group = subjectMap.get(subjectKey);
      if (!group) {
        group = {
          key: subjectKey,
          examId: marksheet.examId,
          examName: marksheet.examName,
          examStatus: marksheet.examStatus,
          classId: marksheet.classId,
          className: marksheet.className,
          subjectId: marksheet.subjectId,
          subjectName: marksheet.subjectName,
          subjectConfigId: subjectConfigs.get(subjectKey)?.id ?? null,
          configEvaluations: subjectConfigs.get(subjectKey)?.evaluations ?? [],
          academicYearName: marksheet.academicYearName,
          teacherName: marksheet.teacherName,
          fullMarks: marksheet.fullMarks,
          marksEntryWindow: marksheet.marksEntryWindow,
          marksEntryEndAt: marksheet.marksEntryEndAt,
          lastModifiedAt: marksheet.lastModifiedAt,
          sheets: [],
          evaluationRows: [],
          totalStudents: marksheet.totalStudents,
          resolved: 0,
          totalSlots: 0,
          completion: 0,
          status: 'DRAFT',
          primaryMarksheetId: null,
        };
        subjectMap.set(subjectKey, group);
        let classGroup = classMap.get(marksheet.classId);
        if (!classGroup) {
          classGroup = { classId: marksheet.classId, className: marksheet.className, items: [] };
          classMap.set(marksheet.classId, classGroup);
        }
        classGroup.items.push(group);
      }
      group.sheets.push(marksheet);
    }

    for (const group of subjectMap.values()) {
      const expected = group.configEvaluations;
      const templates = expected.length
        ? expected.map((item) => ({
            type: item.type,
            name: evaluationLabel(item.type),
            maxMarks: item.fullMarks,
            deadlineAt: item.marksEntryDeadline || evaluationDeadlineAt(item.examDate, item.endTime),
          }))
        : Array.from(
            new Map(
              group.sheets
                .flatMap((sheet) => [
                  ...(sheet.evaluations ?? []),
                  ...(sheet.evaluation ? [sheet.evaluation] : []),
                ])
                .map((evaluation) => [evaluation.type, evaluation]),
            ).values(),
          ).map((evaluation) => ({
            type: evaluation.type,
            name: evaluation.name || evaluationLabel(evaluation.type),
            maxMarks: evaluation.maxMarks,
            deadlineAt: evaluation.marksEntryDeadline,
          }));

      group.evaluationRows = templates.map((template) => {
        const sheet =
          group.sheets.find((item) => item.evaluations?.some((row) => row.type === template.type)) ??
          group.sheets.find((item) => item.evaluation?.type === template.type) ??
          group.sheets.find(
            (item) => evaluationLabel(item.evaluation?.type ?? '') === template.name,
          );
        const rowEvaluation = sheet?.evaluations?.find((row) => row.type === template.type);
        const headerEvaluation =
          sheet?.evaluation?.type === template.type ? sheet.evaluation : null;
        const evaluation = rowEvaluation ?? headerEvaluation;
        const counts = rowEvaluation?.counts ?? sheet?.evaluationCounts ?? {
          present: 0,
          absent: 0,
          exempted: 0,
          missing: group.totalStudents,
          total: group.totalStudents,
        };
        return {
          key: `${template.type}:${template.name}`,
          label: template.name,
          type: template.type,
          name: evaluation?.name ?? template.name,
          maxMarks: template.maxMarks,
          completion:
            rowEvaluation?.completion ??
            (headerEvaluation ? (sheet?.evaluationCompletion ?? 0) : 0),
          counts,
          deadlineAt: evaluation?.marksEntryDeadline ?? template.deadlineAt,
          status: deriveEvaluationStatus(
            sheet?.status,
            counts,
            rowEvaluation?.status ??
              (headerEvaluation
                ? sheet?.evaluations?.find((item) => item.componentId === headerEvaluation.id)?.status
                : undefined),
          ),
          marksheetId: sheet?.id ?? null,
        };
      });

      const first = group.sheets[0];
      if (!first) continue;
      group.totalStudents = Math.max(...group.sheets.map((sheet) => sheet.totalStudents));
      group.resolved = group.evaluationRows.reduce(
        (sum, row) => sum + row.counts.present + row.counts.absent + row.counts.exempted,
        0,
      );
      group.totalSlots = group.totalStudents * group.evaluationRows.length;
      group.completion =
        group.totalSlots === 0 ? 0 : Math.round((group.resolved / group.totalSlots) * 100);
      group.status = deriveSubjectStatus(
        group.evaluationRows.map((row) => row.status),
        group.totalSlots > 0 && group.resolved >= group.totalSlots,
      );
      group.primaryMarksheetId =
        group.sheets.find((sheet) => sheet.status === 'DRAFT' || sheet.status === 'REJECTED')?.id
        ?? first.id;
      group.fullMarks = group.evaluationRows.reduce((sum, row) => sum + row.maxMarks, 0) || first.fullMarks;
      group.marksEntryEndAt = first.marksEntryEndAt;
      group.marksEntryWindow = first.marksEntryWindow;
      group.lastModifiedAt = group.sheets
        .map((sheet) => sheet.lastModifiedAt)
        .filter((value): value is string => Boolean(value))
        .sort()
        .at(-1) ?? null;
    }

    return Array.from(classMap.values());
  }, [marksheets, subjectConfigs]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={role === 'TEACHER' ? 'My Marks' : 'Marks'}
        description={
          role === 'TEACHER'
            ? 'Review your marks, track statuses and submission deadlines, and update open marksheets.'
            : 'View marks entered by teachers and update them where permitted.'
        }
        help={
          role === 'TEACHER'
            ? 'Deadlines and submission states apply to each evaluation, not to the whole marksheet.'
            : 'Approvals are per evaluation. A submitted evaluation waits in your review queue until you accept or return it.'
        }
        breadcrumbs={[
          { label: role === 'TEACHER' ? 'Teaching Duty' : 'Academic Records' },
          { label: 'Marks' },
        ]}
        iconAccent={SCREEN_ACCENTS.marks}
        actions={
          <>
            <Link
              to={rapidEntryPath}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#C7D2FE] bg-indigo-50 px-4 text-sm font-semibold text-[#4338CA] transition-colors hover:bg-indigo-100"
            >
              <Keyboard className="h-4 w-4" /> Rapid entry
            </Link>
            {role === 'TEACHER' ? (
              <ExcelDownloadButton
                title="Export marks Excel"
                description="Choose a subject and evaluation, preview the rows, then export a spreadsheet you can edit and upload again."
                options={singleExportOptions}
                disabled={exportDetailsQuery.isLoading || singleExportOptions.length === 0}
                disabledTitle={
                  exportDetailsQuery.isLoading
                    ? 'Loading your subjects…'
                    : !examId || !classId
                      ? 'Select an examination and class before exporting marks'
                      : 'No subject evaluations are available to export'
                }
                loadSheet={async (option) => {
                  const target = singleExportTargets.get(option ?? '');
                  if (!target) throw new Error('Choose a subject and evaluation to export.');
                  return loadSingleMarksExcelSheet(target.detail, target.component);
                }}
              />
            ) : (
              <ExcelDownloadButton
                title="Export marks Excel"
                description="Preview the marks rows and subject columns before exporting a spreadsheet you can edit and upload again."
                options={evaluationOptions}
                disabled={!examId || !classId || evaluationOptions.length === 0}
                disabledTitle={
                  !examId || !classId
                    ? 'Select an examination and class before exporting marks'
                    : 'The selected examination has no evaluation types'
                }
                loadSheet={async (option) =>
                  loadMarksExcelSheet({
                    examinationId: examId!,
                    classId: classId!,
                    evaluationType: (option ?? evaluationOptions[0]?.value) as ExamEvaluationType,
                  })
                }
              />
            )}
            <Button onClick={() => setImportOpen(true)}>
              <FileUp className="h-4 w-4" /> Upload Excel
            </Button>
          </>
        }
      />

      <ClassSelectorCard
        classes={classes}
        value={classId}
        onChange={setClassSelection}
        label="Class"
        loading={classesQuery.isLoading}
      />

      <ExamSelectorCard
        exams={exams}
        value={examId}
        onChange={setExamSelection}
        label="Examination"
        loading={examsQuery.isLoading}
        ariaLabel="Filter by examination"
        action={
          <>
            {role === 'SCHOOL_ADMIN' && (
              <Link
                to="/schooladmin/exams"
                className="text-[11px] font-semibold text-[#0F766E] hover:underline"
              >
                Configure examinations
              </Link>
            )}
          </>
        }
      />

      {marksheetsQuery.isLoading && <LoadingState label="Loading marks…" />}
      {marksheetsQuery.error && (
        <ErrorBanner
          error={marksheetsQuery.error}
          title="Could not load marks"
          onRetry={() => void marksheetsQuery.refetch()}
        />
      )}
      {!marksheetsQuery.isLoading && !marksheetsQuery.error && marksheets.length === 0 && (
        <EmptyState
          title={role === 'TEACHER' ? 'No marks assigned' : 'No marks found'}
          description={
            role === 'TEACHER'
              ? 'Your administrator must authorize you for an examination subject before marks appear here.'
              : 'Configure an examination and select a class to start recording marks.'
          }
          icon={ClipboardList}
        />
      )}

      <div className="space-y-3 sm:space-y-5">
        {marksheetsByClass.map((group) => {
          const colors = getClassCardColors(group.classId);
          return (
          <section
            key={group.classId}
            className={`overflow-hidden rounded-xl border shadow-xs sm:rounded-2xl ${colors.card}`}
          >
            <div className={`flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 sm:px-5 sm:py-3 ${colors.header}`}>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#0F172A] sm:text-sm">
                  {group.className}
                </h2>
                <p className="mt-0.5 text-[11px] font-medium text-[#64748B]">
                  {group.items.length} subject{group.items.length === 1 ? '' : 's'} ·{' '}
                  {group.items.reduce((sum, item) => sum + item.evaluationRows.length, 0)} evaluation
                  {group.items.reduce((sum, item) => sum + item.evaluationRows.length, 0) === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 p-2.5 sm:gap-4 sm:p-5 md:grid-cols-2 xl:grid-cols-3">
              {group.items.map((subject) => {
                const primary = subject.sheets.find(
                  (sheet) => sheet.id === subject.primaryMarksheetId,
                ) ?? subject.sheets[0];
                const canUpdate = subject.status === 'DRAFT' || subject.status === 'REJECTED';
                const subjectComplete =
                  subject.totalSlots > 0 && subject.resolved === subject.totalSlots;
                const remainingEntries = Math.max(0, subject.totalSlots - subject.resolved);
                return (
                  <article
                    key={subject.key}
                    className="flex min-w-0 flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-3 shadow-xs transition-shadow hover:shadow-md sm:rounded-xl sm:p-4"
                  >
                    <div>
                      <div className="mb-2 flex items-start justify-between gap-2 sm:mb-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <p className="truncate text-[11px] font-semibold text-[#64748B]">
                              {subject.examName}
                            </p>
                            <span className="text-[10px] text-[#CBD5E1]">•</span>
                            <p className="truncate text-[11px] text-[#64748B]">
                              {subject.academicYearName}
                            </p>
                          </div>
                          <h3 className="mt-0.5 text-sm font-bold text-[#0F172A] sm:text-base">
                            {subject.subjectName}
                          </h3>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge status={subject.status} />
                          {role === 'SCHOOL_ADMIN' && (
                            <button
                              type="button"
                              aria-label={`Set evaluation deadlines for ${subject.subjectName}`}
                              title="Set evaluation deadlines"
                              onClick={() => setDeadlineSubject(subject)}
                              className="rounded-lg p-1.5 text-[#0F766E] transition-colors hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
                            >
                              <Clock3 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-[#475569]">
                        <span
                          className="inline-flex min-w-0 items-center gap-1"
                          title={
                            primary?.schedule
                              ? `Exam held at ${formatExamHeldAt(primary.schedule)}`
                              : 'Exam not scheduled'
                          }
                        >
                          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                          <span className="truncate font-medium">
                            {formatExamHeldAt(primary?.schedule ?? null)}
                          </span>
                        </span>
                        <span
                          className="inline-flex min-w-0 items-center gap-1"
                          title={`Assigned to ${subject.teacherName ?? 'Unassigned'}`}
                        >
                          <UserRound className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                          <span className="truncate font-medium">
                            {subject.teacherName ?? 'Unassigned'}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1" title="Full marks">
                          <Award className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                          <span className="font-mono font-semibold text-[#0F172A]">
                            {subject.fullMarks}
                          </span>
                          <span className="text-[#94A3B8]">marks</span>
                        </span>
                      </div>

                      {subject.examStatus === 'LOCKED' && (
                        <p className="mt-1.5 text-[11px] font-semibold text-purple-700 sm:mt-2">
                          Examination locked — marks entry is closed.
                        </p>
                      )}

                      <div className="mt-3 space-y-2 sm:mt-4">
                        <WorkflowFlow rows={subject.evaluationRows} />

                        <div className="rounded-lg border border-[#EEF2F7] bg-[#FAFCFF] px-2.5 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-[#94A3B8]">
                              Evaluation timeline
                            </p>
                            <p className="text-[10px] font-semibold text-[#64748B]">
                              {subject.resolved}/{subject.totalSlots} entries
                              {remainingEntries > 0 ? ` · ${remainingEntries} left` : ' · complete'}
                            </p>
                          </div>

                          <div className="mt-2">
                            {subject.evaluationRows.length === 0 ? (
                              <div className="flex items-center gap-2.5">
                                <RadialProgress
                                  value={subject.completion}
                                  size={32}
                                  stroke={3}
                                  tone={subjectComplete ? 'success' : subject.completion === 0 ? 'muted' : 'default'}
                                  label={`Subject completion ${subject.completion}%`}
                                />
                                <span className="text-[11px] text-[#64748B]">No evaluations configured</span>
                              </div>
                            ) : (
                              <div className="space-y-0">
                                {subject.evaluationRows.map((row, index) => {
                                  const rowDeadline = row.deadlineAt
                                    ? submissionDeadline(row.deadlineAt, row.status ?? 'DRAFT')
                                    : null;
                                  const isLast = index === subject.evaluationRows.length - 1;
                                  const stage = workflowStage(row.status);
                                  const rejected = stage === 'RETURNED';
                                  const tone = rejected
                                    ? 'danger'
                                    : stage === 'APPROVED'
                                      ? 'success'
                                      : row.completion > 0 || row.status
                                        ? 'default'
                                        : 'muted';
                                  const stageLabel =
                                    stage === 'RETURNED'
                                      ? 'Returned for redraft'
                                      : stage === 'SUBMITTED'
                                        ? 'Submitted'
                                        : stage === 'APPROVED'
                                          ? 'Approved'
                                          : 'Drafted';
                                  return (
                                    <div key={row.key} className="flex gap-2.5">
                                      <div className="flex w-7 shrink-0 flex-col items-center">
                                        <RadialProgress
                                          value={row.completion}
                                          size={28}
                                          stroke={3}
                                          tone={tone}
                                          label={`${row.label} ${row.completion}% complete`}
                                        />
                                        {!isLast && (
                                          <div className="relative mt-1 w-1 flex-1 min-h-4 rounded-full bg-[#E9EEF5]">
                                            <div
                                              className={`absolute inset-x-0 top-0 rounded-full transition-all duration-500 ${
                                                rejected
                                                  ? 'bg-rose-400'
                                                  : stage === 'APPROVED'
                                                    ? 'bg-emerald-400'
                                                    : stage === 'SUBMITTED'
                                                      ? 'bg-amber-400'
                                                      : 'bg-[#818CF8]'
                                              }`}
                                              style={{ height: `${Math.max(0, Math.min(100, row.completion))}%` }}
                                              aria-hidden="true"
                                            />
                                          </div>
                                        )}
                                      </div>
                                      <div className={`min-w-0 flex-1 ${isLast ? 'pb-0' : 'pb-2.5'}`}>
                                        <div className="flex flex-wrap items-start gap-x-2 gap-y-1 rounded-lg bg-white px-2 py-1.5 shadow-2xs ring-1 ring-[#EEF2F7]">
                                          <button
                                            type="button"
                                            disabled={!row.marksheetId}
                                            onClick={() =>
                                              row.marksheetId && setSelectedMarksheetId(row.marksheetId)
                                            }
                                            title={row.name}
                                            className="min-w-0 flex-1 text-left"
                                          >
                                            <span className="block truncate text-[11px] font-semibold text-[#334155] hover:text-[#4338CA]">
                                              {row.label}
                                              {row.maxMarks != null && (
                                                <span className="ml-1 font-normal text-[#94A3B8]">
                                                  ({row.maxMarks})
                                                </span>
                                              )}
                                            </span>
                                            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[#64748B]">
                                              <span className={`font-semibold ${
                                                rejected ? 'text-rose-600' : stage === 'APPROVED' ? 'text-emerald-700' : stage === 'SUBMITTED' ? 'text-amber-700' : 'text-[#475569]'
                                              }`}>
                                                {stageLabel}
                                              </span>
                                              <span className="text-[#CBD5E1]">·</span>
                                              <span className="font-mono font-semibold text-[#475569]">
                                                {row.counts.present + row.counts.absent + row.counts.exempted}/{row.counts.total} entered
                                              </span>
                                              <span
                                                title={rowDeadline?.text ?? 'No evaluation deadline set'}
                                                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold ${
                                                  rowDeadline?.classes ?? 'bg-slate-100 text-[#64748B]'
                                                }`}
                                              >
                                                <Clock3 className="h-3 w-3 shrink-0" />
                                                <span className="truncate">
                                                  {row.deadlineAt ? formatDateTime(row.deadlineAt) : 'No deadline'}
                                                </span>
                                              </span>
                                            </span>
                                          </button>
                                          <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                                            {row.status ? (
                                              <Badge status={row.status} />
                                            ) : (
                                              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-[#64748B]">
                                                Not started
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2.5 sm:mt-4 sm:pt-3">
                      <span
                        title={
                          subject.lastModifiedAt
                            ? `Saved ${formatDateTime(subject.lastModifiedAt)}`
                            : 'Never saved'
                        }
                        className="min-w-0 flex-1 truncate text-[10px] text-[#94A3B8] sm:text-[11px]"
                      >
                        {subject.lastModifiedAt
                          ? `Saved ${formatDateTime(subject.lastModifiedAt)}`
                          : 'Never saved'}
                      </span>
                      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                        <button
                          type="button"
                          disabled={!primary}
                          onClick={() => primary && setDraftedMarksheetId(primary.id)}
                          aria-label={`Drafted marks for ${subject.subjectName}`}
                          title={
                            canUpdate
                              ? 'Edit drafted marks, add remarks and submit for approval'
                              : 'Review marks and propose a marks update request'
                          }
                          className="flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#334155] transition-colors hover:bg-slate-50 disabled:opacity-50 sm:gap-1.5 sm:rounded-xl sm:px-2.5 sm:text-xs"
                        >
                          <ClipboardList className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />
                          <span className="2xl:hidden">Draft</span>
                          <span className="hidden 2xl:inline">Drafted marks</span>
                        </button>
                        <button
                          type="button"
                          disabled={!primary}
                          onClick={() => primary && setSelectedMarksheetId(primary.id)}
                          aria-label={`View marks for ${subject.subjectName}`}
                          className="flex items-center gap-1 rounded-lg bg-[#4F46E5] px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#4338CA] disabled:opacity-50 sm:gap-1.5 sm:rounded-xl sm:px-3.5 sm:text-xs"
                        >
                          <span className="2xl:hidden">View</span>
                          <span className="hidden 2xl:inline">View marks</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
        })}
      </div>

      <ExcelImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        type="MARKS"
        academicYearId={activeYear?.id}
        initialClassId={classId}
        initialExamId={examId}
        allowCombinedMarksLayout={role !== 'TEACHER'}
        assignedTeacherId={role === 'TEACHER' ? userId : undefined}
      />

      <MarksUpdateModal
        open={selectedMarksheetId !== null}
        marksheetId={selectedMarksheetId}
        onClose={() => {
          setSelectedMarksheetId(null);
          if (marksheetParam) updateParams({ marksheet: undefined });
        }}
      />
      <DraftedMarksModal
        open={draftedMarksheetId !== null}
        marksheetId={draftedMarksheetId}
        onClose={() => setDraftedMarksheetId(null)}
      />
      <SubjectDeadlineModal
        open={deadlineSubject !== null}
        subjectConfigId={deadlineSubject?.subjectConfigId ?? null}
        subjectName={deadlineSubject?.subjectName ?? ''}
        className={deadlineSubject?.className ?? ''}
        examName={deadlineSubject?.examName ?? ''}
        evaluations={deadlineSubject?.configEvaluations ?? []}
        onClose={() => setDeadlineSubject(null)}
      />
    </div>
  );
};
