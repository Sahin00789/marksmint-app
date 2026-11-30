import { formatDate, formatDateTime } from './format.js';

export interface MarksEntryWindow {
  opensAt: string | null;
  closesAt: string | null;
}

export interface MarksheetSchedule {
  examDate: string;
  startTime?: string | null;
  endTime?: string | null;
}

function formatShortDateTime(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Exam schedule for a marksheet, e.g. "23 Nov 2026, 09:00–12:00". */
export function formatExamHeldAt(schedule: MarksheetSchedule | null | undefined): string {
  if (!schedule?.examDate) return 'Not scheduled';
  const time =
    schedule.startTime && schedule.endTime
      ? `, ${schedule.startTime}–${schedule.endTime}`
      : schedule.startTime
        ? `, ${schedule.startTime} onwards`
        : '';
  return `${formatDate(schedule.examDate)}${time}`;
}

/**
 * Marks entry window shown on marks cards. `compact` drops the year and uses
 * an arrow so the window fits a narrow mobile card.
 */
export function formatMarksEntryWindow(
  window: MarksEntryWindow | null | undefined,
  compact = false,
): string {
  const formatTime = (value: string) => (compact ? formatShortDateTime(value) : formatDateTime(value));
  const opensAt = window?.opensAt ? formatTime(window.opensAt) : null;
  const closesAt = window?.closesAt ? formatTime(window.closesAt) : null;

  if (opensAt && closesAt) return compact ? `${opensAt} → ${closesAt}` : `${opensAt} – ${closesAt}`;
  if (opensAt) return `Opens ${opensAt}`;
  if (closesAt) return `Closes ${closesAt}`;
  return 'No time window set';
}
