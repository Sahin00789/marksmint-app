import type { PublicationType } from '../../types/results.js';

export const resultsKeys = {
  all: ['results'] as const,
  readiness: (params: {
    publicationType: PublicationType;
    academicYearId: string;
    classId?: string;
    incompleteClassId?: string;
    examinationId?: string;
    page?: number;
  }) => ['results', 'readiness', params] as const,
  publications: (filters: Record<string, string | undefined> = {}) =>
    ['results', 'publications', filters] as const,
  publication: (id: string) => ['results', 'publications', id] as const,
  versions: (id: string) => ['results', 'publications', id, 'versions'] as const,
  publicDirectory: (q?: string) => ['results', 'public', 'schools', q ?? ''] as const,
};
