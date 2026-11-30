import axios from 'axios';
import { QueryClient, type MutationCache, type QueryKey } from '@tanstack/react-query';

/** How long data stays fresh before a mount triggers a background refetch. */
export const CACHE_TTL = {
  /** Catalogues that only change through admin setup screens. */
  reference: 5 * 60_000,
  /** Published data and reference lists used across many screens. */
  semiStatic: 60_000,
  /** Public directory/options pages — content changes rarely. */
  public: 2 * 60_000,
  /** Marks and lifecycle state while a user is actively working. */
  live: 10_000,
  /** Roll-number availability checks that must be current. */
  immediate: 5_000,
} as const;

/** How long unused cache entries remain in memory. */
export const CACHE_GC = {
  short: 2 * 60_000,
  normal: 10 * 60_000,
  long: 30 * 60_000,
} as const;

/** Persisted snapshots older than this are discarded on hydration. */
export const PERSIST_MAX_AGE = 6 * 60 * 60_000;

/**
 * Refresh cadence for read-only views labelled "live" in the UI. React Query
 * pauses intervals in background tabs, so this only polls while visible.
 */
export const LIVE_REFRESH_MS = 15_000;

/** Read-only prefixes that must be revalidated when connectivity recovers. */
export const LIVE_QUERY_PREFIXES: readonly QueryKey[] = [
  ['results', 'class-sheet'],
  ['results', 'readiness'],
  ['results', 'publications'],
  ['marksheets'],
];

/**
 * Revalidate live views after a socket reconnect or HTTP outage. Marksheet
 * *detail* caches are deliberately excluded: an open editor keeps unsaved rows
 * and must not have them replaced by a background refresh.
 */
export function invalidateLiveQueries(queryClient: QueryClient): Promise<void> {
  return Promise.all(
    LIVE_QUERY_PREFIXES.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  ).then(() => undefined);
}

type CachedQueryLike = {
  queryKey: QueryKey;
  state: { status: string };
};

/**
 * Only small, low-risk data is written to localStorage: reference data plus the
 * public school directory. Private marks, results, students and sessions stay in
 * memory only.
 */
export function isPersistableQuery(query: CachedQueryLike): boolean {
  if (query.state.status !== 'success') return false;

  const [root, second, third] = query.queryKey as [unknown, unknown, unknown, ...unknown[]];

  switch (root) {
    case 'academic-years':
      return query.queryKey.length === 1;
    case 'classes':
      return query.queryKey.length <= 4;
    case 'subjects':
    case 'grading-schemes':
      return query.queryKey.length <= 2;
    case 'school-profile':
      return query.queryKey.length === 1;
    case 'school':
      return second === 'profile';
    case 'examinations':
      return query.queryKey.length <= 2 && (second === undefined || typeof second === 'object');
    case 'results':
      // resultsKeys.publicDirectory() -> ['results', 'public', 'schools', query]
      return second === 'public' && third === 'schools' && query.queryKey.length === 4;
    default:
      return false;
  }
}

/** Retry transient failures only; never replay 4xx responses. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  if (!axios.isAxiosError(error)) return false;

  const status = error.response?.status;
  if (status === undefined) return true; // network / timeout
  return status === 408 || status === 429 || status >= 500;
}

export function createQueryClient(mutationCache: MutationCache): QueryClient {
  const queryClient = new QueryClient({
    mutationCache,
    defaultOptions: {
      queries: {
        staleTime: CACHE_TTL.semiStatic,
        gcTime: CACHE_GC.normal,
        retry: shouldRetryQuery,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        structuralSharing: true,
        networkMode: 'online',
      },
      mutations: {
        retry: 0,
        networkMode: 'online',
      },
    },
  });

  // Prefix defaults cover screens that share an endpoint under different keys.
  // Explicit per-query options still win where fresher data is required.
  queryClient.setQueryDefaults(['academic-years'], {
    staleTime: CACHE_TTL.reference,
    gcTime: CACHE_GC.long,
  });
  queryClient.setQueryDefaults(['classes'], {
    staleTime: CACHE_TTL.reference,
    gcTime: CACHE_GC.long,
  });
  queryClient.setQueryDefaults(['subjects'], {
    staleTime: CACHE_TTL.reference,
    gcTime: CACHE_GC.long,
  });
  queryClient.setQueryDefaults(['grading-schemes'], {
    staleTime: CACHE_TTL.reference,
    gcTime: CACHE_GC.long,
  });
  queryClient.setQueryDefaults(['school-profile'], {
    staleTime: CACHE_TTL.reference,
    gcTime: CACHE_GC.long,
  });
  queryClient.setQueryDefaults(['school', 'profile'], {
    staleTime: CACHE_TTL.reference,
    gcTime: CACHE_GC.long,
  });
  queryClient.setQueryDefaults(['examinations'], {
    staleTime: CACHE_TTL.semiStatic,
    gcTime: CACHE_GC.normal,
  });
  queryClient.setQueryDefaults(['results', 'public', 'schools'], {
    staleTime: CACHE_TTL.public,
    gcTime: CACHE_GC.normal,
  });
  queryClient.setQueryDefaults(['marksheet'], {
    staleTime: CACHE_TTL.live,
    gcTime: CACHE_GC.short,
  });
  queryClient.setQueryDefaults(['marksheet-detail'], {
    staleTime: CACHE_TTL.live,
    gcTime: CACHE_GC.short,
  });
  queryClient.setQueryDefaults(['results', 'class-sheet'], {
    staleTime: CACHE_TTL.live,
    gcTime: CACHE_GC.short,
  });

  return queryClient;
}
