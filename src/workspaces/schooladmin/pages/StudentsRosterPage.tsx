import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { m } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpenCheck,
  CalendarDays,
  Camera,
  CheckCircle2,
  FileUp,
  GraduationCap,
  Hash,
  IdCard,
  Images,
  Loader2,
  MapPin,
  Phone,
  Plus,
  School,
  User,
  UserPlus,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { ClassSelectorCard } from '../../../components/academic/ClassSelectorCard.js';
import { ExcelDownloadButton } from '../../../components/academic/ExcelDownloadButton.js';
import { ExcelImportModal } from '../../../components/academic/ExcelImportModal.js';
import { listItem, stagger } from '../../../components/motion/animations.js';
import { PageHeader } from '../../../components/ui/PageHeader.js';

import { Button } from '../../../components/ui/Button.js';
import { Field, SelectInput, TextArea, TextInput } from '../../../components/ui/Form.js';
import { Modal } from '../../../components/ui/Modal.js';
import { EmptyState, ErrorBanner, LoadingState } from '../../../components/ui/Feedback.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import { classApi } from '../../../services/endpoints/academic.api.js';
import {
  studentApi,
  type CreateStudentInput,
  type StudentQuery,
} from '../../../services/endpoints/students.api.js';
import type { Gender, SchoolClass, StudentListItem } from '../../../types/domain.js';
import { useSelectionStore } from '../../../stores/selection.store.js';
import { loadStudentsExcelSheet } from '../../../utils/excel-export.js';
import { formatDate, todayIso } from '../../../utils/format.js';
import { compareByRollNumber } from '../../../utils/sort-by-roll.js';
import { BulkStudentPhotoModal } from '../components/BulkStudentPhotoModal.js';
import { IdCardPrintModal } from '../components/IdCardPrintModal.js';
import { IdCardSelectionModal } from '../components/IdCardSelectionModal.js';
import { OptionalSubjectsSetupModal } from '../components/OptionalSubjectsSetupModal.js';
import { StudentPhotoUploadModal } from '../components/StudentPhotoUploadModal.js';
import { StudentProfileModal } from '../components/StudentProfileModal.js';

