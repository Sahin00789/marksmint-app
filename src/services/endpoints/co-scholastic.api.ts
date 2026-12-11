import { apiClient } from '../api-client.js';
import type {
  ClassCoScholasticActivity,
  CoScholasticActivity,
  CoScholasticImportResult,
  CoScholasticImportRow,
  CoScholasticRecord,
} from '../../types/domain.js';
import { unwrap, unwrapPage } from './envelope.js';

export interface CoScholasticActivityInput {
  name?: string;
  code?: string;
  status?: 'ACTIVE' | 'ARCHIVED';
}

/** Co-curricular activities are a separate catalogue, never academic subjects. */
export const coScholasticApi = {
  list: (
    params: { q?: string; status?: 'ACTIVE' | 'ARCHIVED'; page?: number; pageSize?: number } = {},
  ) => unwrapPage<CoScholasticActivity>(apiClient.get('/co-scholastic-activities', { params })),
  get: (id: string) =>
    unwrap<CoScholasticActivity>(apiClient.get(`/co-scholastic-activities/${id}`)),
  create: (
    body: Required<Pick<CoScholasticActivityInput, 'name' | 'code'>> & CoScholasticActivityInput,
  ) => unwrap<CoScholasticActivity>(apiClient.post('/co-scholastic-activities', body)),
  update: (id: string, body: CoScholasticActivityInput) =>
    unwrap<CoScholasticActivity>(apiClient.patch(`/co-scholastic-activities/${id}`, body)),

  listForClass: (classId: string, academicYearId: string) =>
    unwrap<ClassCoScholasticActivity[]>(
      apiClient.get(`/classes/${classId}/co-scholastic-activities`, {
        params: { academicYearId },
      }),
    ),
  addToClass: (
    classId: string,
    body: { academicYearId: string; activityId: string; displayOrder?: number },
  ) =>
    unwrap<ClassCoScholasticActivity>(
      apiClient.post(`/classes/${classId}/co-scholastic-activities`, body),
    ),
  updateClassActivity: (id: string, body: { displayOrder?: number }) =>
    unwrap<ClassCoScholasticActivity>(
      apiClient.patch(`/class-co-scholastic-activities/${id}`, body),
    ),
  removeFromClass: (id: string) => apiClient.delete(`/class-co-scholastic-activities/${id}`),
  /** Reconciles all activities assigned to a class in one request. */
  saveForClass: (
    classId: string,
    body: {
      academicYearId: string;
      activities: Array<{ activityId: string; displayOrder?: number }>;
    },
  ) =>
    unwrap<ClassCoScholasticActivity[]>(
      apiClient.put(`/classes/${classId}/co-scholastic-activities`, body),
    ),

  listRecords: (classId: string, academicYearId: string) =>
    unwrap<CoScholasticRecord[]>(
      apiClient.get(`/classes/${classId}/co-scholastic-records`, {
        params: { academicYearId },
      }),
    ),
  saveRecords: (
    classId: string,
    body: { academicYearId: string; rows: CoScholasticImportRow[] },
  ) =>
    unwrap<CoScholasticImportResult>(
      apiClient.post(`/classes/${classId}/co-scholastic-records`, body),
    ),
};
