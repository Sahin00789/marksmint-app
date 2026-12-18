import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { Printer } from 'lucide-react';
import { Button } from '../../../components/ui/Button.js';
import { Modal } from '../../../components/ui/Modal.js';
import {
  PRINT_FONT_SMOOTHING,
  PRINT_FONT_STACK,
  printFontFaceCss,
} from '../../../constants/print-fonts.js';
import { PRINT_THEMES, printThemeCssVars } from '../../../constants/print-themes.js';
import { marksMintLockupHtml } from '../../../constants/brand.js';
import { SCHOOL_BRANCH_CHIP_CSS, schoolBranchChipHtml } from '../../../constants/school-branch-print.js';
import { layoutScale, printDensity } from '../../../services/pdf/print-density.js';
import { schoolApi } from '../../../services/endpoints/school.api.js';
import { monogramFontScale, schoolInitials } from '../../../utils/school-initials.js';
import { useAuthStore } from '../../../stores/auth.store.js';
import type { ExamEvaluationType } from '../../../types/domain.js';

export interface SchedulePrintEvaluation {
  type: ExamEvaluationType;
  fullMarks: number;
  examDate: string;
  startTime: string;
  endTime: string;
}

export interface SchedulePrintSubject {
  subjectName: string;
  subjectCode: string;
  evaluations: SchedulePrintEvaluation[];
}

export interface SchedulePrintClass {
  classId: string;
  className: string;
  subjects: SchedulePrintSubject[];
}

export interface EvaluationSchedulePrintModalProps {
  open: boolean;
  onClose: () => void;
  examName: string;
  academicYearName: string;
  classes: SchedulePrintClass[];
}

const SHEET_WIDTH_MM = 297; // A4 landscape
const SHEET_HEIGHT_MM = 210;
const MM_TO_PX = 96 / 25.4;
const SHEET_WIDTH_PX = SHEET_WIDTH_MM * MM_TO_PX;
const SHEET_HEIGHT_PX = SHEET_HEIGHT_MM * MM_TO_PX;
const MAX_ROWS_PER_PAGE = 12;
const ROW_AREA_MM = 143; // A4 landscape after header, title, table heading and footer
const BASE_ROW_MM = 12;
const THEME = PRINT_THEMES.evaluationSchedule;

/** Roomier rows when only a few subjects/evaluations are scheduled. */
function rowsPerPageFor(rowScale: number): number {
  return Math.max(4, Math.min(MAX_ROWS_PER_PAGE, Math.floor(ROW_AREA_MM / (BASE_ROW_MM * rowScale))));
}

const EVALUATION_LABELS: Record<ExamEvaluationType, string> = {
  WRITTEN: 'Written',
  ORAL: 'Oral',
};

