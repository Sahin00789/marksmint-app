import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { m } from 'framer-motion';
import dayjs from 'dayjs';
import {
  AlertTriangle,
  Award,
  CalendarClock,
  ClipboardList,
  Layers,
  Pencil,
  Plus,
  Printer,
  ShieldCheck,
  Trash2,
  UserPlus} from 'lucide-react';
import { CLASS_CARD_PALETTES, ExamCard } from '../../../components/academic/ExamCard.js';
import { listItem, stagger } from '../../../components/motion/animations.js';
import { ExamFormModal } from '../components/ExamFormModal.js';
import {
  EvaluationSchedulePrintModal,
  type SchedulePrintClass} from '../components/EvaluationSchedulePrintModal.js';
import { GradeBandsModal } from '../../../components/profile/GradeBandsModal.js';
import { PageHeader } from '../../../components/ui/PageHeader.js';


import { Button } from '../../../components/ui/Button.js';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.js';
import { Modal } from '../../../components/ui/Modal.js';
import { EmptyState, ErrorBanner, LoadingState, Pill } from '../../../components/ui/Feedback.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import { classApi } from '../../../services/endpoints/academic.api.js';
import {
  examApi,
  type CreateSubjectConfigInput,
  type SubjectEvaluationInput} from '../../../services/endpoints/exams.api.js';
import { gradingApi } from '../../../services/endpoints/grading.api.js';
import { assignmentApi, teacherApi } from '../../../services/endpoints/teachers.api.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { notifyError, notifySuccess } from '../../../utils/toast.js';
import type {
  ExamEvaluationType,
  ExamSubjectConfig,
  ExamSummary,
  ExaminationDetail} from '../../../types/domain.js';

type ExamJob = 'add-class' | 'schedule' | 'assign-teacher';

interface EvaluationDraft {
  fullMarks: string;
  examDate: string;
  startTime: string;
  endTime: string;
}

type EvaluationDrafts = Partial<Record<ExamEvaluationType, EvaluationDraft>>;

interface ScheduleDraft {
  examDate: string;
  startTime: string;
  endTime: string;
}

type ScheduleDrafts = Partial<Record<ExamEvaluationType, ScheduleDraft>>;

const EVALUATION_LABELS: Record<ExamEvaluationType, string> = {
  WRITTEN: 'Written',
  ORAL: 'Oral',
};

function defaultEvaluationDrafts(exam: ExaminationDetail | undefined): EvaluationDrafts {
  return Object.fromEntries(
    (exam?.evaluations ?? []).map((item) => [
      item.type,
      {
        fullMarks: '100',
        examDate: '',
        startTime: '',
        endTime: '',
      },
    ]),
  ) as EvaluationDrafts;
}

function validateEvaluationDrafts(
  drafts: EvaluationDrafts,
  exam: ExaminationDetail,
  label: string,
): SubjectEvaluationInput[] {
  return exam.evaluations.map((enabled) => {
    const draft = drafts[enabled.type];
    if (!draft) throw new Error(`Missing ${EVALUATION_LABELS[enabled.type]} configuration for ${label}.`);
    const fullMarks = Number(draft.fullMarks);
    if (!draft.fullMarks.trim() || !Number.isFinite(fullMarks) || fullMarks <= 0) {
      throw new Error(`${EVALUATION_LABELS[enabled.type]} full marks must be greater than zero for ${label}.`);
    }
    const examDate = draft.examDate.trim();
    const startTime = draft.startTime.trim();
    const endTime = draft.endTime.trim();
    const filled = [examDate, startTime, endTime].filter(Boolean).length;
    if (filled === 0) {
      return { type: enabled.type, fullMarks, examDate: '', startTime: '', endTime: '' };
    }
    if (filled !== 3) {
      throw new Error(
        `Set the date, start time and end time together for ${EVALUATION_LABELS[enabled.type]} · ${label}.`,
      );
    }
    if (endTime <= startTime) {
      throw new Error(`${EVALUATION_LABELS[enabled.type]} end time must be after the start time for ${label}.`);
    }
    return { type: enabled.type, fullMarks, examDate, startTime, endTime };
  });
}
function configuredEvaluationDrafts(
  evaluations: Array<{
    type: ExamEvaluationType;
    fullMarks: number;
    examDate: string;
    startTime: string;
    endTime: string;
  }>,
): EvaluationDrafts {
  return Object.fromEntries(
    evaluations.map((item) => [
      item.type,
      {
        fullMarks: String(item.fullMarks),
        examDate: item.examDate,
        startTime: item.startTime,
        endTime: item.endTime,
      },
    ]),
  ) as EvaluationDrafts;
}

