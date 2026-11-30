import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowLeftRight,
  BookOpen,
  Clock3,
  GraduationCap,
  Hash,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  type LucideIcon} from 'lucide-react';
import { listItem, stagger } from '../../../components/motion/animations.js';
import { PageHeader } from '../../../components/ui/PageHeader.js';

import { Button } from '../../../components/ui/Button.js';
import { Field, TextArea, TextInput } from '../../../components/ui/Form.js';
import { Modal } from '../../../components/ui/Modal.js';
import { EmptyState, ErrorBanner, LoadingState } from '../../../components/ui/Feedback.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import {
  teacherApi,
  type CreateTeacherInput,
  type TeacherQuery,
  type UpdateTeacherInput} from '../../../services/endpoints/teachers.api.js';
import type { Teacher, TeacherStatus } from '../../../types/domain.js';
import { formatDate } from '../../../utils/format.js';

const STATUS_STYLES: Record<TeacherStatus, { badge: string; dot: string }> = {
  ACTIVE: {
    badge: 'bg-emerald-400/20 text-white ring-emerald-200/40',
    dot: 'bg-emerald-300',
  },
  LOCKED: {
    badge: 'bg-rose-400/20 text-white ring-rose-200/40',
    dot: 'bg-rose-300',
  },
  INACTIVE: {
    badge: 'bg-slate-400/25 text-white ring-slate-200/40',
    dot: 'bg-slate-300',
  },
};

type TeacherStatusTarget = 'ACTIVE' | 'INACTIVE';