const SHEET_CSS = `
${printThemeCssVars(THEME)}
.es-sheet, .es-sheet * { box-sizing: border-box; }
.es-sheet {
  width: 297mm; height: 210mm; padding: 7mm; box-sizing: border-box;
  background: #fff; border: 1px solid #eef2f7; border-radius: 2mm;
  box-shadow: 0 12px 28px -14px rgba(15,23,42,.4);
  display: flex; flex-direction: column; color: #0f172a;
  font-family: ${PRINT_FONT_STACK}; ${PRINT_FONT_SMOOTHING}
  break-after: page; page-break-after: always;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
.es-sheet:last-child { break-after: auto; page-break-after: auto; }
.es-header {
  flex: none; height: 17mm; display: flex; align-items: center; gap: 3mm;
  padding: 1mm 2mm; border-radius: 1.5mm; color: #fff;
  background: linear-gradient(110deg, var(--print-deep), var(--print-primary));
  border-bottom: 0.8mm solid var(--print-primary);
}
.es-logo {
  width: 11mm; height: 11mm; flex: none; border-radius: 1.5mm; overflow: hidden;
  display: flex; align-items: center; justify-content: center;
  background: var(--print-softest); border: 0.3mm solid var(--print-border); color: var(--print-primary);
  font-size: 12pt; font-weight: 900; letter-spacing: -0.3mm;
}
.es-logo img { width: 100%; height: 100%; object-fit: contain; display: block; }
.es-school { flex: 1; min-width: 0; }
.es-school-name { font-size: 13pt; line-height: 1.05; font-weight: 900; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.es-school-address { margin-top: 0.8mm; color: var(--print-on-dark); font-size: 6.4pt; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.es-school-meta { margin-top: 1.2mm; display: flex; gap: 5mm; font-size: 6.2pt; font-weight: 800; color: var(--print-on-dark); }
.es-school-meta b { color: #fff; margin-right: 0.6mm; }
.es-exam {
  flex: none; height: 10mm; margin-top: 2mm; display: flex; align-items: center; justify-content: center;
  border-radius: 1.2mm; color: var(--print-primary); text-align: center;
  background: var(--print-soft); border: 0.2mm solid var(--print-border);
  font-size: 8.5pt; font-weight: 900; letter-spacing: 0.2mm; text-transform: uppercase;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.es-title {
  flex: none; margin-top: 2mm; padding-bottom: 1.2mm; border-bottom: 0.35mm solid var(--print-primary);
  display: flex; align-items: baseline; justify-content: space-between; gap: 3mm;
}
.es-title-main { font-size: 12pt; font-weight: 900; letter-spacing: 0.4mm; text-transform: uppercase; color: var(--print-ink); }
.es-title-meta { font-size: 6.5pt; font-weight: 800; color: #475569; }
.es-table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-top: 2.5mm; font-size: 7.5pt; }
.es-table col.es-col-date { width: 27mm; }
.es-table col.es-col-time { width: 36mm; }
.es-table th {
  padding: 1.4mm 2mm; text-align: left; vertical-align: middle;
  background: var(--print-primary); color: #fff; font-weight: 900; text-transform: uppercase;
  letter-spacing: 0.1mm; word-break: break-word;
}
.es-table td {
  padding: var(--es-cell-pad, 1.3mm) 2mm; vertical-align: top; border: 0.2mm solid #cbd5e1;
  break-inside: avoid; page-break-inside: avoid;
}
.es-table tbody tr:nth-child(even) td { background: #f8fafc; }
.es-date { display: block; font-weight: 900; color: #0f172a; }
.es-weekday { display: block; margin-top: 0.4mm; font-weight: 800; color: #64748b; }
.es-time { font-weight: 900; color: var(--print-primary); }
.es-subject { margin-bottom: var(--es-subject-gap, 0.8mm); }
.es-subject:last-child { margin-bottom: 0; }
.es-subject-name { font-weight: 900; color: #0f172a; }
.es-subject-code { font-weight: 800; color: #64748b; }
.es-eval { margin-top: 0.2mm; font-size: 6.4pt; font-weight: 800; color: var(--print-primary); }
.es-empty { color: #94a3b8; }
.es-foot {
  flex: none; margin-top: auto; padding-top: 2mm;
  display: flex; align-items: flex-end; justify-content: space-between; gap: 4mm;
}
.es-note { max-width: 190mm; font-size: 6pt; font-weight: 700; color: #64748b; }
.es-sign { min-width: 45mm; text-align: center; font-size: 6.5pt; font-weight: 900; color: #0f172a; border-top: 0.2mm solid #0f172a; padding-top: 1mm; }
.es-page {
  flex: none; margin-top: 1mm; display: flex; align-items: center; justify-content: space-between;
  font-size: 5.8pt; font-weight: 700; color: #94a3b8;
}
.es-brand { flex: none; }
${SCHOOL_BRANCH_CHIP_CSS}
`;

const PREVIEW_CSS = `
.es-sheet-scroll {
  width: 100%; overflow: auto; display: flex; flex-direction: column;
  align-items: center; gap: 24px; padding: 8px 0 16px;
}
.es-sheet-holder { flex: 0 0 auto; overflow: hidden; }
.es-sheet-content { transform-origin: top left; }
`;

const PRINT_CSS = `
${printFontFaceCss()}
@page { size: A4 landscape; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; font-family: ${PRINT_FONT_STACK}; ${PRINT_FONT_SMOOTHING} }
.es-sheet { border: none; border-radius: 0; box-shadow: none; }
@media print {
  body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
}
`;

function escapeHtml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTime(value: string): string {
  const [hourText, minuteText] = String(value).split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return String(value);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
}

interface HeaderOptions {
  schoolName: string;
  branchName: string | null;
  logoUrl: string | null;
  address: string | null;
  registrationNumber: string | null;
  trustName: string | null;
  udiseCode: string | null;
  examLabel: string;
}

interface ScheduleEntry {
  subjectName: string;
  subjectCode: string;
  type: ExamEvaluationType;
  fullMarks: number;
}

interface ScheduleSlot {
  examDate: string;
  startTime: string;
  endTime: string;
  cells: Map<string, ScheduleEntry[]>;
}

