import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Pencil, Sparkles, Upload, X, Zap } from 'lucide-react';
import { ClassSelectorCard } from '../../../components/academic/ClassSelectorCard.js';
import { ExcelDownloadButton } from '../../../components/academic/ExcelDownloadButton.js';
import { ExcelDownloadModal } from '../../../components/academic/ExcelDownloadModal.js';

import { Button } from '../../../components/ui/Button.js';
import { EmptyState, ErrorBanner, LoadingState } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { PageHeader } from '../../../components/ui/PageHeader.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import { classApi } from '../../../services/endpoints/academic.api.js';
import { coScholasticApi } from '../../../services/endpoints/co-scholastic.api.js';
import {
  MAX_STUDENT_PAGE_SIZE,
  studentApi,
} from '../../../services/endpoints/students.api.js';
import { useSelectionStore } from '../../../stores/selection.store.js';
import { parseCoScholasticFile, type ParsedImportRows } from '../../../utils/import-excel.js';
import { loadCoScholasticExcelSheet } from '../../../utils/excel-export.js';
import type {
  CoScholasticGrade,
  CoScholasticImportResult,
  CoScholasticImportRow,
  PageEnvelope,
  StudentListItem,
} from '../../../types/domain.js';

const MAX_ROWS = 5000;
const GRADE_TONES: Record<CoScholasticGrade, string> = {
  A: 'bg-emerald-100 text-emerald-700',
  B: 'bg-teal-100 text-teal-700',
  C: 'bg-amber-100 text-amber-700',
  D: 'bg-rose-100 text-rose-700',
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

/** The server caps pages at 100 rows; walk every page so no student is missed. */
async function fetchClassStudents(academicYearId: string, classId: string) {
  const fetchPage = (page: number): Promise<PageEnvelope<StudentListItem>> =>
    studentApi.list({
      academicYearId,
      classId,
      status: 'ACTIVE',
      sort: 'rollNumber',
      page,
      pageSize: MAX_STUDENT_PAGE_SIZE,
    });
  const first = await fetchPage(1);
  const students = [...first.data];
  if (first.meta.totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: first.meta.totalPages - 1 }, (_, index) => fetchPage(index + 2)),
    );
    for (const page of rest) students.push(...page.data);
  }
  return students;
}

