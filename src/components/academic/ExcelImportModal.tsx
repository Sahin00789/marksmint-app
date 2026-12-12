import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Field, SelectInput } from '../ui/Form.js';
import { ExcelDownloadModal } from './ExcelDownloadModal.js';

import { ImportUploadModal } from '../../workspaces/shared/ImportUploadModal.js';
import { useActiveAcademicYear } from '../../hooks/useAcademicYears.js';
import { formatDateTime } from '../../utils/format.js';
import { formatExamHeldAt } from '../../utils/marks-details.js';
import { classApi } from '../../services/endpoints/academic.api.js';
import { examApi } from '../../services/endpoints/exams.api.js';
import { marksApi, type MarksImportInput } from '../../services/endpoints/marks.api.js';
import { mapWithConcurrency } from '../../services/pdf/pdf-progress.js';
import { studentApi, type StudentImportInput } from '../../services/endpoints/students.api.js';
import {
  parseCombinedMarksFile,
  parseSingleMarksFile,
  parseStudentsFile,
  type ImportPreviewTable,
  type MarksImportGroup,
  type ParsedImportRows} from '../../utils/import-excel.js';
import {
  loadMarksExcelSheet,
  loadSingleMarksExcelSheet,
  loadStudentsExcelSheet,
  type ExcelSheetData} from '../../utils/excel-export.js';
import type {
  ExamEvaluationType,
  ImportResult,
  ImportRowError,
  ImportType,
  MarksheetDetail} from '../../types/domain.js';

const MAX_ROWS = 5000;

const TYPE_LABELS: Record<ImportType, string> = {
  STUDENTS: 'Students',
  MARKS: 'Marks',
};

const EVALUATION_LABELS: Record<ExamEvaluationType, string> = {
  WRITTEN: 'Written',
  ORAL: 'Oral',
};

interface SubjectOption {
  id: string;
  name: string;
  fullMarks: number;
  teacherName: string | null;
  entryWindow: MarksheetDetail['marksEntryWindow'];
  schedule: MarksheetDetail['schedule'];
  detailsLoading: boolean;
}

function entryTimeText(value: string | null): string {
  return value ? formatDateTime(value) : 'Not set';
}

function apiErrorPayload(error: unknown): { code?: string; message?: string; details?: unknown } {
  const data = (error as { response?: { data?: { error?: Record<string, unknown> } } })?.response?.data
    ?.error;
  return data ?? {};
}

function isRowError(value: unknown): value is ImportRowError {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.row === 'number' &&
    typeof row.code === 'string' &&
    typeof row.message === 'string'
  );
}

function failedResult(
  type: ImportType,
  totalRows: number,
  marksheetId: string | null,
  error: unknown,
): ImportResult {
  const payload = apiErrorPayload(error);
  const errors = Array.isArray(payload.details) ? payload.details.filter(isRowError) : [];
  return {
    type,
    totalRows,
    importedRows: 0,
    marksheetId,
    errors: errors.length
      ? errors.map((item) => ({
          row: item.row,
          column: typeof item.column === 'string' ? item.column : null,
          code: item.code,
          message: item.message,
        }))
      : [
          {
            row: 0,
            column: null,
            code: payload.code ?? 'IMPORT_FAILED',
            message: payload.message ?? 'The rows could not be imported.',
          },
        ],
  };
}

function aggregateResults(
  results: ImportResult[],
  subjectNames: Map<string, string>,
): ImportResult | null {
  if (results.length === 0) return null;
  const first = results[0]!;
  const hasUpdatedRows = results.some((result) => result.updatedRows !== undefined);
  return {
    type: first.type,
    totalRows: results.reduce((sum, result) => sum + result.totalRows, 0),
    importedRows: results.reduce((sum, result) => sum + result.importedRows, 0),
    ...(hasUpdatedRows
      ? { updatedRows: results.reduce((sum, result) => sum + (result.updatedRows ?? 0), 0) }
      : {}),
    marksheetId: results.length === 1 ? first.marksheetId : null,
    errors: results.flatMap((result) => {
      const subject = result.marksheetId ? subjectNames.get(result.marksheetId) : undefined;
      return result.errors.map((error) => ({
        ...error,
        message: subject ? `${subject}: ${error.message}` : error.message,
      }));
    }),
  };
}

