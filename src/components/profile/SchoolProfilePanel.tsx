import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, ImagePlus, Info, Pencil, Trash2 } from 'lucide-react';
import { useAuthStore } from '../../stores/auth.store.js';
import { schoolApi } from '../../services/endpoints/school.api.js';
import type { SchoolProfile, SchoolProfilePatch } from '../../types/profile.js';
import { Field, SelectInput, TextInput } from '../ui/Form.js';
import { SchoolBranchChip } from './SchoolBranchChip.js';
import { isBranchNameTooLong } from '../../utils/school-branch.js';

import { Button } from '../ui/Button.js';
import { Modal } from '../ui/Modal.js';
import { ErrorBanner, LoadingState } from '../ui/Feedback.js';
import { timezoneOptions } from '../../utils/timezones.js';

interface FormState {
  name: string;
  motto: string;
  branchName: string;
  logoDataUrl: string;
  trustName: string;
  affiliatedBoard: string;
  registrationNumber: string;
  udiseCode: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  district: string;
  block: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
  email: string;
  website: string;
  timezone: string;
}

const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_LOGO_BYTES = 512 * 1024;

const EMPTY_FORM: FormState = {
  name: '',
  motto: '',
  branchName: '',
  logoDataUrl: '',
  trustName: '',
  affiliatedBoard: '',
  registrationNumber: '',
  udiseCode: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  district: '',
  block: '',
  state: '',
  postalCode: '',
  country: '',
  phone: '',
  email: '',
  website: '',
  timezone: 'UTC',
};

function readLogo(file: File): Promise<string> {
  if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
    return Promise.reject(new Error('Choose a PNG, JPEG or WebP image.'));
  }
  if (file.size > MAX_LOGO_BYTES) {
    return Promise.reject(new Error('Choose a logo smaller than 512 KB.'));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Could not read that image. Try another file.'));
    reader.readAsDataURL(file);
  });
}

function toForm(profile: SchoolProfile): FormState {
  return {
    name: profile.name,
    motto: profile.motto ?? '',
    branchName: profile.branchName ?? '',
    logoDataUrl: profile.logoUrl ?? '',
    trustName: profile.trustName ?? '',
    affiliatedBoard: profile.affiliatedBoard ?? '',
    registrationNumber: profile.registrationNumber ?? '',
    udiseCode: profile.udiseCode ?? '',
    addressLine1: profile.addressLine1 ?? '',
    addressLine2: profile.addressLine2 ?? '',
    city: profile.city ?? '',
    district: profile.district ?? '',
    block: profile.block ?? '',
    state: profile.state ?? '',
    postalCode: profile.postalCode ?? '',
    country: profile.country ?? '',
    phone: profile.phone ?? '',
    email: profile.email ?? '',
    website: profile.website ?? '',
    timezone: profile.timezone,
  };
}

function emptyToNull(value: string): string | null {
  return value.trim() === '' ? null : value.trim();
}

function toPayload(form: FormState): SchoolProfilePatch {
  return {
    name: form.name.trim(),
    motto: emptyToNull(form.motto),
    branchName: emptyToNull(form.branchName),
    logoDataUrl: emptyToNull(form.logoDataUrl),
    trustName: emptyToNull(form.trustName),
    affiliatedBoard: emptyToNull(form.affiliatedBoard),
    registrationNumber: emptyToNull(form.registrationNumber),
    udiseCode: emptyToNull(form.udiseCode),
    addressLine1: emptyToNull(form.addressLine1),
    addressLine2: emptyToNull(form.addressLine2),
    city: emptyToNull(form.city),
    district: emptyToNull(form.district),
    block: emptyToNull(form.block),
    state: emptyToNull(form.state),
    postalCode: emptyToNull(form.postalCode),
    country: emptyToNull(form.country),
    phone: emptyToNull(form.phone),
    email: emptyToNull(form.email),
    website: emptyToNull(form.website),
    timezone: form.timezone,
  };
}

function displayValue(value: string | null | undefined, fallback = '—'): string {
  return value && value.trim().length > 0 ? value : fallback;
}

function composeAddress(form: FormState): string {
  const city = form.city.trim();
  const district = form.district.trim();
  const parts = [
    form.addressLine1,
    form.addressLine2,
    city && city.toLowerCase() !== district.toLowerCase() ? city : '',
    form.block,
    district,
    form.state,
    form.postalCode,
  ]
    .map((part) => part.trim())
    .filter(Boolean);

  return parts
    .filter((part, index) => parts.findIndex((value) => value.toLowerCase() === part.toLowerCase()) === index)
    .join(', ');
}

