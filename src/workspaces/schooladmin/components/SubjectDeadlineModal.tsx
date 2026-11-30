import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Clock3 } from 'lucide-react';
import { Button } from '../../../components/ui/Button.js';
import { ErrorBanner } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { examApi } from '../../../services/endpoints/exams.api.js';
import type { SubjectEvaluation } from '../../../types/domain.js';
import { evaluationLabel } from '../utils/marks-ui.js';

interface DeadlineRow {
  type: SubjectEvaluation['type'];
  label: string;
  fullMarks: number;
  examDate: string;
  startTime: string;
  endTime: string;
  deadlineInput: string;
}

interface Props {
  open: boolean;
  subjectConfigId: string | null;
  subjectName: string;
  className: string;
  examName: string;
  evaluations: SubjectEvaluation[];
  onClose: () => void;
}

/** Convert an ISO timestamp into the local value expected by datetime-local inputs. */
function toLocalInput(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function toIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalizeTime(value: string): string {
  return /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
}

function examEndAt(row: DeadlineRow): Date | null {
  if (!row.examDate || !row.endTime) return null;
  const value = new Date(`${row.examDate}T${normalizeTime(row.endTime)}`);
  return Number.isNaN(value.getTime()) ? null : value;
}

function rowsFrom(evaluations: SubjectEvaluation[]): DeadlineRow[] {
  return evaluations.map((item) => ({
    type: item.type,
    label: evaluationLabel(item.type),
    fullMarks: item.fullMarks,
    examDate: item.examDate ?? '',
    startTime: item.startTime ?? '',
    endTime: item.endTime ?? '',
    deadlineInput: toLocalInput(item.marksEntryDeadline),
  }));
}

function formatTime(value: string): string {
  if (!value) return '—';
  return value.slice(0, 5);
}

export const SubjectDeadlineModal: React.FC<Props> = ({
  open,
  subjectConfigId,
  subjectName,
  className,
  examName,
  evaluations,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<DeadlineRow[]>(() => rowsFrom(evaluations));

  useEffect(() => {
    if (open) setRows(rowsFrom(evaluations));
  }, [open, evaluations]);

  const saveMutation = useMutation({
    mutationFn: () =>
      examApi.setEvaluationDeadlines(subjectConfigId!, {
        evaluations: rows.map((row) => ({
          type: row.type,
          marksEntryDeadline: toIso(row.deadlineInput),
        })),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['examinations'] }),
        queryClient.invalidateQueries({ queryKey: ['examination'] }),
        queryClient.invalidateQueries({ queryKey: ['marksheets'] }),
      ]);
      onClose();
    },
  });

  const validationError = rows
    .map((row) => {
      if (!row.deadlineInput) return null;
      const deadline = new Date(row.deadlineInput);
      if (Number.isNaN(deadline.getTime())) {
        return `${row.label}: enter a valid marks entry deadline.`;
      }
      const examEnd = examEndAt(row);
      if (examEnd && deadline < examEnd) {
        return `${row.label}: marks entry deadline must be after the exam ends (${formatTime(row.endTime)}).`;
      }
      return null;
    })
    .find(Boolean);

  const updateDeadline = (index: number, value: string) => {
    setRows((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, deadlineInput: value } : row,
      ),
    );
  };

  return (
    <Modal
      open={open}
      title="Set marks entry deadlines"
      description={`${examName} · ${className} · ${subjectName}`}
      icon={<CalendarClock className="h-5 w-5" />}
      onClose={onClose}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saveMutation.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => saveMutation.mutate()}
            loading={saveMutation.isPending}
            disabled={!subjectConfigId || rows.length === 0 || Boolean(validationError)}
          >
            Save deadlines
          </Button>
        </>
      }
    >
      <p className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-[#475569]">
        Exam date and time are taken from the evaluation schedule and are view only. Set a separate
        marks entry deadline for each evaluation below.
      </p>

      {validationError && (
        <div className="mb-3">
          <ErrorBanner error={{ message: validationError }} title="Check the deadline values" />
        </div>
      )}
      {saveMutation.isError && (
        <div className="mb-3">
          <ErrorBanner error={saveMutation.error} title="Could not save deadlines" />
        </div>
      )}

      <div className="space-y-2">
        {rows.map((row, index) => (
          <div
            key={row.type}
            className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:grid-cols-[minmax(140px,1fr)_minmax(220px,1.4fr)] sm:items-center"
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-[#4338CA]">{row.label}</p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">Max {row.fullMarks}</p>
              <div className="mt-2 flex items-start gap-1.5 text-[11px] text-[#475569]">
                <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                <span>
                  <span className="font-semibold">Exam:</span>{' '}
                  {row.examDate || 'Not scheduled'}
                  {row.startTime || row.endTime
                    ? ` · ${formatTime(row.startTime)}–${formatTime(row.endTime)}`
                    : ''}
                </span>
              </div>
            </div>
            <label className="block">
              <span className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-[#0F766E]">
                <Clock3 className="h-3.5 w-3.5" />
                Marks entry deadline
              </span>
              <input
                type="datetime-local"
                value={row.deadlineInput}
                onChange={(event) => updateDeadline(index, event.target.value)}
                className="h-9 w-full rounded-lg border border-[#0F766E]/40 bg-teal-50/40 px-2 text-xs font-semibold text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
              />
              <span className="mt-1 block text-[10px] text-[#94A3B8]">
                Leave empty to keep this evaluation open-ended.
              </span>
            </label>
          </div>
        ))}
      </div>
    </Modal>
  );
};
