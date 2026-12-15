/* ------------------------------------------------------------------ */
/* Results publication (admin)                                         */
/* ------------------------------------------------------------------ */

export type PublicationType = 'EXAM_CLASS' | 'OVERALL_CLASS';
export type PublicationStatus = 'UNPUBLISHED' | 'PUBLISHED';

export interface PublicationSummary {
  id: string | null;
  publicationType?: PublicationType;
  status: PublicationStatus;
  currentVersion: number;
  currentSnapshotVersionId?: string | null;
  examinationId?: string | null;
  academicYearName?: string | null;
  className?: string | null;
  examinationName?: string | null;
  publishedAt?: string | null;
  lastPublishedAt?: string | null;
  staleSource: boolean;
}

/** Frozen tabulation rows returned by the published-result tabulation endpoint. */
export interface TabulationSubjectEvaluationType {
  type: string;
  label: string;
  fullMarks: number | string;
}

export interface TabulationSubject {
  id: string;
  name: string;
  code?: string | null;
  isOptional?: boolean;
  displayOrder?: number;
  fullMarks?: number | string;
  evaluationTypes?: TabulationSubjectEvaluationType[];
}

export interface TabulationMarkEvaluation {
  type: string;
  fullMarks: number | string;
  obtained: number | string | null;
}

export interface TabulationMark {
  obtained: number | string | null;
  grade: string | null;
  outcome: string;
  includedInAggregate: boolean;
  fullMarks?: number | string;
  evaluations?: TabulationMarkEvaluation[];
}

export interface TabulationRow {
  classId?: string;
  className?: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  subjects: Record<string, TabulationMark>;
  totalObtained: number | string;
  totalFull: number | string;
  percentage: number | string;
  grade: string | null;
  resultStatus: string;
  rank: number | null;
}

export interface TabulationSheet {
  versionId: string;
  version: number;
  subjects: TabulationSubject[];
  rows: TabulationRow[];
}

/* ------------------------------------------------------------------ */
/* Live class result sheet (teacher dashboard)                         */
/* ------------------------------------------------------------------ */

export interface ClassResultEvaluation {
  type: string;
  label: string;
  fullMarks: number;
}

export interface ClassResultSubject {
  subjectId: string;
  subjectName: string;
  displayOrder: number;
  fullMarks: number;
  evaluationTypes: ClassResultEvaluation[];
}

export interface ClassResultSubjectMark {
  subjectId: string;
  status: 'ENTERED' | 'MISSING' | 'NOT_APPLICABLE';
  obtained: number | null;
  fullMarks: number;
  percentage: number | null;
  grade: string | null;
  outcome: 'PASS' | 'FAIL' | 'ABSENT' | 'EXEMPT' | 'NOT_ENTERED' | 'NOT_APPLICABLE';
  includedInAggregate: boolean;
  evaluations: Array<{ type: string; fullMarks: number; obtained: number | null }>;
}

export interface ClassResultRow {
  studentId: string;
  rollNumber: string;
  studentName: string;
  subjects: Record<string, ClassResultSubjectMark>;
  totalObtained: number;
  totalFull: number;
  percentage: number;
  grade: string | null;
  resultStatus: 'PASS' | 'FAIL' | 'INCOMPLETE';
  rank: number | null;
  rankTied: boolean;
}

export interface ClassResultSheet {
  scope: {
    examinationId: string;
    examinationName: string;
    academicYearId: string;
    academicYearName: string;
    classId: string;
    className: string;
    examStatus: string;
    generatedAt: string;
    source: 'LIVE_MARKS';
  };
  subjects: ClassResultSubject[];
  rows: ClassResultRow[];
  publicationStatus: 'PUBLISHED' | 'UNPUBLISHED';
  ranksVisible: boolean;
  summary: {
    students: number;
    complete: number;
    incomplete: number;
    subjectCount: number;
  };
}

export interface ReadinessReport {
  className: string;
  classes?: Array<{ id: string; name: string }>;
  totalStudents: number;
  expectedEntries: number;
  completedEntries: number;
  missingEntries: number;
  completionPercentage: number;
  incompleteStudents: number;
  pendingMarksheets: number;
  rejectedMarksheets: number;
  unverifiedMarksheets: number;
  validationErrors: Array<{ code: string; message: string; resourceType: string; resourceId: string | null }>;
}

export interface ReadinessSuccess {
  success: true;
  publicationType: PublicationType;
  publication: PublicationSummary;
  ready: true;
  report: ReadinessReport;
}

export type MissingEvaluationStatus = 'MISSING' | 'PARTIAL' | 'ENTERED';

export interface MissingSubjectComponent {
  name: string;
  fullMarks: number;
  obtained: number | null;
}

export interface MissingSubjectEvaluation {
  type: string;
  label: string;
  fullMarks: number;
  obtained: number | null;
  status: MissingEvaluationStatus;
  components: MissingSubjectComponent[];
}

export interface MissingSubject {
  subjectId: string;
  subjectName: string;
  marksheetId: string | null;
  marksheetStatus?: string | null;
  className?: string | null;
  fullMarks?: number;
  reason?: 'MARKS_NOT_ENTERED' | 'COMPONENT_MARKS_MISSING';
  evaluations?: MissingSubjectEvaluation[];
}

