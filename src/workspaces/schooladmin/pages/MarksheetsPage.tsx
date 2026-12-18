import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardList, Download, FileText, Printer, RefreshCw } from 'lucide-react';
import { ClassSelectorCard } from '../../../components/academic/ClassSelectorCard.js';
import { ExamSelectorCard } from '../../../components/academic/ExamSelectorCard.js';
import { Button } from '../../../components/ui/Button.js';
import { EmptyState, ErrorBanner, LoadingState, Pill } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { PageHeader } from '../../../components/ui/PageHeader.js';
import { TaskProgressLoader } from '../../../components/ui/TaskProgressLoader.js';

import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import type { NoticeBoardPdfData } from '../../../services/notice-board-pdf.service.js';
import { cacheExamSubjectSequence } from '../../../utils/subject-sequence-cache.js';
import type { MarksheetPdfData } from '../../../services/pdf/marksheet-pdf.service.js';
import { classApi } from '../../../services/endpoints/academic.api.js';
import { coScholasticApi } from '../../../services/endpoints/co-scholastic.api.js';
import { examApi } from '../../../services/endpoints/exams.api.js';
import { marksApi } from '../../../services/endpoints/marks.api.js';
import { marksheetsApi } from '../../../services/endpoints/marksheets.api.js';
import { resultsApi } from '../../../services/endpoints/results.api.js';
import { schoolApi } from '../../../services/endpoints/school.api.js';
import { studentApi } from '../../../services/endpoints/students.api.js';
import { useAuthStore } from '../../../stores/auth.store.js';
import { useSelectionStore } from '../../../stores/selection.store.js';
import type { ExamResultPreview, ExamSummary, PageEnvelope } from '../../../types/domain.js';
import type {
  TabulationMarkEvaluation,
  TabulationSubjectEvaluationType,
} from '../../../types/results.js';
import type { MarksheetScope, StudentMarksheet } from '../../../types/marksheets.js';
import { buildStudentMarksheets } from '../../../utils/student-marksheets.js';
import { notifyError, notifySuccess } from '../../../utils/toast.js';
import { evaluationLabel } from '../utils/marks-ui.js';
import { MarksheetCardPreview } from '../components/MarksheetCardPreview.js';
import { NoticeBoardResultModal } from '../components/NoticeBoardResultModal.js';

const OVERALL_SELECTION_ID = 'OVERALL';

type PdfTask = 'marksheet' | 'all' | 'notice' | null;

const MarksheetPdfPreview = lazy(async () => {
  const module = await import('../../../services/pdf/marksheet-pdf.service.js');
  return { default: module.MarksheetPdfPreview };
});

const AllMarksheetsPdfPreview = lazy(async () => {
  const module = await import('../../../services/pdf/marksheet-pdf.service.js');
  return { default: module.AllMarksheetsPdfPreview };
});

async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<PageEnvelope<T>>,
): Promise<T[]> {
  const first = await fetchPage(1);
  const items = [...first.data];
  if (first.meta.totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: first.meta.totalPages - 1 }, (_, index) => fetchPage(index + 2)),
    );
    for (const page of rest) items.push(...page.data);
  }
  return items;
}

/** Published print previews carry evaluation marks even when older tabulation snapshots do not. */
function collectPreviewEvaluations(previews: ExamResultPreview[]) {
  const typesBySubject = new Map<string, TabulationSubjectEvaluationType[]>();
  const marksByStudentSubject = new Map<string, TabulationMarkEvaluation[]>();

  for (const preview of previews) {
    for (const row of preview.rows ?? []) {
      const studentId = String(row.studentId ?? '');
      for (const subject of row.result?.subjects ?? []) {
        const subjectId = String(subject.subjectId ?? '');
        if (!subjectId || !Array.isArray(subject.evaluations)) continue;

        const types = typesBySubject.get(subjectId) ?? [];
        const seenTypes = new Set(types.map((entry) => entry.type));
        const marks: TabulationMarkEvaluation[] = [];

        for (const evaluation of subject.evaluations) {
          const type = String(evaluation.type ?? '').toUpperCase();
          if (!type) continue;
          const fullMarks = Number(evaluation.fullMarks ?? 0);
          if (!seenTypes.has(type)) {
            seenTypes.add(type);
            types.push({ type, label: evaluationLabel(type), fullMarks });
          }
          marks.push({ type, fullMarks, obtained: evaluation.obtained ?? null });
        }

        if (types.length > 0) typesBySubject.set(subjectId, types);
        if (marks.length > 0 && studentId) {
          marksByStudentSubject.set(`${studentId}:${subjectId}`, marks);
        }
      }
    }
  }

  return { typesBySubject, marksByStudentSubject };
}

