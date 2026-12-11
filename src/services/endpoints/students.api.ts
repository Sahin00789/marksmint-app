import { apiClient } from '../api-client.js';
import type {
  Gender,
  ImportResult,
  StudentDetail,
  StudentListItem,
  StudentStatus,
  StudentSubjects,
  ClassOptionalSubjects,
} from '../../types/domain.js';
import { unwrap, unwrapPage } from './envelope.js';

export interface StudentQuery {
  q?: string;
  academicYearId?: string;
  classId?: string;
  status?: StudentStatus;
  sort?: 'name' | 'rollNumber' | 'createdAt';
  page?: number;
  pageSize?: number;
}

/** The students route allows larger pages than the global list cap. */
export const MAX_STUDENT_PAGE_SIZE = 500;

/** 50 photos are uploaded to Cloudinary one by one, so allow this request extra time. */
export const BULK_PHOTO_UPLOAD_TIMEOUT_MS = 10 * 60 * 1000;

export interface StudentPlacementInput {
  academicYearId: string;
  classId: string;
  rollNumber?: string;
}

export interface CreateStudentInput {
  fullName: string;
  dateOfBirth: string;
  gender: Gender;
  guardianName: string;
  guardianMobile?: string | null;
  email?: string | null;
  address?: string | null;
  placement?: StudentPlacementInput;
}

export interface UpdateStudentInput {
  fullName?: string;
  dateOfBirth?: string;
  gender?: Gender;
  guardianName?: string;
  guardianMobile?: string | null;
  email?: string | null;
  address?: string | null;
  placement?: StudentPlacementInput | null;
  reason?: string;
}

export interface BulkPhotoUploadItem {
  studentId: string;
  imageDataUrl: string;
}

export interface BulkPhotoUploadResult {
  updated: number;
  failed: Array<{ studentId: string; message: string }>;
}

export interface StudentImportInput {
  academicYearId: string;
  classId: string;
  originalFilename?: string;
  rows: Array<Record<string, unknown>>;
}

async function listAllStudents(
  query: Omit<StudentQuery, 'page' | 'pageSize'>,
  maxPages = 20,
): Promise<StudentListItem[]> {
  const fetchPage = (page: number) =>
    unwrapPage<StudentListItem>(
      apiClient.get('/students', {
        params: { ...query, page, pageSize: MAX_STUDENT_PAGE_SIZE },
      }),
    );

  const first = await fetchPage(1);
  const rows = [...first.data];
  const pageCount = Math.min(first.meta.totalPages, maxPages);
  if (first.data.length === MAX_STUDENT_PAGE_SIZE && pageCount > 1) {
    // Remaining pages are independent, so fetch them together instead of
    // walking the roster one round-trip at a time.
    const rest = await Promise.all(
      Array.from({ length: pageCount - 1 }, (_, index) => fetchPage(index + 2)),
    );
    for (const result of rest) rows.push(...result.data);
  }
  return rows;
}

export const studentApi = {
  list: (query: StudentQuery = {}) =>
    unwrapPage<StudentListItem>(apiClient.get('/students', { params: query })),
  listAll: listAllStudents,
  get: (id: string) => unwrap<StudentDetail>(apiClient.get(`/students/${id}`)),
  create: (body: CreateStudentInput) =>
    unwrap<StudentDetail>(apiClient.post('/students', body)),
  update: (id: string, body: UpdateStudentInput) =>
    unwrap<StudentDetail>(apiClient.patch(`/students/${id}`, body)),
  getStudentSubjects: (studentId: string) =>
    unwrap<StudentSubjects>(apiClient.get(`/students/${studentId}/subjects`)),
  listClassOptionalSubjects: (academicYearId: string, classId: string) =>
    unwrap<ClassOptionalSubjects>(
      apiClient.get('/students/optional-subjects', { params: { academicYearId, classId } }),
    ),
  updateStudentSubjects: (studentId: string, body: { subjectIds: string[]; reason?: string }) =>
    unwrap<StudentSubjects>(apiClient.put(`/students/${studentId}/subjects`, body)),
  updateStudentSubjectsBatch: (updates: Array<{ studentId: string; subjectIds: string[] }>) =>
    unwrap<{ updated: number }>(apiClient.put('/students/subjects/batch', { updates })),
  delete: (studentId: string, body: { name: string; reason?: string }) =>
    unwrap<{ id: string }>(apiClient.delete(`/students/${studentId}`, { data: body })),
  uploadPhoto: (studentId: string, imageDataUrl: string) =>
    unwrap<StudentDetail>(apiClient.post(`/students/${studentId}/photo`, { imageDataUrl })),
  removePhoto: (studentId: string) =>
    unwrap<StudentDetail>(apiClient.delete(`/students/${studentId}/photo`)),
  uploadPhotosBulk: (photos: BulkPhotoUploadItem[]) =>
    unwrap<BulkPhotoUploadResult>(
      apiClient.post('/students/photos/bulk', { photos }, { timeout: BULK_PHOTO_UPLOAD_TIMEOUT_MS }),
    ),
  importRows: (body: StudentImportInput) =>
    unwrap<ImportResult>(apiClient.post('/students/import', body)),
};
