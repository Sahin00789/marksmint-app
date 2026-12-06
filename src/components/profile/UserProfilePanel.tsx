import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Info,
  MapPin,
  Pencil,
  PenLine,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuthStore } from '../../stores/auth.store.js';
import { authApi } from '../../services/endpoints/auth.api.js';
import type { UserProfilePatch } from '../../types/profile.js';
import { Field, SelectInput, TextInput } from '../ui/Form.js';
import { Button } from '../ui/Button.js';
import { Modal } from '../ui/Modal.js';
import { ErrorBanner } from '../ui/Feedback.js';
import { Spinner } from '../motion/Spinner.js';
import { lookupPostalCode, type PostOffice } from '../../utils/postalApi.js';
import { initials } from '../../utils/initials.js';
import {
  ALLOWED_IMAGE_TYPES,
  PROFILE_IMAGE_LIMIT,
  processImageForUpload,
} from '../../utils/image-upload.js';

interface FormState {
  fullName: string;
  phone: string;
  designation: string;
  qualification: string;
  postalCode: string;
  state: string;
  district: string;
  block: string;
  postOffice: string;
  photoDataUrl: string | null;
  signatureDataUrl: string | null;
}

interface PostalLookupState {
  status: 'idle' | 'loading' | 'success' | 'error';
  offices: PostOffice[];
  message?: string;
}

function roleLabel(role?: string) {
  return role === 'SCHOOL_ADMIN' ? 'School administrator' : 'Teacher';
}

/** The address column stores the structured selection as one readable string. */
function parseAddress(address: string | null) {
  const parts = (address ?? '').split('|').map((part) => part.trim());
  if (parts.length !== 5) {
    return { postalCode: '', state: '', district: '', block: '', postOffice: '' };
  }
  const [postOffice, block, district, state, postalCode] = parts;
  return { postalCode, state, district, block, postOffice };
}

function composeAddress(form: FormState): string | null {
  const { postOffice, block, district, state, postalCode } = form;
  if (!postalCode && !postOffice && !block && !district && !state) return null;
  return [postOffice, block, district, state, postalCode].join(' | ');
}

function readImage(file: File): Promise<string> {
  return processImageForUpload(file, PROFILE_IMAGE_LIMIT);
}

function unique(values: Array<string | null>): string[] {
  return Array.from(new Set(values.filter((value): value is string => Boolean(value))));
}

