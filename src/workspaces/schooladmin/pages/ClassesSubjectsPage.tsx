import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  BookOpen,
  CalendarDays,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles} from 'lucide-react';
import { motion } from 'framer-motion';
import { scaleIn, stagger } from '../../../components/motion/animations.js';
import { AssignClassSubjectsModal } from '../../../components/academic/AssignClassSubjectsModal.js';
import { PageHeader } from '../../../components/ui/PageHeader.js';
import { FlowGuide } from '../../../components/ui/FlowGuide.js';

import { Button } from '../../../components/ui/Button.js';
import { Field, inputClass, TextInput } from '../../../components/ui/Form.js';
import { Modal } from '../../../components/ui/Modal.js';
import { EmptyState, ErrorBanner, LoadingState, Pill } from '../../../components/ui/Feedback.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { useAcademicYears, useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import {
  classApi,
  subjectApi,
  type ClassInput,
  type SubjectInput} from '../../../services/endpoints/academic.api.js';
import {
  coScholasticApi,
  type CoScholasticActivityInput} from '../../../services/endpoints/co-scholastic.api.js';
import type {
  ClassCoScholasticActivity,
  ClassSubject,
  CoScholasticActivity,
  SchoolClass,
  Subject} from '../../../types/domain.js';
import { formatDate } from '../../../utils/format.js';

type Tab = 'classes' | 'subjects' | 'co-scholastic';

interface CatalogueRow {
  id: string;
  name: string;
  code: string;
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: string;
  updatedAt: string;
}

type CatalogueQuery<T extends CatalogueRow> = {
  data?: { data: T[] };
  isLoading: boolean;
  error: Error | null;
  refetch: () => unknown;
};

function tabFromPath(pathname: string): Tab {
  if (pathname.endsWith('/co-scholastic')) return 'co-scholastic';
  if (pathname.endsWith('/subjects')) return 'subjects';
  return 'classes';
}

function tabPath(tab: Tab): string {
  if (tab === 'subjects') return '/schooladmin/subjects';
  if (tab === 'co-scholastic') return '/schooladmin/co-scholastic';
  return '/schooladmin/classes';
}

