import { Fragment, useEffect, useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  RefreshCw,
  TriangleAlert,
  Users,
} from 'lucide-react';
import { ClassSelectorCard } from '../../../components/academic/ClassSelectorCard.js';
import { ExamSelectorCard } from '../../../components/academic/ExamSelectorCard.js';
import { EmptyState, ErrorBanner, LoadingState, Pill, type PillTone } from '../../../components/ui/Feedback.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import { resultsApi } from '../../../services/endpoints/results.api.js';
import { LIVE_REFRESH_MS } from '../../../services/cache/cache-policy.js';
import { examApi } from '../../../services/endpoints/exams.api.js';
import { useAuthStore } from '../../../stores/auth.store.js';
import { useSelectionStore } from '../../../stores/selection.store.js';
import type {
  ClassResultRow,
  ClassResultSubject,
  ClassResultSubjectMark,
} from '../../../types/results.js';
import { formatDateTime } from '../../../utils/format.js';

const formatNumber = (value: number): string => {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '');
};

const formatPercent = (value: number | null | undefined): string =>
  value === null || value === undefined ? '—' : `${value.toFixed(2)}%`;

const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

const percentWidth = (value: number | null | undefined): string =>
  `${Math.max(0, Math.min(100, value ?? 0))}%`;

const resultTone = (status: ClassResultRow['resultStatus']): PillTone =>
  status === 'PASS' ? 'success' : status === 'FAIL' ? 'danger' : 'warning';

function evaluationValue(mark: ClassResultSubjectMark, type: string): string {
  if (mark.outcome === 'ABSENT') return 'AB';
  if (mark.outcome === 'EXEMPT') return 'EX';
  const evaluation = mark.evaluations.find((item) => item.type === type);
  if (!evaluation || evaluation.obtained === null) return '—';
  return formatNumber(evaluation.obtained);
}

function subjectTotal(mark: ClassResultSubjectMark): string {
  if (mark.outcome === 'ABSENT') return 'AB';
  if (mark.outcome === 'EXEMPT') return 'EX';
  if (mark.obtained === null) return '—';
  return `${formatNumber(mark.obtained)}/${formatNumber(mark.fullMarks)}`;
}