function mergeEvaluationTypes(
  primary: TabulationSubjectEvaluationType[],
  fallback: TabulationSubjectEvaluationType[],
): TabulationSubjectEvaluationType[] {
  const merged = new Map<string, TabulationSubjectEvaluationType>();
  for (const entry of [...fallback, ...primary]) {
    const type = String(entry?.type ?? '').toUpperCase();
    if (!type || merged.has(type)) continue;
    merged.set(type, {
      ...entry,
      type,
      label: entry.label || evaluationLabel(type),
      fullMarks: entry.fullMarks ?? 0,
    });
  }
  return [...merged.values()];
}

function mergeMarkEvaluations(
  primary: TabulationMarkEvaluation[],
  fallback: TabulationMarkEvaluation[],
): TabulationMarkEvaluation[] {
  const merged = new Map<string, TabulationMarkEvaluation>();
  for (const entry of [...fallback, ...primary]) {
    const type = String(entry?.type ?? '').toUpperCase();
    if (!type) continue;
    const current = merged.get(type);
    if (!current) {
      merged.set(type, { ...entry, type, obtained: entry.obtained ?? null });
      continue;
    }
    if (
      (current.obtained === null || current.obtained === undefined) &&
      entry.obtained !== null &&
      entry.obtained !== undefined
    ) {
      merged.set(type, { ...current, obtained: entry.obtained });
    }
  }
  return [...merged.values()];
}

function PrintContextTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-gradient-to-b from-white to-[#F8FAFC] px-3 py-2.5 shadow-xs">
      <p className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">{label}</p>
      <p className="mt-1 truncate text-xs font-bold text-[#0F172A]" title={value}>
        {value}
      </p>
    </div>
  );
}