export const ExaminationsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { year: activeYear } = useActiveAcademicYear();
  const [createOpen, setCreateOpen] = useState(false);
  const [gradeBandsOpen, setGradeBandsOpen] = useState(false);
  const [jobModal, setJobModal] = useState<{
    examId: string;
    examName: string;
    job: ExamJob;
  } | null>(null);
  const [editingExam, setEditingExam] = useState<ExamSummary | null>(null);
  const [deleteModal, setDeleteModal] = useState<{
    examId: string;
    examName: string;
  } | null>(null);
  const [deleteName, setDeleteName] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState<unknown>(null);

  const closeDeleteModal = () => {
    setDeleteModal(null);
    setDeleteName('');
    setDeleteReason('');
    setDeleteError(null);
  };

  const classesQuery = useQuery({
    queryKey: ['classes', 'ACTIVE'],
    queryFn: () => classApi.list('ACTIVE'),
    staleTime: 5 * 60_000,
  });
  const examsQuery = useQuery({
    queryKey: ['examinations', { academicYearId: activeYear?.id }],
    queryFn: () =>
      examApi.list({
        academicYearId: activeYear?.id,
      }),
    staleTime: 30_000,
  });
  const schemesQuery = useQuery({
    queryKey: ['grading-schemes', 'ACTIVE'],
    queryFn: () => gradingApi.listSchemes('ACTIVE'),
    staleTime: 5 * 60_000,
  });

  const classes = classesQuery.data ?? [];
  const exams = examsQuery.data ?? [];
  const schemes = schemesQuery.data ?? [];
  const defaultScheme = schemes.find((scheme) => scheme.isDefault) ?? schemes[0];
  const nextSequenceNumber = useMemo(
    () => exams.reduce((max, exam) => Math.max(max, exam.sequenceNumber), 0) + 1,
    [exams],
  );
  const gradeBands = [...(defaultScheme?.bands ?? [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
  );

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!deleteModal) throw new Error('Select an examination.');
      if (deleteName.trim() !== deleteModal.examName) {
        throw new Error('Type the examination name exactly.');
      }
      return examApi.remove(
        deleteModal.examId,
        deleteName.trim(),
        deleteReason.trim() || undefined,
      );
    },
    meta: { toast: false },
    onSuccess: async () => {
      notifySuccess('Examination deleted.');
      await queryClient.invalidateQueries({ queryKey: ['examinations'] });
      await queryClient.invalidateQueries({ queryKey: ['examination'] });
      closeDeleteModal();
    },
    onError: (error) => {
      setDeleteError(error);
      notifyError(error, 'Could not delete examination');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examinations Management"
        description="Configure enabled evaluation types, class-subject marks and schedules, and teacher grading authorizations."
        breadcrumbs={[{ label: 'Operations' }, { label: 'Examinations' }]}
        iconAccent={SCREEN_ACCENTS.examinations}
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Create Examination
          </Button>
        }
      />

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">Grade ranges</p>
              <span className="text-xs font-semibold text-[#0F172A]">
                {defaultScheme ? defaultScheme.name : 'No active grading scheme'}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#94A3B8]">Bands used for exam grading and result previews.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setGradeBandsOpen(true)}>
            <Award className="h-3.5 w-3.5" /> Configure
          </Button>
        </div>

        {schemesQuery.isLoading ? (
          <p className="mt-2 text-xs text-[#64748B]">Loading grade ranges…</p>
        ) : !defaultScheme ? (
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
            No active grading scheme. Configure grade ranges to enable grading.
          </p>
        ) : gradeBands.length === 0 ? (
          <p className="mt-2 text-xs text-[#64748B]">No grade bands configured yet.</p>
        ) : (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {gradeBands.map((band) => (
              <div
                key={band.id ?? `${band.grade}-${band.sortOrder}`}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] leading-tight ${
                  band.isPass
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                    : 'border-rose-200 bg-rose-50/70 text-rose-900'
                }`}
                title={`${band.grade}: ${band.minPercentage}%–${band.maxPercentage}% · ${band.isPass ? 'Pass' : 'Fail'}`}
              >
                <span className="font-bold text-[#0F172A]">{band.grade}</span>
                <span className="text-[#475569]">
                  {band.minPercentage}–{band.maxPercentage}%
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {examsQuery.isLoading && <LoadingState label="Loading examinations…" />}
      {examsQuery.error && (
        <ErrorBanner error={examsQuery.error} onRetry={() => void examsQuery.refetch()} />
      )}
      {!examsQuery.isLoading && !examsQuery.error && exams.length === 0 && (
        <EmptyState
          title="No examinations found"
          description="Create an examination to configure class subjects, evaluations and marksheets."
          icon={ClipboardList}
          action={
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
            >
              Create Examination
            </button>
          }
        />
      )}

      <m.div
        variants={stagger()}
        initial="initial"
        animate="animate"
        className="grid grid-cols-1 gap-5 xl:grid-cols-2"
      >
        {exams.map((exam) => (
          <m.div key={exam.id} variants={listItem} className="min-w-0">
            <ExamCard
              exam={exam}
              headerActions={
                <>
                  <button
                    type="button"
                    aria-label={`Edit ${exam.name}`}
                    title={
                      exam.status === 'LOCKED'
                        ? 'Unpublish the results before editing'
                        : `Edit ${exam.name}`
                    }
                    disabled={exam.status === 'LOCKED'}
                    onClick={() => setEditingExam(exam)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${exam.name}`}
                    title={`Delete ${exam.name}`}
                    onClick={() => {
                      setDeleteModal({ examId: exam.id, examName: exam.name });
                      setDeleteName('');
                      setDeleteReason('');
                      setDeleteError(null);
                    }}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rose-100 bg-rose-50 text-rose-600 transition-colors hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </>
              }
              footer={
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      setJobModal({ examId: exam.id, examName: exam.name, job: 'add-class' })
                    }
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#6D28D9] sm:w-auto sm:justify-start"
                  >
                    <Layers className="h-4 w-4" />
                    Class &amp; subject setup
                  </button>
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                    <button
                      type="button"
                      onClick={() =>
                        setJobModal({ examId: exam.id, examName: exam.name, job: 'schedule' })
                      }
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm font-semibold text-[#334155] transition-colors hover:border-violet-200 hover:bg-violet-50/60"
                    >
                      <CalendarClock className="h-4 w-4 text-violet-600" />
                      Schedule
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setJobModal({ examId: exam.id, examName: exam.name, job: 'assign-teacher' })
                      }
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm font-semibold text-[#334155] transition-colors hover:border-violet-200 hover:bg-violet-50/60"
                    >
                      <UserPlus className="h-4 w-4 text-violet-600" />
                      Assign teacher
                    </button>
                  </div>
                </div>
              }
            />
          </m.div>
        ))}
      </m.div>

      <GradeBandsModal open={gradeBandsOpen} onClose={() => setGradeBandsOpen(false)} />

      <AddClassJobModal
        key={jobModal?.job === 'add-class' ? jobModal.examId : 'add-class-none'}
        open={jobModal?.job === 'add-class'}
        examId={jobModal?.job === 'add-class' ? jobModal.examId : ''}
        examName={jobModal?.job === 'add-class' ? jobModal.examName : ''}
        allClasses={classes}
        schemes={schemes}
        onClose={() => setJobModal(null)}
        onDone={() => {
          void queryClient.invalidateQueries({ queryKey: ['examinations'] });
          void queryClient.invalidateQueries({ queryKey: ['examination'] });
          setJobModal(null);
        }}
      />

      <ScheduleJobModal
        key={jobModal?.job === 'schedule' ? jobModal.examId : 'schedule-none'}
        open={jobModal?.job === 'schedule'}
        examId={jobModal?.job === 'schedule' ? jobModal.examId : ''}
        examName={jobModal?.job === 'schedule' ? jobModal.examName : ''}
        onClose={() => setJobModal(null)}
        onDone={() => {
          void queryClient.invalidateQueries({ queryKey: ['examinations'] });
          void queryClient.invalidateQueries({ queryKey: ['examination'] });
          setJobModal(null);
        }}
      />

      <AssignTeacherJobModal
        key={jobModal?.job === 'assign-teacher' ? jobModal.examId : 'assign-teacher-none'}
        open={jobModal?.job === 'assign-teacher'}
        examId={jobModal?.job === 'assign-teacher' ? jobModal.examId : ''}
        examName={jobModal?.job === 'assign-teacher' ? jobModal.examName : ''}
        onClose={() => setJobModal(null)}
        onDone={() => {
          void queryClient.invalidateQueries({ queryKey: ['examinations'] });
          void queryClient.invalidateQueries({ queryKey: ['examination'] });
          void queryClient.invalidateQueries({ queryKey: ['teacher-subject-assignments'] });
          void queryClient.invalidateQueries({ queryKey: ['teacher'] });
          setJobModal(null);
        }}
      />

      <Modal
        open={Boolean(deleteModal)}
        onClose={closeDeleteModal}
        title="Delete examination"
        description={
          deleteModal
            ? `This permanently removes ${deleteModal.examName} and its configuration. Type the name to confirm.`
            : 'Delete an examination.'
        }
        icon={<Trash2 className="h-5 w-5" />}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={closeDeleteModal}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#64748B] hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={
                !deleteModal ||
                deleteName.trim() !== deleteModal.examName ||
                deleteMutation.isPending
              }
              onClick={() => {
                setDeleteError(null);
                deleteMutation.mutate();
              }}
              className="rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991B1B] disabled:opacity-50"
            >
              {deleteMutation.isPending ? 'Deleting…' : 'Delete examination'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {deleteError != null && (
            <ErrorBanner error={deleteError} title="Could not delete examination" />
          )}
          {deleteModal && (
            <>
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Only draft or marks-open examinations without entered marks or published results
                  can be deleted. This cannot be undone.
                </span>
              </div>
              <label className="block text-xs font-semibold text-[#334155]">
                Type the examination name
                <input
                  type="text"
                  value={deleteName}
                  onChange={(event) => setDeleteName(event.target.value)}
                  placeholder={deleteModal.examName}
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                />
                <span className="mt-1 block text-[11px] font-normal text-[#64748B]">
                  Exactly: <strong>{deleteModal.examName}</strong>
                </span>
              </label>
              <label className="block text-xs font-semibold text-[#334155]">
                Reason (optional)
                <textarea
                  rows={2}
                  value={deleteReason}
                  onChange={(event) => setDeleteReason(event.target.value)}
                  placeholder="e.g. Created by mistake during setup"
                  className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#B91C1C]"
                />
              </label>
            </>
          )}
        </div>
      </Modal>

      <div className="flex items-start gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 text-xs text-[#64748B] shadow-xs">
        <ShieldCheck className="h-5 w-5 shrink-0 text-[#0F766E]" />
        <span>
          <strong>Lifecycle:</strong> Examinations start unlocked for marks entry. Publishing
          results locks the examination and unpublishing unlocks it again. Publication covers every
          class of the examination; examinations with entered marks or published results cannot be
          deleted.
        </span>
      </div>

      {createOpen && (
        <ExamFormModal
          open
          academicYearId={activeYear?.id}
          academicYearName={activeYear?.name}
          academicYearActive={activeYear?.status === 'ACTIVE'}
          nextSequenceNumber={nextSequenceNumber}
          onClose={() => setCreateOpen(false)}
          onCreated={(exam) => {
            setCreateOpen(false);
            setJobModal({ examId: exam.id, examName: exam.name, job: 'add-class' });
          }}
        />
      )}

      {editingExam && (
        <ExamFormModal
          key={editingExam.id}
          open
          exam={editingExam}
          onClose={() => setEditingExam(null)}
          onUpdated={() => setEditingExam(null)}
        />
      )}
    </div>
  );
};

