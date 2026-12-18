import { normalizeBranchName } from '../utils/school-branch.js';

/**
 * Print-safe school branch chip. Uses a light fill with dark ink rather than a
 * gradient so it stays legible in greyscale and monochrome printouts.
 */
export const SCHOOL_BRANCH_CHIP_CSS = `
.school-branch-line { display: flex; flex-wrap: wrap; align-items: center; gap: 1mm; min-width: 0; }
.school-branch-chip {
  display: inline-flex; align-items: center; max-width: 100%;
  position: relative; top: -0.3mm; vertical-align: super;
  padding: 0.25mm 1.2mm; border-radius: 99px;
  background: #EEF2FF; border: 0.15mm solid #C7D2FE; color: #312E81;
  font-size: 0.74em; font-weight: 800; line-height: 1.15; white-space: normal;
  overflow-wrap: anywhere;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
`;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Returns an empty string when no branch name is set, so no empty badge is printed. */
export function schoolBranchChipHtml(branchName: string | null | undefined): string {
  const label = normalizeBranchName(branchName);
  if (!label) return '';
  return `<span class="school-branch-chip" title="Branch: ${escapeHtml(label)}">${escapeHtml(label)}</span>`;
}
