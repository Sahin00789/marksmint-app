import { useEffect } from 'react';

export interface ExamToggleOption {
  id: string;
  name: string;
  status?: string;
}

export interface ExamToggleGroupProps {
  exams: ReadonlyArray<ExamToggleOption>;
  value: string;
  onChange: (examId: string) => void;
  allLabel?: string;
  allowAll?: boolean;
  loading?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  id?: string;
}

/**
 * Horizontally scrollable exam selector. Keeps any number of examinations
 * reachable without a dropdown. An examination must always be selected when
 * options are available (cannot be unselected).
 */
export function ExamToggleGroup({
  exams,
  value,
  onChange,
  allLabel: _allLabel = 'All examinations',
  allowAll: _allowAll = true,
  loading = false,
  disabled = false,
  ariaLabel = 'Examination selector',
  id,
}: ExamToggleGroupProps) {
  const options: ExamToggleOption[] = exams.map((exam) => ({
    id: exam.id,
    name: exam.name,
    status: exam.status,
  }));

  useEffect(() => {
    if (loading || options.length === 0) return;
    const exists = options.some((option) => option.id === value);
    if (!exists) {
      onChange(options[0]!.id);
    }
  }, [loading, options, value, onChange]);

  return (
    <div
      id={id}
      role="group"
      aria-label={ariaLabel}
      className="flex w-full min-w-0 items-center gap-2 overflow-x-auto pb-1"
    >
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id || 'all'}
            type="button"
            onClick={() => {
              if (!active) onChange(option.id);
            }}
            disabled={disabled || loading}
            aria-pressed={active}
            title={option.status ? `${option.name} (${option.status})` : option.name}
            className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              active
                ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-xs'
                : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]'
            }`}
          >
            {option.name}
          </button>
        );
      })}
      {exams.length === 0 && !loading && (
        <span className="shrink-0 text-[11px] text-[#94A3B8]">No examinations available.</span>
      )}
    </div>
  );
}
