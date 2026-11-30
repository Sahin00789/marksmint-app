import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ClipboardList } from 'lucide-react';

import { Button } from '../../../components/ui/Button.js';
import { ErrorBanner } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { examApi } from '../../../services/endpoints/exams.api.js';
import type {
  ExamEvaluationType,
  ExamSummary,
  ExaminationDetail} from '../../../types/domain.js';
import { apiErrorMessage } from '../../../utils/api-error.js';

/** v1 exposes WRITTEN and ORAL only; PRACTICAL/PROJECT are planned for later. */
const EVALUATION_OPTIONS = [
  { value: 'WRITTEN', label: 'Written', hint: 'Theory or written paper' },
  { value: 'ORAL', label: 'Oral', hint: 'Viva or oral assessment' },
] as const satisfies ReadonlyArray<{
  value: ExamEvaluationType;
  label: string;
  hint: string;
}>;

function enabledTypes(
  exam: ExamSummary | ExaminationDetail | null | undefined,
): ExamEvaluationType[] {
  const saved = new Set(exam?.evaluations?.map((item) => item.type) ?? []);
  return EVALUATION_OPTIONS.filter((option) => saved.has(option.value)).map((option) => option.value);
}

interface ExamFormModalProps {
  open: boolean;
  exam?: ExamSummary | ExaminationDetail | null;
  academicYearId?: string;
  academicYearName?: string;
  academicYearActive?: boolean;
  /** Suggested value for a new examination (highest existing sequence + 1). */
  nextSequenceNumber?: number;
  onClose: () => void;
  onCreated?: (exam: ExaminationDetail) => void;
  onUpdated?: (exam: ExaminationDetail) => void;
}

export const ExamFormModal: React.FC<ExamFormModalProps> = ({
  open,
  exam,
  academicYearId,
  academicYearName,
  academicYearActive,
  nextSequenceNumber,
  onClose,
  onCreated,
  onUpdated,
}) => {
  const queryClient = useQueryClient();
  const isEdit = Boolean(exam);
  const [name, setName] = useState(exam?.name ?? '');
  const [sequenceNumber, setSequenceNumber] = useState(
    String(exam?.sequenceNumber ?? nextSequenceNumber ?? 1),
  );
  const [description, setDescription] = useState(exam?.description ?? '');
  const [enabled, setEnabled] = useState<ExamEvaluationType[]>(() => enabledTypes(exam));
  const [error, setError] = useState<string | null>(null);

  const toggle = (type: ExamEvaluationType) => {
    setEnabled((current) =>
      current.includes(type)
        ? current.filter((item) => item !== type)
        : [...current, type],
    );
  };

  const mutation = useMutation({
    mutationFn: () => {
      if (name.trim().length < 2) {
        throw new Error('Enter an examination name of at least 2 characters.');
      }
      if (enabled.length === 0) {
        throw new Error('Turn on at least one evaluation type.');
      }
      const sequence = Number(sequenceNumber);
      if (!Number.isInteger(sequence) || sequence < 1 || sequence > 32767) {
        throw new Error('Enter a sequence number between 1 and 32767.');
      }
      const evaluations = enabled.map((type) => ({ type }));

      if (exam) {
        return examApi.update(exam.id, {
          name: name.trim(),
          sequenceNumber: sequence,
          description: description.trim() || null,
          evaluations,
        });
      }
      if (!academicYearId) {
        throw new Error('Set an active academic year before creating an exam.');
      }
      return examApi.create({
        name: name.trim(),
        academicYearId,
        sequenceNumber: sequence,
        description: description.trim() || null,
        evaluations,
        classIds: [],
      });
    },
    meta: {
      toast: {
        success: isEdit ? 'Exam updated.' : 'Exam created.',
        error: 'Could not save exam.',
      },
    },
    onSuccess: async (savedExam) => {
      await queryClient.invalidateQueries({ queryKey: ['examinations'] });
      await queryClient.invalidateQueries({ queryKey: ['examination', savedExam.id] });
      setError(null);
      if (isEdit) onUpdated?.(savedExam);
      else onCreated?.(savedExam);
    },
    onError: (cause) => setError(apiErrorMessage(cause)),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Examination' : 'Create Examination'}
      description={
        isEdit
          ? 'Choose which evaluation types this examination uses. Full marks and schedules are set per class subject.'
          : 'Name the examination and choose its evaluation types. Full marks and schedules are set later for each class subject.'
      }
      icon={<ClipboardList className="h-5 w-5" />}
      size="md"
      footer={
        <>
          
          <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              setError(null);
              mutation.mutate();
            }}
            loading={mutation.isPending}
          >
            {isEdit ? 'Save changes' : 'Create Examination'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <ErrorBanner error={new Error(error)} title="Could not save examination" />}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-[#334155]">
            Examination name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Midterm Assessment"
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
          </label>
          <label className="block text-xs font-semibold text-[#334155]">
            Sequence number
            <input
              type="number"
              min={1}
              max={32767}
              step={1}
              value={sequenceNumber}
              onChange={(event) => setSequenceNumber(event.target.value)}
              className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
            <span className="mt-1 block text-[11px] font-normal text-[#94A3B8]">
              Print/display order in this academic year. Must be unique.
            </span>
          </label>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <p className="text-xs font-semibold text-[#334155]">Evaluation types</p>
            <p className="text-[11px] text-[#64748B]">
              {enabled.length} of {EVALUATION_OPTIONS.length} on · at least one required
            </p>
          </div>
          <p className="mt-0.5 text-[11px] text-[#94A3B8]">
            Full marks and schedules are configured in class-subject setup.
          </p>

          <div className="mt-2 space-y-2">
            {EVALUATION_OPTIONS.map((option) => {
              const isOn = enabled.includes(option.value);
              const isLastEnabled = isOn && enabled.length === 1;
              return (
                <div
                  key={option.value}
                  className={`rounded-xl border px-3 py-2.5 transition-colors ${
                    isOn ? 'border-[#0F766E]/40 bg-teal-50/40' : 'border-[#E2E8F0] bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0F172A]">{option.label}</p>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">{option.hint}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isOn}
                      aria-label={`${option.label} evaluation type`}
                      disabled={isLastEnabled || mutation.isPending}
                      onClick={() => toggle(option.value)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F766E]/40 disabled:cursor-not-allowed disabled:opacity-60 ${
                        isOn ? 'bg-[#0F766E]' : 'bg-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                          isOn ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                  {isLastEnabled && (
                    <p className="mt-1.5 text-[10px] text-[#94A3B8]">
                      At least one evaluation type must stay on.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <label className="block text-xs font-semibold text-[#334155]">
          Description <span className="font-normal text-[#94A3B8]">(optional)</span>
          <textarea
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Notes for teachers and students"
            className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
          />
        </label>

        {!isEdit && (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Academic year
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">
              {academicYearName ?? 'No active academic year'}
              {academicYearActive && (
                <span className="ml-2 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase text-[#0F766E]">
                  active
                </span>
              )}
            </p>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              Taken from the academic year selected in the top bar.
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
};
