import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from '../../../services/api-client.js';
import { API_CONFIG_ERROR } from '../../../config/api.js';
import { FullPageLoader } from '../../../components/ui/FullPageLoader.js';

interface GsiCredentialResponse {
  credential?: string;
  error?: string;
  error_description?: string;
}

interface GsiIdConfiguration {
  client_id: string;
  callback: (response: GsiCredentialResponse) => void;
  nonce?: string;
  ux_mode?: 'popup' | 'redirect';
  use_fedcm_for_prompt?: boolean;
}

interface GsiRenderOptions {
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  width?: number;
  logo_alignment?: 'left' | 'center';
}

interface GsiId {
  initialize: (configuration: GsiIdConfiguration) => void;
  renderButton: (parent: HTMLElement, options: GsiRenderOptions) => void;
  prompt?: () => void;
}

function getGoogleId(): GsiId | null {
  const accounts = (
    window as unknown as { google?: { accounts?: { id?: GsiId } } }
  ).google?.accounts;
  return accounts?.id ?? null;
}

let googleScriptPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  if (getGoogleId()) return Promise.resolve();
  if (googleScriptPromise) return googleScriptPromise;

  googleScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Google Identity Services failed to load.')),
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      googleScriptPromise = null;
      reject(new Error('Google Identity Services failed to load.'));
    };
    document.head.appendChild(script);
  });

  return googleScriptPromise;
}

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
 * Custom-styled button that still uses the official Sign In With Google flow.
 *
 * GIS has no API to start its button flow from your own element, so the real
 * Google button is rendered transparently on top of the custom button. Clicks
 * therefore reach Google as genuine user gestures and the callback still gives
 * us an ID token. The custom button underneath is the fallback if the overlay
 * has not rendered yet.
 */
export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  onToken,
  onError,
  label = 'Continue with Google',
  loadingLabel = 'Verifying with Google...',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onTokenRef = useRef(onToken);
  const onErrorRef = useRef(onError);
  const requestRef = useRef(0);
  // React StrictMode (and rapid retries) can call prepare() twice. Only the
  // latest run may publish its nonce, otherwise the Google token and the
  // one-use nonce cookie can end up holding different values.
  const prepareRunRef = useRef(0);
  const preparingRef = useRef<Promise<void> | null>(null);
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

    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) {
      setPhase('error');
      onErrorRef.current?.(
        'Google sign-in is not configured. Set VITE_GOOGLE_CLIENT_ID in the Vercel environment variables and redeploy.',
      );
      return;
    }

    setPhase('loading');
    try {
      const response = await apiClient.get<{ data?: { nonce?: unknown } }>('/auth/google/nonce');
      if (run !== prepareRunRef.current) return;
      const nonce = response.data?.data?.nonce;
      if (typeof nonce !== 'string' || nonce.length < 16) {
        throw new Error(
          'The server did not return a valid Google sign-in nonce. Check VITE_API_BASE_URL and redeploy.',
        );
      }
      await loadGoogleScript();
      if (run !== prepareRunRef.current) return;

      const id = getGoogleId();
      const parent = containerRef.current;
      if (!id || !parent) {
        throw new Error('Google Identity Services failed to load. Please refresh and try again.');
      }

      id.initialize({
        client_id: clientId,
        nonce,
        ux_mode: 'popup',
        use_fedcm_for_prompt: true,
        callback: (result) => {
          // Ignore a token issued for a nonce that has since been replaced.
          if (run !== prepareRunRef.current) return;
          const activeNonce = nonce;
          if (!result.credential) {
            onErrorRef.current?.(
              result.error_description
                ? `Google sign-in failed: ${result.error_description}`
                : 'Google sign-in was cancelled or failed.',
            );
            return;
          }
          if (!activeNonce) {
            onErrorRef.current?.('Your Google sign-in session expired. Please try again.');
            return;
          }

          const requestId = ++requestRef.current;
          setSubmitting(true);
          onTokenRef.current(result.credential, activeNonce)
            .catch((err: unknown) => {
              if (requestRef.current !== requestId) return;
              onErrorRef.current?.(
                err instanceof Error ? err.message : 'Google sign-in failed.',
              );
            })
            .finally(() => {
              if (requestRef.current !== requestId) return;
              setSubmitting(false);
              // Nonces are single-use; prepare a fresh one for a possible retry.
              setAttempt((value) => value + 1);
            });
        },
      });

      parent.replaceChildren();
      id.renderButton(parent, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        width: 400,
      });
      // The transparent overlay must not steal keyboard focus from the visible button.
      parent.querySelector<HTMLElement>('[role="button"]')?.setAttribute('tabindex', '-1');
      if (run !== prepareRunRef.current) return;
      setPhase('ready');
    } catch (err) {
      if (run !== prepareRunRef.current) return;
      setPhase('error');
      onErrorRef.current?.(
        err instanceof Error ? err.message : 'Google sign-in could not be prepared.',
      );
    }
  }, []);

  // Coalesce overlapping calls so StrictMode's double effect invocation cannot
  // issue two nonce requests (which would overwrite each other's cookie).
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

  // Never leave the blocking loader up forever. If verification does not
  // finish in time, close it, show an error and rotate the nonce for a retry.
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

  const busy = phase === 'loading' || submitting;
  const disabled = busy || phase !== 'ready';

  const handleFallbackClick = () => {
    if (disabled) return;
    const googleButton = containerRef.current?.querySelector<HTMLElement>(
      '[id$="-overlay"], [role="button"]',
    );
    if (googleButton) googleButton.click();
    else getGoogleId()?.prompt?.();
  };

  return (
    <>
      <div className={`relative min-h-11 w-full ${className}`}>
        <button
          type="button"
          onClick={handleFallbackClick}
          disabled={disabled}
          className="inline-flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#334155] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:shadow-[0_12px_24px_-20px_rgba(15,23,42,0.35)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
        >
          <GoogleMark />
          <span>{label}</span>
        </button>

        {/* Real Google button, invisible and stretched over the custom button. */}
        <div
          ref={containerRef}
          aria-hidden="true"
          className={`absolute inset-0 cursor-pointer overflow-hidden opacity-0 [&_div]:!h-full [&_div]:!w-full ${
            disabled ? 'pointer-events-none' : ''
          }`}
        />
      </div>

      <FullPageLoader
        open={submitting}
        title="Signing you in with Google"
        message={loadingLabel}
      />
    </>
  );
};