export function StudentsRosterPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const profileStudentId = searchParams.get('student');
  const rememberedClassId = useSelectionStore((state) => state.classId);
  const setRememberedClassId = useSelectionStore((state) => state.setClassId);
  const [classId, setClassId] = useState(rememberedClassId);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [bulkPhotoOpen, setBulkPhotoOpen] = useState(false);
  const [photoStudent, setPhotoStudent] = useState<StudentListItem | null>(null);
  const [idCardSelectorOpen, setIdCardSelectorOpen] = useState(false);
  const [printStudents, setPrintStudents] = useState<StudentListItem[] | null>(null);
  const [printLabel, setPrintLabel] = useState('Whole school');
  const [optionalSetupOpen, setOptionalSetupOpen] = useState(false);

  const { year: activeYear } = useActiveAcademicYear();
  const classesQuery = useQuery({ queryKey: ['classes'], queryFn: () => classApi.list() });

  const query: StudentQuery = {
    ...(activeYear ? { academicYearId: activeYear.id } : {}),
    ...(classId ? { classId } : {}),
    page,
    pageSize: 20,
    sort: 'rollNumber',
  };

  const studentsQuery = useQuery({
    queryKey: ['students', query],
    queryFn: () => studentApi.list(query),
    // Without an academic year the roster would fetch an unfiltered page and
    // then immediately refetch; wait until the active year is known.
    enabled: Boolean(activeYear),
  });

  // School-level ID cards need every active student in the year, not just the current page/class.
  const idCardStudentsQuery = useQuery({
    queryKey: ['students', 'id-cards', activeYear?.id ?? 'all'],
    queryFn: () =>
      studentApi.listAll({
        ...(activeYear ? { academicYearId: activeYear.id } : {}),
        status: 'ACTIVE',
        sort: 'rollNumber',
      }),
    enabled: Boolean(activeYear && idCardSelectorOpen),
    staleTime: 30_000,
  });

  const rows = [...(studentsQuery.data?.data ?? [])].sort(compareByRollNumber);
  const meta = studentsQuery.data?.meta;
  const activeClasses = (classesQuery.data ?? []).filter((row) => row.status === 'ACTIVE');
  const selectedClass = activeClasses.find((row) => row.id === classId) ?? null;

  const classSubjectsQuery = useQuery({
    queryKey: ['class-subjects', classId, activeYear?.id],
    queryFn: () => classApi.listSubjects(classId, activeYear!.id),
    enabled: Boolean(classId && activeYear?.id),
    staleTime: 30_000,
  });
  const hasOptionalSubjects = (classSubjectsQuery.data ?? []).some((row) => row.isOptional);

  useEffect(() => {
    if (classId) setRememberedClassId(classId);
  }, [classId, setRememberedClassId]);

  const resetPage = () => setPage(1);

  const openProfile = (id: string) =>
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set('student', id);
      return next;
    });

  const closeProfile = () =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('student');
        return next;
      },
      { replace: true },
    );

  const openIdCardSelector = () => {
    setPrintStudents(null);
    setIdCardSelectorOpen(true);
  };

  const previewIdCards = (chosenStudents: StudentListItem[], label: string) => {
    setIdCardSelectorOpen(false);
    setPrintLabel(label);
    setPrintStudents(chosenStudents);
  };

  return (
    <div>
      <PageHeader
        title="Students Roster"
        description="Student identities with current class placement, roll numbers and guardian contacts."
        breadcrumbs={[{ label: 'Operations' }, { label: 'Students' }]}
        icon={Users}
        iconAccent={SCREEN_ACCENTS.students}
        actions={
          <div className="flex flex-wrap items-center justify-start gap-2 sm:justify-end">
            <Button
              size="sm"
              variant="outline"
              className="whitespace-nowrap"
              onClick={openIdCardSelector}
              loading={idCardSelectorOpen && idCardStudentsQuery.isLoading}
              disabled={!activeYear}
              title={activeYear ? undefined : 'Activate an academic year to print ID cards'}
            >
              <IdCard className="h-4 w-4" /> ID card
            </Button>
            {hasOptionalSubjects && selectedClass && activeYear && (
              <Button
                size="sm"
                variant="outline"
                className="whitespace-nowrap"
                onClick={() => setOptionalSetupOpen(true)}
              >
                <BookOpenCheck className="h-4 w-4" /> Optional subjects
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              className="whitespace-nowrap"
              onClick={() => setBulkPhotoOpen(true)}
            >
              <Images className="h-4 w-4" /> Upload photos
            </Button>
            <ExcelDownloadButton
              size="sm"
              className="whitespace-nowrap"
              title="Export students Excel"
              description="Preview the student rows and columns before exporting a spreadsheet you can edit and upload again."
              disabled={!activeYear}
              disabledTitle="Activate an academic year to export students"
              loadSheet={() =>
                loadStudentsExcelSheet({
                  academicYearId: activeYear!.id,
                  classId,
                  className: selectedClass?.name,
                  academicYearName: activeYear?.name,
                })
              }
            />
            <Button
              size="sm"
              variant="outline"
              className="whitespace-nowrap"
              onClick={() => setImportOpen(true)}
            >
              <FileUp className="h-4 w-4" /> Upload Excel
            </Button>
            <Button size="sm" className="whitespace-nowrap" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Register student
            </Button>
          </div>
        }
      />

      <div className="mb-4">
        <ClassSelectorCard
          classes={activeClasses}
          value={classId}
          onChange={(nextClassId) => {
            setClassId(nextClassId);
            resetPage();
          }}
          allLabel="All classes"
          loading={classesQuery.isLoading}
        />
      </div>

      {idCardSelectorOpen && idCardStudentsQuery.isLoading && (
        <div className="mb-4">
          <LoadingState label="Loading students for ID cards…" />
        </div>
      )}
      {idCardSelectorOpen && idCardStudentsQuery.error && (
        <div className="mb-4">
          <ErrorBanner
            error={idCardStudentsQuery.error}
            title="Could not load students for ID cards"
            onRetry={() => void idCardStudentsQuery.refetch()}
          />
        </div>
      )}

      {studentsQuery.isLoading && <LoadingState label="Loading students…" />}
      {studentsQuery.error && (
        <ErrorBanner error={studentsQuery.error} onRetry={() => void studentsQuery.refetch()} />
      )}

      {!studentsQuery.isLoading && !studentsQuery.error && rows.length === 0 && (
        <EmptyState
          icon={UserRound}
          title={classId ? 'No students in this class' : 'No students yet'}
          description={
            classId
              ? 'Choose another class or register a student for this class.'
              : 'Register a student to start building the roster.'
          }
          action={<Button onClick={() => setCreateOpen(true)}>Register student</Button>}
        />
      )}

      {rows.length > 0 && (
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-[#0F766E] ring-1 ring-teal-100">
                <Users className="h-3.5 w-3.5" />
              </span>
              <p className="text-xs font-bold text-[#0F172A]">
                {meta?.total ?? rows.length} student{(meta?.total ?? rows.length) === 1 ? '' : 's'}
              </p>
              <span className="text-[11px] text-[#94A3B8]">· sorted by roll number</span>
            </div>
            <p className="text-[11px] text-[#64748B]">
              Showing page {meta?.page ?? 1} of {Math.max(meta?.totalPages ?? 1, 1)}
            </p>
          </div>

          <m.div
            variants={stagger()}
            initial="initial"
            animate="animate"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {rows.map((row) => (
              <StudentCard
                key={row.id}
                student={row}
                onUploadPhoto={() => setPhotoStudent(row)}
                onOpenProfile={() => openProfile(row.id)}
              />
            ))}
          </m.div>

          {meta && (
            <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-xs sm:flex-row">
              <p className="text-[11px] text-[#64748B]">
                {meta.total} student{meta.total === 1 ? '' : 's'} · page {meta.page} of{' '}
                {Math.max(meta.totalPages, 1)}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="xs"
                  variant="outline"
                  disabled={meta.page <= 1}
                  onClick={() => setPage((value) => Math.max(value - 1, 1))}
                >
                  Previous
                </Button>
                <span className="hidden rounded-lg bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-bold text-[#475569] sm:inline">
                  {meta.page} / {Math.max(meta.totalPages, 1)}
                </span>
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

      {createOpen && (
        <CreateStudentModal
          activeYear={activeYear ?? null}
          classes={activeClasses}
          initialClassId={classId}
          onClose={() => setCreateOpen(false)}
          onCreated={(id) => {
            setCreateOpen(false);
            void studentsQuery.refetch();
            openProfile(id);
          }}
        />
      )}

      <ExcelImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        type="STUDENTS"
        academicYearId={activeYear?.id}
        initialClassId={classId}
      />

      <StudentProfileModal
        open={Boolean(profileStudentId)}
        studentId={profileStudentId}
        onClose={closeProfile}
      />

      <StudentPhotoUploadModal
        open={Boolean(photoStudent)}
        student={photoStudent}
        onClose={() => setPhotoStudent(null)}
      />

      <BulkStudentPhotoModal
        open={bulkPhotoOpen}
        selectedClass={selectedClass}
        onClose={() => setBulkPhotoOpen(false)}
      />

      {selectedClass && activeYear && (
        <OptionalSubjectsSetupModal
          open={optionalSetupOpen}
          onClose={() => setOptionalSetupOpen(false)}
          classId={selectedClass.id}
          className={selectedClass.name}
          academicYearId={activeYear.id}
          academicYearName={activeYear.name}
        />
      )}

      <IdCardSelectionModal
        open={idCardSelectorOpen && idCardStudentsQuery.isSuccess}
        onClose={() => setIdCardSelectorOpen(false)}
        students={idCardStudentsQuery.data ?? []}
        classes={activeClasses}
        scope="school"
        academicYearName={activeYear?.name ?? null}
        onPreview={previewIdCards}
      />

      <IdCardPrintModal
        open={Boolean(printStudents)}
        onClose={() => setPrintStudents(null)}
        students={printStudents ?? []}
        classes={activeClasses}
        selectedClass={printLabel}
        academicYearName={activeYear?.name ?? null}
      />
    </div>
  );
}

function parseStudentDate(value: string | null): Date | null {
  if (!value) return null;

  const direct = new Date(value);
  if (!Number.isNaN(direct.getTime())) return direct;

  const parts = value.split(/[-/]/);
  if (parts.length !== 3) return null;
  const [first, second, third] = parts;
  if (!first || !second || !third) return null;

  const year = first.length === 4 ? first : third.length === 4 ? third : '';
  const month = first.length === 4 ? second : second;
  const day = first.length === 4 ? third : first;
  if (!year || !month || !day) return null;

  const parsed = new Date(
    `${year.padStart(4, '0')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T00:00:00`,
  );
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getStudentAge(value: string | null): number | null {
  const birthDate = parseStudentDate(value);
  if (!birthDate) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const beforeBirthday =
    today.getMonth() < birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate());
  if (beforeBirthday) age -= 1;

  return age >= 0 ? age : null;
}

function getMobileLinks(value: string | null) {
  if (!value) return null;
  const digits = value.replace(/\D/g, '');
  if (!digits) return null;

  const withoutTrunkZero = digits.replace(/^0+/, '');
  const local =
    withoutTrunkZero.length === 12 && withoutTrunkZero.startsWith('91')
      ? withoutTrunkZero.slice(2)
      : withoutTrunkZero;
  if (!local) return null;

  return {
    tel: `tel:+91${local}`,
    whatsapp: `https://wa.me/91${local}`,
    display: local.length === 10 ? `+91 ${local.slice(0, 5)} ${local.slice(5)}` : value,
  };
}

function StudentCard({
  student,
  onUploadPhoto,
  onOpenProfile,
}: {
  student: StudentListItem;
  onUploadPhoto: () => void;
  onOpenProfile: () => void;
}) {
  const classLabel = student.classId ? student.className ?? 'Class' : 'Not placed';
  const birthDate = parseStudentDate(student.dateOfBirth);
  const age = getStudentAge(student.dateOfBirth);
  const mobile = getMobileLinks(student.guardianMobile);

  return (
    <m.article
      variants={listItem}
      className="group relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#99F6E4] hover:shadow-[0_16px_36px_-18px_rgba(15,23,42,0.28)]"
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0F766E] via-teal-400 to-sky-400" />
      <div className="pointer-events-none absolute -right-12 -top-12 h-28 w-28 rounded-full bg-teal-50/80 blur-2xl transition-opacity group-hover:opacity-60" />

      <div className="relative">
        <div className="flex items-start gap-3.5">
          <button
            type="button"
            onClick={onUploadPhoto}
            title="Change photo"
            aria-label={`Change photo for ${student.fullName}`}
            className="group/photo relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-teal-500 to-[#0F766E] text-sm font-bold text-white shadow-md shadow-teal-900/15 ring-2 ring-white transition"
          >
            {student.photoUrl ? (
              <img
                src={student.photoUrl}
                alt={student.fullName}
                className="h-full w-full object-cover"
              />
            ) : (
              student.fullName.slice(0, 2).toUpperCase()
            )}
            <span className="absolute inset-x-0 bottom-0 flex h-4 items-center justify-center bg-slate-950/55 text-white opacity-0 transition-opacity group-hover/photo:opacity-100">
              <Camera className="h-3 w-3" />
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3
                  className="truncate text-sm font-bold text-[#0F172A]"
                  title={student.fullName}
                >
                  {student.fullName}
                </h3>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-[#0F766E] ring-1 ring-teal-100">
                    <GraduationCap className="h-3.5 w-3.5" /> {classLabel}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-[#334155]">
                    Roll {student.rollNumber ?? '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          {student.dateOfBirth && (
            <DetailCard
              icon={CalendarDays}
              label="Date of birth"
              value={birthDate ? formatDate(student.dateOfBirth) : 'Invalid date'}
              trailing={
                age !== null ? (
                  <span className="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                    {age} years old
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                    Age not available
                  </span>
                )
              }
            />
          )}

          {student.guardianName && (
            <DetailCard
              icon={UserRound}
              label="Guardian"
              value={student.guardianName}
            />
          )}

          {student.address && (
            <DetailCard icon={MapPin} label="Address" value={student.address} />
          )}
        </div>

        {mobile && (
          <div className="mt-3 rounded-xl border border-sky-100 bg-sky-50/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                  Mobile number
                </p>
                <a
                  href={mobile.tel}
                  className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#0F766E] hover:underline"
                >
                  <Phone className="h-3.5 w-3.5 text-sky-600" />
                  {mobile.display}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={mobile.tel}
                  title="Call"
                  aria-label={`Call ${student.fullName}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 transition-colors hover:bg-sky-200"
                >
                  <Phone className="h-4 w-4" />
                </a>
                <a
                  href={mobile.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Message on WhatsApp"
                  aria-label={`Message ${student.fullName} on WhatsApp`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 transition-colors hover:bg-emerald-200"
                >
                  <WhatsAppIcon />
                </a>
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 flex justify-end border-t border-[#EEF2F6] pt-3">
          <Button size="xs" variant="outline" onClick={onOpenProfile}>
            View profile <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </m.article>
  );
}

function DetailCard({
  icon: Icon,
  label,
  value,
  trailing,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  trailing?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[#EEF2F6] bg-[#F8FAFC] p-3">
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#94A3B8]" />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">{label}</p>
          <p className="mt-0.5 break-words text-xs font-semibold text-[#334155]" title={value}>
            {value}
          </p>
        </div>
        {trailing}
      </div>
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.966-.273-.099-.471-.148-.67.15-.197.297-.767.963-.94 1.16-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.795-1.484-1.784-1.66-2.087-.173-.297-.018-.458.13-.606.136-.133.296-.347.445-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.508-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.492.709.306 1.262.489 1.694.625.712.227 1.36.195 1.87.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.885 9.888-9.885 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.55 4.142 1.595 5.945L0 24l6.335-1.652a11.882 11.882 0 005.723 1.47h.005c6.554 0 11.89-5.335 11.89-11.893 0-3.18-1.264-6.17-3.558-8.418z" />
    </svg>
  );
}

function CreateStudentModal({
  activeYear,
  classes,
  initialClassId,
  onClose,
  onCreated,
}: {
  activeYear: { id: string; name: string; status: string; startDate: string } | null;
  classes: SchoolClass[];
  initialClassId?: string;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<Gender>('MALE');
  const [guardianName, setGuardianName] = useState('');
  const [guardianMobile, setGuardianMobile] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [classId, setClassId] = useState(
    () => (initialClassId && classes.some((row) => row.id === initialClassId) ? initialClassId : (classes[0]?.id ?? '')),
  );
  const [rollNumber, setRollNumber] = useState('');

  const canPlaceNow = Boolean(activeYear && classes.length > 0);

  useEffect(() => {
    if (!canPlaceNow) return;
    if (!classes.some((row) => row.id === classId)) {
      setClassId(classes[0]!.id);
    }
  }, [canPlaceNow, classes, classId]);

  const trimmedRoll = rollNumber.trim();
  const rollCheckQuery = useQuery({
    queryKey: ['students', 'roll-check-create', activeYear?.id, classId, trimmedRoll],
    queryFn: () =>
      studentApi.listAll({
        academicYearId: activeYear!.id,
        classId,
      }),
    enabled: Boolean(canPlaceNow && activeYear?.id && classId && trimmedRoll),
    staleTime: 5_000,
  });

  const rollConflict = Boolean(
    canPlaceNow &&
      trimmedRoll &&
      rollCheckQuery.data?.some(
        (row) => (row.rollNumber ?? '').trim().toLowerCase() === trimmedRoll.toLowerCase(),
      ),
  );
  const rollChecking =
    canPlaceNow &&
    rollCheckQuery.isFetching &&
    Boolean(trimmedRoll && classId && activeYear?.id);
  const rollAvailable = Boolean(
    canPlaceNow &&
      trimmedRoll &&
      classId &&
      activeYear?.id &&
      rollCheckQuery.data &&
      !rollConflict &&
      !rollChecking,
  );

  const placementInvalid =
    !canPlaceNow || !classId || !trimmedRoll || rollConflict || rollChecking;

  const selectedClassName =
    classes.find((row) => row.id === classId)?.name ?? classes[0]?.name ?? 'Selected class';

  const mutation = useMutation({
    mutationFn: () => {
      if (!fullName.trim()) throw new Error('Student full name is required.');
      if (!dateOfBirth) throw new Error('Date of birth is required.');
      if (!guardianName.trim()) throw new Error('Guardian name is required.');
      if (!activeYear) throw new Error('Activate an academic year before registering students.');
      if (!classId) throw new Error('Select a class to place the student.');
      if (!trimmedRoll) throw new Error('Enter a roll number to place the student.');
      if (rollConflict) {
        throw new Error('This roll number is already occupied in the selected class.');
      }
      const body: CreateStudentInput = {
        fullName: fullName.trim(),
        dateOfBirth,
        gender,
        guardianName: guardianName.trim(),
        guardianMobile: guardianMobile.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        placement: {
          academicYearId: activeYear.id,
          classId,
          rollNumber: trimmedRoll,
        },
      };
      return studentApi.create(body);
    },
    onSuccess: (student) => {
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      onCreated(student.id);
    },
  });

  return (
    <Modal
      open
      title="Register student"
      description="Create a student profile and place them in the selected class for the active academic year."
      icon={<UserPlus className="h-5 w-5" />}
      onClose={onClose}
      size="xl"
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] text-[#64748B] sm:text-xs">
            {canPlaceNow
              ? 'Class placement requires a selected class and an available roll number.'
              : 'Activate an academic year and create a class before registering a student.'}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              loading={mutation.isPending}
              disabled={mutation.isPending || placementInvalid}
              onClick={() => mutation.mutate()}
            >
              <UserPlus className="h-4 w-4" />
              Register student
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        {mutation.error && <ErrorBanner error={mutation.error} title="Could not register student" />}

        <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] bg-gradient-to-r from-[#F8FAFC] to-white px-4 py-3 sm:px-5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E] ring-1 ring-teal-100">
              <User className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Student identity</h3>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5">
            <Field label="Full name" htmlFor="student-name" required className="sm:col-span-2">
              <TextInput
                id="student-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="e.g. Aarav Sharma"
              />
            </Field>
            <Field label="Date of birth" htmlFor="student-dob" required>
              <TextInput
                id="student-dob"
                type="date"
                max={todayIso()}
                value={dateOfBirth}
                onChange={(event) => setDateOfBirth(event.target.value)}
              />
            </Field>
            <Field label="Gender" htmlFor="student-gender" required>
              <SelectInput
                id="student-gender"
                value={gender}
                onChange={(event) => setGender(event.target.value as Gender)}
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </SelectInput>
            </Field>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
          <div className="flex items-center gap-3 border-b border-[#E2E8F0] bg-gradient-to-r from-[#F8FAFC] to-white px-4 py-3 sm:px-5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-100">
              <Phone className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Guardian & contact</h3>
              <p className="text-[11px] text-[#64748B]">Primary guardian and contact information.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5">
            <Field label="Guardian name" htmlFor="student-guardian" required>
              <TextInput
                id="student-guardian"
                value={guardianName}
                onChange={(event) => setGuardianName(event.target.value)}
                placeholder="Parent or guardian name"
              />
            </Field>
            <Field label="Guardian mobile" htmlFor="student-mobile" hint="Optional (6-20 digits)">
              <TextInput
                id="student-mobile"
                value={guardianMobile}
                onChange={(event) => setGuardianMobile(event.target.value)}
                placeholder="+91 98765 43210"
              />
            </Field>
            <Field label="Email" htmlFor="student-email" hint="Optional">
              <TextInput
                id="student-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="guardian@example.com"
              />
            </Field>
            <Field label="Address" htmlFor="student-address" className="sm:col-span-2">
              <TextArea
                id="student-address"
                rows={2}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Residential address"
              />
            </Field>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#D7ECE8] bg-gradient-to-br from-white via-white to-teal-50/40 shadow-xs">
          <div className="flex items-start justify-between gap-3 border-b border-[#D7ECE8] px-4 py-3 sm:px-5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white shadow-sm">
                <School className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">Class placement</h3>
                <p className="text-[11px] text-[#64748B]">
                  {canPlaceNow
                    ? `Selected academic year: ${activeYear?.name ?? 'Active year'}`
                    : 'Placement requires an active academic year and at least one class.'}
                </p>
              </div>
            </div>
            {canPlaceNow && (
              <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-teal-700">
                Required
              </span>
            )}
          </div>

          <div className="p-4 sm:p-5">
            {canPlaceNow ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#64748B]">Selected academic year</p>
                  <p className="mt-1 text-sm font-semibold text-[#0F172A]">{activeYear?.name ?? 'Active year'}</p>
                </div>

                <div className="rounded-xl border border-teal-200 bg-teal-50/60 px-3.5 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-teal-700">Selected class</p>
                  <p className="mt-1 text-sm font-semibold text-[#0F172A]">{selectedClassName}</p>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">As selected in class selector</p>
                </div>

                <Field label="Roll number" htmlFor="student-roll" required className="sm:col-span-2">
                  <TextInput
                    id="student-roll"
                    value={rollNumber}
                    onChange={(event) => setRollNumber(event.target.value)}
                    placeholder="e.g. 101"
                  />
                  <div className="mt-1.5 min-h-[20px]">
                    {!trimmedRoll ? (
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
                        <Hash className="h-3.5 w-3.5" />
                        Enter a roll number to check availability.
                      </p>
                    ) : rollConflict ? (
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-rose-600">
                        <AlertCircle className="h-3.5 w-3.5" />
                        Roll number is already occupied in this class.
                      </p>
                    ) : rollChecking ? (
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Checking roll number availability…
                      </p>
                    ) : rollAvailable ? (
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-600">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Roll number is available.
                      </p>
                    ) : (
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
                        <Hash className="h-3.5 w-3.5" />
                        Enter a roll number to check availability.
                      </p>
                    )}
                  </div>
                </Field>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-4 text-sm text-[#475569]">
                <p>
                  Activate an academic year and create at least one class to register and place the student.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </Modal>
  );
}
