import React, { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  ClipboardPaste,
  GitBranch,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '../../../stores/auth.store.js';
import { apiClient } from '../../../services/api-client.js';
import { Modal } from '../../../components/ui/Modal.js';
import { Field, SelectInput, TextInput } from '../../../components/ui/Form.js';
import { lookupPostalCode, type PostOffice } from '../../../utils/postalApi.js';
import {
  extractOtpFromClipboard,
  readOtpFromClipboard,
  sanitizeOtpCode,
} from '../../../utils/otp.js';
import { GoogleAuthButton } from './GoogleAuthButton.js';
import {
  useGoogleRegistrationVerify,
  type GoogleRegistrationVerification,
} from '../hooks/useGoogleRegistrationVerify.js';
import { StepIn, StepInForm } from '../../../components/motion/StepIn.js';
import { Spinner } from '../../../components/motion/Spinner.js';

const STEPS = [
  { label: 'Verify email', icon: BadgeCheck },
  { label: 'Institution', icon: Building2 },
  { label: 'Administrator', icon: UserRound },
];

const FORM_IDS = [
  'registration-verify-form',
  'registration-institution-form',
  'registration-admin-form',
];

const RESEND_SECONDS = 30;

type VerifyMethod = 'email' | 'google';
type VerificationMethod = 'EMAIL_OTP' | 'GOOGLE';

interface InstitutionAddress {
  postalCode: string;
  addressLine: string;
  postOffice: string;
  state: string;
  district: string;
  block: string;
}

type AddressLookup =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; offices: PostOffice[] };

const EMPTY_ADDRESS: InstitutionAddress = {
  postalCode: '',
  addressLine: '',
  postOffice: '',
  state: '',
  district: '',
  block: '',
};

function uniqueValues(values: Array<string | null | undefined>): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => value?.trim())
        .filter((value): value is string => Boolean(value) && value !== 'NA'),
    ),
  ).sort((left, right) => left.localeCompare(right));
}

function readApiError(error: unknown, fallback: string): string {
  const responseError = (
    error as {
      response?: { data?: { error?: { message?: string } } };
    }
  )?.response?.data?.error;
  return responseError?.message || fallback;
}

function IconInput({
  icon: Icon,
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { icon: LucideIcon }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
      <TextInput {...props} className={`pl-10 ${className}`} />
    </div>
  );
}

function StepHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-5">
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#0F766E]">
        {eyebrow}
      </p>
      <h3 className="mt-1.5 text-lg font-semibold tracking-[-0.01em] text-[#0F172A]">
        {title}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{description}</p>
    </div>
  );
}

function Note({
  icon: Icon = ShieldCheck,
  children,
}: {
  icon?: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-teal-100 bg-gradient-to-br from-teal-50 to-emerald-50/50 px-3.5 py-3">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#0F766E] shadow-sm">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <p className="text-[11px] leading-relaxed text-[#0F766E]/80">{children}</p>
    </div>
  );
}

export interface RegisterSchoolModalProps {
  open: boolean;
  onClose: () => void;
}

