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
 * Converts server-calculated exam previews into one sheet per student.
 * An overall sheet is the union of every selected exam's preview rows; no marks
 * are recalculated here and missing entries are never treated as zero.
 */
export function buildStudentMarksheets({
  students,
  previews,
  examNames,
  subjectNames,
  className,
}: BuildStudentMarksheetsInput): StudentMarksheet[] {
  const previewRows = new Map<string, Map<string, ResultPreviewRow>>();
  for (const preview of previews) {
    previewRows.set(
      preview.examId,
      new Map(preview.rows.map((row) => [row.studentId, row])),
    );
  }

  const roster = new Map<string, RosterStudent>();
  for (const student of students) roster.set(student.id, student);
  if (roster.size === 0) {
    for (const preview of previews) {
      for (const row of preview.rows) {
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
    const exams: StudentMarksheetExam[] = previews.map((preview) => {
      const row = previewRows.get(preview.examId)?.get(student.id) ?? null;
      const complete = row?.status === 'COMPLETE' && row.result !== null;
      const missingSubjects = complete
        ? []
        : (row?.missingSubjectIds ?? [])
            .map((subjectId) => subjectNames.get(subjectId) ?? subjectId)
            .filter((name, index, all) => all.indexOf(name) === index);
      return {
        examId: preview.examId,
        examName: examNames.get(preview.examId) ?? preview.examId,
        status: complete ? 'COMPLETE' : 'INCOMPLETE',
        row,
        missingSubjects,
      };
    });

    const completeExams = exams.filter((exam) => exam.status === 'COMPLETE' && exam.row?.result);
    const totalFull = completeExams.reduce(
      (sum, exam) => sum + numberValue(exam.row!.result!.totalFull),
      0,
    );
    const totalObtained = completeExams.reduce(
      (sum, exam) => sum + numberValue(exam.row!.result!.totalObtained),
      0,
    );
    const percentage =
      totalFull === 0 ? 0 : roundPercentage2((totalObtained / totalFull) * 100);
    const snapshotRank = previews
      .map((preview) => preview.rows.find((row) => row.studentId === student.id))
      .find((row) => row?.rank != null);
    const hasIncompleteExam = exams.length === 0 || exams.some((exam) => exam.status === 'INCOMPLETE');
    const outcome = hasIncompleteExam
      ? 'INCOMPLETE'
      : completeExams.some((exam) => exam.row!.result!.resultStatus === 'FAIL')
        ? 'FAIL'
        : 'PASS';

    return {
      studentId: student.id,
      studentName: student.fullName,
      rollNumber: student.rollNumber ?? '—',
      className,
      dateOfBirth: student.dateOfBirth ?? null,
      guardianName: student.guardianName ?? null,
      address: student.address ?? null,
      photoUrl: student.photoUrl ?? null,
      status: hasIncompleteExam ? 'INCOMPLETE' : 'COMPLETE',
      outcome,
      exams,
      totalFull,
      totalObtained,
      percentage,
      // Both exam-wise and overall sheets are built from published snapshots,
      // so the grade stored with the snapshot is authoritative in either scope.
      grade: completeExams[0]?.row!.result!.grade ?? null,
      rank: snapshotRank?.rank ?? null,
      missingSubjects: [
        ...new Set(exams.flatMap((exam) => exam.missingSubjects)),
      ],
    };
  });

  // No ranking here: `rank` comes only from the published snapshot row.
  return sheets;
}
