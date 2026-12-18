export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PageEnvelope<T> {
  data: T[];
  meta: PageMeta;
}

export interface DataEnvelope<T> {
  data: T;
}

/* ------------------------------------------------------------------ */
/* Academic structure                                                  */
/* ------------------------------------------------------------------ */

export type AcademicYearStatus = 'PLANNED' | 'ACTIVE' | 'CLOSED';

export interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: AcademicYearStatus;
  activatedAt: string | null;
  closedAt: string | null;
  createdAt: string;
}

export type RecordStatus = 'ACTIVE' | 'ARCHIVED';

export interface SchoolClass {
  id: string;
  name: string;
  level: number;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ClassSubject {
  id: string;
  academicYearId: string;
  classId: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  subjectStatus: RecordStatus;
  isOptional: boolean;
  countInAggregate: boolean;
  displayOrder: number;
  examUsageCount: number;
}

export interface CoScholasticActivity {
  id: string;
  name: string;
  code: string;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ClassCoScholasticActivity {
  id: string;
  academicYearId: string;
  classId: string;
  activityId: string;
  activityName: string;
  activityCode: string;
  activityStatus: RecordStatus;
  displayOrder: number;
}

export interface CoScholasticRecord {
  id: string;
  studentId: string;
  studentName: string;
  rollNumber: string | null;
  activityId: string;
  activityName: string;
  grade: string;
  updatedAt: string;
}

export type CoScholasticGrade = 'A' | 'B' | 'C' | 'D';

export interface CoScholasticImportRow {
  sourceRow: number;
  rollNumber?: string;
  studentName: string;
  grades: Array<{ activityId: string; grade: CoScholasticGrade }>;
}

export interface CoScholasticImportResult {
  created: number;
  updated: number;
  total: number;
  errors: Array<{ row: number; column: string | null; message: string }>;
}

/* ------------------------------------------------------------------ */
/* Students                                                            */
/* ------------------------------------------------------------------ */

export type StudentStatus = 'ACTIVE' | 'INACTIVE';
export type Gender = 'MALE' | 'FEMALE' | 'OTHER';

export interface StudentListItem {
  id: string;
  fullName: string;
  dateOfBirth: string | null;
  gender: Gender | null;
  guardianName: string | null;
  guardianMobile: string | null;
  email: string | null;
  address: string | null;
  photoUrl: string | null;
  status: StudentStatus;
  academicYearId: string | null;
  classId: string | null;
  className: string | null;
  rollNumber: string | null;
}

export interface StudentDetail extends StudentListItem {
  deactivatedAt: string | null;
  deactivationReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudentSubjectRegistration {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  status: 'ACTIVE' | 'DROPPED';
  registeredOn: string;
}

export interface StudentSubjectOption {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  isOptional: boolean;
  displayOrder: number;
}

export interface StudentSubjects {
  registrations: StudentSubjectRegistration[];
  subjects: StudentSubjectOption[];
}

export interface ClassOptionalSubjects {
  subjects: StudentSubjectOption[];
  registrations: Array<{
    studentId: string;
    subjectId: string;
    status: 'ACTIVE' | 'DROPPED';
  }>;
}

export type PromotionAction = 'PROMOTE' | 'RETAIN' | 'SKIP';

export interface PromotionStudent {
  studentId: string;
  fullName: string;
  currentClassId: string;
  currentRollNumber: string | null;
  proposedClassId: string | null;
  proposedRollNumber: string | null;
  action: PromotionAction;
  eligible: boolean;
  blockedReason?: string;
}

export interface PromotionPreview {
  students: PromotionStudent[];
  summary: {
    total: number;
    promote: number;
    retain: number;
    skip: number;
    blocked: number;
  };
}

export interface PromotionDecision {
  studentId: string;
  action: PromotionAction;
  toClassId?: string;
  rollNumber?: string;
}

/* ------------------------------------------------------------------ */
/* Teachers and assignments                                            */
/* ------------------------------------------------------------------ */

export type TeacherStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED';

export interface Teacher {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  teacherCode: string | null;
  address: string | null;
  qualification: string | null;
  status: TeacherStatus;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherAssignmentSummary {
  id: string;
  academicYearId: string;
  classId: string;
  subjectId: string;
  isActive: boolean;
}

export interface TeacherDetail extends Teacher {
  activeSessions: number;
  assignments: TeacherAssignmentSummary[];
}

export interface CreatedTeacher {
  id: string;
  status: TeacherStatus;
  createdAt: string;
}

export interface TeacherAssignments {
  subjectAssignments: TeacherAssignmentSummary[];
}

export interface SubjectAssignment {
  id: string;
  academicYearId: string;
  teacherId: string;
  teacherName: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  isActive: boolean;
  assignedAt: string;
  revokedAt: string | null;
  revokedReason: string | null;
}

/* ------------------------------------------------------------------ */
/* Grading, policies and calendar                                      */
/* ------------------------------------------------------------------ */

export interface GradingBand {
  id?: string;
  grade: string;
  minPercentage: string;
  maxPercentage: string;
  gradePoint: string | null;
  isPass: boolean;
  sortOrder: number;
}

export interface GradingBandInput {
  grade: string;
  minPercentage: number;
  maxPercentage: number;
  gradePoint: number | null;
  isPass: boolean;
  sortOrder: number;
}

export interface GradingScheme {
  id: string;
  name: string;
  version: number;
  supersedesId: string | null;
  isDefault: boolean;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
  bands?: GradingBand[];
}

/* ------------------------------------------------------------------ */
/* Examinations, marks and result previews                             */
/* ------------------------------------------------------------------ */

export type ExaminationStatus = 'UNLOCKED' | 'LOCKED';
export type ExamConfigStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
export type MarksheetStatus = 'DRAFT' | 'SUBMITTED' | 'VERIFIED' | 'REJECTED' | 'PUBLISHED' | 'APPROVED' | 'COMPLETED';
export type MarkStatus = 'NOT_ENTERED' | 'PRESENT' | 'ABSENT' | 'EXEMPTED';
export type MarksEntrySource = 'RAPID' | 'EXCEL' | 'GRID';

/** v1 exposes WRITTEN and ORAL only; PRACTICAL/PROJECT are planned for later. */
export type ExamEvaluationType = 'WRITTEN' | 'ORAL';

/** An exam only enables evaluation types; marks and schedules belong to subjects. */
export interface ExamEvaluation {
  type: ExamEvaluationType;
}

export interface SubjectEvaluation {
  type: ExamEvaluationType;
  fullMarks: number;
  examDate: string;
  startTime: string;
  endTime: string;
  marksEntryDeadline?: string | null;
}

export interface MarksheetEvaluation {
  type: ExamEvaluationType;
  fullMarks: number;
  examDate: string | null;
  startTime: string | null;
  endTime: string | null;
}

export type EvaluationLifecycleStatus = Extract<
  MarksheetStatus,
  'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'COMPLETED' | 'REJECTED'
>;

export interface MarksheetEvaluationLifecycle {
  componentId: string;
  name: string;
  type: AssessmentComponent['type'];
  status: EvaluationLifecycleStatus;
  version: number;
  ownerUserId: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  approvedBy: string | null;
  completedAt: string | null;
  completedBy: string | null;
  verifiedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  reopenedAt: string | null;
  completion: number;
  resolved: number;
  total: number;
}

export interface ExamSummaryClass {
  id: string;
  classId: string;
  className: string;
  classLevel: number;
  subjects: Array<{
    id: string;
    subjectId: string;
    subjectName: string;
    subjectCode: string | null;
    assignedTeacherId: string | null;
    assignedTeacherName: string | null;
    evaluations: SubjectEvaluation[];
  }>;
}

export interface ExamSummary {
  id: string;
  name: string;
  academicYearId: string;
  academicYearName: string;
  sequenceNumber: number;
  startDate: string;
  endDate: string;
  description: string | null;
  evaluations: ExamEvaluation[];
  status: ExaminationStatus;
  classCount: number;
  subjectCount: number;
  marksheetCount: number;
  verifiedCount: number;
  classes: ExamSummaryClass[];
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentComponent {
  id: string;
  name: string;
  type: 'THEORY' | 'PRACTICAL' | 'INTERNAL' | 'TOTAL' | 'OTHER' | 'WRITTEN' | 'ORAL';
  maxMarks: number;
  displayOrder: number;
}

export interface AssessmentComponentInput {
  name: string;
  type: AssessmentComponent['type'];
  maxMarks: number;
  displayOrder?: number;
}

export interface ExamTeacherAssignment {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  createdAt: string;
}

export interface ExamMarksheetSummary {
  id: string;
  status: MarksheetStatus;
  version: number;
  totalStudents: number;
  enteredCount: number;
  absentCount: number;
  exemptedCount: number;
  notEnteredCount: number;
  lastModifiedAt: string | null;
  updatedAt: string;
}

export interface ExamSubjectConfig {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  classId: string;
  className: string;
  fullMarks: number;
  gradingSchemeId: string;
  gradingSchemeName: string;
  isOptional: boolean;
  countInAggregate: boolean;
  assignedTeacherId: string | null;
  assignedTeacherName: string | null;
  displayOrder: number;
  createdAt: string;
  status: ExamConfigStatus;
  evaluations: SubjectEvaluation[];
  schedule: { examDate: string; startTime: string; endTime: string } | null;
  hasMarks: boolean;
  components: AssessmentComponent[];
  additionalTeachers: ExamTeacherAssignment[];
  marksheet: ExamMarksheetSummary | null;
}

export interface ExamClassConfig {
  id: string;
  classId: string;
  className: string;
  classLevel: number;
  createdAt: string;
  subjects: ExamSubjectConfig[];
  publication: {
    publicationId: string | null;
    status: 'UNPUBLISHED' | 'PUBLISHED' | 'STALE_SOURCE';
    currentVersion: number;
    publishedAt: string | null;
    staleSource: boolean;
  };
}

export interface ExamProgress {
  marksheets: number;
  notStarted: number;
  draft: number;
  submitted: number;
  verified: number;
  published: number;
  publishedClasses: number;
  totalClasses: number;
}

export interface ExaminationDetail {
  id: string;
  name: string;
  academicYear: { id: string; name: string; status: AcademicYearStatus };
  sequenceNumber: number;
  startDate: string;
  endDate: string;
  description: string | null;
  evaluations: ExamEvaluation[];
  status: ExaminationStatus;
  classes: ExamClassConfig[];
  progress: ExamProgress;
  createdAt: string;
  updatedAt: string;
}

/* ------------------------------------------------------------------ */
/* Admit cards                                                         */
/* ------------------------------------------------------------------ */

export interface AdmitCardClassOption {
  classId: string;
  className: string;
  classLevel: number;
  subjectCount: number;
}

export interface AdmitCardScheduleItem {
  id: string;
  subjectId: string;
  isOptional: boolean;
  countInAggregate?: boolean;
  subjectName: string;
  subjectCode: string | null;
  evaluationType: ExamEvaluationType | null;
  fullMarks: number;
  status: ExamConfigStatus;
  schedule: { examDate: string | null; startTime: string | null; endTime: string | null } | null;
}

export interface AdmitCardStudent {
  id: string;
  fullName: string;
  gender: Gender | null;
  rollNumber: string | null;
  dateOfBirth: string;
  guardianName: string;
  address: string | null;
  photoDataUrl: string | null;
  signatureDataUrl: null;
  /** Elective subjects this student is registered for; opted-out ones are hidden. */
  optedInSubjectIds: string[];
}

export interface AdmitCardBundle {
  examination: {
    id: string;
    name: string;
    status: ExaminationStatus;
    startDate: string;
    endDate: string;
  };
  academicYear: { id: string; name: string };
  school: {
    id: string;
    name: string;
    motto: string | null;
    branchName: string | null;
    logoKey: string | null;
    address: string;
    trustName: string | null;
    registrationNumber: string | null;
    udiseCode: string | null;
  };
  class: { classId: string; className: string; classLevel: number };
  schedule: AdmitCardScheduleItem[];
  students: AdmitCardStudent[];
  issuedBy: {
    fullName: string;
    designation: string | null;
    photoDataUrl: string | null;
    signatureDataUrl: string | null;
  };
  generatedAt: string;
}

/* ------------------------------------------------------------------ */
/* Hall plan                                                           */
/* ------------------------------------------------------------------ */

export type HallGenderPolicy = 'BOYS' | 'GIRLS' | 'BOTH';

export interface ExamHallRoom {
  id: string;
  examinationId: string;
  name: string;
  columnBenches: number[];
  allowedClassIds: string[];
  genderPolicy: HallGenderPolicy;
  seatsPerBench: number;
  avoidSameClassAdjacent: boolean;
  createdAt: string;
}

export interface ExamHallRoomInput {
  name: string;
  columnBenches: number[];
  allowedClassIds: string[];
  genderPolicy: HallGenderPolicy;
  seatsPerBench: number;
  avoidSameClassAdjacent: boolean;
}

export interface ResultPreviewRow {
  studentId: string;
  studentName: string;
  rollNumber: string | null;
  status: 'COMPLETE' | 'INCOMPLETE';
  missingSubjectIds: string[];
  /** Rank stored on the immutable snapshot; never recalculated by the client. */
  rank?: number | null;
  rankTied?: boolean;
  result: {
    subjects: Array<{
      subjectId: string;
      name: string;
      fullMarks: number;
      obtained: number | null;
      percentage: number | null;
      grade: string | null;
      gradePoint: number | null;
      outcome: 'PASS' | 'FAIL' | 'ABSENT' | 'EXEMPT';
      includedInAggregate: boolean;
      isOptional?: boolean;
      evaluations: Array<{
        type: AssessmentComponent['type'];
        fullMarks: number;
        obtained: number | null;
      }>;
      components: Array<{
        id: string;
        name: string;
        type: AssessmentComponent['type'];
        maxMarks: number;
        obtained: number | null;
      }>;
    }>;
    totalFull: number;
    totalObtained: number;
    percentage: number;
    percentageRaw: number;
    grade: string | null;
    gradePoint: number | null;
    resultStatus: 'PASS' | 'FAIL';
    includedSubjects: number;
    absentSubjects: number;
    exemptedSubjects: number;
    policyVersion: number;
  } | null;
}

export interface ExamResultPreview {
  examId: string;
  /** Frozen examination name from the snapshot reference (overall payload only). */
  examName?: string;
  classId: string;
  className: string;
  policyVersion: number;
  /** School identity sent by the printable endpoint so documents use the DB value. */
  udiseCode?: string | null;
  rows: ResultPreviewRow[];
  summary: { students: number; complete: number; incomplete: number };
}

export interface MarksheetListItem {
  id: string;
  version: number;
  status: MarksheetStatus;
  examId: string;
  examName: string;
  examStatus: ExaminationStatus;
  academicYearId: string;
  academicYearName: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  teacherName: string | null;
  fullMarks: number;
  evaluation: {
    id: string;
    name: string;
    type: AssessmentComponent['type'];
    maxMarks: number;
    marksEntryDeadline: string | null;
    status: EvaluationLifecycleStatus;
  } | null;
  evaluationCompletion: number;
  evaluationCounts: { present: number; absent: number; exempted: number; missing: number; total: number };
  evaluations: Array<{
    componentId: string;
    name: string;
    type: AssessmentComponent['type'];
    maxMarks: number;
    marksEntryDeadline: string | null;
    status: EvaluationLifecycleStatus;
    completion: number;
    counts: { present: number; absent: number; exempted: number; missing: number; total: number };
  }>;
  schedule: { examDate: string; startTime: string | null; endTime: string | null } | null;
  marksEntryWindow: { opensAt: string | null; closesAt: string | null };
  totalStudents: number;
  enteredCount: number;
  absentCount: number;
  exemptedCount: number;
  notEnteredCount: number;
  hasMarks: boolean;
  marksEntryEndAt: string | null;
  lastModifiedAt: string | null;
  updatedAt: string;
}

export interface MarksheetRow {
  studentMarkId: string;
  studentId: string;
  rollNumber: string | null;
  studentName: string;
  status: MarkStatus;
  note: string | null;
  lastUpdatedSource: 'RAPID' | 'EXCEL' | 'GRID' | null;
  totalObtained: number | null;
  components: Array<{
    componentId: string;
    obtainedMarks: number | null;
    status?: MarkStatus;
    lastUpdatedSource?: MarksEntrySource | null;
  }>;
  updatedAt: string;
}

/** Display-only: opted-out students never get a marks row or enter counts. */
export interface MarksheetOptedOutRow {
  studentId: string;
  rollNumber: string | null;
  studentName: string;
}

export interface MarksheetDetail {
  id: string;
  version: number;
  status: MarksheetStatus;
  isOptional: boolean;
  exam: { id: string; name: string; status: ExaminationStatus };
  academicYear: { id: string; name: string };
  class: { id: string; name: string };
  subject: { id: string; name: string; code: string };
  evaluations: MarksheetEvaluation[];
  schedule: { examDate: string; startTime: string; endTime: string } | null;
  marksEntryWindow: { opensAt: string | null; closesAt: string | null };
  fullMarks: number;
  gradingScheme: {
    id: string;
    name: string;
    bands: GradingBandInput[];
  } | null;
  teacher: { id: string; name: string | null } | null;
  components: AssessmentComponent[];
  /** Authoritative lifecycle state for each evaluation of this marksheet. */
  evaluationStatuses: MarksheetEvaluationLifecycle[];
  /** Caller's private draft rows. */
  rows: MarksheetRow[];
  /** Proposed values for evaluations awaiting approval, kept stable for review. */
  submittedRows: MarksheetRow[] | null;
  submittedEvaluationIds: string[];
  editableEvaluationIds: string[];
  /** Accepted record values only; draft values live in rows while editable. */
  acceptedRows: MarksheetRow[];
  optedOutRows: MarksheetOptedOutRow[];
  counts: {
    present: number;
    absent: number;
    exempted: number;
    notEntered: number;
    totalStudents: number;
    totalRows: number;
  };
  editable: boolean;
  editableReason: string | null;
  correctionAllowed: boolean;
  submittedAt: string | null;
  submittedBy: string | null;
  /** Owner of the private draft exposed in `rows` (always the caller). */
  draftOwner: { id: string; name: string; isOwn: boolean } | null;
  /** Present while evaluations await School Admin acceptance. */
  pendingSubmission: {
    submittedBy: string;
    submittedByName: string;
    isOwn: boolean;
    submittedAt: string | null;
    evaluations: Array<{
      componentId: string;
      ownerUserId: string;
      ownerName: string | null;
      submittedAt: string;
    }>;
  } | null;
  rejection: { reason: string; at: string | null; componentId: string | null } | null;
}

export interface MarksheetEntryInput {
  studentMarkId: string;
  status?: Exclude<MarkStatus, 'NOT_ENTERED'>;
  components: Array<{ componentId: string; obtainedMarks: number | null; status?: MarkStatus }>;
  note?: string | null;
}

/** Marks as they were before a proposed correction was submitted. */
export interface ProposedMarksBefore {
  status: MarkStatus;
  totalObtained: number | null;
  note: string | null;
  components: Array<{ componentId: string; obtainedMarks: number | null; status?: MarkStatus }>;
}

export interface ProposedMarksEntry extends MarksheetEntryInput {
  before?: ProposedMarksBefore | null;
}

/** Lightweight proposed-change request for a locked marksheet. */
export interface MarksUpdateRequest {
  id: string;
  status: 'SUBMITTED' | 'ACCEPTED' | 'REJECTED';
  version: number;
  reason: string;
  proposedEntryCount: number;
  proposedEntries: ProposedMarksEntry[];
  submittedBy: string;
  submittedByName: string | null;
  submittedAt: string;
  processedBy: string | null;
  processedByName: string | null;
  processedAt: string | null;
  processingNote: string | null;
}


/* ------------------------------------------------------------------ */
/* Excel imports                                                       */
/* ------------------------------------------------------------------ */

export type ImportType = 'STUDENTS' | 'MARKS';

export interface ImportRowError {
  row: number;
  column: string | null;
  code: string;
  message: string;
}

/** Result of one direct JSON import: all rows are written or none are. */
export interface ImportResult {
  type: ImportType;
  totalRows: number;
  importedRows: number;
  /** Rows that matched an existing student and were updated instead of inserted. */
  updatedRows?: number;
  marksheetId: string | null;
  errors: ImportRowError[];
}

export interface SchoolSettings {
  publicDisclosure: Record<string, unknown>;
  allowTeacherMarksImport: boolean;
  publicResultsEnabled: boolean;
  marksAutosaveEnabled: boolean;
}