function AddClassJobModal({
  open,
  examId,
  examName,
  allClasses,
  schemes,
  onClose,
  onDone,
}: {
  open: boolean;
  examId: string;
  examName: string;
  allClasses: Array<{ id: string; name: string; status: string }>;
  schemes: Array<{ id: string; name: string; isDefault: boolean; bands?: unknown[] }>;
  onClose: () => void;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [selections, setSelections] = useState<
    Record<string, Record<string, { enabled: boolean; evaluations: EvaluationDrafts }>>
  >({});
  const [error, setError] = useState<string | null>(null);
  const [activeClassId, setActiveClassId] = useState<string | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<{
    subjectName: string;
    subjectConfigId: string;
  } | null>(null);
  const [pendingBulkRemoval, setPendingBulkRemoval] = useState<{
    classId: string;
    className: string;
    subjectConfigIds: string[];
  } | null>(null);

  const examQuery = useQuery({
    queryKey: ['examination', examId],
    queryFn: () => examApi.get(examId),
    enabled: open && examId.length > 0,
    staleTime: 10_000,
  });

  const exam = examQuery.data as ExaminationDetail | undefined;
  const activeClasses = useMemo(
    () => allClasses.filter((item) => item.status === 'ACTIVE'),
    [allClasses],
  );

  useEffect(() => {
    if (!open || activeClasses.length === 0) return;
    if (!activeClassId || !activeClasses.some((item) => item.id === activeClassId)) {
      setActiveClassId(activeClasses[0].id);
    }
  }, [open, activeClasses, activeClassId]);

  const allSubjectsQuery = useQuery({
    queryKey: [
      'exam-class-subjects-all',
      examId,
      exam?.academicYear.id,
      activeClasses.map((item) => item.id).join(','),
    ],
    queryFn: async () => {
      const entries = await Promise.all(
        activeClasses.map(async (schoolClass) => [
          schoolClass.id,
          await classApi.listSubjects(schoolClass.id, exam!.academicYear.id),
        ] as const),
      );
      return Object.fromEntries(entries) as Record<
        string,
        Array<{ subjectId: string; subjectName: string; subjectCode: string; subjectStatus: string }>
      >;
    },
    enabled: open && Boolean(exam && activeClasses.length > 0),
    staleTime: 5 * 60_000,
  });

  const defaultScheme = schemes.find((scheme) => scheme.isDefault) ?? schemes[0];
  const resolvedSchemeId = defaultScheme?.id ?? '';

  const examClassByClassId = new Map((exam?.classes ?? []).map((item) => [item.classId, item]));

  const getSelection = (classId: string, subjectId: string) =>
    selections[classId]?.[subjectId] ?? {
      enabled: false,
      evaluations: defaultEvaluationDrafts(exam),
    };

  const updateSelection = (
    classId: string,
    subjectId: string,
    patch: Partial<{ enabled: boolean; evaluations: EvaluationDrafts }>,
  ) => {
    setSelections((current) => {
      const classSel = current[classId] ?? {};
      const prev = classSel[subjectId] ?? {
        enabled: false,
        evaluations: defaultEvaluationDrafts(exam),
      };
      return {
        ...current,
        [classId]: {
          ...classSel,
          [subjectId]: { ...prev, ...patch },
        },
      };
    });
  };

  const updateEvaluation = (
    classId: string,
    subjectId: string,
    type: ExamEvaluationType,
    patch: Partial<EvaluationDraft>,
  ) => {
    const current = getSelection(classId, subjectId);
    updateSelection(classId, subjectId, {
      evaluations: {
        ...current.evaluations,
        [type]: {
          ...(current.evaluations[type] ?? {
            fullMarks: '100',
            examDate: '',
            startTime: '',
            endTime: '',
          }),
          ...patch,
        },
      },
    });
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (!exam) throw new Error('Examination not loaded.');
      if (exam.status === 'LOCKED') {
        throw new Error('Unpublish the results before changing classes and subjects.');
      }
      if (!resolvedSchemeId) throw new Error('Create an active grading scheme first.');

      const subjectsByClass = allSubjectsQuery.data ?? {};
      const tasks: Array<{
        classId: string;
        subjectId: string;
        evaluations: SubjectEvaluationInput[];
      }> = [];

      for (const schoolClass of activeClasses) {
        const subjects = (subjectsByClass[schoolClass.id] ?? []).filter(
          (row) => row.subjectStatus === 'ACTIVE',
        );
        const examClass = examClassByClassId.get(schoolClass.id);
        const configured = new Set((examClass?.subjects ?? []).map((s) => s.subjectId));
        for (const subject of subjects) {
          if (configured.has(subject.subjectId)) continue;
          const sel = getSelection(schoolClass.id, subject.subjectId);
          if (!sel.enabled) continue;
          const label = `${schoolClass.name} · ${subject.subjectName}`;
          tasks.push({
            classId: schoolClass.id,
            subjectId: subject.subjectId,
            evaluations: validateEvaluationDrafts(sel.evaluations, exam, label),
          });
        }
      }

      if (tasks.length === 0) {
        throw new Error('Select at least one subject to add.');
      }

      let examDetail: ExaminationDetail = exam;
      const classConfigIdCache = new Map<string, string>();
      for (const item of examDetail.classes) classConfigIdCache.set(item.classId, item.id);

      const missingClassIds = [
        ...new Set(
          tasks
            .map((task) => task.classId)
            .filter((classId) => !classConfigIdCache.has(classId)),
        ),
      ];
      if (missingClassIds.length > 0) {
        // Keep each request under the server's 100-class batch cap.
        for (let index = 0; index < missingClassIds.length; index += 100) {
          examDetail = await examApi.addClasses(
            examId,
            missingClassIds.slice(index, index + 100),
          );
          for (const item of examDetail.classes) classConfigIdCache.set(item.classId, item.id);
        }
      }

      const configs: Array<CreateSubjectConfigInput & { classConfigId: string }> = tasks.map(
        (task) => {
          const classConfigId = classConfigIdCache.get(task.classId);
          if (!classConfigId) {
            throw new Error('Could not add the selected class to this examination.');
          }
          return {
            classConfigId,
            subjectId: task.subjectId,
            evaluations: task.evaluations,
            gradingSchemeId: resolvedSchemeId,
            status: 'ACTIVE',
          };
        },
      );

      // Keep each request under the server's 500-config batch cap.
      let result: ExaminationDetail = examDetail;
      for (let index = 0; index < configs.length; index += 500) {
        result = await examApi.createSubjects(examId, configs.slice(index, index + 500));
      }
      return result;
    },
    onSuccess: () => {
      setSelections({});
      setError(null);
      onDone();
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const configuredMutation = useMutation({
    mutationFn: async ({
      subjectConfigId,
      evaluations,
    }: {
      subjectConfigId: string;
      evaluations: SubjectEvaluationInput[];
    }) => examApi.updateSubject(subjectConfigId, { evaluations }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['examination', examId] }),
        queryClient.invalidateQueries({ queryKey: ['examinations'] }),
      ]);
      setSelections({});
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const removeMutation = useMutation({
    mutationFn: (subjectConfigId: string) => examApi.deleteSubject(subjectConfigId),
    onSuccess: (updated) => {
      queryClient.setQueryData(['examination', examId], updated);
      void queryClient.invalidateQueries({ queryKey: ['examinations'] });
      setSelections({});
      setError(null);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const bulkRemoveMutation = useMutation({
    mutationFn: async (subjectConfigIds: string[]) => {
      if (subjectConfigIds.length === 0) return exam;
      return examApi.deleteSubjects(examId, subjectConfigIds);
    },
    onSuccess: (updated) => {
      if (updated) queryClient.setQueryData(['examination', examId], updated);
      void queryClient.invalidateQueries({ queryKey: ['examinations'] });
      void queryClient.invalidateQueries({ queryKey: ['examination', examId] });
      setSelections({});
      setError(null);
      setPendingBulkRemoval(null);
    },
    onError: (err) => {
      setError(apiErrorMessage(err));
      void queryClient.invalidateQueries({ queryKey: ['examination', examId] });
    },
  });

  const setAllUnconfigured = (classId: string, subjectIds: string[], enabled: boolean) => {
    setSelections((current) => {
      const classSelections = current[classId] ?? {};
      const next = { ...classSelections };
      for (const subjectId of subjectIds) {
        const previous = next[subjectId] ?? {
          enabled: false,
          evaluations: defaultEvaluationDrafts(exam),
        };
        next[subjectId] = { ...previous, enabled };
      }
      return { ...current, [classId]: next };
    });
    setError(null);
  };

  const enableAllSubjects = (classId: string, subjectIds: string[]) => {
    setAllUnconfigured(classId, subjectIds, true);
  };

  const disableAllSubjects = (current: {
    schoolClass: { id: string; name: string };
    subjects: Array<{ subjectId: string }>;
    examClass?: { subjects: ExamSubjectConfig[] };
  }) => {
    const unconfiguredIds = current.subjects
      .filter((subject) => !current.examClass?.subjects.some((item) => item.subjectId === subject.subjectId))
      .map((subject) => subject.subjectId);
    const subjectConfigIds = (current.examClass?.subjects ?? []).map((item) => item.id);
    if (subjectConfigIds.length > 0) {
      setError(null);
      setPendingBulkRemoval({
        classId: current.schoolClass.id,
        className: current.schoolClass.name,
        subjectConfigIds,
      });
      return;
    }
    setAllUnconfigured(current.schoolClass.id, unconfiguredIds, false);
  };

  const beginConfiguredEdit = (
    classId: string,
    subjectId: string,
    configured: ExamSubjectConfig,
  ) => {
    updateSelection(classId, subjectId, {
      enabled: true,
      evaluations: configuredEvaluationDrafts(configured.evaluations),
    });
    setError(null);
  };

  const cancelConfiguredEdit = (
    classId: string,
    subjectId: string,
    configured: ExamSubjectConfig,
  ) => {
    updateSelection(classId, subjectId, {
      enabled: false,
      evaluations: configuredEvaluationDrafts(configured.evaluations),
    });
    setError(null);
  };

  const saveConfiguredEdit = (
    classId: string,
    subjectId: string,
    configured: ExamSubjectConfig,
    label: string,
  ) => {
    if (!exam) return;
    try {
      const evaluations = validateEvaluationDrafts(
        getSelection(classId, subjectId).evaluations,
        exam,
        label,
      );
      setError(null);
      configuredMutation.mutate({ subjectConfigId: configured.id, evaluations });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid evaluation configuration.');
    }
  };

  const subjectsByClass = allSubjectsQuery.data ?? {};
  const classSummaries = activeClasses.map((schoolClass) => {
    const subjects = (subjectsByClass[schoolClass.id] ?? []).filter(
      (row) => row.subjectStatus === 'ACTIVE',
    );
    const examClass = examClassByClassId.get(schoolClass.id);
    const configured = new Set((examClass?.subjects ?? []).map((s) => s.subjectId));
    const configuredCount = subjects.filter((subject) => configured.has(subject.subjectId)).length;
    const selectedCount = subjects.filter(
      (subject) =>
        !configured.has(subject.subjectId) &&
        (selections[schoolClass.id]?.[subject.subjectId]?.enabled ?? false),
    ).length;
    return {
      schoolClass,
      subjects,
      examClass,
      configuredMap: new Map((examClass?.subjects ?? []).map((s) => [s.subjectId, s])),
      configuredCount,
      selectedCount,
      coverage: subjects.length === 0 ? 100 : Math.round(((configuredCount + selectedCount) / subjects.length) * 100),
    };
  });
  const selectedCount = classSummaries.reduce((sum, item) => sum + item.selectedCount, 0);
  const totalConfigured = classSummaries.reduce((sum, item) => sum + item.configuredCount, 0);
  const totalSubjects = classSummaries.reduce((sum, item) => sum + item.subjects.length, 0);

  const canSubmit =
    Boolean(exam) &&
    exam!.status !== 'LOCKED' &&
    selectedCount > 0 &&
    Boolean(resolvedSchemeId) &&
    !mutation.isPending &&
    !allSubjectsQuery.isLoading;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Class & subject setup"
      description={
        examName
          ? `Set up classes and subjects for ${examName}. Toggle subjects on and set full marks for each enabled evaluation. Dates and times are set in the Schedule modal.`
          : 'Set up classes and subjects. Toggle subjects on and set full marks for each enabled evaluation. Dates and times are set in the Schedule modal.'
      }
      icon={<Layers className="h-5 w-5" />}
      size="xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-[#64748B] hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => {
              setError(null);
              mutation.mutate();
            }}
            className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving…' : `Add selected (${selectedCount})`}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorBanner error={new Error(error)} title="Could not configure classes and subjects" />}
        {examQuery.isLoading && <LoadingState label="Loading examination…" />}
        {examQuery.error && (
          <ErrorBanner
            error={examQuery.error}
            title="Could not load examination"
            onRetry={() => void examQuery.refetch()}
          />
        )}
        {exam && exam.status === 'LOCKED' && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Unpublish the results before changing classes and subjects.
          </p>
        )}
        {!defaultScheme && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            No active grading scheme found. Configure grade ranges before adding subjects.
          </p>
        )}
        {exam && exam.status !== 'LOCKED' && (
          <>
            {allSubjectsQuery.isLoading && <LoadingState label="Loading classes and subjects…" />}
            {allSubjectsQuery.error && (
              <ErrorBanner
                error={allSubjectsQuery.error}
                title="Could not load class subjects"
                onRetry={() => void allSubjectsQuery.refetch()}
              />
            )}
            {!allSubjectsQuery.isLoading && !allSubjectsQuery.error && activeClasses.length === 0 && (
              <p className="text-xs text-[#64748B]">No active classes available.</p>
            )}
            {!allSubjectsQuery.isLoading && !allSubjectsQuery.error && activeClasses.length > 0 && (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">Setup progress</p>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">
                        {totalConfigured} of {totalSubjects} subjects configured · {selectedCount} ready to add
                      </p>
                    </div>
                    <span className="rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-[#0F766E]">
                      {totalSubjects === 0
                        ? 100
                        : Math.round(((totalConfigured + selectedCount) / totalSubjects) * 100)}
                      % covered
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className="h-full rounded-full bg-[#0F766E] transition-all"
                      style={{
                        width: `${
                          totalSubjects === 0
                            ? 100
                            : Math.round(((totalConfigured + selectedCount) / totalSubjects) * 100)
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div className="flex gap-2 overflow-x-auto border-b border-[#E2E8F0] pb-2">
                  {classSummaries.map((item, classIndex) => {
                    const isActive = item.schoolClass.id === activeClassId;
                    const palette = CLASS_CARD_PALETTES[classIndex % CLASS_CARD_PALETTES.length]!;
                    return (
                      <button
                        key={item.schoolClass.id}
                        type="button"
                        onClick={() => setActiveClassId(item.schoolClass.id)}
                        className={`min-w-[150px] rounded-xl border px-3 py-2 text-left transition ${palette.card} ${
                          isActive ? 'shadow-md ring-2 ring-slate-400/30' : 'hover:brightness-[0.98]'
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black text-[#0F172A]">{item.schoolClass.name}</span>
                          {isActive && <Pill tone="success">Selected</Pill>}
                        </span>
                        <span className="mt-1 block text-[10px] text-[#64748B]">
                          {item.configuredCount + item.selectedCount} / {item.subjects.length} covered · {item.coverage}%
                        </span>
                        <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/70">
                          <span
                            className={`block h-full rounded-full bg-gradient-to-r ${palette.accent}`}
                            style={{ width: `${item.coverage}%` }}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {(() => {
                  const current =
                    classSummaries.find((item) => item.schoolClass.id === activeClassId) ??
                    classSummaries[0];
                  if (!current) return null;
                  return (
                    <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] bg-slate-50 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#0F172A]">{current.schoolClass.name}</span>
                          {current.examClass ? (
                            <Pill tone="success">In exam</Pill>
                          ) : (
                            <Pill tone="neutral">Not added</Pill>
                          )}
                          <span className="text-[11px] text-[#64748B]">
                            {current.subjects.length} subjects · {current.configuredCount} configured
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                          <button
                            type="button"
                            disabled={
                              current.subjects.length === 0 ||
                              bulkRemoveMutation.isPending ||
                              mutation.isPending
                            }
                            onClick={() =>
                              enableAllSubjects(
                                current.schoolClass.id,
                                current.subjects
                                  .filter(
                                    (subject) =>
                                      !current.examClass?.subjects.some(
                                        (item) => item.subjectId === subject.subjectId,
                                      ),
                                  )
                                  .map((subject) => subject.subjectId),
                              )
                            }
                            className="inline-flex items-center justify-center rounded-xl border border-teal-200 bg-white px-3 py-2 text-[11px] font-semibold text-[#0F766E] hover:bg-teal-50 disabled:opacity-50"
                          >
                            Enable all
                          </button>
                          <button
                            type="button"
                            disabled={
                              current.subjects.length === 0 ||
                              bulkRemoveMutation.isPending ||
                              removeMutation.isPending ||
                              mutation.isPending
                            }
                            onClick={() => disableAllSubjects(current)}
                            className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-white px-3 py-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            Disable all
                          </button>
                        </div>
                      </div>
                      {current.subjects.length === 0 ? (
                        <p className="px-3 py-4 text-xs text-[#64748B]">No active subjects in this class.</p>
                      ) : (
                        <div>
                          <div className="hidden grid-cols-[minmax(0,1fr)_minmax(170px,auto)_auto] gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-[#94A3B8] sm:grid">
                            <span>Subject</span>
                            <span>Full marks</span>
                            <span>Status</span>
                          </div>
                          {current.subjects.map((subject) => {
                            const configured = current.configuredMap.get(subject.subjectId);
                            const sel = getSelection(current.schoolClass.id, subject.subjectId);
                            const isEditing = Boolean(configured && sel.enabled);
                            return (
                              <div
                                key={subject.subjectId}
                                className="grid gap-3 border-b border-[#E2E8F0] px-3 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_minmax(170px,auto)_auto] sm:items-center sm:gap-4 sm:px-4"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(configured) || sel.enabled}
                                    disabled={
                                      mutation.isPending ||
                                      removeMutation.isPending ||
                                      (Boolean(configured) && exam.status === 'LOCKED')
                                    }
                                    onChange={(event) => {
                                      if (configured) {
                                        if (!event.target.checked) {
                                          setError(null);
                                          setPendingRemoval({
                                            subjectName: subject.subjectName,
                                            subjectConfigId: configured.id,
                                          });
                                        }
                                        return;
                                      }
                                      updateSelection(current.schoolClass.id, subject.subjectId, {
                                        enabled: event.target.checked,
                                      });
                                    }}
                                    className="h-4 w-4 shrink-0 rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E] disabled:opacity-50"
                                  />
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-[#0F172A]">
                                      {subject.subjectName}
                                      <span className="ml-1 font-normal text-[#64748B]">
                                        ({subject.subjectCode})
                                      </span>
                                    </p>
                                    <p className="mt-0.5 text-[10px] text-[#94A3B8]">
                                      {configured
                                        ? removeMutation.isPending
                                          ? 'Removing…'
                                          : 'Saved to examination'
                                        : sel.enabled
                                          ? 'Will be added on save'
                                          : 'Not included'}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                  {configured && !isEditing ? (
                                    configured.evaluations.length > 0 ? (
                                      configured.evaluations.map((evaluation) => (
                                        <Pill key={evaluation.type} tone="neutral">
                                          {EVALUATION_LABELS[evaluation.type]} {evaluation.fullMarks}
                                        </Pill>
                                      ))
                                    ) : (
                                      <Pill tone="neutral">No marks set</Pill>
                                    )
                                  ) : sel.enabled ? (
                                    <div className="w-full space-y-1.5">
                                      {exam.evaluations.map((enabled) => {
                                        const draft = sel.evaluations[enabled.type] ?? {
                                          fullMarks: '100',
                                          examDate: '',
                                          startTime: '',
                                          endTime: '',
                                        };
                                        return (
                                          <div key={enabled.type} className="flex items-center gap-2">
                                            <span className="w-14 text-[10px] font-semibold text-[#475569]">
                                              {EVALUATION_LABELS[enabled.type]}
                                            </span>
                                            <input
                                              type="number"
                                              min="0.01"
                                              step="0.01"
                                              value={draft.fullMarks}
                                              disabled={
                                                configured ? configuredMutation.isPending : mutation.isPending
                                              }
                                              onChange={(event) =>
                                                updateEvaluation(
                                                  current.schoolClass.id,
                                                  subject.subjectId,
                                                  enabled.type,
                                                  { fullMarks: event.target.value },
                                                )
                                              }
                                              className="w-24 rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs font-normal focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                                            />
                                          </div>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-[#CBD5E1]">—</span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#F1F5F9] pt-2 sm:justify-end sm:border-0 sm:pt-0">
                                  {configured && !isEditing ? (
                                    <>
                                      <Pill tone="info">Configured</Pill>
                                      <button
                                        type="button"
                                        disabled={exam.status === 'LOCKED' || configuredMutation.isPending}
                                        onClick={() =>
                                          beginConfiguredEdit(
                                            current.schoolClass.id,
                                            subject.subjectId,
                                            configured,
                                          )
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-slate-50 disabled:opacity-50"
                                      >
                                        <Pencil className="h-3 w-3" /> Edit
                                      </button>
                                    </>
                                  ) : isEditing ? (
                                    <>
                                      <button
                                        type="button"
                                        disabled={configuredMutation.isPending}
                                        onClick={() =>
                                          cancelConfiguredEdit(
                                            current.schoolClass.id,
                                            subject.subjectId,
                                            configured!,
                                          )
                                        }
                                        className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#64748B] hover:bg-slate-100 disabled:opacity-50"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        disabled={configuredMutation.isPending}
                                        onClick={() =>
                                          saveConfiguredEdit(
                                            current.schoolClass.id,
                                            subject.subjectId,
                                            configured!,
                                            `${current.schoolClass.name} · ${subject.subjectName}`,
                                          )
                                        }
                                        className="rounded-lg bg-[#0F766E] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#115E59] disabled:opacity-50"
                                      >
                                        {configuredMutation.isPending ? 'Saving…' : 'Save'}
                                      </button>
                                    </>
                                  ) : sel.enabled ? (
                                    <Pill tone="success">Ready to add</Pill>
                                  ) : (
                                    <Pill tone="neutral">Not added</Pill>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })()}

                <p className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-[#64748B]">
                  <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                  Full marks are configured here. Use the Schedule modal for date, start time and end time.
                  Classes are added automatically when needed.
                </p>
              </div>
            )}
          </>
        )}
      </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingRemoval)}
        title="Remove subject from examination?"
        message={
          pendingRemoval
            ? `Remove ${pendingRemoval.subjectName} from ${examName}? Its marks setup will also be removed.`
            : ''
        }
        note="The subject configuration and its marks setup will be deleted for this examination. This cannot be undone."
        error={error}
        confirmLabel="Remove subject"
        busy={removeMutation.isPending}
        onCancel={() => setPendingRemoval(null)}
        onConfirm={() => {
          if (!pendingRemoval) return;
          removeMutation.mutate(pendingRemoval.subjectConfigId, {
            onSuccess: () => setPendingRemoval(null),
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingBulkRemoval)}
        title="Disable all subjects?"
        message={
          pendingBulkRemoval
            ? `Remove all ${pendingBulkRemoval.subjectConfigIds.length} subjects from ${pendingBulkRemoval.className} in ${examName}? Their marks setup will also be removed.`
            : ''
        }
        note="Every subject configuration and its marks setup for this class will be deleted from the examination. This cannot be undone."
        error={error}
        confirmLabel="Disable all"
        busy={bulkRemoveMutation.isPending}
        onCancel={() => setPendingBulkRemoval(null)}
        onConfirm={() => {
          if (!pendingBulkRemoval) return;
          setError(null);
          setSelections((current) => ({ ...current, [pendingBulkRemoval.classId]: {} }));
          bulkRemoveMutation.mutate(pendingBulkRemoval.subjectConfigIds);
        }}
      />
    </>
  );
}

function ScheduleJobModal({
  open,
  examId,
  examName,
  onClose,
  onDone,
}: {
  open: boolean;
  examId: string;
  examName: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [schedules, setSchedules] = useState<Record<string, ScheduleDrafts>>({});
  const [initializedFor, setInitializedFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeClassId, setActiveClassId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'UNSET'>('ALL');
  const [printOpen, setPrintOpen] = useState(false);

  const examQuery = useQuery({
    queryKey: ['examination', examId],
    queryFn: () => examApi.get(examId),
    enabled: open && examId.length > 0,
    staleTime: 10_000,
  });

  const exam = examQuery.data as ExaminationDetail | undefined;

  useEffect(() => {
    if (!open || !exam || initializedFor === exam.id) return;
    const next: Record<string, ScheduleDrafts> = {};
    for (const classConfig of exam.classes) {
      for (const subject of classConfig.subjects) {
        next[subject.id] = Object.fromEntries(
          subject.evaluations.map((evaluation) => [
            evaluation.type,
            {
              examDate: evaluation.examDate ?? '',
              startTime: evaluation.startTime ?? '',
              endTime: evaluation.endTime ?? '',
            },
          ]),
        );
      }
    }
    setSchedules(next);
    setStatusFilter('ALL');
    setActiveClassId((current) =>
      current && exam.classes.some((item) => item.id === current)
        ? current
        : (exam.classes.find((item) => item.subjects.length > 0)?.id ?? null),
    );
    setInitializedFor(exam.id);
    setError(null);
  }, [open, exam, initializedFor]);

  useEffect(() => {
    if (!open) {
      setInitializedFor(null);
      setPrintOpen(false);
    }
  }, [open]);

  const configuredSubjects = useMemo(() => {
    if (!exam) return [];
    return exam.classes.flatMap((classConfig) =>
      classConfig.subjects.map((subject) => ({
        ...subject,
        className: classConfig.className,
      })),
    );
  }, [exam]);

  const updateSchedule = (
    subjectConfigId: string,
    type: ExamEvaluationType,
    patch: Partial<ScheduleDraft>,
  ) => {
    setSchedules((current) => {
      const bySubject = current[subjectConfigId] ?? {};
      return {
        ...current,
        [subjectConfigId]: {
          ...bySubject,
          [type]: {
            ...(bySubject[type] ?? { examDate: '', startTime: '', endTime: '' }),
            ...patch,
          },
        },
      };
    });
  };
  const mutation = useMutation({
    mutationFn: async () => {
      if (!exam) throw new Error('Examination not loaded.');
      const changes: Array<{
        subjectId: string;
        evaluations: SubjectEvaluationInput[];
      }> = [];

      for (const classConfig of exam.classes) {
        for (const subject of classConfig.subjects) {
          let changed = false;
          const evaluations: SubjectEvaluationInput[] = [];
          for (const enabled of exam.evaluations) {
            const saved = subject.evaluations.find((item) => item.type === enabled.type);
            const current = schedules[subject.id]?.[enabled.type] ?? {
              examDate: saved?.examDate ?? '',
              startTime: saved?.startTime ?? '',
              endTime: saved?.endTime ?? '',
            };
            const examDate = current.examDate.trim();
            const startTime = current.startTime.trim();
            const endTime = current.endTime.trim();
            const label = `${classConfig.className} · ${subject.subjectName} · ${EVALUATION_LABELS[enabled.type]}`;
            const hasAny = Boolean(examDate || startTime || endTime);
            const hasAll = Boolean(examDate && startTime && endTime);
            if (hasAny && !hasAll) {
              throw new Error(`Set date, start time and end time for ${label}.`);
            }
            if (
              (saved?.examDate ?? '') !== examDate ||
              (saved?.startTime ?? '') !== startTime ||
              (saved?.endTime ?? '') !== endTime
            ) {
              changed = true;
            }
            evaluations.push({
              type: enabled.type,
              fullMarks: saved?.fullMarks ?? 100,
              examDate,
              startTime,
              endTime,
            });
          }
          if (changed) changes.push({ subjectId: subject.id, evaluations });
        }
      }

      if (changes.length === 0) {
        throw new Error('No evaluation schedule changes to save.');
      }

      let latest: ExaminationDetail = exam;
      for (const change of changes) {
        latest = await examApi.updateSubject(change.subjectId, { evaluations: change.evaluations });
      }
      return latest;
    },
    onSuccess: () => {
      setError(null);
      onDone();
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const scheduleClassSummaries = useMemo(() => {
    if (!exam) return [];
    return exam.classes
      .filter((classConfig) => classConfig.subjects.length > 0)
      .map((classConfig) => {
        let total = 0;
        let complete = 0;
        for (const subject of classConfig.subjects) {
          for (const enabled of exam.evaluations) {
            total += 1;
            const value = schedules[subject.id]?.[enabled.type];
            if (value?.examDate && value?.startTime && value?.endTime) complete += 1;
          }
        }
        return {
          classConfig,
          total,
          complete,
          coverage: total === 0 ? 100 : Math.round((complete / total) * 100),
        };
      });
  }, [exam, schedules]);

  const activeScheduleClass =
    scheduleClassSummaries.find((item) => item.classConfig.id === activeClassId)?.classConfig ??
    scheduleClassSummaries[0]?.classConfig;

  const clearEvaluationSchedule = (subjectConfigId: string, type: ExamEvaluationType) => {
    updateSchedule(subjectConfigId, type, { examDate: '', startTime: '', endTime: '' });
  };
  const totalEvaluations = scheduleClassSummaries.reduce((sum, item) => sum + item.total, 0);
  const totalScheduled = scheduleClassSummaries.reduce((sum, item) => sum + item.complete, 0);
  const overallCoverage = totalEvaluations === 0 ? 100 : Math.round((totalScheduled / totalEvaluations) * 100);

  const activeScheduleSubjects = (activeScheduleClass?.subjects ?? []).filter((subject) => {
    if (statusFilter === 'ALL') return true;
    return (
      exam?.evaluations.some((enabled) => {
        const value = schedules[subject.id]?.[enabled.type];
        return !(value?.examDate && value?.startTime && value?.endTime);
      }) ?? false
    );
  });
  const unsetSubjectCount = (activeScheduleClass?.subjects ?? []).filter((subject) =>
    exam?.evaluations.some((enabled) => {
      const value = schedules[subject.id]?.[enabled.type];
      return !(value?.examDate && value?.startTime && value?.endTime);
    }),
  ).length;

  const printClasses = useMemo<SchedulePrintClass[]>(() => {
    if (!exam) return [];
    return exam.classes.map((classConfig) => ({
      classId: classConfig.id,
      className: classConfig.className,
      subjects: classConfig.subjects.map((subject) => ({
        subjectName: subject.subjectName,
        subjectCode: subject.subjectCode,
        evaluations: exam.evaluations.map((enabled) => {
          const saved = subject.evaluations.find((item) => item.type === enabled.type);
          const draft = schedules[subject.id]?.[enabled.type];
          return {
            type: enabled.type,
            fullMarks: saved?.fullMarks ?? 100,
            examDate: draft?.examDate ?? saved?.examDate ?? '',
            startTime: draft?.startTime ?? saved?.startTime ?? '',
            endTime: draft?.endTime ?? saved?.endTime ?? '',
          };
        }),
      })),
    }));
  }, [exam, schedules]);

  const hasPrintableSchedule = printClasses.some((classRow) =>
    classRow.subjects.some((subject) =>
      subject.evaluations.some((item) => item.examDate && item.startTime && item.endTime),
    ),
  );

  return (
    <>
    <Modal
      open={open}
      onClose={onClose}
      title="Evaluation schedule"
      description={
        examName
          ? `Set the date, start time and end time for every enabled evaluation of every subject in ${examName}.`
          : 'Set the date, start time and end time for every enabled evaluation of every subject.'
      }
      icon={<CalendarClock className="h-5 w-5" />}
      size="xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-[#64748B] hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!hasPrintableSchedule}
            onClick={() => setPrintOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40"
          >
            <Printer className="h-3.5 w-3.5 text-[#0F766E]" />
            Print schedule
          </button>
          <button
            type="button"
            disabled={mutation.isPending || examQuery.isLoading || !exam || configuredSubjects.length === 0}
            onClick={() => {
              setError(null);
              mutation.mutate();
            }}
            className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving…' : 'Save schedule'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorBanner error={new Error(error)} title="Could not save schedule" />}
        {examQuery.isLoading && <LoadingState label="Loading examination…" />}
        {examQuery.error && (
          <ErrorBanner
            error={examQuery.error}
            title="Could not load examination"
            onRetry={() => void examQuery.refetch()}
          />
        )}
        {exam && configuredSubjects.length === 0 && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            No configured subjects found. Use <strong>Class &amp; subject setup</strong> to add classes and subjects first.
          </p>
        )}
        {exam && scheduleClassSummaries.length > 0 && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-slate-50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#0F172A]">Schedule progress</p>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    {totalScheduled} of {totalEvaluations} evaluations scheduled
                  </p>
                </div>
                <span className="rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-[#0F766E]">
                  {overallCoverage}% complete
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full rounded-full bg-[#0F766E] transition-all"
                  style={{ width: `${overallCoverage}%` }}
                />
              </div>
            </div>

            <div className="flex gap-2 overflow-x-auto border-b border-[#E2E8F0] pb-2">
              {scheduleClassSummaries.map((item, classIndex) => {
                const isActive = item.classConfig.id === activeClassId;
                const palette = CLASS_CARD_PALETTES[classIndex % CLASS_CARD_PALETTES.length]!;
                return (
                  <button
                    key={item.classConfig.id}
                    type="button"
                    onClick={() => setActiveClassId(item.classConfig.id)}
                    className={`min-w-[150px] rounded-xl border px-3 py-2 text-left transition ${palette.card} ${
                      isActive ? 'shadow-md ring-2 ring-slate-400/30' : 'hover:brightness-[0.98]'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-[#0F172A]">{item.classConfig.className}</span>
                      {isActive && <Pill tone="success">Selected</Pill>}
                    </span>
                    <span className="mt-1 block text-[10px] text-[#64748B]">
                      {item.complete} / {item.total} scheduled · {item.coverage}%
                    </span>
                    <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/70">
                      <span
                        className={`block h-full rounded-full bg-gradient-to-r ${palette.accent}`}
                        style={{ width: `${item.coverage}%` }}
                      />
                    </span>
                  </button>
                );
              })}
            </div>

            {activeScheduleClass && (
              <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-slate-50 px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                      {activeScheduleClass.className}
                    </h3>
                    <Pill tone="neutral">{activeScheduleClass.subjects.length} subjects</Pill>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] px-3 py-2">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-[#94A3B8]">Show</span>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('ALL')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      statusFilter === 'ALL'
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-slate-100 text-[#475569] hover:bg-slate-200'
                    }`}
                  >
                    All ({activeScheduleClass?.subjects.length ?? 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('UNSET')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      statusFilter === 'UNSET'
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-slate-100 text-[#475569] hover:bg-slate-200'
                    }`}
                  >
                    Needs schedule ({unsetSubjectCount})
                  </button>
                </div>
                {activeScheduleSubjects.length === 0 ? (
                  <p className="px-3 py-6 text-center text-xs text-[#64748B]">
                    All subjects in this class have a schedule.
                  </p>
                ) : (
                  <div className="grid gap-3 p-3 sm:grid-cols-2">
                    {activeScheduleSubjects.map((subject) => {
                      const subjectComplete =
                        exam?.evaluations.every((enabled) => {
                          const value = schedules[subject.id]?.[enabled.type];
                          return Boolean(value?.examDate && value?.startTime && value?.endTime);
                        }) ?? false;
                      return (
                        <article
                          key={subject.id}
                          className="rounded-xl border border-[#E2E8F0] bg-white p-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[#0F172A]">
                                {subject.subjectName}
                              </p>
                              <p className="text-[10px] text-[#64748B]">({subject.subjectCode})</p>
                            </div>
                            <Pill tone={subjectComplete ? 'success' : 'neutral'}>
                              {subjectComplete ? 'Scheduled' : 'Not set'}
                            </Pill>
                          </div>
                          <div className="mt-3 space-y-2">
                            {(exam?.evaluations ?? []).map((enabled) => {
                              const saved = subject.evaluations.find((item) => item.type === enabled.type);
                              const value = schedules[subject.id]?.[enabled.type] ?? {
                                examDate: '',
                                startTime: '',
                                endTime: '',
                              };
                              const hasAny = Boolean(value.examDate || value.startTime || value.endTime);
                              const complete = Boolean(value.examDate && value.startTime && value.endTime);
                              return (
                                <div
                                  key={enabled.type}
                                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="text-[11px] font-bold text-[#334155]">
                                      {EVALUATION_LABELS[enabled.type]}
                                      <span className="ml-1 font-normal text-[#64748B]">
                                        · {saved?.fullMarks ?? 100} marks
                                      </span>
                                    </p>
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`text-[10px] font-semibold ${
                                          complete ? 'text-[#0F766E]' : 'text-[#94A3B8]'
                                        }`}
                                      >
                                        {complete ? 'Set' : 'Not set'}
                                      </span>
                                      <button
                                        type="button"
                                        disabled={!hasAny || mutation.isPending}
                                        onClick={() => clearEvaluationSchedule(subject.id, enabled.type)}
                                        className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-[#64748B] hover:bg-slate-100 disabled:opacity-40"
                                      >
                                        Clear
                                      </button>
                                    </div>
                                  </div>
                                  <div className="mt-2 grid grid-cols-3 gap-2">
                                    <label className="block">
                                      <span className="mb-1 block text-[10px] font-semibold text-[#475569]">Date</span>
                                      <input
                                        type="date"
                                        value={value.examDate}
                                        onChange={(event) =>
                                          updateSchedule(subject.id, enabled.type, {
                                            examDate: event.target.value,
                                          })
                                        }
                                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                                      />
                                      <span className="mt-0.5 block h-3 text-[10px] text-[#64748B]">
                                        {value.examDate && dayjs(value.examDate).isValid()
                                          ? dayjs(value.examDate).format('ddd')
                                          : ''}
                                      </span>
                                    </label>
                                    <label className="block">
                                      <span className="mb-1 block text-[10px] font-semibold text-[#475569]">Start</span>
                                      <input
                                        type="time"
                                        value={value.startTime}
                                        onChange={(event) =>
                                          updateSchedule(subject.id, enabled.type, {
                                            startTime: event.target.value,
                                          })
                                        }
                                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="mb-1 block text-[10px] font-semibold text-[#475569]">End</span>
                                      <input
                                        type="time"
                                        value={value.endTime}
                                        onChange={(event) =>
                                          updateSchedule(subject.id, enabled.type, {
                                            endTime: event.target.value,
                                          })
                                        }
                                        className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                                      />
                                    </label>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}              </section>
            )}

            <p className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-[#64748B]">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
              Only enabled evaluation types are shown. Provide date, start time and end time together for each
              evaluation, or clear all three to remove its schedule.
            </p>
          </div>
        )}      </div>
    </Modal>
      <EvaluationSchedulePrintModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        examName={exam?.name ?? examName}
        academicYearName={exam?.academicYear.name ?? ''}
        classes={printClasses}
      />
    </>
  );
}

function AssignTeacherJobModal({
  open,
  examId,
  examName,
  onClose,
  onDone,
}: {
  open: boolean;
  examId: string;
  examName: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [initializedFor, setInitializedFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeClassId, setActiveClassId] = useState<string | null>(null);

  const examQuery = useQuery({
    queryKey: ['examination', examId],
    queryFn: () => examApi.get(examId),
    enabled: open && examId.length > 0,
    staleTime: 10_000,
  });
  const teachersQuery = useQuery({
    queryKey: ['teachers', 'ACTIVE', 'assign-job'],
    queryFn: () => teacherApi.list({ status: 'ACTIVE', pageSize: 100 }),
    enabled: open,
    staleTime: 5 * 60_000,
  });

  const exam = examQuery.data as ExaminationDetail | undefined;
  const teachers = teachersQuery.data?.data ?? [];

  useEffect(() => {
    if (!open || !exam || initializedFor === exam.id) return;
    const next: Record<string, string> = {};
    for (const classConfig of exam.classes) {
      for (const subject of classConfig.subjects) {
        next[subject.id] = subject.assignedTeacherId ?? '';
      }
    }
    setSelections(next);
    setActiveClassId((current) =>
      current && exam.classes.some((item) => item.id === current)
        ? current
        : (exam.classes.find((item) => item.subjects.length > 0)?.id ?? null),
    );
    setInitializedFor(exam.id);
    setError(null);
  }, [open, exam, initializedFor]);

  useEffect(() => {
    if (!open) setInitializedFor(null);
  }, [open]);

  const configuredSubjects = useMemo(() => {
    if (!exam) return [];
    return exam.classes.flatMap((classConfig) =>
      classConfig.subjects.map((subject) => ({
        ...subject,
        className: classConfig.className,
        classId: classConfig.classId,
      })),
    );
  }, [exam]);

  const updateSelection = (subjectConfigId: string, teacherId: string) => {
    setSelections((current) => ({ ...current, [subjectConfigId]: teacherId }));
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (!exam) throw new Error('Examination not loaded.');
      const changes: Array<{
        subjectConfigId: string;
        classId: string;
        subjectId: string;
        teacherId: string | null;
        label: string;
      }> = [];

      for (const classConfig of exam.classes) {
        for (const subject of classConfig.subjects) {
          const desiredTeacherId = selections[subject.id] ?? (subject.assignedTeacherId ?? '');
          const currentTeacherId = subject.assignedTeacherId ?? '';
          if (desiredTeacherId !== currentTeacherId) {
            changes.push({
              subjectConfigId: subject.id,
              classId: subject.classId,
              subjectId: subject.subjectId,
              teacherId: desiredTeacherId || null,
              label: `${classConfig.className} · ${subject.subjectName}`,
            });
          }
        }
      }

      if (changes.length === 0) {
        throw new Error('No teacher assignment changes to save.');
      }

      let latest: ExaminationDetail = exam;
      for (const change of changes) {
        if (change.teacherId) {
          const existing = await assignmentApi.listSubject({
            academicYearId: exam.academicYear.id,
            classId: change.classId,
            subjectId: change.subjectId,
            teacherId: change.teacherId,
            isActive: 'true',
          });
          if (existing.length === 0) {
            await assignmentApi.createSubject({
              academicYearId: exam.academicYear.id,
              teacherId: change.teacherId,
              classId: change.classId,
              subjectId: change.subjectId,
            });
          }
          latest = await examApi.updateSubject(change.subjectConfigId, {
            assignedTeacherId: change.teacherId,
          });
        } else {
          latest = await examApi.updateSubject(change.subjectConfigId, {
            assignedTeacherId: null,
          });
        }
      }
      return latest;
    },
    onSuccess: () => {
      setError(null);
      onDone();
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const teacherClassSummaries = useMemo(() => {
    if (!exam) return [];
    return exam.classes
      .filter((classConfig) => classConfig.subjects.length > 0)
      .map((classConfig) => {
        const assigned = classConfig.subjects.filter(
          (subject) => (selections[subject.id] ?? subject.assignedTeacherId ?? '') !== '',
        ).length;
        return {
          classConfig,
          total: classConfig.subjects.length,
          assigned,
          coverage:
            classConfig.subjects.length === 0
              ? 100
              : Math.round((assigned / classConfig.subjects.length) * 100),
        };
      });
  }, [exam, selections]);

  const activeTeacherClass =
    teacherClassSummaries.find((item) => item.classConfig.id === activeClassId)?.classConfig ??
    teacherClassSummaries[0]?.classConfig;
  const totalAssigned = teacherClassSummaries.reduce((sum, item) => sum + item.assigned, 0);
  const totalMappedSubjects = teacherClassSummaries.reduce((sum, item) => sum + item.total, 0);
  const overallCoverage =
    totalMappedSubjects === 0 ? 100 : Math.round((totalAssigned / totalMappedSubjects) * 100);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign teachers"
      description={
        examName
          ? `Assign one teacher per configured subject in ${examName}.`
          : 'Assign one teacher per configured subject.'
      }
      icon={<UserPlus className="h-5 w-5" />}
      size="xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-[#64748B] hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={
              mutation.isPending ||
              examQuery.isLoading ||
              teachersQuery.isLoading ||
              !exam ||
              configuredSubjects.length === 0
            }
            onClick={() => {
              setError(null);
              mutation.mutate();
            }}
            className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving…' : 'Save assignments'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorBanner error={new Error(error)} title="Could not assign teachers" />}
        {(examQuery.isLoading || teachersQuery.isLoading) && (
          <LoadingState label="Loading subjects and teachers…" />
        )}
        {examQuery.error && (
          <ErrorBanner
            error={examQuery.error}
            title="Could not load examination"
            onRetry={() => void examQuery.refetch()}
          />
        )}
        {teachersQuery.error && (
          <ErrorBanner
            error={teachersQuery.error}
            title="Could not load teachers"
            onRetry={() => void teachersQuery.refetch()}
          />
        )}
        {exam && configuredSubjects.length === 0 && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            No configured subjects found. Use <strong>Class &amp; subject setup</strong> to add classes and subjects first.
          </p>
        )}
        {exam && teacherClassSummaries.length > 0 && !teachersQuery.isLoading && !examQuery.isLoading && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E2E8F0] bg-slate-50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#0F172A]">Assignment progress</p>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    {totalAssigned} of {totalMappedSubjects} subjects assigned
                  </p>
                </div>
                <span className="rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-[#0F766E]">
                  {overallCoverage}% assigned
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full rounded-full bg-[#0F766E] transition-all"
                  style={{ width: `${overallCoverage}%` }}
                />
              </div>
            </div>

            <div className="flex gap-2 overflow-x-auto border-b border-[#E2E8F0] pb-2">
              {teacherClassSummaries.map((item, classIndex) => {
                const isActive = item.classConfig.id === activeClassId;
                const palette = CLASS_CARD_PALETTES[classIndex % CLASS_CARD_PALETTES.length]!;
                return (
                  <button
                    key={item.classConfig.id}
                    type="button"
                    onClick={() => setActiveClassId(item.classConfig.id)}
                    className={`min-w-[150px] rounded-xl border px-3 py-2 text-left transition ${palette.card} ${
                      isActive ? 'shadow-md ring-2 ring-slate-400/30' : 'hover:brightness-[0.98]'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-[#0F172A]">{item.classConfig.className}</span>
                      {isActive && <Pill tone="success">Selected</Pill>}
                    </span>
                    <span className="mt-1 block text-[10px] text-[#64748B]">
                      {item.assigned} / {item.total} assigned · {item.coverage}%
                    </span>
                    <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-white/70">
                      <span
                        className={`block h-full rounded-full bg-gradient-to-r ${palette.accent}`}
                        style={{ width: `${item.coverage}%` }}
                      />
                    </span>
                  </button>
                );
              })}
            </div>

            {activeTeacherClass && (
              <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-slate-50 px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[#0F172A]">
                      {activeTeacherClass.className}
                    </h3>
                    <Pill tone="neutral">{activeTeacherClass.subjects.length} subjects</Pill>
                  </div>
                </div>
                {teachers.length === 0 ? (
                  <p className="px-3 py-4 text-xs text-[#64748B]">
                    No active teachers available. Create active teachers before assigning them here.
                  </p>
                ) : (
                  <>
                    <div className="hidden grid-cols-[minmax(0,1fr)_110px_minmax(240px,1.4fr)] gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-[#94A3B8] sm:grid">
                      <span>Subject</span>
                      <span>Status</span>
                      <span>Teacher</span>
                    </div>
                    {activeTeacherClass.subjects.map((subject) => {
                      const selectedTeacherId =
                        selections[subject.id] ?? (subject.assignedTeacherId ?? '');
                      return (
                        <div
                          key={subject.id}
                          className="grid gap-3 border-b border-[#E2E8F0] px-3 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_110px_minmax(240px,1.4fr)] sm:items-center"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#0F172A]">
                              {subject.subjectName}
                            </p>
                            <p className="text-[10px] text-[#64748B]">({subject.subjectCode})</p>
                          </div>
                          <div>
                            {selectedTeacherId ? (
                              <Pill tone="success">Assigned</Pill>
                            ) : (
                              <Pill tone="neutral">Unassigned</Pill>
                            )}
                          </div>
                          <div>
                            <select
                              value={selectedTeacherId}
                              disabled={mutation.isPending}
                              onChange={(event) => updateSelection(subject.id, event.target.value)}
                              className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs font-semibold text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#0F766E] disabled:opacity-50"
                            >
                              <option value="">Unassigned</option>
                              {teachers.map((teacher) => (
                                <option key={teacher.id} value={teacher.id}>
                                  {teacher.fullName}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </section>
            )}

            <p className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-[#64748B]">
              <UserPlus className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
              Choose one teacher per subject. Select <strong>Unassigned</strong> to remove the primary teacher
              assignment. Changes are saved together.
            </p>
          </div>
        )}      </div>
    </Modal>
  );
}
