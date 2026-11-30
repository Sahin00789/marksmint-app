# Client cache strategy

All API reads go through the single React Query client created in `cache-policy.ts`.
There is no browser/HTTP caching for `/api/v1` (the server intentionally sends
`no-store`), so this client cache is the only cache layer.

## Tiers

- **Reference (5 min fresh / 30 min in memory):** academic years, classes,
  subjects, grading schemes, school profile. These change only through admin
  setup screens; mutations already invalidate their key prefixes.
- **Semi-static (60 s / 10 min):** examination lists and other shared setup data.
- **Public (2 min / 10 min):** published school directory and options. Uses the
  `['results', 'public', 'schools', …]` prefix from `resultsKeys.publicDirectory()`.
- **Live (10 s / 2 min):** marksheet details and class result sheets. Read-only
  "live" views (teacher class sheet, publication readiness/list) also poll every
  `LIVE_REFRESH_MS` (15 s) so an already-open screen stays current. Marksheet
  detail is never polled: an open editor holds unsaved rows and is refreshed only
  after an explicit save or a connectivity recovery.

Queries without an explicit `staleTime` inherit 60 s freshness and 10 min GC.
`gcTime` keeps data in memory long enough for back/forward navigation to be
instant without showing stale setup data for long.

Retries are limited to one attempt and only for network errors, 408, 429 and
5xx responses. 4xx responses are never replayed.

## Persistence

`persisted-cache.ts` writes a debounced snapshot of successful reference-data
queries to `localStorage`. Data is namespaced by `user.id:school.id`; logout wipes
the namespace, and snapshots older than 6 hours are discarded on hydration.
Snapshots are capped at 50 queries / 400 KB. The public school directory is
persisted because it contains no private data; marks, results, students and
sessions are never persisted — they stay in memory only.

## Connectivity recovery

`ConnectionStatusProvider` keeps the `/api/v1/status/ws` channel alive with a
15 s client ping and a 45 s pong watchdog. When the socket (or HTTP health)
recovers after an outage, `invalidateLiveQueries()` refetches the read-only live
prefixes — it does not push domain events, so no tenant data travels over the
socket.

## Key sharing

Use `useAcademicYears()` / `useActiveAcademicYear()` for the academic-year
catalogue and `['school-profile']` for the school profile. Multiple keys for the
same endpoint defeat React Query's request deduplication and cause extra API calls.
