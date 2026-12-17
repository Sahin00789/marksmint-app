import axios from 'axios';
import { API_CONFIG_ERROR } from '../config/api.js';

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
  message?: string;
}

interface ApiErrorDetail {
  path?: string;
  message: string;
}

/** Categories used by both the error text and the persistent connection banner. */
export type ApiErrorKind =
  | 'config'
  | 'offline'
  | 'unreachable'
  | 'timeout'
  | 'invalid-response'
  | 'rate-limited'
  | 'server-down'
  | 'server-error'
  | 'unknown';

const NETWORK_ERROR_CODES = new Set([
  'ERR_NETWORK',
  'ERR_CONNECTION_REFUSED',
  'ERR_CONNECTION_RESET',
  'ERR_CONNECTION_TIMED_OUT',
  'ERR_INTERNET_DISCONNECTED',
  'ERR_NAME_NOT_RESOLVED',
  'ERR_ADDRESS_UNREACHABLE',
  'ECONNABORTED',
  'ETIMEDOUT',
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
]);

export function classifyApiError(error: unknown): ApiErrorKind {
  if (error instanceof Error && error.message === API_CONFIG_ERROR) return 'config';
  if (!axios.isAxiosError(error)) return 'unknown';

  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';

  if (error.response) {
    if (error.response.status === 429) return 'rate-limited';
    if (error.response.status >= 500) return 'server-down';

    // A static host's SPA fallback answers /api/... with index.html and 200,
    // which axios then fails to parse. Name the real problem instead.
    const contentType = error.response.headers?.['content-type'];
    const body = error.response.data;
    const looksLikeHtml =
      (typeof body === 'string' && /<\s*(?:!doctype|html)/i.test(body)) ||
      (typeof contentType === 'string' && contentType.includes('text/html'));
    if (looksLikeHtml) return 'invalid-response';
    return 'server-error';
  }

  if (error.code === 'ERR_CANCELED') return 'unknown';
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' || /timeout/i.test(error.message)) {
    return 'timeout';
  }
  if (NETWORK_ERROR_CODES.has(error.code ?? '') || error.message === 'Network Error') {
    return 'unreachable';
  }
  return 'unknown';
}

/** True when the request never produced a server response (offline, DNS, CORS, or a blocked request). */
export function isNetworkError(error: unknown): boolean {
  const kind = classifyApiError(error);
  return kind === 'offline' || kind === 'unreachable';
}

/** Retry delay supplied by the failure limiter, in seconds. */
export function apiErrorRetryAfter(error: unknown): number | null {
  if (!axios.isAxiosError<ApiErrorBody>(error)) return null;
  const details = error.response?.data?.error?.details;
  if (details && typeof details === 'object' && 'retryAfterSeconds' in details) {
    const value = (details as { retryAfterSeconds?: unknown }).retryAfterSeconds;
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      return Math.ceil(value);
    }
  }
  const header = error.response?.headers?.['retry-after'];
  const seconds = typeof header === 'string' ? Number(header) : Number.NaN;
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null;
}

export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const kind = classifyApiError(error);

  // Infrastructure failures get an actionable message even when a proxy or
  // SPA fallback supplied a misleading generic body (or none at all).
  switch (kind) {
    case 'config':
      return API_CONFIG_ERROR ?? 'The server API is not configured. Check VITE_API_BASE_URL.';
    case 'offline':
      return 'You are offline. Check your internet connection and try again.';
    case 'unreachable':
      return 'Cannot reach the server. Check that the API is running and the API URL is correct, then try again.';
    case 'timeout':
      return 'The server took too long to respond. Please try again.';
    case 'invalid-response':
      return 'The API URL is misconfigured: the server returned a web page instead of API data. Check VITE_API_BASE_URL or the dev proxy.';
    case 'server-down':
      return 'The server is temporarily unavailable. Please try again in a moment.';
    default:
      break;
  }

  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const body = error.response?.data;
    if (body?.error?.message) return body.error.message;
    if (body?.message) return body.message;
  }

  if (kind === 'rate-limited') {
    const retryAfter = apiErrorRetryAfter(error);
    return retryAfter
      ? `Too many failed attempts. Please wait ${retryAfter} seconds before trying again.`
      : 'Too many failed attempts. Please wait a moment before trying again.';
  }

  if (axios.isAxiosError(error) && error.message) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function detailFromRecord(record: Record<string, unknown>, group?: string): ApiErrorDetail[] {
  if (typeof record.message === 'string') {
    return [
      {
        ...(typeof record.path === 'string' ? { path: record.path } : {}),
        message: record.message,
      },
    ];
  }
  if (!group) return [];
  const labels = ['className', 'subjectName', 'name', 'label']
    .map((field) => record[field])
    .filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
  const status = typeof record.status === 'string' ? ` (${record.status.toLowerCase()})` : '';
  return [{ path: group, message: `${labels.join(' — ') || 'entry'}${status}` }];
}

export function apiErrorDetails(error: unknown): ApiErrorDetail[] {
  if (!axios.isAxiosError<ApiErrorBody>(error)) return [];
  const details = error.response?.data?.error?.details;
  if (Array.isArray(details)) {
    return details.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      return detailFromRecord(item as Record<string, unknown>);
    });
  }
  if (details && typeof details === 'object') {
    return Object.entries(details as Record<string, unknown>)
      .filter(([group]) => group !== 'retryAfterSeconds')
      .flatMap(([group, value]) => {
        const items = Array.isArray(value) ? value : [value];
        return items.flatMap((item) => {
          if (typeof item === 'string' || typeof item === 'number') {
            return [{ path: group, message: String(item) }];
          }
          if (!item || typeof item !== 'object') return [];
          return detailFromRecord(item as Record<string, unknown>, group);
        });
      });
  }
  return [];
}
