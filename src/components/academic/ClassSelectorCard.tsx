import { useEffect } from 'react';

export interface ClassSelectorOption {
  id: string;
  name: string;
}

export interface ClassToggleGroupProps {
  classes: ReadonlyArray<ClassSelectorOption>;
  value: string;
  onChange: (classId: string) => void;
  allLabel?: string;
  allowAll?: boolean;
  loading?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  id?: string;
}

export function ClassToggleGroup({
  classes,
  value,
  onChange,
  allLabel: _allLabel = 'All classes',
  allowAll: _allowAll = true,
  loading = false,
  disabled = false,
  ariaLabel = 'Class selector',
  id,
}: ClassToggleGroupProps) {
  const options = classes.map((schoolClass) => ({
    id: schoolClass.id,
    name: schoolClass.name,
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
      className="-mx-1 flex w-full min-w-0 items-center gap-2 overflow-x-auto px-1 py-0.5"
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
      {classes.length === 0 && !loading && (
        <span className="shrink-0 text-[11px] text-[#94A3B8]">No active classes yet.</span>
      )}
    </div>
  );
}

export interface ClassSelectorCardProps {
  classes: ReadonlyArray<ClassSelectorOption>;
  value: string;
  onChange: (classId: string) => void;
  label?: string;
  allLabel?: string;
  allowAll?: boolean;
  loading?: boolean;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
  required?: boolean;
}

export function ClassSelectorCard({
  classes,
  value,
  onChange,
  label = '',
  allLabel = 'All classes',
  allowAll = true,
  loading = false,
  disabled = false,
  id,
  ariaLabel,
  required = false,
}: ClassSelectorCardProps) {
  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xs">
      <div className="flex min-w-0 flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3">
        {label && (
          <span className="shrink-0 text-xs font-bold text-[#64748B]">
            {label}
            {required && <span className="ml-0.5 text-rose-600">*</span>}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <ClassToggleGroup
            id={id}
            classes={classes}
            value={value}
            onChange={onChange}
            allLabel={allLabel}
            allowAll={allowAll}
            loading={loading}
            disabled={disabled}
            ariaLabel={ariaLabel ?? label ?? 'Class selector'}
          />
        </div>
      </div>
    </section>
  );
}