export function MarksheetsPage() {
  const queryClient = useQueryClient();
  const school = useAuthStore((state) => state.school);
  const { year: activeYear } = useActiveAcademicYear();
  const rememberedExamId = useSelectionStore((state) => state.examId);
  const rememberedClassId = useSelectionStore((state) => state.classId);
  const setRememberedExamId = useSelectionStore((state) => state.setExamId);
  const setRememberedClassId = useSelectionStore((state) => state.setClassId);

  const [classId, setClassId] = useState(rememberedClassId);
  const [examId, setExamId] = useState(rememberedExamId ?? OVERALL_SELECTION_ID);
  const [previewStudentId, setPreviewStudentId] = useState<string | null>(null);
  const [printAllOpen, setPrintAllOpen] = useState(false);
  const [allMarksheetsBlob, setAllMarksheetsBlob] = useState<Blob | null>(null);
  const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [noticeLoading, setNoticeLoading] = useState(false);
  const [noticePdfBusy, setNoticePdfBusy] = useState(false);
  const [noticeError, setNoticeError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries({ type: 'active' });
      await queryClient.refetchQueries({ type: 'active' });
    } finally {
      setRefreshing(false);
    }
  };
  const [noticeData, setNoticeData] = useState<NoticeBoardPdfData | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfTask, setPdfTask] = useState<PdfTask>(null);
  const [pdfProgress, setPdfProgress] = useState(0);
  const [pdfError, setPdfError] = useState<unknown>(null);

  const scope: MarksheetScope = examId === OVERALL_SELECTION_ID ? 'OVERALL' : 'EXAM';

  const classesQuery = useQuery({
    queryKey: ['classes', 'ACTIVE'],
    queryFn: () => classApi.list('ACTIVE'),
    staleTime: 5 * 60_000,
  });

  const schoolProfileQuery = useQuery({
    queryKey: ['school-profile'],
    queryFn: schoolApi.getProfile,
    staleTime: 5 * 60_000,
  });

  const examsQuery = useQuery({
    queryKey: ['examinations', 'marksheets', activeYear?.id ?? 'all'],
    queryFn: () => examApi.list({ academicYearId: activeYear?.id }),
    staleTime: 30_000,
  });

  const classes = classesQuery.data ?? [];
  const exams: ExamSummary[] = examsQuery.data ?? [];
  const schoolProfile = schoolProfileQuery.data;
  const schoolAddress = [
    schoolProfile?.addressLine1,
    schoolProfile?.addressLine2,
    schoolProfile?.block,
    schoolProfile?.city,
    schoolProfile?.district,
    schoolProfile?.state,
    schoolProfile?.postalCode,
    schoolProfile?.country,
  ]
    .filter(Boolean)
    .join(', ');
  const examOptions = useMemo(
    () => [
      { id: OVERALL_SELECTION_ID, name: 'Overall (Annual)' },
      ...exams.map((exam) => ({ id: exam.id, name: exam.name, status: exam.status })),
    ],
    [exams],
  );

  useEffect(() => {
    if (scope === 'OVERALL') return;
    if (exams.length === 0) {
      setExamId(OVERALL_SELECTION_ID);
      return;
    }
    const exists = exams.some((exam) => exam.id === examId);
    if (exists) return;
    const preferred =
      exams.find((exam) => exam.id === rememberedExamId) ??
      exams.find((exam) => exam.status === 'UNLOCKED') ??
      exams[0];
    if (preferred) setExamId(preferred.id);
  }, [scope, examId, exams, rememberedExamId]);

  useEffect(() => {
    if (examId !== OVERALL_SELECTION_ID) setRememberedExamId(examId);
  }, [examId, setRememberedExamId]);

  useEffect(() => {
    if (classId) setRememberedClassId(classId);
  }, [classId, setRememberedClassId]);

  useEffect(() => {
    setPreviewStudentId(null);
    setPrintAllOpen(false);
    setAllMarksheetsBlob(null);
    setNoticeOpen(false);
    setNoticeLoading(false);
    setNoticePdfBusy(false);
    setNoticeError(null);
    setNoticeData(null);
    setPdfError(null);
  }, [scope, examId, classId]);

  const marksheetsQuery = useQuery({
    queryKey: ['marksheets', 'student-sheet-context', { classId, academicYearId: activeYear?.id }],
    queryFn: () =>
      fetchAllPages((page) =>
        marksApi.list({
          classId: classId || undefined,
          academicYearId: activeYear?.id,
          page,
          pageSize: 100,
        }),
      ),
    enabled: Boolean(classId),
    staleTime: 15_000,
  });

  const studentsQuery = useQuery({
    queryKey: ['students', 'student-sheets', { classId, academicYearId: activeYear?.id }],
    queryFn: () =>
      fetchAllPages((page) =>
        studentApi.list({
          academicYearId: activeYear?.id,
          classId,
          status: 'ACTIVE',
          sort: 'rollNumber',
          page,
          pageSize: 100,
        }),
      ),
    enabled: Boolean(classId),
    staleTime: 15_000,
  });

  const coScholasticQuery = useQuery({
    queryKey: [
      'co-scholastic-records',
      'marksheets',
      { classId, academicYearId: activeYear?.id },
    ],
    queryFn: () => coScholasticApi.listRecords(classId, activeYear!.id),
    // Co-scholastic grades are annual and exam-independent: only the overall sheet uses them.
    enabled: scope === 'OVERALL' && Boolean(classId && activeYear?.id),
    staleTime: 15_000,
  });

  const marksheets = marksheetsQuery.data ?? [];
  const selectedExam = useMemo(() => exams.find((exam) => exam.id === examId), [exams, examId]);
  const selectedClass = useMemo(
    () => classes.find((item) => item.id === classId),
    [classes, classId],
  );

  const examNames = useMemo(
    () =>
      new Map([
        ...exams.map((exam) => [exam.id, exam.name] as const),
        [OVERALL_SELECTION_ID, 'Overall (Annual)'] as const,
      ]),
    [exams],
  );
  const subjectNames = useMemo(
    () => new Map(marksheets.map((marksheet) => [marksheet.subjectId, marksheet.subjectName])),
    [marksheets],
  );
  const previewsReady =
    Boolean(classId && activeYear?.id) &&
    studentsQuery.data !== undefined &&
    (scope === 'EXAM' ? Boolean(examId) : examsQuery.data !== undefined);

  const previewsQuery = useQuery({
    queryKey: [
      'student-marksheets',
      'previews',
      {
        scope,
        examId: scope === 'EXAM' ? examId : undefined,
        examIds: scope === 'OVERALL' ? exams.map((exam) => exam.id) : undefined,
        classId,
        academicYearId: activeYear?.id,
      },
    ],
    queryFn: async () => {
      const academicYearId = activeYear!.id;
      if (scope === 'EXAM') {
        return [await marksheetsApi.printExam(examId, classId!, academicYearId)];
      }
      // There is no separate overall snapshot to read: the annual report is the
      // union of the published snapshots for every exam in the academic year.
      // Read the exam catalogue rather than the publications list so a missing
      // or restricted publication query can never blank the annual sheet.
      const previews = await Promise.all(
        exams.map((exam) => marksheetsApi.printExam(exam.id, classId!, academicYearId)),
      );
      return previews.filter((preview) => preview.rows.length > 0);
    },
    enabled: previewsReady,
    staleTime: 15_000,
    // Published results can change from another screen/tab; always re-read them
    // when the marksheet page is opened instead of serving a stale empty sheet.
    refetchOnMount: 'always',
  });

  const sheets = useMemo(
    () =>
      buildStudentMarksheets({
        students: studentsQuery.data ?? [],
        previews: previewsQuery.data ?? [],
        examNames,
        subjectNames,
        className: selectedClass?.name ?? marksheets[0]?.className ?? '',
      }),
    [
      studentsQuery.data,
      previewsQuery.data,
      examNames,
      subjectNames,
      selectedClass?.name,
      marksheets,
    ],
  );

  const previewSheet = sheets.find((sheet) => sheet.studentId === previewStudentId) ?? null;
  const scopeTitle =
    scope === 'EXAM'
      ? (selectedExam?.name ?? 'Examination')
      : 'Overall (Annual)';

  const buildPdfData = (sheet: StudentMarksheet): MarksheetPdfData => ({
    school: {
      name: school?.name ?? 'MarksMint School',
      branchName: schoolProfile?.branchName ?? school?.branchName,
      motto: school?.motto,
      slug: school?.slug,
      logoUrl: schoolProfile?.logoUrl,
      address: schoolAddress || undefined,
      trustName: schoolProfile?.trustName,
      affiliatedBoard: schoolProfile?.affiliatedBoard,
      registrationNumber: schoolProfile?.registrationNumber,
      udiseCode:
        previewsQuery.data?.[0]?.udiseCode ?? schoolProfile?.udiseCode ?? school?.udiseCode ?? null,
      phone: schoolProfile?.phone,
      email: schoolProfile?.email,
      website: schoolProfile?.website,
    },
    sheet,
    scope,
    sheetTitle: scopeTitle,
    academicYear: activeYear?.name ?? '',
    coScholastic: (scope === 'OVERALL' ? (coScholasticQuery.data ?? []) : [])
      .filter((record) => record.studentId === sheet.studentId)
      .map((record) => ({ name: record.activityName, grade: record.grade }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    publishedDate: new Date().toISOString().slice(0, 10),
  });

  const reportPdfProgress = (percent: number) => setPdfProgress(percent);

  const pdfProgressCopy = (() => {
    if (pdfTask === 'notice') {
      return {
        title: 'Preparing notice board sheet',
        label:
          pdfProgress < 40
            ? 'Preparing the school header and verification QR…'
            : 'Building the A4 landscape pages…',
      };
    }
    if (pdfTask === 'all') {
      return {
        title: 'Preparing all marksheets',
        label:
          pdfProgress < 65
            ? 'Generating student QR codes and images…'
            : 'Building the combined PDF…',
      };
    }
    return {
      title: 'Preparing marksheet',
      label:
        pdfProgress < 40
          ? 'Preparing the school logo, photo and QR…'
          : 'Building the A4 PDF…',
    };
  })();

  const handlePdfAction = async (action: 'download' | 'print', sheet: StudentMarksheet) => {
    setPdfError(null);
    const data = buildPdfData(sheet);
    try {
      const service = await import('../../../services/pdf/marksheet-pdf.service.js');
      let blob = previewBlob;
      if (!blob) {
        setPdfBusy(true);
        setPdfTask('marksheet');
        setPdfProgress(0);
        blob = await service.generateMarksheetPdfBlob(data, reportPdfProgress);
        setPreviewBlob(blob);
      }

      if (action === 'download') {
        service.downloadMarksheetBlob(blob, data);
        notifySuccess('Marksheet downloaded.');
      } else {
        service.printMarksheetBlob(blob, data);
        notifySuccess('Print dialog opened for the marksheet.');
      }
    } catch (error) {
      setPdfError(error);
      notifyError(error, action === 'download' ? 'Could not generate marksheet PDF.' : 'Could not print marksheet.');
    } finally {
      setPdfBusy(false);
      setPdfTask(null);
    }
  };

  const handlePrintAll = async () => {
    setPdfError(null);
    setPdfBusy(true);
    try {
      const service = await import('../../../services/pdf/marksheet-pdf.service.js');
      if (allMarksheetsBlob) {
        service.printAllMarksheetsBlob(allMarksheetsBlob);
      } else {
        setPdfTask('all');
        setPdfProgress(0);
        await service.printAllMarksheetsPdf(sheets.map(buildPdfData), reportPdfProgress);
      }
      notifySuccess('Print dialog opened for all marksheets.');
    } catch (error) {
      setPdfError(error);
      notifyError(error, 'Could not generate marksheets.');
    } finally {
      setPdfBusy(false);
      setPdfTask(null);
    }
  };

  const handleDownloadAll = async () => {
    setPdfError(null);
    setPdfBusy(true);
    try {
      const service = await import('../../../services/pdf/marksheet-pdf.service.js');
      if (allMarksheetsBlob) {
        service.downloadAllMarksheetsBlob(allMarksheetsBlob);
      } else {
        setPdfTask('all');
        setPdfProgress(0);
        await service.downloadAllMarksheetsPdf(sheets.map(buildPdfData), reportPdfProgress);
      }
      notifySuccess('All marksheets downloaded.');
    } catch (error) {
      setPdfError(error);
      notifyError(error, 'Could not generate marksheets.');
    } finally {
      setPdfBusy(false);
      setPdfTask(null);
    }
  };

  const loadNoticeBoardSheet = async () => {
    if (!activeYear || !classId || examId === OVERALL_SELECTION_ID) return;
    setNoticeOpen(true);
    setNoticeLoading(true);
    setNoticeError(null);
    setNoticeData(null);
    try {
      const publications = await resultsApi.listPublications({
        academicYearId: activeYear.id,
        publicationType: 'EXAM_CLASS',
        examinationId: examId,
        classId,
        status: 'PUBLISHED',
      });
      const publication = publications.find(
        (item) => item.id && item.status === 'PUBLISHED' && item.publicationType === 'EXAM_CLASS',
      );
      if (!publication?.id) {
        throw new Error(
          'No published result is available for this examination and class. Publish the result first.',
        );
      }
      const tabulation = await resultsApi.tabulation(publication.id, undefined, classId);

      // Older tabulation snapshots do not carry evaluation types. The published
      // print preview does, so use it to recover the subject/evaluation columns.
      let previews = previewsQuery.data ?? [];
      if (previews.length === 0) {
        try {
          previews = [await marksheetsApi.printExam(examId, classId, activeYear.id)];
        } catch {
          previews = [];
        }
      }
      const { typesBySubject, marksByStudentSubject } = collectPreviewEvaluations(previews);
      const serverSubjects = tabulation.subjects.map((subject) => {
        const existing = Array.isArray(subject.evaluationTypes) ? subject.evaluationTypes : [];
        const derived = typesBySubject.get(subject.id) ?? [];
        const evaluationTypes = mergeEvaluationTypes(existing, derived);
        return evaluationTypes.length > 0 ? { ...subject, evaluationTypes } : subject;
      });

      const schoolProfile = schoolProfileQuery.data ?? (await schoolApi.getProfile());
      const schoolId = school?.id ?? (schoolProfile as { id?: string }).id ?? null;
      const sequenceScope = { schoolId, examinationId: examId, classId };
      // Trust server subject order (exam schedule / created-at). Refresh the local cache.
      cacheExamSubjectSequence(sequenceScope, serverSubjects);
      const rosterIds = (studentsQuery.data ?? []).map((student: any) => String(student.id ?? student.studentId ?? '')).filter(Boolean);
      const panelStudentIds = new Set([
        ...sheets.map((sheet) => sheet.studentId),
        ...rosterIds,
      ].filter(Boolean));
      const sortedRows = [...tabulation.rows]
        .filter((row) => !classId || !row.classId || row.classId === classId)
        .filter((row) => panelStudentIds.size === 0 || panelStudentIds.has(row.studentId))
        .sort((a, b) => {
          const rollCompare = String(a.rollNumber ?? '').localeCompare(String(b.rollNumber ?? ''), undefined, {
            numeric: true,
            sensitivity: 'base',
          });
          if (rollCompare !== 0) return rollCompare;
          return String(a.studentName ?? '').localeCompare(String(b.studentName ?? ''), undefined, {
            sensitivity: 'base',
          });
        });
      // Show only subjects that have at least one recorded mark/outcome in this class sheet.
      const usedSubjectIds = new Set<string>();
      for (const row of sortedRows) {
        for (const [subjectId, mark] of Object.entries(row.subjects ?? {})) {
          const m = mark as
            | {
                obtained?: number | string | null;
                outcome?: string | null;
                evaluations?: TabulationMarkEvaluation[];
              }
            | undefined;
          if (!m) continue;
          if (m.obtained !== null && m.obtained !== undefined && m.outcome !== 'NOT_ENTERED') {
            usedSubjectIds.add(subjectId);
            continue;
          }
          if (m.outcome === 'ABSENT' || m.outcome === 'EXEMPT') usedSubjectIds.add(subjectId);
          if (
            (m.evaluations ?? []).some(
              (evaluation) => evaluation.obtained !== null && evaluation.obtained !== undefined,
            )
          ) {
            usedSubjectIds.add(subjectId);
          }
        }
      }
      const filteredSubjects = serverSubjects.filter((subject) => usedSubjectIds.has(subject.id));

      // Recompute display rank by percentage for a consistent notice-board ranking.
      const rankOrder = [...sortedRows].sort((a, b) => {
        const pct = Number(b.percentage ?? 0) - Number(a.percentage ?? 0);
        if (pct !== 0) return pct;
        const obtained = Number(b.totalObtained ?? 0) - Number(a.totalObtained ?? 0);
        if (obtained !== 0) return obtained;
        return String(a.studentName ?? '').localeCompare(String(b.studentName ?? ''), undefined, { sensitivity: 'base' });
      });
      const rankByStudentId = new Map<string, number>();
      let currentRank = 0;
      let lastKey = '';
      rankOrder.forEach((row, index) => {
        const key = `${Number(row.percentage ?? 0).toFixed(4)}|${Number(row.totalObtained ?? 0).toFixed(4)}|${Number(row.totalFull ?? 0).toFixed(4)}`;
        if (index === 0 || key !== lastKey) {
          currentRank = index + 1;
          lastKey = key;
        }
        rankByStudentId.set(row.studentId, currentRank);
      });
      const rankedRows = sortedRows.map((row) => ({ ...row, rank: rankByStudentId.get(row.studentId) ?? row.rank ?? null }));
      const enrichedRows = rankedRows.map((row) => ({
        ...row,
        subjects: Object.fromEntries(
          Object.entries(row.subjects ?? {}).map(([subjectId, mark]) => {
            const existing = Array.isArray(mark.evaluations) ? mark.evaluations : [];
            const derived = marksByStudentSubject.get(`${row.studentId}:${subjectId}`) ?? [];
            const evaluations = mergeMarkEvaluations(existing, derived);
            return [subjectId, evaluations.length > 0 ? { ...mark, evaluations } : mark];
          }),
        ),
      }));

      const normalizedTabulation = {
        ...tabulation,
        subjects: filteredSubjects.length > 0 ? filteredSubjects : serverSubjects,
        rows: enrichedRows,
      };
      setNoticeData({
        school: {
          ...schoolProfile,
          udiseCode: schoolProfile.udiseCode ?? school?.udiseCode ?? null,
        },
        examinationName: publication.examinationName ?? selectedExam?.name ?? 'Examination',
        academicYearName: activeYear.name,
        className: publication.className ?? selectedClass?.name ?? '',
        publishedDate: publication.lastPublishedAt ?? publication.publishedAt ?? null,
        publicationVersion: tabulation.version || publication.currentVersion,
        tabulation: normalizedTabulation,
      });
    } catch (error) {
      setNoticeError(error);
    } finally {
      setNoticeLoading(false);
    }
  };

  const handleNoticePdfAction = async (action: 'download' | 'open') => {
    if (!noticeData || noticePdfBusy) return;
    setNoticePdfBusy(true);
    setPdfTask('notice');
    setPdfProgress(0);
    try {
      const { downloadNoticeBoardPdf, openNoticeBoardPdf } = await import(
        '../../../services/notice-board-pdf.service.js'
      );
      if (action === 'download')
        await downloadNoticeBoardPdf(noticeData, reportPdfProgress);
      else await openNoticeBoardPdf(noticeData, reportPdfProgress);
    } finally {
      setNoticePdfBusy(false);
      setPdfTask(null);
    }
  };

  const isLoading =
    classesQuery.isLoading ||
    examsQuery.isLoading ||
    (Boolean(classId) && (studentsQuery.isLoading || marksheetsQuery.isLoading || previewsQuery.isLoading));

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Marksheets"
          description="Student-wise marksheets for the selected class and examination, or a consolidated annual report with co-scholastic grades."
          breadcrumbs={[{ label: 'Academic Records' }, { label: 'Marksheets' }]}
          icon={FileText}
          iconAccent={SCREEN_ACCENTS.marksheets}
          actions={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleRefresh()}
              loading={refreshing}
              aria-label="Refresh data"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </Button>
          }
        />
      </div>

      <div className="no-print">
        <ExamSelectorCard
          exams={examOptions}
          value={examId}
          onChange={setExamId}
          label="Report"
          allowAll={false}
          loading={examsQuery.isLoading}
          ariaLabel="Select examination or overall report"
        />
      </div>

      <div className="no-print">
        <ClassSelectorCard
          classes={classes}
          value={classId}
          onChange={setClassId}
          label="Select Class"
          allowAll={false}
          loading={classesQuery.isLoading}
        />
      </div>

      {scope === 'EXAM' && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CCFBF1] bg-gradient-to-r from-[#F0FDFA] to-white px-4 py-3">
          <div>
            <p className="text-xs font-bold text-[#0F766E]">Notice board result sheet</p>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              Published results only — class-wise A4 landscape pages with school header, subjects,
              totals, percentage and ranks.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void loadNoticeBoardSheet()}
            disabled={!classId || !examId}
          >
            <FileText className="h-3.5 w-3.5" /> Generate sheet
          </Button>
        </div>
      )}

      {scope === 'EXAM' && !examId && (
        <EmptyState
          title="Select an examination"
          description="Choose an examination above to view student marksheets."
          icon={ClipboardList}
        />
      )}

      {!classId && (
        <EmptyState
          title="Select a class"
          description="Choose a class above to load its student marksheets."
          icon={ClipboardList}
        />
      )}

      {classId && (
        <>
          {isLoading && <LoadingState label="Loading student marksheets…" />}
          {studentsQuery.error && (
            <ErrorBanner
              error={studentsQuery.error}
              title="Could not load the student roster"
              onRetry={() => void studentsQuery.refetch()}
            />
          )}
          {marksheetsQuery.error && (
            <ErrorBanner
              error={marksheetsQuery.error}
              title="Could not load marksheet context"
              onRetry={() => void marksheetsQuery.refetch()}
            />
          )}
          {previewsQuery.error && (
            <ErrorBanner
              error={previewsQuery.error}
              title="Could not calculate student results"
              onRetry={() => void previewsQuery.refetch()}
            />
          )}

          {!isLoading &&
            !studentsQuery.error &&
            !marksheetsQuery.error &&
            !previewsQuery.error &&
            scope === 'OVERALL' &&
            previewsQuery.data !== undefined &&
            previewsQuery.data.length === 0 && (
              <EmptyState
                compact
                title="No published exam results for this class"
                description={
                  <>
                    The overall marksheet is assembled from published exam snapshots. Publish an
                    exam result for this class, or select a class that already has published
                    results.{' '}
                    <Link
                      to="/schooladmin/results"
                      className="inline-flex items-center gap-0.5 font-semibold text-[#0F766E] underline-offset-2 hover:underline"
                    >
                      Open Results &amp; Publish
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </>
                }
                icon={ClipboardList}
              />
            )}

          {!isLoading &&
            !studentsQuery.error &&
            !marksheetsQuery.error &&
            !previewsQuery.error &&
            previewsQuery.data !== undefined &&
            sheets.length === 0 && (
              <EmptyState
                compact
                title="No students found"
                description="No active students are placed in this class for the selected academic year."
                icon={ClipboardList}
              />
            )}

          {!isLoading &&
            !studentsQuery.error &&
            !marksheetsQuery.error &&
            !previewsQuery.error &&
            previewsQuery.data !== undefined &&
            sheets.length > 0 &&
            (scope !== 'OVERALL' || previewsQuery.data.length > 0) && (
              <MarksheetCardPreview
                sheets={sheets}
                scope={scope}
                coScholasticRecords={scope === 'OVERALL' ? (coScholasticQuery.data ?? []) : []}
                onOpenStudent={(sheet) => { setPreviewBlob(null); setPreviewStudentId(sheet.studentId); }}
                onPrintAll={() => {
                  setAllMarksheetsBlob(null);
                  setPrintAllOpen(true);
                }}
              />
            )}
        </>
      )}

      <Modal
        open={Boolean(previewSheet)}
        onClose={() => { setPreviewStudentId(null); setPreviewBlob(null); }}
        icon={<FileText className="h-5 w-5" />}
        title="Student marksheet"
        description={
          previewSheet
            ? `${previewSheet.studentName} — Roll ${previewSheet.rollNumber}`
            : undefined
        }
        size="lg"
        footer={
          previewSheet ? (
            <>
              <Button variant="outline" onClick={() => { setPreviewStudentId(null); setPreviewBlob(null); }}>
                Back to marksheets
              </Button>
              <Button
                variant="secondary"
                loading={pdfBusy}
                onClick={() => void handlePdfAction('print', previewSheet)}
              >
                <Printer className="h-3.5 w-3.5" /> Print
              </Button>
              <Button loading={pdfBusy} onClick={() => void handlePdfAction('download', previewSheet)}>
                <Download className="h-3.5 w-3.5" /> Download PDF
              </Button>
            </>
          ) : undefined
        }
      >
        {previewSheet && (
          <div className="space-y-3">
            {pdfError ? <ErrorBanner error={pdfError} title="Could not prepare the PDF" /> : null}
            <p className="text-[11px] text-[#64748B]">
              A4 portrait preview. Print, download and the PDF shown here are generated from the
              same document.
            </p>
            <Suspense fallback={<LoadingState label="Preparing A4 preview…" />}>
              <MarksheetPdfPreview data={buildPdfData(previewSheet)} onReady={setPreviewBlob} />
            </Suspense>
          </div>
        )}
      </Modal>

      <Modal
        open={printAllOpen}
        onClose={() => {
          setPrintAllOpen(false);
          setAllMarksheetsBlob(null);
        }}
        icon={<FileText className="h-5 w-5" />}
        title="All marksheets"
        description="Preview every student's A4 page, then print the combined document or download it."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setPrintAllOpen(false);
                setAllMarksheetsBlob(null);
              }}
            >
              Back
            </Button>
            <Button variant="secondary" loading={pdfBusy} onClick={() => void handleDownloadAll()}>
              <Download className="h-3.5 w-3.5" /> Download PDF
            </Button>
            <Button loading={pdfBusy} onClick={() => void handlePrintAll()}>
              <Printer className="h-3.5 w-3.5" /> Print all ({sheets.length})
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {pdfError ? <ErrorBanner error={pdfError} title="Could not prepare the PDF" /> : null}
          <div className="grid gap-3 sm:grid-cols-3">
            <PrintContextTile label="Selected class" value={selectedClass?.name ?? '—'} />
            <PrintContextTile
              label="Selected report"
              value={scope === 'EXAM' ? (selectedExam?.name ?? 'Examination') : 'Overall (Annual)'}
            />
            <PrintContextTile label="Academic year" value={activeYear?.name ?? '—'} />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
            <Pill tone="info">{sheets.length} students</Pill>
            <span className="text-[11px] font-medium text-[#64748B]">
              A4 portrait · one page per student
            </span>
          </div>

          <Suspense fallback={<LoadingState label="Preparing A4 preview…" />}>
            <AllMarksheetsPdfPreview
              items={sheets.map((sheet) => buildPdfData(sheet))}
              onReady={setAllMarksheetsBlob}
            />
          </Suspense>

          <p className="text-[11px] leading-relaxed text-[#64748B]">
            The preview, print dialog and download all use this combined document. Each student gets
            a separate A4 page for the selected class and{' '}
            {scope === 'EXAM' ? 'examination.' : 'annual academic report.'}
          </p>
        </div>
      </Modal>

      <TaskProgressLoader
        open={pdfTask !== null}
        percent={pdfProgress}
        title={pdfProgressCopy.title}
        label={pdfProgressCopy.label}
        message="Preparing the printable document. Keep this window open while we finish."
        detail={
          pdfTask === 'all'
            ? `${sheets.length} A4 marksheets from the selected class.`
            : pdfTask === 'notice'
              ? 'A4 landscape sheets from the published result snapshot.'
              : undefined
        }
      />

      <NoticeBoardResultModal
        open={noticeOpen}
        loading={noticeLoading}
        pdfBusy={noticePdfBusy}
        pdfProgress={pdfTask === 'notice' ? pdfProgress : 0}
        error={noticeError}
        data={noticeData}
        onClose={() => setNoticeOpen(false)}
        onRetry={() => void loadNoticeBoardSheet()}
        onDownload={() => void handleNoticePdfAction('download')}
        onOpenPdf={() => void handleNoticePdfAction('open')}
      />

    </div>
  );
}
