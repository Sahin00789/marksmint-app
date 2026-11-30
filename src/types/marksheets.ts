import type { ResultPreviewRow } from './domain.js';

export type MarksheetScope = 'EXAM' | 'OVERALL';

export type StudentMarksheetStatus = 'COMPLETE' | 'INCOMPLETE';
export type StudentMarksheetOutcome = 'PASS' | 'FAIL' | 'INCOMPLETE';

export interface StudentMarksheetExam {
  examId: string;
  examName: string;
  status: StudentMarksheetStatus;
  row: ResultPreviewRow | null;
  missingSubjects: string[];
}

export interface StudentMarksheet {
  studentId: string;
  studentName: string;
  rollNumber: string;
  className: string;
  dateOfBirth: string | null;
  guardianName: string | null;
  address: string | null;
  photoUrl: string | null;
  status: StudentMarksheetStatus;
  outcome: StudentMarksheetOutcome;
  exams: StudentMarksheetExam[];
  totalFull: number;
  totalObtained: number;
  percentage: number;
  grade: string | null;
  rank: number | null;
  missingSubjects: string[];
}