export function SchoolProfilePanel() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const school = useAuthStore((state) => state.school);
  const setSchool = useAuthStore((state) => state.setSchool);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const canEdit = user?.role === 'SCHOOL_ADMIN';

  const profileQuery = useQuery({
    queryKey: ['school-profile'],
    queryFn: schoolApi.getProfile,
  });

  const [form, setForm] = useState<FormState>(() => ({
    ...EMPTY_FORM,
    name: school?.name ?? '',
    timezone: school?.timezone ?? 'UTC',
  }));
  const [saved, setSaved] = useState<FormState>(form);
  const [localError, setLocalError] = useState<string | null>(null);
  const [branchError, setBranchError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    if (!profileQuery.data) return;
    const next = toForm(profileQuery.data);
    setForm(next);
    setSaved(next);
  }, [profileQuery.data]);

  const syncSchoolState = (profile: SchoolProfile) => {
    const current = useAuthStore.getState().school;
    if (current) {
      setSchool({
        ...current,
        name: profile.name,
        motto: profile.motto,
        branchName: profile.branchName,
        timezone: profile.timezone,
        logoUrl: profile.logoUrl,
      });
    }
  };

  const detailsMutation = useMutation({
    mutationFn: schoolApi.updateProfile,
    meta: { toast: { success: 'School profile saved.', error: 'Could not save school profile.' } },
    onSuccess: (profile) => {
      const next = toForm(profile);
      setSaved(next);
      setForm((prev) => ({ ...next, logoDataUrl: prev.logoDataUrl }));
      syncSchoolState(profile);
      setLocalError(null);
      setBranchError(null);
      queryClient.setQueryData(['school-profile'], profile);
      setEditOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['school-profile'] });
    },
  });

  const logoMutation = useMutation({
    mutationFn: schoolApi.updateLogo,
    meta: { toast: { success: 'School logo updated.', error: 'Could not update school logo.' } },
    onSuccess: (profile) => {
      const next = toForm(profile);
      setForm(next);
      setSaved(next);
      syncSchoolState(profile);
      setLocalError(null);
      void queryClient.invalidateQueries({ queryKey: ['school-profile'] });
    },
  });

  const logoDirty = form.logoDataUrl !== saved.logoDataUrl;

  const set = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setLocalError(null);
  };

  const setBranchName = (value: string) => {
    set('branchName', value);
    setBranchError(
      isBranchNameTooLong(value) ? 'Keep the branch name under 120 characters.' : null,
    );
  };

  const onLogoPick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      set('logoDataUrl', await readLogo(file));
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Could not read that logo.');
    }
    event.target.value = '';
  };

  const openEdit = () => {
    setForm((prev) => ({ ...saved, logoDataUrl: prev.logoDataUrl }));
    setLocalError(null);
    setBranchError(null);
    detailsMutation.reset();
    setEditOpen(true);
  };

  const closeEdit = () => {
    setForm((prev) => ({ ...saved, logoDataUrl: prev.logoDataUrl }));
    setLocalError(null);
    setBranchError(null);
    detailsMutation.reset();
    setEditOpen(false);
  };

  const saveDetails = () => {
    const payload = toPayload(form);
    payload.logoDataUrl = emptyToNull(saved.logoDataUrl);
    if (payload.name.length < 2) {
      setLocalError('Enter an institute name of at least 2 characters.');
      return;
    }
    if (payload.motto && payload.motto.length > 160) {
      setLocalError('Keep the motto under 160 characters.');
      return;
    }
    if (isBranchNameTooLong(payload.branchName)) {
      setBranchError('Keep the branch name under 120 characters.');
      return;
    }
    detailsMutation.mutate(payload);
  };

  const saveLogo = () => {
    logoMutation.mutate(emptyToNull(form.logoDataUrl));
  };

  const discardLogo = () => {
    setForm((prev) => ({ ...prev, logoDataUrl: saved.logoDataUrl }));
    setLocalError(null);
    logoMutation.reset();
  };

  if (profileQuery.isLoading) return <LoadingState label="Loading school profile…" />;

  const address = composeAddress(saved);

  return (
    <div className="space-y-4">
      {!canEdit && (
        <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3 text-xs text-sky-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
          <p>School administrators can edit these details. You can view them here.</p>
        </div>
      )}

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#EEF2F6] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
              <Building2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">Institute details</h2>
              <p className="text-[11px] text-[#64748B]">Identity and contact information</p>
            </div>
          </div>
          {canEdit && (
            <div className="flex items-center gap-2">
              
              <Button type="button" variant="secondary" size="sm" onClick={openEdit}>
                <Pencil className="h-3.5 w-3.5" /> Edit
              </Button>
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Institute</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="min-w-0 break-words text-base font-bold text-[#0F172A]">
                {displayValue(saved.name)}
              </span>
              <SchoolBranchChip branchName={saved.branchName} />
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">{displayValue(saved.motto, 'No motto added')}</p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Run by (trust)</p>
            <p className="mt-1 text-sm font-medium text-[#0F172A]">{displayValue(saved.trustName)}</p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Affiliated board</p>
            <p className="mt-1 text-sm font-medium text-[#0F172A]">{displayValue(saved.affiliatedBoard)}</p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Registration number</p>
            <p className="mt-1 text-sm font-medium text-[#0F172A]">{displayValue(saved.registrationNumber)}</p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">UDISE code</p>
            <p className="mt-1 text-sm font-medium text-[#0F172A]">{displayValue(saved.udiseCode)}</p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Phone</p>
            <p className="mt-1 text-sm font-medium text-[#0F172A]">{displayValue(saved.phone)}</p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Email</p>
            <p className="mt-1 break-all text-sm font-medium text-[#0F172A]">{displayValue(saved.email)}</p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Website</p>
            <p className="mt-1 break-all text-sm font-medium text-[#0F172A]">{displayValue(saved.website)}</p>
          </div>
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Timezone</p>
            <p className="mt-1 text-sm font-medium text-[#0F172A]">{displayValue(saved.timezone)}</p>
          </div>

          <div className="sm:col-span-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">Address</p>
            <p className="mt-1 text-sm font-medium text-[#0F172A]">{address || '—'}</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-4 flex items-center gap-2.5 border-b border-[#EEF2F6] pb-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
            <ImagePlus className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">School logo</h2>
            <p className="text-[11px] text-[#64748B]">Used on marksheets and ID cards. PNG, JPEG or WebP up to 512 KB.</p>
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#CBD5E1] bg-[#F8FAFC]">
            {form.logoDataUrl ? (
              <img src={form.logoDataUrl} alt="School logo" className="h-full w-full object-contain" />
            ) : (
              <ImagePlus className="h-8 w-8 text-[#94A3B8]" />
            )}
          </div>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(event) => void onLogoPick(event)}
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => logoInputRef.current?.click()}
              >
                {form.logoDataUrl ? 'Replace logo' : 'Upload logo'}
              </Button>
              {form.logoDataUrl ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => set('logoDataUrl', '')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </Button>
              ) : null}
            </div>
          )}
        </div>

        {!editOpen && localError && (
          <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800">
            {localError}
          </div>
        )}
        {!editOpen && logoMutation.isError && (
          <div className="mt-4">
            <ErrorBanner error={logoMutation.error} title="Could not save the school logo" />
          </div>
        )}

        {canEdit && logoDirty && !editOpen && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
            <span className="text-[11px] font-medium text-[#64748B]">Unsaved logo changes</span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={logoMutation.isPending}
                onClick={discardLogo}
              >
                Discard
              </Button>
              <Button type="button" size="sm" loading={logoMutation.isPending} onClick={saveLogo}>
                Save logo
              </Button>
            </div>
          </div>
        )}
      </div>

      {profileQuery.isError && (
        <ErrorBanner
          error={profileQuery.error}
          title="Could not load the school profile"
          onRetry={() => void profileQuery.refetch()}
        />
      )}

      <Modal
        open={editOpen}
        onClose={closeEdit}
        title="Edit school profile"
        description="Update your institute identity, contact information, and address."
        icon={<Building2 className="h-5 w-5" />}
        size="lg"
        footer={
          <>
            <Button type="button" variant="secondary" disabled={detailsMutation.isPending} onClick={closeEdit}>
              Cancel
            </Button>
            <Button type="button" loading={detailsMutation.isPending} onClick={saveDetails}>
              Save changes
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
          {detailsMutation.isError && <ErrorBanner error={detailsMutation.error} title="Could not save the school profile" />}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Institute name" htmlFor="school-name" required className="sm:col-span-2">
              <TextInput
                id="school-name"
                value={form.name}
                onChange={(event) => set('name', event.target.value)}
              />
            </Field>

            <Field
              label="Branch Name (Optional)"
              htmlFor="school-branch-name"
              hint="Optional display name shown beside your school name on cards and printable documents."
              error={branchError ?? undefined}
              className="sm:col-span-2"
            >
              <TextInput
                id="school-branch-name"
                value={form.branchName}
                placeholder="e.g. Main Branch, Balurghat Branch"
                aria-invalid={branchError !== null}
                onChange={(event) => setBranchName(event.target.value)}
              />
            </Field>

            <Field
              label="Motto"
              htmlFor="school-motto"
              hint="One line, shown on the school card when set."
              className="sm:col-span-2"
            >
              <TextInput
                id="school-motto"
                value={form.motto}
                maxLength={160}
                placeholder="Learn · Serve · Excel"
                onChange={(event) => set('motto', event.target.value)}
              />
            </Field>

            <Field label="Run by (trust name)" htmlFor="school-trust">
              <TextInput
                id="school-trust"
                value={form.trustName}
                maxLength={160}
                placeholder="M.M.D.C.T."
                onChange={(event) => set('trustName', event.target.value)}
              />
            </Field>

            <Field label="Affiliated board" htmlFor="school-board">
              <TextInput
                id="school-board"
                value={form.affiliatedBoard}
                maxLength={160}
                placeholder="WBSE / CBSE / ICSE"
                onChange={(event) => set('affiliatedBoard', event.target.value)}
              />
            </Field>

            <Field label="Registration number" htmlFor="school-registration">
              <TextInput
                id="school-registration"
                value={form.registrationNumber}
                maxLength={80}
                onChange={(event) => set('registrationNumber', event.target.value)}
              />
            </Field>

            <Field label="UDISE code" htmlFor="school-udise">
              <TextInput
                id="school-udise"
                value={form.udiseCode}
                maxLength={80}
                onChange={(event) => set('udiseCode', event.target.value)}
              />
            </Field>

            <Field label="Timezone" htmlFor="school-timezone">
              <SelectInput
                id="school-timezone"
                value={form.timezone}
                onChange={(event) => set('timezone', event.target.value)}
              >
                {timezoneOptions(form.timezone).map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </SelectInput>
            </Field>

            <Field label="Website" htmlFor="school-website">
              <TextInput
                id="school-website"
                value={form.website}
                placeholder="https://"
                onChange={(event) => set('website', event.target.value)}
              />
            </Field>

            <Field label="Phone" htmlFor="school-phone">
              <TextInput
                id="school-phone"
                value={form.phone}
                onChange={(event) => set('phone', event.target.value)}
              />
            </Field>

            <Field label="Email" htmlFor="school-email">
              <TextInput
                id="school-email"
                type="email"
                value={form.email}
                onChange={(event) => set('email', event.target.value)}
              />
            </Field>

            <Field label="Address line 1" htmlFor="school-address-1" className="sm:col-span-2">
              <TextInput
                id="school-address-1"
                value={form.addressLine1}
                onChange={(event) => set('addressLine1', event.target.value)}
              />
            </Field>

            <Field label="Address line 2" htmlFor="school-address-2" className="sm:col-span-2">
              <TextInput
                id="school-address-2"
                value={form.addressLine2}
                onChange={(event) => set('addressLine2', event.target.value)}
              />
            </Field>

            <Field label="City" htmlFor="school-city">
              <TextInput
                id="school-city"
                value={form.city}
                onChange={(event) => set('city', event.target.value)}
              />
            </Field>

            <Field label="District" htmlFor="school-district">
              <TextInput
                id="school-district"
                value={form.district}
                onChange={(event) => set('district', event.target.value)}
              />
            </Field>

            <Field label="Block" htmlFor="school-block">
              <TextInput
                id="school-block"
                value={form.block}
                onChange={(event) => set('block', event.target.value)}
              />
            </Field>

            <Field label="State" htmlFor="school-state">
              <TextInput
                id="school-state"
                value={form.state}
                onChange={(event) => set('state', event.target.value)}
              />
            </Field>

            <Field label="Postal code" htmlFor="school-postal">
              <TextInput
                id="school-postal"
                value={form.postalCode}
                onChange={(event) => set('postalCode', event.target.value)}
              />
            </Field>

            <Field label="Country" htmlFor="school-country">
              <TextInput
                id="school-country"
                value={form.country}
                onChange={(event) => set('country', event.target.value)}
              />
            </Field>
          </div>
        </div>
      </Modal>
    </div>
  );
}
