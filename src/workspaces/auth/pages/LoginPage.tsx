import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Check,
  ClipboardPaste,
  FileCheck2,
  KeyRound,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuthStore } from '../../../stores/auth.store.js';
import { apiClient } from '../../../services/api-client.js';
import { RegisterSchoolModal } from '../components/RegisterSchoolModal.js';
import { GoogleAuthButton } from '../components/GoogleAuthButton.js';
import { useGoogleLogin, type GoogleLoginResult } from '../hooks/useGoogleLogin.js';
import { getOrCreateDeviceId } from '../../../utils/device.js';
import {
  extractOtpFromClipboard,
  readOtpFromClipboard,
  sanitizeOtpCode,
} from '../../../utils/otp.js';
import { notifyError, notifySuccess } from '../../../utils/toast.js';
import { Spinner } from '../../../components/motion/Spinner.js';
import { ConnectionStatusPanel } from '../../../components/status/ConnectionStatus.js';
import { BrandLogo } from '../../../components/brand/BrandLogo.js';
import { LEGAL_PUBLIC_LINKS } from '../../../constants/site.js';

type StaffRole = 'SCHOOL_ADMIN' | 'TEACHER';

const ROLES: {
  role: StaffRole;
  label: string;
  detail: string;
  icon: typeof ShieldCheck;
}[] = [
  {
    role: 'SCHOOL_ADMIN',
    label: 'School Admin',
    detail: 'Full institution control',
    icon: ShieldCheck,
  },
  {
    role: 'TEACHER',
    label: 'Teacher',
    detail: 'Marks & classes',
    icon: Users,
  },
];

const FEATURES = [
  {
    icon: FileCheck2,
    title: 'Immutable published snapshots',
    detail: 'Every result release is versioned, frozen and verifiable.',
  },
  {
    icon: Users,
    title: 'Access that fits each role',
    detail: 'Admins run the school. Teachers see only their own work.',
  },
  {
    icon: BadgeCheck,
    title: 'Parent-ready verification',
    detail: 'Families confirm outcomes in seconds, not days.',
  },
];

