import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';
import { apiClient } from '../../../services/api-client.js';
import { API_CONFIG_ERROR } from '../../../config/api.js';
import { FullPageLoader } from '../../../components/ui/FullPageLoader.js';

const GoogleMark: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c-.15-1.57-.38-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

export interface GoogleAuthButtonProps {
  /** Receives the signed ID token and the one-time nonce from the server. */
  onToken: (idToken: string, nonce: string) => Promise<void>;
  onError?: (message: string) => void;
  label?: string;
  loadingLabel?: string;
  className?: string;
}

/**
 * Uses the official @react-oauth/google ID-token flow. A server-issued nonce is
 * fetched before rendering the real Google button, which is overlaid invisibly
 * on top of the custom-styled button to preserve the existing UI.
 */
export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  onToken,
  onError,
  label = 'Continue with Google',
  loadingLabel = 'Verifying with Google...',
  className = '',
}) => {
  const onTokenRef = useRef(onToken);
  const onErrorRef = useRef(onError);
  const requestRef = useRef(0);
  const prepareRunRef = useRef(0);
  const preparingRef = useRef<Promise<void> | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [buttonWidth, setButtonWidth] = useState(400);
  const [nonce, setNonce] = useState<string | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [submitting, setSubmitting] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    onTokenRef.current = onToken;
    onErrorRef.current = onError;
  }, [onToken, onError]);

  const runPrepare = useCallback(async () => {
    const run = ++prepareRunRef.current;
    if (API_CONFIG_ERROR) {
      setPhase('error');
      onErrorRef.current?.(API_CONFIG_ERROR);
      return;
    }

    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
    if (!clientId) {
      setPhase('error');
      onErrorRef.current?.(
        'Google sign-in is not configured. Set VITE_GOOGLE_CLIENT_ID in the Vercel environment variables and redeploy.',
      );
      return;
    }

    setPhase('loading');
    setNonce(null);
    try {
      const response = await apiClient.get<{ data?: { nonce?: unknown } }>('/auth/google/nonce');
      if (run !== prepareRunRef.current) return;
      const nextNonce = response.data?.data?.nonce;
      if (typeof nextNonce !== 'string' || nextNonce.length < 16) {
        throw new Error(
          'The server did not return a valid Google sign-in nonce. Check VITE_API_BASE_URL and redeploy.',
        );
      }
      setNonce(nextNonce);
      setPhase('ready');
    } catch (err) {
      if (run !== prepareRunRef.current) return;
      setPhase('error');
      onErrorRef.current?.(
        err instanceof Error ? err.message : 'Google sign-in could not be prepared.',
      );
    }
  }, []);

  const prepare = useCallback(() => {
    if (preparingRef.current) return preparingRef.current;
    const task = runPrepare().finally(() => {
      preparingRef.current = null;
    });
    preparingRef.current = task;
    return task;
  }, [runPrepare]);

  useEffect(() => {
    void prepare();
    const refresh = window.setInterval(() => void prepare(), 10 * 60 * 1000);
    return () => window.clearInterval(refresh);
  }, [prepare, attempt]);

  useEffect(() => {
    if (!submitting) return;
    const timeout = window.setTimeout(() => {
      requestRef.current += 1;
      setSubmitting(false);
      onErrorRef.current?.('Sign-in is taking longer than expected. Please try again.');
      setAttempt((value) => value + 1);
    }, 25_000);
    return () => window.clearTimeout(timeout);
  }, [submitting]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const updateWidth = () => {
      const nextWidth = Math.floor(element.getBoundingClientRect().width);
      if (nextWidth > 0) setButtonWidth(nextWidth);
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const handleSuccess = useCallback(
    (result: CredentialResponse) => {
      const activeNonce = nonce;
      if (!result.credential) {
        onErrorRef.current?.('Google sign-in was cancelled or failed.');
        return;
      }
      if (!activeNonce) {
        onErrorRef.current?.('Your Google sign-in session expired. Please try again.');
        return;
      }

      const requestId = ++requestRef.current;
      setSubmitting(true);
      onTokenRef
        .current(result.credential, activeNonce)
        .catch((err: unknown) => {
          if (requestRef.current !== requestId) return;
          onErrorRef.current?.(err instanceof Error ? err.message : 'Google sign-in failed.');
        })
        .finally(() => {
          if (requestRef.current !== requestId) return;
          setSubmitting(false);
          // Nonces are single-use; prepare a fresh one for a possible retry.
          setAttempt((value) => value + 1);
        });
    },
    [nonce],
  );

  const handleGoogleError = useCallback(() => {
    onErrorRef.current?.('Google sign-in failed. Please try again.');
  }, []);

  const busy = phase === 'loading' || submitting;
  const disabled = busy || phase !== 'ready' || !nonce;

  return (
    <>
      <div ref={containerRef} className={`relative min-h-11 w-full ${className}`}>
        <button
          type="button"
          disabled={disabled}
          className="inline-flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#334155] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:shadow-[0_12px_24px_-20px_rgba(15,23,42,0.35)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
        >
          <GoogleMark />
          <span>{label}</span>
        </button>

        {/* Official Google button rendered transparently over the custom button. */}
        {!disabled && nonce && (
          <div
            aria-hidden="true"
            className="absolute inset-0 z-10 cursor-pointer overflow-hidden opacity-0 [&>div]:!w-full [&_iframe]:!w-full"
          >
            <GoogleLogin
              nonce={nonce}
              onSuccess={handleSuccess}
              onError={handleGoogleError}
              theme="outline"
              size="large"
              shape="rectangular"
              text="continue_with"
              width={String(buttonWidth)}
              use_fedcm_for_prompt
            />
          </div>
        )}
      </div>

      <FullPageLoader
        open={submitting}
        title="Signing you in with Google"
        message={loadingLabel}
      />
    </>
  );
};
