import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Info, Lock, PencilLine, Unlock } from 'lucide-react';
import { marksApi } from '../../services/endpoints/marks.api.js';
import type {
  MarksheetDetail,
  MarksheetEntryInput,
  MarksheetRow,
  MarkStatus,
} from '../../types/domain.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import { compareByRollNumber } from '../../utils/sort-by-roll.js';
import { Badge } from '../ui/Badge.js';
import { Button } from '../ui/Button.js';
import { EmptyState, ErrorBanner, LoadingState, Pill, type PillTone } from '../ui/Feedback.js';
import { Modal } from '../ui/Modal.js';

type RowStatus = MarkStatus | 'NOT_ENTERED';
type RowDraft = {
  status: RowStatus;
  components: Record<string, string>;
  componentStatuses: Record<string, RowStatus>;
  note: string;
};

const SOURCE_LABELS: Record<string, string> = {
  RAPID: 'rapid',
  EXCEL: 'excel',
  GRID: 'grid',
};

/** Read-only approved values, shown beside the editable draft grid. */
function approvedMarksLabel(row: MarksheetRow | undefined, componentId?: string | null): string {
  if (!row) return '—';
  const components = componentId
    ? row.components.filter((component) => component.componentId === componentId)
    : row.components;
  if (components.length === 0) return '—';
  return components
    .map((component) => {
      if (component.status === 'ABSENT') return 'AB';
      if (component.status === 'EXEMPTED') return 'ET';
      return component.obtainedMarks === null ? '—' : String(component.obtainedMarks);
    })
    .join(' / ');
}

const STATUS_LABELS: Record<RowStatus, string> = {
  NOT_ENTERED: 'Not entered',
  PRESENT: 'Present',
  ABSENT: 'Absent',
  EXEMPTED: 'Exempted',
};

const STATUS_TONES: Record<RowStatus, PillTone> = {
  NOT_ENTERED: 'warning',
  PRESENT: 'success',
  ABSENT: 'danger',
  EXEMPTED: 'purple',
};

export interface DraftedMarksModalProps {
  open: boolean;
  marksheetId: string | null;
  onClose: () => void;
  /** Limits drafting/validation/submission to one evaluation of a combined marksheet. */
  componentId?: string | null;
  componentLabel?: string | null;
}

function deriveRowStatus(componentStatuses: RowStatus[], isOptional: boolean): RowStatus {
  if (componentStatuses.length === 0) return 'NOT_ENTERED';
  if (componentStatuses.some((status) => status === 'NOT_ENTERED')) return 'NOT_ENTERED';
  if (componentStatuses.some((status) => status === 'PRESENT')) return 'PRESENT';
  if (componentStatuses.every((status) => status === 'EXEMPTED')) return isOptional ? 'EXEMPTED' : 'ABSENT';
  if (componentStatuses.every((status) => status === 'ABSENT')) return 'ABSENT';
  return componentStatuses.some((status) => status === 'ABSENT') ? 'ABSENT' : 'EXEMPTED';
}

function normalizeComponentStatus(
  component: MarksheetRow['components'][number] | undefined,
): RowStatus {
  const status = (component?.status ?? 'NOT_ENTERED') as RowStatus;
  if (status === 'NOT_ENTERED' && component?.obtainedMarks != null) return 'PRESENT';
  return status;
}

function submittedEvaluationIds(detail: MarksheetDetail): Set<string> {
  return new Set(detail.submittedEvaluationIds ?? []);
}

/** Pin submitted evaluations to their reviewed snapshot for grid display. */
function gridDetailFor(detail: MarksheetDetail, submittedIds: Set<string>): MarksheetDetail {
  if (!detail.submittedRows || submittedIds.size === 0) return detail;
  const submittedByStudent = new Map(detail.submittedRows.map((row) => [row.studentId, row]));
  return {
    ...detail,
    rows: detail.rows.map((row) => {
      const submitted = submittedByStudent.get(row.studentId);
      if (!submitted) return row;
      return {
        ...row,
        components: row.components.map((component) => {
          if (!submittedIds.has(component.componentId)) return component;
          return (
            submitted.components.find((item) => item.componentId === component.componentId) ??
            component
          );
        }),
      };
    }),
  };
}

