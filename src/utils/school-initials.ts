/** One initial per word, e.g. "Dina Public School" -> "DPS". */
export function schoolInitials(name: string, fallback = 'SC'): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
  return initials || fallback;
}

/**
 * Shrink the monogram as it grows so it stays inside a fixed-size logo holder.
 * Multiply by the holder's base font size.
 */
export function monogramFontScale(initials: string): number {
  const length = Math.max(1, initials.length);
  if (length <= 2) return 1;
  if (length === 3) return 0.82;
  if (length === 4) return 0.68;
  if (length === 5) return 0.58;
  return 0.48;
}