export interface IncompleteStudent {
  studentId: string;
  rollNumber: string;
  studentName: string;
  classId?: string | null;
  className?: string | null;
  missingSubjects?: MissingSubject[];
  missing?: Array<Record<string, unknown>>;
}

export interface MarksheetIssue {
  marksheetId: string;
  classId: string;
  className: string;
  subjectName: string;
  teacherName: string | null;
  status: 'DRAFT' | 'SUBMITTED' | 'REJECTED';
  url: string;
}

export interface ReadinessClassBreakdown {
  classId: string;
  className: string;
  totalStudents: number;
  incompleteStudents: number;
}

export interface ReadinessBlocked {
  success: false;
  code: string;
  message: string;
  summary?: Record<string, number>;
  classBreakdown?: ReadinessClassBreakdown[];
  incompleteStudents?: IncompleteStudent[];
  marksheetIssues?: MarksheetIssue[];
  validationErrors?: ReadinessReport['validationErrors'];
  pagination?: { page: number; limit: number; total: number; totalPages: number };
}

export type ReadinessResponse = ReadinessSuccess | ReadinessBlocked;

export interface PublishInput {
  publicationType: PublicationType;
  academicYearId: string;
  classId?: string;
  examinationId?: string;
  accessPin?: string | null;
  reason?: string;
  idempotencyKey?: string;
}

export interface PublishResult {
  publication: PublicationSummary;
  version: {
    id: string;
    version: number;
    checksum: string;
    totalStudents: number;
    sourceRevision: string;
    generatedAt: string;
    activatedAt: string | null;
  };
  supersededVersionId: string | null;
}

/* ------------------------------------------------------------------ */
/* Public result portal                                                */
/* ------------------------------------------------------------------ */

export interface PublicClassEntry {
  classId: string;
  className: string;
  publishedAt: string | null;
  requiresPin: boolean;
}

export interface PublicExamResultGroup {
  examinationId: string;
  examinationName: string;
  academicYearId: string;
  academicYearName: string;
  classes: PublicClassEntry[];
}

export interface PublicOverallResultGroup {
  academicYearId: string;
  academicYearName: string;
  classes: PublicClassEntry[];
}

export interface PublicSchoolInfo {
  motto: string | null;
  branchName: string | null;
  trustName: string | null;
  affiliatedBoard: string | null;
  registrationNumber: string | null;
  udiseCode: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  district: string | null;
  block: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  registeredOn: string;
  logoUrl: string | null;
}

export interface PublicSchoolEntry {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  /** The school's currently ACTIVE academic year, if one is configured. */
  activeAcademicYearId: string | null;
  activeAcademicYearName: string | null;
  info?: PublicSchoolInfo;
  examResults: Array<PublicClassEntry & {
    examinationId: string;
    examinationName: string;
    academicYearId: string;
    academicYearName: string;
  }>;
  overallResults: Array<PublicClassEntry & {
    academicYearId: string;
    academicYearName: string;
  }>;
}

export interface PublicDirectory {
  schools: PublicSchoolEntry[];
}

export interface PublicOptions {
  school: { id: string; name: string; slug: string };
  academicYears: Array<{ id: string; name: string }>;
  examResults: PublicExamResultGroup[];
  overallResults: PublicOverallResultGroup[];
}

export interface PublicLookupInput {
  schoolId: string;
  academicYearId: string;
  resultType: 'EXAM' | 'OVERALL';
  examinationId?: string;
  classId: string;
  rollNumber: string;
  dateOfBirth: string;
  pin?: string;
}

export interface PublicResultEvaluation {
  type: string;
  fullMarks: number;
  obtained: number | null;
}

export interface PublicResultSubject {
  name: string;
  fullMarks: number;
  obtained: number | null;
  grade?: string | null;
  status?: string;
  includedInAggregate?: boolean;
  evaluations?: PublicResultEvaluation[];
}

export interface PublicResultGradeBand {
  grade: string;
  minPercentage: number;
  maxPercentage: number;
}

export interface PublicResultPayload {
  notice?: string | null;
  type?: 'EXAM' | 'OVERALL';
  examination?: { name: string } | null;
  academicYearName?: string;
  className?: string;
  gradeBands?: PublicResultGradeBand[];
  studentName?: string;
  rollNumber?: string;
  totalObtained?: number;
  totalFull?: number;
  percentage?: number;
  grade?: string | null;
  resultStatus?: string;
  rank?: number | null;
  promotionStatus?: string | null;
  exams?: Array<Record<string, unknown>> | null;
  version?: number;
  publishedAt?: string;
  evaluationTypes?: string[];
  subjects?: PublicResultSubject[];
}

export interface PublicLookupResponse {
  school: { name: string; logoUrl?: string };
  result: PublicResultPayload;
  student: {
    fullName: string;
    rollNumber: string;
    dateOfBirth?: string | null;
    guardianName?: string | null;
    address?: string | null;
  };
  downloadToken: string;
  downloadExpiresAt: string;
}