export function UserProfilePanel({ onManageDevices }: { onManageDevices?: () => void }) {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);
  const lookupSequence = useRef(0);

  const toForm = (): FormState => ({
    fullName: user?.fullName ?? '',
    phone: user?.phone ?? '',
    designation: user?.designation ?? '',
    qualification: user?.qualification ?? '',
    ...parseAddress(user?.address ?? null),
    photoDataUrl: user?.photoDataUrl ?? null,
    signatureDataUrl: user?.signatureDataUrl ?? null,
  });

  const [form, setForm] = useState<FormState>(toForm);
  const [saved, setSaved] = useState<FormState>(toForm);
  const [localError, setLocalError] = useState<string | null>(null);
  const [busyField, setBusyField] = useState<'photo' | 'signature' | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [postalLookup, setPostalLookup] = useState<PostalLookupState>({
    status: 'idle',
    offices: [],
  });

  const fetchPostalOffices = async (pincode: string) => {
    const sequence = ++lookupSequence.current;
    setPostalLookup({ status: 'loading', offices: [] });
    const result = await lookupPostalCode(pincode);
    if (sequence !== lookupSequence.current) return;
    setPostalLookup({
      status: result.success ? 'success' : 'error',
      offices: result.offices,
      message: result.message,
    });
  };

  useEffect(() => {
    if (!user) return;
    const next = toForm();
    setForm(next);
    setSaved(next);
    if (next.postalCode) {
      void fetchPostalOffices(next.postalCode);
    } else {
      setPostalLookup({ status: 'idle', offices: [] });
    }
    // Re-sync whenever the signed-in user record changes (including after save).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const mutation = useMutation({
    mutationFn: authApi.updateProfile,
    meta: { toast: { success: 'Profile saved.', error: 'Could not save profile.' } },
    onSuccess: (updated) => {
      setUser(updated);
      const next: FormState = {
        fullName: updated.fullName ?? '',
        phone: updated.phone ?? '',
        designation: updated.designation ?? '',
        qualification: updated.qualification ?? '',
        ...parseAddress(updated.address ?? null),
        photoDataUrl: updated.photoDataUrl ?? null,
        signatureDataUrl: updated.signatureDataUrl ?? null,
      };
      setForm(next);
      setSaved(next);
      setLocalError(null);
      setDetailsModalOpen(false);
    },
  });

  const mediaDirty =
    form.photoDataUrl !== saved.photoDataUrl || form.signatureDataUrl !== saved.signatureDataUrl;
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setLocalError(null);
  };

  const stateOptions = unique(postalLookup.offices.map((office) => office.State));
  const districtOptions = unique(
    postalLookup.offices.filter((office) => office.State === form.state).map((office) => office.District),
  );
  const blockOptions = unique(
    postalLookup.offices
      .filter((office) => office.State === form.state && office.District === form.district)
      .map((office) => office.Block),
  );
  const postOfficeOptions = unique(
    postalLookup.offices
      .filter(
        (office) =>
          office.State === form.state &&
          office.District === form.district &&
          office.Block === form.block,
      )
      .map((office) => office.Name),
  );

  const onPincodeChange = async (raw: string) => {
    const pincode = raw.replace(/\D/g, '').slice(0, 6);
    setForm((prev) => ({
      ...prev,
      postalCode: pincode,
      state: '',
      district: '',
      block: '',
      postOffice: '',
    }));
    setLocalError(null);

    if (!/^\d{6}$/.test(pincode)) {
      lookupSequence.current += 1;
      setPostalLookup({ status: 'idle', offices: [] });
      return;
    }

    void fetchPostalOffices(pincode);
  };

  const onPickImage = async (
    event: ChangeEvent<HTMLInputElement>,
    field: 'photoDataUrl' | 'signatureDataUrl',
    busy: 'photo' | 'signature',
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setBusyField(busy);
    setLocalError(null);
    try {
      set(field, await readImage(file));
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Could not read that image.');
    } finally {
      setBusyField(null);
    }
  };

  const save = () => {
    setLocalError(null);
    mutation.reset();
    const payload: UserProfilePatch = {
      fullName: form.fullName.trim(),
      phone: form.phone.trim() === '' ? null : form.phone.trim(),
      designation: form.designation.trim() === '' ? null : form.designation.trim(),
      qualification: form.qualification.trim() === '' ? null : form.qualification.trim(),
      address: composeAddress(form),
    };
    // Only send an image when it changed; saved Cloudinary URLs should not be
    // uploaded again or sent back to the server as a data URL.
    if (form.photoDataUrl !== saved.photoDataUrl) {
      payload.photoDataUrl = form.photoDataUrl;
    }
    if (form.signatureDataUrl !== saved.signatureDataUrl) {
      payload.signatureDataUrl = form.signatureDataUrl;
    }
    if (payload.fullName.length < 2) {
      setLocalError('Enter a name of at least 2 characters.');
      return;
    }
    if (form.postalCode && !/^\d{6}$/.test(form.postalCode)) {
      setLocalError('Enter a valid 6-digit PIN code.');
      return;
    }
    if (form.postalCode && postalLookup.status === 'error') {
      setLocalError(postalLookup.message ?? 'Enter a valid PIN code from India Post.');
      return;
    }
    if (form.postalCode && (!form.state || !form.district || !form.block || !form.postOffice)) {
      setLocalError('Choose the state, district, block and nearest post office for this PIN.');
      return;
    }
    mutation.mutate(payload);
  };

  const openDetailsModal = () => {
    setLocalError(null);
    mutation.reset();
    setDetailsModalOpen(true);
  };

  const closeDetailsModal = () => {
    setForm((prev) => ({
      ...prev,
      fullName: saved.fullName,
      phone: saved.phone,
      designation: saved.designation,
      qualification: saved.qualification,
      postalCode: saved.postalCode,
      state: saved.state,
      district: saved.district,
      block: saved.block,
      postOffice: saved.postOffice,
    }));
    setLocalError(null);
    mutation.reset();
    setDetailsModalOpen(false);
    if (saved.postalCode) {
      void fetchPostalOffices(saved.postalCode);
    } else {
      setPostalLookup({ status: 'idle', offices: [] });
    }
  };

  const imageTile = (
    kind: 'photo' | 'signature',
    label: string,
    hint: string,
    value: string | null,
  ) => {
    const isPhoto = kind === 'photo';
    const Icon = isPhoto ? Camera : PenLine;

    return (
      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 sm:p-3">
        <div className="mb-2 flex items-center gap-2 sm:mb-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#0F766E] shadow-2xs">
            <Icon size={14} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#0F172A]">{label}</p>
            <p className="truncate text-[10px] text-[#64748B]">{hint}</p>
          </div>
        </div>

        {isPhoto ? (
          <button
            type="button"
            onClick={() => setPhotoModalOpen(true)}
            className="group relative flex h-24 w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-[#CBD5E1] bg-white transition hover:border-[#0F766E] hover:bg-teal-50/30 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 sm:h-28"
            aria-label="View or change photo"
            title="Click to view or change photo"
          >
            {value ? (
              <img src={value} alt={`${label} preview`} className="h-full w-full object-contain" />
            ) : (
              <ImagePlus size={22} className="text-[#A9B6C8]" />
            )}
            <span className="pointer-events-none absolute inset-x-2 bottom-2 rounded-md bg-slate-900/65 px-2 py-1 text-[10px] font-semibold text-white opacity-0 transition group-hover:opacity-100">
              Click to view / upload
            </span>
          </button>
        ) : (
          <div className="flex h-16 items-center justify-center overflow-hidden rounded-lg border border-dashed border-[#CBD5E1] bg-white sm:h-20">
            {value ? (
              <img src={value} alt={`${label} preview`} className="h-full w-full object-contain" />
            ) : (
              <ImagePlus size={22} className="text-[#A9B6C8]" />
            )}
          </div>
        )}

        <div className="mt-2 flex items-center gap-2 sm:mt-2.5">
          <input
            ref={isPhoto ? photoInputRef : signatureInputRef}
            type="file"
            accept={ALLOWED_IMAGE_TYPES.join(',')}
            className="hidden"
            onChange={(event) =>
              void onPickImage(event, isPhoto ? 'photoDataUrl' : 'signatureDataUrl', kind)
            }
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={busyField === kind}
            onClick={() => (isPhoto ? photoInputRef : signatureInputRef).current?.click()}
          >
            {value ? 'Replace' : 'Upload'}
          </Button>
          {value && (
            <button
              type="button"
              onClick={() => set(isPhoto ? 'photoDataUrl' : 'signatureDataUrl', null)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50"
            >
              <Trash2 size={12} />
              Remove
            </button>
          )}
        </div>
      </div>
    );
  };

  const isTeacher = user?.role === 'TEACHER';
  const displayValue = (value: string | null | undefined, fallback = '—') =>
    value && value.trim().length > 0 ? value : fallback;
  const addressDisplay = [saved.postOffice, saved.block, saved.district, saved.state, saved.postalCode]
    .filter((part) => part && part.trim().length > 0)
    .join(', ');

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xs sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2.5 border-b border-[#EEF2F6] pb-3 sm:mb-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#E2E2FD] text-sm font-black text-[#4f46e5] sm:h-14 sm:w-14 sm:rounded-2xl sm:text-base">
              {saved.photoDataUrl ? (
                <img
                  src={saved.photoDataUrl}
                  alt="Profile photo"
                  className="h-full w-full object-cover"
                />
              ) : (
                initials(saved.fullName || 'User')
              )}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[#0F172A] sm:text-base">
                {displayValue(saved.fullName)}
              </p>
              <p className="truncate text-[11px] text-[#64748B] sm:text-xs">
                {displayValue(user?.email)}
              </p>
              <span className="mt-1 inline-flex rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#475569]">
                {roleLabel(user?.role)}
              </span>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="shrink-0"
            onClick={openDetailsModal}
          >
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 sm:px-3.5 sm:py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
              Designation
            </p>
            <p className="mt-0.5 text-[13px] font-medium text-[#0F172A] sm:mt-1 sm:text-sm">
              {displayValue(saved.designation)}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 sm:px-3.5 sm:py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
              Phone
            </p>
            <p className="mt-0.5 text-[13px] font-medium text-[#0F172A] sm:mt-1 sm:text-sm">
              {displayValue(saved.phone)}
            </p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 sm:col-span-2 sm:px-3.5 sm:py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
              Qualification
            </p>
            <p className="mt-0.5 text-[13px] font-medium text-[#0F172A] sm:mt-1 sm:text-sm">
              {displayValue(saved.qualification)}
            </p>
          </div>
          {isTeacher && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 sm:col-span-2 sm:px-3.5 sm:py-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                Teacher code
              </p>
              <p className="mt-0.5 text-[13px] font-medium text-[#0F172A] sm:mt-1 sm:text-sm">
                {displayValue(user?.teacherCode)}
              </p>
            </div>
          )}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 sm:col-span-2 sm:px-3.5 sm:py-3">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
              <MapPin className="h-3.5 w-3.5" /> Address
            </p>
            <p className="mt-0.5 text-[13px] font-medium text-[#0F172A] sm:mt-1 sm:text-sm">
              {addressDisplay || '—'}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-[11px] text-[#64748B] sm:mt-4 sm:px-3.5 sm:py-3 sm:text-xs">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
          <p>
            Email and role are managed by your school administrator. Contact them if either needs
            to change.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xs sm:p-5">
        <div className="mb-3 flex items-center gap-2.5 border-b border-[#EEF2F6] pb-3 sm:mb-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
            <Camera className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">Photo &amp; signature</h2>
            <p className="text-[11px] text-[#64748B]">
              Used on admit cards, marksheets and ID cards. PNG, JPEG or WebP; large images are
              compressed automatically and stored on Cloudinary.
            </p>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
          {imageTile('photo', 'Passport photo', 'A clear head-and-shoulders image.', form.photoDataUrl)}
          {imageTile('signature', 'Signature', 'Sign on white paper and scan or photograph it.', form.signatureDataUrl)}
        </div>

        {!detailsModalOpen && localError && (
          <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800">
            {localError}
          </div>
        )}
        {!detailsModalOpen && mutation.isError && (
          <div className="mt-4">
            <ErrorBanner error={mutation.error} title="Could not save your profile" />
          </div>
        )}

        {mediaDirty && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
            <span className="text-[11px] font-medium text-[#64748B]">Unsaved photo/signature changes</span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={mutation.isPending}
                onClick={() => {
                  setForm((prev) => ({
                    ...prev,
                    photoDataUrl: saved.photoDataUrl,
                    signatureDataUrl: saved.signatureDataUrl,
                  }));
                  setLocalError(null);
                  mutation.reset();
                }}
              >
                Discard
              </Button>
              <Button type="button" size="sm" loading={mutation.isPending && !detailsModalOpen} onClick={save}>
                Save changes
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#475569]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#0F172A]">Account security</h2>
              <p className="text-[11px] text-[#64748B]">
                Review devices signed in to your account and sign out anything you don&apos;t
                recognise.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full sm:w-auto"
            onClick={onManageDevices}
          >
            <ShieldCheck className="h-3.5 w-3.5" /> Logged-in devices
          </Button>
        </div>
      </div>

      <Modal
        open={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        title="Profile photo"
        description="View, upload, or change your passport photo."
        icon={<Camera className="h-5 w-5" />}
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex h-64 items-center justify-center overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
            {form.photoDataUrl ? (
              <img
                src={form.photoDataUrl}
                alt="Profile photo"
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-[#94A3B8]">
                <ImagePlus className="h-10 w-10" />
                <p className="text-xs font-medium">No photo uploaded</p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              loading={busyField === 'photo'}
              onClick={() => photoInputRef.current?.click()}
            >
              {form.photoDataUrl ? 'Upload / Change' : 'Upload photo'}
            </Button>
            {form.photoDataUrl && (
              <Button
                type="button"
                variant="danger"
                onClick={() => {
                  set('photoDataUrl', null);
                  setPhotoModalOpen(false);
                }}
              >
                <Trash2 className="h-4 w-4" /> Remove
              </Button>
            )}
          </div>
          <p className="text-[11px] text-[#64748B]">
            PNG, JPEG or WebP. Large images are compressed automatically. Save changes in the
            Photo &amp; signature section to keep your updates.
          </p>
        </div>
      </Modal>

      <Modal
        open={detailsModalOpen}
        onClose={closeDetailsModal}
        title="Edit personal details"
        description="Update your identity, contact information, and address."
        icon={<Pencil className="h-5 w-5" />}
        size="lg"
        footer={
          <>
            <Button type="button" variant="secondary" disabled={mutation.isPending} onClick={closeDetailsModal}>
              Cancel
            </Button>
            <Button type="button" loading={mutation.isPending} onClick={save}>
              Save details
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          {localError && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800">
              {localError}
            </div>
          )}
          {mutation.isError && <ErrorBanner error={mutation.error} title="Could not save your profile" />}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name" htmlFor="profile-full-name" required className="sm:col-span-2">
              <TextInput
                id="profile-full-name"
                value={form.fullName}
                onChange={(event) => set('fullName', event.target.value)}
              />
            </Field>

            <Field label="Designation" htmlFor="profile-designation" hint="Shown on marksheets and ID cards.">
              <TextInput
                id="profile-designation"
                value={form.designation}
                placeholder="e.g. Senior Teacher"
                onChange={(event) => set('designation', event.target.value)}
              />
            </Field>

            <Field label="Phone" htmlFor="profile-phone">
              <TextInput
                id="profile-phone"
                type="tel"
                inputMode="tel"
                value={form.phone}
                placeholder="Optional"
                onChange={(event) => set('phone', event.target.value)}
              />
            </Field>

            <Field label="Qualification" htmlFor="profile-qualification" className="sm:col-span-2">
              <TextInput
                id="profile-qualification"
                value={form.qualification}
                placeholder="e.g. M.Sc., B.Ed."
                onChange={(event) => set('qualification', event.target.value)}
              />
            </Field>

            <Field label="Email" htmlFor="profile-email">
              <TextInput id="profile-email" value={user?.email ?? ''} disabled readOnly />
            </Field>

            <Field label="Role" htmlFor="profile-role">
              <TextInput id="profile-role" value={roleLabel(user?.role)} disabled readOnly />
            </Field>

            {isTeacher && (
              <Field label="Teacher code" htmlFor="profile-teacher-code">
                <TextInput id="profile-teacher-code" value={user?.teacherCode ?? '—'} disabled readOnly />
              </Field>
            )}
          </div>

          <div className="border-t border-[#EEF2F6] pt-4">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-[#0F766E]">
                <MapPin className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-bold text-[#0F172A]">Address</p>
                <p className="text-[11px] text-[#64748B]">
                  Type the PIN once. State, district, block and post office come from India Post data.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="PIN code" htmlFor="profile-pincode" required>
                <TextInput
                  id="profile-pincode"
                  inputMode="numeric"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={form.postalCode}
                  placeholder="700001"
                  onChange={(event) => void onPincodeChange(event.target.value)}
                />
              </Field>

              <Field label="State" htmlFor="profile-state" required>
                <SelectInput
                  id="profile-state"
                  value={form.state}
                  disabled={postalLookup.status !== 'success' || stateOptions.length === 0}
                  onChange={(event) => {
                    setForm((prev) => ({
                      ...prev,
                      state: event.target.value,
                      district: '',
                      block: '',
                      postOffice: '',
                    }));
                    setLocalError(null);
                  }}
                >
                  <option value="">
                    {postalLookup.status === 'loading' ? 'Loading...' : 'Select state'}
                  </option>
                  {stateOptions.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </SelectInput>
              </Field>

              <Field label="District" htmlFor="profile-district" required>
                <SelectInput
                  id="profile-district"
                  value={form.district}
                  disabled={!form.state || districtOptions.length === 0}
                  onChange={(event) => {
                    setForm((prev) => ({
                      ...prev,
                      district: event.target.value,
                      block: '',
                      postOffice: '',
                    }));
                    setLocalError(null);
                  }}
                >
                  <option value="">Select district</option>
                  {districtOptions.map((district) => (
                    <option key={district} value={district}>
                      {district}
                    </option>
                  ))}
                </SelectInput>
              </Field>

              <Field label="Block" htmlFor="profile-block" required>
                <SelectInput
                  id="profile-block"
                  value={form.block}
                  disabled={!form.district || blockOptions.length === 0}
                  onChange={(event) => {
                    setForm((prev) => ({
                      ...prev,
                      block: event.target.value,
                      postOffice: '',
                    }));
                    setLocalError(null);
                  }}
                >
                  <option value="">Select block</option>
                  {blockOptions.map((block) => (
                    <option key={block} value={block}>
                      {block}
                    </option>
                  ))}
                </SelectInput>
              </Field>

              <Field
                label="Nearest post office"
                htmlFor="profile-post-office"
                required
                className="sm:col-span-2"
              >
                <SelectInput
                  id="profile-post-office"
                  value={form.postOffice}
                  disabled={!form.block || postOfficeOptions.length === 0}
                  onChange={(event) => set('postOffice', event.target.value)}
                >
                  <option value="">Select post office</option>
                  {postOfficeOptions.map((office) => (
                    <option key={office} value={office}>
                      {office}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            </div>

            {postalLookup.status === 'loading' && (
              <p className="mt-3 flex items-center gap-2 text-[11px] font-medium text-[#0F766E]">
                <Spinner className="h-3.5 w-3.5" />
                Fetching post offices for {form.postalCode}...
              </p>
            )}
            {postalLookup.status === 'error' && (
              <p className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {postalLookup.message}
              </p>
            )}
            {postalLookup.status === 'success' && stateOptions.length > 0 && (
              <p className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-700">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Address loaded. Choose the correct block and post office.
              </p>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 text-xs text-[#64748B]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
            <p>
              Email and role are managed by your school administrator. Contact them if either needs
              to change.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
