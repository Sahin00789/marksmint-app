import { apiClient } from '../api-client.js';
import type { GradingBandInput, GradingScheme } from '../../types/domain.js';
import { unwrap } from './envelope.js';

export interface GradingSchemeInput {
  name?: string;
  isDefault?: boolean;
  status?: 'ACTIVE' | 'ARCHIVED';
  bands?: GradingBandInput[];
}

export const gradingApi = {
  listSchemes: (status?: 'ACTIVE' | 'ARCHIVED') =>
    unwrap<GradingScheme[]>(
      apiClient.get('/grading-schemes', { params: status ? { status } : undefined }),
    ),
  getScheme: (id: string) => unwrap<GradingScheme>(apiClient.get(`/grading-schemes/${id}`)),
  createScheme: (body: GradingSchemeInput & { name: string; bands: GradingBandInput[] }) =>
    unwrap<GradingScheme>(apiClient.post('/grading-schemes', body)),
  updateScheme: (id: string, body: GradingSchemeInput) =>
    unwrap<GradingScheme>(apiClient.patch(`/grading-schemes/${id}`, body)),
  setDefaultScheme: (id: string) =>
    unwrap<GradingScheme>(apiClient.post(`/grading-schemes/${id}/set-default`)),
};

export const DEFAULT_GRADING_BAND_TEMPLATE: GradingBandInput[] = [
  { grade: 'A+', minPercentage: 90, maxPercentage: 100, gradePoint: 4, isPass: true, sortOrder: 1 },
  { grade: 'A', minPercentage: 80, maxPercentage: 90, gradePoint: 3.7, isPass: true, sortOrder: 2 },
  { grade: 'B', minPercentage: 70, maxPercentage: 80, gradePoint: 3.3, isPass: true, sortOrder: 3 },
  { grade: 'C', minPercentage: 60, maxPercentage: 70, gradePoint: 3, isPass: true, sortOrder: 4 },
  { grade: 'D', minPercentage: 50, maxPercentage: 60, gradePoint: 2.7, isPass: true, sortOrder: 5 },
  { grade: 'E', minPercentage: 40, maxPercentage: 50, gradePoint: 2, isPass: true, sortOrder: 6 },
  { grade: 'F', minPercentage: 0, maxPercentage: 40, gradePoint: 0, isPass: false, sortOrder: 7 },
];
