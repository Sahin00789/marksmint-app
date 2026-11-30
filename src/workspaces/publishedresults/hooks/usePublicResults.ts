import { useQuery } from '@tanstack/react-query';
import { resultsApi } from '../../../services/endpoints/results.api.js';
import { resultsKeys } from '../../../services/endpoints/results.keys.js';
import { toPublicSchools } from '../data/directory.js';

export function usePublicDirectory(q?: string) {
  return useQuery({
    queryKey: resultsKeys.publicDirectory(q),
    queryFn: () => resultsApi.publicDirectory(q),
    select: toPublicSchools,
    // Freshness/GC come from the ['results', 'public', 'schools'] defaults in
    // cache-policy.ts so the directory shares one policy with persistence.
    retry: 1,
  });
}
