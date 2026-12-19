import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Info,
  Keyboard,
  Lock,
  Settings2} from 'lucide-react';
import { ClassSelectorCard } from '../../../components/academic/ClassSelectorCard.js';
import { DraftedMarksModal } from '../../../components/academic/DraftedMarksModal.js';
import { ExamSelectorCard } from '../../../components/academic/ExamSelectorCard.js';

import { KeyboardActionBar } from '../../../components/keyboard/KeyboardActionBar.js';
import { NumericKeypad, type NumericKeypadKey } from '../../../components/keyboard/NumericKeypad.js';
import { Badge } from '../../../components/ui/Badge.js';
import { Button } from '../../../components/ui/Button.js';
import { EmptyState, ErrorBanner, LoadingState, Pill } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { classApi } from '../../../services/endpoints/academic.api.js';
import { examApi } from '../../../services/endpoints/exams.api.js';
import { marksApi } from '../../../services/endpoints/marks.api.js';
import { useAuthStore } from '../../../stores/auth.store.js';
import { useSelectionStore } from '../../../stores/selection.store.js';
import { useActiveAcademicYear } from '../../../hooks/useAcademicYears.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { formatDateTime } from '../../../utils/format.js';
import type {
  MarksheetDetail,
  MarksheetEntryInput,
  MarksheetRow,
  MarkStatus} from '../../../types/domain.js';

type StatusChange = Exclude<MarkStatus, 'NOT_ENTERED'>;

const Meta: React.FC<{ label: string; value: string; accent?: boolean }> = ({
  label,
  value,
  accent = false,
}) => (
  <div
    title={`${label}: ${value}`}
    className={`min-w-0 rounded-lg border px-2.5 py-1.5 ${
      accent ? 'border-[#C7D2FE] bg-indigo-50/70' : 'border-[#EDF1F5] bg-[#F8FAFC]'
    }`}
  >
    <dt className="truncate text-[9px] font-bold uppercase leading-tight tracking-[0.1em] text-[#94A3B8]">
      {label}
    </dt>
    <dd
      className={`mt-0.5 truncate text-[11px] font-extrabold leading-tight sm:text-xs ${
        accent ? 'text-[#4338CA]' : 'text-[#1E293B]'
      }`}
    >
      {value}
    </dd>
  </div>
);

const formatShortDateTime = (value: string | null | undefined) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/** Touch devices should use the on-screen keypad instead of the soft keyboard. */
const isTouchPrimary = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);

const ShortcutRow: React.FC<{ keys: string[]; label: string }> = ({ keys, label }) => (
  <div className="flex items-center justify-between gap-3 border-b border-[#F1F5F9] py-1.5 last:border-0">
    <span className="text-[11px] font-semibold text-[#334155]">{label}</span>
    <span className="flex shrink-0 items-center gap-1">
      {keys.map((key, index) => (
        <kbd
          key={`${key}-${index}`}
          className="rounded-md border border-[#CBD5E1] bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#475569] shadow-xs"
        >
          {key}
        </kbd>
      ))}
    </span>
  </div>
);

type RapidItem =
  | {
      key: string;
      kind: 'mark';
      rowIndex: number;
      rollNumber: string | null;
      studentName: string;
      status: MarkStatus;
    }
  | {
      key: string;
      kind: 'optedOut';
      studentId: string;
      rollNumber: string | null;
      studentName: string;
    };

function cloneRows(detail: MarksheetDetail): MarksheetRow[] {
  return detail.rows.map((row) => ({
    ...row,
    components: row.components.map((component) => ({ ...component })),
  }));
}

