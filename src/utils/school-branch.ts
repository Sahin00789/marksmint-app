/** Branch name is a display-only label; it is never a branch/tenant entity. */
export const MAX_BRANCH_NAME_LENGTH = 120;

export function normalizeBranchName(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function isBranchNameTooLong(value: string | null | undefined): boolean {
  const label = normalizeBranchName(value);
  return label !== null && label.length > MAX_BRANCH_NAME_LENGTH;
}