export const LoginPage: React.FC = () => {
  const [role, setRole] = useState<StaffRole>('SCHOOL_ADMIN');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const resendDueAtRef = useRef(0);
  const [resending, setResending] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otpLoading, setOtpLoading] = useState(false);
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();

  const selectedRole = ROLES.find((item) => item.role === role) ?? ROLES[0];
  const resendActive = resendTimer > 0;

  const startResendTimer = useCallback(() => {
    resendDueAtRef.current = Date.now() + 30_000;
    setResendTimer(30);
  }, []);

  // One interval per countdown, derived from a deadline so background-tab
  // throttling cannot slow the cooldown down.
  useEffect(() => {
    if (!resendActive) return;
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((resendDueAtRef.current - Date.now()) / 1000));
      setResendTimer(remaining);
      if (remaining === 0) window.clearInterval(interval);
    }, 250);
    return () => window.clearInterval(interval);
  }, [resendActive]);

  // Safety net: never leave a button spinning indefinitely, even if a request
  // rejects in an unexpected way or the browser never settles the promise.
  useEffect(() => {
    if (!otpLoading && !resending) return;
    const watchdog = window.setTimeout(() => {
      setOtpLoading(false);
      setResending(false);
      setError('The request took too long. Please try again.');
    }, 20_000);
    return () => window.clearTimeout(watchdog);
  }, [otpLoading, resending]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setError(null);
    setDevCode(null);
    setOtpLoading(true);

    try {
      const res = await apiClient.post(
        '/auth/login/email/start',
        {
          email: email.trim().toLowerCase(),
          role,
        },
        { timeout: 15_000 },
      );

      const data = res.data.data as {
        challengeToken: string;
        devCode?: string;
      };
      setChallengeToken(data.challengeToken);
      setDevCode(data.devCode ?? null);
      setOtpSent(true);
      startResendTimer();
      notifySuccess('Sign-in code sent.', 'Check your email for the 6-digit code.');
    } catch (err: any) {
      setDevCode(null);
      notifyError(err, 'Could not send sign-in code.');
      if (!err.response) {
        setError(
          'Unable to reach the server. Check your connection and try again.',
        );
      } else {
        setError(
          err.response?.data?.error?.message ||
            'Failed to send sign-in code. Please try again.',
        );
      }
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resending || resendTimer > 0 || !email.trim()) return;
    setError(null);
    setResending(true);

    try {
      const res = await apiClient.post(
        '/auth/login/email/start',
        {
          email: email.trim().toLowerCase(),
          role,
        },
        { timeout: 15_000 },
      );

      const data = res.data.data as {
        challengeToken: string;
        devCode?: string;
      };
      setChallengeToken(data.challengeToken);
      setDevCode(data.devCode ?? null);
      startResendTimer();
      notifySuccess('New sign-in code sent.');
    } catch (err: any) {
      notifyError(err, 'Could not resend sign-in code.');
      if (!err.response) {
        setError('Unable to reach the server. Check your connection and try again.');
      } else {
        setError(
          err.response?.data?.error?.message || 'Failed to resend code. Please try again.',
        );
      }
    } finally {
      setResending(false);
    }
  };

  const handlePasteOtp = async () => {
    setError(null);
    const code = await readOtpFromClipboard();
    if (!code) {
      setError('No 6-digit code found in your clipboard. Copy the code from your email first.');
      return;
    }
    setOtp(code);
    notifySuccess('Code pasted.', 'Review it, then continue.');
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6 || !challengeToken) return;
    setError(null);
    setOtpLoading(true);

    try {
      const deviceId = getOrCreateDeviceId();
      const res = await apiClient.post(
        '/auth/login/email/verify',
        {
          challengeToken,
          code: otp.trim(),
          role,
          deviceId,
        },
        { timeout: 15_000 },
      );

      const { accessToken, csrfToken, user, school } = res.data.data;
      setAuth({ accessToken, csrfToken, user, school });
      notifySuccess('Signed in successfully.');

      if (user.role === 'SCHOOL_ADMIN') {
        navigate('/schooladmin');
      } else {
        navigate('/teacher');
      }
    } catch (err: any) {
      notifyError(err, 'Could not verify sign-in code.');
      setError(
        err.response?.data?.error?.message ||
          'Invalid or expired code. Please check and try again.',
      );
    } finally {
      setOtpLoading(false);
    }
  };

  const handleGoogleSuccess = useCallback(
    ({ accessToken, csrfToken, user, school }: GoogleLoginResult) => {
      setAuth({ accessToken, csrfToken, user, school });
      notifySuccess('Signed in successfully.');
      navigate(user.role === 'SCHOOL_ADMIN' ? '/schooladmin' : '/teacher');
    },
    [setAuth, navigate],
  );

  // Google login is a self-contained flow with its own error state.
  const googleLogin = useGoogleLogin({ role, onSuccess: handleGoogleSuccess });

  return (
    <>
      <div className="relative min-h-dvh overflow-x-hidden bg-[#F4F7F6]">
        <div className="relative grid min-h-dvh lg:grid-cols-[1fr_1fr]">
          {/* Brand story panel */}
          <aside className="relative hidden overflow-hidden lg:flex lg:flex-col">
            <div className="absolute inset-0 bg-[#0B2E2A]" />
            <div className="absolute inset-0 bg-gradient-to-br from-[#0B2E2A] via-[#0D4A43] to-[#0F766E]" />
            <div
              aria-hidden
              className="absolute inset-0 opacity-[0.16]"
              style={{
                backgroundImage:
                  'radial-gradient(circle, rgba(255,255,255,0.9) 1px, transparent 1px)',
                backgroundSize: '22px 22px',
              }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-teal-300/20 blur-3xl"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-32 -right-24 h-[30rem] w-[30rem] rounded-full bg-emerald-300/10 blur-3xl"
            />

            <div className="relative flex min-h-dvh flex-col p-8 xl:p-12 2xl:p-16">
              <Link
                to="/publishedresults"
                className="group inline-flex w-fit items-center transition-transform hover:-translate-y-0.5"
                aria-label="MarksMint — view public results"
              >
                <BrandLogo
                  size="xl"
                  tone="dark"
                  className="transition-transform group-hover:-translate-y-0.5"
                />
              </Link>

              <div className="my-auto max-w-[34rem] py-8 xl:max-w-[38rem]">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-50/90 backdrop-blur">
                  <Sparkles className="h-3.5 w-3.5 text-teal-200" />
                  Passwordless authentication
                </span>

                <h1 className="mt-5 text-[2.35rem] font-semibold leading-[1.08] tracking-[-0.03em] text-white xl:text-[2.9rem] 2xl:text-[3.2rem]">
                  Results your school can stand behind.
                </h1>

                <p className="mt-4 text-sm leading-7 text-teal-50/75 xl:text-[15px]">
                  Immutable snapshots, scoped staff access and verification in seconds.
                </p>

                <ul className="mt-7 space-y-2.5">
                  {FEATURES.map(({ icon: Icon, title, detail }) => (
                    <li
                      key={title}
                      className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-3 backdrop-blur-sm"
                    >
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/10 text-teal-100">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-white">{title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-teal-50/65">
                          {detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6">
                <div className="max-w-md rounded-2xl border border-white/15 bg-white/[0.07] p-4 shadow-[0_24px_50px_-30px_rgba(0,0,0,0.6)] backdrop-blur-xl">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-300/20 text-teal-100">
                        <FileCheck2 className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-white">Published snapshot</p>
                        <p className="text-[10px] text-teal-100/60">
                          Grade 10 · Final examination
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-teal-200/30 bg-teal-300/15 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-teal-100">
                      Verified
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/10 pt-3">
                    {[
                      ['Version', 'v3 · frozen'],
                      ['Access', 'Role scoped'],
                      ['Check', 'Seconds'],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <p className="text-[9px] uppercase tracking-[0.14em] text-teal-100/50">
                          {label}
                        </p>
                        <p className="mt-1 text-[11px] font-semibold text-white/90">{value}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="mt-3 text-[10px] text-teal-100/40">
                  Every release frozen. Every outcome verifiable.
                </p>
              </div>
            </div>
          </aside>

          {/* Auth form panel */}
          <main className="relative flex min-h-dvh items-center justify-center px-4 py-8 sm:px-8 lg:px-8 xl:px-10 2xl:px-16">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  'radial-gradient(ellipse at 80% 0%, rgba(20,184,166,0.12), transparent 55%), radial-gradient(ellipse at 10% 100%, rgba(15,118,110,0.08), transparent 55%)',
              }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute bottom-0 left-1/4 h-72 w-72 rounded-full bg-teal-100/40 blur-3xl"
            />

            <div className="relative w-full max-w-[420px] lg:max-w-[460px] xl:max-w-[480px] 2xl:max-w-[520px]">
              <div className="mb-5 flex items-center justify-between lg:hidden">
                <Link to="/publishedresults" className="flex items-center gap-2.5">
                  <span className="sm:hidden">
                    <BrandLogo size="sm" tagline={false} className="w-auto shrink-0" />
                  </span>
                  <span className="hidden sm:inline-flex">
                    <BrandLogo className="h-12 w-auto shrink-0" />
                  </span>
                </Link>
                <Link
                  to="/publishedresults"
                  className="inline-flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-[#0F766E] shadow-sm backdrop-blur transition-colors hover:border-[#0F766E]/30 hover:bg-white"
                >
                  Public results
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="relative overflow-hidden rounded-[1.5rem] border border-white/80 bg-white/95 p-6 shadow-[0_30px_80px_-36px_rgba(15,23,42,0.35)] ring-1 ring-[#E2E8F0]/80 backdrop-blur sm:p-7 lg:p-8 xl:p-9">
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0F766E] via-[#14B8A6] to-[#0EA5E9]" />

                <div className="mb-6 flex items-start justify-between gap-4 lg:mb-7">
                  <div>
                    <h2 className="text-[1.55rem] font-semibold tracking-[-0.02em] text-[#0F172A] lg:text-[1.8rem]">
                      Welcome back
                    </h2>
                  </div>
                  <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[#0F766E] ring-1 ring-teal-100 sm:flex">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                </div>

                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#64748B]">
                    Workspace
                  </span>
                  <span className="text-[10px] font-medium text-[#94A3B8]">Select one</span>
                </div>

                <div
                  role="radiogroup"
                  aria-label="Choose your role"
                  className="grid grid-cols-2 gap-3"
                >
                  {ROLES.map(({ role: optionRole, label, detail, icon: Icon }) => {
                    const active = role === optionRole;

                    return (
                      <button
                        key={optionRole}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setRole(optionRole);
                          setError(null);
                          googleLogin.clearError();
                          setOtpSent(false);
                          setOtp('');
                          setDevCode(null);
                        }}
                        className={`group relative flex min-h-[100px] flex-col items-start rounded-xl border p-3 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] lg:min-h-[108px] lg:p-4 ${
                          active
                            ? 'border-[#0F766E]/40 bg-[#F0FDFA] shadow-[0_10px_24px_-18px_rgba(15,118,110,0.6)] ring-1 ring-[#0F766E]/15'
                            : 'border-[#E2E8F0] bg-white hover:-translate-y-0.5 hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                            active
                              ? 'bg-[#0F766E] text-white shadow-[0_8px_16px_-8px_rgba(15,118,110,0.8)]'
                              : 'bg-[#F1F5F9] text-[#64748B] group-hover:bg-white'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span
                          className={`mt-2 text-[13px] font-semibold lg:text-sm ${
                            active ? 'text-[#0F766E]' : 'text-[#334155]'
                          }`}
                        >
                          {label}
                        </span>
                        <span
                          className={`mt-0.5 text-[10px] leading-tight lg:text-[11px] ${
                            active ? 'text-[#0F766E]/70' : 'text-[#94A3B8]'
                          }`}
                        >
                          {detail}
                        </span>
                        {active && (
                          <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-[#0F766E] text-white">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {error && (
                  <div className="mb-4 mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Google Sign-in */}
                <div className="mb-5 mt-5">
                  <GoogleAuthButton
                    onToken={googleLogin.submit}
                    onError={googleLogin.reportError}
                    label={`Continue with Google as ${selectedRole.label}`}
                    compactLabel="Continue with Google"
                    loadingLabel="Signing in with Google..."
                    className="w-full"
                  />
                  {googleLogin.error && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{googleLogin.error}</span>
                    </div>
                  )}
                </div>

                <div className="my-5 flex items-center gap-3 lg:my-6">
                  <span className="h-px flex-1 bg-[#E2E8F0]" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
                    Or sign in with email OTP
                  </span>
                  <span className="h-px flex-1 bg-[#E2E8F0]" />
                </div>

                {!otpSent ? (
                  <form onSubmit={handleSendOtp} className="space-y-3 lg:space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                        Email address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-3 pl-10 pr-3 text-sm text-[#0F172A] outline-none transition-all placeholder:text-[#94A3B8] focus:border-[#0F766E] focus:bg-white focus:ring-4 focus:ring-[#0F766E]/10"
                          placeholder={
                            role === 'SCHOOL_ADMIN' ? 'admin@school.org' : 'teacher@school.org'
                          }
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={otpLoading || !email.trim()}
                      className="group mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#0D9488] px-4 py-3 text-sm font-semibold text-white shadow-[0_16px_32px_-16px_rgba(15,118,110,0.75)] transition-all hover:-translate-y-0.5 hover:shadow-[0_20px_38px_-16px_rgba(15,118,110,0.8)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                    >
                      {otpLoading ? (
                        <>
                          <Spinner className="h-4 w-4" />
                          Sending sign-in code...
                        </>
                      ) : (
                        <>
                          Send sign-in code
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-3 lg:space-y-4">
                    <div className="rounded-xl border border-teal-100 bg-teal-50/70 p-3 text-xs text-[#0F766E]">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#0F766E]">Sign-in code sent</p>
                          <p className="mt-0.5 text-teal-900/80">
                            Enter the 6-digit code sent to <span className="font-semibold">{email}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOtpSent(false);
                            setOtp('');
                            setDevCode(null);
                            setError(null);
                          }}
                          className="shrink-0 text-[11px] font-semibold text-[#0F766E] underline hover:text-[#115E59]"
                        >
                          Change
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                        6-Digit Verification Code
                      </label>
                      <div className="relative">
                        <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                        <input
                          type="text"
                          required
                          autoFocus
                          inputMode="numeric"
                          pattern="[0-9]*"
                          autoComplete="one-time-code"
                          maxLength={6}
                          value={otp}
                          onChange={(e) => setOtp(sanitizeOtpCode(e.target.value))}
                          onPaste={(e) => {
                            const pasted = extractOtpFromClipboard(e.clipboardData.getData('text'));
                            if (!pasted) return;
                            e.preventDefault();
                            setOtp(pasted);
                            notifySuccess('Code pasted.');
                          }}
                          className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] py-3 pl-10 pr-3 text-center text-lg font-bold tracking-[0.3em] text-[#0F172A] outline-none transition-all placeholder:text-[#94A3B8] focus:border-[#0F766E] focus:bg-white focus:ring-4 focus:ring-[#0F766E]/10"
                          placeholder="••••••"
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-3">
                        <span className="text-[11px] leading-relaxed text-[#94A3B8]">
                          Pasted text is cleaned to six digits automatically.
                        </span>
                        <button
                          type="button"
                          onClick={() => void handlePasteOtp()}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0F766E] transition-colors hover:border-[#0F766E]/40 hover:bg-[#F0FDFA]"
                        >
                          <ClipboardPaste className="h-3.5 w-3.5" />
                          Paste code
                        </button>
                      </div>
                    </div>

                    {devCode && (
                      <button
                        type="button"
                        onClick={() => {
                          if (devCode) setOtp(devCode);
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-left text-[11px] text-amber-800 transition-colors hover:border-amber-300 hover:bg-amber-100"
                        title="Tap to fill the development code"
                      >
                        <span>
                          Development code
                          <span className="mt-0.5 block text-[10px] font-medium text-amber-700/70">
                            Tap to fill
                          </span>
                        </span>
                        <span className="font-mono text-sm font-bold tracking-[0.2em]">
                          {devCode}
                        </span>
                      </button>
                    )}

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#64748B]">Didn't receive the code?</span>
                      {resendTimer > 0 ? (
                        <span className="text-[#94A3B8]">Resend in {resendTimer}s</span>
                      ) : (
                        <button
                          type="button"
                          disabled={resending}
                          onClick={handleResendOtp}
                          className="font-semibold text-[#0F766E] transition-colors hover:text-[#115E59] hover:underline disabled:opacity-50"
                        >
                          {resending ? 'Sending...' : 'Resend code'}
                        </button>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={otpLoading || otp.length !== 6}
                      className="group mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#0D9488] px-4 py-3 text-sm font-semibold text-white shadow-[0_16px_32px_-16px_rgba(15,118,110,0.75)] transition-all hover:-translate-y-0.5 hover:shadow-[0_20px_38px_-16px_rgba(15,118,110,0.8)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                    >
                      {otpLoading ? (
                        <>
                          <Spinner className="h-4 w-4" />
                          Verifying code...
                        </>
                      ) : (
                        <>
                          Sign in as {selectedRole.label}
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </>
                      )}
                    </button>
                  </form>
                )}

                <div className="my-5 flex items-center gap-3 lg:my-6">
                  <span className="h-px flex-1 bg-[#E2E8F0]" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
                    New to MarksMint?
                  </span>
                  <span className="h-px flex-1 bg-[#E2E8F0]" />
                </div>

                <button
                  type="button"
                  onClick={() => setRegisterOpen(true)}
                  className="group flex w-full items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-sm font-semibold text-[#0F172A] transition-all hover:border-[#0F766E]/30 hover:bg-[#F0FDFA]"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#64748B] transition-colors group-hover:bg-white group-hover:text-[#0F766E]">
                      <Building2 className="h-4 w-4" />
                    </span>
                    Register your school
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#94A3B8] transition-transform group-hover:translate-x-0.5 group-hover:text-[#0F766E]" />
                </button>
              </div>

              <div className="mt-4">
                <ConnectionStatusPanel />
              </div>

              <div className="mt-5 text-center">
                <p className="text-[11px] text-[#94A3B8]">
                  <Link
                    to="/publishedresults"
                    className="font-semibold text-[#0F766E] transition-colors hover:text-[#115E59] hover:underline"
                  >
                    Browse public results
                  </Link>
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-[#94A3B8]">
                  {LEGAL_PUBLIC_LINKS.map((link) => (
                    <Link
                      key={link.to}
                      to={link.to}
                      className="transition-colors hover:text-[#0F766E] hover:underline"
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>

      {registerOpen && (
        <RegisterSchoolModal open onClose={() => setRegisterOpen(false)} />
      )}
    </>
  );
};
