import axios from 'axios';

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

const NETWORK_ERROR_CODES = new Set(['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT']);

/** True when the request never produced a server response (offline, DNS, CORS, or a blocked request). */
export function isNetworkError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  return (
    error.response === undefined &&
    (NETWORK_ERROR_CODES.has(error.code ?? '') || error.message === 'Network Error')
  );
}

export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const body = error.response?.data;
    if (body?.error?.message) return body.error.message;
    if (body?.message) return body.message;
    if (isNetworkError(error)) {
      return 'Server is not online/unreachable. Start the backend server (e.g. http://localhost:5000) and try again.';
    }
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT' || /timeout/i.test(error.message)) {
      return 'The server took too long to respond. Please try again.';
    }
    if (error.message) return error.message;
  }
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
    return Object.entries(details as Record<string, unknown>).flatMap(([group, value]) => {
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