export function TeachersPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [editTeacher, setEditTeacher] = useState<Teacher | null>(null);
  const [deleteTeacher, setDeleteTeacher] = useState<Teacher | null>(null);
  const [statusTeacher, setStatusTeacher] = useState<Teacher | null>(null);
  const [targetStatus, setTargetStatus] = useState<TeacherStatusTarget | null>(null);
  const [statusReason, setStatusReason] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);

  const query: TeacherQuery = {
    ...(search.trim() ? { q: search.trim() } : {}),
    ...(status !== 'ALL' ? { status } : {}),
    page,
    pageSize: 20,
  };

  const teachersQuery = useQuery({
    queryKey: ['teachers', query],
    queryFn: () => teacherApi.list(query),
  });
  const rows = teachersQuery.data?.data ?? [];
  const meta = teachersQuery.data?.meta;

  const refresh = () => {
    void teachersQuery.refetch();
  };

  const statusMutation = useMutation({
    mutationFn: async () => {
      if (!statusTeacher || !targetStatus) throw new Error('Select a status.');
      if (statusTeacher.status === targetStatus) throw new Error('Status is unchanged.');
      if (targetStatus === 'INACTIVE') {
        if (statusReason.trim().length < 3) throw new Error('A reason is required to deactivate a teacher.');
        return teacherApi.deactivate(statusTeacher.id, statusReason.trim());
      }
      if (targetStatus === 'ACTIVE') {
        if (statusReason.trim().length < 3) throw new Error('A reason is required to reactivate a teacher.');
        return teacherApi.reactivate(statusTeacher.id, statusReason.trim());
      }
      throw new Error('This status change is not supported.');
    },
    meta: { toast: { success: 'Teacher status updated.', error: 'Could not update teacher status.' } },
    onSuccess: () => {
      setStatusTeacher(null);
      setTargetStatus(null);
      setStatusReason('');
      setStatusError(null);
      refresh();
    },
    onError: (error) => {
      setStatusError(error instanceof Error ? error.message : 'Could not update status.');
    },
  });

  return (
    <div>
      <PageHeader
        title="Manage Teachers"
        description="Add teachers by email, monitor account status, and manage staff access."
        breadcrumbs={[{ label: 'People' }, { label: 'Manage Teachers' }]}
        icon={GraduationCap}
        iconAccent={SCREEN_ACCENTS.teachers}
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <UserPlus className="h-4 w-4" /> Add teacher
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <TextInput
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="pl-9"
            placeholder="Search name, email or teacher code"
            aria-label="Search teachers"
          />
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          {(
            [
              { value: 'ALL', label: 'All' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'INACTIVE', label: 'Inactive' },
            ] as const
          ).map((option) => {
            const active = status === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setStatus(option.value);
                  setPage(1);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-sm'
                    : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-slate-50'
                }`}
                aria-pressed={active}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {teachersQuery.isLoading && <LoadingState label="Loading teachers…" />}
      {teachersQuery.error && (
        <ErrorBanner error={teachersQuery.error} onRetry={() => void teachersQuery.refetch()} />
      )}
      {!teachersQuery.isLoading && !teachersQuery.error && rows.length === 0 && (
        <EmptyState
          icon={GraduationCap}
          title="No teachers found"
          description="Add a teacher by email. A welcome email will be sent with the school name, sign-in link and instructions."
          action={<Button onClick={() => setAddOpen(true)}>Add teacher</Button>}
        />
      )}

      {rows.length > 0 && (
        <div className="space-y-4">
          <motion.div
            variants={stagger()}
            initial="initial"
            animate="animate"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            {rows.map((teacher) => (
              <TeacherCard
                key={teacher.id}
                teacher={teacher}
                onStatusChange={(selected) => {
                  setStatusTeacher(selected);
                  setTargetStatus(
                    selected.status === 'ACTIVE' || selected.status === 'INACTIVE'
                      ? selected.status
                      : 'ACTIVE',
                  );
                  setStatusReason('');
                  setStatusError(null);
                }}
                onEdit={setEditTeacher}
                onDelete={setDeleteTeacher}
              />
            ))}
          </motion.div>

          {meta && (
            <div className="flex flex-col items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 text-[11px] text-[#64748B] shadow-xs sm:flex-row">
              <span>
                {meta.total} teacher{meta.total === 1 ? '' : 's'} · page {meta.page} of{' '}
                {Math.max(meta.totalPages, 1)}
              </span>
              <div className="flex gap-2">
                <Button
                  size="xs"
                  variant="outline"
                  disabled={meta.page <= 1}
                  onClick={() => setPage((value) => Math.max(value - 1, 1))}
                >
                  Previous
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {addOpen && (
        <AddTeacherModal
          onClose={() => setAddOpen(false)}
          onAdded={() => {
            setAddOpen(false);
            refresh();
          }}
        />
      )}

      {editTeacher && (
        <EditTeacherModal
          teacher={editTeacher}
          onClose={() => setEditTeacher(null)}
          onSaved={() => {
            setEditTeacher(null);
            refresh();
          }}
        />
      )}

      {deleteTeacher && (
        <DeleteTeacherModal
          teacher={deleteTeacher}
          onClose={() => setDeleteTeacher(null)}
          onDeleted={() => {
            setDeleteTeacher(null);
            refresh();
          }}
        />
      )}

      <Modal
        open={Boolean(statusTeacher)}
        onClose={() => {
          if (statusMutation.isPending) return;
          setStatusTeacher(null);
          setTargetStatus(null);
          setStatusReason('');
          setStatusError(null);
        }}
        title="Teacher status"
        description={
          statusTeacher
            ? `Change status for ${statusTeacher.fullName}. Select a status to update.`
            : 'Change teacher status.'
        }
        icon={<ArrowLeftRight className="h-5 w-5" />}
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              disabled={statusMutation.isPending}
              onClick={() => {
                setStatusTeacher(null);
                setTargetStatus(null);
                setStatusReason('');
                setStatusError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              loading={statusMutation.isPending}
              disabled={
                !statusTeacher ||
                !targetStatus ||
                statusTeacher.status === targetStatus ||
                (targetStatus === 'INACTIVE' && statusReason.trim().length < 3) ||
                (targetStatus === 'ACTIVE' &&
                  statusTeacher.status !== 'ACTIVE' &&
                  statusReason.trim().length < 3)
              }
              onClick={() => statusMutation.mutate()}
            >
              Update status
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {statusError && <ErrorBanner error={new Error(statusError)} title="Could not update status" />}
          {statusTeacher && (
            <>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(['ACTIVE', 'INACTIVE'] as const).map((option) => {
                  const isCurrent = statusTeacher.status === option;
                  const isSelected = targetStatus === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        setTargetStatus(option);
                        setStatusError(null);
                      }}
                      className={`rounded-xl border px-3 py-3 text-left transition ${
                        isSelected
                          ? 'border-[#0F766E] bg-teal-50 ring-1 ring-[#0F766E]/20'
                          : 'border-[#E2E8F0] bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#0F172A]">
                          {option === 'ACTIVE' ? 'Active' : 'Inactive'}
                        </span>
                        {isCurrent && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-[#475569]">
                            Current
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        {option === 'ACTIVE'
                          ? 'Teacher can sign in and access assigned work.'
                          : 'Teacher access is removed (deactivated).'}
                      </p>
                    </button>
                  );
                })}
              </div>

              {targetStatus && targetStatus !== statusTeacher.status && (
                <Field
                  label="Reason"
                  htmlFor="teacher-status-reason"
                  required
                  hint="Required for this status change."
                >
                  <TextArea
                    id="teacher-status-reason"
                    rows={3}
                    value={statusReason}
                    onChange={(event) => setStatusReason(event.target.value)}
                    placeholder="Why is this status being changed?"
                  />
                </Field>
              )}

              {statusTeacher.status === targetStatus && (
                <p className="text-xs text-[#64748B]">Select a different status to update.</p>
              )}

              {statusTeacher.status !== 'ACTIVE' && statusTeacher.status !== 'INACTIVE' && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                  Current status is <strong>{statusTeacher.status}</strong>. You can set it to Active or Inactive from here.
                </p>
              )}
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}

