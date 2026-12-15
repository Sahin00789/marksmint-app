/** A4 landscape content band after top/bottom page padding. */
export const NOTICE_BOARD_CONTENT_HEIGHT = 595.28 - 24 - 80;
/** Brand header, title band and three-level grouped table heading. */
export const NOTICE_BOARD_HEADER_ALLOWANCE = 190;
/** Fixed row height chosen so ten enlarged rows still fit on one page. */
export const NOTICE_BOARD_BASE_ROW_HEIGHT = 30;
/** Minimum students guaranteed on every A4 landscape notice board page. */
export const NOTICE_BOARD_MIN_ROWS_PER_PAGE = 10;

/**
 * Keep the row height fixed. The earlier sparse-sheet stretch reduced the
 * page to 6-8 students, which was too few for class notice boards.
 */
export function noticeBoardRowScale(_subjectCount: number): number {
  return 1;
}

/** Number of students that fit on one A4 landscape notice board page. */
export function noticeBoardRowsPerPage(subjectCount: number): number {
  const rowHeight = NOTICE_BOARD_BASE_ROW_HEIGHT * noticeBoardRowScale(subjectCount);
  const available = NOTICE_BOARD_CONTENT_HEIGHT - NOTICE_BOARD_HEADER_ALLOWANCE;
  return Math.max(NOTICE_BOARD_MIN_ROWS_PER_PAGE, Math.floor(available / rowHeight));
}