function PercentBar({ value, compact = false }: { value: number | null | undefined; compact?: boolean }) {
  return (
    <div className={`w-full overflow-hidden rounded-full bg-[#E2E8F0] ${compact ? 'h-1' : 'h-1.5'}`}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-[#0F766E] to-[#14B8A6] transition-[width] duration-500"
        style={{ width: percentWidth(value) }}
      />
    </div>
  );
}

function SummaryTile({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2 px-1">
      <span className="shrink-0 text-[#0F766E]">{icon}</span>
      <div className="min-w-0">
        <p className="truncate text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">{label}</p>
        <p className="mt-0.5 font-mono text-sm font-black text-[#0F172A]">{value}</p>
      </div>
    </div>
  );
}

function ResultTable({
  subjects,
  rows,
  ranksVisible,
}: {
  subjects: ClassResultSubject[];
  rows: ClassResultRow[];
  ranksVisible: boolean;
}) {
  const columnCount =
    (ranksVisible ? 6 : 5) +
    subjects.reduce((total, subject) => total + subject.evaluationTypes.length + 1, 0);

  return (
    <div className="overflow-x-auto rounded-lg border-b border-[#E2E8F0]">
      <table className="min-w-full border-collapse text-left text-[11px]">
        <thead>
          <tr className="bg-gradient-to-r from-[#0F766E] via-[#0D9488] to-[#115E59] text-white">
            <th rowSpan={2} className="whitespace-nowrap border-r border-white/20 px-3 py-2 font-bold">
              Roll
            </th>
            <th rowSpan={2} className="min-w-[150px] border-r border-white/20 px-3 py-2 font-bold">
              Student
            </th>
            {subjects.map((subject) => (
              <th
                key={subject.subjectId}
                colSpan={subject.evaluationTypes.length + 1}
                className="border-r border-white/20 px-2 py-1.5 text-center font-bold"
              >
                <span>{subject.subjectName}</span>
                <span className="ml-1 font-mono text-[10px] font-medium text-teal-100">
                  ({formatNumber(subject.fullMarks)})
                </span>
              </th>
            ))}
            <th rowSpan={2} className="whitespace-nowrap border-l-2 border-white/40 px-3 py-2 text-center font-bold">
              Grand Total
            </th>
            <th rowSpan={2} className="whitespace-nowrap px-3 py-2 text-center font-bold">
              %
            </th>
            {ranksVisible && (
              <th rowSpan={2} className="whitespace-nowrap px-3 py-2 text-center font-bold">
                Rank
              </th>
            )}
            <th rowSpan={2} className="whitespace-nowrap px-3 py-2 text-center font-bold">
              Result
            </th>
          </tr>
          <tr className="bg-[#134E4A] text-white">
            {subjects.map((subject) => (
              <Fragment key={subject.subjectId}>
                {subject.evaluationTypes.map((evaluation) => (
                  <th
                    key={`${subject.subjectId}-${evaluation.type}`}
                    title={`${evaluation.label} · ${formatNumber(evaluation.fullMarks)} marks`}
                    className="whitespace-nowrap border-r border-white/10 px-2 py-1.5 text-center text-[10px] font-semibold"
                  >
                    {evaluation.label.slice(0, 3).toUpperCase()}
                  </th>
                ))}
                <th className="border-r border-white/20 px-2 py-1.5 text-center text-[10px] font-bold text-teal-100">
                  Total
                </th>
              </Fragment>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EEF2F6]">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columnCount} className="px-3 py-8 text-center text-xs text-[#64748B]">
                No students are placed in this class for the selected academic year.
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={row.studentId}
                className={row.resultStatus === 'INCOMPLETE' ? 'bg-amber-50/50' : 'hover:bg-[#F8FAFC]'}
              >
                <td className="whitespace-nowrap border-r border-[#F1F5F9] px-3 py-2 font-mono font-bold text-[#0F172A]">
                  {row.rollNumber || '—'}
                </td>
                <td className="whitespace-nowrap border-r border-[#F1F5F9] px-3 py-2 font-semibold text-[#0F172A]">
                  {row.studentName}
                </td>
                {subjects.map((subject) => {
                  const mark = row.subjects[subject.subjectId];
                  return (
                    <Fragment key={subject.subjectId}>
                      {subject.evaluationTypes.map((evaluation) => (
                        <td
                          key={`${row.studentId}-${subject.subjectId}-${evaluation.type}`}
                          className="whitespace-nowrap border-r border-[#F1F5F9] px-2 py-2 text-center font-mono text-[#334155]"
                        >
                          {mark ? evaluationValue(mark, evaluation.type) : '—'}
                        </td>
                      ))}
                      <td
                        className={`whitespace-nowrap border-r border-[#E2E8F0] px-2 py-2 text-center font-mono font-bold ${
                          mark?.status === 'MISSING' ? 'text-amber-700' : 'text-[#0F766E]'
                        }`}
                        title={mark?.grade ? `Grade ${mark.grade}` : undefined}
                      >
                        <span className="block">{mark ? subjectTotal(mark) : '—'}</span>
                        <span className="mt-0.5 block text-[9px] font-semibold text-[#64748B]">
                          {formatPercent(mark?.percentage)}
                        </span>
                      </td>
                    </Fragment>
                  );
                })}
                <td className="whitespace-nowrap border-l-2 border-[#E2E8F0] px-3 py-2 text-center font-mono font-bold text-[#0F172A]">
                  {formatNumber(row.totalObtained)}/{formatNumber(row.totalFull)}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-center">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-1 font-mono font-bold text-[#0F766E] ring-1 ring-teal-100">
                    {row.percentage.toFixed(2)}%
                  </span>
                </td>
                {ranksVisible && (
                  <td className="whitespace-nowrap px-3 py-2 text-center">
                    <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#0F766E] to-[#0D9488] px-1.5 font-mono text-[10px] font-black text-white shadow-sm">
                      {row.rank ? `#${row.rank}${row.rankTied ? '*' : ''}` : '—'}
                    </span>
                  </td>
                )}
                <td className="whitespace-nowrap px-3 py-2 text-center">
                  <Pill tone={resultTone(row.resultStatus)}>{row.resultStatus}</Pill>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function ResultCards({
  subjects,
  rows,
  ranksVisible,
}: {
  subjects: ClassResultSubject[];
  rows: ClassResultRow[];
  ranksVisible: boolean;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No students found"
        description="No students are placed in this class for the selected academic year. Change the class or check the academic year in the top bar."
        icon={ClipboardList}
      />
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((row) => {
        const rank = row.rank ? `#${row.rank}${row.rankTied ? '*' : ''}` : '—';
        return (
          <article
            key={row.studentId}
            className={`relative overflow-hidden rounded-2xl border p-3 shadow-sm transition-all duration-200 sm:p-4 ${
              row.resultStatus === 'INCOMPLETE'
                ? 'border-amber-300 bg-amber-50/50'
                : 'border-[#E2E8F0] bg-white hover:-translate-y-0.5 hover:shadow-md hover:ring-1 hover:ring-[#0F766E]/10'
            }`}
          >
            <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#0F766E]" />
            <div className="flex items-start justify-between gap-3 pt-1">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F766E] to-[#14B8A6] font-mono text-xs font-black text-white shadow-sm">
                  {initials(row.studentName)}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-[#475569]">
                      Roll {row.rollNumber || '—'}
                    </span>
                    <Pill tone={resultTone(row.resultStatus)}>{row.resultStatus}</Pill>
                  </div>
                  <h4 className="mt-1.5 truncate text-sm font-bold text-[#0F172A]">{row.studentName}</h4>
                </div>
              </div>
              {ranksVisible && (
                <div className="flex shrink-0 flex-col items-center">
                  <span className="flex h-9 min-w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#0F766E] to-[#0D9488] px-2 font-mono text-[11px] font-black text-white shadow-sm">
                    {rank}
                  </span>
                  <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">
                    Rank
                  </span>
                </div>
              )}
            </div>

            <div className="mt-3 border-y border-[#EEF2F6] py-2.5">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">Grand total</p>
                  <p className="mt-0.5 font-mono text-xs font-black text-[#0F172A]">
                    {formatNumber(row.totalObtained)}/{formatNumber(row.totalFull)}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">Percentage</p>
                  <p className="mt-0.5 font-mono text-xs font-black text-[#0F766E]">
                    {row.percentage.toFixed(2)}%
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">Grade</p>
                  <p className="mt-0.5 font-mono text-xs font-black text-[#0F172A]">{row.grade ?? '—'}</p>
                </div>
              </div>
              <div className="mt-2">
                <PercentBar value={row.percentage} />
              </div>
            </div>

            <div className="mt-2 grid gap-x-4 divide-y divide-[#F1F5F9] sm:grid-cols-2 sm:divide-y-0">
              {subjects.map((subject) => {
                const mark = row.subjects[subject.subjectId];
                return (
                  <div key={subject.subjectId} className="py-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-bold text-[#0F172A]">
                          {subject.subjectName}
                        </p>
                        <p className="mt-0.5 text-[9px] text-[#94A3B8]">
                          Max {formatNumber(subject.fullMarks)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p
                          className={`font-mono text-[11px] font-black ${
                            mark?.status === 'MISSING' ? 'text-amber-700' : 'text-[#0F766E]'
                          }`}
                          title={mark?.grade ? `Grade ${mark.grade}` : undefined}
                        >
                          {mark ? subjectTotal(mark) : '—'}
                        </p>
                        <span className="mt-0.5 inline-block rounded-md bg-teal-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0F766E] ring-1 ring-teal-100">
                          {formatPercent(mark?.percentage)}
                        </span>
                      </div>
                    </div>
                    <div className="mt-1.5">
                      <PercentBar value={mark?.percentage} compact />
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                      {subject.evaluationTypes.map((evaluation) => {
                        const value = mark ? evaluationValue(mark, evaluation.type) : '—';
                        const special = value === 'AB' || value === 'EX' || value === '—';
                        return (
                          <span
                            key={`${subject.subjectId}-${evaluation.type}`}
                            title={`${evaluation.label} · ${formatNumber(evaluation.fullMarks)} marks`}
                            className="font-mono text-[10px] text-[#475569]"
                          >
                            <span className="font-semibold text-[#94A3B8]">
                              {evaluation.label.slice(0, 3).toUpperCase()}
                            </span>{' '}
                            {value}
                            {!special && <span className="text-[#94A3B8]">/{formatNumber(evaluation.fullMarks)}</span>}
                          </span>
                        );
                      })}
                    </div>
                    {mark?.grade && (
                      <p className="mt-1 text-[10px] text-[#64748B]">
                        Grade {mark.grade} · {mark.outcome}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function ClassResultSheetPanel() {
  const { year: activeYear } = useActiveAcademicYear();
  const school = useAuthStore((state) => state.school);
  const storedExamId = useSelectionStore((state) => state.examId);
  const storedClassId = useSelectionStore((state) => state.classId);
  const setExamId = useSelectionStore((state) => state.setExamId);
  const setClassId = useSelectionStore((state) => state.setClassId);

  const examsQuery = useQuery({
    queryKey: ['examinations', 'teacher-class-sheet', activeYear?.id],
    queryFn: () => examApi.list({ academicYearId: activeYear?.id }),
    enabled: Boolean(activeYear),
    staleTime: 60_000,
  });

  const exams = examsQuery.data ?? [];
  const exam = useMemo(
    () => exams.find((item) => item.id === storedExamId) ?? exams[0] ?? null,
    [exams, storedExamId],
  );
  const classOptions = exam?.classes ?? [];
  const selectorClasses = useMemo(
    () => classOptions.map((item) => ({ id: item.classId, name: item.className })),
    [classOptions],
  );
  const classConfig = useMemo(
    () => classOptions.find((item) => item.classId === storedClassId) ?? classOptions[0] ?? null,
    [classOptions, storedClassId],
  );

  useEffect(() => {
    if (exam && exam.id !== storedExamId) setExamId(exam.id);
  }, [exam, storedExamId, setExamId]);

  useEffect(() => {
    if (classConfig && classConfig.classId !== storedClassId) setClassId(classConfig.classId);
  }, [classConfig, storedClassId, setClassId]);

  const sheetQuery = useQuery({
    queryKey: [
      'results',
      'class-sheet',
      { examinationId: exam?.id, academicYearId: activeYear?.id, classId: classConfig?.classId },
    ],
    queryFn: () =>
      resultsApi.classSheet({
        examinationId: exam!.id,
        academicYearId: activeYear!.id,
        classId: classConfig!.classId,
      }),
    enabled: Boolean(exam && classConfig && activeYear),
    staleTime: 15_000,
    // Read-only "Live marks" view: keep it current without touching marksheet
    // detail caches that editors may still be drafting into.
    refetchInterval: LIVE_REFRESH_MS,
  });

  const sheet = sheetQuery.data;
  const isLoading = examsQuery.isLoading || sheetQuery.isLoading;
  const error = examsQuery.error ?? sheetQuery.error;
  const ranksVisible = sheet?.ranksVisible ?? false;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#334155]">
          Class result sheet
        </h2>
        <Pill tone="warning">Live marks</Pill>
        <Pill tone={ranksVisible ? 'success' : 'neutral'}>
          {ranksVisible ? 'Published ranks' : 'Ranks after publish'}
        </Pill>
      </div>

      <div className="space-y-3">
        <ExamSelectorCard
          exams={exams}
          value={exam?.id ?? ''}
          onChange={setExamId}
          label="Examination"
          allowAll={false}
          loading={examsQuery.isLoading}
          ariaLabel="Result examination"
        />
        <ClassSelectorCard
          classes={selectorClasses}
          value={classConfig?.classId ?? ''}
          onChange={setClassId}
          label="Class"
          allowAll={false}
          loading={examsQuery.isLoading || !exam}
          ariaLabel="Result class"
        />
      </div>

      <div className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
        <div className="flex items-start gap-2 text-[11px] leading-relaxed text-[#64748B]">
          <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <p>
            Current marks, including drafts and verified entries. Missing entries show as{' '}
            <strong className="text-amber-700">INCOMPLETE</strong>.{' '}
            {ranksVisible
              ? 'Ranks are shown from the published results.'
              : 'Ranks appear only after the results are published.'}
          </p>
        </div>

        {isLoading && <LoadingState label="Building class result sheet…" />}
        {!isLoading && error && (
          <ErrorBanner
            error={error}
            title="Could not load the class result sheet"
            onRetry={() => void sheetQuery.refetch()}
          />
        )}
        {!isLoading &&
          !error &&
          !sheet &&
          <EmptyState
            title="No result sheet available"
            description="Select an examination and a class configured for it to see live class results. Published results for families are checked from the public portal."
            icon={ClipboardList}
          />}

        {!isLoading && !error && sheet && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3 px-1">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  {school?.name ?? 'School'}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#0F172A]">
                  {sheet.scope.examinationName} · {sheet.scope.className} ·{' '}
                  {sheet.scope.academicYearName}
                </p>
              </div>
              <div className="text-right text-[10px] leading-relaxed text-[#64748B]">
                <p>Generated {formatDateTime(sheet.scope.generatedAt)}</p>
                <p>Exam status: {sheet.scope.examStatus}</p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-y border-[#EEF2F6] py-2.5 sm:grid-cols-4">
              <SummaryTile
                label="Students"
                value={String(sheet.summary.students)}
                icon={<Users className="h-4 w-4" />}
              />
              <SummaryTile
                label="Subjects"
                value={String(sheet.summary.subjectCount)}
                icon={<BookOpen className="h-4 w-4" />}
              />
              <SummaryTile
                label="Complete"
                value={String(sheet.summary.complete)}
                icon={<CheckCircle2 className="h-4 w-4" />}
              />
              <SummaryTile
                label="Incomplete"
                value={String(sheet.summary.incomplete)}
                icon={<TriangleAlert className="h-4 w-4" />}
              />
            </div>

            <div className="mt-3">
              {sheet.subjects.length === 0 ? (
                <EmptyState
                  title="No subjects configured"
                  description="Your administrator has not configured subjects for this examination and class yet."
                  icon={ClipboardList}
                />
              ) : (
                <>
                  <div className="hidden xl:block">
                    <ResultTable
                      subjects={sheet.subjects}
                      rows={sheet.rows}
                      ranksVisible={ranksVisible}
                    />
                  </div>
                  <div className="xl:hidden">
                    <ResultCards
                      subjects={sheet.subjects}
                      rows={sheet.rows}
                      ranksVisible={ranksVisible}
                    />
                  </div>
                </>
              )}
            </div>

            {ranksVisible && (
              <p className="mt-2 px-1 text-[10px] text-[#64748B]">
                * Ranks are taken from the published snapshot. Equal percentages share a rank.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
