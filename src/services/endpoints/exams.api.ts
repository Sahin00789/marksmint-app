import { apiClient } from '../api-client.js';
import type {
  ExamProgress,
  ExamEvaluation,
  ExamResultPreview,
  ExamSummary,
  ExaminationDetail,
  ExaminationStatus,
  SubjectEvaluation,
} from '../../types/domain.js';
import { unwrap } from './envelope.js';

export type ExamEvaluationInput = ExamEvaluation;
export type SubjectEvaluationInput = SubjectEvaluation;

export interface CreateExamInput {
  name: string;
  academicYearId: string;
  sequenceNumber: number;
  description?: string | null;
  evaluations: ExamEvaluationInput[];
  classIds: string[];
}

export interface UpdateExamInput {
  name?: string;
  sequenceNumber?: number;
  description?: string | null;
  evaluations?: ExamEvaluationInput[];
}

export interface CreateSubjectConfigInput {
  subjectId: string;
  evaluations: SubjectEvaluationInput[];
  gradingSchemeId: string;
  isOptional?: boolean;
  displayOrder?: number;
  assignedTeacherId?: string | null;
  status?: 'DRAFT' | 'ACTIVE';
}

export interface UpdateSubjectConfigInput {
  evaluations?: SubjectEvaluationInput[];
  gradingSchemeId?: string;
  isOptional?: boolean;
  displayOrder?: number;
  assignedTeacherId?: string | null;
  status?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
}

export interface EvaluationDeadlineInput {
  type: SubjectEvaluation['type'];
  marksEntryDeadline: string | null;
}

export interface UpdateEvaluationDeadlinesInput {
  evaluations: EvaluationDeadlineInput[];
}

export const examApi = {
  list: (params: { academicYearId?: string; classId?: string; status?: ExaminationStatus; q?: string } = {}) =>
    unwrap<ExamSummary[]>(apiClient.get('/examinations', { params })),
  get: (id: string) => unwrap<ExaminationDetail>(apiClient.get(`/examinations/${id}`)),
  create: (body: CreateExamInput) =>
    unwrap<ExaminationDetail>(apiClient.post('/examinations', body)),
  update: (id: string, body: UpdateExamInput) =>
    unwrap<ExaminationDetail>(apiClient.patch(`/examinations/${id}`, body)),
  remove: (id: string, name: string, reason?: string) =>
    unwrap<{ id: string }>(
      apiClient.delete(`/examinations/${id}`, { data: { name, ...(reason ? { reason } : {}) } }),
    ),
  addClass: (id: string, classId: string) =>
    unwrap<ExaminationDetail>(apiClient.post(`/examinations/${id}/classes`, { classId })),
  /** Adds many classes in one request. */
  addClasses: (id: string, classIds: string[]) =>
    unwrap<ExaminationDetail>(apiClient.post(`/examinations/${id}/classes/batch`, { classIds })),
  removeClass: (id: string, classConfigId: string) =>
    unwrap<ExaminationDetail>(apiClient.delete(`/examinations/${id}/classes/${classConfigId}`)),
  createSubject: (examId: string, classConfigId: string, body: CreateSubjectConfigInput) =>
    unwrap<ExaminationDetail>(
      apiClient.post(`/examinations/${examId}/classes/${classConfigId}/subjects`, body),
    ),
  /** Creates subject configurations across classes in one request. */
  createSubjects: (
    examId: string,
    configs: Array<CreateSubjectConfigInput & { classConfigId: string }>,
  ) =>
    unwrap<ExaminationDetail>(
      apiClient.post(`/examinations/${examId}/subject-configurations/batch`, { configs }),
    ),
  updateSubject: (id: string, body: UpdateSubjectConfigInput) =>
    unwrap<ExaminationDetail>(apiClient.patch(`/exam-subject-configurations/${id}`, body)),
  setEvaluationDeadlines: (id: string, body: UpdateEvaluationDeadlinesInput) =>
    unwrap<ExaminationDetail>(
      apiClient.patch(`/exam-subject-configurations/${id}/deadlines`, body),
    ),
  deleteSubject: (id: string) =>
    unwrap<ExaminationDetail>(apiClient.delete(`/exam-subject-configurations/${id}`)),
  /** Removes many subject configurations in one request. */
  deleteSubjects: (examId: string, ids: string[]) =>
    unwrap<ExaminationDetail>(
      apiClient.delete(`/examinations/${examId}/subject-configurations/batch`, {
        data: { ids },
      }),
    ),
  addTeacher: (id: string, teacherId: string) =>
    unwrap<ExaminationDetail>(
      apiClient.post(`/exam-subject-configurations/${id}/teachers`, { teacherId }),
    ),
  removeTeacher: (id: string, teacherId: string) =>
    unwrap<ExaminationDetail>(
      apiClient.delete(`/exam-subject-configurations/${id}/teachers/${teacherId}`),
    ),
  progress: (id: string) => unwrap<ExamProgress>(apiClient.get(`/examinations/${id}/progress`)),
  preview: (id: string, classId: string) =>
    unwrap<ExamResultPreview>(
      apiClient.get(`/examinations/${id}/results/preview`, { params: { classId } }),
    ),
};
