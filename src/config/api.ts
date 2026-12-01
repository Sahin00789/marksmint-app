/**
 * Single source of truth for the API location.
 *
 * VITE_API_BASE_URL is a build-time value: it must be set before `vite build`
 * (dashboard variable for Git builds, or local `.env.production` for wrangler).
 * When it is empty, the browser uses the same-origin Vite dev proxy / Pages
 * rewrite at `/api/v1`.
 */
export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api/v1';

/** Build a full API path from a route such as `/auth/login`. */
export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
