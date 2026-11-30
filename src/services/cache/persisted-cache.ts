import { dehydrate, hydrate, type DehydratedState, type QueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../stores/auth.store.js';
import type { SchoolSummary, UserSummary } from '../../types/auth.js';
import { isPersistableQuery, PERSIST_MAX_AGE } from './cache-policy.js';

const STORAGE_PREFIX = 'marksmint:query-cache';
const CACHE_VERSION = 1;
const MAX_PERSISTED_QUERIES = 50;
const MAX_SERIALIZED_LENGTH = 400_000;
const WRITE_DELAY = 500;

interface PersistedCache {
  version: number;
  scope: string;
  savedAt: number;
  state: DehydratedState;
}

let activeScope: string | null = null;
let boundClient: QueryClient | null = null;
let writeTimer: ReturnType<typeof setTimeout> | null = null;

export function clientCacheScope(user: UserSummary | null, school: SchoolSummary | null): string {
  return user && school ? `${user.id}:${school.id}` : 'anonymous';
}

export function getClientCacheScope(): string {
  const { user, school } = useAuthStore.getState();
  return clientCacheScope(user, school);
}

function storageKey(scope: string): string {
  return `${STORAGE_PREFIX}:v${CACHE_VERSION}:${scope}`;
}

function candidatesFor(client: QueryClient) {
  return client
    .getQueryCache()
    .getAll()
    .filter(
      (query) =>
        isPersistableQuery(query) && Date.now() - query.state.dataUpdatedAt <= PERSIST_MAX_AGE,
    )
    .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt)
    .slice(0, MAX_PERSISTED_QUERIES);
}

function serializeCache(client: QueryClient, scope: string, candidates: ReturnType<typeof candidatesFor>) {
  const allowedHashes = new Set(candidates.map((query) => query.queryHash));
  const state = dehydrate(client, {
    shouldDehydrateQuery: (query) => allowedHashes.has(query.queryHash),
  });
  return JSON.stringify({
    version: CACHE_VERSION,
    scope,
    savedAt: Date.now(),
    state,
  } satisfies PersistedCache);
}

function writeNow(client: QueryClient, scope: string): void {
  if (typeof localStorage === 'undefined') return;

  let candidates = candidatesFor(client);
  let serialized = '';

  try {
    while (candidates.length > 0) {
      serialized = serializeCache(client, scope, candidates);
      if (serialized.length <= MAX_SERIALIZED_LENGTH) break;
      candidates = candidates.slice(0, -1);
    }

    if (candidates.length === 0) {
      localStorage.removeItem(storageKey(scope));
      return;
    }
    localStorage.setItem(storageKey(scope), serialized);
  } catch {
    // Storage can be unavailable (private mode) or full — the in-memory cache
    // is still authoritative, so a failed write must never break the app.
  }
}

function schedulePersist(): void {
  if (!boundClient || !activeScope || typeof window === 'undefined') return;
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    writeTimer = null;
    if (boundClient && activeScope) writeNow(boundClient, activeScope);
  }, WRITE_DELAY);
}

export function flushClientCachePersistence(): void {
  if (writeTimer) {
    clearTimeout(writeTimer);
    writeTimer = null;
  }
  if (boundClient && activeScope) writeNow(boundClient, activeScope);
}

function hydrateFromStorage(client: QueryClient, scope: string): void {
  if (typeof localStorage === 'undefined') return;

  const key = storageKey(scope);
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return;
  }
  if (!raw) return;

  try {
    const parsed = JSON.parse(raw) as PersistedCache;
    if (
      parsed.version !== CACHE_VERSION ||
      parsed.scope !== scope ||
      Date.now() - parsed.savedAt > PERSIST_MAX_AGE
    ) {
      localStorage.removeItem(key);
      return;
    }
    hydrate(client, parsed.state);
  } catch {
    localStorage.removeItem(key);
  }
}

/**
 * Debounced localStorage persistence for the in-memory React Query cache.
 * The storage namespace includes the signed-in user and school so cached
 * reference data can never be read by another tenant or account.
 */
export function attachClientCachePersistence(client: QueryClient): () => void {
  boundClient = client;
  const unsubscribe = client.getQueryCache().subscribe(schedulePersist);

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') flushClientCachePersistence();
  };
  window.addEventListener('pagehide', flushClientCachePersistence);
  document.addEventListener('visibilitychange', onVisibilityChange);

  return () => {
    unsubscribe();
    window.removeEventListener('pagehide', flushClientCachePersistence);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    flushClientCachePersistence();
  };
}

/** Swap cache namespaces on login, account switch and logout. */
export function switchClientCacheScope(client: QueryClient, scope: string): void {
  const previous = activeScope;
  if (previous === scope) return;

  if (previous) {
    flushClientCachePersistence();
    if (typeof localStorage !== 'undefined') {
      // Signing out wipes that account's cached data; a fresh sign-in starts clean.
      if (scope === 'anonymous') {
        try {
          localStorage.removeItem(storageKey(previous));
        } catch {
          // ignore storage failures
        }
      }
    }
  }

  activeScope = scope;
  client.clear();
  hydrateFromStorage(client, scope);
}