export interface ExcelImportModalProps {
  open: boolean;
  onClose: () => void;
  type: ImportType;
  academicYearId?: string | null;
  initialClassId?: string;
  initialExamId?: string;
  /** Teachers only work with one subject at a time, so combined sheets are hidden for them. */
  allowCombinedMarksLayout?: boolean;
  /** When set, only marksheets assigned to this teacher are offered. */
  assignedTeacherId?: string | null;
  onCompleted?: () => void;
}

export function ExcelImportModal({
  open,
  onClose,
  type,
  academicYearId,
  initialClassId = '',
  initialExamId = '',
  allowCombinedMarksLayout = true,
  assignedTeacherId,
  onCompleted,
}: ExcelImportModalProps) {
  const queryClient = useQueryClient();
  const { data: years = [], year: topbarYear } = useActiveAcademicYear();
  const yearId = academicYearId ?? topbarYear?.id ?? '';
  const yearName = years.find((year) => year.id === yearId)?.name ?? null;

  const [classId, setClassId] = useState(initialClassId);
  const [examId, setExamId] = useState(initialExamId);
  const [mode, setMode] = useState<'COMBINED' | 'SINGLE'>('COMBINED');
  const activeMode = allowCombinedMarksLayout ? mode : 'SINGLE';
  const [subjectId, setSubjectId] = useState('');
  const [componentId, setComponentId] = useState('');
  const [evaluationType, setEvaluationType] = useState<ExamEvaluationType | ''>('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [parsed, setParsed] = useState<ParsedImportRows | null>(null);
  const [groups, setGroups] = useState<MarksImportGroup[]>([]);
  const [preview, setPreview] = useState<ImportPreviewTable | null>(null);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [parseLoading, setParseLoading] = useState(false);
  const [results, setResults] = useState<ImportResult[]>([]);
  const [exportOpen, setExportOpen] = useState(false);

  const classesQuery = useQuery({
    queryKey: ['classes', 'ACTIVE'],
    queryFn: () => classApi.list('ACTIVE'),
    enabled: open,
  });
  const examsQuery = useQuery({
    queryKey: ['examinations', 'excel-import', yearId || 'all'],
    queryFn: () => examApi.list({ academicYearId: yearId || undefined }),
    enabled: open && type === 'MARKS',
  });
  const marksheetsQuery = useQuery({
    queryKey: ['marksheets', 'excel-import', examId, classId],
    queryFn: () =>
      marksApi.list({
        examinationId: examId || undefined,
        classId: classId || undefined,
        pageSize: 100,
      }),
    enabled: open && type === 'MARKS' && Boolean(examId),
  });
  const classes = classesQuery.data ?? [];
  const exams = examsQuery.data ?? [];
  const marksheets = marksheetsQuery.data?.data ?? [];

  const marksheetDetailsQuery = useQuery({
    queryKey: ['marksheets', 'excel-import-details', examId, classId],
    queryFn: () => Promise.all(marksheets.map((sheet) => marksApi.get(sheet.id))),
    enabled: open && type === 'MARKS' && Boolean(examId && classId) && marksheets.length > 0,
  });

  const selectedClass = useMemo(
    () => classes.find((item) => item.id === classId) ?? null,
    [classes, classId],
  );
  const selectedExam = useMemo(
    () => exams.find((item) => item.id === examId) ?? null,
    [exams, examId],
  );
  const marksheetDetails = marksheetDetailsQuery.data ?? [];
  const singleMode = type === 'MARKS' && activeMode === 'SINGLE';
  const subjectOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: SubjectOption[] = [];
    for (const sheet of marksheets) {
      if (seen.has(sheet.subjectId)) continue;
      const detail = marksheetDetails.find((item) => item.subject.id === sheet.subjectId) ?? null;
      if (assignedTeacherId && detail?.teacher?.id !== assignedTeacherId) continue;
      seen.add(sheet.subjectId);
      options.push({
        id: sheet.subjectId,
        name: sheet.subjectName,
        fullMarks: detail?.fullMarks ?? sheet.fullMarks,
        teacherName: detail?.teacher?.name ?? sheet.teacherName,
        entryWindow: detail?.marksEntryWindow ?? { opensAt: null, closesAt: sheet.marksEntryEndAt },
        schedule: detail?.schedule ?? null,
        detailsLoading: marksheetDetailsQuery.isLoading,
      });
    }
    return options;
  }, [marksheets, marksheetDetails, marksheetDetailsQuery.isLoading, assignedTeacherId]);
  const selectedDetail = useMemo(
    () => marksheetDetails.find((detail) => detail.subject.id === subjectId) ?? null,
    [marksheetDetails, subjectId],
  );
  const components = useMemo(() => selectedDetail?.components ?? [], [selectedDetail]);
  const selectedComponent = useMemo(
    () => components.find((component) => component.id === componentId) ?? null,
    [components, componentId],
  );
  const availableTypes = useMemo(() => {
    const found = new Set<ExamEvaluationType>();
    for (const entry of selectedExam?.evaluations ?? []) found.add(entry.type);
    for (const detail of marksheetDetails) {
      for (const component of detail.components) {
        if (component.type === 'WRITTEN' || component.type === 'ORAL') found.add(component.type);
      }
    }
    return Array.from(found);
  }, [selectedExam, marksheetDetails]);
  const eligibleDetails = useMemo(
    () =>
      marksheetDetails.filter((detail) =>
        detail.components.some((component) => component.type === evaluationType),
      ),
    [marksheetDetails, evaluationType],
  );
  const eligibleStudentCount = useMemo(
    () => eligibleDetails.reduce((max, detail) => Math.max(max, detail.rows.length), 0),
    [eligibleDetails],
  );
  const evaluationLabel = evaluationType ? EVALUATION_LABELS[evaluationType] : 'Evaluation';
  const subjectNames = useMemo(
    () => new Map(marksheetDetails.map((detail) => [detail.id, detail.subject.name])),
    [marksheetDetails],
  );

  const marksDestination = [
    selectedClass?.name ?? 'All classes',
    selectedExam?.name ?? 'Select an examination',
    evaluationType
      ? `${evaluationLabel} · ${eligibleDetails.length} subject${eligibleDetails.length === 1 ? '' : 's'}`
      : 'Select an evaluation type',
  ]
    .filter(Boolean)
    .join(' · ');
  const singleDestination = [
    selectedClass?.name ?? 'Select a class',
    selectedExam?.name ?? 'Select an examination',
    selectedDetail?.subject.name ?? 'Select a subject',
    selectedComponent
      ? `${selectedComponent.name} (${selectedComponent.maxMarks})`
      : 'Select an evaluation',
  ].join(' · ');
  const contextSummary =
    type === 'MARKS'
      ? singleMode
        ? singleDestination
        : marksDestination
      : [selectedClass?.name, yearName].filter(Boolean).join(' · ') || 'Select a class to continue.';

  function clearFileDraft() {
    setFileName(null);
    setFileSize(null);
    setParsed(null);
    setGroups([]);
    setPreview(null);
    setParseErrors([]);
  }

  function resetDraft() {
    clearFileDraft();
    setResults([]);
    importMutation.reset();
  }

  async function loadExportSheet(): Promise<ExcelSheetData> {
    if (type === 'STUDENTS') {
      return loadStudentsExcelSheet({
        academicYearId: yearId,
        classId,
        className: selectedClass?.name,
        academicYearName: yearName,
      });
    }
    if (singleMode) {
      if (!selectedDetail || !selectedComponent) {
        throw new Error('Select a subject and evaluation first.');
      }
      return loadSingleMarksExcelSheet(selectedDetail, selectedComponent);
    }
    if (!evaluationType) throw new Error('Select an evaluation type first.');
    if (eligibleDetails.length === 0) {
      throw new Error(`No subjects have ${evaluationLabel.toLowerCase()} marks configured.`);
    }
    return loadMarksExcelSheet({
      examinationId: examId,
      classId,
      evaluationType,
      details: marksheetDetails,
    });
  }

  async function runImports(): Promise<ImportResult[]> {
    if (type === 'STUDENTS') {
      if (!parsed || parsed.rows.length === 0) throw new Error('Choose a spreadsheet first.');
      const body: StudentImportInput = {
        originalFilename: fileName ?? undefined,
        rows: parsed.rows,
        academicYearId: yearId,
        classId,
      };
      try {
        return [await studentApi.importRows(body)];
      } catch (error) {
        if (apiErrorPayload(error).code === 'IMPORT_VALIDATION_FAILED') {
          return [failedResult(type, parsed.rows.length, null, error)];
        }
        throw error;
      }
    }

    const activeGroups = groups.filter((group) => group.parsed.rows.length > 0);
    if (activeGroups.length === 0) throw new Error('Choose a spreadsheet first.');
    let firstError: unknown = null;
    // Each group targets a different marksheet, so they can import in parallel.
    // Four workers keeps the database busy without flooding it.
    const results = await mapWithConcurrency(activeGroups, 4, async (group) => {
      const body: MarksImportInput = {
        originalFilename: fileName ?? undefined,
        // Both layouts export one evaluation at a time ("All subjects · one
        // evaluation" and "Single subject · single evaluation"), so each
        // request updates that evaluation without requiring the other ones.
        partial: true,
        rows: group.parsed.rows,
      };
      try {
        return await marksApi.importRows(group.marksheetId, body);
      } catch (error) {
        if (apiErrorPayload(error).code === 'IMPORT_VALIDATION_FAILED') {
          return failedResult(type, group.parsed.rows.length, group.marksheetId, error);
        }
        if (!firstError) firstError = error;
        return null;
      }
    });
    if (firstError) throw firstError;
    return results.filter((result): result is ImportResult => result !== null);
  }

  const importMutation = useMutation({
    mutationFn: runImports,
    onSuccess: (imported) => {
      setResults(imported);
      clearFileDraft();
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      void queryClient.invalidateQueries({ queryKey: ['marksheets'] });
      void queryClient.invalidateQueries({ queryKey: ['marksheet'] });
      if (imported.some((result) => result.importedRows > 0)) onCompleted?.();
    },
  });

  const result = useMemo(() => aggregateResults(results, subjectNames), [results, subjectNames]);

  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) {
      setClassId(initialClassId);
      setExamId(initialExamId);
      setMode(allowCombinedMarksLayout ? 'COMBINED' : 'SINGLE');
      setSubjectId('');
      setComponentId('');
      setEvaluationType('');
      setFileName(null);
      setFileSize(null);
      setParsed(null);
      setGroups([]);
      setPreview(null);
      setParseErrors([]);
      setParseLoading(false);
      setResults([]);
      setExportOpen(false);
      importMutation.reset();
    }
    wasOpen.current = open;
  }, [open, initialClassId, initialExamId, allowCombinedMarksLayout]);

  useEffect(() => {
    if (!open) return;
    if (type === 'MARKS') {
      if (activeMode === 'COMBINED') {
        setExamId(initialExamId);
        setClassId(initialClassId);
      }
      return;
    }
    if (!classId && classesQuery.data?.length) {
      setClassId(classesQuery.data[0]!.id);
    }
  }, [open, type, activeMode, initialExamId, initialClassId, classId, classesQuery.data]);

  useEffect(() => {
    if (!open || type !== 'MARKS' || activeMode !== 'COMBINED') return;
    if (evaluationType && availableTypes.includes(evaluationType)) return;
    if (availableTypes.length > 0) {
      setEvaluationType(availableTypes[0]!);
      return;
    }
    if (evaluationType) setEvaluationType('');
  }, [open, type, activeMode, evaluationType, availableTypes]);

  useEffect(() => {
    if (!open || !singleMode) return;
    if (subjectOptions.length === 0) {
      if (subjectId) setSubjectId('');
      return;
    }
    if (!subjectOptions.some((subject) => subject.id === subjectId)) {
      setSubjectId(subjectOptions[0]!.id);
    }
  }, [open, singleMode, subjectOptions, subjectId]);

  useEffect(() => {
    if (!open || !singleMode) return;
    if (components.length === 0) {
      if (componentId) setComponentId('');
      return;
    }
    if (!components.some((component) => component.id === componentId)) {
      setComponentId(components[0]!.id);
    }
  }, [open, singleMode, components, componentId]);

  async function handleFile(file: File) {
    setParsed(null);
    setGroups([]);
    setPreview(null);
    setParseErrors([]);
    setFileName(file.name);
    setFileSize(file.size);
    if (file.size > 10 * 1024 * 1024) {
      setParseErrors(['The file is larger than the 10 MB import limit.']);
      return;
    }

    setParseLoading(true);
    try {
      if (type === 'STUDENTS') {
        const result = await parseStudentsFile(file);
        if (result.rows.length > MAX_ROWS) {
          result.errors.push(
            `This file has ${result.rows.length} rows. The limit is ${MAX_ROWS} rows per import.`,
          );
        }
        setParsed(result);
        setParseErrors(result.errors);
        return;
      }

      if (singleMode) {
        if (!selectedDetail || !selectedComponent) {
          throw new Error('Select a subject and evaluation before choosing a file.');
        }
        const result = await parseSingleMarksFile(
          file,
          selectedDetail,
          selectedComponent,
          selectedDetail.rows.length,
        );
        const totalRows = result.groups.reduce((sum, group) => sum + group.parsed.rows.length, 0);
        const errors = [...result.errors];
        if (totalRows > MAX_ROWS) {
          errors.push(`This file has ${totalRows} rows. The limit is ${MAX_ROWS} rows per import.`);
        }
        if (totalRows === 0 && errors.length === 0) {
          errors.push('No rows could be read for the selected evaluation.');
        }
        setGroups(result.groups);
        setPreview(result.preview);
        setParsed({ rows: Array.from({ length: totalRows }, () => ({})), errors });
        setParseErrors(errors);
        return;
      }

      if (!evaluationType) throw new Error('Select an evaluation type before choosing a file.');
      if (eligibleDetails.length === 0) {
        throw new Error(`No subjects have ${evaluationLabel.toLowerCase()} marks configured.`);
      }
      const result = await parseCombinedMarksFile(
        file,
        eligibleDetails,
        evaluationType,
        eligibleStudentCount,
      );
      const totalRows = result.groups.reduce((sum, group) => sum + group.parsed.rows.length, 0);
      const errors = [...result.errors];
      if (totalRows > MAX_ROWS) {
        errors.push(
          `This file has ${totalRows} rows. The limit is ${MAX_ROWS} rows per import.`,
        );
      }
      if (totalRows === 0 && errors.length === 0) {
        errors.push('No rows could be read for the selected evaluation type.');
      }
      setGroups(result.groups);
      setPreview(result.preview);
      setParsed({ rows: Array.from({ length: totalRows }, () => ({})), errors });
      setParseErrors(errors);
    } catch (error) {
      setParsed(null);
      setGroups([]);
      setPreview(null);
      setParseErrors([
        error instanceof Error ? error.message : 'The spreadsheet could not be read.',
      ]);
    } finally {
      setParseLoading(false);
    }
  }

  const marksReady =
    type === 'MARKS'
      ? singleMode
        ? Boolean(examId && classId && selectedDetail && selectedComponent)
        : Boolean(examId && classId && evaluationType && eligibleDetails.length > 0)
      : false;
  const hasContext = Boolean(yearId) && (type === 'MARKS' ? marksReady : Boolean(classId));
  const canSubmit =
    Boolean(parsed) &&
    (parsed?.rows.length ?? 0) > 0 &&
    (parsed?.rows.length ?? 0) <= MAX_ROWS &&
    parseErrors.length === 0 &&
    hasContext &&
    (type !== 'MARKS' || groups.some((group) => group.parsed.rows.length > 0));

  const warnings = [
    !yearId ? 'Activate an academic year from the topbar before importing.' : null,
    type === 'STUDENTS' && !classesQuery.isLoading && classes.length === 0
      ? 'Create an active class before importing students.'
      : null,
    type === 'MARKS' && (!examId || !classId)
      ? singleMode
        ? 'Choose an examination and class above to continue.'
        : 'Select an examination and class in the marks panel before importing.'
      : null,
    type === 'MARKS' && examId && classId && !marksheetsQuery.isLoading && marksheets.length === 0
      ? 'No subjects are configured for this examination and class.'
      : null,
    type === 'MARKS' &&
    !singleMode &&
    examId &&
    classId &&
    marksheets.length > 0 &&
    availableTypes.length === 0
      ? 'No evaluation types are configured for the selected class.'
      : null,
    type === 'MARKS' &&
    !singleMode &&
    evaluationType &&
    marksheetDetails.length > 0 &&
    eligibleDetails.length === 0
      ? `No subjects have ${evaluationLabel.toLowerCase()} marks configured.`
      : null,
    singleMode && subjectOptions.length > 0 && !selectedDetail
      ? 'Choose a subject with a marksheet for this class and examination.'
      : null,
    singleMode && selectedDetail && components.length === 0
      ? 'This subject has no evaluations configured.'
      : null,
  ].filter((warning): warning is string => Boolean(warning));

  const marksRequiredColumns = useMemo(() => {
    if (singleMode) {
      return selectedComponent
        ? ['Roll Number', 'Student Name', 'Status (optional)', `${selectedComponent.name} (${selectedComponent.maxMarks})`]
        : ['Roll Number', 'Student Name', 'Status (optional)', 'Marks'];
    }
    if (!evaluationType || eligibleDetails.length === 0) {
      return ['Roll Number', 'Student Name', 'Subject marks'];
    }
    const columns = ['Roll Number', 'Student Name'];
    for (const detail of eligibleDetails) {
      for (const component of detail.components) {
        if (component.type !== evaluationType) continue;
        const label =
          component.type === 'WRITTEN'
            ? 'Written'
            : component.type === 'ORAL'
              ? 'Oral'
              : component.name;
        columns.push(`${detail.subject.name} · ${label}`);
      }
    }
    return columns;
  }, [singleMode, selectedComponent, eligibleDetails, evaluationType]);

  const contextForm = (
    <>
      {type === 'MARKS' && (
        <section className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC]/80 p-4 shadow-sm">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#64748B]">
            Sheet settings
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {allowCombinedMarksLayout && (
              <Field label="Import layout" required className="sm:col-span-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeMode === 'COMBINED') return;
                      setMode('COMBINED');
                      resetDraft();
                    }}
                    aria-pressed={activeMode === 'COMBINED'}
                    className={`rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                      activeMode === 'COMBINED'
                        ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-sm'
                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F766E]/50 hover:bg-teal-50'
                    }`}
                  >
                    All subjects · one evaluation
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeMode === 'SINGLE') return;
                      setMode('SINGLE');
                      resetDraft();
                    }}
                    aria-pressed={activeMode === 'SINGLE'}
                    className={`rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                      activeMode === 'SINGLE'
                        ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-sm'
                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F766E]/50 hover:bg-teal-50'
                    }`}
                  >
                    Single subject · single evaluation
                  </button>
                </div>
              </Field>
            )}

            {singleMode ? (
              <>
                <Field label="Class" required>
                  <SelectInput
                    value={classId}
                    disabled={classesQuery.isLoading}
                    onChange={(event) => {
                      setClassId(event.target.value);
                      setSubjectId('');
                      setComponentId('');
                      resetDraft();
                    }}
                  >
                    <option value="">Select a class</option>
                    {classes.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label="Examination" required>
                  <SelectInput
                    value={examId}
                    disabled={examsQuery.isLoading}
                    onChange={(event) => {
                      setExamId(event.target.value);
                      setSubjectId('');
                      setComponentId('');
                      resetDraft();
                    }}
                  >
                    <option value="">Select an examination</option>
                    {exams.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label="Subject" required className="sm:col-span-2">
                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {subjectOptions.length > 0 ? (
                      subjectOptions.map((subject) => {
                        const selected = subject.id === subjectId;
                        return (
                          <button
                            key={subject.id}
                            type="button"
                            onClick={() => {
                              if (selected) return;
                              setSubjectId(subject.id);
                              setComponentId('');
                              resetDraft();
                            }}
                            aria-pressed={selected}
                            className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                              selected
                                ? 'border-[#4F46E5] bg-indigo-50 ring-1 ring-[#4F46E5]'
                                : 'border-[#E2E8F0] bg-white hover:border-[#C7D2FE]'
                            }`}
                          >
                            <span className="flex items-start justify-between gap-2">
                              <span
                                className={`text-sm font-semibold leading-tight ${
                                  selected ? 'text-[#4338CA]' : 'text-[#0F172A]'
                                }`}
                              >
                                {subject.name}
                              </span>
                              <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-[#475569]">
                                {subject.fullMarks} marks
                              </span>
                            </span>
                            <p className="mt-1 truncate text-[11px] text-[#64748B]">
                              <span className="font-medium text-[#475569]">Teacher:</span>{' '}
                              <span className={subject.teacherName ? 'text-[#334155]' : 'text-[#94A3B8]'}>
                                {subject.teacherName ?? 'Unassigned'}
                              </span>
                            </p>
                            <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px]">
                              <div className="min-w-0 truncate">
                                <dt className="inline text-[#94A3B8]">Opens </dt>
                                <dd className="inline font-medium text-[#475569]">
                                  {entryTimeText(subject.entryWindow.opensAt)}
                                </dd>
                              </div>
                              <div className="min-w-0 truncate">
                                <dt className="inline text-[#94A3B8]">Closes </dt>
                                <dd className="inline font-medium text-[#475569]">
                                  {entryTimeText(subject.entryWindow.closesAt)}
                                </dd>
                              </div>
                              <div className="col-span-2 min-w-0 truncate">
                                <dt className="inline text-[#94A3B8]">Exam </dt>
                                <dd className="inline font-medium text-[#475569]">
                                  {subject.detailsLoading && !subject.schedule
                                    ? 'Loading...'
                                    : formatExamHeldAt(subject.schedule)}
                                </dd>
                              </div>
                            </dl>
                          </button>
                        );
                      })
                    ) : (
                      <p className="text-xs font-medium text-[#64748B]">
                        {marksheetsQuery.isLoading || (assignedTeacherId && marksheetDetailsQuery.isLoading)
                          ? 'Loading subjects…'
                          : !examId || !classId
                            ? 'Choose a class and examination first.'
                            : assignedTeacherId
                              ? 'No subjects are assigned to you for this class and examination.'
                              : 'No subjects are configured.'}
                      </p>
                    )}
                  </div>
                </Field>
                {selectedDetail && (
                  <Field label="Evaluation" required className="sm:col-span-2">
                    <div className="flex flex-wrap gap-2">
                      {components.length > 0 ? (
                        components.map((component) => {
                          const selected = component.id === componentId;
                          return (
                            <button
                              key={component.id}
                              type="button"
                              onClick={() => {
                                if (selected) return;
                                setComponentId(component.id);
                                resetDraft();
                              }}
                              aria-pressed={selected}
                              className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                                selected
                                  ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-sm'
                                  : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F766E]/50 hover:bg-teal-50'
                              }`}
                            >
                              {component.name} ({component.maxMarks})
                            </button>
                          );
                        })
                      ) : (
                        <p className="text-xs font-medium text-[#64748B]">
                          No evaluations are configured for this subject.
                        </p>
                      )}
                    </div>
                  </Field>
                )}
              </>
            ) : (
              <>
                <div>
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#64748B]">
                    Examination
                  </p>
                  <p className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#0F172A]">
                    {selectedExam?.name ?? 'Select in marks panel'}
                  </p>
                </div>
                <div>
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#64748B]">
                    Class
                  </p>
                  <p className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm font-semibold text-[#0F172A]">
                    {selectedClass?.name ?? 'Select in marks panel'}
                  </p>
                </div>
                <Field label="Evaluation type" required className="sm:col-span-2">
                  <div className="flex flex-wrap gap-2">
                    {availableTypes.length > 0 ? (
                      availableTypes.map((typeOption) => {
                        const selected = evaluationType === typeOption;
                        return (
                          <button
                            key={typeOption}
                            type="button"
                            onClick={() => {
                              if (selected) return;
                              setEvaluationType(typeOption);
                              resetDraft();
                            }}
                            disabled={!examId || !classId || marksheetsQuery.isLoading}
                            aria-pressed={selected}
                            className={`rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                              selected
                                ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-sm'
                                : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F766E]/50 hover:bg-teal-50'
                            } disabled:cursor-not-allowed disabled:opacity-50`}
                          >
                            {EVALUATION_LABELS[typeOption]}
                          </button>
                        );
                      })
                    ) : (
                      <p className="text-xs font-medium text-[#64748B]">
                        {marksheetsQuery.isLoading
                          ? 'Loading evaluation types…'
                          : !examId || !classId
                            ? 'Select examination and class in the marks panel.'
                            : 'No evaluation types are configured.'}
                      </p>
                    )}
                  </div>
                </Field>
              </>
            )}
          </div>
          <p className="mt-3 rounded-xl border border-teal-100 bg-white/80 px-3 py-2 text-[11px] font-medium text-[#475569]">
            <span className="font-semibold text-[#0F766E]">Special note:</span>{' '}
            {singleMode ? (
              <>
                Only the selected evaluation is imported; other evaluations stay unchanged. Use{' '}
                <span className="font-semibold">AB</span> for absent and{' '}
                <span className="font-semibold">ET</span> for exempted (optional subjects only). A
                row stays unresolved until every evaluation has marks.
              </>
            ) : (
              <>
                Enter marks for present students. Use <span className="font-semibold">AB</span> for
                absent and <span className="font-semibold">ET</span> for exempted (optional subjects
                only). Leave a subject cell blank to skip it.
              </>
            )}
          </p>
        </section>
      )}

      {warnings.length > 0 && (
        <div className="space-y-2">
          {warnings.map((warning) => (
            <p
              key={warning}
              className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800"
            >
              {warning}
            </p>
          ))}
        </div>
      )}
    </>
  );

  return (
    <>
        <ImportUploadModal
        open={open}
        onClose={onClose}
        type={type}
        typeLabel={TYPE_LABELS[type]}
        contextSummary={contextSummary}
        contextForm={contextForm}
        fileName={fileName}
        fileSize={fileSize}
        parsed={parsed}
        preview={type === 'MARKS' ? preview : null}
        requiredColumns={type === 'MARKS' ? marksRequiredColumns : undefined}
        parseErrors={parseErrors}
        parseLoading={parseLoading}
        marksheet={null}
        importError={importMutation.error}
        importPending={importMutation.isPending}
        result={result}
        canSubmit={canSubmit}
        uploadDisabled={!hasContext}
        onExport={() => setExportOpen(true)}
        onSelectFile={(file) => {
          setResults([]);
          importMutation.reset();
          void handleFile(file);
        }}
        onRemoveFile={() => {
          clearFileDraft();
          setResults([]);
          importMutation.reset();
        }}
        onSubmit={() => importMutation.mutate()}
    />

      <ExcelDownloadModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title={type === 'STUDENTS' ? 'Export students Excel' : 'Export marks Excel'}
        description="Preview the rows and columns, then export a spreadsheet you can edit and upload again."
        loadSheet={loadExportSheet}
      />

      
    </>
  );
}
