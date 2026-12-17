import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Lock,
  PencilLine,
  Save,
  ShieldCheck,
  UserMinus} from 'lucide-react';


import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.js';
import { Modal } from '../../../components/ui/Modal.js';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  Pill,
  type PillTone,
} from '../../../components/ui/Feedback.js';
import { marksApi } from '../../../services/endpoints/marks.api.js';
import { useAuthStore } from '../../../stores/auth.store.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { formatDateTime } from '../../../utils/format.js';
import { formatMarksEntryWindow } from '../../../utils/marks-details.js';
import { compareByRollNumber } from '../../../utils/sort-by-roll.js';
import type {
  GradingBandInput,
  MarksheetDetail,
  MarksheetEntryInput,
  MarksheetRow,
  MarkStatus} from '../../../types/domain.js';

type EditableRow = MarksheetRow;
type StatusChange = Exclude<MarkStatus, 'NOT_ENTERED'>;

type PendingConfirmation =
  | { kind: 'status'; ids: string[]; status: StatusChange; message: string }
  | { kind: 'close' };

function evaluationLabel(type: string, fallback: string): string {
  if (type === 'WRITTEN') return 'Written';
  if (type === 'ORAL') return 'Oral';
  return fallback;
}

function proposedMarkLabel(
  status: MarkStatus | undefined,
  value: number | null,
  maxMarks: number,
): string {
  if (status === 'ABSENT') return 'AB';
  if (status === 'EXEMPTED') return 'ET';
  if (status === 'NOT_ENTERED' || value == null) return '—';
  return `${value}/${maxMarks}`;
}

/** Teachers cannot change exam state, so admin-directed reasons are reworded for them. */
function readOnlyReason(detail: MarksheetDetail, isAdmin: boolean): string {
  if (isAdmin) return detail.editableReason ?? 'This marksheet is read-only.';
  if (detail.exam.status === 'LOCKED') {
    return 'Results are published. Your school administrator must unpublish them before marks can be edited.';
  }
  return (detail.editableReason ?? 'This marksheet is read-only.').replace(
    'Unpublish them from the Results page to edit marks.',
    'Ask your school administrator to unpublish the results.',
  );
}

/** Absent and exempted students earn no marks; a scored zero is still a Present row. */
function rowTotal(row: EditableRow, detail: MarksheetDetail): number | null {
  if (row.status === 'ABSENT' || row.status === 'EXEMPTED') return 0;
  if (row.status !== 'PRESENT') return null;
  const values = detail.components.map(
    (component) =>
      row.components.find((item) => item.componentId === component.id)?.obtainedMarks ?? null,
  );
  if (values.every((value) => value === null)) return null;
  return values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
}

/** Read-only cell text uses the component's own status, not the subject-level row status. */
function markCellLabel(status: MarkStatus, value: number | null): string {
  if (status === 'ABSENT') return 'AB';
  if (status === 'EXEMPTED') return 'ET';
  return value === null ? '—' : String(value);
}

function statusTextClass(status: MarkStatus): string {
  if (status === 'ABSENT') return 'text-rose-600';
  if (status === 'EXEMPTED') return 'text-purple-600';
  return 'text-[#334155]';
}

/** Grading-band `isPass` decides the live outcome; 33% is the fallback when no band matches. */
function isPassingTotal(detail: MarksheetDetail, total: number | null): boolean {
  if (total === null || detail.fullMarks <= 0) return false;
  const percentage = (total / detail.fullMarks) * 100;
  const bands: GradingBandInput[] = detail.gradingScheme?.bands ?? [];
  const band = bands.find(
    (candidate) =>
      percentage >= candidate.minPercentage &&
      (percentage < candidate.maxPercentage ||
        (candidate.maxPercentage === 100 && percentage === 100)),
  );
  return band ? band.isPass : percentage >= 33;
}

function deriveRowStatus(
  components: EditableRow['components'],
  isOptional: boolean,
): MarkStatus {
  if (components.length === 0) return 'NOT_ENTERED';
  const statuses = components.map((component) => component.status ?? 'NOT_ENTERED');
  if (statuses.some((status) => status === 'NOT_ENTERED')) return 'NOT_ENTERED';
  if (statuses.some((status) => status === 'PRESENT')) return 'PRESENT';
  if (statuses.every((status) => status === 'EXEMPTED')) return isOptional ? 'EXEMPTED' : 'ABSENT';
  if (statuses.every((status) => status === 'ABSENT')) return 'ABSENT';
  return statuses.some((status) => status === 'ABSENT') ? 'ABSENT' : 'EXEMPTED';
}

function buildEntries(rows: EditableRow[], dirty: Record<string, boolean>, detail: MarksheetDetail) {
  const entries: MarksheetEntryInput[] = [];
  for (const row of rows) {
    if (!dirty[row.studentMarkId]) continue;
    const components = detail.components.map((component) => {
      const current = row.components.find((item) => item.componentId === component.id);
      const status = current?.status ?? 'NOT_ENTERED';
      const obtainedMarks = current?.obtainedMarks ?? null;
      if (status === 'PRESENT') {
        if (obtainedMarks === null || obtainedMarks === undefined) {
          throw new Error(`Enter ${evaluationLabel(component.type, component.name)} marks for ${row.studentName}.`);
        }
        if (obtainedMarks > component.maxMarks) {
          throw new Error(
            `${component.name} for ${row.studentName} cannot exceed ${component.maxMarks}.`,
          );
        }
      }
      return {
        componentId: component.id,
        obtainedMarks: status === 'PRESENT' ? obtainedMarks : null,
        status,
      };
    });
    entries.push({
      studentMarkId: row.studentMarkId,
      status: row.status === 'NOT_ENTERED' ? undefined : row.status,
      components,
      note: row.note,
    });
  }
  return entries;
}

type MarkRowProps = {
  row: EditableRow;
  rowIndex: number;
  components: MarksheetDetail['components'];
  fullMarks: number;
  isOptional: boolean;
  canEdit: boolean;
  isDirty: boolean;
  inputRefs: React.MutableRefObject<Array<Array<HTMLInputElement | null>>>;
  onComponentChange: (studentMarkId: string, componentId: string, rawValue: string) => void;
  onComponentStatusChange: (studentMarkId: string, componentId: string, status: StatusChange | 'NOT_ENTERED') => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>, rowIndex: number, componentIndex: number) => void;
  onSetActiveCell: (cell: { rowIndex: number; componentIndex: number }) => void;
};

