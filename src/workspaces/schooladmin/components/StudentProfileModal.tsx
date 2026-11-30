import { useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpenCheck,
  Camera,
  CheckCircle2,
  GraduationCap,
  Mail,
  Pencil,
  Phone,
  Trash2,
  UserRound} from 'lucide-react';

import { Button } from '../../../components/ui/Button.js';
import { Field, SelectInput, TextArea, TextInput } from '../../../components/ui/Form.js';
import { Modal } from '../../../components/ui/Modal.js';
import { ErrorBanner, LoadingState, Pill } from '../../../components/ui/Feedback.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import { classApi } from '../../../services/endpoints/academic.api.js';
import { studentApi, type UpdateStudentInput } from '../../../services/endpoints/students.api.js';
import type { Gender, StudentDetail, StudentSubjects } from '../../../types/domain.js';
import { formatDate } from '../../../utils/format.js';
import { StudentPhotoUploadModal } from './StudentPhotoUploadModal.js';

type ProfileModal = 'edit' | 'placement' | 'removePlacement' | 'subjects' | 'delete' | null;

export interface StudentProfileModalProps {
  open: boolean;
  studentId: string | null;
  onClose: () => void;
}

/** Full student record as a dialog — no route swap, so the roster stays in place. */
export function StudentProfileModal({ open, studentId, onClose }: StudentProfileModalProps) {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState<ProfileModal>(null);
  const [photoOpen, setPhotoOpen] = useState(false);

  const studentQuery = useQuery({
    queryKey: ['student', studentId],
    queryFn: () => studentApi.get(studentId!),
    enabled: Boolean(open && studentId),
  });
  const { data: years, year: activeYear } = useActiveAcademicYear();
  const classesQuery = useQuery({ queryKey: ['classes'], queryFn: () => classApi.list() });

  const student = studentQuery.data;
  const placementYear = years?.find((year) => year.id === student?.academicYearId) ?? null;
  const hasPlacement = Boolean(student?.classId && student?.academicYearId);

  useEffect(() => {
    if (!open) {
      setModal(null);
      setPhotoOpen(false);
    }
  }, [open]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['student', studentId] });
    void queryClient.invalidateQueries({ queryKey: ['students'] });
  };

  if (!open || !studentId) return null;

  const initials = student ? student.fullName.slice(0, 2).toUpperCase() : '';
  const mobileHref = student?.guardianMobile
    ? `tel:${student.guardianMobile.replace(/[^\d+]/g, '')}`
    : null;

  const avatar = student ? (
    <button
      type="button"
      onClick={() => setPhotoOpen(true)}
      title="Change photo"
      aria-label="Change student photo"
      className="group relative h-11 w-11 overflow-hidden rounded-2xl ring-1 ring-white/30"
    >
      {student.photoUrl ? (
        <img
          src={student.photoUrl}
          alt={student.fullName}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-white/15 text-sm font-bold text-white">
          {initials}
        </span>
      )}
      <span className="absolute inset-x-0 bottom-0 flex h-4 items-center justify-center bg-slate-950/55 text-white opacity-0 transition-opacity group-hover:opacity-100">
        <Camera className="h-3 w-3" />
      </span>
    </button>
  ) : (
    <UserRound className="h-5 w-5" />
  );

  return (
    <Modal
      open
      title={student ? student.fullName : 'Student profile'}
      description={
        student
          ? `${student.className ?? 'Not placed'} · Roll ${student.rollNumber ?? '—'}`
          : undefined
      }
      icon={avatar}
      size="lg"
      onClose={onClose}
      footer={
        student ? (
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] text-[#64748B]">Updated {formatDate(student.updatedAt)}</p>
            <div className="flex flex-wrap gap-2">
              
              <Button variant="outline" size="sm" onClick={() => setModal('edit')}>
                <Pencil className="h-3.5 w-3.5" /> Edit identity
              </Button>
              <Button variant="danger" size="sm" onClick={() => setModal('delete')}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </div>
          </div>
        ) : undefined
      }
    >
      {studentQuery.isLoading && <LoadingState label="Loading student profile…" />}
      {studentQuery.error && (
        <ErrorBanner error={studentQuery.error} onRetry={() => void studentQuery.refetch()} />
      )}
      {!studentQuery.isLoading && !studentQuery.error && !student && (
        <ErrorBanner error={new Error('Student not found.')} />
      )}

      {student && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            <section className="rounded-2xl border border-[#E2E8F0] bg-gradient-to-br from-white via-white to-teal-50/40 p-4 shadow-xs">
              <div className="mb-3 flex items-center gap-2.5 border-b border-[#EEF2F6] pb-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-[#0F766E] ring-1 ring-teal-100">
                  <UserRound className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">Profile &amp; contacts</h3>
                  <p className="text-[10px] text-[#64748B]">Identity and guardian details</p>
                </div>
              </div>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-3 text-xs sm:grid-cols-2">
                <Info label="Date of birth" value={formatDate(student.dateOfBirth)} />
                <Info
                  label="Gender"
                  value={student.gender ? student.gender.toLowerCase() : '—'}
                />
                <Info label="Guardian" value={student.guardianName ?? '—'} />
                <Info
                  label="Guardian mobile"
                  value={
                    mobileHref ? (
                      <a
                        href={mobileHref}
                        className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:underline"
                      >
                        <Phone className="h-3 w-3" /> {student.guardianMobile}
                      </a>
                    ) : (
                      '—'
                    )
                  }
                />
                <Info
                  label="Email"
                  value={
                    student.email ? (
                      <a
                        href={`mailto:${student.email}`}
                        className="inline-flex items-center gap-1 break-all font-semibold text-[#0F766E] hover:underline"
                      >
                        <Mail className="h-3 w-3 shrink-0" /> {student.email}
                      </a>
                    ) : (
                      '—'
                    )
                  }
                  className="sm:col-span-2"
                />
                <Info
                  label="Address"
                  value={student.address ?? '—'}
                  className="sm:col-span-2"
                />
              </dl>
            </section>

            <div className="space-y-4">
              <section className="rounded-2xl border border-[#D7ECE8] bg-gradient-to-br from-white via-white to-teal-50/50 p-4 shadow-xs">
                <div className="mb-3 flex items-center gap-2.5 border-b border-[#D7ECE8] pb-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E] text-white shadow-sm">
                    <GraduationCap className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">Class placement</h3>
                    <p className="text-[10px] text-[#64748B]">Current year · roll number</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-[#D7ECE8] bg-white px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
                      Class
                    </p>
                    <p className="mt-0.5 truncate text-sm font-extrabold text-[#0F172A]">
                      {student.className ?? 'Not placed'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
                      Roll no.
                    </p>
                    <p className="mt-0.5 truncate text-sm font-extrabold text-[#0F172A]">
                      {student.rollNumber ?? '—'}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-[11px] text-[#475569]">{placementYear?.name ?? '—'}</p>
                  <Pill tone={hasPlacement ? 'success' : 'warning'}>
                    {hasPlacement ? 'Placed' : 'None'}
                  </Pill>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {hasPlacement ? (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setModal('subjects')}>
                        <BookOpenCheck className="h-3.5 w-3.5" /> Subjects
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setModal('removePlacement')}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete placement
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" onClick={() => setModal('placement')}>
                      <GraduationCap className="h-3.5 w-3.5" /> Add placement
                    </Button>
                  )}
                </div>
              </section>

            </div>
          </div>

          {modal === 'edit' && (
            <EditStudentModal
              student={student}
              onClose={() => setModal(null)}
              onSaved={() => {
                setModal(null);
                refresh();
              }}
            />
          )}
          {modal === 'placement' && (
            <PlacementModal
              studentId={student.id}
              activeYear={activeYear}
              classes={(classesQuery.data ?? []).filter((row) => row.status === 'ACTIVE')}
              onClose={() => setModal(null)}
              onSaved={() => {
                setModal(null);
                refresh();
              }}
            />
          )}
          {modal === 'removePlacement' && hasPlacement && (
            <RemovePlacementModal
              student={student}
              yearLabel={placementYear?.name ?? 'this academic year'}
              onClose={() => setModal(null)}
              onRemoved={() => {
                setModal(null);
                refresh();
              }}
            />
          )}
          {modal === 'subjects' && hasPlacement && (
            <SubjectsModal
              studentId={student.id}
              classLabel={`${student.className ?? 'Class'}${
                student.rollNumber ? `, roll ${student.rollNumber}` : ''
              }`}
              onClose={() => setModal(null)}
              onSaved={refresh}
            />
          )}
          {modal === 'delete' && (
            <DeleteStudentModal
              student={student}
              onClose={() => setModal(null)}
              onDeleted={() => {
                setModal(null);
                onClose();
              }}
            />
          )}

          <StudentPhotoUploadModal
            open={photoOpen}
            student={student}
            onClose={() => setPhotoOpen(false)}
          />
        </div>
      )}
    </Modal>
  );
}

