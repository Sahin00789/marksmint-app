import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useGoogleOAuth } from '@react-oauth/google';
import { apiClient } from '../../../services/api-client.js';
import { API_CONFIG_ERROR } from '../../../config/api.js';
import { FullPageLoader } from '../../../components/ui/FullPageLoader.js';

interface GsiCredentialResponse {
  credential?: string;
  select_by?: string;
}

interface GsiButtonConfiguration {
  type?: 'standard' | 'icon';
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  width?: string | number;
  logo_alignment?: 'left' | 'center';
}

interface GsiGoogle {
  accounts: {
    id: {
      initialize: (config: {
        client_id: string;
        callback: (response: GsiCredentialResponse) => void;
        nonce?: string;
        use_fedcm_for_button?: boolean;
        ux_mode?: 'popup' | 'redirect';
      }) => void;
      renderButton: (parent: HTMLElement, options: GsiButtonConfiguration) => void;
    };
  };
}

function getGsi(): GsiGoogle['accounts']['id'] | null {
  return (window as unknown as { google?: GsiGoogle }).google?.accounts?.id ?? null;
}

const GoogleMark: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" className="shrink-0" aria-hidden>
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
  /** Shorter label shown on small screens; defaults to `label`. */
  compactLabel?: string;
  loadingLabel?: string;
  className?: string;
}

/**
 * Custom-styled button using the official Google ID token (credential) flow.
 * GoogleOAuthProvider loads the GSI script once; this component initializes and
 * renders the real Google button invisibly over the custom design.
 */
export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  onToken,
  onError,
  label = 'Continue with Google',
  compactLabel,
  loadingLabel = 'Verifying with Google...',
  className = '',
}) => {
  const { clientId, scriptLoadedSuccessfully } = useGoogleOAuth();
  const onTokenRef = useRef(onToken);
  const onErrorRef = useRef(onError);
  const nonceRef = useRef<string | null>(null);
  const requestRef = useRef(0);
  const prepareRunRef = useRef(0);
  const preparingRef = useRef<Promise<void> | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const initializedNonceRef = useRef<string | null>(null);

  const [buttonWidth, setButtonWidth] = useState<number | null>(null);
  const [nonce, setNonce] = useState<string | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [submitting, setSubmitting] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    onTokenRef.current = onToken;
    onErrorRef.current = onError;
  }, [onToken, onError]);

  useEffect(() => {
    nonceRef.current = nonce;
  }, [nonce]);

  const runPrepare = useCallback(async () => {
    const run = ++prepareRunRef.current;
    if (API_CONFIG_ERROR) {
      setPhase('error');
      onErrorRef.current?.(API_CONFIG_ERROR);
      return;
    }

    const configuredClientId = clientId?.trim() || import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
    if (!configuredClientId) {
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
  }, [clientId]);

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
      if (nextWidth > 0) {
        setButtonWidth((current) => (current === nextWidth ? current : nextWidth));
      }
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Initialize GSI once per nonce. Do not depend on width to avoid re-init warnings.
  useEffect(() => {
    if (!scriptLoadedSuccessfully || !nonce) return;
    const id = getGsi();
    const configuredClientId = clientId?.trim() || import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
    if (!id || !configuredClientId) return;
    if (initializedNonceRef.current === nonce) return;

    id.initialize({
      client_id: configuredClientId,
      nonce,
      // Keep the classic popup button flow. FedCM keeps browser-level state and
      // can silently stop showing the account chooser after it was dismissed
      // once, which makes the button look dead on repeat clicks. Popup mode
      // opens reliably on every click and works across browsers.
      use_fedcm_for_button: false,
      ux_mode: 'popup',
      callback: (result) => {
        const activeNonce = nonceRef.current;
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
    });

    initializedNonceRef.current = nonce;
  }, [scriptLoadedSuccessfully, nonce, clientId]);

  // Render the official button. Width changes only re-render the button element.
  useEffect(() => {
    if (!scriptLoadedSuccessfully || !nonce || buttonWidth === null) return;
    if (initializedNonceRef.current !== nonce) return;
    const id = getGsi();
    const parent = googleBtnRef.current;
    if (!id || !parent) return;

    parent.replaceChildren();
    id.renderButton(parent, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      width: buttonWidth,
    });
  }, [scriptLoadedSuccessfully, nonce, buttonWidth]);

  const busy = phase === 'loading' || submitting;
  const disabled = busy || phase !== 'ready' || !nonce || buttonWidth === null;
  const compact = compactLabel ?? label;

  return (
    <>
      <div ref={containerRef} className={`relative min-h-10 w-full ${className}`}>
        <button
          type="button"
          disabled={disabled}
          className="inline-flex h-10 w-full items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-xl border border-[#E2E8F0] bg-white px-3 text-[13px] font-semibold text-[#334155] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:shadow-[0_12px_24px_-20px_rgba(15,23,42,0.35)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 sm:gap-3 sm:px-4 sm:text-sm"
        >
          <GoogleMark />
          <span className="min-w-0 truncate sm:hidden">{compact}</span>
          <span className="hidden min-w-0 truncate sm:inline">{label}</span>
        </button>

        {/* Official Google button rendered transparently over the custom button. */}
        <div
          ref={googleBtnRef}
          aria-hidden="true"
          className={`absolute inset-0 z-10 cursor-pointer overflow-hidden opacity-0 [&>div]:!h-full [&>div]:!w-full [&_iframe]:!h-full [&_iframe]:!w-full ${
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