const MarkRow = memo(function MarkRow({
  row,
  rowIndex,
  components,
  fullMarks,
  isOptional,
  canEdit,
  isDirty,
  inputRefs,
  onComponentChange,
  onComponentStatusChange,
  onKeyDown,
  onSetActiveCell,
}: MarkRowProps) {
  const total = rowTotal(row, { fullMarks, isOptional, components } as MarksheetDetail);
  const isPass = isPassingTotal({ fullMarks } as MarksheetDetail, total);
  if (!inputRefs.current[rowIndex]) {
    inputRefs.current[rowIndex] = [];
  }
  return (
    <tr
      className={`transition-colors hover:bg-[#F8FAFC] ${isDirty ? 'bg-amber-50/40' : ''}`}
    >
      <td className="px-2 py-1 font-mono font-bold text-[#0F172A] sm:px-3 sm:py-1">
        {row.rollNumber}
      </td>
      <td className="px-2.5 py-1 font-semibold text-[#0F172A] sm:px-4 sm:py-1">
        {row.studentName}
        {isDirty && (
          <span
            className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-amber-500 align-middle sm:hidden"
            title="Unsaved edit"
          />
        )}
      </td>
      {components.map((component, componentIndex) => {
        const componentRow = row.components.find((item) => item.componentId === component.id);
        const value = componentRow?.obtainedMarks ?? null;
        const componentStatus = componentRow?.status ?? 'NOT_ENTERED';
        return (
          <td key={component.id} className="px-2 py-1 text-right sm:px-3">
            {canEdit ? (
              <div className="flex flex-col items-end gap-0.5">
                <input
                  ref={(element) => {
                    if (!inputRefs.current[rowIndex]) inputRefs.current[rowIndex] = [];
                    inputRefs.current[rowIndex]![componentIndex] = element;
                  }}
                  type="number"
                  step="0.01"
                  min="0"
                  max={component.maxMarks}
                  inputMode="decimal"
                  disabled={componentStatus === 'ABSENT' || componentStatus === 'EXEMPTED'}
                  value={value ?? ''}
                  onChange={(event) =>
                    onComponentChange(row.studentMarkId, component.id, event.target.value)
                  }
                  onKeyDown={(event) => onKeyDown(event, rowIndex, componentIndex)}
                  onFocus={() => onSetActiveCell({ rowIndex, componentIndex })}
                  placeholder="—"
                  aria-label={`${component.name} marks for ${row.studentName}`}
                  className="w-16 rounded-md border border-[#CBD5E1] px-1.5 py-0.5 text-right font-mono text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#4F46E5] disabled:bg-slate-100 disabled:text-slate-400 sm:w-24 sm:rounded-lg sm:px-2 sm:py-0.5 sm:text-xs"
                />
                <select
                  value={componentStatus}
                  onChange={(event) =>
                    onComponentStatusChange(
                      row.studentMarkId,
                      component.id,
                      event.target.value as StatusChange | 'NOT_ENTERED',
                    )
                  }
                  className="w-16 rounded-md border border-[#CBD5E1] px-1 py-0.5 text-[10px] sm:w-24"
                  aria-label={`${component.name} status for ${row.studentName}`}
                >
                  <option value="NOT_ENTERED">Not entered</option>
                  <option value="PRESENT">Present</option>
                  <option value="ABSENT">Absent</option>
                  {isOptional && <option value="EXEMPTED">Exempted</option>}
                </select>
              </div>
            ) : (
              <span
                className={`font-mono text-xs font-bold sm:text-sm ${statusTextClass(componentStatus)}`}
                title={
                  componentStatus === 'ABSENT'
                    ? 'Absent — no marks recorded'
                    : componentStatus === 'EXEMPTED'
                      ? 'Exempted — no marks recorded'
                      : undefined
                }
              >
                {markCellLabel(componentStatus, value)}
              </span>
            )}
          </td>
        );
      })}
      <td className="bg-slate-50/50 px-2 py-1 text-right font-mono text-xs font-extrabold sm:px-3 sm:py-1 sm:text-sm">
        {total !== null ? (
          <span
            className={
              row.status === 'PRESENT'
                ? isPass
                  ? 'text-emerald-700'
                  : 'text-rose-600'
                : statusTextClass(row.status)
            }
          >
            {markCellLabel(row.status, total)}
            {isDirty && (
              <span className="ml-1 text-[10px] font-semibold text-amber-600">unsaved</span>
            )}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
    </tr>
  );
});

export interface MarksUpdateModalProps {
  open: boolean;
  marksheetId: string | null;
  onClose: () => void;
}

export function MarksUpdateModal({ open, marksheetId, onClose }: MarksUpdateModalProps) {
  const queryClient = useQueryClient();
  const role = useAuthStore((state) => state.user?.role);
  const isAdmin = role === 'SCHOOL_ADMIN';
  const [draftRows, setDraftRows] = useState<EditableRow[]>([]);
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [updateRequestsOpen, setUpdateRequestsOpen] = useState(false);
  const [rejectRequestId, setRejectRequestId] = useState<string | null>(null);
  const [rejectRequestReason, setRejectRequestReason] = useState('');
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null);
  const [activeCell, setActiveCell] = useState<{ rowIndex: number; componentIndex: number } | null>(null);
  const [selectedEvaluationId, setSelectedEvaluationId] = useState<string | null>(null);
  const [completeOnApproval, setCompleteOnApproval] = useState(true);
  const inputRefs = useRef<Array<Array<HTMLInputElement | null>>>([]);

  const id = marksheetId ?? '';

  const detailQuery = useQuery({
    queryKey: ['marksheet', id],
    queryFn: () => marksApi.get(id),
    enabled: open && id.length > 0,
    staleTime: 10_000,
  });
  const detail = detailQuery.data;
  const evaluationLifecycle = useMemo(
    () => detail?.evaluationStatuses ?? [],
    [detail?.evaluationStatuses],
  );
  const submittedEvaluations = useMemo(
    () => evaluationLifecycle.filter((evaluation) => evaluation.status === 'SUBMITTED'),
    [evaluationLifecycle],
  );
  const approvedEvaluations = useMemo(
    () =>
      evaluationLifecycle.filter((evaluation) =>
        ['APPROVED', 'COMPLETED'].includes(evaluation.status),
      ),
    [evaluationLifecycle],
  );
  const selectedEvaluation =
    evaluationLifecycle.find((evaluation) => evaluation.componentId === selectedEvaluationId) ??
    submittedEvaluations[0] ??
    approvedEvaluations[0] ??
    null;

  useEffect(() => {
    if (!detail) {
      setSelectedEvaluationId(null);
      return;
    }
    const valid = evaluationLifecycle.some(
      (evaluation) => evaluation.componentId === selectedEvaluationId,
    );
    if (valid) return;
    setSelectedEvaluationId(
      submittedEvaluations[0]?.componentId ?? approvedEvaluations[0]?.componentId ?? null,
    );
  }, [detail?.id, evaluationLifecycle, submittedEvaluations, approvedEvaluations, selectedEvaluationId]);

  // This table renders acceptedRows from the server. Draft values are stored in
  // separate tables and are never shown here, even while the sheet is editable.
  const awaitingAcceptance = Boolean(
    detail && ['DRAFT', 'SUBMITTED', 'REJECTED'].includes(detail.status),
  );
  const dirtyCount = Object.values(dirty).filter(Boolean).length;
  const sheetTone: PillTone = awaitingAcceptance
    ? 'warning'
    : detail?.editable
      ? 'success'
      : 'neutral';
  const sheetLabel = awaitingAcceptance
    ? 'Awaiting acceptance'
    : detail?.editable
      ? 'Unlocked'
      : 'Read-only';

  useEffect(() => {
    if (!open) return;
    if (!detail) return;
    setDraftRows(
      (detail.acceptedRows ?? detail.rows)
        .map((row) => ({
          ...row,
          components: row.components.map((component) => ({ ...component })),
        }))
        .sort(compareByRollNumber),
    );
    setDirty({});
  }, [detail?.id, detail?.version, open]);

  useEffect(() => {
    if (!open) {
      setActionError(null);
      setNotice(null);
      setRejectOpen(false);
      setRejectReason('');
      setUpdateRequestsOpen(false);
      setRejectRequestId(null);
      setRejectRequestReason('');
      setSelectedEvaluationId(null);
      setActiveCell(null);
    }
  }, [open, id]);

  const storeDetail = (updated: MarksheetDetail) => {
    queryClient.setQueryData(['marksheet', id], updated);
    void queryClient.invalidateQueries({ queryKey: ['marksheets'] });
  };

  const saveMutation = useMutation({
    meta: { toast: { success: 'Marks saved.', error: 'Could not save marks.' } },
    mutationFn: (entries: MarksheetEntryInput[]) =>
      marksApi.updateEntries(id, {
        expectedVersion: detail!.version,
        entries,
        source: 'GRID',
      }),
    onSuccess: (updated) => {
      storeDetail(updated);
      setActionError(null);
      const savedCount = Object.values(dirty).filter(Boolean).length;
      setNotice(`Saved ${savedCount} ${savedCount === 1 ? 'row' : 'rows'}.`);
    },
    onError: (error) => setActionError(apiErrorMessage(error)),
  });

  const requestsQuery = useQuery({
    queryKey: ['marks-update-requests', id],
    queryFn: () => marksApi.listUpdateRequests(id),
    enabled: open && id.length > 0,
  });
  const submittedRequestCount =
    requestsQuery.data?.filter((request) => request.status === 'SUBMITTED').length ?? 0;
  const pendingReviewCount =
    submittedRequestCount + (isAdmin ? submittedEvaluations.length : 0);

  const refreshRequestViews = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['marksheet', id] }),
      queryClient.invalidateQueries({ queryKey: ['marks-update-requests', id] }),
    ]);
  };

  const acceptRequestMutation = useMutation({
    meta: { toast: { success: 'Marks update approved.', error: 'Could not approve the update.' } },
    mutationFn: (requestId: string) =>
      marksApi.acceptUpdateRequest(id, requestId, { expectedVersion: detail!.version }),
    onSuccess: async (result) => {
      setActionError(null);
      setNotice(
        `Update approved: ${result.changes} mark${result.changes === 1 ? '' : 's'} changed. Republish results when ready.`,
      );
      await refreshRequestViews();
    },
    onError: (error) => setActionError(apiErrorMessage(error)),
  });

  const rejectRequestMutation = useMutation({
    meta: { toast: { success: 'Marks update rejected.', error: 'Could not reject the update.' } },
    mutationFn: (requestId: string) =>
      marksApi.rejectUpdateRequest(id, requestId, {
        expectedVersion: detail!.version,
        reason: rejectRequestReason.trim(),
      }),
    onSuccess: async () => {
      setActionError(null);
      setNotice('Submitted marks update rejected.');
      setRejectRequestId(null);
      setRejectRequestReason('');
      await refreshRequestViews();
    },
    onError: (error) => setActionError(apiErrorMessage(error)),
  });

  const submitMutation = useMutation({
    meta: { toast: { success: 'Evaluation submitted for approval.', error: 'Could not submit the evaluation.' } },
    mutationFn: () => marksApi.submit(id, detail!.version),
    onSuccess: (updated) => {
      storeDetail(updated);
      setActionError(null);
      setNotice('Evaluation submitted for approval.');
    },
    onError: (error) => setActionError(apiErrorMessage(error)),
  });

  const verifyMutation = useMutation({
    meta: { toast: { success: 'Marks approved.', error: 'Could not approve the marks.' } },
    mutationFn: () =>
      marksApi.verify(
        id,
        detail!.version,
        selectedEvaluation?.componentId,
        completeOnApproval,
      ),
    onSuccess: async (updated) => {
      storeDetail(updated);
      setActionError(null);
      setNotice(
        completeOnApproval ? 'Marks approved and completed.' : 'Marks approved. Complete the evaluation when ready.',
      );
      await refreshRequestViews();
    },
    onError: (error) => setActionError(apiErrorMessage(error)),
  });

  const rejectMutation = useMutation({
    meta: { toast: { success: 'Evaluation returned to the teacher.', error: 'Could not return the evaluation.' } },
    mutationFn: () =>
      marksApi.reject(
        id,
        detail!.version,
        rejectReason.trim(),
        selectedEvaluation?.componentId,
      ),
    onSuccess: async (updated) => {
      storeDetail(updated);
      setRejectOpen(false);
      setRejectReason('');
      setActionError(null);
      setNotice('Evaluation returned to the teacher for correction.');
      await refreshRequestViews();
    },
    onError: (error) => setActionError(apiErrorMessage(error)),
  });

  // This modal is the read-only marks view. Drafting/editing happens in the Drafted marks modal.
  const canEdit = false;

  // Each evaluation keeps its own attendance status, so Written and Oral are
  // tallied separately instead of collapsing into one subject-level count.
  const evaluationCounts = useMemo(
    () =>
      (detail?.components ?? []).map((component) => {
        const tally = { present: 0, absent: 0, exempted: 0, notEntered: 0, total: 0 };
        for (const row of draftRows) {
          const componentRow = row.components.find((item) => item.componentId === component.id);
          const rawStatus = componentRow?.status ?? 'NOT_ENTERED';
          // A mark with a legacy NOT_ENTERED status still counts as Present.
          const status =
            rawStatus === 'NOT_ENTERED' && componentRow?.obtainedMarks != null
              ? 'PRESENT'
              : rawStatus;
          tally.total += 1;
          if (status === 'PRESENT') tally.present += 1;
          else if (status === 'ABSENT') tally.absent += 1;
          else if (status === 'EXEMPTED') tally.exempted += 1;
          else tally.notEntered += 1;
        }
        return {
          id: component.id,
          label: evaluationLabel(component.type, component.name),
          maxMarks: component.maxMarks,
          ...tally,
          resolved: tally.present + tally.absent + tally.exempted,
        };
      }),
    [detail?.components, draftRows],
  );

  // `draftRows` powers the read-only accepted-marks grid, not the review table.
  // `submittedRows` is the stable snapshot of evaluations awaiting approval;
  // `detail.rows` remains the caller's private draft and may contain newer
  // edits to evaluations that were never submitted.
  const submittedReview = useMemo(() => {
    const submittedIds = new Set(detail?.submittedEvaluationIds ?? []);
    const submittedRows = submittedIds.size > 0 ? (detail?.submittedRows ?? []) : [];
    // The server persists exactly which evaluations were submitted. A submitted
    // owner's draft snapshot can also hold private work on other evaluations,
    // so never infer the review scope from resolved marks alone.
    const resolvedRows: MarksheetRow[] = [];
    for (const row of submittedRows) {
      const resolved = row.components.filter(
        (component) =>
          submittedIds.has(component.componentId) &&
          ((component.status ?? 'NOT_ENTERED') !== 'NOT_ENTERED' ||
            component.obtainedMarks != null),
      );
      if (resolved.length === 0) continue;
      resolvedRows.push(row);
    }
    const sortedRows = [...resolvedRows].sort(compareByRollNumber);
    return {
      rows: resolvedRows,
      sortedRows,
      components: (detail?.components ?? []).filter(
        (component) =>
          submittedIds.has(component.id) &&
          (!selectedEvaluationId || component.id === selectedEvaluationId),
      ),
      unresolvedCount: submittedRows.length - resolvedRows.length,
    };
  }, [
    detail?.submittedRows,
    detail?.submittedEvaluationIds,
    detail?.components,
    selectedEvaluationId,
  ]);

  // An evaluation-only submission is valid. Verification only needs at least
  // one resolved evaluation per student; untouched evaluations keep their
  // approved marks instead of blocking the whole sheet.
  const rowsMissingSubmittedEvaluation = submittedReview.unresolvedCount;
  const reviewComponents = submittedReview.components;
  const submittedScope = detail
    ? [
        detail.exam.name,
        detail.academicYear.name,
        detail.class.name,
        detail.subject.name,
        reviewComponents
          .map((component) => evaluationLabel(component.type, component.name))
          .join(', ') || 'no submitted evaluations',
        `Draft ${detail.id}`,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';
  const submittedOwners = useMemo(() => {
    const names = new Set<string>();
    for (const evaluation of detail?.pendingSubmission?.evaluations ?? []) {
      if (evaluation.ownerName) names.add(evaluation.ownerName);
    }
    if (names.size === 0 && detail?.pendingSubmission?.submittedByName) {
      names.add(detail.pendingSubmission.submittedByName);
    }
    return [...names];
  }, [detail?.pendingSubmission]);

  const handleComponentChange = useCallback(
    (studentMarkId: string, componentId: string, rawValue: string) => {
      const value = rawValue === '' ? null : Number(rawValue);
      if (value !== null && (!Number.isFinite(value) || value < 0)) return;
      setNotice(null);
      setDraftRows((current) =>
        current.map((row) => {
          if (row.studentMarkId !== studentMarkId) return row;
          const components = row.components.map((component) => {
            if (component.componentId !== componentId) return component;
            const status: MarkStatus =
              value !== null
                ? 'PRESENT'
                : component.status === 'PRESENT'
                  ? 'NOT_ENTERED'
                  : (component.status ?? 'NOT_ENTERED');
            return { ...component, obtainedMarks: value, status };
          });
          return {
            ...row,
            components,
            status: deriveRowStatus(components, detail?.isOptional ?? false),
          };
        }),
      );
      setDirty((current) => ({ ...current, [studentMarkId]: true }));
    },
    [detail?.isOptional],
  );

  const handleComponentStatusChange = useCallback(
    (studentMarkId: string, componentId: string, status: StatusChange | 'NOT_ENTERED') => {
      setDraftRows((current) =>
        current.map((item) => {
          if (item.studentMarkId !== studentMarkId) return item;
          const components = item.components.map((c) =>
            c.componentId === componentId
              ? {
                  ...c,
                  status,
                  obtainedMarks: status === 'ABSENT' || status === 'EXEMPTED' ? 0 : c.obtainedMarks,
                }
              : c,
          );
          return {
            ...item,
            components,
            status: deriveRowStatus(components, detail?.isOptional ?? false),
          };
        }),
      );
      setDirty((current) => ({ ...current, [studentMarkId]: true }));
    },
    [detail?.isOptional],
  );

  const applyStatus = (ids: Set<string>, status: StatusChange) => {
    setNotice(null);
    setDraftRows((current) =>
      current.map((item) => {
        if (!ids.has(item.studentMarkId)) return item;
        const components = item.components.map((component) => ({
          ...component,
          status,
          obtainedMarks: status === 'PRESENT' ? component.obtainedMarks : 0,
        }));
        return {
          ...item,
          components,
          status: deriveRowStatus(components, detail?.isOptional ?? false),
        };
      }),
    );
    setDirty((current) => {
      const next = { ...current };
      for (const id of ids) next[id] = true;
      return next;
    });
  };

  const handleStatusChange = (row: EditableRow, status: StatusChange) => {
    if (status === 'EXEMPTED' && !detail?.isOptional) return;
    const hasValues = row.components.some((component) => component.obtainedMarks !== null);
    if (hasValues && (status === 'ABSENT' || status === 'EXEMPTED')) {
      setPendingConfirmation({
        kind: 'status',
        ids: [row.studentMarkId],
        status,
        message: `Clear the entered evaluation marks for ${row.studentName} and mark the student ${status.toLowerCase()}?`,
      });
      return;
    }
    applyStatus(new Set([row.studentMarkId]), status);
  };

  const markAbsentFromActionBar = () => {
    if (!canEdit || busy) return;
    if (!activeCell) return;
    const row = draftRows[activeCell.rowIndex];
    if (row && row.status !== 'ABSENT') handleStatusChange(row, 'ABSENT');
  };

  const markExemptFromActionBar = () => {
    if (!canEdit || busy || !detail?.isOptional) return;
    if (!activeCell) return;
    const row = draftRows[activeCell.rowIndex];
    if (row && row.status !== 'EXEMPTED') handleStatusChange(row, 'EXEMPTED');
  };

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>, rowIndex: number, componentIndex: number) => {
      if (event.key === 'ArrowDown' || (event.key === 'Enter' && !event.shiftKey)) {
        event.preventDefault();
        const next = inputRefs.current[rowIndex + 1]?.[componentIndex];
        next?.focus();
        next?.select();
      } else if (event.key === 'ArrowUp' || (event.key === 'Enter' && event.shiftKey)) {
        event.preventDefault();
        const previous = inputRefs.current[rowIndex - 1]?.[componentIndex];
        previous?.focus();
        previous?.select();
      } else if (event.key === 'ArrowRight' && componentIndex < (detail?.components.length ?? 1) - 1) {
        event.preventDefault();
        inputRefs.current[rowIndex]?.[componentIndex + 1]?.focus();
      } else if (event.key === 'ArrowLeft' && componentIndex > 0) {
        event.preventDefault();
        inputRefs.current[rowIndex]?.[componentIndex - 1]?.focus();
      }
    },
    [detail?.components.length],
  );

  const handleSave = () => {
    if (!detail || !canEdit) return;
    setActionError(null);
    setNotice(null);
    try {
      const entries = buildEntries(draftRows, dirty, detail);
      if (entries.length === 0) {
        setActionError('Change at least one student status or mark before saving.');
        return;
      }
      saveMutation.mutate(entries);
    } catch (error) {
      setActionError(apiErrorMessage(error));
    }
  };
  const busy =
    saveMutation.isPending ||
    submitMutation.isPending ||
    verifyMutation.isPending ||
    rejectMutation.isPending;
  const saveLabel = 'Save draft';

  const modalTitle = detail
    ? `${detail.class.name} — ${detail.subject.name}`
    : 'Marksheet';
  const entryWindowText = detail ? formatMarksEntryWindow(detail.marksEntryWindow) : null;
  const modalDescription = detail ? (
    <div className="mt-1 flex flex-wrap items-center gap-1">
      <span className="rounded-md bg-teal-50 px-1.5 py-0.5 font-semibold text-teal-800 ring-1 ring-teal-100">
        {detail.exam.name}
      </span>
      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-600">
        {detail.academicYear.name}
      </span>
      <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700">
        Full marks {detail.fullMarks}
      </span>
      {isAdmin && detail.teacher?.name && (
        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-600">
          By {detail.teacher.name}
        </span>
      )}
      {entryWindowText && (
        <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-amber-800 ring-1 ring-amber-100">
          <CalendarClock className="h-3 w-3 shrink-0" />
          <span className="truncate">
            <span className="hidden sm:inline">Marks entry window: </span>
            {entryWindowText}
          </span>
        </span>
      )}
    </div>
  ) : (
    'View and update marks for the selected marksheet.'
  );

  const handleRequestClose = () => {
    if (dirtyCount > 0) {
      setPendingConfirmation({ kind: 'close' });
      return;
    }
    onClose();
  };

  return (
    <>
      <Modal
        open={open}
        onClose={handleRequestClose}
        title={modalTitle}
        description={modalDescription}
        icon={<ClipboardList className="h-5 w-5" />}
        size="wide"
        compact
      >
        <div className="space-y-2 sm:space-y-3">
          {detailQuery.isLoading && <LoadingState label="Loading marksheet…" />}
          {detailQuery.error && (
            <ErrorBanner
              error={detailQuery.error}
              title="Could not load marksheet"
              onRetry={() => void detailQuery.refetch()}
            />
          )}
          {!detailQuery.isLoading && !detailQuery.error && !detail && (
            <EmptyState title="Marksheet not found" description="This marksheet is not available." />
          )}

          {detail && (
            <>
              <div className="flex flex-col gap-1.5 rounded-xl border border-[#E2E8F0] bg-white p-2.5 shadow-xs sm:gap-2 sm:rounded-2xl sm:p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone={sheetTone}>{sheetLabel}</Pill>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {canEdit && (
                      <button
                        type="button"
                        disabled={busy || dirtyCount === 0}
                        onClick={handleSave}
                        className="flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold sm:px-3.5 sm:py-1 sm:text-xs text-[#0F172A] hover:bg-slate-50 disabled:opacity-40"
                      >
                        <Save className="h-3.5 w-3.5 text-[#0F766E]" />
                        {saveMutation.isPending ? 'Saving…' : saveLabel}
                      </button>
                    )}

                    {canEdit && (
                      <button
                        type="button"
                        disabled={busy || !activeCell}
                        onClick={markAbsentFromActionBar}
                        title="Mark the student in the focused row absent"
                        className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold sm:px-3.5 sm:py-1 sm:text-xs text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        Mark absent
                      </button>
                    )}

                    {canEdit && detail.isOptional && (
                      <button
                        type="button"
                        disabled={busy || !activeCell}
                        onClick={markExemptFromActionBar}
                        title="Mark the student in the focused row exempt"
                        className="flex items-center gap-1.5 rounded-xl border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-semibold sm:px-3.5 sm:py-1 sm:text-xs text-purple-700 hover:bg-purple-100 disabled:opacity-40"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        Mark exempt
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setActionError(null);
                        setNotice(null);
                        setUpdateRequestsOpen(true);
                      }}
                      className="flex items-center gap-1.5 rounded-xl bg-[#4F46E5] px-2.5 py-1 text-[11px] font-semibold sm:px-3.5 sm:py-1 sm:text-xs text-white hover:bg-[#4338CA]"
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      Submitted marks updates
                      {isAdmin && pendingReviewCount > 0 && (
                        <span className="rounded-full bg-white/25 px-1.5 py-0.5 text-[10px] leading-none">
                          {pendingReviewCount}
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {notice && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800">
                    {notice}
                  </div>
                )}
                {actionError && (
                  <ErrorBanner error={new Error(actionError)} title="Could not complete the action" />
                )}
                {detail.rejection && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800">
                    <p className="font-bold">Returned for correction</p>
                    <p className="mt-0.5">{detail.rejection.reason}</p>
                    <p className="mt-1 text-[11px] text-amber-700">
                      Returned {formatDateTime(detail.rejection.at)}
                    </p>
                  </div>
                )}
                {canEdit && (
                  <div className="flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] text-indigo-900">
                    <PencilLine className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <span>
                      <strong className="font-bold">Editing is on.</strong> Enter marks directly in
                      the cells below and choose the outcome status (Present / Absent / Exempt) from
                      the Status column. Save with <strong> Save draft</strong>. Submit only when
                      every student is resolved.
                    </span>
                  </div>
                )}
                {!canEdit && (
                  <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-[#64748B]">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      <strong className="font-bold text-[#334155]">Read-only. </strong>
                      {awaitingAcceptance
                        ? 'This table shows accepted marks only. Submit and accept the current draft in the Drafted marks modal to populate it.'
                        : isAdmin
                          ? 'Published marks are view-only here. Approved marks updates appear automatically after approval; create and submit updates from the Drafted marks modal.'
                          : readOnlyReason(detail, isAdmin) +
                            ' Your updates appear here after the School Admin approves them.'}
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs">
                  <span className="text-[10px] font-semibold text-[#64748B]">Legend:</span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                    <span className="font-mono">AB</span> Absent
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-purple-200 bg-purple-50 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700">
                    <span className="font-mono">ET</span> Exempted
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    <span className="font-mono">0</span> Scored zero (Present)
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                    <span className="font-mono">—</span> Not entered
                  </span>
                  <span className="text-[10px] text-[#94A3B8]">Other values = marks obtained</span>
                </div>

                <div className="grid gap-1.5 sm:grid-cols-2">
                  {evaluationCounts.map((evaluation) => (
                    <div
                      key={evaluation.id}
                      className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                        <span className="text-[11px] font-bold text-[#0F172A]">
                          {evaluation.label}{' '}
                          <span className="font-normal text-[#94A3B8]">
                            ({evaluation.maxMarks} marks)
                          </span>
                        </span>
                        <span className="text-[10px] text-[#64748B] sm:text-[11px]">
                          Completion:{' '}
                          <strong className="text-[#0F172A]">
                            {evaluation.resolved}/{evaluation.total}
                          </strong>{' '}
                          resolved
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-[#64748B] sm:gap-4 sm:text-[11px]">
                        <span>
                          Present: <strong className="text-emerald-700">{evaluation.present}</strong>
                        </span>
                        <span>
                          Absent: <strong className="text-rose-600">{evaluation.absent}</strong>
                        </span>
                        <span>
                          Exempted: <strong className="text-purple-600">{evaluation.exempted}</strong>
                        </span>
                        <span>
                          Remaining:{' '}
                          <strong className="text-amber-600">
                            {evaluation.total - evaluation.resolved}
                          </strong>
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {detail.counts.totalStudents === 0 ? (
                <EmptyState
                  title="No eligible students"
                  description="No active students in this class are eligible for this subject."
                />
              ) : (
                <div className="space-y-2 sm:space-y-3">
                  <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xs sm:rounded-2xl">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-[11px]">
                        <thead>
                          <tr className="bg-[#0f1e36] font-semibold text-white">
                            <th scope="col" className="w-14 px-2 py-1 sm:w-24 sm:px-3 sm:py-1">Roll No.</th>
                            <th scope="col" className="min-w-24 px-2.5 py-1 sm:min-w-44 sm:px-4 sm:py-1">Student Name</th>
                          {detail.components.map((component) => (
                            <th
                              key={component.id}
                              scope="col"
                              className="w-20 px-2 py-1 text-right sm:w-24 sm:px-3 sm:py-1"
                            >
                              {component.name} ({component.maxMarks})
                            </th>
                          ))}
                          <th scope="col" className="w-20 bg-[#0a1526] px-2 py-1 text-right text-teal-300 sm:w-24 sm:px-3 sm:py-1">
                            Total ({detail.fullMarks})
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {draftRows.map((row, rowIndex) => (
                          <MarkRow
                            key={row.studentMarkId}
                            row={row}
                            rowIndex={rowIndex}
                            components={detail.components}
                            fullMarks={detail.fullMarks}
                            isOptional={detail.isOptional}
                            canEdit={canEdit}
                            isDirty={Boolean(dirty[row.studentMarkId])}
                            inputRefs={inputRefs}
                            onComponentChange={handleComponentChange}
                            onComponentStatusChange={handleComponentStatusChange}
                            onKeyDown={handleKeyDown}
                            onSetActiveCell={setActiveCell}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                </div>
              )}

              {(detail.status === 'PUBLISHED' || detail.status === 'VERIFIED') && (
                <div className="flex justify-end">
                  <Pill tone={isAdmin ? 'info' : 'neutral'}>
                    {isAdmin
                      ? 'Submitted marks updates are applied only after your approval'
                      : 'Marks changes require School Admin approval'}
                  </Pill>
                </div>
              )}

            </>
          )}

        </div>
      </Modal>

      <Modal
        open={updateRequestsOpen}
        onClose={() => setUpdateRequestsOpen(false)}
        title="Submitted marks updates"
        description={
          isAdmin
            ? 'Review proposed changes. Approval applies the marks and flags published results for republishing.'
            : 'View the status of submitted marks updates. A School Admin reviews and applies approved changes.'
        }
        icon={<ClipboardList className="h-5 w-5" />}
        size="lg"
        footer={
          <button
            type="button"
            onClick={() => setUpdateRequestsOpen(false)}
            className="w-full sm:w-auto rounded-xl border border-[#CBD5E1] px-4 py-2 text-sm font-semibold text-[#334155] hover:bg-slate-50 sm:px-4 sm:py-1.5 sm:text-xs"
          >
            Close
          </button>
        }
      >
        {notice && (
          <div className="mb-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800">
            {notice}
          </div>
        )}
        {actionError && (
          <div className="mb-2">
            <ErrorBanner error={new Error(actionError)} title="Could not complete the action" />
          </div>
        )}
        {requestsQuery.isLoading && <LoadingState label="Loading submitted updates…" />}

        {submittedEvaluations.length > 0 && (
          <div className="mb-2 min-w-0 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-[#475569]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="warning">Awaiting approval</Pill>
                <span className="font-semibold text-[#0F172A]">Submitted draft marks</span>
              </div>
              <span className="text-[11px] text-[#94A3B8]">
                {detail?.submittedAt
                  ? `Submitted ${formatDateTime(detail.submittedAt)}`
                  : 'Submitted for approval'}
              </span>
            </div>
            {submittedEvaluations.length > 1 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold text-[#64748B]">Evaluation:</span>
                {submittedEvaluations.map((evaluation) => {
                  const component = detail?.components.find(
                    (item) => item.id === evaluation.componentId,
                  );
                  const label = component
                    ? evaluationLabel(component.type, component.name)
                    : evaluation.componentId.slice(0, 8);
                  return (
                    <button
                      key={evaluation.componentId}
                      type="button"
                      onClick={() => setSelectedEvaluationId(evaluation.componentId)}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        selectedEvaluation?.componentId === evaluation.componentId
                          ? 'bg-amber-600 text-white'
                          : 'bg-white text-amber-800 ring-1 ring-amber-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="mt-2 text-[10px] font-medium text-[#475569]">{submittedScope}</p>
            {detail?.pendingSubmission && (
              <p className="mt-1 text-[10px] text-[#94A3B8]">
                Submitted by {submittedOwners.join(', ')}. Only the evaluations listed above are
                promoted into Approved marks when accepted; other private drafts and unsubmitted
                evaluations stay untouched.
              </p>
            )}

            {submittedReview.rows.length === 0 ? (
              <p className="mt-2 text-amber-800">No submitted evaluations were found in this draft.</p>
            ) : (
              <div className="mt-3 max-h-64 overflow-auto rounded-lg border border-amber-200 bg-white [-webkit-overflow-scrolling:touch]">
                <table className="w-full min-w-[420px] sm:min-w-[560px] text-left text-[10px] sm:text-[11px]">
                  <thead className="bg-[#F8FAFC] text-[9px] sm:text-[10px] uppercase tracking-wide text-[#94A3B8]">
                    <tr>
                      <th className="px-1.5 py-1 sm:px-2">Roll</th>
                      <th className="px-1.5 py-1 sm:px-2">Student</th>
                      <th className="px-1.5 py-1 sm:px-2">Type</th>
                      <th className="px-1.5 py-1 sm:px-2">Before</th>
                      <th className="px-1.5 py-1 sm:px-2">After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submittedReview.sortedRows.flatMap((row) => {
                      const accepted = detail?.acceptedRows.find(
                        (item) => item.studentId === row.studentId,
                      );
                      return reviewComponents.map((component) => {
                        const beforeComponent = accepted?.components.find(
                          (item) => item.componentId === component.id,
                        );
                        const afterComponent = row.components.find(
                          (item) => item.componentId === component.id,
                        );
                        const beforeValue = beforeComponent?.obtainedMarks ?? null;
                        const afterValue = afterComponent?.obtainedMarks ?? null;
                        const beforeStatus = beforeComponent?.status ?? 'NOT_ENTERED';
                        const afterStatus = afterComponent?.status ?? 'NOT_ENTERED';
                        const changed = beforeStatus !== afterStatus || beforeValue !== afterValue;
                        return (
                          <tr key={`${row.studentMarkId}:${component.id}`} className="border-t border-[#F1F5F9]">
                            <td className="px-1.5 py-1 sm:px-2 font-mono text-[#94A3B8]">
                              {row.rollNumber ?? '—'}
                            </td>
                            <td className="px-1.5 py-1 sm:px-2 font-semibold text-[#0F172A]">
                              {row.studentName}
                            </td>
                            <td className="px-1.5 py-1 sm:px-2 text-[#475569]">
                              {evaluationLabel(component.type, component.name)}
                            </td>
                            <td className="px-1.5 py-1 sm:px-2 font-mono text-[#64748B]">
                              {proposedMarkLabel(beforeStatus, beforeValue, component.maxMarks)}
                            </td>
                            <td
                              className={`px-1.5 py-1 sm:px-2 font-mono ${changed ? 'font-bold text-[#0F766E]' : ''}`}
                            >
                              {proposedMarkLabel(afterStatus, afterValue, component.maxMarks)}
                            </td>
                          </tr>
                        );
                      });
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {isAdmin && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-amber-200 pt-2.5">
                <label className="flex w-full sm:w-auto items-center gap-2 text-xs font-semibold text-amber-900">
                  <input
                    type="checkbox"
                    checked={completeOnApproval}
                    onChange={(event) => setCompleteOnApproval(event.target.checked)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                  Complete on approval
                </label>
                <button
                  type="button"
                  disabled={
                    busy ||
                    !selectedEvaluation ||
                    selectedEvaluation.status !== 'SUBMITTED' ||
                    submittedReview.rows.length === 0 ||
                    rowsMissingSubmittedEvaluation > 0
                  }
                  title={
                    !selectedEvaluation || selectedEvaluation.status !== 'SUBMITTED'
                      ? 'Select an evaluation awaiting approval.'
                      : submittedReview.rows.length === 0
                        ? 'No submitted evaluations to approve.'
                        : rowsMissingSubmittedEvaluation > 0
                          ? `${rowsMissingSubmittedEvaluation} student(s) have no submitted evaluation. The submitter must enter marks, AB or ET for at least one evaluation before approval.`
                          : completeOnApproval
                            ? 'Approve and complete this evaluation'
                            : 'Approve this evaluation without completing it'
                  }
                  onClick={() => {
                    setActionError(null);
                    setNotice(null);
                    verifyMutation.mutate();
                  }}
                  className="flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 sm:py-1.5 sm:text-xs"
                >
                  <ShieldCheck className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  {verifyMutation.isPending
                    ? 'Approving…'
                    : completeOnApproval
                      ? 'Approve & complete marks'
                      : 'Approve marks'}
                </button>
                <button
                  type="button"
                  disabled={rejectMutation.isPending}
                  title={
                    rejectMutation.isPending
                      ? 'Returning for correction…'
                      : 'Return this submitted draft for correction'
                  }
                  onClick={() => setRejectOpen(true)}
                  className="flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-amber-600 bg-amber-600 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:border-amber-300 disabled:bg-white disabled:text-amber-700 disabled:opacity-50 sm:py-1.5 sm:text-xs"
                >
                  <AlertTriangle className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  Return for correction
                </button>
              </div>
            )}
          </div>
        )}

        {requestsQuery.data?.length === 0 && submittedEvaluations.length === 0 && (
          <EmptyState
            title="No submitted updates"
            description="Marks update requests will appear here when they are submitted for approval."
          />
        )}
        <div className="space-y-2">
          {requestsQuery.data?.map((request) => (
            <div
              key={request.id}
              className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-[11px] text-[#475569]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill
                    tone={
                      request.status === 'ACCEPTED'
                        ? 'success'
                        : request.status === 'REJECTED'
                          ? 'danger'
                          : 'info'
                    }
                  >
                    {request.status === 'SUBMITTED'
                      ? 'Awaiting approval'
                      : request.status.toLowerCase()}
                  </Pill>
                  <span className="font-semibold text-[#0F172A]">
                    {request.proposedEntryCount} student
                    {request.proposedEntryCount === 1 ? '' : 's'} proposed
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  
                  <span className="text-[11px] text-[#94A3B8]">
                    {formatDateTime(request.submittedAt)}
                  </span>
                </div>
              </div>
              <p className="mt-2 break-words">
                <span className="font-semibold text-[#334155]">Reason: </span>
                {request.reason}
              </p>

              {(request.proposedEntries ?? []).length > 0 && (
                <div className="mt-3 overflow-x-auto rounded-lg border border-[#E2E8F0]">
                  <table className="w-full min-w-[560px] text-left text-[11px]">
                    <thead className="bg-[#F8FAFC] text-[10px] uppercase tracking-wide text-[#94A3B8]">
                      <tr>
                        <th className="px-2 py-1">Roll</th>
                        <th className="px-2 py-1">Student</th>
                        <th className="px-2 py-1">Component</th>
                        <th className="px-2 py-1">Marks before</th>
                        <th className="px-2 py-1">Marks after</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const proposedIds = new Set(
                          request.proposedEntries.flatMap((item) =>
                            item.components.map((component) => component.componentId),
                          ),
                        );
                        const componentsForRequest = (detail?.components ?? []).filter((component) =>
                          proposedIds.has(component.id),
                        );
                        return request.proposedEntries.flatMap((entry) => {
                          const row = detail?.rows.find(
                            (item) => item.studentMarkId === entry.studentMarkId,
                          );
                          const before =
                            entry.before ??
                            (row
                              ? {
                                  status: row.status,
                                  totalObtained: row.totalObtained,
                                  note: row.note,
                                  components: row.components,
                                }
                              : null);
                          // Requests are evaluation-based. Show only the evaluation
                          // the requester proposed, not every configured component.
                          return componentsForRequest.map((component) => {
                            const beforeComponent = before?.components.find(
                            (item) => item.componentId === component.id,
                          );
                          const afterComponent = entry.components.find(
                            (item) => item.componentId === component.id,
                          );
                          const beforeValue = beforeComponent?.obtainedMarks ?? null;
                          const afterValue = afterComponent?.obtainedMarks ?? null;
                          const beforeStatus = beforeComponent?.status ?? 'NOT_ENTERED';
                          const afterStatus =
                            afterComponent?.status ??
                            (afterValue !== null
                              ? 'PRESENT'
                              : entry.status === 'ABSENT' || entry.status === 'EXEMPTED'
                                ? entry.status
                                : 'NOT_ENTERED');
                          return (
                            <tr
                              key={`${entry.studentMarkId}:${component.id}`}
                              className="border-t border-[#F1F5F9]"
                            >
                              <td className="px-2 py-1 font-mono text-[#94A3B8]">
                                {row?.rollNumber ?? '—'}
                              </td>
                              <td className="px-2 py-1 font-semibold text-[#0F172A]">
                                {row?.studentName ?? entry.studentMarkId.slice(0, 8)}
                              </td>
                              <td className="px-2 py-1 text-[#475569]">{component.name}</td>
                              <td className="px-2 py-1 font-mono text-[#64748B]">
                                {proposedMarkLabel(beforeStatus, beforeValue, component.maxMarks)}
                              </td>
                              <td className="px-2 py-1 font-mono font-bold text-[#0F766E]">
                                {proposedMarkLabel(afterStatus, afterValue, component.maxMarks)}
                              </td>
                            </tr>
                          );
                        });
                      });
                      })()}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="mt-1 break-words">
                Submitted by {request.submittedByName ?? request.submittedBy}
              </p>
              {request.processedAt && (
                <p className="mt-1 break-words">
                  {request.status === 'ACCEPTED' ? 'Approved' : 'Rejected'} by{' '}
                  {request.processedByName ?? request.processedBy} ·{' '}
                  {formatDateTime(request.processedAt)}
                  {request.processingNote ? ` — ${request.processingNote}` : ''}
                </p>
              )}
              {request.status === 'SUBMITTED' && isAdmin && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-2.5">
                  <button
                    type="button"
                    disabled={acceptRequestMutation.isPending}
                    onClick={() => acceptRequestMutation.mutate(request.id)}
                    className="flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 sm:py-1.5 sm:text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve & apply marks
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRejectRequestId(request.id);
                      setRejectRequestReason('');
                    }}
                    className="w-full sm:w-auto rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 sm:py-1.5 sm:text-xs"
                  >
                    Reject
                  </button>
                  {rejectRequestId === request.id && (
                    <div className="flex w-full flex-wrap items-center gap-2 pt-1">
                      <input
                        value={rejectRequestReason}
                        onChange={(event) => setRejectRequestReason(event.target.value)}
                        placeholder="Reason for rejection"
                        maxLength={500}
                        className="min-w-[200px] flex-1 rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        disabled={
                          rejectRequestMutation.isPending || rejectRequestReason.trim().length < 3
                        }
                        onClick={() => rejectRequestMutation.mutate(request.id)}
                        className="w-full sm:w-auto rounded-lg bg-rose-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:py-1.5 sm:text-xs"
                      >
                        Confirm reject
                      </button>
                      <button
                        type="button"
                        onClick={() => setRejectRequestId(null)}
                        className="w-full sm:w-auto text-sm font-semibold text-[#64748B] sm:text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </Modal>

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Return marksheet for correction"
        description="The reason is shown to the teacher with the request."
        icon={<AlertTriangle className="h-5 w-5" />}
        footer={
          <>
            <button
              type="button"
              onClick={() => setRejectOpen(false)}
              className="rounded-xl px-3 py-1 text-[11px] font-semibold sm:px-4 sm:py-1 sm:text-xs text-[#64748B] hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={rejectReason.trim().length < 3 || rejectMutation.isPending}
              onClick={() => {
                setActionError(null);
                rejectMutation.mutate();
              }}
              className="rounded-xl bg-amber-600 px-3 py-1 text-[11px] font-semibold sm:px-4 sm:py-1 sm:text-xs text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {rejectMutation.isPending ? 'Returning…' : 'Return marksheet'}
            </button>
          </>
        }
      >
        <label className="block text-xs font-semibold text-[#334155]">
          Reason
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            placeholder="e.g. Roll 104 was marked absent by mistake; re-check the theory paper."
            className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </label>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingConfirmation)}
        title={
          pendingConfirmation?.kind === 'close'
            ? 'Close without saving?'
            : 'Clear entered marks?'
        }
        message={
          pendingConfirmation?.kind === 'close'
            ? 'You have unsaved edits. Close without saving?'
            : pendingConfirmation?.message ?? ''
        }
        note={
          pendingConfirmation?.kind === 'close'
            ? 'Your unsaved mark changes will be lost.'
            : "The student's status will be updated and any entered marks cleared."
        }
        confirmLabel={pendingConfirmation?.kind === 'close' ? 'Close without saving' : 'Clear marks'}
        onCancel={() => setPendingConfirmation(null)}
        onConfirm={() => {
          const pending = pendingConfirmation;
          setPendingConfirmation(null);
          if (!pending) return;
          if (pending.kind === 'close') {
            onClose();
          } else {
            applyStatus(new Set(pending.ids), pending.status);
          }
        }}
      />
    </>
  );
}