function Info({
  label,
  value,
  className = '',
}: {
  label: string;
  value: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="font-semibold text-[#64748B]">{label}</dt>
      <dd className="mt-0.5 text-[#0F172A] [&_a]:font-semibold">{value}</dd>
    </div>
  );
}

function EditStudentModal({
  student,
  onClose,
  onSaved,
}: {
  student: StudentDetail;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [fullName, setFullName] = useState(student.fullName);
  const [dateOfBirth, setDateOfBirth] = useState(student.dateOfBirth ?? '');
  const [gender, setGender] = useState<Gender>(student.gender ?? 'OTHER');
  const [guardianName, setGuardianName] = useState(student.guardianName ?? '');
  const [guardianMobile, setGuardianMobile] = useState(student.guardianMobile ?? '');
  const [email, setEmail] = useState(student.email ?? '');
  const [address, setAddress] = useState(student.address ?? '');
  const [reason, setReason] = useState('');

  const sensitive = dateOfBirth !== (student.dateOfBirth ?? '');
  const isPlaced = Boolean(student.classId);

  const mutation = useMutation({
    mutationFn: () => {
      if (!fullName.trim()) throw new Error('Student name is required.');
      if (!dateOfBirth) throw new Error('Date of birth is required.');
      if (!guardianName.trim()) throw new Error('Guardian name is required.');
      if (sensitive && isPlaced && reason.trim().length < 3) {
        throw new Error('A reason is required when correcting date of birth.');
      }
      const body: UpdateStudentInput = {
        fullName: fullName.trim(),
        dateOfBirth,
        gender,
        guardianName: guardianName.trim(),
        guardianMobile: guardianMobile.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      };
      return studentApi.update(student.id, body);
    },
    onSuccess: onSaved,
  });

  return (
    <Modal
      open
      title={`Edit ${student.fullName}`}
      onClose={onClose}
      size="lg"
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
          <Field label="Full name" htmlFor="edit-name" required>
            <TextInput id="edit-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
          <Field label="Date of birth" htmlFor="edit-dob" required>
            <TextInput
              id="edit-dob"
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
            />
          </Field>
          <Field label="Gender" htmlFor="edit-gender">
            <SelectInput
              id="edit-gender"
              value={gender}
              onChange={(e) => setGender(e.target.value as Gender)}
            >
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </SelectInput>
          </Field>
          <Field label="Guardian name" htmlFor="edit-guardian" required>
            <TextInput
              id="edit-guardian"
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
            />
          </Field>
          <Field label="Guardian mobile" htmlFor="edit-mobile">
            <TextInput
              id="edit-mobile"
              value={guardianMobile}
              onChange={(e) => setGuardianMobile(e.target.value)}
            />
          </Field>
          <Field label="Email" htmlFor="edit-email">
            <TextInput id="edit-email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Address" htmlFor="edit-address">
            <TextArea
              id="edit-address"
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </Field>
        </div>
        <Field
          label="Reason"
          htmlFor="edit-reason"
          required={sensitive && isPlaced}
          hint={
            sensitive && isPlaced
              ? 'Required because birth date changed on a placed student.'
              : 'Optional note for this action.'
          }
        >
          <TextArea
            id="edit-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
      </div>
    </Modal>
  );
}

function PlacementModal({
  studentId,
  activeYear,
  classes,
  onClose,
  onSaved,
}: {
  studentId: string;
  activeYear: { id: string; name: string; status: string } | null;
  classes: Array<{ id: string; name: string }>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [classId, setClassId] = useState(classes[0]?.id ?? '');
  const [rollNumber, setRollNumber] = useState('');
  const trimmedRoll = rollNumber.trim();

  const rollCheckQuery = useQuery({
    queryKey: ['students', 'roll-check', activeYear?.id, classId, trimmedRoll, studentId],
    queryFn: () =>
      studentApi.listAll({
        academicYearId: activeYear!.id,
        classId,
      }),
    enabled: Boolean(activeYear?.id && classId && trimmedRoll),
    staleTime: 5_000,
  });

  const rollConflict = Boolean(
    trimmedRoll &&
      rollCheckQuery.data?.some(
        (row) =>
          row.id !== studentId &&
          (row.rollNumber ?? '').trim().toLowerCase() === trimmedRoll.toLowerCase(),
      ),
  );
  const rollChecking = rollCheckQuery.isFetching && Boolean(trimmedRoll && classId && activeYear?.id);
  const rollAvailable = Boolean(
    trimmedRoll && classId && activeYear?.id && rollCheckQuery.data && !rollConflict && !rollChecking,
  );

  const mutation = useMutation({
    mutationFn: () => {
      if (!activeYear) throw new Error('Activate an academic year before adding a placement.');
      if (!classId) throw new Error('Choose a class.');
      if (!trimmedRoll) throw new Error('Enter a roll number.');
      if (rollConflict) throw new Error('This roll number is already occupied in the selected class.');
      return studentApi.update(studentId, {
        placement: {
          academicYearId: activeYear.id,
          classId,
          rollNumber: trimmedRoll,
        },
      });
    },
    onSuccess: onSaved,
  });

  return (
    <Modal
      open
      title="Add class placement"
      description={`Creates a fresh placement for ${activeYear?.name ?? 'the active academic year'}.`}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={!activeYear || !classId || !trimmedRoll || rollConflict || rollChecking}
            onClick={() => mutation.mutate()}
          >
            Add placement
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorBanner error={mutation.error} />}
        {!activeYear && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
            Activate an academic year from the topbar before placing students.
          </p>
        )}
        <Field label="Academic year" htmlFor="placement-year">
          <TextInput id="placement-year" value={activeYear?.name ?? ''} readOnly />
        </Field>
        <Field label="Class" htmlFor="placement-class" required>
          <SelectInput
            id="placement-class"
            value={classId}
            onChange={(e) => setClassId(e.target.value)}
            disabled={!activeYear || classes.length === 0}
          >
            {classes.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Roll number" htmlFor="placement-roll" required>
          <TextInput
            id="placement-roll"
            value={rollNumber}
            onChange={(e) => setRollNumber(e.target.value)}
            placeholder="101"
          />
          {trimmedRoll && classId && activeYear?.id && (
            <p
              className={`mt-1 text-[11px] font-medium ${
                rollConflict
                  ? 'text-rose-600'
                  : rollChecking
                    ? 'text-[#64748B]'
                    : rollAvailable
                      ? 'text-emerald-600'
                      : 'text-[#64748B]'
              }`}
            >
              {rollConflict
                ? 'Roll number is already occupied in this class.'
                : rollChecking
                  ? 'Checking roll number availability…'
                  : rollAvailable
                    ? 'Roll number is available.'
                    : 'Enter a roll number to check availability.'}
            </p>
          )}
        </Field>
      </div>
    </Modal>
  );
}

function RemovePlacementModal({
  student,
  yearLabel,
  onClose,
  onRemoved,
}: {
  student: StudentDetail;
  yearLabel: string;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const mutation = useMutation({
    mutationFn: () => studentApi.update(student.id, { placement: null }),
    onSuccess: onRemoved,
  });

  return (
    <Modal
      open
      title="Delete class placement"
      description={`Remove ${student.className ?? 'this class'} and its roll number for ${yearLabel}.`}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            Delete placement
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {mutation.error && <ErrorBanner error={mutation.error} />}
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
          The student will have no class until you add a new placement. Academic records already
          created are not deleted.
        </p>
      </div>
    </Modal>
  );
}

function SubjectsModal({
  studentId,
  classLabel,
  onClose,
  onSaved,
}: {
  studentId: string;
  classLabel: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string[]>([]);
  const query = useQuery({
    queryKey: ['student-subjects', studentId],
    queryFn: () => studentApi.getStudentSubjects(studentId),
  });

  const optional = (query.data?.subjects ?? []).filter((row) => row.isOptional);

  useEffect(() => {
    if (!query.data) return;
    setSelected(
      query.data.registrations
        .filter((row) => row.status === 'ACTIVE')
        .map((row) => row.subjectId),
    );
  }, [query.data]);

  const mutation = useMutation({
    mutationFn: () => studentApi.updateStudentSubjects(studentId, { subjectIds: selected }),
    onSuccess: (data) => {
      queryClient.setQueryData<StudentSubjects>(['student-subjects', studentId], data);
      void queryClient.invalidateQueries({ queryKey: ['student'] });
      onSaved();
      onClose();
    },
  });

  return (
    <Modal
      open
      title="Optional subjects"
      description={`Selected optional subjects for ${classLabel}. Core subjects are registered automatically.`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={query.isLoading || optional.length === 0}
            onClick={() => mutation.mutate()}
          >
            Save subjects
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {query.isLoading && <LoadingState label="Loading subject options…" />}
        {query.error && <ErrorBanner error={query.error} />}
        {mutation.error && <ErrorBanner error={mutation.error} />}

        {query.data && optional.length === 0 && (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs text-[#475569]">
            <div className="flex items-center gap-2 font-bold text-[#0F172A]">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              No optional subjects for this class
            </div>
            <p className="mt-1">
              All {query.data.subjects.length} subjects are core and registered automatically.
            </p>
          </div>
        )}

        {optional.length > 0 && (
          <div className="space-y-2">
            {optional.map((subject) => {
              const checked = selected.includes(subject.subjectId);
              return (
                <label
                  key={subject.subjectId}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E2E8F0] p-3 hover:bg-[#F8FAFC]"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) =>
                      setSelected((current) =>
                        event.target.checked
                          ? [...current, subject.subjectId]
                          : current.filter((id) => id !== subject.subjectId),
                      )
                    }
                    className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#0F766E]"
                  />
                  <span>
                    <span className="block text-xs font-semibold text-[#0F172A]">
                      {subject.subjectName}
                    </span>
                    <span className="block font-mono text-[10px] text-[#64748B]">
                      {subject.subjectCode}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        )}

        {query.data && query.data.subjects.length > 0 && (
          <div className="rounded-lg bg-[#F8FAFC] p-3 text-[11px] text-[#64748B]">
            Core subjects:{' '}
            {query.data.subjects
              .filter((row) => !row.isOptional)
              .map((row) => row.subjectName)
              .join(', ') || 'None'}
          </div>
        )}
      </div>
    </Modal>
  );
}

function DeleteStudentModal({
  student,
  onClose,
  onDeleted,
}: {
  student: StudentDetail;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const queryClient = useQueryClient();
  const [confirmation, setConfirmation] = useState('');
  const [reason, setReason] = useState('');
  const confirmed = confirmation.trim() === student.fullName;

  const mutation = useMutation({
    mutationFn: () => {
      if (!confirmed) throw new Error(`Type ${student.fullName} exactly to confirm.`);
      return studentApi.delete(student.id, {
        name: student.fullName,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['students'] });
      await queryClient.invalidateQueries({ queryKey: ['student', student.id] });
      onDeleted();
    },
  });

  return (
    <Modal
      open
      title={`Delete ${student.fullName}?`}
      description="Permanently removes this student and their placement, optional subjects, marks and co-scholastic records. This cannot be undone."
      onClose={onClose}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={mutation.isPending}
            disabled={!confirmed}
            onClick={() => mutation.mutate()}
          >
            Delete student
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorBanner error={mutation.error} />}
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
          Students with published results cannot be deleted. Published records must be preserved.
        </div>
        <Field
          label={`Type "${student.fullName}" to confirm`}
          htmlFor="delete-confirmation"
          hint="The name must match exactly."
          required
        >
          <TextInput
            id="delete-confirmation"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field label="Reason" htmlFor="delete-reason" hint="Optional note for this deletion.">
          <TextArea
            id="delete-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Duplicate registration removed."
          />
        </Field>
      </div>
    </Modal>
  );
}
