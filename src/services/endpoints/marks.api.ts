import { apiClient } from '../api-client.js';
import type {
  ImportResult,
  MarksheetDetail,
  MarksheetEntryInput,
  MarksheetListItem,
  MarksheetStatus,
  MarksUpdateRequest,
  PageEnvelope,
} from '../../types/domain.js';
import { unwrap, unwrapPage } from './envelope.js';
import { orderMarksheetItems } from '../cache/subject-sequence-cache.js';

export interface MarksheetListQuery {
  examinationId?: string;
  academicYearId?: string;
  classId?: string;
  subjectId?: string;
  status?: MarksheetStatus;
  mine?: 'true' | 'false';
  page?: number;
  pageSize?: number;
}

export interface UpdateEntriesInput {
  expectedVersion: number;
  entries: MarksheetEntryInput[];
  /** Tags the row with the editor it came from. */
  source?: 'GRID' | 'RAPID' | 'EXCEL';
  /** When true, only the provided evaluation components are validated/merged. */
  partial?: boolean;
}

export interface MarksImportInput {
  originalFilename?: string;
  /** Set for single subject/single evaluation sheets so the server only applies the provided column. */
  partial?: boolean;
  rows: Array<Record<string, unknown>>;
}

export const marksApi = {
  list: (params: MarksheetListQuery = {}) =>
    unwrapPage<MarksheetListItem>(apiClient.get('/marks', { params })).then((page) => ({
      ...page,
      data: orderMarksheetItems(page.data),
    })),
  get: (id: string) => unwrap<MarksheetDetail>(apiClient.get(`/marks/${id}`)),
  setEntryWindow: (id: string, marksEntryEndAt: string | null) =>
    unwrap<MarksheetDetail>(apiClient.patch(`/marks/${id}/entry-window`, { marksEntryEndAt })),
  updateEntries: (id: string, body: UpdateEntriesInput) =>
    unwrap<MarksheetDetail>(apiClient.patch(`/marks/${id}/entries`, body)),
  submit: (id: string, expectedVersion: number, componentId?: string) =>
    unwrap<MarksheetDetail>(
      apiClient.post(`/marks/${id}/submit`, {
        expectedVersion,
        ...(componentId ? { componentId } : {}),
      }),
    ),
  verify: (id: string, expectedVersion: number, componentId?: string, complete?: boolean) =>
    unwrap<MarksheetDetail>(
      apiClient.post(`/marks/${id}/verify`, {
        expectedVersion,
        ...(componentId ? { componentId } : {}),
        ...(complete === undefined ? {} : { complete }),
      }),
    ),
  complete: (id: string, expectedVersion: number, componentId?: string) =>
    unwrap<MarksheetDetail>(
      apiClient.post(`/marks/${id}/complete`, {
        expectedVersion,
        ...(componentId ? { componentId } : {}),
      }),
    ),
  reject: (id: string, expectedVersion: number, reason: string, componentId?: string) =>
    unwrap<MarksheetDetail>(
      apiClient.post(`/marks/${id}/reject`, {
        expectedVersion,
        reason,
        ...(componentId ? { componentId } : {}),
      }),
    ),
  reopen: (id: string, expectedVersion: number, reason: string, componentId?: string) =>
    unwrap<MarksheetDetail>(
      apiClient.post(`/marks/${id}/reopen`, {
        expectedVersion,
        reason,
        ...(componentId ? { componentId } : {}),
      }),
    ),
  correct: (id: string, expectedVersion: number, reason: string, entries: MarksheetEntryInput[]) =>
    unwrap<{ version: number; requiresRepublish: boolean; changes: number }>(
      apiClient.post(`/marks/${id}/correct`, { expectedVersion, reason, entries }),
    ),
  createUpdateRequest: (
    id: string,
    body: { expectedVersion: number; reason: string; entries: MarksheetEntryInput[] },
  ) =>
    unwrap<{
      id: string;
      status: 'SUBMITTED';
      submittedBy: string;
      submittedAt: string;
      marksheetVersion: number;
    }>(apiClient.post(`/marks/${id}/update-requests`, body)),
  listUpdateRequests: (id: string) =>
    unwrap<MarksUpdateRequest[]>(apiClient.get(`/marks/${id}/update-requests`)),
  acceptUpdateRequest: (
    id: string,
    requestId: string,
    body: { expectedVersion: number; note?: string | null },
  ) =>
    unwrap<{
      requestId: string;
      status: 'ACCEPTED';
      submittedBy: string;
      processedBy: string;
      version: number;
      requiresRepublish: boolean;
      changes: number;
    }>(apiClient.post(`/marks/${id}/update-requests/${requestId}/accept`, body)),
  rejectUpdateRequest: (
    id: string,
    requestId: string,
    body: { expectedVersion: number; reason: string },
  ) =>
    unwrap<{
      requestId: string;
      status: 'REJECTED';
      submittedBy: string;
      processedBy: string;
      marksheetVersion: number;
    }>(apiClient.post(`/marks/${id}/update-requests/${requestId}/reject`, body)),
  importRows: (marksheetId: string, body: MarksImportInput) =>
    unwrap<ImportResult>(apiClient.post(`/marksheets/${marksheetId}/import`, body)),
};

export type MarksheetListPage = PageEnvelope<MarksheetListItem>;
