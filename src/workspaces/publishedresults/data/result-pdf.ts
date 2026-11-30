import type { ResultPreviewRow } from '../../../types/domain.js';
import type { MarksheetPdfData } from '../../../services/pdf/marksheet-pdf.service.js';
import type { DocumentSchool } from '../../../services/pdf/pdf-shared.js';
import type { PublicResultSubject } from '../../../types/results.js';
import type { ResultSession } from './result-session.js';

type ResultSubject = NonNullable<ResultPreviewRow['result']>['subjects'][number];
type EvaluationType = ResultSubject['evaluations'][number]['type'];
type SubjectOutcome = ResultSubject['outcome'];

const EVALUATION_TYPES: EvaluationType[] = [
  'WRITTEN',
  'ORAL',
  'THEORY',
  'PRACTICAL',
  'INTERNAL',
  'TOTAL',
  'OTHER',
];

const EVALUATION_LABELS: Record<EvaluationType, string> = {
  WRITTEN: 'Written',
  ORAL: 'Oral',
  THEORY: 'Theory',
  PRACTICAL: 'Practical',
  INTERNAL: 'Internal',
  TOTAL: 'Total',
  OTHER: 'Other',
};

function evaluationTypeOf(value: string): EvaluationType {
  const normalized = value.trim().toUpperCase() as EvaluationType;
  return EVALUATION_TYPES.includes(normalized) ? normalized : 'OTHER';
}

function subjectOutcomeOf(value: string | undefined): SubjectOutcome {
  const status = value?.trim().toUpperCase();
  if (status === 'ABSENT') return 'ABSENT';
  if (status === 'EXEMPT' || status === 'EXEMPTED') return 'EXEMPT';
  return 'PASS';
}

function overallOutcomeOf(value: string | undefined): 'PASS' | 'FAIL' {
  return value?.trim().toUpperCase() === 'FAIL' ? 'FAIL' : 'PASS';
}

function toPreviewSubjects(subjects: PublicResultSubject[]): ResultSubject[] {
  return subjects.map((subject, index) => {
    const evaluations = (subject.evaluations ?? []).map((evaluation) => {
      const type = evaluationTypeOf(evaluation.type);
      return {
        type,
        fullMarks: evaluation.fullMarks,
        obtained: evaluation.obtained ?? null,
      };
    });

    return {
      subjectId: `${subject.name || 'subject'}-${index}`,
      name: subject.name,
      fullMarks: subject.fullMarks,
      obtained: subject.obtained ?? null,
      percentage:
        subject.fullMarks > 0 && subject.obtained !== null && subject.obtained !== undefined
          ? Math.round((subject.obtained / subject.fullMarks) * 10000) / 100
          : null,
      grade: subject.grade ?? null,
      gradePoint: null,
      outcome: subjectOutcomeOf(subject.status),
      includedInAggregate: subject.includedInAggregate ?? true,
      isOptional: false,
      evaluations,
      components: evaluations.map((evaluation, evaluationIndex) => ({
        id: `${subject.name || 'subject'}-${evaluationIndex}`,
        name: EVALUATION_LABELS[evaluation.type],
        type: evaluation.type,
        maxMarks: evaluation.fullMarks,
        obtained: evaluation.obtained,
      })),
    };
  });
}

/** Reuses the marksheet renderer so the public PDF is visually identical. */
export function buildPublicResultPdfData(session: ResultSession): MarksheetPdfData {
  const info = session.school.info;
  const address = [
    info?.addressLine1,
    info?.addressLine2,
    info?.block,
    info?.city,
    info?.district,
    info?.state,
    info?.postalCode,
    info?.country,
  ]
    .filter(Boolean)
    .join(', ');

  const school: DocumentSchool = {
    name: session.school.name,
    slug: session.school.slug,
    branchName: info?.branchName,
    motto: info?.motto,
    logoUrl: info?.logoUrl ?? undefined,
    address: address || undefined,
    trustName: info?.trustName,
    affiliatedBoard: info?.affiliatedBoard,
    registrationNumber: info?.registrationNumber,
    udiseCode: info?.udiseCode,
    phone: info?.phone,
    email: info?.email,
    website: info?.website,
  };

  const { result, student } = session;
  const subjects = toPreviewSubjects(result.subjects ?? []);
  const outcome = overallOutcomeOf(result.resultStatus);
  const totalFull = result.totalFull ?? 0;
  const totalObtained = result.totalObtained ?? 0;
  const percentage = result.percentage ?? 0;
  const studentName = student.fullName || result.studentName || 'Student';
  const rollNumber = student.rollNumber || result.rollNumber || '-';

  const row: ResultPreviewRow = {
    studentId: rollNumber || studentName,
    studentName,
    rollNumber,
    status: 'COMPLETE',
    missingSubjectIds: [],
    result: {
      subjects,
      totalFull,
      totalObtained,
      percentage,
      percentageRaw: percentage,
      grade: result.grade ?? null,
      gradePoint: null,
      resultStatus: outcome,
      includedSubjects: subjects.filter((subject) => subject.includedInAggregate).length,
      absentSubjects: subjects.filter((subject) => subject.outcome === 'ABSENT').length,
      exemptedSubjects: subjects.filter((subject) => subject.outcome === 'EXEMPT').length,
      policyVersion: result.version ?? 1,
    },
  };

  return {
    school,
    sheet: {
      studentId: rollNumber || studentName,
      studentName,
      rollNumber,
      className: result.className ?? session.entry.className,
      dateOfBirth: student.dateOfBirth ?? null,
      guardianName: student.guardianName ?? null,
      address: student.address ?? null,
      photoUrl: null,
      status: 'COMPLETE',
      outcome,
      exams: [
        {
          examId: session.entry.examinationId ?? 'published-result',
          examName: session.entry.title,
          status: 'COMPLETE',
          row,
          missingSubjects: [],
        },
      ],
      totalFull,
      totalObtained,
      percentage,
      grade: result.grade ?? null,
      rank: result.rank ?? null,
      missingSubjects: [],
    },
    scope: session.entry.type,
    sheetTitle: session.entry.title,
    academicYear: result.academicYearName ?? session.entry.academicYearName,
    coScholastic: [],
    publishedDate: result.publishedAt ?? session.entry.publishedAt,
    showSignatures: false,
    gradeBands: result.gradeBands ?? [],
  };
}