export function CoScholasticPage() {
  const queryClient = useQueryClient();
  const { year: activeYear } = useActiveAcademicYear();
  const yearId = activeYear?.id ?? '';
  const rememberedClassId = useSelectionStore((state) => state.classId);
  const setRememberedClassId = useSelectionStore((state) => state.setClassId);

  const [classId, setClassId] = useState(rememberedClassId);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedImportRows | null>(null);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [parseLoading, setParseLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [submitResult, setSubmitResult] = useState<CoScholasticImportResult | null>(null);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editGrades, setEditGrades] = useState<Partial<Record<string, CoScholasticGrade>>>({});
  const [editError, setEditError] = useState<string | null>(null);
  const [rapidOpen, setRapidOpen] = useState(false);
  const [rapidGrades, setRapidGrades] = useState<Record<string, Partial<Record<string, CoScholasticGrade>>>>({});
  const [rapidError, setRapidError] = useState<string | null>(null);
  const [rapidResult, setRapidResult] = useState<CoScholasticImportResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const classesQuery = useQuery({
    queryKey: ['classes', 'ACTIVE'],
    queryFn: () => classApi.list('ACTIVE'),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (classId) setRememberedClassId(classId);
  }, [classId, setRememberedClassId]);

  const scopeReady = Boolean(classId && yearId);
  const studentsQuery = useQuery({
    queryKey: ['students', 'co-scholastic', { academicYearId: yearId, classId }],
    queryFn: () => fetchClassStudents(yearId, classId),
    enabled: scopeReady,
  });
  const activitiesQuery = useQuery({
    queryKey: ['class-co-scholastic-activities', classId, yearId],
    queryFn: () => coScholasticApi.listForClass(classId, yearId),
    enabled: scopeReady,
    staleTime: 60_000,
  });
  const recordsQuery = useQuery({
    queryKey: ['co-scholastic-records', classId, yearId],
    queryFn: () => coScholasticApi.listRecords(classId, yearId),
    enabled: scopeReady,
  });

  const students = studentsQuery.data ?? [];
  const activities = activitiesQuery.data ?? [];
  const records = recordsQuery.data ?? [];
  const selectedClass = classesQuery.data?.find((item) => item.id === classId);
  const recordMap = useMemo(
    () => new Map(records.map((record) => [`${record.studentId}:${record.activityId}`, record])),
    [records],
  );

  const editingStudent = useMemo(
    () => students.find((student) => student.id === editingStudentId) ?? null,
    [students, editingStudentId],
  );

  const saveStudentMutation = useMutation({
    mutationFn: (payload: { student: StudentListItem; grades: Partial<Record<string, CoScholasticGrade>> }) => {
      const grades = activities
        .map((activity) => {
          const grade = payload.grades[activity.activityId];
          return grade ? { activityId: activity.activityId, grade } : null;
        })
        .filter((entry): entry is { activityId: string; grade: CoScholasticGrade } => entry !== null);

      if (grades.length === 0) {
        throw new Error('Select at least one grade before saving.');
      }

      return coScholasticApi.saveRecords(classId, {
        academicYearId: yearId,
        rows: [
          {
            sourceRow: 1,
            rollNumber: payload.student.rollNumber ?? undefined,
            studentName: payload.student.fullName,
            grades,
          },
        ],
      });
    },
    onSuccess: (result) => {
      if (result.errors.length > 0) {
        setEditError(result.errors[0]?.message ?? 'Some grades could not be saved.');
        return;
      }
      void queryClient.invalidateQueries({ queryKey: ['co-scholastic-records'] });
      setEditingStudentId(null);
      setEditGrades({});
      setEditError(null);
    },
    onError: (error) => {
      setEditError(error instanceof Error ? error.message : 'The grades could not be saved.');
    },
  });

  function openEditStudent(studentId: string) {
    const nextGrades: Partial<Record<string, CoScholasticGrade>> = {};
    for (const activity of activities) {
      const grade = recordMap.get(`${studentId}:${activity.activityId}`)?.grade;
      if (grade === 'A' || grade === 'B' || grade === 'C' || grade === 'D') {
        nextGrades[activity.activityId] = grade;
      }
    }
    setEditingStudentId(studentId);
    setEditGrades(nextGrades);
    setEditError(null);
    saveStudentMutation.reset();
  }

  function closeEditStudent() {
    setEditingStudentId(null);
    setEditGrades({});
    setEditError(null);
    saveStudentMutation.reset();
  }

  const rapidSaveMutation = useMutation({
    mutationFn: (gradesByStudent: Record<string, Partial<Record<string, CoScholasticGrade>>>) => {
      const rows = students
        .map((student, index) => {
          const studentGrades = gradesByStudent[student.id] ?? {};
          const grades = activities
            .map((activity) => {
              const grade = studentGrades[activity.activityId];
              return grade ? { activityId: activity.activityId, grade } : null;
            })
            .filter((entry): entry is { activityId: string; grade: CoScholasticGrade } => entry !== null);
          if (grades.length === 0) return null;
          return {
            sourceRow: index + 2,
            rollNumber: student.rollNumber ?? undefined,
            studentName: student.fullName,
            grades,
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);

      if (rows.length === 0) {
        throw new Error('Select at least one grade before saving.');
      }

      return coScholasticApi.saveRecords(classId, { academicYearId: yearId, rows });
    },
    onSuccess: (result) => {
      setRapidResult(result);
      if (result.errors.length === 0) {
        void queryClient.invalidateQueries({ queryKey: ['co-scholastic-records'] });
      } else {
        // Some rows saved; still refresh to show what was persisted.
        void queryClient.invalidateQueries({ queryKey: ['co-scholastic-records'] });
      }
    },
    onError: (error) => {
      setRapidError(error instanceof Error ? error.message : 'The grades could not be saved.');
    },
  });

  function openRapidEntry() {
    const next: Record<string, Partial<Record<string, CoScholasticGrade>>> = {};
    for (const student of students) {
      const grades: Partial<Record<string, CoScholasticGrade>> = {};
      for (const activity of activities) {
        const grade = recordMap.get(`${student.id}:${activity.activityId}`)?.grade;
        if (grade === 'A' || grade === 'B' || grade === 'C' || grade === 'D') {
          grades[activity.activityId] = grade;
        }
      }
      next[student.id] = grades;
    }
    setRapidGrades(next);
    setRapidError(null);
    setRapidResult(null);
    rapidSaveMutation.reset();
    setRapidOpen(true);
  }

  function closeRapidEntry() {
    setRapidOpen(false);
    setRapidError(null);
    setRapidResult(null);
    rapidSaveMutation.reset();
  }

  function setRapidGrade(studentId: string, activityId: string, grade: CoScholasticGrade) {
    setRapidGrades((current) => ({
      ...current,
      [studentId]: {
        ...(current[studentId] ?? {}),
        [activityId]: grade,
      },
    }));
  }

  const parsedRows = useMemo(
    () => (parsed?.rows ?? []) as unknown as CoScholasticImportRow[],
    [parsed],
  );

  const submitMutation = useMutation({
    mutationFn: (rows: CoScholasticImportRow[]) =>
      coScholasticApi.saveRecords(classId, { academicYearId: yearId, rows }),
    onSuccess: (result) => {
      setSubmitResult(result);
      // Refresh this panel and any marksheet screens showing the same grades.
      void queryClient.invalidateQueries({ queryKey: ['co-scholastic-records'] });
    },
  });

  const canImport = scopeReady && activities.length > 0;
  const isLoadingScope =
    scopeReady &&
    (activitiesQuery.isLoading || studentsQuery.isLoading || recordsQuery.isLoading);
  const canSubmit =
    parsedRows.length > 0 &&
    parsedRows.length <= MAX_ROWS &&
    parseErrors.length === 0 &&
    !parseLoading &&
    !submitMutation.isPending;

  function resetDraft() {
    setFileName(null);
    setParsed(null);
    setParseErrors([]);
    setSubmitResult(null);
    submitMutation.reset();
  }

  async function handleFile(file: File) {
    resetDraft();
    setFileName(file.name);
    if (file.size > 10 * 1024 * 1024) {
      setParseErrors(['The file is larger than the 10 MB import limit.']);
      return;
    }
    if (!canImport) {
      setParseErrors(['Select a class with co-curricular activities before uploading.']);
      return;
    }

    setParseLoading(true);
    try {
      const result = await parseCoScholasticFile(
        file,
        activities.map((activity) => ({
          id: activity.activityId,
          name: activity.activityName,
        })),
      );
      setParsed(result);
      setParseErrors(result.errors);
      if (result.rows.length > MAX_ROWS) {
        setParseErrors((current) => [
          ...current,
          `This file has ${result.rows.length} rows. The limit is ${MAX_ROWS} rows per import.`,
        ]);
      }
    } catch (error) {
      setParsed(null);
      setParseErrors([
        error instanceof Error ? error.message : 'The spreadsheet could not be read.',
      ]);
    } finally {
      setParseLoading(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (parseLoading) return;
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  function buildExportSheet() {
    const gradesByStudent = new Map<string, Record<string, string>>();
    for (const record of records) {
      const grades = gradesByStudent.get(record.studentId) ?? {};
      grades[record.activityName] = record.grade;
      gradesByStudent.set(record.studentId, grades);
    }
    return loadCoScholasticExcelSheet(
      activities.map((activity) => ({ name: activity.activityName })),
      students.map((student) => ({
        rollNumber: student.rollNumber,
        studentName: student.fullName,
        grades: gradesByStudent.get(student.id) ?? {},
      })),
      { className: selectedClass?.name, academicYearName: activeYear?.name },
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Co-scholastic"
        description="Select a class to record A–D grades for every assigned co-curricular activity. Exam-independent and included on the Overall (Annual) marksheet; never part of marks or results."
        breadcrumbs={[{ label: 'Management' }, { label: 'Co-scholastic' }]}
        icon={Sparkles}
        iconAccent={SCREEN_ACCENTS.coScholastic}
        actions={
          <>
            <ExcelDownloadButton
              title="Export co-scholastic Excel"
              description="Preview students, activities and current grades before exporting a spreadsheet you can edit and upload again."
              disabled={!canImport}
              disabledTitle="Select a class with co-curricular activities first"
              loadSheet={async () => buildExportSheet()}
            />
            <Button
              variant="outline"
              onClick={openRapidEntry}
              disabled={!canImport || students.length === 0}
              title={
                !canImport
                  ? 'Select a class with co-curricular activities first'
                  : students.length === 0
                    ? 'No students in this class'
                    : undefined
              }
            >
              <Zap className="h-4 w-4" /> Rapid entry
            </Button>
            <Button
              variant="outline"
              onClick={() => setImportOpen(true)}
              disabled={!canImport}
              title={!canImport ? 'Select a class with co-curricular activities first' : undefined}
            >
              <Upload className="h-4 w-4" /> Import Excel
            </Button>
          </>
        }
      />

      {!yearId && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          Activate an academic year from the topbar before recording co-scholastic grades.
        </p>
      )}

      <ClassSelectorCard
        classes={classesQuery.data ?? []}
        value={classId}
        onChange={(nextClassId) => {
          setClassId(nextClassId);
          resetDraft();
        }}
        label="Select Class"
        allowAll={false}
        loading={classesQuery.isLoading}
      />

      {!scopeReady && (
        <EmptyState
          title="Select a class"
          description="Choose a class above to load its students and co-curricular activities."
          icon={Sparkles}
        />
      )}

      {isLoadingScope && <LoadingState label="Loading class grades…" />}
      {activitiesQuery.error && (
        <ErrorBanner error={activitiesQuery.error} title="Could not load co-curricular activities" />
      )}
      {studentsQuery.error && (
        <ErrorBanner error={studentsQuery.error} title="Could not load students" />
      )}
      {recordsQuery.error && (
        <ErrorBanner error={recordsQuery.error} title="Could not load co-scholastic grades" />
      )}

      {scopeReady && !isLoadingScope && activities.length === 0 && (
        <EmptyState
          title="No co-curricular activities assigned"
          description="Assign activities to this class in Classes & Subjects before recording grades."
          icon={Sparkles}
        />
      )}

      {scopeReady && !isLoadingScope && activities.length > 0 && students.length === 0 && (
        <EmptyState
          title="No students in this class"
          description="Add students to the selected class and academic year first."
          icon={FileSpreadsheet}
        />
      )}

      {scopeReady && !isLoadingScope && activities.length > 0 && students.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-violet-100 bg-violet-50/70 px-3 py-2 text-[11px] text-violet-900">
          <span className="font-bold">{selectedClass?.name ?? 'Selected class'}</span>
          <span className="text-violet-700">
            {students.length} students · {activities.length} activities
          </span>
          <span className="ml-auto text-violet-700">
            Exam-independent · shown on the Overall (Annual) marksheet
          </span>
        </div>
      )}

      {activities.length > 0 && students.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {students.map((student) => (
            <article
              key={student.id}
              className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs"
            >
              <div className="flex items-center gap-3 border-b border-[#F1F5F9] pb-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ede9fe] text-xs font-bold text-[#6d28d9]">
                  {initials(student.fullName)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#0F172A]">{student.fullName}</p>
                  <p className="text-[11px] text-[#64748B]">
                    {student.rollNumber ? `Roll ${student.rollNumber}` : 'No roll number'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openEditStudent(student.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#475569] transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                  aria-label={`Edit co-scholastic grades for ${student.fullName}`}
                  title="Edit grades"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </button>
              </div>
              <div className="mt-3 space-y-1.5">
                {activities.map((activity) => {
                  const grade = recordMap.get(`${student.id}:${activity.activityId}`)?.grade;
                  return (
                    <div
                      key={activity.id}
                      className="flex items-center justify-between gap-3 rounded-lg bg-[#F8FAFC] px-2.5 py-1.5"
                    >
                      <span className="min-w-0 truncate text-[11px] font-semibold text-[#475569]">
                        {activity.activityName}
                      </span>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-extrabold ${
                          grade
                            ? GRADE_TONES[grade as CoScholasticGrade]
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {grade ?? '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={importOpen}
        onClose={() => {
          setImportOpen(false);
          resetDraft();
        }}
        icon={<FileSpreadsheet className="h-5 w-5" />}
        title="Import co-scholastic grades"
        description="Upload a spreadsheet for the selected class, preview the rows, then import the grades."
        size="xl"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setImportOpen(false);
                resetDraft();
              }}
            >
              Close
            </Button>
            <Button
              onClick={() => submitMutation.mutate(parsedRows)}
              disabled={!canSubmit}
              loading={submitMutation.isPending}
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitMutation.isPending ? 'Importing…' : 'Import grades'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#64748B]">
              Sheet requirements
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
                Columns for {selectedClass?.name ?? 'this class'}
              </span>
              {['Roll Number', 'Student Name', ...activities.map((a) => a.activityName)].map(
                (column, index) => (
                  <span
                    key={`${column}-${index}`}
                    className="rounded-full border border-violet-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-violet-800"
                  >
                    {column}
                  </span>
                ),
              )}
            </div>
            <p className="mt-2 text-[11px] text-[#64748B]">
              Student Name is required; Roll Number is optional. Grades must be A, B, C or D —
              leave a cell blank to skip it.
            </p>
          </section>

          <div className="grid gap-3 sm:grid-cols-2">
            <div
              role="button"
              tabIndex={parseLoading ? -1 : 0}
              onClick={() => !parseLoading && inputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragOver={(event) => {
                event.preventDefault();
                if (!parseLoading) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`flex h-36 flex-col justify-between rounded-2xl border p-4 transition-all ${
                dragging
                  ? 'cursor-pointer border-[#7c3aed] bg-violet-50'
                  : 'cursor-pointer border-[#CBD5E1] bg-white hover:border-[#7c3aed]/50'
              }`}
            >
              <div className="flex items-start justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  01 · Source
                </span>
                <Upload className="h-4 w-4 text-[#7c3aed]" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F172A]">
                  {parseLoading ? 'Reading spreadsheet…' : fileName ? 'Replace spreadsheet' : 'Upload spreadsheet'}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">Drag and drop or browse</p>
                <p className="mt-1 text-[10px] text-[#94A3B8]">XLSX, XLS or CSV · up to 10 MB</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setExportOpen(true)}
              disabled={!canImport}
              className="flex h-36 flex-col justify-between rounded-2xl border border-[#CBD5E1] bg-gradient-to-br from-[#F8FAFC] to-white p-4 text-left transition-all hover:border-[#7c3aed]/50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <div className="flex items-start justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  02 — Export preview
                </span>
                <Download className="h-4 w-4 text-[#7c3aed]" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F172A]">Export Excel</p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Preview current students and grades, then export the sheet
                </p>
              </div>
            </button>

            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void handleFile(file);
              }}
            />
          </div>

          {fileName && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
              <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-emerald-900">
                <FileSpreadsheet className="h-4 w-4 shrink-0" />
                <span className="truncate">{fileName}</span>
              </span>
              <button
                type="button"
                onClick={resetDraft}
                className="rounded-md p-1 text-rose-700 hover:bg-rose-50"
                aria-label="Remove file"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {parseErrors.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
              <p className="flex items-center gap-1.5 text-xs font-bold">
                <AlertTriangle className="h-3.5 w-3.5" /> Spreadsheet needs attention
              </p>
              <ul className="mt-1 max-h-32 list-inside list-disc overflow-y-auto text-[11px]">
                {parseErrors.slice(0, 20).map((error, index) => (
                  <li key={`${error}-${index}`}>{error}</li>
                ))}
              </ul>
            </div>
          )}

          {submitResult && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <p className="font-bold">
                Saved {submitResult.created} new and {submitResult.updated} updated grade
                {submitResult.created + submitResult.updated === 1 ? '' : 's'}.
              </p>
              {submitResult.errors.length > 0 && (
                <div className="mt-1 text-amber-800">
                  <p>{submitResult.errors.length} row(s) were skipped:</p>
                  <ul className="mt-1 max-h-24 list-inside list-disc overflow-y-auto text-[11px]">
                    {submitResult.errors.slice(0, 10).map((error, index) => (
                      <li key={`${error.row}-${error.column}-${index}`}>
                        Row {error.row}
                        {error.column ? ` · ${error.column}` : ''}: {error.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          {submitMutation.error && (
            <ErrorBanner error={submitMutation.error} title="The grades could not be saved" />
          )}

          {parsedRows.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-[#E2E8F0]">
              <div className="flex items-center justify-between border-b bg-[#F8FAFC] px-3 py-2">
                <p className="text-xs font-bold text-[#0F172A]">Preview</p>
                <span className="text-[11px] text-[#64748B]">{parsedRows.length} rows parsed</span>
              </div>
              <div className="max-h-72 overflow-auto">
                <table className="min-w-full divide-y divide-[#E2E8F0] text-left">
                  <thead className="sticky top-0 bg-[#F8FAFC]">
                    <tr>
                      <th className="px-3 py-2 text-[10px] font-bold uppercase text-[#64748B]">Row</th>
                      <th className="px-3 py-2 text-[10px] font-bold uppercase text-[#64748B]">Roll no.</th>
                      <th className="px-3 py-2 text-[10px] font-bold uppercase text-[#64748B]">Student</th>
                      {activities.map((activity) => (
                        <th
                          key={activity.id}
                          className="px-3 py-2 text-[10px] font-bold uppercase text-[#64748B]"
                        >
                          {activity.activityName}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] bg-white">
                    {parsedRows.slice(0, 50).map((row, index) => (
                      <tr key={`${row.sourceRow}-${index}`}>
                        <td className="px-3 py-2 text-[11px] text-[#64748B]">{row.sourceRow}</td>
                        <td className="px-3 py-2 text-[11px] text-[#334155]">
                          {row.rollNumber || '—'}
                        </td>
                        <td className="px-3 py-2 text-[11px] font-semibold text-[#334155]">
                          {row.studentName}
                        </td>
                        {activities.map((activity) => {
                          const grade = row.grades.find(
                            (entry) => entry.activityId === activity.activityId,
                          )?.grade;
                          return (
                            <td key={activity.id} className="px-3 py-2">
                              {grade ? (
                                <span
                                  className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${GRADE_TONES[grade]}`}
                                >
                                  {grade}
                                </span>
                              ) : (
                                <span className="text-[11px] text-[#94A3B8]">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      </Modal>

      <Modal
        open={Boolean(editingStudent)}
        onClose={closeEditStudent}
        icon={<Pencil className="h-5 w-5" />}
        title="Edit co-scholastic grades"
        description={
          editingStudent
            ? `${editingStudent.fullName}${editingStudent.rollNumber ? ` · Roll ${editingStudent.rollNumber}` : ''}`
            : undefined
        }
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={closeEditStudent}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!editingStudent) return;
                setEditError(null);
                saveStudentMutation.mutate({ student: editingStudent, grades: editGrades });
              }}
              disabled={!editingStudent || saveStudentMutation.isPending}
              loading={saveStudentMutation.isPending}
            >
              <CheckCircle2 className="h-4 w-4" />
              {saveStudentMutation.isPending ? 'Saving…' : 'Save grades'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-[11px] text-[#64748B]">
            Select a grade for each activity. Grades are A, B, C or D and are saved for the selected
            class and academic year.
          </p>

          <div className="space-y-2">
            {activities.map((activity) => {
              const selected = editGrades[activity.activityId];
              return (
                <div
                  key={activity.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#0F172A]">
                      {activity.activityName}
                    </p>
                    <p className="text-[10px] uppercase tracking-wide text-[#94A3B8]">
                      {selected ? `Selected: ${selected}` : 'No grade selected'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {(['A', 'B', 'C', 'D'] as const).map((grade) => {
                      const isSelected = selected === grade;
                      return (
                        <button
                          key={grade}
                          type="button"
                          onClick={() =>
                            setEditGrades((current) => ({
                              ...current,
                              [activity.activityId]: grade,
                            }))
                          }
                          className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-extrabold transition-colors ${
                            isSelected
                              ? GRADE_TONES[grade] + ' border-transparent ring-2 ring-violet-200'
                              : 'border-[#CBD5E1] bg-white text-[#64748B] hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700'
                          }`}
                          aria-pressed={isSelected}
                          aria-label={`Set ${activity.activityName} to ${grade}`}
                        >
                          {grade}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {editError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
              {editError}
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={rapidOpen}
        onClose={closeRapidEntry}
        icon={<Zap className="h-5 w-5" />}
        title="Rapid co-scholastic grade entry"
        description={`Set grades for ${selectedClass?.name ?? 'the selected class'} students across all activities.`}
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={closeRapidEntry}>
              Close
            </Button>
            <Button
              onClick={() => {
                setRapidError(null);
                rapidSaveMutation.mutate(rapidGrades);
              }}
              disabled={rapidSaveMutation.isPending || students.length === 0}
              loading={rapidSaveMutation.isPending}
            >
              <CheckCircle2 className="h-4 w-4" />
              {rapidSaveMutation.isPending ? 'Saving…' : 'Save all grades'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-violet-100 bg-violet-50/70 px-3 py-2 text-[11px] text-violet-900">
            <span className="font-bold">{students.length} students</span>
            <span className="text-violet-700">{activities.length} activities</span>
            <span className="ml-auto text-violet-700">Pick A, B, C or D for each student/activity</span>
          </div>

          {rapidError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
              {rapidError}
            </div>
          )}

          {rapidResult && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <p className="font-bold">
                Saved {rapidResult.created} new and {rapidResult.updated} updated grade
                {rapidResult.created + rapidResult.updated === 1 ? '' : 's'}.
              </p>
              {rapidResult.errors.length > 0 && (
                <div className="mt-1 text-amber-800">
                  <p>{rapidResult.errors.length} row(s) were skipped:</p>
                  <ul className="mt-1 max-h-24 list-inside list-disc overflow-y-auto text-[11px]">
                    {rapidResult.errors.slice(0, 10).map((error, index) => (
                      <li key={`${error.row}-${error.column}-${index}`}>
                        Row {error.row}
                        {error.column ? ` · ${error.column}` : ''}: {error.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-[#E2E8F0]">
            <div className="max-h-[60vh] overflow-auto">
              <table className="min-w-full divide-y divide-[#E2E8F0] text-left">
                <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-[#64748B]">Roll no.</th>
                    <th className="whitespace-nowrap px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-[#64748B]">Student</th>
                    {activities.map((activity) => (
                      <th
                        key={activity.id}
                        className="whitespace-nowrap px-3 py-2 text-center text-[10px] font-bold uppercase tracking-wide text-[#64748B]"
                      >
                        {activity.activityName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-white">
                  {students.map((student) => (
                    <tr key={student.id} className="hover:bg-[#F8FAFC]">
                      <td className="whitespace-nowrap px-3 py-2 text-[11px] text-[#64748B]">
                        {student.rollNumber || '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-[11px] font-semibold text-[#334155]">
                        {student.fullName}
                      </td>
                      {activities.map((activity) => {
                        const selected = rapidGrades[student.id]?.[activity.activityId];
                        return (
                          <td key={activity.id} className="px-2 py-2">
                            <div className="flex items-center justify-center gap-1">
                              {(['A', 'B', 'C', 'D'] as const).map((grade) => {
                                const isSelected = selected === grade;
                                return (
                                  <button
                                    key={grade}
                                    type="button"
                                    onClick={() => setRapidGrade(student.id, activity.activityId, grade)}
                                    className={`flex h-7 w-7 items-center justify-center rounded-md border text-[10px] font-extrabold transition-colors ${
                                      isSelected
                                        ? GRADE_TONES[grade] + ' border-transparent ring-2 ring-violet-200'
                                        : 'border-[#CBD5E1] bg-white text-[#64748B] hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700'
                                    }`}
                                    aria-pressed={isSelected}
                                    aria-label={`Set ${student.fullName} ${activity.activityName} to ${grade}`}
                                    title={grade}
                                  >
                                    {grade}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </Modal>

      <ExcelDownloadModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export co-scholastic Excel"
        description="Preview the current students, activities and grades before exporting."
        loadSheet={async () => buildExportSheet()}
      />
    </div>
  );
}
