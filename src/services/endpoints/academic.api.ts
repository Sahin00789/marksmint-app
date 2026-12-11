import { apiClient } from '../api-client.js';
import type {
  AcademicYear,
  ClassSubject,
  PromotionDecision,
  PromotionPreview,
  SchoolClass,
  Subject,
} from '../../types/domain.js';
import { unwrap, unwrapPage } from './envelope.js';

export interface AcademicYearInput {
  name?: string;
  startDate?: string;
  endDate?: string;
  status?: 'PLANNED' | 'ACTIVE';
}

export interface PromotionCommitInput {
  toAcademicYearId: string;
  reason: string;
  decisions: PromotionDecision[];
}

export const academicYearApi = {
  list: () => unwrap<AcademicYear[]>(apiClient.get('/academic-years')),
  get: (id: string) => unwrap<AcademicYear>(apiClient.get(`/academic-years/${id}`)),
  create: (body: Required<Pick<AcademicYearInput, 'name' | 'startDate' | 'endDate'>> & AcademicYearInput) =>
    unwrap<AcademicYear>(apiClient.post('/academic-years', body)),
  update: (id: string, body: AcademicYearInput) =>
    unwrap<AcademicYear>(apiClient.patch(`/academic-years/${id}`, body)),
  activate: (id: string, body: { closeCurrent?: boolean; reason?: string }) =>
    unwrap<AcademicYear>(apiClient.post(`/academic-years/${id}/activate`, body)),
  close: (id: string, reason: string) =>
    unwrap<AcademicYear>(apiClient.post(`/academic-years/${id}/close`, { reason })),
  delete: (id: string, name: string) =>
    unwrap<{ id: string }>(apiClient.delete(`/academic-years/${id}`, { data: { name } })),
  previewPromotion: (fromId: string, toAcademicYearId: string) =>
    unwrap<PromotionPreview>(
      apiClient.post(`/academic-years/${fromId}/promotion/preview`, { toAcademicYearId }),
    ),
  commitPromotion: (fromId: string, body: PromotionCommitInput) =>
    unwrap<{ placedStudents: number; skipped: number }>(
      apiClient.post(`/academic-years/${fromId}/promotion/commit`, body),
    ),
};

export interface ClassInput {
  name?: string;
  level?: number;
  status?: 'ACTIVE' | 'ARCHIVED';
}

export const classApi = {
  list: (status?: 'ACTIVE' | 'ARCHIVED') =>
    unwrap<SchoolClass[]>(
      apiClient.get('/classes', { params: status ? { status } : undefined }),
    ),
  get: (id: string) => unwrap<SchoolClass>(apiClient.get(`/classes/${id}`)),
  create: (body: Required<Pick<ClassInput, 'name' | 'level'>> & ClassInput) =>
    unwrap<SchoolClass>(apiClient.post('/classes', body)),
  update: (id: string, body: ClassInput) =>
    unwrap<SchoolClass>(apiClient.patch(`/classes/${id}`, body)),
  listSubjects: (classId: string, academicYearId: string) =>
    unwrap<ClassSubject[]>(
      apiClient.get(`/classes/${classId}/subjects`, { params: { academicYearId } }),
    ),
  addSubject: (
    classId: string,
    body: {
      academicYearId: string;
      subjectId: string;
      isOptional?: boolean;
      countInAggregate?: boolean;
      displayOrder?: number;
    },
  ) => unwrap<ClassSubject>(apiClient.post(`/classes/${classId}/subjects`, body)),
  updateSubject: (
    id: string,
    body: { isOptional?: boolean; countInAggregate?: boolean; displayOrder?: number },
  ) => unwrap<ClassSubject>(apiClient.patch(`/class-subjects/${id}`, body)),
  removeSubject: (id: string) => apiClient.delete(`/class-subjects/${id}`),
  /** Reconciles the whole class curriculum in one request. */
  saveSubjects: (
    classId: string,
    body: {
      academicYearId: string;
      subjects: Array<{
        subjectId: string;
        isOptional?: boolean;
        countInAggregate?: boolean;
        displayOrder?: number;
      }>;
    },
  ) => unwrap<ClassSubject[]>(apiClient.put(`/classes/${classId}/subjects`, body)),
};

export interface SubjectInput {
  name?: string;
  code?: string;
  status?: 'ACTIVE' | 'ARCHIVED';
}

export const subjectApi = {
  list: (
    params: {
      q?: string;
      status?: 'ACTIVE' | 'ARCHIVED';
      page?: number;
      pageSize?: number;
    } = {},
  ) =>
    unwrapPage<Subject>(apiClient.get('/subjects', { params })),
  get: (id: string) => unwrap<Subject>(apiClient.get(`/subjects/${id}`)),
  create: (body: Required<Pick<SubjectInput, 'name' | 'code'>> & SubjectInput) =>
    unwrap<Subject>(apiClient.post('/subjects', body)),
  update: (id: string, body: SubjectInput) =>
    unwrap<Subject>(apiClient.patch(`/subjects/${id}`, body)),
};
