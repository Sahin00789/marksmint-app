import { GitBranch } from 'lucide-react';
import { normalizeBranchName } from '../../utils/school-branch.js';

/**
 * Compact identity chip rendered inline with the school name. It is intentionally
 * not a separate card and must never be pushed to the far edge of its container.
 */
export function SchoolBranchChip({
  branchName,
  className = '',
}: {
  branchName: string | null | undefined;
  className?: string;
}) {
  const label = normalizeBranchName(branchName);
  if (!label) return null;

  return (
    <span
      aria-label={`Branch: ${label}`}
      className={`inline-flex max-w-full shrink-0 items-center gap-1 rounded-full border border-[#C7D2FE] bg-gradient-to-r from-[#EDE9FE] to-[#DBEAFE] px-2 py-[2px] text-[10px] font-semibold leading-tight tracking-wide text-[#312E81] dark:border-[#6366F1]/40 dark:from-[#3730A3]/70 dark:to-[#1E3A8A]/70 dark:text-[#E0E7FF] dark:shadow-[0_0_0_1px_rgba(129,140,248,0.12)] ${className}`}
    >
      <GitBranch aria-hidden="true" className="h-3 w-3 shrink-0" strokeWidth={2.2} />
      <span className="min-w-0 break-words">{label}</span>
    </span>
  );
}