function buildDrafts(detail: MarksheetDetail): Record<string, RowDraft> {
  return Object.fromEntries(
    detail.rows.map((row) => [
      row.studentMarkId,
      (() => {
        const componentStatuses = Object.fromEntries(
          detail.components.map((component) => {
            const found = row.components.find((item) => item.componentId === component.id);
            return [component.id, normalizeComponentStatus(found)];
          }),
        ) as Record<string, RowStatus>;
        const components = Object.fromEntries(
          detail.components.map((component) => {
            const found = row.components.find((item) => item.componentId === component.id);
            const status = normalizeComponentStatus(found);
            const obtained = found?.obtainedMarks;
            return [
              component.id,
              status === 'ABSENT' || status === 'EXEMPTED' ? '0' : String(obtained ?? ''),
            ];
          }),
        );
        return {
          status: deriveRowStatus(Object.values(componentStatuses), detail.isOptional),
          componentStatuses,
          components,
          note: row.note ?? '',
        };
      })(),
    ]),
  );
}

function toMark(raw: string): number | null {
  if (!raw.trim()) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function rowChanged(
  draft: RowDraft | undefined,
  previous: RowDraft | undefined,
  components: MarksheetDetail['components'],
): boolean {
  if (!draft || !previous) return Boolean(draft) !== Boolean(previous);
  if (draft.note !== previous.note) return true;
  return components.some((component) => {
    const draftStatus = draft.componentStatuses[component.id] ?? 'NOT_ENTERED';
    const prevStatus = previous.componentStatuses[component.id] ?? 'NOT_ENTERED';
    if (draftStatus !== prevStatus) return true;
    return (
      toMark(draft.components[component.id] ?? '') !== toMark(previous.components[component.id] ?? '')
    );
  });
}

function buildEntries(
  detail: MarksheetDetail,
  drafts: Record<string, RowDraft>,
  previousDrafts: Record<string, RowDraft>,
  components: MarksheetDetail['components'],
): MarksheetEntryInput[] {
  const entries: MarksheetEntryInput[] = [];
  for (const row of detail.rows) {
    const draft = drafts[row.studentMarkId];
    if (!draft || !rowChanged(draft, previousDrafts[row.studentMarkId], components)) continue;
    const componentEntries = components.map((component) => {
      const status = draft.componentStatuses[component.id] ?? 'NOT_ENTERED';
      const obtainedMarks = toMark(draft.components[component.id] ?? '');
      return {
        componentId: component.id,
        obtainedMarks: status === 'PRESENT' ? obtainedMarks : null,
        status,
      };
    });
    entries.push({
      studentMarkId: row.studentMarkId,
      status: draft.status === 'NOT_ENTERED' ? undefined : (draft.status as Exclude<RowStatus, 'NOT_ENTERED'>),
      components: componentEntries,
      note: draft.note.trim() || null,
    });
  }
  return entries;
}

/** One modal for drafting/submitting marks and for submitting marks updates. */
export const DraftedMarksModal: React.FC<DraftedMarksModalProps> = ({
  open,
  marksheetId,
  onClose,
  componentId,
  componentLabel,
}) => {
  const queryClient = useQueryClient();
  const id = marksheetId ?? '';
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [baseline, setBaseline] = useState<Record<string, RowDraft>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(componentId ?? null);
  const [reopenedIds, setReopenedIds] = useState<Set<string>>(new Set());
  const saveRef = useRef<() => void>(() => undefined);

  const detailQuery = useQuery({
    queryKey: ['marksheet', id],
    queryFn: () => marksApi.get(id),
    enabled: open && id.length > 0,
  });
  const detail = detailQuery.data;
  const examLocked = detail?.exam.status === 'LOCKED';
  const sheetCanDraft =
    detail?.status === 'DRAFT' ||
    detail?.status === 'REJECTED' ||
    detail?.status === 'SUBMITTED';
  // Drafts are private per user. A pending evaluation is locked for review, but
  // the remaining evaluations can still be drafted and submitted separately.
  const readOnly = !detail?.editable && !detail?.correctionAllowed;
  const pendingSubmission = detail?.pendingSubmission ?? null;
  const submittedIds = useMemo(
    () => (detail ? submittedEvaluationIds(detail) : new Set<string>()),
    [detail],
  );
  const reviewMode = submittedIds.size > 0;
  const lifecycleByComponent = useMemo(
    () => new Map((detail?.evaluationStatuses ?? []).map((status) => [status.componentId, status])),
    [detail?.evaluationStatuses],
  );
  const activeComponentId = componentId ?? selectedComponentId;
  const activeSubmitted = activeComponentId !== null && submittedIds.has(activeComponentId);
  const activeSubmission = pendingSubmission?.evaluations.find(
    (evaluation) => evaluation.componentId === activeComponentId,
  );
  const activeSubmittedByName = activeSubmission?.ownerName ?? pendingSubmission?.submittedByName;
  const activeSubmittedIsOwn = activeSubmission?.ownerUserId === detail?.draftOwner?.id;
  const activeLifecycleStatus = activeComponentId
    ? lifecycleByComponent.get(activeComponentId)?.status ?? null
    : null;
  // Keep the evaluation editable immediately after a re-draft, even before the
  // refreshed marksheet lands in the query cache.
  const locallyReopened = Boolean(activeComponentId && reopenedIds.has(activeComponentId));
  const activeEditable = Boolean(
    activeComponentId && detail?.editableEvaluationIds.includes(activeComponentId),
  );
  // A re-drafted evaluation stays draftable even when the sheet cache still
  // says VERIFIED because other evaluations remain approved.
  const canSubmitDraft = Boolean(
    detail &&
      (activeEditable ||
        locallyReopened ||
        (sheetCanDraft &&
          (!activeLifecycleStatus || ['DRAFT', 'REJECTED'].includes(activeLifecycleStatus)))),
  );
  const activeApproved =
    !locallyReopened && activeLifecycleStatus
      ? ['APPROVED', 'COMPLETED'].includes(activeLifecycleStatus)
      : false;
  const evaluationReadOnly = locallyReopened
    ? false
    : activeLifecycleStatus
      ? !['DRAFT', 'REJECTED'].includes(activeLifecycleStatus)
      : detail?.status === 'SUBMITTED'
        ? activeSubmitted || !detail.editableEvaluationIds.includes(activeComponentId ?? '')
        : readOnly;
  const canEditDraft = !evaluationReadOnly && canSubmitDraft;
  const activeComponentLabel =
    detail?.components.find((component) => component.id === activeComponentId)?.name ??
    componentLabel ??
    null;
  const approvedMarksScope = detail
    ? `${detail.subject.name} · ${activeComponentLabel ?? 'all evaluations'}`
    : '';
  const submissionScope = detail
    ? [
        detail.exam.name,
        detail.academicYear.name,
        detail.class.name,
        detail.subject.name,
        activeComponentLabel ?? 'all evaluations',
        `Draft ${detail.id}`,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';
  // Submitted evaluations stay pinned to their approved-review snapshot while
  // the owner keeps drafting every remaining evaluation in the same sheet.
  const gridDetail = useMemo(
    () => (detail ? gridDetailFor(detail, submittedIds) : null),
    [detail, submittedIds],
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNotice(null);
    setReason('');
    setDrafts({});
    setBaseline({});
    setReopenedIds(new Set());
    setSelectedComponentId(componentId ?? null);
  }, [open, id, componentId]);

  // Opened from the Marks page: default to one evaluation so submission is evaluation-based.
  // While reviewing a submitted draft, default to the evaluations actually submitted.
  useEffect(() => {
    if (!open || componentId || !detail?.components?.length) return;
    const options = reviewMode
      ? detail.components.filter((component) => submittedIds.has(component.id))
      : detail.components;
    const available = options.length > 0 ? options : detail.components;
    setSelectedComponentId((current) =>
      current && available.some((component) => component.id === current)
        ? current
        : (available[0]?.id ?? null),
    );
  }, [open, componentId, detail?.components, reviewMode, submittedIds]);

  useEffect(() => {
    if (!gridDetail || !open) return;
    const next = buildDrafts(gridDetail);
    setDrafts(next);
    setBaseline(next);
  }, [gridDetail, open]);

  const components = useMemo(() => {
    const all = [...(detail?.components ?? [])].sort((a, b) => a.displayOrder - b.displayOrder);
    if (!activeComponentId) return all;
    const scoped = all.filter((component) => component.id === activeComponentId);
    return scoped.length > 0 ? scoped : all;
  }, [detail?.components, activeComponentId]);
  // Keep every evaluation switchable. Submitted ones are locked for review;
  // unsubmitted ones remain editable and can be submitted independently.
  const tabComponents = useMemo(
    () => [...(detail?.components ?? [])].sort((a, b) => a.displayOrder - b.displayOrder),
    [detail?.components],
  );
  const viewingUnsubmitted =
    reviewMode && activeComponentId !== null && !submittedIds.has(activeComponentId);
  const sortedRows = useMemo(
    () => [...(detail?.rows ?? [])].sort(compareByRollNumber),
    [detail?.rows],
  );
  const acceptedByStudent = useMemo(
    () => new Map((detail?.acceptedRows ?? []).map((row) => [row.studentId, row])),
    [detail?.acceptedRows],
  );
  const statusForRow = (row: MarksheetRow): RowStatus => {
    const draft = drafts[row.studentMarkId];
    if (!activeComponentId) return draft?.status ?? row.status;
    const status = (draft?.componentStatuses[activeComponentId] ?? 'NOT_ENTERED') as RowStatus;
    // Legacy rows can hold marks with a NOT_ENTERED component status.
    if (status === 'NOT_ENTERED' && toMark(draft?.components[activeComponentId] ?? '') !== null) {
      return 'PRESENT';
    }
    return status;
  };
  const dirty = useMemo(
    () =>
      gridDetail
        ? gridDetail.rows.some((row) =>
            rowChanged(drafts[row.studentMarkId], baseline[row.studentMarkId], components),
          )
        : false,
    [drafts, baseline, components, gridDetail],
  );
  // Normal drafts can be submitted as-is, but a re-draft or a marks update
  // must contain an actual change before it is sent for approval.
  const noSubmitChange = (locallyReopened || !canSubmitDraft) && !dirty;

  const counts = useMemo(() => {
    const statuses = (gridDetail?.rows ?? []).map(statusForRow);
    return {
      present: statuses.filter((status) => status === 'PRESENT').length,
      absent: statuses.filter((status) => status === 'ABSENT').length,
      exempted: statuses.filter((status) => status === 'EXEMPTED').length,
      notEntered: statuses.filter((status) => status === 'NOT_ENTERED').length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drafts, gridDetail?.rows, activeComponentId]);

  const saveDraft = async (): Promise<MarksheetDetail> => {
    if (!detail || !gridDetail) throw new Error('Marksheet is not available.');
    const updated = await marksApi.updateEntries(id, {
      expectedVersion: detail.version,
      entries: buildEntries(gridDetail, drafts, baseline, components),
      source: 'GRID',
      partial: true,
    });
    queryClient.setQueryData(['marksheet', id], updated);
    const next = buildDrafts(gridDetailFor(updated, submittedEvaluationIds(updated)));
    setDrafts(next);
    setBaseline(next);
    return updated;
  };

  const saveMutation = useMutation({
    meta: { toast: { success: 'Saved in draft', error: 'Could not save draft.' } },
    mutationFn: saveDraft,
    onSuccess: () => {
      setError(null);
      setNotice('Saved in draft.');
    },
    onError: (mutationError) => setError(apiErrorMessage(mutationError)),
  });

  const submitMutation = useMutation({
    meta: { toast: { success: 'Marks submitted for approval.', error: 'Could not submit marks.' } },
    mutationFn: async () => {
      if (!detail || !gridDetail) throw new Error('Marksheet is not available.');
      if (!activeComponentId) throw new Error('Select an evaluation to submit.');
      const remaining = gridDetail.rows.filter((row) => statusForRow(row) === 'NOT_ENTERED').length;
      if (remaining > 0) {
        const scope = activeComponentLabel ? ` for ${activeComponentLabel}` : '';
        throw new Error(
          `${remaining} student${remaining === 1 ? '' : 's'} still need a status${scope}. Choose Present, Absent or Exempt before submitting.`,
        );
      }
      if (canSubmitDraft) {
        const current = dirty ? await saveDraft() : detail;
        await marksApi.submit(id, current.version, activeComponentId ?? undefined);
        const scope = activeComponentLabel ? `${activeComponentLabel} ` : '';
        return locallyReopened
          ? `${scope}re-draft submitted for approval. Awaiting School Admin approval.`
          : `${scope}drafted marks submitted for approval.`;
      }
      if (reason.trim().length < 3) {
        throw new Error('Enter a reason of at least 3 characters for the marks update.');
      }
      const entries = buildEntries(detail, drafts, baseline, components);
      if (entries.length === 0) {
        throw new Error('Change at least one mark or status before submitting an update.');
      }
      await marksApi.createUpdateRequest(id, {
        expectedVersion: detail.version,
        reason: reason.trim(),
        entries,
      });
      return 'Marks update submitted for School Admin approval.';
    },
    onSuccess: async (message) => {
      setError(null);
      setNotice(message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['marksheet', id] }),
        queryClient.invalidateQueries({ queryKey: ['marks-update-requests', id] }),
        queryClient.invalidateQueries({ queryKey: ['marksheets'] }),
      ]);
      onClose();
    },
    onError: (mutationError) => setError(apiErrorMessage(mutationError)),
  });

  const refreshLifecycleViews = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['marksheet', id] }),
      queryClient.invalidateQueries({ queryKey: ['marksheets'] }),
    ]);
  };

  const redraftMutation = useMutation({
    meta: { toast: { success: 'Marks reopened for editing.', error: 'Could not reopen the marks.' } },
    mutationFn: () =>
      marksApi.reopen(
        id,
        detail!.version,
        `Re-draft approved marks for ${activeComponentLabel ?? 'this evaluation'}.`,
        activeComponentId ?? undefined,
      ),
    onSuccess: async () => {
      if (activeComponentId) {
        setReopenedIds((previous) => new Set(previous).add(activeComponentId));
      }
      setError(null);
      setNotice('Approved marks are now editable. Edit them, then submit the draft for approval.');
      await refreshLifecycleViews();
    },
    onError: (mutationError) => setError(apiErrorMessage(mutationError)),
  });

  const busy = saveMutation.isPending || submitMutation.isPending || redraftMutation.isPending;
  saveRef.current = () => {
    if (canEditDraft && dirty) saveMutation.mutate();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const updateDraft = (studentMarkId: string, patch: Partial<RowDraft>) => {
    setDrafts((previous) => {
      const current = previous[studentMarkId];
      if (!current) return previous;
      const next = { ...current, ...patch };
      next.status = deriveRowStatus(Object.values(next.componentStatuses), detail?.isOptional ?? false);
      return { ...previous, [studentMarkId]: next };
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={activeComponentLabel ? `Drafted marks · ${activeComponentLabel}` : 'Drafted marks'}
      description={
        detail
          ? `${detail.class.name} — ${detail.subject.name} · ${detail.exam.name}`
          : 'Review marks and submit drafts for approval.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {canSubmitDraft && (
            <Button
              variant="secondary"
              onClick={() => saveMutation.mutate()}
              disabled={busy || !dirty || evaluationReadOnly}
            >
              {saveMutation.isPending ? 'Saving…' : 'Save draft'}
            </Button>
          )}
          {!activeSubmitted && (
            <Button
              onClick={() => submitMutation.mutate()}
              disabled={
                busy ||
                !detail ||
                !activeComponentId ||
                examLocked ||
                (canSubmitDraft && evaluationReadOnly) ||
                noSubmitChange
              }
              title={
                examLocked
                  ? 'Unpublish the results before submitting marks changes.'
                  : noSubmitChange
                    ? 'Change at least one mark before submitting.'
                    : undefined
              }
            >
              {submitMutation.isPending
                ? 'Submitting…'
                : locallyReopened
                  ? 'Submit re-draft'
                  : canSubmitDraft
                    ? 'Submit draft'
                    : 'Submit marks update'}
            </Button>
          )}
        </>
      }
    >
      {detailQuery.isLoading && <LoadingState label="Loading drafted marks…" />}
      {detailQuery.error && (
        <ErrorBanner
          error={detailQuery.error}
          title="Could not load drafted marks"
          onRetry={() => void detailQuery.refetch()}
        />
      )}
      {!detailQuery.isLoading && !detailQuery.error && !detail && (
        <EmptyState title="Marksheet not found" description="This marksheet is not available." />
      )}
      {error && <ErrorBanner error={new Error(error)} title="Could not update drafted marks" />}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}
      {examLocked && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          Results are published. A School Admin must unpublish them before drafts or marks updates
          can be submitted.
        </div>
      )}

      {detail && activeApproved && !locallyReopened && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3">
          <div>
            <p className="text-xs font-bold text-indigo-900">Re-draft approved marks</p>
            <p className="mt-0.5 text-[11px] text-indigo-800">
              Teachers and School Admins can unlock {activeComponentLabel ?? 'this evaluation'} to
              edit it. Only a School Admin can approve it and update the actual marks.
            </p>
          </div>
          <Button
            size="xs"
            variant="outline"
            disabled={busy}
            onClick={() => {
              setError(null);
              setNotice(null);
              redraftMutation.mutate();
            }}
          >
            <PencilLine className="h-3.5 w-3.5" />
            {redraftMutation.isPending ? 'Re-drafting…' : 'Re-draft approved marks'}
          </Button>
        </div>
      )}

      {detail && (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge status={detail.status} />
                <span className="text-[10px] font-semibold text-[#94A3B8]">v{detail.version}</span>
                {componentId && activeComponentLabel && (
                  <span className="rounded-full bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">
                    {activeComponentLabel}
                  </span>
                )}
              </div>
              {!componentId && tabComponents.length > 0 && (
                <div
                  className="flex items-center gap-1"
                  role="group"
                  aria-label={reviewMode ? 'Evaluation to review' : 'Evaluation to submit'}
                >
                  <span className="mr-0.5 text-[10px] font-bold uppercase tracking-wide text-[#94A3B8]">
                    {reviewMode ? 'Evaluation' : 'Evaluation'}
                  </span>
                  <div className="inline-flex rounded-lg bg-[#E2E8F0] p-0.5">
                    {tabComponents.map((component) => {
                      const selected = activeComponentId === component.id;
                      const isSubmitted = submittedIds.has(component.id);
                      const lifecycleStatus = lifecycleByComponent.get(component.id)?.status;
                      return (
                        <button
                          key={component.id}
                          type="button"
                          onClick={() => setSelectedComponentId(component.id)}
                          disabled={busy}
                          aria-pressed={selected}
                          title={
                            lifecycleStatus
                              ? `${component.name}: ${lifecycleStatus}${
                                  isSubmitted ? ' — awaiting approval' : ''
                                }`
                              : reviewMode
                                ? isSubmitted
                                  ? 'Submitted — awaiting approval'
                                  : 'Not submitted — editable'
                                : `Submit ${component.name}`
                          }
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition-colors ${
                            selected
                              ? 'bg-white text-[#0F766E] shadow-sm'
                              : 'text-[#64748B] hover:text-[#0F172A]'
                          }`}
                        >
                          {component.name} ({component.maxMarks})
                          {lifecycleStatus && (
                            <span className="ml-1 text-[8px] uppercase tracking-wide text-slate-400">
                              {lifecycleStatus.slice(0, 3)}
                            </span>
                          )}
                          {reviewMode && isSubmitted && (
                            <span className="ml-1 text-emerald-600" aria-hidden="true">
                              ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#E2E8F0] pt-2">
              <Pill tone="success">Present {counts.present}</Pill>
              <Pill tone="danger">Absent {counts.absent}</Pill>
              <Pill tone="purple">Exempted {counts.exempted}</Pill>
              <Pill tone={counts.notEntered > 0 ? 'warning' : 'neutral'}>
                Not entered {counts.notEntered}
              </Pill>
              <span
                className="ml-auto inline-flex items-center gap-1 text-[10px] text-[#94A3B8]"
                title="Ctrl+S saves the draft"
              >
                <Info className="h-3 w-3" />
                Ctrl+S
              </span>
            </div>
          </div>

          {pendingSubmission && activeSubmitted && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="font-bold">
                {activeSubmittedIsOwn
                  ? 'Your draft was submitted for approval.'
                  : `Reviewing ${activeSubmittedByName ?? 'the submitted'} draft.`}
              </p>
              <p className="mt-1 text-[10px] font-medium text-amber-800">{submissionScope}</p>
              <p className="mt-1">
                {activeSubmittedIsOwn
                  ? 'This evaluation is locked until School Admin accepts or returns it for correction.'
                  : 'This evaluation belongs to the submitted draft and stays read-only while awaiting acceptance.'}
              </p>
            </div>
          )}
          {viewingUnsubmitted && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900">
              <p className="font-bold">
                {activeApproved
                  ? `${activeComponentLabel} is approved and read-only.`
                  : `${activeComponentLabel} was not submitted.`}
              </p>
              <p className="mt-1 text-[10px] font-medium text-sky-800">{submissionScope}</p>
              <p className="mt-1">
                {activeApproved
                  ? 'Re-draft this evaluation to edit and resubmit it. Only a School Admin can approve it and update the actual marks.'
                  : 'You can enter and submit this evaluation now.'}
              </p>
            </div>
          )}
          {!pendingSubmission && canSubmitDraft && detail.draftOwner?.isOwn && (
            <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900">
              You are editing your own private draft for {approvedMarksScope}. Teachers and School
              Admins each keep a separate draft; Approved marks stay shared and change only after a
              submitted draft is accepted.
            </div>
          )}

          {!canSubmitDraft && (
            <label className="block rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-900">
              <span className="font-bold">Reason for the marks update</span>
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Explain what needs to change and why"
                className="mt-1.5 w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
            </label>
          )}

          <div
            className={`flex items-center gap-1.5 text-[11px] font-semibold ${
              evaluationReadOnly ? 'text-slate-500' : 'text-emerald-700'
            }`}
            title={
              evaluationReadOnly
                ? 'This evaluation is locked. Re-draft approved marks to edit it.'
                : 'This evaluation is unlocked and editable.'
            }
          >
            {evaluationReadOnly ? (
              <Lock className="h-3.5 w-3.5" />
            ) : (
              <Unlock className="h-3.5 w-3.5" />
            )}
            {evaluationReadOnly ? 'Locked · approved marks' : 'Unlocked · editing draft'}
          </div>

          <div className="max-h-[55vh] overflow-auto rounded-xl border border-[#E2E8F0] [-webkit-overflow-scrolling:touch]">
            <table className="min-w-[720px] sm:min-w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-left text-[10px] sm:text-[11px] uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2">Roll</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2">Student</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2">Status</th>
                  <th
                    className="px-2 py-1.5 sm:px-3 sm:py-2"
                    title={`Approved ${approvedMarksScope} currently on record`}
                  >
                    Approved marks
                    <span className="mt-0.5 block text-[10px] font-normal normal-case tracking-normal text-[#94A3B8]">
                      {approvedMarksScope}
                    </span>
                  </th>
                  {components.map((component) => (
                    <th key={component.id} className="px-2 py-1.5 sm:px-3 sm:py-2">
                      {component.name} ({component.maxMarks})
                    </th>
                  ))}
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2">Source</th>
                </tr>
              </thead>
              <tbody>
                {sortedRows.map((row) => {
                  const draft = drafts[row.studentMarkId];
                  const edited = rowChanged(draft, baseline[row.studentMarkId], components);
                  // Source belongs to the evaluation being viewed. A Written
                  // Excel import must not label an untouched Oral draft as Excel.
                  const activeComponent = components[0];
                  const componentEntry = activeComponent
                    ? row.components.find((item) => item.componentId === activeComponent.id)
                    : undefined;
                  const hasComponentEntry =
                    componentEntry !== undefined &&
                    (componentEntry.status !== 'NOT_ENTERED' || componentEntry.obtainedMarks !== null);
                  const source = edited
                    ? 'GRID'
                    : (componentEntry?.lastUpdatedSource ??
                      (hasComponentEntry ? row.lastUpdatedSource : null));
                  const rowStatus = statusForRow(row);
                  return (
                    <tr key={row.studentMarkId} className="border-t border-[#F1F5F9]">
                      <td className="px-2 py-1.5 sm:px-3 sm:py-2 text-[#64748B]">{row.rollNumber ?? '—'}</td>
                      <td className="px-2 py-1.5 sm:px-3 sm:py-2 font-medium text-[#0F172A]">{row.studentName}</td>
                      <td className="px-2 py-1.5 sm:px-3 sm:py-2">
                        <Pill tone={STATUS_TONES[rowStatus]}>{STATUS_LABELS[rowStatus]}</Pill>
                      </td>
                      <td className="px-2 py-1.5 sm:px-3 sm:py-2 font-mono text-xs text-[#64748B]">
                        {approvedMarksLabel(acceptedByStudent.get(row.studentId), activeComponentId)}
                      </td>
                      {components.map((component) => {
                        const componentStatus = draft?.componentStatuses[component.id] ?? 'NOT_ENTERED';
                        const inputDisabled =
                          !draft || evaluationReadOnly || busy || componentStatus === 'ABSENT' || componentStatus === 'EXEMPTED';
                        return (
                          <td key={component.id} className="px-2 py-1.5 sm:px-3 sm:py-2">
                            <div className="flex flex-col gap-1">
                              <input
                                type="number"
                                min={0}
                                max={component.maxMarks}
                                step="0.01"
                                disabled={inputDisabled}
                                value={draft?.components[component.id] ?? ''}
                                aria-label={`${component.name} marks for ${row.studentName}`}
                                onChange={(event) => {
                                  const value = event.target.value;
                                  const nextStatus =
                                    value.trim() === ''
                                      ? componentStatus === 'PRESENT'
                                        ? 'NOT_ENTERED'
                                        : componentStatus
                                      : 'PRESENT';
                                  updateDraft(row.studentMarkId, {
                                    components: {
                                      ...draft?.components,
                                      [component.id]: value,
                                    },
                                    componentStatuses: {
                                      ...draft?.componentStatuses,
                                      [component.id]: nextStatus as RowStatus,
                                    },
                                  });
                                }}
                                className="w-20 rounded-lg border border-[#CBD5E1] px-2 py-1 text-right font-mono text-xs disabled:bg-slate-100 disabled:text-slate-400"
                              />
                              <select
                                value={componentStatus}
                                disabled={evaluationReadOnly || busy}
                                aria-label={`${component.name} status for ${row.studentName}`}
                                onChange={(event) => {
                                  const status = event.target.value as RowStatus;
                                  updateDraft(row.studentMarkId, {
                                    componentStatuses: {
                                      ...draft?.componentStatuses,
                                      [component.id]: status,
                                    },
                                    components: {
                                      ...draft?.components,
                                      [component.id]:
                                        status === 'ABSENT' || status === 'EXEMPTED'
                                          ? '0'
                                          : draft?.components[component.id] ?? '',
                                    },
                                  });
                                }}
                                className="w-20 rounded-lg border border-[#CBD5E1] px-1 py-0.5 text-[10px] disabled:bg-slate-100 disabled:text-slate-400"
                              >
                                <option value="NOT_ENTERED">Not entered</option>
                                <option value="PRESENT">Present</option>
                                <option value="ABSENT">Absent</option>
                                {detail.isOptional && <option value="EXEMPTED">Exempted</option>}
                              </select>
                            </div>
                          </td>
                        );
                      })}
                      <td className="px-2 py-1.5 sm:px-3 sm:py-2">
                        <Pill tone={edited ? 'info' : 'neutral'}>
                          {SOURCE_LABELS[source ?? ''] ?? '—'}
                        </Pill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[#94A3B8]">
            {viewingUnsubmitted
              ? `${activeComponentLabel ?? 'This evaluation'} is not part of the pending submission and can be drafted separately. `
              : activeComponentId
                ? `Only ${activeComponentLabel ?? 'this evaluation'} is reviewed, saved and submitted here. `
                : ''}
            Draft changes are kept in a separate, per-user draft store. Approved marks for{' '}
            {approvedMarksScope} are shared by everyone; a submitted draft replaces them only after
            School Admin acceptance.
          </p>
        </div>
      )}
    </Modal>
  );
};