export function ClassesSubjectsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>(() => tabFromPath(location.pathname));

  useEffect(() => {
    setTab(tabFromPath(location.pathname));
  }, [location.pathname]);

  const classesQuery = useQuery({ queryKey: ['classes'], queryFn: () => classApi.list() });
  const subjectsQuery = useQuery({
    queryKey: ['subjects', 'all'],
    queryFn: () => subjectApi.list({ pageSize: 100 }),
  });
  const coActivitiesQuery = useQuery({
    queryKey: ['co-scholastic-activities', 'all'],
    queryFn: () => coScholasticApi.list({ pageSize: 100 }),
  });

  const [classModal, setClassModal] = useState<{ open: boolean; row?: SchoolClass }>({
    open: false,
  });
  const [subjectModal, setSubjectModal] = useState<{ open: boolean; row?: Subject }>({
    open: false,
  });
  const [activityModal, setActivityModal] = useState<{
    open: boolean;
    row?: CoScholasticActivity;
  }>({ open: false });
  const [assignModal, setAssignModal] = useState<{
    open: boolean;
    row?: SchoolClass;
    focusId?: string;
  }>({ open: false });
  const [activityAssignModal, setActivityAssignModal] = useState<{
    open: boolean;
    row?: SchoolClass;
    focusId?: string;
  }>({ open: false });
  const [confirm, setConfirm] = useState<{
    title: string;
    description: string;
    label: string;
    run: () => Promise<unknown>;
  } | null>(null);

  const classes = classesQuery.data ?? [];
  const subjects = subjectsQuery.data?.data ?? [];
  const activities = coActivitiesQuery.data?.data ?? [];
  const { year: activeYear } = useActiveAcademicYear();

  const classSubjectQueries = useQueries({
    queries: classes.map((row) => ({
      queryKey: ['class-subjects', row.id, activeYear?.id ?? ''],
      queryFn: () => classApi.listSubjects(row.id, activeYear!.id),
      enabled: Boolean(activeYear),
      staleTime: 60_000,
    })),
  });

  const classActivityQueries = useQueries({
    queries: classes.map((row) => ({
      queryKey: ['class-co-scholastic-activities', row.id, activeYear?.id ?? ''],
      queryFn: () => coScholasticApi.listForClass(row.id, activeYear!.id),
      enabled: Boolean(activeYear),
      staleTime: 60_000,
    })),
  });

  const assignedByClass = new Map<string, ClassSubject[]>();
  classSubjectQueries.forEach((query, index) => {
    const row = classes[index];
    if (row && query.data) assignedByClass.set(row.id, query.data);
  });

  const activitiesByClass = new Map<string, ClassCoScholasticActivity[]>();
  classActivityQueries.forEach((query, index) => {
    const row = classes[index];
    if (row && query.data) activitiesByClass.set(row.id, query.data);
  });

  const assignmentsLoading =
    classSubjectQueries.some((query) => query.isLoading) ||
    classActivityQueries.some((query) => query.isLoading);

  return (
    <div>
      <PageHeader
        title="Classes & Subjects"
        description="Maintain classes, academic subjects and a separate co-curricular catalogue."
        breadcrumbs={[{ label: 'Curriculum' }, { label: 'Classes & Subjects' }]}
        icon={BookOpen}
        iconAccent={SCREEN_ACCENTS.classes}
      />

      <FlowGuide
        steps={[
          { label: 'Confirm the year', detail: 'The active academic year comes from the top bar and applies to new classes.' },
          { label: 'Create classes', detail: 'Add each class with its level, then review its assigned codes.' },
          { label: 'Add subjects', detail: 'Create academic subjects with normalised codes for use in examinations.' },
          { label: 'Keep activities separate', detail: 'Use the Co-curricular tab for activities outside marks and results.' },
        ]}
        note="Subject assignments to teachers are managed from the Subjects tab; co-scholastic activities never enter academic marks."
      />

      <div className="mb-5 flex flex-wrap gap-1 rounded-xl border border-[#E2E8F0] bg-white p-1">
        {(
          [
            ['classes', 'Classes', Layers],
            ['subjects', 'Subjects', BookOpen],
            ['co-scholastic', 'Co-curricular', Sparkles],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              void navigate(tabPath(id));
            }}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              tab === id
                ? 'bg-[#0F766E] text-white shadow-xs'
                : 'text-[#475569] hover:bg-[#F8FAFC]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'classes' && (
        <ClassesTab
          query={classesQuery}
          assignedByClass={assignedByClass}
          activitiesByClass={activitiesByClass}
          assignmentsLoading={assignmentsLoading}
          activeYearId={activeYear?.id}
          onCreate={() => setClassModal({ open: true })}
          onEdit={(row) => setClassModal({ open: true, row })}
          onManageSubjects={(row, focusId) => setAssignModal({ open: true, row, focusId })}
          onManageActivities={(row, focusId) =>
            setActivityAssignModal({ open: true, row, focusId })
          }
          onToggleStatus={(row) =>
            setConfirm({
              title: row.status === 'ACTIVE' ? `Archive ${row.name}?` : `Reactivate ${row.name}?`,
              description:
                row.status === 'ACTIVE'
                  ? 'Archived classes cannot receive new students or assignments. Existing records remain.'
                  : 'The class will become selectable for new students and assignments again.',
              label: row.status === 'ACTIVE' ? 'Archive class' : 'Reactivate class',
              run: () =>
                classApi.update(row.id, {
                  status: row.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE',
                }),
            })
          }
        />
      )}

      {tab === 'subjects' && (
        <CatalogueTab
          query={subjectsQuery}
          isCo={false}
          onCreate={() => setSubjectModal({ open: true })}
          onEdit={(row) => setSubjectModal({ open: true, row })}
          onToggleStatus={(row) =>
            setConfirm({
              title:
                row.status === 'ACTIVE' ? `Archive ${row.name}?` : `Reactivate ${row.name}?`,
              description:
                row.status === 'ACTIVE'
                  ? 'Archived subjects stay attached to existing curriculum and marks but cannot be newly assigned.'
                  : 'The subject will be selectable in class curriculum again.',
              label: row.status === 'ACTIVE' ? 'Archive subject' : 'Reactivate subject',
              run: () =>
                subjectApi.update(row.id, {
                  status: row.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE',
                }),
            })
          }
        />
      )}

      {tab === 'co-scholastic' && (
        <CatalogueTab
          query={coActivitiesQuery}
          isCo
          onCreate={() => setActivityModal({ open: true })}
          onEdit={(row) => setActivityModal({ open: true, row })}
          onToggleStatus={(row) =>
            setConfirm({
              title:
                row.status === 'ACTIVE' ? `Archive ${row.name}?` : `Reactivate ${row.name}?`,
              description:
                row.status === 'ACTIVE'
                  ? 'Archived activities stay attached to existing classes but cannot be newly assigned. They never feed marks or results.'
                  : 'The activity will be selectable for classes again.',
              label: row.status === 'ACTIVE' ? 'Archive activity' : 'Reactivate activity',
              run: () =>
                coScholasticApi.update(row.id, {
                  status: row.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE',
                }),
            })
          }
        />
      )}

      {classModal.open && (
        <ClassFormModal
          open
          row={classModal.row}
          onClose={() => setClassModal({ open: false })}
        />
      )}

      {subjectModal.open && (
        <SubjectFormModal
          open
          row={subjectModal.row}
          onClose={() => setSubjectModal({ open: false })}
        />
      )}

      {activityModal.open && (
        <CoScholasticFormModal
          open
          row={activityModal.row}
          onClose={() => setActivityModal({ open: false })}
        />
      )}

      {assignModal.open && assignModal.row && (
        <AssignClassSubjectsModal
          open
          classRow={assignModal.row}
          focusId={assignModal.focusId}
          academicYearId={activeYear?.id}
          subjects={subjects}
          assigned={assignedByClass.get(assignModal.row.id) ?? []}
          onClose={() => setAssignModal({ open: false })}
        />
      )}

      {activityAssignModal.open && activityAssignModal.row && (
        <AssignCoScholasticModal
          open
          classRow={activityAssignModal.row}
          focusId={activityAssignModal.focusId}
          academicYearId={activeYear?.id}
          activities={activities}
          assigned={activitiesByClass.get(activityAssignModal.row.id) ?? []}
          onClose={() => setActivityAssignModal({ open: false })}
        />
      )}

      {confirm && (
        <ConfirmModal
          title={confirm.title}
          description={confirm.description}
          label={confirm.label}
          onClose={() => setConfirm(null)}
          run={confirm.run}
        />
      )}
    </div>
  );
}

