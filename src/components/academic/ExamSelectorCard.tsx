import type { ReactNode } from 'react';
import { ClipboardList } from 'lucide-react';
import { ExamToggleGroup, type ExamToggleOption } from './ExamToggleGroup.js';

export interface ExamSelectorCardProps {
  exams: ReadonlyArray<ExamToggleOption>;
  value: string;
  onChange: (examId: string) => void;
  label?: string;
  allLabel?: string;
  allowAll?: boolean;
  loading?: boolean;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
  required?: boolean;
  action?: ReactNode;
}

/**
 * Compact examination selector card. Mirrors ClassSelectorCard so exam
 * selection looks and behaves the same everywhere it is used.
 */
export function ExamSelectorCard({
  exams,
  value,
  onChange,
  label = 'Examination',
  allLabel = 'All examinations',
  allowAll = true,
  loading = false,
  disabled = false,
  id,
  ariaLabel,
  required = false,
  action,
}: ExamSelectorCardProps) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xs">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-violet-600 via-violet-400 to-fuchsia-400" />
      <div className="flex min-w-0 flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3">
        {label && (
          <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg bg-violet-50 px-2.5 py-1.5 text-[11px] font-black uppercase tracking-wider text-violet-700 ring-1 ring-violet-100">
            <ClipboardList className="h-3.5 w-3.5" />
            {label}
            {required && <span className="ml-0.5 text-rose-600">*</span>}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <ExamToggleGroup
            id={id}
            exams={exams}
            value={value}
            onChange={onChange}
            allLabel={allLabel}
            allowAll={allowAll}
            loading={loading}
            disabled={disabled}
            ariaLabel={ariaLabel ?? label ?? 'Examination selector'}
          />
        </div>
        {action && <div className="flex shrink-0 items-center gap-2 sm:ml-auto">{action}</div>}
      </div>
    </section>
  );
}
