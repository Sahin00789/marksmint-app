/**
 * Single source of truth for the API location.
 *
 * VITE_API_BASE_URL is a build-time value: it must be set before `vite build`
 * (Vercel environment variable for Git deploys, or local `.env.production`).
 * When it is empty, the browser uses the same-origin Vite dev proxy at
 * `/api/v1`.
 */
const configuredApiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();

function isAbsoluteHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

const normalizedApiBaseUrl =
  configuredApiBaseUrl && isAbsoluteHttpUrl(configuredApiBaseUrl)
    ? configuredApiBaseUrl.replace(/\/+$/, '')
    : null;

export const API_BASE_URL = normalizedApiBaseUrl ?? '/api/v1';

/**
 * Production builds are static files. A relative `/api/v1` would therefore hit
 * the static host, where the SPA fallback answers with `index.html` and HTTP
 * 200. Surface the real problem instead of trying to parse HTML as JSON.
 */
export const API_CONFIG_ERROR =
  import.meta.env.PROD && !normalizedApiBaseUrl
    ? 'The server API is not configured. Set VITE_API_BASE_URL in the Vercel environment variables (for example https://api.example.com/api/v1) and redeploy.'
    : null;

/** Build a full API path from a route such as `/auth/login`. */
export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
