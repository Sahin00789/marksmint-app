import { layoutScale, printDensity } from './print-density.js';

/** A4 landscape content band after top/bottom page padding. */
export const NOTICE_BOARD_CONTENT_HEIGHT = 595.28 - 24 - 80;
/** Brand header, title band and three-level grouped table heading. */
export const NOTICE_BOARD_HEADER_ALLOWANCE = 220;
/** Base student row height before the sparse-sheet scale is applied. */
export const NOTICE_BOARD_BASE_ROW_HEIGHT = 30;

/** Larger type needs taller rows; sparse sheets still stretch them further. */
export function noticeBoardRowScale(subjectCount: number): number {
  const { scale } = printDensity(subjectCount, 0, 1);
  return layoutScale(scale, subjectCount, 8);
}

/** Number of students that fit on one A4 landscape notice board page. */
export function noticeBoardRowsPerPage(subjectCount: number): number {
  const rowHeight = NOTICE_BOARD_BASE_ROW_HEIGHT * noticeBoardRowScale(subjectCount);
  const available = NOTICE_BOARD_CONTENT_HEIGHT - NOTICE_BOARD_HEADER_ALLOWANCE;
  return Math.max(6, Math.min(10, Math.floor(available / rowHeight)));
}
