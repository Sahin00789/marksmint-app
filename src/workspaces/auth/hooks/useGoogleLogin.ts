import { useCallback, useState } from 'react';
import axios from 'axios';
import { apiClient } from '../../../services/api-client.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { getOrCreateDeviceId } from '../../../utils/device.js';
import type { SchoolSummary, UserSummary } from '../../../types/auth.js';

export type StaffRole = 'SCHOOL_ADMIN' | 'TEACHER';

export function isRequestTimeout(error: unknown): boolean {
  return (
    axios.isAxiosError(error) &&
    (error.code === 'ECONNABORTED' ||
      error.code === 'ETIMEDOUT' ||
      /timeout/i.test(error.message))
  );
}

export interface GoogleLoginResult {
  accessToken: string;
  csrfToken: string;
  user: UserSummary;
  school: SchoolSummary;
}

/**
 * Google sign-in owns its own request and error state. It deliberately shares
 * nothing with the email-OTP login handlers.
 */
export function useGoogleLogin({
  role,
  onSuccess,
}: {
  role: StaffRole;
  onSuccess: (result: GoogleLoginResult) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    async (idToken: string, nonce: string) => {
      setError(null);
      try {
        const res = await apiClient.post<{ data: GoogleLoginResult }>(
          '/auth/login/google',
          { idToken, nonce, role, deviceId: getOrCreateDeviceId() },
          { timeout: 20_000 },
        );
        onSuccess(res.data.data);
      } catch (err) {
        setError(
          isRequestTimeout(err)
            ? 'Google sign-in is taking too long. Please try again.'
            : apiErrorMessage(err, 'Google sign-in failed. Please try again.'),
        );
      }
    },
    [role, onSuccess],
  );

  const reportError = useCallback((message: string) => setError(message), []);
  const clearError = useCallback(() => setError(null), []);

  return { error, submit, reportError, clearError };
}