function TeacherCard({
  teacher,
  onStatusChange,
  onEdit,
  onDelete,
}: {
  teacher: Teacher;
  onStatusChange: (teacher: Teacher) => void;
  onEdit: (teacher: Teacher) => void;
  onDelete: (teacher: Teacher) => void;
}) {
  const status = STATUS_STYLES[teacher.status];
  const verified = Boolean(teacher.emailVerifiedAt);
  const inactive = teacher.status === 'INACTIVE';

  return (
    <motion.article
      variants={listItem}
      className="group relative flex flex-col overflow-hidden rounded-[20px] border border-[#E2E8F0] bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-teal-200 hover:shadow-[0_24px_48px_-24px_rgba(15,23,42,0.35)]"
    >
      <div className="relative h-[76px] overflow-hidden bg-gradient-to-br from-[#065F46] via-[#0F766E] to-teal-500">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-14 h-36 w-36 rounded-full border-[16px] border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-12 h-24 w-24 rounded-full bg-white/10 blur-2xl"
        />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 px-4 pt-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.14em] text-white ring-1 ring-white/20 backdrop-blur-sm">
            <GraduationCap className="h-3 w-3" />
            Faculty member
          </span>
          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-wider ring-1 backdrop-blur-sm ${status.badge}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
              {teacher.status}
            </span>
            <button
              type="button"
              title="Change status"
              aria-label={`Change status for ${teacher.fullName}`}
              onClick={() => onStatusChange(teacher)}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/25 transition-colors hover:bg-white/30"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-50/90">
          <Hash className="h-3 w-3 shrink-0" />
          <span className="font-mono">{teacher.teacherCode ?? 'STAFF'}</span>
        </span>
      </div>

      <div className="relative flex flex-1 flex-col px-4 pb-4">
        <div className="-mt-7 flex items-end justify-between">
          <div className="relative">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-[#0F766E] text-base font-black text-white shadow-lg shadow-teal-900/25 ring-4 ring-white">
              {teacher.fullName.slice(0, 2).toUpperCase()}
            </div>
            <span
              className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${status.dot}`}
              aria-hidden="true"
            />
          </div>
          <span
            className={`mb-1 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-black uppercase tracking-wider ring-1 ${
              verified
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-100'
                : 'bg-amber-50 text-amber-700 ring-amber-100'
            }`}
          >
            {verified ? <ShieldCheck className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}
            {verified ? 'Verified' : 'Pending'}
          </span>
        </div>

        <h3
          className="mt-2.5 truncate text-[15px] font-black tracking-tight text-[#0F172A]"
          title={teacher.fullName}
        >
          {teacher.fullName}
        </h3>
        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B]">
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-teal-600" />
          <span className="truncate" title={teacher.qualification ?? undefined}>
            {teacher.qualification ?? 'Qualification not set'}
          </span>
        </p>

        <div className="mt-3.5 space-y-2">
          <TeacherContactRow icon={Mail} label="Email" value={teacher.email} />
          <TeacherContactRow icon={Phone} label="Phone" value={teacher.phone ?? 'Not provided'} />
          {teacher.address ? (
            <TeacherContactRow icon={MapPin} label="Address" value={teacher.address} />
          ) : null}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-teal-100 bg-gradient-to-br from-teal-50 to-white p-2.5">
            <p className="text-[9px] font-bold uppercase tracking-wider text-teal-700/70">
              Email verified
            </p>
            <p
              className={`mt-1 truncate text-[11px] font-extrabold ${verified ? 'text-emerald-700' : 'text-[#94A3B8]'}`}
              title={verified ? formatDate(teacher.emailVerifiedAt) : 'Verification pending'}
            >
              {verified ? formatDate(teacher.emailVerifiedAt) : 'Pending'}
            </p>
          </div>
          <div className="rounded-xl border border-[#EEF2F6] bg-[#F8FAFC] p-2.5">
            <p className="text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Last login
            </p>
            <p className="mt-1 truncate text-[11px] font-extrabold text-[#334155]" title={formatDate(teacher.lastLoginAt)}>
              {formatDate(teacher.lastLoginAt)}
            </p>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 px-0.5 text-[10px] font-semibold text-[#94A3B8]">
          <span>Joined {formatDate(teacher.createdAt)}</span>
          <span className="font-mono uppercase">ID {teacher.id.slice(0, 8)}</span>
        </div>

        <div className="mt-3 flex gap-2 border-t border-[#EEF2F6] pt-3">
          <Button size="sm" variant="outline" className="flex-1" onClick={() => onEdit(teacher)}>
            <Pencil className="h-3.5 w-3.5" /> Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            className="flex-1"
            disabled={inactive}
            title={inactive ? 'Teacher is already inactive' : 'Delete teacher'}
            onClick={() => onDelete(teacher)}
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </Button>
        </div>
      </div>
    </motion.article>
  );
}

function TeacherContactRow({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-[#EAF0F6] bg-[#F8FAFC]/80 p-2.5">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#64748B] shadow-2xs ring-1 ring-[#E2E8F0]">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[9px] font-bold uppercase tracking-wider text-[#94A3B8]">{label}</p>
        <p className="mt-0.5 break-all text-[11px] font-semibold text-[#334155]" title={value}>
          {value}
        </p>
      </div>
    </div>
  );
}

function AddTeacherModal({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: () => void;
}) {
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [teacherCode, setTeacherCode] = useState('');
  const [address, setAddress] = useState('');
  const [qualification, setQualification] = useState('');

  const mutation = useMutation({
    mutationFn: () => {
      if (fullName.trim().length < 2) throw new Error('Teacher name is required.');
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) throw new Error('Enter a valid email address.');
      const body: CreateTeacherInput = {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || null,
        teacherCode: teacherCode.trim() || null,
        address: address.trim() || null,
        qualification: qualification.trim() || null,
      };
      return teacherApi.create(body);
    },
    meta: { toast: { success: 'Teacher added. Welcome email sent.', error: 'Could not add teacher.' } },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['teachers'] });
      onAdded();
    },
  });

  return (
    <Modal
      open
      title="Add teacher"
      description="A welcome email will be sent with the school name, sign-in link and instructions."
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex w-full gap-2 sm:w-auto sm:justify-end">
          <Button variant="outline" className="flex-1 sm:flex-none" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="flex-1 sm:flex-none"
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            <UserPlus className="h-4 w-4" /> Add teacher
          </Button>
        </div>
      }
    >
      <div className="space-y-3 sm:space-y-5">
        {mutation.error && <ErrorBanner error={mutation.error} />}

        <section className="space-y-3 sm:space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            <Field label="Full name" htmlFor="teacher-name" required>
              <TextInput
                id="teacher-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Anita Sen"
              />
            </Field>
            <Field label="Email" htmlFor="teacher-email" required>
              <TextInput
                id="teacher-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="anita.sen@example.com"
              />
            </Field>
            <Field label="Phone" htmlFor="teacher-phone" hint="Optional; 6-20 digits.">
              <TextInput
                id="teacher-phone"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+91 98765 43210"
              />
            </Field>
            <Field label="Teacher code" htmlFor="teacher-code" hint="Optional internal staff code.">
              <TextInput
                id="teacher-code"
                value={teacherCode}
                onChange={(event) => setTeacherCode(event.target.value)}
                placeholder="T-014"
              />
            </Field>
            <Field
              label="Qualification"
              htmlFor="teacher-qualification"
              hint="Optional; e.g. M.Sc., B.Ed."
            >
              <TextInput
                id="teacher-qualification"
                value={qualification}
                onChange={(event) => setQualification(event.target.value)}
                placeholder="M.Sc., B.Ed."
              />
            </Field>
            <Field label="Address" htmlFor="teacher-address" hint="Optional.">
              <TextArea
                id="teacher-address"
                rows={2}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Residential address"
              />
            </Field>
          </div>
        </section>
      </div>
    </Modal>
  );
}

function EditTeacherModal({
  teacher,
  onClose,
  onSaved,
}: {
  teacher: Teacher;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [fullName, setFullName] = useState(teacher.fullName);
  const [phone, setPhone] = useState(teacher.phone ?? '');
  const [teacherCode, setTeacherCode] = useState(teacher.teacherCode ?? '');
  const [qualification, setQualification] = useState(teacher.qualification ?? '');
  const [address, setAddress] = useState(teacher.address ?? '');

  const mutation = useMutation({
    mutationFn: () => {
      if (fullName.trim().length < 2) throw new Error('Teacher name is required.');
      const body: UpdateTeacherInput = {
        fullName: fullName.trim(),
        phone: phone.trim() || null,
        teacherCode: teacherCode.trim() || null,
        qualification: qualification.trim() || null,
        address: address.trim() || null,
      };
      return teacherApi.update(teacher.id, body);
    },
    onSuccess: onSaved,
  });

  return (
    <Modal
      open
      title={`Edit ${teacher.fullName}`}
      description="Update teacher details. Changes are saved to the teacher profile."
      icon={<Pencil className="h-5 w-5" />}
      onClose={onClose}
      size="md"
      footer={
        <>
          
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={mutation.isPending} onClick={() => mutation.mutate()}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorBanner error={mutation.error} />}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Full name" htmlFor="teacher-edit-name" required>
              <TextInput
                id="teacher-edit-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Anita Sen"
              />
            </Field>
          </div>
          <Field label="Phone" htmlFor="teacher-edit-phone" hint="Optional; 6-20 digits.">
            <TextInput
              id="teacher-edit-phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+91 98765 43210"
            />
          </Field>
          <Field label="Teacher code" htmlFor="teacher-edit-code" hint="Optional internal staff code.">
            <TextInput
              id="teacher-edit-code"
              value={teacherCode}
              onChange={(event) => setTeacherCode(event.target.value)}
              placeholder="T-014"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field
              label="Qualification"
              htmlFor="teacher-edit-qualification"
              hint="Optional; e.g. M.Sc., B.Ed."
            >
              <TextInput
                id="teacher-edit-qualification"
                value={qualification}
                onChange={(event) => setQualification(event.target.value)}
                placeholder="M.Sc., B.Ed."
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Address" htmlFor="teacher-edit-address" hint="Optional.">
              <TextArea
                id="teacher-edit-address"
                rows={3}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Residential address"
              />
            </Field>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function DeleteTeacherModal({
  teacher,
  onClose,
  onDeleted,
}: {
  teacher: Teacher;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [reason, setReason] = useState('');
  const mutation = useMutation({
    mutationFn: () => {
      if (reason.trim().length < 3) throw new Error('A reason is required.');
      return teacherApi.deactivate(teacher.id, reason.trim());
    },
    onSuccess: onDeleted,
  });

  return (
    <Modal
      open
      title={`Delete ${teacher.fullName}?`}
      description="This will remove the teacher’s access by deactivating their account. They will no longer be able to sign in."
      onClose={onClose}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" loading={mutation.isPending} onClick={() => mutation.mutate()}>
            Delete teacher
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorBanner error={mutation.error} />}
        <Field label="Reason" htmlFor="teacher-delete-reason" required>
          <TextArea
            id="teacher-delete-reason"
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Why is this teacher being deleted?"
          />
        </Field>
      </div>
    </Modal>
  );
}