function buildHeader(options: HeaderOptions): string {
  const mark = schoolInitials(options.schoolName);
  const logo = options.logoUrl
    ? `<img src="${escapeHtml(options.logoUrl)}" alt="" />`
    : `<span style="font-size:${(12 * monogramFontScale(mark)).toFixed(1)}pt">${escapeHtml(mark)}</span>`;
  const meta = (label: string, value: string | null) =>
    `<span><b>${label}</b>${escapeHtml(value?.trim() || '—')}</span>`;
  const optionalMeta = (label: string, value: string | null | undefined) => {
    const clean = value?.trim();
    return clean ? meta(label, clean) : '';
  };

  return `
    <div class="es-header">
      <div class="es-logo">${logo}</div>
      <div class="es-school">
        <div class="school-branch-line">
          <div class="es-school-name">${escapeHtml(options.schoolName)}</div>
          ${schoolBranchChipHtml(options.branchName)}
        </div>
        <div class="es-school-address">${escapeHtml(options.address || '—')}</div>
        <div class="es-school-meta">
          ${meta('Reg:', options.registrationNumber)}
          ${meta('Run by:', options.trustName)}
          ${optionalMeta('UDISE:', options.udiseCode)}
        </div>
      </div>
    </div>
    <div class="es-exam">${escapeHtml(options.examLabel)}</div>`;
}

function buildPage(
  slots: ScheduleSlot[],
  classes: SchedulePrintClass[],
  header: HeaderOptions,
  title: string,
  pageIndex: number,
  pageCount: number,
  rowScale: number,
): string {
  const headerCells = classes
    .map((classRow) => `<th>${escapeHtml(classRow.className)}</th>`)
    .join('');
  const rows = slots
    .map((slot) => {
      const date = dayjs(slot.examDate);
      const dateLabel = date.isValid() ? date.format('DD-MM-YYYY') : escapeHtml(slot.examDate);
      const weekday = date.isValid() ? date.format('ddd') : '';
      const cells = classes
        .map((classRow) => {
          const entries = slot.cells.get(classRow.classId) ?? [];
          if (entries.length === 0) return '<td><span class="es-empty">—</span></td>';
          const subjects = entries
            .map((entry) => {
              const code = entry.subjectCode ? ` <span class="es-subject-code">(${escapeHtml(entry.subjectCode)})</span>` : '';
              return `<div class="es-subject">
                <div class="es-subject-name">${escapeHtml(entry.subjectName)}${code}</div>
                <div class="es-eval">${EVALUATION_LABELS[entry.type]} · ${entry.fullMarks} marks</div>
              </div>`;
            })
            .join('');
          return `<td>${subjects}</td>`;
        })
        .join('');
      return `<tr>
        <td><span class="es-date">${dateLabel}</span><span class="es-weekday">${weekday}</span></td>
        <td class="es-time">${escapeHtml(formatTime(slot.startTime))} – ${escapeHtml(formatTime(slot.endTime))}</td>
        ${cells}
      </tr>`;
    })
    .join('');

  const cellPad = 1.3 * rowScale;
  const subjectGap = 0.8 * rowScale;
  return `<div class="es-sheet" style="--es-cell-pad:${cellPad.toFixed(2)}mm;--es-subject-gap:${subjectGap.toFixed(2)}mm">
    ${buildHeader(header)}
    ${title}
    <table class="es-table">
      <colgroup><col class="es-col-date" /><col class="es-col-time" />${classes.map(() => '<col />').join('')}</colgroup>
      <thead><tr><th>Date</th><th>Time range</th>${headerCells}</tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="es-foot">
      <div class="es-note">Only scheduled evaluations are listed. Date, start time and end time are shown together for every slot. Please display this schedule on the notice board.</div>
      <div class="es-sign">Principal</div>
    </div>
    <div class="es-page">${marksMintLockupHtml('es-brand', { heightMm: 9 })}<span>Page ${pageIndex + 1} of ${pageCount}</span></div>
  </div>`;
}

