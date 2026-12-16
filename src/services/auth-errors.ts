import axios from 'axios';

/**
 * Only these responses prove that the stored refresh session is no longer
 * usable. Network failures, 5xx and rate limits are transient and must not
 * clear the in-memory session.
 */
export function isDefinitiveSessionFailure(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 401) return false;

  const code = (error.response.data as { error?: { code?: string } } | undefined)?.error?.code;
  return code === 'AUTH_SESSION_REVOKED' || code === 'AUTH_REQUIRED';
}

export function isCsrfInvalidError(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 403) return false;

  const code = (error.response.data as { error?: { code?: string } } | undefined)?.error?.code;
  return code === 'AUTH_CSRF_INVALID';
}
