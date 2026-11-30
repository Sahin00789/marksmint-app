import { useQuery } from '@tanstack/react-query';
import { academicYearApi } from '../services/endpoints/academic.api.js';
import { CACHE_GC, CACHE_TTL } from '../services/cache/cache-policy.js';

/**
 * Single cache entry for the academic-year catalogue. All screens use this hook
 * so opening a modal or navigating never issues another identical request.
 */
export function useAcademicYears(enabled = true) {
  return useQuery({
    queryKey: ['academic-years'],
    queryFn: academicYearApi.list,
    enabled,
    staleTime: CACHE_TTL.reference,
    gcTime: CACHE_GC.long,
  });
}

/**
 * The academic year shown in the workspace topbar is the single active year.
 * Pages should scope their data to this year instead of offering a separate
 * academic-year picker.
 */
export function useActiveAcademicYear() {
  const query = useAcademicYears();
  const year = (query.data ?? []).find((item) => item.status === 'ACTIVE') ?? null;
  return { ...query, year };
}