export function EvaluationSchedulePrintModal({
  open,
  onClose,
  examName,
  academicYearName,
  classes,
}: EvaluationSchedulePrintModalProps) {
  const logoSchool = useAuthStore((state) => state.school);
  const [printBlocked, setPrintBlocked] = useState(false);
  const [sheetScale, setSheetScale] = useState(1);
  const sheetScrollRef = useRef<HTMLDivElement>(null);

  const profileQuery = useQuery({
    queryKey: ['school-profile'],
    queryFn: schoolApi.getProfile,
    enabled: open,
  });

  useEffect(() => {
    const element = sheetScrollRef.current;
    if (!open || !element) return;
    const updateScale = () => {
      const available = element.clientWidth - 32;
      setSheetScale(Math.min(1, Math.max(0.3, available / SHEET_WIDTH_PX)));
    };
    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(element);
    return () => observer.disconnect();
  }, [open]);

  const slots = useMemo(() => {
    const byKey = new Map<string, ScheduleSlot>();
    for (const classRow of classes) {
      for (const subject of classRow.subjects) {
        for (const evaluation of subject.evaluations) {
          if (!evaluation.examDate || !evaluation.startTime || !evaluation.endTime) continue;
          const key = `${evaluation.examDate}|${evaluation.startTime}|${evaluation.endTime}`;
          let slot = byKey.get(key);
          if (!slot) {
            slot = {
              examDate: evaluation.examDate,
              startTime: evaluation.startTime,
              endTime: evaluation.endTime,
              cells: new Map<string, ScheduleEntry[]>(),
            };
            byKey.set(key, slot);
          }
          const entries = slot.cells.get(classRow.classId) ?? [];
          entries.push({
            subjectName: subject.subjectName,
            subjectCode: subject.subjectCode,
            type: evaluation.type,
            fullMarks: evaluation.fullMarks,
          });
          slot.cells.set(classRow.classId, entries);
        }
      }
    }
    return Array.from(byKey.values()).sort(
      (a, b) =>
        a.examDate.localeCompare(b.examDate) ||
        a.startTime.localeCompare(b.startTime) ||
        a.endTime.localeCompare(b.endTime),
    );
  }, [classes]);

  const header = useMemo<HeaderOptions>(
    () => ({
      schoolName: profileQuery.data?.name ?? logoSchool?.name ?? 'School',
      branchName: profileQuery.data?.branchName ?? logoSchool?.branchName ?? null,
      logoUrl: profileQuery.data?.logoUrl ?? logoSchool?.logoUrl ?? null,
      address:
        [profileQuery.data?.addressLine1, profileQuery.data?.city, profileQuery.data?.district]
          .filter(Boolean)
          .join(', ') || null,
      registrationNumber: profileQuery.data?.registrationNumber ?? null,
      trustName: profileQuery.data?.trustName ?? null,
      udiseCode: profileQuery.data?.udiseCode ?? logoSchool?.udiseCode ?? null,
      examLabel: `${examName.replace(/[\s,;:-]+$/, '')} · ${academicYearName}`,
    }),
    [academicYearName, examName, logoSchool, profileQuery.data],
  );

  const pageMarkup = useMemo(() => {
    if (slots.length === 0) return [];
    const subjectCount = classes.reduce(
      (total, classRow) => total + classRow.subjects.length,
      0,
    );
    const evaluationCount = classes.reduce(
      (total, classRow) =>
        total + classRow.subjects.reduce((sum, subject) => sum + subject.evaluations.length, 0),
      0,
    );
    const { scale } = printDensity(subjectCount, evaluationCount, 1);
    const rowScale = layoutScale(scale, slots.length, MAX_ROWS_PER_PAGE);
    const rowsPerPage = rowsPerPageFor(rowScale);
    const pageCount = Math.ceil(slots.length / rowsPerPage);
    const pages: string[] = [];
    for (let index = 0; index < slots.length; index += rowsPerPage) {
      const pageSlots = slots.slice(index, index + rowsPerPage);
      pages.push(
        buildPage(
          pageSlots,
          classes,
          header,
          `<div class="es-title">
            <span class="es-title-main">Evaluation schedule</span>
            <span class="es-title-meta">${escapeHtml(header.examLabel)}</span>
          </div>`,
          pages.length,
          pageCount,
          rowScale,
        ),
      );
    }
    return pages;
  }, [classes, header, slots]);

  const handlePrint = () => {
    setPrintBlocked(false);
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Evaluation Schedule - ${escapeHtml(header.examLabel)}</title>
  <style>${SHEET_CSS}${PRINT_CSS}</style>
</head>
<body>
  ${pageMarkup.join('')}
  <script>window.onload = () => { window.focus(); window.print(); };<\/script>
</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setPrintBlocked(true);
      return;
    }
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Print evaluation schedule"
      description={`${slots.length} scheduled slot${slots.length === 1 ? '' : 's'} · ${classes.length} class${classes.length === 1 ? '' : 'es'} · A4 landscape notice-board sheet`}
      icon={<Printer className="h-5 w-5" />}
      size="full"
      footer={
        <>
          {printBlocked && (
            <span className="self-center text-[11px] font-semibold text-amber-700">
              Allow pop-ups to open the print preview.
            </span>
          )}
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button disabled={pageMarkup.length === 0} onClick={handlePrint}>
            <Printer className="h-4 w-4" /> Print schedule
          </Button>
        </>
      }
    >
      <style>{SHEET_CSS}</style>
      <style>{PREVIEW_CSS}</style>
      {pageMarkup.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC]/60 px-4 py-8 text-center text-sm text-[#64748B]">
          No evaluation has a complete date, start time and end time yet.
        </div>
      ) : (
        <div className="es-sheet-scroll" ref={sheetScrollRef}>
          {pageMarkup.map((markup, index) => (
            <div
              key={index}
              className="es-sheet-holder"
              style={{ width: SHEET_WIDTH_PX * sheetScale, height: SHEET_HEIGHT_PX * sheetScale }}
            >
              <div
                className="es-sheet-content"
                style={{ transform: `scale(${sheetScale})` }}
                dangerouslySetInnerHTML={{ __html: markup }}
              />
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

export default EvaluationSchedulePrintModal;
