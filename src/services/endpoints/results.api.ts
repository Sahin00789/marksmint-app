import { apiClient } from '../api-client.js';
import { unwrap } from './envelope.js';
import type {
  ClassResultSheet,
  PublishInput,
  PublishResult,
  PublicationSummary,
  PublicDirectory,
  PublicLookupInput,
  PublicLookupResponse,
  ReadinessBlocked,
  ReadinessResponse,
  ReadinessSuccess,
  TabulationSheet,
} from '../../types/results.js';

/** 200 responses are wrapped in the standard envelope; 409 blockers are top-level. */
type ReadinessSuccessEnvelope = { success: true; data: Omit<ReadinessSuccess, 'success'> };
type ReadinessTransport = ReadinessSuccessEnvelope | ReadinessBlocked;

export const resultsApi = {
  /** Live class-wide sheet for the teacher dashboard (all class subjects). */
  classSheet: (params: {
    examinationId: string;
    academicYearId: string;
    classId: string;
  }) => unwrap<ClassResultSheet>(apiClient.get('/results/class-sheet', { params })),

  /* Admin publication endpoints */

  readiness: async (params: {
    publicationType: 'EXAM_CLASS' | 'OVERALL_CLASS';
    academicYearId: string;
    classId?: string;
    incompleteClassId?: string;
    examinationId?: string;
    page?: number;
    pageSize?: number;
  }): Promise<ReadinessResponse> => {
    const response = await apiClient.get<ReadinessTransport>('/results/publications/readiness', {
      params,
      // A blocked readiness report is a valid, actionable response (409 with a
      // top-level body), not an Axios failure to be retried.
      validateStatus: (status) => status === 200 || status === 409,
    });
    const body = response.data;
    // Ready reports arrive as { success: true, data: { ... , report } }, while
    // blocked reports keep their top-level shape. Flatten both into the single
    // ReadinessResponse shape the UI consumes.
    return body.success === true ? { success: true, ...body.data } : body;
  },

  publish: (body: PublishInput) =>
    unwrap<PublishResult>(apiClient.post('/results/publications/publish', body)),

  unpublish: (id: string, reason: string) =>
    unwrap<PublicationSummary>(apiClient.post(`/results/publications/${id}/unpublish`, { reason })),

  republish: (id: string, body: { reason: string; accessPin?: string | null }) =>
    unwrap<PublishResult>(apiClient.post(`/results/publications/${id}/republish`, body)),

  listPublications: (params: Record<string, string | undefined> = {}) =>
    unwrap<PublicationSummary[]>(apiClient.get('/results/publications', { params })),

  getPublication: (id: string) =>
    unwrap<PublicationSummary>(apiClient.get(`/results/publications/${id}`)),

  listVersions: (id: string) => unwrap<unknown[]>(apiClient.get(`/results/publications/${id}/versions`)),

  listSnapshots: (publicationId: string, versionId: string, page = 1, pageSize = 50) =>
    unwrap<{
      versionId: string;
      version: number;
      rows: unknown[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>(
      apiClient.get(`/results/publications/${publicationId}/versions/${versionId}/snapshots`, {
        params: { page, pageSize },
      }),
    ),

  /** Subject-wise rows from a published snapshot (current version unless specified). */
  tabulation: (publicationId: string, versionId?: string, classId?: string) =>
    unwrap<TabulationSheet>(
      apiClient.get(`/results/publications/${publicationId}/tabulation`, {
        params: {
          ...(versionId ? { versionId } : {}),
          ...(classId ? { classId } : {}),
        },
      }),
    ),

  /* Public portal endpoints */

  publicDirectory: (q?: string) =>
    unwrap<PublicDirectory>(apiClient.get('/results/public/schools', { params: q ? { q } : {} })),

  publicLookup: (body: PublicLookupInput) =>
    unwrap<PublicLookupResponse>(apiClient.post('/results/public/lookup', body)),

  downloadPdf: async (token: string): Promise<Blob> => {
    const response = await apiClient.get<Blob>(`/results/public/download/${token}`, {
      responseType: 'blob',
    });
    return response.data;
  },
};