function ClassesTab({
  query,
  assignedByClass,
  activitiesByClass,
  assignmentsLoading,
  activeYearId,
  onCreate,
  onEdit,
  onManageSubjects,
  onManageActivities,
  onToggleStatus,
}: {
  query: ReturnType<typeof useQuery<SchoolClass[]>>;
  assignedByClass: Map<string, ClassSubject[]>;
  activitiesByClass: Map<string, ClassCoScholasticActivity[]>;
  assignmentsLoading: boolean;
  activeYearId?: string;
  onCreate: () => void;
  onEdit: (row: SchoolClass) => void;
  onManageSubjects: (row: SchoolClass, focusId?: string) => void;
  onManageActivities: (row: SchoolClass, focusId?: string) => void;
  onToggleStatus: (row: SchoolClass) => void;
}) {
  const [status, setStatus] = useState<'ALL' | 'ACTIVE' | 'ARCHIVED'>('ALL');
  const rows = (query.data ?? []).filter((row) => status === 'ALL' || row.status === status);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1">
          {(['ALL', 'ACTIVE', 'ARCHIVED'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatus(value)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                status === value ? 'bg-[#F1F5F9] text-[#0F172A]' : 'text-[#64748B]'
              }`}
            >
              {value === 'ALL' ? 'All' : value === 'ACTIVE' ? 'Active' : 'Archived'}
            </button>
          ))}
        </div>
        <Button size="sm" variant="outline" onClick={onCreate}>
          <Plus className="h-3.5 w-3.5" /> Add class
        </Button>
      </div>

      {query.isLoading && <LoadingState label="Loading classes…" />}
      {query.error && <ErrorBanner error={query.error} onRetry={() => void query.refetch()} />}
      {!query.isLoading && rows.length === 0 && (
        <EmptyState
          icon={Layers}
          title="No classes found"
          description="Create classes in level order so promotion can find the next class automatically."
          action={<Button onClick={onCreate}>Create first class</Button>}
        />
      )}

      {rows.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => {
            const academic = assignedByClass.get(row.id) ?? [];
            const co = activitiesByClass.get(row.id) ?? [];
            return (
              <div key={row.id} className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-700">
                      <Layers className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-[#0F172A]">{row.name}</h3>
                        <Pill tone={row.status === 'ACTIVE' ? 'success' : 'neutral'}>
                          {row.status}
                        </Pill>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">Level {row.level}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 border-t border-[#F1F5F9] pt-3">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                      Assigned subjects
                    </span>
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => onManageSubjects(row)}
                      disabled={row.status !== 'ACTIVE' || !activeYearId}
                      title={
                        row.status !== 'ACTIVE'
                          ? 'Reactivate the class to assign subjects'
                          : !activeYearId
                            ? 'Set an active academic year first'
                            : undefined
                      }
                    >
                      <BookOpen className="h-3 w-3" /> Assign
                    </Button>
                  </div>
                  {assignmentsLoading ? (
                    <div className="text-[11px] text-[#94A3B8]">Loading subjects…</div>
                  ) : academic.length === 0 ? (
                    <div className="text-[11px] italic text-[#94A3B8]">
                      No subjects assigned yet
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {academic.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          title={`Manage ${item.subjectName}${
                            item.isOptional
                              ? item.countInAggregate
                                ? ' (optional · counted in total)'
                                : ' (optional · excluded from total)'
                              : ''
                          }`}
                          onClick={() => onManageSubjects(row, item.subjectId)}
                          className="inline-flex items-center gap-1 rounded-full border border-teal-100 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-[#0F766E] transition-colors hover:border-[#0F766E] hover:bg-teal-100 focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30"
                        >
                          {item.subjectCode}
                          {item.isOptional && (
                            <span className="text-[9px] text-[#64748B]">
                              {item.countInAggregate ? 'opt' : 'opt·excl'}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-2.5 border-t border-[#F1F5F9] pt-2.5">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-3 w-3 text-violet-500" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600">
                        Assigned co-scholastics
                      </span>
                    </span>
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => onManageActivities(row)}
                      disabled={row.status !== 'ACTIVE' || !activeYearId}
                      title={
                        row.status !== 'ACTIVE'
                          ? 'Reactivate the class to assign activities'
                          : !activeYearId
                            ? 'Set an active academic year first'
                            : undefined
                      }
                      className="text-violet-700 hover:bg-violet-50"
                    >
                      <Sparkles className="h-3 w-3" /> Assign
                    </Button>
                  </div>
                  {assignmentsLoading ? (
                    <div className="text-[11px] text-[#94A3B8]">Loading activities…</div>
                  ) : co.length === 0 ? (
                    <div className="text-[11px] italic text-[#94A3B8]">
                      No activities assigned yet
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {co.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          title={`Manage ${item.activityName}`}
                          onClick={() => onManageActivities(row, item.activityId)}
                          className="inline-flex items-center rounded-full border border-violet-100 bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700 transition-colors hover:border-violet-400 hover:bg-violet-100 focus:outline-none focus:ring-2 focus:ring-violet-300"
                        >
                          {item.activityCode}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#F1F5F9] pt-3">
                  <span className="text-[10px] text-[#94A3B8]">
                    Updated {formatDate(row.updatedAt)}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button size="xs" variant="outline" onClick={() => onEdit(row)}>
                      <Pencil className="h-3 w-3" /> Edit
                    </Button>
                    <Button size="xs" variant="ghost" onClick={() => onToggleStatus(row)}>
                      {row.status === 'ACTIVE' ? (
                        <Archive className="h-3 w-3" />
                      ) : (
                        <RotateCcw className="h-3 w-3" />
                      )}
                      {row.status === 'ACTIVE' ? 'Archive' : 'Restore'}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CatalogueTab<T extends CatalogueRow>({
  query,
  isCo,
  onCreate,
  onEdit,
  onToggleStatus,
}: {
  query: CatalogueQuery<T>;
  isCo: boolean;
  onCreate: () => void;
  onEdit: (row: T) => void;
  onToggleStatus: (row: T) => void;
}) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'ALL' | 'ACTIVE' | 'ARCHIVED'>('ALL');
  const Icon = isCo ? Sparkles : BookOpen;
  const rows = (query.data?.data ?? []).filter((row) => {
    const matchesSearch =
      !search.trim() ||
      row.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      row.code.toLowerCase().includes(search.trim().toLowerCase());
    return matchesSearch && (status === 'ALL' || row.status === status);
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <TextInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={isCo ? 'Search activity name or code' : 'Search subject name or code'}
            className="pl-9"
            aria-label={isCo ? 'Search co-curricular activities' : 'Search subjects'}
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1">
            {(['ALL', 'ACTIVE', 'ARCHIVED'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setStatus(value)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                  status === value ? 'bg-[#F1F5F9] text-[#0F172A]' : 'text-[#64748B]'
                }`}
              >
                {value === 'ALL' ? 'All' : value === 'ACTIVE' ? 'Active' : 'Archived'}
              </button>
            ))}
          </div>
          <Button size="sm" variant="outline" onClick={onCreate}>
            <Plus className="h-3.5 w-3.5" /> {isCo ? 'Add activity' : 'Add subject'}
          </Button>
        </div>
      </div>

      {query.isLoading && (
        <LoadingState label={isCo ? 'Loading co-curricular activities…' : 'Loading subjects…'} />
      )}
      {query.error && <ErrorBanner error={query.error} onRetry={() => void query.refetch()} />}
      {!query.isLoading && rows.length === 0 && (
        <EmptyState
          icon={Icon}
          title={isCo ? 'No co-curricular activities found' : 'No subjects found'}
          description={
            isCo
              ? 'Add activities such as Golden Work Education, Physical Education, Discipline or Cleanliness. They stay outside marks and results.'
              : 'Create the subject catalogue first, then attach subjects to each class.'
          }
          action={<Button onClick={onCreate}>{isCo ? 'Create activity' : 'Create subject'}</Button>}
        />
      )}

      {rows.length > 0 && (
        <motion.div
          variants={stagger()}
          initial="initial"
          animate="animate"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
        >
          {rows.map((row) => (
            <motion.div
              key={row.id}
              variants={scaleIn}
              className="group flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-4 transition-colors hover:border-[#99F6E4] hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      isCo ? 'bg-violet-50 text-violet-700' : 'bg-teal-50 text-[#0F766E]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">{row.name}</h3>
                    <p
                      className={`mt-0.5 font-mono text-[11px] font-semibold tracking-wide ${
                        isCo ? 'text-violet-700' : 'text-[#0F766E]'
                      }`}
                    >
                      {row.code}
                    </p>
                  </div>
                </div>
                <Pill tone={row.status === 'ACTIVE' ? 'success' : 'neutral'}>{row.status}</Pill>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-3">
                <span className="text-[10px] text-[#94A3B8]">
                  Updated {formatDate(row.updatedAt)}
                </span>
                <div className="flex items-center gap-1">
                  <Button size="xs" variant="outline" onClick={() => onEdit(row)}>
                    <Pencil className="h-3 w-3" /> Edit
                  </Button>
                  <Button size="xs" variant="ghost" onClick={() => onToggleStatus(row)}>
                    {row.status === 'ACTIVE' ? (
                      <Archive className="h-3 w-3" />
                    ) : (
                      <RotateCcw className="h-3 w-3" />
                    )}
                    {row.status === 'ACTIVE' ? 'Archive' : 'Restore'}
                  </Button>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}

function ClassFormModal({
  open,
  row,
  onClose,
}: {
  open: boolean;
  row?: SchoolClass;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const yearsQuery = useAcademicYears(open);
  const activeYear = (yearsQuery.data ?? []).find((year) => year.status === 'ACTIVE') ?? null;
  const [name, setName] = useState(row?.name ?? '');
  const [level, setLevel] = useState(String(row?.level ?? ''));

  const mutation = useMutation({
    mutationFn: () => {
      const parsed = Number(level);
      if (!activeYear) throw new Error('No active academic year. Set one from the top bar first.');
      if (!name.trim()) throw new Error('Class name is required.');
      if (!Number.isInteger(parsed) || parsed < 1)
        throw new Error('Level must be a positive whole number.');
      const body: ClassInput = { name: name.trim(), level: parsed };
      return row
        ? classApi.update(row.id, body)
        : classApi.create({ name: name.trim(), level: parsed });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      onClose();
    },
  });

  return (
    <Modal
      open={open}
      title={row ? `Edit ${row.name}` : 'Create class'}
      description="Levels drive automatic next-class promotion suggestions."
      onClose={onClose}
      size="sm"
      footer={
        <>
          
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={mutation.isPending} onClick={() => mutation.mutate()}>
            {row ? 'Save changes' : 'Create class'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorBanner error={mutation.error} />}
        <Field
          label="Academic year"
          htmlFor="class-year"
          hint="Change this from the academic year selector in the top bar."
        >
          <div
            id="class-year"
            className={`${inputClass} flex cursor-default items-center gap-2 bg-[#F8FAFC] text-[#334155]`}
          >
            <CalendarDays className="h-4 w-4 flex-none text-[#64748B]" />
            <span className="truncate font-semibold">
              {yearsQuery.isLoading
                ? 'Loading…'
                : activeYear
                  ? `${activeYear.name} (Active)`
                  : 'No active academic year'}
            </span>
          </div>
        </Field>
        <Field
          label="Class name"
          htmlFor="class-name"
          required
          hint="For example: Class 5 or Grade 5-A"
        >
          <TextInput
            id="class-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Class 5"
          />
        </Field>
        <Field
          label="Level"
          htmlFor="class-level"
          required
          hint="Numeric progression order; class 1 is level 1."
        >
          <TextInput
            id="class-level"
            type="number"
            min={1}
            value={level}
            onChange={(event) => setLevel(event.target.value)}
            placeholder="5"
          />
        </Field>
      </div>
    </Modal>
  );
}

function AssignCoScholasticModal({
  open,
  classRow,
  academicYearId,
  focusId,
  activities,
  assigned,
  onClose,
}: {
  open: boolean;
  classRow: SchoolClass;
  academicYearId?: string;
  focusId?: string;
  activities: CoScholasticActivity[];
  assigned: ClassCoScholasticActivity[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const focusRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open || !focusId) return;
    focusRef.current?.scrollIntoView({ block: 'nearest' });
  }, [open, focusId]);

  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(assigned.map((item) => item.activityId)),
  );

  const assignedIds = new Set(assigned.map((item) => item.activityId));
  const visibleActivities = activities.filter((activity) => {
    if (activity.status !== 'ACTIVE' && !assignedIds.has(activity.id)) return false;
    const term = search.trim().toLowerCase();
    return (
      !term ||
      activity.name.toLowerCase().includes(term) ||
      activity.code.toLowerCase().includes(term)
    );
  });

  const toggle = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (!academicYearId) throw new Error('Set an active academic year before assigning.');
      const existing = new Map(assigned.map((item) => [item.activityId, item]));

      for (const activityId of selected) {
        if (!existing.has(activityId)) {
          await coScholasticApi.addToClass(classRow.id, { academicYearId, activityId });
        }
      }
      for (const row of assigned) {
        if (!selected.has(row.activityId)) await coScholasticApi.removeFromClass(row.id);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['class-co-scholastic-activities'] });
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      onClose();
    },
  });

  return (
    <Modal
      open={open}
      icon={<Sparkles className="h-5 w-5" />}
      title="Assign co-curricular activities"
      description={`Choose co-curricular activities for ${classRow.name}. They are kept out of marks and results.`}
      onClose={onClose}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={mutation.isPending}
            disabled={!academicYearId}
            onClick={() => mutation.mutate()}
          >
            Save activities
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorBanner error={mutation.error} />}
        {!academicYearId && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            No active academic year is configured, so activities cannot be assigned yet.
          </div>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <TextInput
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search co-curricular activities"
            className="rounded-xl bg-[#F8FAFC] pl-10"
            aria-label="Search co-curricular activities to assign"
          />
        </div>

        <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
          {visibleActivities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] px-4 py-8 text-center text-xs text-[#64748B]">
              No activities match this search. Create them in the Co-curricular tab first.
            </div>
          ) : (
            visibleActivities.map((activity) => {
              const isSelected = selected.has(activity.id);
              const isFocused = activity.id === focusId;
              return (
                <div
                  key={activity.id}
                  ref={isFocused ? focusRef : undefined}
                  className={`flex items-center rounded-xl border p-3 transition-all ${
                    isSelected
                      ? 'border-violet-200 bg-gradient-to-r from-violet-50/80 to-white'
                      : 'border-[#EEF2F6] bg-white hover:border-violet-100 hover:bg-[#F8FAFC]'
                  } ${isFocused ? 'ring-2 ring-violet-400/40 shadow-md' : ''}`}
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggle(activity.id)}
                      className="h-4 w-4 shrink-0 rounded border-slate-300 accent-violet-600"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-[#0F172A]">
                        {activity.name}
                      </span>
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-violet-700">
                        {activity.code}
                        {activity.status !== 'ACTIVE' && ' · archived'}
                      </span>
                    </span>
                  </label>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}

function SubjectFormModal({
  open,
  row,
  onClose,
}: {
  open: boolean;
  row?: Subject;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(row?.name ?? '');
  const [code, setCode] = useState(row?.code ?? '');
  const mutation = useMutation({
    mutationFn: () => {
      if (!name.trim()) throw new Error('Subject name is required.');
      if (!code.trim()) throw new Error('Subject code is required.');
      const body: SubjectInput = { name: name.trim(), code: code.trim() };
      return row
        ? subjectApi.update(row.id, body)
        : subjectApi.create({ ...body, name: name.trim(), code: code.trim() });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['subjects'] });
      onClose();
    },
  });

  return (
    <Modal
      open={open}
      title={row ? `Edit ${row.name}` : 'Create subject'}
      description="Codes are stored in uppercase and must stay unique per school."
      onClose={onClose}
      size="sm"
      footer={
        <>
          
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={mutation.isPending} onClick={() => mutation.mutate()}>
            {row ? 'Save changes' : 'Create subject'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorBanner error={mutation.error} />}
        <Field label="Subject name" htmlFor="subject-name" required>
          <TextInput
            id="subject-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Mathematics"
          />
        </Field>
        <Field
          label="Subject code"
          htmlFor="subject-code"
          required
          hint="Short unique code, for example MATH."
        >
          <TextInput
            id="subject-code"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            placeholder="MATH"
          />
        </Field>
      </div>
    </Modal>
  );
}

function CoScholasticFormModal({
  open,
  row,
  onClose,
}: {
  open: boolean;
  row?: CoScholasticActivity;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(row?.name ?? '');
  const [code, setCode] = useState(row?.code ?? '');
  const mutation = useMutation({
    mutationFn: () => {
      if (!name.trim()) throw new Error('Activity name is required.');
      if (!code.trim()) throw new Error('Activity code is required.');
      const body: CoScholasticActivityInput = { name: name.trim(), code: code.trim() };
      return row
        ? coScholasticApi.update(row.id, body)
        : coScholasticApi.create({ ...body, name: name.trim(), code: code.trim() });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['co-scholastic-activities'] });
      onClose();
    },
  });

  return (
    <Modal
      open={open}
      title={row ? `Edit ${row.name}` : 'Create co-curricular activity'}
      description="Activities are managed separately and never feed marks or result calculation."
      onClose={onClose}
      size="sm"
      footer={
        <>
          
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={mutation.isPending} onClick={() => mutation.mutate()}>
            {row ? 'Save changes' : 'Create activity'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.error && <ErrorBanner error={mutation.error} />}
        <Field label="Activity name" htmlFor="activity-name" required>
          <TextInput
            id="activity-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Golden Work Education, Physical Education, Discipline, Cleanliness"
          />
        </Field>
        <Field
          label="Activity code"
          htmlFor="activity-code"
          required
          hint="Short unique code, for example GWE, PHYED, DISC or CLEAN."
        >
          <TextInput
            id="activity-code"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            placeholder="PHYED"
          />
        </Field>
      </div>
    </Modal>
  );
}

function ConfirmModal({
  title,
  description,
  label,
  onClose,
  run,
}: {
  title: string;
  description: string;
  label: string;
  onClose: () => void;
  run: () => Promise<unknown>;
}) {
  const mutation = useMutation({ mutationFn: run, onSuccess: onClose });
  return (
    <Modal
      open
      title={title}
      description={description}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" loading={mutation.isPending} onClick={() => mutation.mutate()}>
            {label}
          </Button>
        </>
      }
    >
      {mutation.error ? (
        <ErrorBanner error={mutation.error} />
      ) : (
        <p className="text-xs text-[#64748B]">
          This action can be reversed later where supported.
        </p>
      )}
    </Modal>
  );
}