function deriveRowStatus(
  components: MarksheetRow['components'],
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

function buildEntries(
  rows: MarksheetRow[],
  dirty: Record<string, boolean>,
  detail: MarksheetDetail,
  componentIds?: Set<string>,
): MarksheetEntryInput[] {
  const entries: MarksheetEntryInput[] = [];
  for (const row of rows) {
    if (!dirty[row.studentMarkId]) continue;
    const scopedComponents = componentIds
      ? detail.components.filter((component) => componentIds.has(component.id))
      : detail.components;
    const components = scopedComponents.map((component) => {
      const current = row.components.find((item) => item.componentId === component.id);
      const status = current?.status ?? 'NOT_ENTERED';
      const obtainedMarks = current?.obtainedMarks ?? null;
      if (status === 'PRESENT') {
        if (obtainedMarks === null || obtainedMarks === undefined) {
          throw new Error(`Enter ${component.name} marks for ${row.studentName}.`);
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

type RapidRowProps = {
  item: RapidItem;
  index: number;
  isActive: boolean;
  status: MarkStatus;
  label: string;
  actualLabel: string;
  onGoTo: (index: number) => void;
};

const RapidRow = memo(function RapidRow({
  item,
  index,
  isActive,
  status,
  label,
  actualLabel,
  onGoTo,
}: RapidRowProps) {
  const toneClass =
    status === 'ABSENT'
      ? 'text-rose-600'
      : status === 'EXEMPTED'
        ? 'text-purple-600'
        : status === 'NOT_ENTERED'
          ? 'text-slate-400'
          : 'text-[#4338CA]';
  return (
    <tr
      onClick={() => onGoTo(index)}
      title={`Go to ${item.studentName}`}
      className={`cursor-pointer transition-colors ${
        isActive ? 'bg-indigo-50' : 'hover:bg-slate-50'
      }`}
    >
      <td className="whitespace-nowrap px-2 py-1 font-mono font-bold text-[#475569] sm:px-3 sm:py-1.5">
        {item.rollNumber ?? '-'}
      </td>
      <td
        className="truncate px-2 py-1 font-bold text-[#0F172A] sm:px-3 sm:py-1.5"
        title={item.studentName}
      >
        {item.studentName}
      </td>
      <td
        className={`whitespace-nowrap px-2 py-1 text-right text-[10px] font-bold text-[#94A3B8] sm:px-3 sm:py-1.5 sm:text-[11px] ${
          /^\d/.test(actualLabel) ? 'font-mono' : ''
        }`}
      >
        {actualLabel}
      </td>
      <td
        className={`whitespace-nowrap px-2 py-1 text-right font-extrabold sm:px-3 sm:py-1.5 ${
          /^\d/.test(label) ? 'font-mono' : ''
        } ${toneClass}`}
      >
        {label}
      </td>
    </tr>
  );
});

export const RapidMarksEntryPage: React.FC = () => {
  const queryClient = useQueryClient();
  const role = useAuthStore((state) => state.user?.role);
  const workspace = role === 'TEACHER' ? '/teacher' : '/schooladmin';
  const rememberedExamId = useSelectionStore((state) => state.examId);
  const rememberedClassId = useSelectionStore((state) => state.classId);
  const setRememberedExamId = useSelectionStore((state) => state.setExamId);
  const setRememberedClassId = useSelectionStore((state) => state.setClassId);
  const [searchParams, setSearchParams] = useSearchParams();
  const { year: activeYear } = useActiveAcademicYear();
  const marksheetId = searchParams.get('marksheet');
  const examId = searchParams.get('exam') ?? rememberedExamId;
  const classId = searchParams.get('class') ?? rememberedClassId;
  const subjectId = searchParams.get('subject') ?? undefined;
  const evaluationParam = searchParams.get('evaluation');

  const [setupOpen, setSetupOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  // Keep the student list visible on phones by default; it is the primary way to
  // jump between students when the hardware keyboard is not available.
  const [listOpen, setListOpen] = useState(
    () =>
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(max-width: 639px)').matches),
  );
  const [draftReviewOpen, setDraftReviewOpen] = useState(false);
  const [draftClassId, setDraftClassId] = useState<string | undefined>(classId);
  const [draftExamId, setDraftExamId] = useState<string | undefined>(examId);
  const [draftSubjectId, setDraftSubjectId] = useState<string | undefined>(subjectId);
  const [draftEvaluation, setDraftEvaluation] = useState(evaluationParam ?? '0');

  const [draftRows, setDraftRows] = useState<MarksheetRow[]>([]);
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [evaluationIndex, setEvaluationIndex] = useState(0);
  const [activeComponentIndex, setActiveComponentIndex] = useState<number | null>(null);
  const [keypadBuffers, setKeypadBuffers] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const topRef = useRef<HTMLDivElement>(null);
  const saveRef = useRef<() => void>(() => undefined);
  const saveAndNextRef = useRef<() => void>(() => undefined);
  const exemptedRef = useRef(false);

  const pickerClassId = setupOpen ? draftClassId : classId;
  const pickerExamId = setupOpen ? draftExamId : examId;
  const pickerSubjectId = setupOpen ? draftSubjectId : subjectId;
  const needsPicker = !marksheetId || setupOpen;

  const updateParams = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setSearchParams(next, { replace: true });
  };

  const openSetup = () => {
    setDraftClassId(classId);
    setDraftExamId(examId);
    setDraftSubjectId(subjectId);
    setDraftEvaluation(evaluationParam ?? String(activeEvaluationIndex));
    setSetupOpen(true);
  };

  const applySetup = () => {
    const marksheet = (marksheetsQuery.data?.data ?? []).find(
      (item) => item.subjectId === draftSubjectId,
    );
    if (!marksheet) return;
    setRememberedClassId(marksheet.classId);
    setRememberedExamId(marksheet.examId);
    updateParams({
      marksheet: marksheet.id,
      exam: marksheet.examId,
      class: marksheet.classId,
      subject: marksheet.subjectId,
      evaluation: draftEvaluation,
    });
    setSetupOpen(false);
  };

  const examsQuery = useQuery({
    queryKey: ['examinations', 'rapid-marks-filter', { academicYearId: activeYear?.id }],
    queryFn: () => examApi.list({ academicYearId: activeYear?.id }),
    enabled: needsPicker,
    staleTime: 30_000,
  });
  const classesQuery = useQuery({
    queryKey: ['classes', 'ACTIVE'],
    queryFn: () => classApi.list('ACTIVE'),
    enabled: needsPicker,
    staleTime: 5 * 60_000,
  });
  const subjectsQuery = useQuery({
    queryKey: ['classes', pickerClassId, 'subjects', activeYear?.id],
    queryFn: () => classApi.listSubjects(pickerClassId!, activeYear!.id),
    enabled: needsPicker && Boolean(pickerClassId && activeYear?.id),
    staleTime: 5 * 60_000,
  });
  const marksheetsQuery = useQuery({
    queryKey: [
      'marksheets',
      'rapid-picker',
      { examId: pickerExamId, classId: pickerClassId, academicYearId: activeYear?.id },
    ],
    queryFn: () =>
      marksApi.list({
        academicYearId: activeYear?.id,
        examinationId: pickerExamId || undefined,
        classId: pickerClassId || undefined,
        page: 1,
        pageSize: 100,
      }),
    enabled: needsPicker,
    staleTime: 15_000,
  });

  const detailQuery = useQuery({
    queryKey: ['marksheet', marksheetId ?? ''],
    queryFn: () => marksApi.get(marksheetId!),
    enabled: Boolean(marksheetId),
    staleTime: 10_000,
  });
  const detail = detailQuery.data;
  const acceptedByStudent = useMemo(
    () => new Map((detail?.acceptedRows ?? []).map((row) => [row.studentId, row])),
    [detail?.acceptedRows],
  );

  const selectedMarksheet = (marksheetsQuery.data?.data ?? []).find(
    (marksheet) => marksheet.subjectId === pickerSubjectId,
  );
  const previewQuery = useQuery({
    queryKey: ['marksheet', selectedMarksheet?.id ?? ''],
    queryFn: () => marksApi.get(selectedMarksheet!.id),
    enabled: needsPicker && Boolean(selectedMarksheet),
    staleTime: 10_000,
  });

  useEffect(() => {
    setCurrentIndex(0);
    const parsed = Number(evaluationParam ?? 0);
    setEvaluationIndex(Number.isInteger(parsed) && parsed >= 0 ? parsed : 0);
    setActiveComponentIndex(null);
    setActionError(null);
    setNotice(null);
    setLastSavedAt(null);
    setDraftReviewOpen(false);
  }, [marksheetId, evaluationParam]);

  useEffect(() => {
    if (!detail) return;
    setDraftRows(cloneRows(detail));
    setDirty({});
    setKeypadBuffers({});
  }, [detail?.id, detail?.version]);

  useEffect(() => {
    if (!detail) return;
    setCurrentIndex((index) => Math.min(index, Math.max(0, detail.rows.length + detail.optedOutRows.length - 1)));
  }, [detail?.id, detail?.version]);

  const saveMutation = useMutation({
    // Rapid entry already shows inline success/error feedback and keeps the
    // keypad in view; global toasts only cover the controls on phones.
    meta: { toast: false },
    mutationFn: (input: { entries: MarksheetEntryInput[]; partial: boolean }) =>
      marksApi.updateEntries(marksheetId!, {
        expectedVersion: detail!.version,
        entries: input.entries,
        source: 'RAPID',
        partial: input.partial,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['marksheet', marksheetId], updated);
      void queryClient.invalidateQueries({ queryKey: ['marksheets'] });
      setActionError(null);
      setLastSavedAt(new Date().toISOString());
    },
    onError: (error) => {
      const message = apiErrorMessage(error);
      setActionError(message);
      // If the sheet was approved while this screen was open, refresh so the
      // editor switches to read-only instead of failing on every save attempt.
      if (/re-drafted|approved marks/i.test(message)) {
        void detailQuery.refetch();
      }
    },
  });

  const canEdit = Boolean(detail?.editable);
  const canSubmitDraft = detail?.status === 'DRAFT' || detail?.status === 'REJECTED';
  const dirtyCount = Object.values(dirty).filter(Boolean).length;
  const busy = saveMutation.isPending;

  const items = useMemo<RapidItem[]>(() => {
    if (!detail) return [];
    const marked: RapidItem[] = draftRows.map((row, rowIndex) => ({
      key: row.studentMarkId,
      kind: 'mark',
      rowIndex,
      rollNumber: row.rollNumber,
      studentName: row.studentName,
      status: row.status,
    }));
    const optedOut: RapidItem[] = (detail.optedOutRows ?? []).map((row) => ({
      key: `opted-out:${row.studentId}`,
      kind: 'optedOut',
      studentId: row.studentId,
      rollNumber: row.rollNumber,
      studentName: row.studentName,
    }));
    return [...marked, ...optedOut].sort(
      (a, b) =>
        (a.rollNumber ?? '\uffff').localeCompare(b.rollNumber ?? '\uffff', undefined, {
          numeric: true,
          sensitivity: 'base',
        }) || a.studentName.localeCompare(b.studentName),
    );
  }, [detail, draftRows]);

  const activeEvaluationIndex = detail
    ? Math.min(evaluationIndex, Math.max(0, detail.components.length - 1))
    : evaluationIndex;
  const visibleComponents = useMemo(() => {
    if (!detail) return [];
    const component = detail.components[activeEvaluationIndex];
    return component ? [{ component, index: activeEvaluationIndex }] : [];
  }, [detail, activeEvaluationIndex]);

  const evaluationLabel = detail?.components[activeEvaluationIndex]?.name ?? 'Evaluation';
  const currentItem = items[Math.min(currentIndex, Math.max(0, items.length - 1))];
  const currentRow = currentItem?.kind === 'mark' ? draftRows[currentItem.rowIndex] : null;
  exemptedRef.current =
    currentRow?.status === 'EXEMPTED' || currentItem?.kind === 'optedOut';
  /** The overview shows one evaluation at a time, so use that component's status,
   *  not the row status (which stays NOT_ENTERED until every evaluation is done). */
  const itemStatus = (item: RapidItem): MarkStatus => {
    if (item.kind === 'optedOut') return 'EXEMPTED';
    const row = draftRows[item.rowIndex];
    if (!row) return 'NOT_ENTERED';
    const component = detail?.components[activeEvaluationIndex];
    if (!component) return row.status;
    const entry = row.components.find((value) => value.componentId === component.id);
    // Only fall back to the row status when there is no component record at all.
    // An explicit component status (including NOT_ENTERED) is authoritative.
    if (!entry && (row.status === 'ABSENT' || row.status === 'EXEMPTED')) return row.status;
    const status = entry?.status ?? 'NOT_ENTERED';
    if (status === 'NOT_ENTERED' && entry?.obtainedMarks !== null && entry?.obtainedMarks !== undefined) {
      return 'PRESENT';
    }
    return status;
  };

  const itemMarksLabel = (item: RapidItem) => {
    if (item.kind === 'optedOut') return 'Exempted';
    const row = draftRows[item.rowIndex];
    if (!row) return '—';
    const status = itemStatus(item);
    if (status === 'ABSENT') return 'Absent';
    if (status === 'EXEMPTED') return 'Exempted';
    if (status === 'NOT_ENTERED') return 'Not entered';
    const component = detail?.components[activeEvaluationIndex];
    const value = component
      ? row.components.find((entry) => entry.componentId === component.id)?.obtainedMarks
      : null;
    return value == null ? '—' : `${value}/${component?.maxMarks ?? ''}`;
  };

  /** Accepted values already on record. This column is view-only. */
  const actualMarksLabel = (item: RapidItem) => {
    if (!detail) return '—';
    if (item.kind === 'optedOut') return 'Exempted';
    const row = draftRows[item.rowIndex];
    if (!row) return '—';
    const accepted = acceptedByStudent.get(row.studentId);
    const component = detail.components[activeEvaluationIndex];
    if (!component) {
      return accepted?.totalObtained == null ? '—' : String(accepted.totalObtained);
    }
    const entry = accepted?.components.find((value) => value.componentId === component.id);
    if (!entry) return '—';
    const status = entry.status ?? 'NOT_ENTERED';
    if (status === 'ABSENT') return 'Absent';
    if (status === 'EXEMPTED') return 'Exempted';
    const value = entry.obtainedMarks;
    return value == null ? '—' : `${value}/${component.maxMarks}`;
  };

  const goTo = useCallback(
    (index: number, options?: { preserveNotice?: boolean }) => {
      if (items.length === 0) return;
      if (index < 0) {
        setCurrentIndex(0);
        setNotice('Already at the first student.');
        return;
      }
      if (index >= items.length) {
        setCurrentIndex(0);
        setNotice('End of list — back to the first student.');
        return;
      }
      if (!options?.preserveNotice) setNotice(null);
      setCurrentIndex(index);
    },
    [items.length],
  );

  /** Navigation never commits marks. Drop the active student's unsaved edits so a
   *  later Save & Next cannot accidentally persist a previous student's value. */
  const discardCurrentEdits = useCallback(() => {
    if (!detail || !currentRow || !dirty[currentRow.studentMarkId]) return;
    const studentMarkId = currentRow.studentMarkId;
    const savedRow = detail.rows.find((row) => row.studentMarkId === studentMarkId);
    if (!savedRow) return;
    setDraftRows((current) =>
      current.map((row) =>
        row.studentMarkId === studentMarkId
          ? { ...savedRow, components: savedRow.components.map((component) => ({ ...component })) }
          : row,
      ),
    );
    setDirty((current) => {
      const next = { ...current };
      delete next[studentMarkId];
      return next;
    });
    setKeypadBuffers((current) => {
      const prefix = `${studentMarkId}:`;
      const next = { ...current };
      let changed = false;
      for (const key of Object.keys(next)) {
        if (key.startsWith(prefix)) {
          delete next[key];
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, [currentRow, detail, dirty]);

  const navigateWithoutSaving = useCallback(
    (index: number, options?: { preserveNotice?: boolean }) => {
      if (busy || items.length === 0) return;
      const target = index < 0 ? 0 : index >= items.length ? 0 : index;
      if (target !== currentIndex) discardCurrentEdits();
      goTo(index, options);
    },
    [busy, currentIndex, discardCurrentEdits, goTo, items.length],
  );

  useEffect(() => {
    if (!detail || !currentRow || !canEdit) return;
    const candidates = visibleComponents.map((item) => item.index);
    const firstEmpty = candidates.find(
      (index) =>
        currentRow.components.find(
          (item) => item.componentId === detail.components[index]?.id,
        )?.obtainedMarks == null,
    );
    const focusIndex = firstEmpty ?? candidates[0] ?? 0;
    setActiveComponentIndex(focusIndex);
    if (!isTouchPrimary()) {
      inputRefs.current[focusIndex]?.focus();
      inputRefs.current[focusIndex]?.select();
    }
  }, [currentIndex, detail?.id, canEdit, activeEvaluationIndex]);

  const componentBufferKey = (studentMarkId: string, componentId: string) =>
    `${studentMarkId}:${componentId}`;

  const handleComponentChange = (componentId: string, rawValue: string) => {
    if (!currentRow) return;
    const value = rawValue === '' ? null : Number(rawValue);
    if (value !== null && (!Number.isFinite(value) || value < 0)) return;
    const studentMarkId = currentRow.studentMarkId;
    setNotice(null);
    setKeypadBuffers((current) => ({
      ...current,
      [componentBufferKey(studentMarkId, componentId)]: rawValue,
    }));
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
        return { ...row, components, status: deriveRowStatus(components, detail?.isOptional ?? false) };
      }),
    );
    setDirty((current) => ({ ...current, [studentMarkId]: true }));
  };

  const handleKeypadKey = (key: NumericKeypadKey) => {
    if (!currentRow || !canEdit || !detail || busy) return;
    const candidates = visibleComponents.map((item) => item.index);
    const index =
      activeComponentIndex !== null && candidates.includes(activeComponentIndex)
        ? activeComponentIndex
        : candidates[0];
    if (index === undefined) return;
    const component = detail.components[index];
    if (!component) return;

    const bufferKey = componentBufferKey(currentRow.studentMarkId, component.id);
    const obtained =
      currentRow.components.find((item) => item.componentId === component.id)?.obtainedMarks ?? null;
    const currentBuffer = keypadBuffers[bufferKey] ?? (obtained === null ? '' : String(obtained));

    let nextBuffer: string;
    switch (key) {
      case 'backspace':
        nextBuffer = currentBuffer.slice(0, -1);
        break;
      case 'clear':
        nextBuffer = '';
        break;
      case '.':
        if (currentBuffer.includes('.')) return;
        nextBuffer = currentBuffer === '' ? '0.' : `${currentBuffer}.`;
        break;
      default:
        nextBuffer = currentBuffer === '0' ? key : `${currentBuffer}${key}`;
    }

    if (nextBuffer !== '') {
      const parsed = Number(nextBuffer);
      if (!Number.isFinite(parsed) || parsed < 0) return;
      if (parsed > component.maxMarks) {
        setNotice(`${component.name} cannot exceed ${component.maxMarks}.`);
        return;
      }
    }
    handleComponentChange(component.id, nextBuffer);
  };

  const applyComponentStatus = (componentId: string, status: StatusChange) => {
    if (!currentRow || !canEdit || !detail) return;
    const studentMarkId = currentRow.studentMarkId;
    const component = detail.components.find((item) => item.id === componentId);
    if (!component) return;
    setNotice(null);
    setDraftRows((current) =>
      current.map((row) => {
        if (row.studentMarkId !== studentMarkId) return row;
        const components = row.components.map((item) => {
          if (item.componentId !== componentId) return item;
          return {
            ...item,
            status,
            obtainedMarks: status === 'PRESENT' ? item.obtainedMarks : null,
          };
        });
        return { ...row, components, status: deriveRowStatus(components, detail.isOptional) };
      }),
    );
    setDirty((current) => ({ ...current, [studentMarkId]: true }));
    setKeypadBuffers((current) => {
      const next = { ...current };
      delete next[componentBufferKey(studentMarkId, componentId)];
      return next;
    });
    setNotice(
      status === 'ABSENT'
        ? `${currentRow.studentName} marked absent for ${component.name}.`
        : status === 'EXEMPTED'
          ? `${currentRow.studentName} marked exempted for ${component.name}.`
          : `${currentRow.studentName} marked present for ${component.name}.`,
    );
  };

  const saveChanges = async (advance: boolean): Promise<boolean> => {
    if (!detail || !canEdit) return false;
    setActionError(null);
    setNotice(null);
    let entries: MarksheetEntryInput[];
    try {
      entries = buildEntries(
        draftRows,
        dirty,
        detail,
        new Set(visibleComponents.map((item) => item.component.id)),
      );
    } catch (error) {
      setActionError(apiErrorMessage(error));
      return false;
    }
    if (entries.length === 0) {
      if (advance) {
        goTo(currentIndex + 1);
        return true;
      }
      setActionError('Change at least one student status or mark before saving.');
      return false;
    }
    const savedCount = entries.length;
    const partial = visibleComponents.length < detail.components.length;
    try {
      await saveMutation.mutateAsync({ entries, partial });
      setNotice(`Saved ${savedCount} ${savedCount === 1 ? 'row' : 'rows'}.`);
      if (advance) goTo(currentIndex + 1, { preserveNotice: true });
      return true;
    } catch {
      return false;
    }
  };

  const handleSave = () => saveChanges(false);
  const handleSaveAndNext = () => saveChanges(true);
  saveRef.current = handleSave;
  saveAndNextRef.current = handleSaveAndNext;

  useEffect(() => {
    const node = topRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const update = () =>
      document.documentElement.style.setProperty('--rapid-top-height', `${node.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!marksheetId || setupOpen || shortcutsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const exempted = exemptedRef.current;

      if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault();
        if (exempted) return;
        const total = detail?.components.length ?? 0;
        if (total > 1) {
          const delta = event.key === 'ArrowRight' ? 1 : -1;
          setEvaluationIndex(Math.min(total - 1, Math.max(0, activeEvaluationIndex + delta)));
        }
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (!exempted) saveRef.current();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        if (!exempted) saveAndNextRef.current();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          navigateWithoutSaving(currentIndex + 1);
          return;
        case 'ArrowUp':
          event.preventDefault();
          if (!exempted) navigateWithoutSaving(currentIndex - 1);
          return;
        case 'ArrowRight':
          event.preventDefault();
          navigateWithoutSaving(currentIndex + 1);
          return;
        case 'ArrowLeft':
          event.preventDefault();
          if (!exempted) navigateWithoutSaving(currentIndex - 1);
          return;
        case 'Enter':
          event.preventDefault();
          if (exempted) navigateWithoutSaving(currentIndex + 1);
          else saveAndNextRef.current();
          return;
        default:
          break;
      }

      if (exempted) return;
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        handleKeypadKey(event.key as NumericKeypadKey);
      } else if (event.key === '.') {
        event.preventDefault();
        handleKeypadKey('.');
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        handleKeypadKey('backspace');
      } else if (event.key === 'Delete') {
        event.preventDefault();
        handleKeypadKey('clear');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    marksheetId,
    setupOpen,
    shortcutsOpen,
    detail,
    activeEvaluationIndex,
    currentIndex,
    handleKeypadKey,
    navigateWithoutSaving,
  ]);

  const statusOptions: StatusChange[] = ['PRESENT', 'ABSENT', 'EXEMPTED'];
  const currentItemStatus = currentItem ? itemStatus(currentItem) : null;

  const activeCard = detail && items.length > 0 && (
    <section className="rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-sm sm:p-3">
      {currentItem?.kind === 'optedOut' ? (
        <div className="flex items-center gap-2 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-2">
          <Pill tone="purple" className="!px-1.5 !py-0 !text-[9px]">
            Exempted
          </Pill>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-extrabold text-[#0F172A]">
              {currentItem.studentName}
            </p>
            <p className="text-[10px] text-purple-700">
              Roll {currentItem.rollNumber ?? '—'} · no marks saved
            </p>
          </div>
        </div>
      ) : (
        currentRow && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-[11px] font-extrabold text-[#4F46E5]">
                {currentRow.studentName
                  .split(' ')
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold leading-tight text-[#0F172A]">
                  {currentRow.studentName}
                </p>
                <p className="text-[10px] font-semibold text-[#64748B]">
                  Roll {currentRow.rollNumber ?? '—'}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {currentItemStatus === 'ABSENT' && (
                  <Pill tone="danger" className="!px-1.5 !py-0 !text-[9px]">
                    Absent
                  </Pill>
                )}
                {currentItemStatus === 'EXEMPTED' && (
                  <Pill tone="purple" className="!px-1.5 !py-0 !text-[9px]">
                    Exempted
                  </Pill>
                )}
                {currentItemStatus === 'NOT_ENTERED' && (
                  <Pill tone="warning" className="!px-1.5 !py-0 !text-[9px]">
                    Not entered
                  </Pill>
                )}
                {currentItemStatus === 'PRESENT' && (
                  <Pill tone="success" className="!px-1.5 !py-0 !text-[9px]">
                    Present
                  </Pill>
                )}
                {dirty[currentRow.studentMarkId] && (
                  <span className="text-[9px] font-bold text-amber-600">unsaved</span>
                )}
              </div>
            </div>

            {detail.components.length > 1 && (
              <div className="flex max-w-full items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {detail.components.map((component, index) => (
                  <button
                    key={component.id}
                    type="button"
                    onClick={() => setEvaluationIndex(index)}
                    aria-pressed={activeEvaluationIndex === index}
                    className={`shrink-0 rounded-md border px-2 py-1 text-[10px] font-bold transition-colors ${
                      activeEvaluationIndex === index
                        ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                        : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-slate-50'
                    }`}
                  >
                    {component.name} ({component.maxMarks})
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2">
              {visibleComponents.map(({ component, index: componentIndex }) => {
                const componentState = currentRow.components.find(
                  (item) => item.componentId === component.id,
                );
                const obtained = componentState?.obtainedMarks ?? null;
                const componentStatus = componentState?.status ?? 'NOT_ENTERED';
                const acceptedComponent = acceptedByStudent
                  .get(currentRow.studentId)
                  ?.components.find((item) => item.componentId === component.id);
                const acceptedStatus = acceptedComponent?.status ?? 'NOT_ENTERED';
                const actualDisplay =
                  acceptedStatus === 'ABSENT'
                    ? 'Absent'
                    : acceptedStatus === 'EXEMPTED'
                      ? 'Exempted'
                      : acceptedComponent?.obtainedMarks == null
                        ? '—'
                        : String(acceptedComponent.obtainedMarks);
                const actualIsNumeric = /^\d/.test(actualDisplay);
                const bufferKey = componentBufferKey(currentRow.studentMarkId, component.id);
                const displayValue =
                  keypadBuffers[bufferKey] ?? (obtained === null ? '' : String(obtained));
                const inputDisabled =
                  !canEdit || componentStatus === 'ABSENT' || componentStatus === 'EXEMPTED';
                return (
                  <div
                    key={component.id}
                    className="flex min-w-0 items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-extrabold text-[#334155]">
                        {component.name}
                      </span>
                      <span className="block text-[10px] text-[#94A3B8]">
                        out of {component.maxMarks}
                      </span>
                    </span>
                    <div
                      className="flex w-12 shrink-0 flex-col items-end justify-center sm:w-14"
                      title={`Actual ${component.name}: ${actualDisplay} (read-only)`}
                    >
                      <span className="text-[9px] font-bold uppercase tracking-wide text-[#94A3B8]">
                        Actual
                      </span>
                      <span
                        className={`w-full truncate text-right font-extrabold leading-tight text-[#64748B] ${
                          actualIsNumeric ? 'font-mono text-sm' : 'text-[10px]'
                        }`}
                      >
                        {actualDisplay}
                      </span>
                    </div>
                    <input
                      ref={(element) => {
                        inputRefs.current[componentIndex] = element;
                      }}
                      type="number"
                      step="0.01"
                      min="0"
                      max={component.maxMarks}
                      inputMode="decimal"
                      enterKeyHint="next"
                      disabled={inputDisabled}
                      value={displayValue}
                      onChange={(event) => handleComponentChange(component.id, event.target.value)}
                      onFocus={() => setActiveComponentIndex(componentIndex)}
                      placeholder="—"
                      aria-label={`${component.name} marks for ${currentRow.studentName}`}
                      className="h-11 w-[68px] shrink-0 rounded-lg border border-[#CBD5E1] bg-white px-2 text-right font-mono text-xl font-extrabold text-[#0F172A] focus:border-[#4F46E5] focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100 disabled:text-slate-400 sm:h-9 sm:w-20 sm:text-lg"
                    />
                    <div className="flex shrink-0 gap-0.5 rounded-lg border border-[#CBD5E1] bg-slate-100 p-0.5 sm:gap-1 sm:p-1">
                      {statusOptions.map((status) => {
                        const statusLabel =
                          status === 'PRESENT'
                            ? 'Present'
                            : status === 'ABSENT'
                              ? 'Absent'
                              : 'Exempted';
                        return (
                          <button
                            key={status}
                            type="button"
                            disabled={!canEdit || busy}
                            onClick={() => applyComponentStatus(component.id, status)}
                            aria-label={`Mark ${currentRow.studentName} ${statusLabel.toLowerCase()} for ${component.name}`}
                            title={statusLabel}
                            className={`flex h-8 min-w-7 items-center justify-center rounded-md px-1 text-[10px] font-bold transition-colors disabled:opacity-50 sm:h-6 sm:min-w-0 sm:px-2 ${
                              componentStatus === status
                                ? status === 'PRESENT'
                                  ? 'bg-white text-emerald-700 shadow-xs'
                                  : status === 'ABSENT'
                                    ? 'bg-rose-600 text-white shadow-xs'
                                    : 'bg-purple-600 text-white shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <span className="sm:hidden">
                              {status === 'PRESENT' ? 'P' : status === 'ABSENT' ? 'A' : 'E'}
                            </span>
                            <span className="hidden sm:inline">{statusLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )
      )}
    </section>
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#F6F7F9]">
      <div ref={topRef} className="sticky top-0 z-20 shrink-0 shadow-sm">
        <header className="border-b border-[#E2E8F0] bg-white px-3 py-2.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <Link
            to={`${workspace}/marks`}
            aria-label="Exit rapid entry"
            title="Exit rapid entry"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] text-[#475569] hover:bg-slate-50"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-sm font-extrabold text-[#0F172A] sm:text-base">Rapid marks entry</h1>
              <Pill tone="info">
                {Math.min(currentIndex + 1, Math.max(1, items.length))} / {items.length}
              </Pill>
              {dirtyCount > 0 && (
                <span className="text-[11px] font-bold text-amber-700">Unsaved ({dirtyCount})</span>
              )}
              {dirtyCount === 0 && lastSavedAt && (
                <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Saved
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setListOpen((open) => !open)}
            aria-label={listOpen ? 'Hide student list' : 'Show student list'}
            aria-expanded={listOpen}
            title={listOpen ? 'Hide student list' : 'Show student list'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A] sm:hidden"
          >
            <ClipboardList className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]"
          >
            <Info className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#E2E8F0]">
          <div
            className="h-full rounded-full bg-[#4F46E5] transition-all"
            style={{
              width: `${detail?.counts.totalStudents ? ((detail.counts.present + detail.counts.absent + detail.counts.exempted) / detail.counts.totalStudents) * 100 : 0}%`,
            }}
          />
        </div>
        </header>
        <section className="border-b border-[#E2E8F0] bg-gradient-to-r from-white via-white to-indigo-50/40 px-3 py-2 sm:px-5">
          <div className="sm:hidden">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-bold uppercase leading-tight tracking-[0.1em] text-[#94A3B8]">
                  Exam
                </p>
                <p className="truncate text-sm font-extrabold leading-tight text-[#0F172A]">
                  {detail?.exam.name ?? '—'}
                </p>
                <p className="mt-1 truncate text-[10px] font-semibold text-[#64748B]">
                  {activeYear?.name ?? '—'} · {detail?.class.name ?? '—'} ·{' '}
                  {detail?.subject.name ?? '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={openSetup}
                aria-label="Change marksheet"
                title="Change marksheet"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#C7D2FE] bg-white text-[#4338CA] shadow-xs hover:bg-indigo-50"
              >
                <Settings2 className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span
                className="shrink-0 rounded-md border border-[#C7D2FE] bg-indigo-50 px-2 py-0.5 text-[10px] font-extrabold text-[#4338CA]"
                title={
                  detail?.marksEntryWindow.closesAt
                    ? `Entry window ends ${formatShortDateTime(detail.marksEntryWindow.closesAt)}`
                    : undefined
                }
              >
                {evaluationLabel}
              </span>
              <span className="truncate text-[10px] text-[#94A3B8]">
                {dirtyCount > 0 ? 'Changes pending' : 'All changes saved'}
              </span>
            </div>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <dl
              aria-label="Marksheet details"
              className="grid min-w-0 flex-1 grid-cols-4 gap-1.5 xl:grid-cols-7"
            >
              <Meta label="Year" value={activeYear?.name ?? '—'} />
              <Meta label="Exam" value={detail?.exam.name ?? '—'} />
              <Meta label="Class" value={detail?.class.name ?? '—'} />
              <Meta label="Subject" value={detail?.subject.name ?? '—'} />
              <Meta label="Evaluation" value={evaluationLabel} accent />
              <Meta
                label="Starts"
                value={
                  detail?.marksEntryWindow.opensAt
                    ? formatDateTime(detail.marksEntryWindow.opensAt)
                    : '—'
                }
              />
              <Meta
                label="Ends"
                value={
                  detail?.marksEntryWindow.closesAt
                    ? formatDateTime(detail.marksEntryWindow.closesAt)
                    : '—'
                }
              />
            </dl>
            <Button
              variant="outline"
              size="sm"
              onClick={openSetup}
              className="shrink-0 border-[#C7D2FE] bg-white text-[#4338CA] shadow-xs hover:bg-indigo-50"
            >
              <Settings2 className="h-3.5 w-3.5" /> Change
            </Button>
          </div>
        </section>
      </div>

      <main
        className="flex-1 overflow-y-auto px-3 pt-3 sm:px-5"
        style={{ paddingBottom: 'calc(var(--marks-dock-height, 300px) + 16px)' }}
      >
        <div className="space-y-3">
          {detailQuery.isLoading && <LoadingState label="Loading marksheet…" />}
          {detailQuery.error && (
            <ErrorBanner
              error={detailQuery.error}
              title="Could not load marksheet"
              onRetry={() => void detailQuery.refetch()}
            />
          )}
          {!marksheetId && (
            <div className="rounded-3xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm sm:p-12">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5]">
                <Settings2 className="h-8 w-8" />
              </span>
              <h2 className="mt-5 text-2xl font-extrabold text-[#0F172A]">Set up rapid entry</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#64748B]">
                Pick the examination, class, subject and evaluation you want to mark. Then move
                through students using the big on-screen keypad.
              </p>
              <button
                type="button"
                onClick={openSetup}
                className="mt-6 inline-flex h-12 items-center gap-2 rounded-xl bg-[#4F46E5] px-6 text-sm font-bold text-white hover:bg-[#4338CA]"
              >
                <Settings2 className="h-4 w-4" /> Choose exam, class &amp; subject
              </button>
            </div>
          )}
          {marksheetId && !detailQuery.isLoading && !detailQuery.error && !detail && (
            <EmptyState title="Marksheet not found" description="This marksheet is not available." />
          )}

          {detail && (
            <>
              {notice && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                  {notice}
                </div>
              )}
              {actionError && <ErrorBanner error={new Error(actionError)} title="Could not save marks" />}
              {!canEdit && (
                <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#64748B]">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{detail.editableReason ?? 'This marksheet is read-only.'}</span>
                </div>
              )}

              {items.length === 0 ? (
                <EmptyState
                  title="No students to mark"
                  description="No active students are placed in this class for the examination."
                  icon={ClipboardList}
                />
              ) : (
                <section
                  className={`overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm ${
                    listOpen ? '' : 'hidden sm:block'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 border-b border-[#F1F5F9] px-4 py-3">
                    <div className="min-w-0">
                      <h2 className="text-xs font-extrabold text-[#0F172A]">Marks overview</h2>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <Badge status={detail.status} size="sm" />
                        <span title={`${canSubmitDraft ? 'Draft' : 'Marksheet'} ID: ${detail.id}`}>
                          <Pill tone="neutral" className="font-mono">
                            {canSubmitDraft ? 'Draft' : 'Marksheet'} ID{' '}
                            {detail.id.slice(0, 8).toUpperCase()}
                          </Pill>
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {canSubmitDraft && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={async () => {
                            if (dirtyCount > 0) {
                              const ok = await saveChanges(false);
                              if (!ok) return;
                            }
                            setDraftReviewOpen(true);
                          }}
                          title="Review the draft and submit it for approval"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Submit draft
                        </Button>
                      )}
                      <Pill tone="info">
                        {items.length} {items.length === 1 ? 'student' : 'students'}
                      </Pill>
                      <ClipboardList className="h-4 w-4 text-[#94A3B8]" />
                    </div>
                  </div>
                  <div className="w-full">
                    <table className="w-full table-fixed text-left text-[11px] sm:text-xs">
                      <thead className="bg-[#F8FAFC] text-[9px] font-bold uppercase tracking-wide text-[#94A3B8] sm:text-[10px]">
                        <tr>
                          <th className="w-14 px-2 py-1 sm:w-16 sm:px-3 sm:py-1.5">Roll</th>
                          <th className="px-2 py-1 sm:px-3 sm:py-1.5">Student</th>
                          <th
                            className="w-14 px-2 py-1 text-right sm:w-16 sm:px-3 sm:py-1.5"
                            title={`Accepted ${evaluationLabel} marks on record (read-only)`}
                          >
                            Actual
                          </th>
                          <th
                            className="w-14 px-2 py-1 text-right sm:w-16 sm:px-3 sm:py-1.5"
                            title={`Editable ${evaluationLabel} draft`}
                          >
                            Draft
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {items.map((item, index) => (
                          <RapidRow
                            key={item.key}
                            item={item}
                            index={index}
                            isActive={index === Math.min(currentIndex, items.length - 1)}
                            status={itemStatus(item)}
                            actualLabel={actualMarksLabel(item)}
                            label={itemMarksLabel(item)}
                            onGoTo={navigateWithoutSaving}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </main>

      <Modal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        title="Rapid entry setup"
        description="Choose the examination, class, subject and evaluation you are marking."
        size="lg"
        icon={<Settings2 className="h-5 w-5" />}
        footer={
          <>
            <Button variant="outline" onClick={() => setSetupOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={applySetup}
              disabled={!selectedMarksheet || previewQuery.isLoading || marksheetsQuery.isFetching}
            >
              Apply &amp; load students
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-4">
            <ClassSelectorCard
              classes={classesQuery.data ?? []}
              value={draftClassId ?? ''}
              onChange={(next) => {
                setDraftClassId(next);
                setDraftSubjectId(undefined);
                setDraftEvaluation('0');
              }}
              label="Class"
              loading={classesQuery.isLoading}
            />
            <ExamSelectorCard
              exams={examsQuery.data ?? []}
              value={draftExamId ?? ''}
              onChange={(next) => {
                setDraftExamId(next);
                setDraftSubjectId(undefined);
                setDraftEvaluation('0');
              }}
              label="Examination"
              loading={examsQuery.isLoading}
              ariaLabel="Filter by examination"
            />
          </div>

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
            <h3 className="text-sm font-bold text-[#0F172A]">Subject</h3>
            <p className="mb-3 mt-0.5 text-[11px] text-[#64748B]">
              Subjects with a marksheet for this class and examination.
            </p>
            {marksheetsQuery.isLoading && <LoadingState label="Loading subjects…" />}
            {marksheetsQuery.error && (
              <ErrorBanner
                error={marksheetsQuery.error}
                title="Could not load subjects"
                onRetry={() => void marksheetsQuery.refetch()}
              />
            )}
            {(() => {
              const marksheets = marksheetsQuery.data?.data ?? [];
              const optionalIds = new Set(
                (subjectsQuery.data ?? [])
                  .filter((row) => row.isOptional)
                  .map((row) => row.subjectId),
              );
              const options = Array.from(
                new Map(
                  marksheets.map((marksheet) => [
                    marksheet.subjectId,
                    { id: marksheet.subjectId, name: marksheet.subjectName, marksheet },
                  ]),
                ).values(),
              );
              if (!marksheetsQuery.isLoading && !marksheetsQuery.error && options.length === 0) {
                return (
                  <p className="rounded-xl bg-slate-50 p-3 text-xs text-[#64748B]">
                    No subjects found. Choose a different class or examination.
                  </p>
                );
              }
              return (
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {options.map((subject) => (
                    <button
                      key={subject.id}
                      type="button"
                      onClick={() => {
                        setDraftSubjectId(subject.id);
                        setDraftEvaluation('0');
                      }}
                      className={`min-w-0 rounded-xl border p-3 text-left transition-colors ${
                        draftSubjectId === subject.id
                          ? 'border-[#4F46E5] bg-indigo-50 ring-1 ring-[#4F46E5]'
                          : 'border-[#E2E8F0] bg-white hover:border-[#C7D2FE]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-sm font-bold text-[#0F172A]" title={subject.name}>
                          {subject.name}
                        </span>
                        {optionalIds.has(subject.id) && (
                          <Pill tone="purple" className="shrink-0">
                            Optional
                          </Pill>
                        )}
                      </span>
                      <span className="mt-1 block text-[11px] text-[#64748B]">
                        {subject.marksheet.enteredCount +
                          subject.marksheet.absentCount +
                          subject.marksheet.exemptedCount}{' '}
                        / {subject.marksheet.totalStudents} resolved
                      </span>
                    </button>
                  ))}
                </div>
              );
            })()}
          </section>

          {draftSubjectId && !selectedMarksheet && !marksheetsQuery.isLoading && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              No marksheet is configured for this subject under the selected class and examination.
            </div>
          )}

          {selectedMarksheet && (
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">Evaluation</h3>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    {selectedMarksheet.subjectName} · full marks {selectedMarksheet.fullMarks}
                  </p>
                </div>
                <Badge status={selectedMarksheet.status} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {previewQuery.data?.components.map((component, index) => (
                  <button
                    key={component.id}
                    type="button"
                    onClick={() => setDraftEvaluation(String(index))}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                      draftEvaluation === String(index)
                        ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-slate-50'
                    }`}
                  >
                    {component.name} ({component.maxMarks})
                  </button>
                ))}
                {previewQuery.isLoading && <LoadingState label="Loading evaluations…" />}
              </div>
            </section>
          )}
        </div>
      </Modal>

      <Modal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        title="Keyboard shortcuts"
        description="Move through students and enter marks without leaving the keyboard."
        size="md"
        icon={<Keyboard className="h-5 w-5" />}
        footer={
          <Button size="sm" onClick={() => setShortcutsOpen(false)}>
            Got it
          </Button>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <section>
              <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#94A3B8]">
                Navigation
              </h3>
              <ShortcutRow keys={['↑']} label="Previous student (discards unsaved edits)" />
              <ShortcutRow keys={['↓']} label="Next student (discards unsaved edits)" />
              <ShortcutRow keys={['Enter']} label="Save & next" />
              <ShortcutRow keys={['Alt', '← / →']} label="Switch evaluation (when multiple)" />
            </section>
            <section>
              <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#94A3B8]">
                Marks entry
              </h3>
              <ShortcutRow keys={['0–9', '.']} label="Type a mark / decimal" />
              <ShortcutRow keys={['Backspace']} label="Remove last digit" />
              <ShortcutRow keys={['Delete']} label="Clear the value" />
              <ShortcutRow keys={['Ctrl / ⌘', 'S']} label="Save without moving" />
            </section>
          </div>
          <p className="rounded-xl bg-slate-50 p-2.5 text-[11px] leading-relaxed text-[#64748B]">
            Marks and save shortcuts are locked for exempted students. Use the status buttons to
            change a student's status.
          </p>
        </div>
      </Modal>

      <KeyboardActionBar
        visible={Boolean(detail) && !setupOpen && !shortcutsOpen}
        showOnDesktop
        activeCard={activeCard}
        canEdit={canEdit}
        busy={busy}
        canPrevious={Boolean(currentRow && currentRow.status !== 'EXEMPTED' && currentIndex > 0)}
        hint={
          currentItem
            ? `${currentItem.studentName} · ${evaluationLabel} · ${Math.min(currentIndex + 1, items.length)}/${items.length}`
            : undefined
        }
        keypad={
          <NumericKeypad
            disabled={
              !canEdit ||
              busy ||
              !currentRow ||
              currentRow.status === 'ABSENT' ||
              currentRow.status === 'EXEMPTED' ||
              visibleComponents.length === 0
            }
            onKey={handleKeypadKey}
          />
        }
        onPrevious={() => navigateWithoutSaving(currentIndex - 1)}
        onNext={() => navigateWithoutSaving(currentIndex + 1)}
        onSaveAndNext={handleSaveAndNext}
      />

      

      <DraftedMarksModal
        open={draftReviewOpen}
        marksheetId={draftReviewOpen ? marksheetId : null}
        componentId={detail?.components[activeEvaluationIndex]?.id ?? null}
        componentLabel={evaluationLabel}
        onClose={() => setDraftReviewOpen(false)}
      />
    </div>
  );
};
