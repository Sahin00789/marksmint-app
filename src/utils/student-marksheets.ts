import type { ExamResultPreview, ResultPreviewRow, StudentListItem } from '../types/domain.js';
import type { StudentMarksheet, StudentMarksheetExam } from '../types/marksheets.js';

type RosterStudent = Pick<
  StudentListItem,
  'id' | 'fullName' | 'rollNumber' | 'dateOfBirth' | 'guardianName' | 'address' | 'photoUrl'
>;

interface BuildStudentMarksheetsInput {
  students: ReadonlyArray<RosterStudent>;
  previews: ReadonlyArray<ExamResultPreview>;
  examNames: ReadonlyMap<string, string>;
  subjectNames: ReadonlyMap<string, string>;
  className: string;
}

const numberValue = (value: string | number | null | undefined): number => {
  if (value === null || value === undefined) return 0;
  return typeof value === 'number' ? value : Number(value);
};

const roundPercentage2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

const sortByRoll = (a: RosterStudent, b: RosterStudent): number =>
  (a.rollNumber ?? '').localeCompare(b.rollNumber ?? '', undefined, { numeric: true }) ||
  a.fullName.localeCompare(b.fullName);

/**
 * Converts server-calculated previews into one sheet per student.
 * Exam scope: one exam preview supplies both the columns and the summary.
 * Overall scope: exam previews supply the columns, while the OVERALL preview
 * supplies the authoritative total, percentage, grade, result and rank.
 * Nothing is recalculated here and missing entries are never treated as zero.
 */
export function buildStudentMarksheets({
  students,
  previews,
  examNames,
  subjectNames,
  className,
}: BuildStudentMarksheetsInput): StudentMarksheet[] {
  // Defensive against persisted/cached payloads written by older deployments.
  const previewList: readonly ExamResultPreview[] = Array.isArray(previews) ? previews : [];
  const overallPreview = previewList.find((preview) => preview.examId === 'OVERALL') ?? null;
  const examPreviews = previewList.filter((preview) => preview.examId !== 'OVERALL');
  const overallRows = new Map<string, ResultPreviewRow>(
    (overallPreview?.rows ?? []).map((row) => [row.studentId, row]),
  );

  const previewRows = new Map<string, Map<string, ResultPreviewRow>>();
  for (const preview of examPreviews) {
    previewRows.set(
      preview.examId,
      new Map(preview.rows.map((row) => [row.studentId, row])),
    );
  }

  const roster = new Map<string, RosterStudent>();
  for (const student of students) roster.set(student.id, student);
  if (roster.size === 0) {
    for (const preview of [...examPreviews, ...(overallPreview ? [overallPreview] : [])]) {
      for (const row of preview.rows) {
        if (roster.has(row.studentId)) continue;
        roster.set(row.studentId, {
          id: row.studentId,
          fullName: row.studentName,
          rollNumber: row.rollNumber,
          dateOfBirth: null,
          guardianName: null,
          address: null,
          photoUrl: null,
        });
      }
    }
  }

  const sheets: StudentMarksheet[] = [...roster.values()].sort(sortByRoll).map((student) => {
    const exams: StudentMarksheetExam[] = examPreviews.map((preview) => {
      const row = previewRows.get(preview.examId)?.get(student.id) ?? null;
      const complete = row?.status === 'COMPLETE' && row.result !== null;
      const missingSubjects = complete
        ? []
        : (row?.missingSubjectIds ?? [])
            .map((subjectId) => subjectNames.get(subjectId) ?? subjectId)
            .filter((name, index, all) => all.indexOf(name) === index);
      return {
        examId: preview.examId,
        examName: preview.examName ?? examNames.get(preview.examId) ?? preview.examId,
        status: complete ? 'COMPLETE' : 'INCOMPLETE',
        row,
        missingSubjects,
      };
    });

    const completeExams = exams.filter((exam) => exam.status === 'COMPLETE' && exam.row?.result);
    const computedFull = completeExams.reduce(
      (sum, exam) => sum + numberValue(exam.row!.result!.totalFull),
      0,
    );
    const computedObtained = completeExams.reduce(
      (sum, exam) => sum + numberValue(exam.row!.result!.totalObtained),
      0,
    );
    const computedPercentage =
      computedFull === 0 ? 0 : roundPercentage2((computedObtained / computedFull) * 100);
    const computedRank = previewList
      .map((preview) => preview.rows.find((row) => row.studentId === student.id))
      .find((row) => row?.rank != null)?.rank ?? null;
    const hasIncompleteExam = exams.length === 0 || exams.some((exam) => exam.status === 'INCOMPLETE');
    const computedOutcome: StudentMarksheet['outcome'] = hasIncompleteExam
      ? 'INCOMPLETE'
      : completeExams.some((exam) => exam.row!.result!.resultStatus === 'FAIL')
        ? 'FAIL'
        : 'PASS';
    const computedGrade = completeExams[0]?.row!.result!.grade ?? null;

    const overallRow = overallPreview ? overallRows.get(student.id) ?? null : null;
    const hasAuthoritativeOverall = Boolean(overallPreview && overallRow?.result);
    const totalFull = overallPreview
      ? hasAuthoritativeOverall
        ? numberValue(overallRow!.result!.totalFull)
        : 0
      : computedFull;
    const totalObtained = overallPreview
      ? hasAuthoritativeOverall
        ? numberValue(overallRow!.result!.totalObtained)
        : 0
      : computedObtained;
    const percentage = overallPreview
      ? hasAuthoritativeOverall
        ? numberValue(overallRow!.result!.percentage)
        : 0
      : computedPercentage;

    return {
      studentId: student.id,
      studentName: student.fullName,
      rollNumber: student.rollNumber ?? '—',
      className,
      dateOfBirth: student.dateOfBirth ?? null,
      guardianName: student.guardianName ?? null,
      address: student.address ?? null,
      photoUrl: student.photoUrl ?? null,
      status: overallPreview
        ? hasAuthoritativeOverall && overallRow!.status === 'COMPLETE'
          ? 'COMPLETE'
          : 'INCOMPLETE'
        : hasIncompleteExam
          ? 'INCOMPLETE'
          : 'COMPLETE',
      outcome: overallPreview
        ? hasAuthoritativeOverall
          ? overallRow!.result!.resultStatus
          : 'INCOMPLETE'
        : computedOutcome,
      exams,
      totalFull,
      totalObtained,
      percentage,
      // Overall rank/grade come only from the immutable OVERALL_CLASS snapshot.
      // Exam sheets use their own published snapshot row.
      grade: hasAuthoritativeOverall
        ? overallRow!.result!.grade
        : overallPreview
          ? null
          : computedGrade,
      rank: hasAuthoritativeOverall
        ? overallRow!.rank ?? null
        : overallPreview
          ? null
          : computedRank,
      missingSubjects: [
        ...new Set([
          ...(overallRow?.missingSubjectIds ?? []).map(
            (subjectId) => subjectNames.get(subjectId) ?? subjectId,
          ),
          ...exams.flatMap((exam) => exam.missingSubjects),
        ]),
      ],
    };
  });

  // No ranking is calculated here: ranks come only from published snapshot rows.
  return sheets;
}
