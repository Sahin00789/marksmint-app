/**
 * Shared density rules for the A4 printables.
 *
 * A sheet with a few subjects, evaluations or examinations has unused space.
 * Rather than inflating every font, the main content gets taller rows, roomier
 * blocks and fewer rows per page. Page chrome and type sizes stay near base.
 *
 * The same tiers are mirrored in `server/src/modules/results/result-pdf-density.ts`
 * for the server-generated public result PDF.
 */

export interface PrintDensity {
  /** Content units used to choose the tier. */
  units: number;
  /** Content density tier: 1 = compact, >1 = sparse. */
  scale: number;
  /** True when the sheet has enough content to need the compact layout. */
  compact: boolean;
}

/** Monotone, bounded density curve shared by every printable. */
export function densityScale(units: number): number {
  const value = Math.max(0, Math.floor(units));
  if (value <= 3) return 1.32;
  if (value <= 5) return 1.25;
  if (value <= 7) return 1.18;
  if (value <= 10) return 1.11;
  if (value <= 14) return 1.05;
  return 1;
}

/** Density for a sheet whose content is described by these counts. */
export function printDensity(
  subjects: number,
  evaluations: number,
  examinations: number,
): PrintDensity {
  const units = Math.max(0, subjects) + Math.max(0, evaluations) + Math.max(0, examinations);
  const scale = densityScale(units);
  return { units, scale, compact: scale === 1 };
}

/** Keep type sizes close to base; readability comes from layout, not scale. */
export function chromeScale(scale: number): number {
  if (scale <= 1) return 1;
  return 1 + Math.min(0.08, (scale - 1) * 0.25);
}

/**
 * Row/block height multiplier for the main content area. Sparse sheets get
 * noticeably taller rows; the cap keeps a very short sheet on one page.
 */
export function layoutScale(scale: number, rowCount: number, maxRows: number): number {
  const spare = Math.max(0, maxRows - Math.max(0, rowCount)) / Math.max(1, maxRows);
  return 1 + Math.min(0.6, (scale - 1) * 0.45 + spare * 0.45);
}