export const RegisterSchoolModal: React.FC<RegisterSchoolModalProps> = ({
  open,
  onClose,
}) => {
  const [step, setStep] = useState(0);
  const [verifyMethod, setVerifyMethod] = useState<VerifyMethod>('email');

  // Email verification
  const [email, setEmail] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);

  // Verified registration session
  const [registrationToken, setRegistrationToken] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [verifiedName, setVerifiedName] = useState('');
  const [verifiedPicture, setVerifiedPicture] = useState('');
  const [verificationMethod, setVerificationMethod] =
    useState<VerificationMethod | null>(null);

  // School and administrator details
  const [schoolName, setSchoolName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [address, setAddress] = useState<InstitutionAddress>(EMPTY_ADDRESS);
  const [addressLookup, setAddressLookup] = useState<AddressLookup>({ status: 'idle' });
  const [manualAddress, setManualAddress] = useState(false);
  const [adminFullName, setAdminFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Live school identity check while typing (name first, then branch).
  const [identityCheck, setIdentityCheck] = useState<{
    status: 'idle' | 'checking' | 'done' | 'error';
    nameExists: boolean;
    branchExists: boolean;
  }>({ status: 'idle', nameExists: false, branchExists: false });
  const identityRequest = useRef(0);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const lookupRequest = useRef(0);
  const setAuth = useAuthStore((state) => state.setAuth);
  const navigate = useNavigate();

  const isComplete = step === 3;
  const isGoogle = verifyMethod === 'google';
  const methodLabel = verificationMethod === 'GOOGLE' ? 'Google' : 'email code';
  const nameTaken = identityCheck.nameExists;
  const branchTaken = nameTaken && identityCheck.branchExists;
  const identityBusy = identityCheck.status === 'checking';
  const identityBlocked =
    identityCheck.status !== 'error' && nameTaken && (!branchName.trim() || branchTaken);

  const handleGoogleVerified = useCallback((data: GoogleRegistrationVerification) => {
    setRegistrationToken(data.registrationToken);
    setVerifiedEmail(data.email);
    setVerifiedName(data.name ?? '');
    setVerifiedPicture(data.picture ?? '');
    setVerificationMethod('GOOGLE');
    setAdminFullName((current) => current || data.name || '');
    setStep(1);
  }, []);

  // Registration-by-Google has its own request and error state; email OTP
  // verification keeps using the handlers below.
  const googleVerify = useGoogleRegistrationVerify(handleGoogleVerified);

  const lookupOffices =
    addressLookup.status === 'success' ? addressLookup.offices : [];
  const stateOptions = useMemo(
    () => uniqueValues(lookupOffices.map((office) => office.State)),
    [lookupOffices],
  );
  const districtOptions = useMemo(
    () =>
      uniqueValues(
        lookupOffices
          .filter((office) => !address.state || office.State === address.state)
          .map((office) => office.District),
      ),
    [lookupOffices, address.state],
  );
  const blockOptions = useMemo(() => {
    const scoped = lookupOffices.filter(
      (office) =>
        (!address.state || office.State === address.state) &&
        (!address.district || office.District === address.district),
    );
    const blocks = uniqueValues(scoped.map((office) => office.Block));
    return blocks.length > 0
      ? blocks
      : uniqueValues(scoped.map((office) => office.District));
  }, [lookupOffices, address.state, address.district]);
  const postOfficeOptions = useMemo(
    () =>
      uniqueValues(
        lookupOffices
          .filter(
            (office) =>
              (!address.state || office.State === address.state) &&
              (!address.district || office.District === address.district),
          )
          .map((office) => office.Name),
      ),
    [lookupOffices, address.state, address.district],
  );
  const addressReady =
    (addressLookup.status === 'success' || manualAddress) &&
    Boolean(
      address.postalCode.length === 6 &&
        address.addressLine.trim() &&
        address.postOffice.trim() &&
        address.state.trim() &&
        address.district.trim() &&
        address.block.trim(),
    );

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => {
      setResendIn((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  // Debounced availability probe. A reused name makes the branch compulsory;
  // a reused (name, branch) pair blocks the form before the final submit.
  useEffect(() => {
    const name = schoolName.trim();
    const branch = branchName.trim();
    const requestId = ++identityRequest.current;

    if (name.length < 2) {
      setIdentityCheck({ status: 'idle', nameExists: false, branchExists: false });
      return;
    }

    setIdentityCheck((current) => ({
      ...current,
      status: 'checking',
      branchExists: false,
    }));

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await apiClient.get('/auth/registration/school-identity', {
            params: { schoolName: name, ...(branch ? { branchName: branch } : {}) },
          });
          const result = response.data.data as {
            nameExists: boolean;
            branchExists: boolean;
          };
          if (requestId !== identityRequest.current) return;
          setIdentityCheck({ status: 'done', ...result });
        } catch {
          if (requestId !== identityRequest.current) return;
          setIdentityCheck((current) => ({
            ...current,
            status: 'error',
            branchExists: false,
          }));
        }
      })();
    }, 350);

    return () => window.clearTimeout(timer);
  }, [schoolName, branchName]);

  // Email-OTP loaders get a hard stop so a stalled request can never leave the
  // form disabled forever. Google has its own loader with its own timeout.
  useEffect(() => {
    if (!sendingCode && !verifyingCode && !loading) return;
    const watchdog = window.setTimeout(() => {
      setSendingCode(false);
      setVerifyingCode(false);
      setLoading(false);
      setError('The request took too long. Please try again.');
    }, 20_000);
    return () => window.clearTimeout(watchdog);
  }, [sendingCode, verifyingCode, loading]);

  const resetForm = () => {
    lookupRequest.current += 1;
    identityRequest.current += 1;
    setIdentityCheck({ status: 'idle', nameExists: false, branchExists: false });
    setStep(0);
    setVerifyMethod('email');
    setEmail('');
    setChallengeToken('');
    setOtp('');
    setOtpSent(false);
    setDevCode(null);
    setResendIn(0);
    setSendingCode(false);
    setVerifyingCode(false);
    setRegistrationToken('');
    setVerifiedEmail('');
    setVerifiedName('');
    setVerifiedPicture('');
    setVerificationMethod(null);
    setSchoolName('');
    setBranchName('');
    setAddress(EMPTY_ADDRESS);
    setAddressLookup({ status: 'idle' });
    setManualAddress(false);
    setAdminFullName('');
    setPhone('');
    setAcceptedTerms(false);
    setError(null);
    setLoading(false);
    googleVerify.clearError();
  };

  const handleClose = () => {
    if (isComplete) {
      navigate('/schooladmin');
      return;
    }
    resetForm();
    onClose();
  };

  const resetEmailChallenge = () => {
    setChallengeToken('');
    setOtp('');
    setOtpSent(false);
    setDevCode(null);
    setResendIn(0);
    setError(null);
  };

  const sendCode = async () => {
    setError(null);
    setSendingCode(true);

    try {
      const response = await apiClient.post('/auth/registration/email/start', {
        email: email.trim().toLowerCase(),
      });
      const data = response.data.data as {
        email: string;
        challengeToken: string;
        devCode?: string;
      };

      setEmail(data.email);
      setChallengeToken(data.challengeToken);
      setOtp('');
      setOtpSent(true);
      setDevCode(data.devCode ?? null);
      setResendIn(RESEND_SECONDS);
    } catch (err: unknown) {
      setError(readApiError(err, 'Could not send the verification code.'));
    } finally {
      setSendingCode(false);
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
  };

  const verifyCode = async () => {
    setError(null);
    setVerifyingCode(true);

    try {
      const response = await apiClient.post('/auth/registration/email/verify', {
        challengeToken,
        code: otp.trim(),
      });
      const data = response.data.data as {
        registrationToken: string;
        email: string;
      };

      setRegistrationToken(data.registrationToken);
      setVerifiedEmail(data.email);
      setVerifiedName('');
      setVerifiedPicture('');
      setVerificationMethod('EMAIL_OTP');
      setStep(1);
    } catch (err: unknown) {
      setError(readApiError(err, 'That verification code could not be confirmed.'));
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleEmailSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (otpSent) {
      void verifyCode();
    } else {
      void sendCode();
    }
  };

  const handlePincodeChange = async (value: string) => {
    const clean = value.replace(/\D/g, '').slice(0, 6);
    const requestId = ++lookupRequest.current;

    setAddress((current) => ({
      ...current,
      postalCode: clean,
      postOffice: '',
      state: '',
      district: '',
      block: '',
    }));

    if (clean.length !== 6) {
      setAddressLookup({ status: 'idle' });
      return;
    }

    setAddressLookup({ status: 'loading' });
    const result = await lookupPostalCode(clean);
    if (requestId !== lookupRequest.current) return;

    if (!result.success) {
      setAddressLookup({
        status: 'error',
        message: result.message || 'No locations found for this PIN code.',
      });
      return;
    }

    const first = result.offices[0];
    if (!first) {
      setAddressLookup({
        status: 'error',
        message: 'No post offices were returned for this PIN code.',
      });
      return;
    }

    const firstState = first.State || uniqueValues(result.offices.map((office) => office.State))[0] || '';
    const stateOffices = result.offices.filter((office) => office.State === firstState);
    const firstDistrict =
      first.District || uniqueValues(stateOffices.map((office) => office.District))[0] || '';
    const districtOffices = stateOffices.filter(
      (office) => office.District === firstDistrict,
    );
    const firstBlock =
      first.Block ||
      uniqueValues(districtOffices.map((office) => office.Block))[0] ||
      firstDistrict;

    setAddress((current) => ({
      ...current,
      postalCode: clean,
      postOffice: first.Name,
      state: firstState,
      district: firstDistrict,
      block: firstBlock,
    }));
    setAddressLookup({ status: 'success', offices: result.offices });
  };

  const handlePostOfficeChange = (postOffice: string) => {
    const office = lookupOffices.find((item) => item.Name === postOffice);
    setAddress((current) => ({
      ...current,
      postOffice,
      state: office?.State || current.state,
      district: office?.District || current.district,
      block: office?.Block || office?.District || current.block,
    }));
  };

  const handleStateChange = (state: string) => {
    const offices = lookupOffices.filter((office) => office.State === state);
    const first = offices[0];
    const district =
      first?.District || uniqueValues(offices.map((office) => office.District))[0] || '';
    const districtOffices = offices.filter((office) => office.District === district);
    const block =
      first?.Block ||
      uniqueValues(districtOffices.map((office) => office.Block))[0] ||
      district;
    const postOffice =
      first?.Name || uniqueValues(offices.map((office) => office.Name))[0] || '';

    setAddress((current) => ({
      ...current,
      state,
      district,
      block,
      postOffice,
    }));
  };

  const handleDistrictChange = (district: string) => {
    const offices = lookupOffices.filter(
      (office) =>
        (!address.state || office.State === address.state) &&
        office.District === district,
    );
    const first = offices[0];
    const block =
      first?.Block ||
      uniqueValues(offices.map((office) => office.Block))[0] ||
      district;
    const postOffice =
      first?.Name || uniqueValues(offices.map((office) => office.Name))[0] || '';

    setAddress((current) => ({
      ...current,
      district,
      block,
      postOffice,
    }));
  };

  const handleBlockChange = (block: string) => {
    setAddress((current) => ({ ...current, block }));
  };

  const handleInstitutionSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!addressReady) {
      setError(
        manualAddress
          ? 'Enter a valid 6-digit PIN code and complete the institution address details.'
          : 'Enter a valid PIN code and choose the institution address from the lookup.',
      );
      return;
    }

    if (identityCheck.status === 'done' && identityCheck.nameExists) {
      if (!branchName.trim()) {
        setError('This school name already exists. Add a branch name to continue.');
        return;
      }
      if (identityCheck.branchExists) {
        setError(
          'This school name and branch are already registered. Use a different branch name.',
        );
        return;
      }
    }

    setStep(2);
  };

  const handleCreateSchool = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!registrationToken) {
      setError('Your verification has expired. Go back and verify your email again.');
      return;
    }

    if (!acceptedTerms) {
      setError('Please confirm the details and accept the terms to continue.');
      return;
    }

    setLoading(true);

    try {
      const response = await apiClient.post('/auth/register-school', {
        registrationToken,
        schoolName: schoolName.trim(),
        branchName: branchName.trim() || undefined,
        adminFullName: adminFullName.trim(),
        email: verifiedEmail,
        phone: phone.trim() || undefined,
        addressLine1: address.addressLine.trim(),
        addressLine2: address.postOffice,
        city: address.district,
        district: address.district,
        block: address.block,
        state: address.state,
        postalCode: address.postalCode,
        country: 'India',
        acceptTerms: true,
      });

      const { accessToken, csrfToken, user, school } = response.data.data;
      setAuth({ accessToken, csrfToken, user, school });
      setStep(3);
    } catch (err: unknown) {
      setError(readApiError(err, 'Registration failed. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const goBack = () => {
    setError(null);
    setStep((current) => Math.max(0, current - 1));
  };

  const primaryBusy =
    step === 0
      ? otpSent
        ? verifyingCode
        : sendingCode
      : step === 1
        ? addressLookup.status === 'loading' || identityBusy || identityBlocked
        : step === 2
          ? loading
          : false;

  const primaryLabel =
    step === 0
      ? otpSent
        ? 'Verify code'
        : 'Send code'
      : step === 2
        ? 'Verify & submit'
        : 'Continue';

  const primaryLoadingLabel =
    step === 0
      ? otpSent
        ? 'Verifying...'
        : 'Sending code...'
      : step === 1
        ? identityBusy
          ? 'Checking school name...'
          : 'Checking PIN...'
        : step === 2
          ? 'Creating school...'
          : 'Please wait...';

  const footer = isComplete ? (
    <button
      type="button"
      onClick={() => navigate('/schooladmin')}
      className="group inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#0D9488] px-5 text-sm font-semibold text-white shadow-[0_12px_24px_-14px_rgba(15,118,110,0.7)] transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-14px_rgba(15,118,110,0.8)] active:translate-y-0 sm:w-auto"
    >
      Open workspace
      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
    </button>
  ) : (
    <>
      <button
        type="button"
        onClick={step > 0 ? goBack : handleClose}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#334155] transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC] sm:w-auto"
      >
        {step > 0 ? (
          <>
            <ArrowLeft className="h-4 w-4" />
            Back
          </>
        ) : (
          'Cancel'
        )}
      </button>

      {step === 0 && isGoogle ? (
        <button
          type="button"
          onClick={() => {
            setVerifyMethod('email');
            setError(null);
          }}
          className="group inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#0D9488] px-5 text-sm font-semibold text-white shadow-[0_12px_24px_-14px_rgba(15,118,110,0.7)] transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-14px_rgba(15,118,110,0.8)] active:translate-y-0 sm:w-auto"
        >
          Use email code
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      ) : (
        <button
          type="submit"
          form={FORM_IDS[step]}
          disabled={primaryBusy}
          className="group inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#0D9488] px-5 text-sm font-semibold text-white shadow-[0_12px_24px_-14px_rgba(15,118,110,0.7)] transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-14px_rgba(15,118,110,0.8)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 sm:w-auto"
        >
          {primaryBusy ? (
            <>
              <Spinner className="h-4 w-4" />
              {primaryLoadingLabel}
            </>
          ) : (
            <>
              {primaryLabel}
              {step === 2 ? (
                <ShieldCheck className="h-4 w-4" />
              ) : (
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              )}
            </>
          )}
        </button>
      )}
    </>
  );

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="md"
      icon={
        isComplete ? (
          <CheckCircle2 className="h-5 w-5" />
        ) : (
          <Building2 className="h-5 w-5" />
        )
      }
      title={isComplete ? 'School created' : 'Register Institution'}
      description={
        isComplete
          ? 'Your academic workspace is ready to use.'
          : 'Verify your email, then create the school workspace in one transaction.'
      }
      footer={footer}
    >
      <StepIn>
        {!isComplete && (
          <div className="mb-6 flex items-center gap-2">
            {STEPS.map(({ label, icon: Icon }, index) => {
              const complete = step > index;
              const active = step === index;

              return (
                <Fragment key={label}>
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full border text-[11px] font-bold transition-all ${
                        complete
                          ? 'border-[#0F766E] bg-[#0F766E] text-white'
                          : active
                            ? 'border-[#0F766E] bg-white text-[#0F766E] ring-4 ring-teal-50'
                            : 'border-[#E2E8F0] bg-white text-[#94A3B8]'
                      }`}
                    >
                      {complete ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Icon className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span
                      className={`hidden text-[11px] font-semibold sm:block ${
                        active || complete ? 'text-[#0F172A]' : 'text-[#94A3B8]'
                      }`}
                    >
                      {label}
                    </span>
                  </div>
                  {index < STEPS.length - 1 && (
                    <span
                      className={`h-px flex-1 ${
                        step > index ? 'bg-[#0F766E]' : 'bg-[#E2E8F0]'
                      }`}
                    />
                  )}
                </Fragment>
              );
            })}
          </div>
        )}

        {step > 0 && step < 3 && verificationMethod && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 px-3.5 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-emerald-600 shadow-sm">
              {verifiedPicture ? (
                <img
                  src={verifiedPicture}
                  alt=""
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <BadgeCheck className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#0F172A]">
                {verifiedEmail}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-emerald-700/80">
                Verified with {methodLabel}
                {verifiedName ? ` · ${verifiedName}` : ''}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-emerald-700">
              Verified
            </span>
          </div>
        )}

        {error && (
          <div className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === 0 && (
          <StepIn className="space-y-4">
            <StepHeading
              eyebrow="Step 1"
              title="Verify your email"
              description="Prove this email belongs to you. No school or account is created until the final step."
            />

            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1.5">
              <button
                type="button"
                onClick={() => {
                  setVerifyMethod('email');
                  setError(null);
                  googleVerify.clearError();
                }}
                className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-all ${
                  !isGoogle
                    ? 'bg-white text-[#0F766E] shadow-sm ring-1 ring-[#0F766E]/15'
                    : 'text-[#64748B] hover:bg-white/70 hover:text-[#334155]'
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                Email code
              </button>
              <button
                type="button"
                onClick={() => {
                  setVerifyMethod('google');
                  setError(null);
                  googleVerify.clearError();
                }}
                className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-all ${
                  isGoogle
                    ? 'bg-white text-[#0F766E] shadow-sm ring-1 ring-[#0F766E]/15'
                    : 'text-[#64748B] hover:bg-white/70 hover:text-[#334155]'
                }`}
              >
                <svg width="14" height="14" viewBox="0 0 48 48" aria-hidden>
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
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
                Google
              </button>
            </div>

            {!isGoogle ? (
              !otpSent ? (
                <StepInForm
                  id={FORM_IDS[0]}
                  onSubmit={handleEmailSubmit}
                  className="space-y-4"
                >
                  <Field label="Work Email Address" htmlFor="registrationEmail" required>
                    <IconInput
                      icon={Mail}
                      id="registrationEmail"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="principal@school.org"
                      autoFocus
                    />
                  </Field>
                  <Note>
                    We will send a 6-digit code. This step only verifies ownership of the
                    email; the school and admin account are created after the final step.
                  </Note>
                </StepInForm>
              ) : (
                <StepInForm
                  id={FORM_IDS[0]}
                  onSubmit={handleEmailSubmit}
                  className="space-y-4"
                >
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-[#0F766E]">
                        <Mail className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F172A]">
                          Code sent to {email}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B]">
                          Enter the 6-digit code from your inbox. It expires in 10 minutes.
                        </p>
                      </div>
                    </div>

                    <div className="mt-4">
                      <Field label="6-digit verification code" htmlFor="registrationOtp" required>
                        <TextInput
                          id="registrationOtp"
                          inputMode="numeric"
                          pattern="[0-9]{6}"
                          minLength={6}
                          maxLength={6}
                          autoComplete="one-time-code"
                          value={otp}
                          onChange={(event) => setOtp(sanitizeOtpCode(event.target.value))}
                          onPaste={(event) => {
                            const pasted = extractOtpFromClipboard(
                              event.clipboardData.getData('text'),
                            );
                            if (!pasted) return;
                            event.preventDefault();
                            setOtp(pasted);
                          }}
                          placeholder="000000"
                          className="bg-[#F8FAFC] text-center text-lg font-semibold tracking-[0.45em]"
                          autoFocus
                        />
                        <div className="mt-2 flex items-center justify-between gap-3">
                          <span className="text-[10px] leading-relaxed text-[#94A3B8]">
                            Pasted text is cleaned to six digits automatically.
                          </span>
                          <button
                            type="button"
                            onClick={() => void handlePasteOtp()}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[10px] font-semibold text-[#0F766E] transition-colors hover:border-[#0F766E]/40 hover:bg-[#F0FDFA]"
                          >
                            <ClipboardPaste className="h-3.5 w-3.5" />
                            Paste code
                          </button>
                        </div>
                      </Field>
                    </div>

                    {devCode && (
                      <button
                        type="button"
                        onClick={() => {
                          if (devCode) setOtp(devCode);
                        }}
                        className="mt-3 flex w-full items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-left text-[11px] text-amber-800 transition-colors hover:border-amber-300 hover:bg-amber-100"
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

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => void sendCode()}
                        disabled={resendIn > 0 || sendingCode}
                        className="text-[11px] font-semibold text-[#0F766E] transition-colors hover:text-[#115E59] disabled:cursor-not-allowed disabled:text-[#94A3B8]"
                      >
                        {sendingCode
                          ? 'Sending...'
                          : resendIn > 0
                            ? `Resend in ${resendIn}s`
                            : 'Resend code'}
                      </button>
                      <button
                        type="button"
                        onClick={resetEmailChallenge}
                        className="text-[11px] font-semibold text-[#64748B] transition-colors hover:text-[#334155]"
                      >
                        Change email
                      </button>
                    </div>
                  </div>
                  <Note>
                    Nothing is saved yet. After verification, you will name the school and
                    create the admin account in the next steps.
                  </Note>
                </StepInForm>
              )
            ) : (
              <StepIn className="space-y-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F1F5F9] text-[#64748B]">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <p className="mt-4 text-sm font-semibold text-[#0F172A]">
                    Verify with Google
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#64748B]">
                    We will use your verified Google email and name. No account is created
                    until you finish the final step.
                  </p>
                  <div className="mt-4">
                    <GoogleAuthButton
                      onToken={googleVerify.submit}
                      onError={googleVerify.reportError}
                      label="Verify with Google"
                      loadingLabel="Verifying with Google..."
                    />
                  </div>
                  {googleVerify.error && (
                    <div className="mx-auto mt-3 flex max-w-sm items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-left text-xs text-rose-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{googleVerify.error}</span>
                    </div>
                  )}
                  {!import.meta.env.VITE_GOOGLE_CLIENT_ID && (
                    <p className="mt-3 text-[11px] leading-relaxed text-amber-700">
                      Google sign-in is not configured in this environment. Use the email
                      code option instead.
                    </p>
                  )}
                </div>
                <Note>
                  Your Google password is never shared with MarksMint. We only receive your
                  verified email, name and profile picture.
                </Note>
              </StepIn>
            )}
          </StepIn>
        )}

        {step === 1 && (
          <StepInForm
            id={FORM_IDS[1]}
            onSubmit={handleInstitutionSubmit}
            className="space-y-4"
          >
            <StepHeading
              eyebrow="Step 2"
              title="Institution details"
              description="Name your school and confirm its address. State, district and block come directly from the PIN lookup."
            />

            <Field
              label="School / Institution Name"
              htmlFor="registrationSchoolName"
              required
              hint={
                identityCheck.status === 'checking'
                  ? 'Checking school name availability…'
                  : identityCheck.status === 'error'
                    ? 'Could not check availability right now. The server will confirm on submit.'
                    : undefined
              }
            >
              <IconInput
                icon={Building2}
                id="registrationSchoolName"
                type="text"
                required
                minLength={2}
                maxLength={160}
                value={schoolName}
                onChange={(event) => setSchoolName(event.target.value)}
                placeholder="Greenwood High Academy"
                autoFocus
              />
              {nameTaken ? (
                <p className="mt-1.5 flex items-start gap-1.5 text-[11px] font-medium text-amber-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  This school name is already registered. Add a branch name to distinguish your school.
                </p>
              ) : null}
            </Field>

            <Field
              label="Branch Name"
              htmlFor="registrationBranchName"
              required={nameTaken}
              error={
                branchTaken
                  ? 'This branch is already registered for this school name.'
                  : undefined
              }
              hint={
                nameTaken
                  ? 'Required because this school name already exists.'
                  : 'Optional. Add one if another school already uses this name.'
              }
            >
              <IconInput
                icon={GitBranch}
                id="registrationBranchName"
                type="text"
                required={nameTaken}
                maxLength={120}
                value={branchName}
                onChange={(event) => setBranchName(event.target.value)}
                placeholder="Main Branch, Balurghat Branch…"
              />
              {nameTaken && branchName.trim() && !branchTaken && identityCheck.status === 'done' ? (
                <p className="mt-1.5 flex items-start gap-1.5 text-[11px] font-medium text-emerald-700">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  This branch name is available for {schoolName.trim()}.
                </p>
              ) : null}
            </Field>

            <div className="border-t border-[#E2E8F0] pt-4">
              <div className="mb-3 flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-[#0F766E]">
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">Institution address</p>
                  <p className="text-[11px] text-[#64748B]">
                    Enter the PIN once. Locations are selected from India Post data.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="PIN Code" htmlFor="registrationPincode" required>
                  <IconInput
                    icon={MapPin}
                    id="registrationPincode"
                    type="text"
                    required
                    inputMode="numeric"
                    minLength={6}
                    maxLength={6}
                    pattern="[0-9]{6}"
                    value={address.postalCode}
                    onChange={(event) => void handlePincodeChange(event.target.value)}
                    placeholder="700001"
                  />
                </Field>

                <Field
                  label="Nearest Post Office"
                  htmlFor="registrationPostOffice"
                  required
                  hint="Loaded from the PIN code."
                >
                  <SelectInput
                    id="registrationPostOffice"
                    required
                    value={address.postOffice}
                    onChange={(event) => handlePostOfficeChange(event.target.value)}
                    disabled={addressLookup.status !== 'success'}
                  >
                    <option value="">
                      {addressLookup.status === 'loading'
                        ? 'Loading post offices...'
                        : 'Select post office'}
                    </option>
                    {postOfficeOptions.map((office) => (
                      <option key={office} value={office}>
                        {office}
                      </option>
                    ))}
                  </SelectInput>
                </Field>

                <Field
                  className="sm:col-span-2"
                  label="Address Line"
                  htmlFor="registrationAddressLine"
                  required
                  hint="Building, street or area."
                >
                  <IconInput
                    icon={MapPin}
                    id="registrationAddressLine"
                    type="text"
                    required
                    minLength={2}
                    maxLength={200}
                    value={address.addressLine}
                    onChange={(event) =>
                      setAddress((current) => ({
                        ...current,
                        addressLine: event.target.value,
                      }))
                    }
                    placeholder="Building name, street, area"
                  />
                </Field>

                <Field
                  label="State"
                  htmlFor="registrationState"
                  required
                  hint="Choose from the PIN lookup."
                >
                  <SelectInput
                    id="registrationState"
                    required
                    value={address.state}
                    onChange={(event) => handleStateChange(event.target.value)}
                    disabled={addressLookup.status !== 'success'}
                  >
                    <option value="">
                      {addressLookup.status === 'loading' ? 'Loading...' : 'Select state'}
                    </option>
                    {stateOptions.map((state) => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}
                  </SelectInput>
                </Field>

                <Field
                  label="District"
                  htmlFor="registrationDistrict"
                  required
                  hint="Choose from the PIN lookup."
                >
                  <SelectInput
                    id="registrationDistrict"
                    required
                    value={address.district}
                    onChange={(event) => handleDistrictChange(event.target.value)}
                    disabled={addressLookup.status !== 'success'}
                  >
                    <option value="">
                      {addressLookup.status === 'loading' ? 'Loading...' : 'Select district'}
                    </option>
                    {districtOptions.map((district) => (
                      <option key={district} value={district}>
                        {district}
                      </option>
                    ))}
                  </SelectInput>
                </Field>

                <Field
                  className="sm:col-span-2"
                  label="Block"
                  htmlFor="registrationBlock"
                  required
                  hint="Choose from the PIN lookup."
                >
                  <SelectInput
                    id="registrationBlock"
                    required
                    value={address.block}
                    onChange={(event) => handleBlockChange(event.target.value)}
                    disabled={addressLookup.status !== 'success'}
                  >
                    <option value="">
                      {addressLookup.status === 'loading' ? 'Loading...' : 'Select block'}
                    </option>
                    {blockOptions.map((block) => (
                      <option key={block} value={block}>
                        {block}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
              </div>

              {addressLookup.status === 'loading' && (
                <p className="mt-3 flex items-center gap-2 text-[11px] font-medium text-[#0F766E]">
                  <Spinner className="h-3.5 w-3.5" />
                  Fetching post offices for {address.postalCode}...
                </p>
              )}

              {addressLookup.status === 'error' && (
                <p className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {addressLookup.message}
                </p>
              )}

              {addressLookup.status === 'success' && (
                <p className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-700">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Address loaded. Choose the correct post office and block.
                </p>
              )}
            </div>

            <Note icon={Sparkles}>
              A public results page will be created automatically from your school name.
              You can customise branding and academic settings later.
            </Note>
          </StepInForm>
        )}

        {step === 2 && (
          <StepInForm
            id={FORM_IDS[2]}
            onSubmit={handleCreateSchool}
            className="space-y-4"
          >
            <StepHeading
              eyebrow="Step 3"
              title="Administrator account"
              description="Create the owner account for your school. The school, address and defaults are written in one transaction when you submit."
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                className="sm:col-span-2"
                label="Administrator Full Name"
                htmlFor="registrationAdminName"
                required
              >
                <IconInput
                  icon={UserRound}
                  id="registrationAdminName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  autoComplete="name"
                  value={adminFullName}
                  onChange={(event) => setAdminFullName(event.target.value)}
                  placeholder="Dr. Rajesh Sharma"
                  autoFocus
                />
              </Field>

              <Field
                label="Verified Email"
                htmlFor="registrationVerifiedEmail"
                hint="This address was verified in step 1."
              >
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <TextInput
                    id="registrationVerifiedEmail"
                    type="email"
                    value={verifiedEmail}
                    disabled
                    readOnly
                    className="cursor-not-allowed bg-[#F8FAFC] pl-10 pr-10 text-[#64748B]"
                  />
                  <CheckCircle2 className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600" />
                </div>
              </Field>

              <Field label="Phone Number" htmlFor="registrationPhone" hint="Optional">
                <IconInput
                  icon={Phone}
                  id="registrationPhone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="+91 98765 43210"
                />
              </Field>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#64748B]">
                Review
              </p>
              <dl className="mt-2.5 grid gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                    Institution
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[#0F172A]">
                    {schoolName || '—'}
                    {branchName.trim() ? (
                      <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-[#C7D2FE] bg-gradient-to-r from-[#EDE9FE] to-[#DBEAFE] px-2 py-[2px] align-middle text-[10px] font-semibold text-[#312E81]">
                        <GitBranch className="h-3 w-3" strokeWidth={2.2} />
                        {branchName.trim()}
                      </span>
                    ) : null}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                    Administrator
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[#0F172A]">
                    {adminFullName || '—'}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                    Address
                  </dt>
                  <dd className="mt-0.5 leading-relaxed text-[#334155]">
                    {address.addressLine || '—'}
                    {address.postOffice ? `, ${address.postOffice}` : ''}
                    {address.block ? `, ${address.block}` : ''}
                    {address.district ? `, ${address.district}` : ''}
                    {address.state ? `, ${address.state}` : ''}
                    {address.postalCode ? ` — ${address.postalCode}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                    Email
                  </dt>
                  <dd className="mt-0.5 font-semibold text-[#0F172A]">
                    {verifiedEmail || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                    Verification
                  </dt>
                  <dd className="mt-0.5 font-semibold capitalize text-[#0F172A]">
                    {methodLabel}
                  </dd>
                </div>
              </dl>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-3 text-xs leading-relaxed text-[#64748B] transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC]">
              <input
                type="checkbox"
                required
                checked={acceptedTerms}
                onChange={(event) => setAcceptedTerms(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#CBD5E1] accent-[#0F766E]"
              />
              <span>
                I confirm these details are correct and agree to MarksMint&apos;s{' '}
                <Link
                  to="/terms"
                  onClick={(event) => event.stopPropagation()}
                  className="font-semibold text-[#0F766E] underline underline-offset-2 hover:text-[#115E59]"
                >
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link
                  to="/privacy"
                  onClick={(event) => event.stopPropagation()}
                  className="font-semibold text-[#0F766E] underline underline-offset-2 hover:text-[#115E59]"
                >
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
          </StepInForm>
        )}

        {isComplete && (
          <StepIn className="py-4 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
              <CheckCircle2 className="h-8 w-8" />
            </span>
            <h3 className="mt-5 text-xl font-semibold tracking-[-0.02em] text-[#0F172A]">
              {schoolName} is ready
            </h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#64748B]">
              Your admin workspace has been created for{' '}
              <span className="font-semibold text-[#334155]">{verifiedEmail}</span>. Add
              classes, add teachers and start recording results.
            </p>

            <div className="mx-auto mt-5 max-w-sm space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-left">
              {[
                'School tenant and admin account created',
                'Default academic structure prepared',
                'Public results portal ready to configure',
              ].map((item) => (
                <div key={item} className="flex items-start gap-2 text-xs text-[#475569]">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </StepIn>
        )}
      </StepIn>
    </Modal>
  );
};
