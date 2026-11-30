import { apiClient } from '../api-client.js';
import type {
  CreatedTeacher,
  SubjectAssignment,
  Teacher,
  TeacherAssignments,
  TeacherDetail,
  TeacherStatus,
} from '../../types/domain.js';
import { unwrap, unwrapPage } from './envelope.js';

export interface TeacherQuery {
  q?: string;
  status?: TeacherStatus;
  page?: number;
  pageSize?: number;
}

export interface CreateTeacherInput {
  fullName: string;
  email: string;
  phone?: string | null;
  teacherCode?: string | null;
  address?: string | null;
  qualification?: string | null;
}

export interface UpdateTeacherInput {
  fullName?: string;
  phone?: string | null;
  teacherCode?: string | null;
  address?: string | null;
  qualification?: string | null;
}

export interface SubjectAssignmentQuery {
  teacherId?: string;
  classId?: string;
  subjectId?: string;
  academicYearId?: string;
  isActive?: 'true' | 'false';
}

export const teacherApi = {
  list: (query: TeacherQuery = {}) =>
    unwrapPage<Teacher>(apiClient.get('/teachers', { params: query })),
  get: (id: string) => unwrap<TeacherDetail>(apiClient.get(`/teachers/${id}`)),
  create: (body: CreateTeacherInput) =>
    unwrap<CreatedTeacher>(apiClient.post('/teachers', body)),
  update: (id: string, body: UpdateTeacherInput) =>
    unwrap<Teacher>(apiClient.patch(`/teachers/${id}`, body)),
  deactivate: (id: string, reason: string) =>
    unwrap<Teacher>(apiClient.post(`/teachers/${id}/deactivate`, { reason })),
  reactivate: (id: string, reason: string) =>
    unwrap<Teacher>(apiClient.post(`/teachers/${id}/reactivate`, { reason })),
  revokeSessions: (id: string, reason: string) =>
    apiClient.post(`/teachers/${id}/revoke-sessions`, { reason }),
  assignments: (id: string, academicYearId?: string) =>
    unwrap<TeacherAssignments>(
      apiClient.get(`/teachers/${id}/assignments`, {
        params: academicYearId ? { academicYearId } : undefined,
      }),
    ),
};

export const assignmentApi = {
  listSubject: (query: SubjectAssignmentQuery = {}) =>
    unwrap<SubjectAssignment[]>(
      apiClient.get('/teacher-subject-assignments', { params: query }),
    ),
  createSubject: (body: {
    academicYearId: string;
    teacherId: string;
    classId: string;
    subjectId: string;
  }) => unwrap<SubjectAssignment>(apiClient.post('/teacher-subject-assignments', body)),
  revokeSubject: (id: string, reason?: string) =>
    unwrap<SubjectAssignment>(
      apiClient.delete(`/teacher-subject-assignments/${id}`, {
        data: reason ? { reason } : {},
      }),
    ),
};
