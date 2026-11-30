import { useCallback, useState } from 'react';
import { apiClient } from '../../../services/api-client.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { isRequestTimeout } from './useGoogleLogin.js';

export interface GoogleRegistrationVerification {
  registrationToken: string;
  email: string;
  name?: string;
  picture?: string;
}

/**
 * Google verification for registration is its own flow: it never touches the
 * email-OTP challenge state used by /auth/registration/email/verify.
 */
export function useGoogleRegistrationVerify(
  onVerified: (result: GoogleRegistrationVerification) => void,
) {
  const [error, setError] = useState<string | null>(null);

  const submit = useCallback(
    async (idToken: string, nonce: string) => {
      setError(null);
      try {
        const res = await apiClient.post<{ data: GoogleRegistrationVerification }>(
          '/auth/registration/google',
          { idToken, nonce },
          { timeout: 20_000 },
        );
        onVerified(res.data.data);
      } catch (err) {
        setError(
          isRequestTimeout(err)
            ? 'Google verification is taking too long. Please try again.'
            : apiErrorMessage(err, 'Google verification could not be completed.'),
        );
      }
    },
    [onVerified],
  );

  const reportError = useCallback((message: string) => setError(message), []);
  const clearError = useCallback(() => setError(null), []);

  return { error, submit, reportError, clearError };
}
