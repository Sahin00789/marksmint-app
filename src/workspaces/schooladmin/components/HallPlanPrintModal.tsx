import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Printer, Sticker } from 'lucide-react';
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
import { schoolApi } from '../../../services/endpoints/school.api.js';
import { monogramFontScale, schoolInitials } from '../../../utils/school-initials.js';
import { useAuthStore } from '../../../stores/auth.store.js';
import {
  buildClassAccentMap,
  getClassAccent,
  type ClassAccentMap,
} from '../utils/hall-plan.accents.js';
import {
  summarizeStudents,
  type AssignedHallRoom,
  type HallBench,
  type HallPlanResult,
} from '../utils/hall-plan.utils.js';

export interface HallPlanPrintModalProps {
  open: boolean;
  onClose: () => void;
  school: {
    name: string;
    branchName: string | null;
    address: string | null;
    registrationNumber: string | null;
    trustName: string | null;
    udiseCode: string | null;
  };
  examName: string;
  academicYearName: string;
  plan: HallPlanResult;
}

const MAX_BENCHES_PER_PAGE = 12;
const SHEET_WIDTH_MM = 297; // A4 landscape
const SHEET_HEIGHT_MM = 210;
const SHEET_PADDING_MM = 7;
const COLUMN_GAP_MM = 2;
const MM_TO_PX = 96 / 25.4;
const SHEET_WIDTH_PX = SHEET_WIDTH_MM * MM_TO_PX;
const SHEET_HEIGHT_PX = SHEET_HEIGHT_MM * MM_TO_PX;

// Per density tier: smallest width a "CLASS n - Roll n" label needs, and the
// bench chrome (border, padding, gap, bench index) that eats into a column.
const SEAT_TEXT_MIN_MM = [34, 22, 18];
const BENCH_CHROME_MM = [12.6, 10.6, 8.6];
const DENSE_CLASSES = ['', ' hp-dense', ' hp-dense hp-very-dense'];
const THEME = PRINT_THEMES.hallPlan;

const PLAN_CSS = `
${printThemeCssVars(THEME)}
.hp-sheet, .hp-sheet * { box-sizing: border-box; }
.hp-sheet {
  width: 297mm; height: 210mm; padding: 7mm; box-sizing: border-box;
  background: #fff; border: 1px solid #eef2f7; border-radius: 2mm;
  box-shadow: 0 12px 28px -14px rgba(15,23,42,.4);
  display: flex; flex-direction: column; color: var(--print-ink);
  font-family: ${PRINT_FONT_STACK}; ${PRINT_FONT_SMOOTHING}
  break-after: page; page-break-after: always;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
.hp-sheet:last-child { break-after: auto; page-break-after: auto; }
.hp-header {
  flex: none; height: 20mm; display: flex; align-items: center; gap: 3mm;
  padding: 1.5mm 2mm; color: #fff; border-radius: 1.5mm;
  background: linear-gradient(110deg, var(--print-deep), var(--print-primary));
  border-bottom: 0.8mm solid var(--print-primary);
}
.hp-logo {
  width: 12mm; height: 12mm; flex: none; border-radius: 1.5mm; overflow: hidden;
  display: flex; align-items: center; justify-content: center;
  background: var(--print-softest); border: 0.3mm solid var(--print-border); color: var(--print-primary);
  font-size: 13pt; font-weight: 900; letter-spacing: -0.3mm;
}
.hp-logo img { width: 100%; height: 100%; object-fit: contain; display: block; }
.hp-school { flex: 1; min-width: 0; }
.hp-school-name { font-size: 15pt; line-height: 1.1; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.hp-school-address {
  margin-top: 0.8mm; color: var(--print-on-dark); font-size: 8pt; font-weight: 500; line-height: 1.25;
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
}
.hp-school-meta { margin-top: 1.2mm; display: flex; flex-wrap: wrap; gap: 1mm 4mm; font-size: 7.6pt; font-weight: 600; color: var(--print-on-dark); }
.hp-school-meta b { color: #fff; margin-right: 1mm; font-weight: 800; }
.hp-exam {
  flex: none; height: 10mm; margin-top: 2mm; display: flex; align-items: center; justify-content: center;
  border-radius: 1.2mm; color: #fff; text-align: center;
  background: linear-gradient(95deg, var(--print-deep), var(--print-primary));
  font-size: 12.5pt; font-weight: 800; letter-spacing: 0.15mm; text-transform: uppercase;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.hp-room-head {
  flex: none; margin-top: 2mm; padding: 0 1mm 0.8mm; display: flex; align-items: flex-end; justify-content: space-between;
  border-bottom: 0.3mm solid var(--print-primary);
}
.hp-room-name { font-size: 11pt; font-weight: 800; letter-spacing: 0.1mm; color: var(--print-ink); }
.hp-room-name span { color: var(--print-primary); margin-right: 1mm; }
.hp-room-info { font-size: var(--hp-room-info-font, 7.4pt); font-weight: 600; color: #475569; }
.hp-benches {
  flex: 1; min-height: 0; display: grid; gap: 2mm; margin-top: 2mm; align-content: start;
}
.hp-column {
  display: grid; grid-auto-rows: var(--hp-bench-h, 8.6mm); gap: 1.2mm; min-width: 0; min-height: 0;
}
.hp-bench {
  display: flex; align-items: center; gap: 1mm; padding: 0.6mm 1mm; min-height: 0; min-width: 0;
  border: 0.3mm solid var(--print-primary); border-radius: 1.2mm; background: var(--print-softest);
  break-inside: avoid; page-break-inside: avoid;
}
.hp-bench-index {
  flex: none; min-width: 9mm; padding-right: 1mm; text-align: center; line-height: 1.1;
  border-right: 0.2mm dashed var(--print-border);
}
.hp-bench-index b { display: block; font-size: 7pt; font-weight: 900; color: var(--print-primary); }
.hp-bench-index span { display: block; font-size: 6.5pt; font-weight: 800; color: #64748b; }
.hp-seat {
  flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center; gap: 1mm;
  overflow: hidden; border-right: 0.2mm dashed var(--print-border); border-radius: 0.7mm;
}
.hp-seat:last-child { border-right: none; }
.hp-seat-class, .hp-seat-dash, .hp-seat-roll-label, .hp-seat-roll {
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.hp-seat-class { font-size: 11pt; font-weight: 900; color: var(--print-primary); text-transform: uppercase; }
.hp-seat-dash { font-size: 11pt; font-weight: 900; color: #94a3b8; }
.hp-seat-roll-label, .hp-seat-roll { font-size: 11pt; line-height: 1.05; font-weight: 900; color: var(--print-ink); }
.hp-seat-empty { font-size: 8pt; color: #94a3b8; }
.hp-class-name { display: inline-flex; align-items: center; gap: 0.9mm; }
.hp-class-dot { display: inline-block; width: 1.4mm; height: 1.4mm; border-radius: 50%; flex: none; }
.hp-benches.hp-dense .hp-seat { gap: 0.4mm; }
.hp-benches.hp-dense .hp-seat-class,
.hp-benches.hp-dense .hp-seat-dash,
.hp-benches.hp-dense .hp-seat-roll-label,
.hp-benches.hp-dense .hp-seat-roll { font-size: 7pt; }
.hp-benches.hp-dense .hp-bench-index { min-width: 7mm; }
.hp-benches.hp-dense .hp-bench-index b { font-size: 6pt; }
.hp-benches.hp-dense .hp-bench-index span { font-size: 5.5pt; }
.hp-benches.hp-very-dense .hp-seat-class,
.hp-benches.hp-very-dense .hp-seat-dash,
.hp-benches.hp-very-dense .hp-seat-roll-label,
.hp-benches.hp-very-dense .hp-seat-roll { font-size: 5.8pt; }
.hp-benches.hp-very-dense .hp-bench-index { min-width: 5mm; }
/* Tightest sheets stack class over roll and drop the connectives so both fit. */
.hp-benches.hp-very-dense .hp-seat { flex-direction: column; gap: 0; line-height: 1.05; }
.hp-benches.hp-very-dense .hp-seat-dash,
.hp-benches.hp-very-dense .hp-seat-roll-label { display: none; }
.hp-summary { flex: none; margin-top: 2mm; overflow: hidden; border: 0.2mm solid #cbd5e1; border-radius: 1.2mm; }
.hp-summary table { width: 100%; border-collapse: collapse; font-size: var(--hp-summary-font, 7.4pt); }
.hp-summary th {
  padding: var(--hp-summary-pad, 1.1mm) 2mm; text-align: left; text-transform: uppercase; letter-spacing: 0.1mm;
  background: var(--print-soft); color: var(--print-primary); font-weight: 900;
}
.hp-summary td { padding: var(--hp-summary-pad, 1.1mm) 2mm; border-top: 0.15mm solid #e2e8f0; font-weight: 700; }
.hp-summary td:last-child, .hp-summary th:last-child { text-align: right; }
.hp-summary tr.hp-total td { background: #f8fafc; font-weight: 900; color: var(--print-primary); }
.hp-foot {
  flex: none; margin-top: 1.2mm; display: flex; align-items: center; justify-content: flex-end; gap: 2mm;
  font-size: var(--hp-foot-font, 6pt); color: #94a3b8; text-align: right;
}
.hp-foot-brand { flex: none; }
.hp-unassigned { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2mm 4mm; margin-top: 4mm; font-size: 8pt; }
.hp-unassigned div { padding: 1mm 0; border-bottom: 0.15mm solid #e2e8f0; font-weight: 700; }
.hp-unassigned b { color: var(--print-primary); margin-right: 1mm; }
${SCHOOL_BRANCH_CHIP_CSS}
`;

const PREVIEW_CSS = `
.hp-sheet-scroll {
  width: 100%; overflow: auto; display: flex; flex-direction: column;
  align-items: center; gap: 24px; padding: 8px 0 16px;
}
.hp-sheet-holder { flex: 0 0 auto; overflow: hidden; }
.hp-sheet-content { transform-origin: top left; }
`;

const PRINT_CSS = `
${printFontFaceCss()}
@page { size: A4 landscape; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; font-family: ${PRINT_FONT_STACK}; ${PRINT_FONT_SMOOTHING} }
.hp-sheet { border: none; border-radius: 0; box-shadow: none; }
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

function buildHeader(options: HeaderOptions): string {
  const mark = schoolInitials(options.schoolName);
  const logo = options.logoUrl
    ? `<img src="${escapeHtml(options.logoUrl)}" alt="" />`
    : `<span style="font-size:${(12 * monogramFontScale(mark)).toFixed(1)}pt">${escapeHtml(mark)}</span>`;
  const meta = (label: string, value: string | null) =>
    `<span><b>${label}</b>&nbsp;${escapeHtml(value?.trim() || '—')}</span>`;
  const optionalMeta = (label: string, value: string | null | undefined) => {
    const clean = value?.trim();
    return clean ? meta(label, clean) : '';
  };

  return `
    <div class="hp-header">
      <div class="hp-logo">${logo}</div>
      <div class="hp-school">
        <div class="school-branch-line">
          <div class="hp-school-name" title="${escapeHtml(options.schoolName)}">${escapeHtml(options.schoolName)}</div>
          ${schoolBranchChipHtml(options.branchName)}
        </div>
        <div class="hp-school-address" title="${escapeHtml(options.address)}">${escapeHtml(options.address || '—')}</div>
        <div class="hp-school-meta">
          ${meta('Reg:', options.registrationNumber)}
          ${meta('Run by:', options.trustName)}
          ${optionalMeta('UDISE:', options.udiseCode)}
        </div>
      </div>
    </div>
    <div class="hp-exam" title="${escapeHtml(options.examLabel)}">${escapeHtml(options.examLabel)}</div>`;
}

function buildRoomPage(
  room: AssignedHallRoom,
  header: HeaderOptions,
  benchesByColumn: readonly HallBench[][],
  accents: ClassAccentMap,
  pageIndex: number,
  pageCount: number,
): string {
  const pageStudents = benchesByColumn.flatMap((benches) =>
    benches.flatMap((bench) => bench.seats.flatMap((student) => (student ? [student] : []))),
  );
  const summary = summarizeStudents(pageStudents);
  // Reserve enough room for the summary table (header + 5 classes + total);
  // if more classes are listed, bench rows shrink slightly to keep one A4 page.
  const summaryRows = summary.length + 2;

  // A short room leaves unused vertical space. Grow the seating rows and
  // summary padding (layout, not font size) so the sheet does not look sparse.
  const benchCount = Math.max(0, ...benchesByColumn.map((benches) => benches.length));
  const spareRows = Math.max(0, MAX_BENCHES_PER_PAGE - benchCount);
  const layoutBoost = Math.min(3, spareRows * 0.35);
  const benchRowMm = Math.max(
    6,
    Math.min(12, 8.6 - Math.max(0, summaryRows - 7) * 0.45 + layoutBoost),
  );
  const summaryPadMm = 1.1 + Math.min(1, spareRows * 0.12);
  const textScaleStyle = `--hp-summary-pad:${summaryPadMm.toFixed(2)}mm`;

  // Density depends on the width of one seat, which shrinks as more columns
  // share the sheet AND as more students share a bench. Choosing only from
  // seatsPerBench lets 3 columns x 3 students overflow their bench column.
  const columnCount = benchesByColumn.length;
  const seatsPerBench = room.room.seatsPerBench;
  const columnWidthMm =
    (SHEET_WIDTH_MM - SHEET_PADDING_MM * 2 - COLUMN_GAP_MM * (columnCount - 1)) / columnCount;
  let tier = DENSE_CLASSES.length - 1;
  for (let candidate = 0; candidate < DENSE_CLASSES.length; candidate += 1) {
    const seatWidthMm = (columnWidthMm - BENCH_CHROME_MM[candidate]) / seatsPerBench;
    if (seatWidthMm >= SEAT_TEXT_MIN_MM[candidate]) {
      tier = candidate;
      break;
    }
  }
  // Preserve the original minimums for benches seating 4 or 6 students.
  const baseTier = seatsPerBench >= 6 ? 2 : seatsPerBench >= 4 ? 1 : 0;
  const denseClass = DENSE_CLASSES[Math.max(tier, baseTier)];
  const columns = benchesByColumn
    .map(
      (benches) => `
      <div class="hp-column">
        ${benches
          .map(
            (bench) => `
          <div class="hp-bench">
            <div class="hp-bench-index" title="Column ${bench.columnIndex + 1}, Bench ${bench.benchIndex + 1}">
              <b>C${bench.columnIndex + 1}</b><span>B${bench.benchIndex + 1}</span>
            </div>
            ${Array.from({ length: room.room.seatsPerBench }, (_, seatIndex) => {
              const student = bench.seats[seatIndex];
              if (!student) return '<div class="hp-seat"><div class="hp-seat-empty">—</div></div>';
              const accent = getClassAccent(accents, student.classId);
              return `<div class="hp-seat" title="${escapeHtml(`${student.className} - Roll ${student.rollNumber}`)}" style="background:${accent.soft}; box-shadow: inset 0.45mm 0 0 ${accent.strong};">
                <span class="hp-seat-class" style="color:${accent.fg}">${escapeHtml(student.className)}</span>
                <span class="hp-seat-dash" style="color:${accent.strong}">-</span>
                <span class="hp-seat-roll-label" style="color:${accent.fg}">Roll</span>
                <span class="hp-seat-roll" style="color:${accent.fg}">${escapeHtml(student.rollNumber || '—')}</span>
              </div>`;
            }).join('')}
          </div>`,
          )
          .join('')}
      </div>`,
    )
    .join('');

  const roomName = room.room.name.trim();
  const roomHeading = /^room\b/i.test(roomName)
    ? escapeHtml(roomName)
    : `<span>Room:</span>${escapeHtml(roomName)}`;

  return `
  <div class="hp-sheet" style="${textScaleStyle}">
    ${buildHeader(header)}
    <div class="hp-room-head">
      <div class="hp-room-name">${roomHeading}</div>
      <div class="hp-room-info">
        ${room.room.columnBenches.length} column${room.room.columnBenches.length === 1 ? '' : 's'} · benches ${room.room.columnBenches.join(', ')} · ${room.room.seatsPerBench} per bench · ${room.students.length}/${room.capacity} seated${pageCount > 1 ? ` · page ${pageIndex + 1}/${pageCount}` : ''}
      </div>
    </div>
    <div class="hp-benches${denseClass}" style="grid-template-columns: repeat(${benchesByColumn.length}, minmax(0, 1fr)); --hp-bench-h: ${benchRowMm.toFixed(2)}mm;">
      ${columns}
    </div>
    <div class="hp-summary">
      <table>
        <thead><tr><th>Class</th><th>Roll range</th><th>Students</th></tr></thead>
        <tbody>
          ${summary
            .map((row) => {
              const accent = getClassAccent(accents, row.classId);
              return `<tr><td><span class="hp-class-name" style="color:${accent.fg}"><i class="hp-class-dot" style="background:${accent.strong}"></i>${escapeHtml(row.className)}</span></td><td style="color:${accent.fg}; font-weight:800">${escapeHtml(row.rollRange)}</td><td>${row.count}</td></tr>`;
            })
            .join('')}
          <tr class="hp-total"><td>Total (this page)</td><td>—</td><td>${pageStudents.length}</td></tr>
        </tbody>
      </table>
    </div>
    <div class="hp-foot"><span>Hall plan · generated by</span>${marksMintLockupHtml('hp-foot-brand', { heightMm: 9 })}</div>
  </div>`;
}

function buildUnassignedPage(
  students: HallPlanResult['unassigned'],
  header: HeaderOptions,
  accents: ClassAccentMap,
): string {
  return `
  <div class="hp-sheet">
    ${buildHeader(header)}
    <div class="hp-room-head">
      <div class="hp-room-name"><span>Unassigned</span>Active students without a seat</div>
      <div class="hp-room-info">${students.length} student${students.length === 1 ? '' : 's'}</div>
    </div>
    <div class="hp-unassigned">
      ${students
        .map((student) => {
          const accent = getClassAccent(accents, student.classId);
          return `<div style="border-left:0.6mm solid ${accent.strong}; padding-left:1.4mm; background:${accent.soft}"><b style="color:${accent.fg}">${escapeHtml(student.className)}</b><span style="color:${accent.fg}; font-weight:800">${escapeHtml(student.rollNumber || '—')}</span> · ${escapeHtml(student.fullName)}</div>`;
        })
        .join('')}
    </div>
    <div class="hp-foot"><span>Add capacity or allow more classes in room configuration.</span>${marksMintLockupHtml('hp-foot-brand', { heightMm: 9 })}</div>
  </div>`;
}

export function HallPlanPrintModal({
  open,
  onClose,
  school,
  examName,
  academicYearName,
  plan,
}: HallPlanPrintModalProps) {
  const logoSchool = useAuthStore((state) => state.school);
  const [printBlocked, setPrintBlocked] = useState(false);
  const [sheetScale, setSheetScale] = useState(1);
  const sheetScrollRef = useRef<HTMLDivElement>(null);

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

  const profileQuery = useQuery({
    queryKey: ['school-profile'],
    queryFn: schoolApi.getProfile,
    enabled: open,
  });

  const header = useMemo<HeaderOptions>(
    () => ({
      schoolName: profileQuery.data?.name ?? logoSchool?.name ?? school.name,
      branchName: profileQuery.data?.branchName ?? logoSchool?.branchName ?? school.branchName,
      logoUrl: profileQuery.data?.logoUrl ?? logoSchool?.logoUrl ?? null,
      address: school.address ?? profileQuery.data?.addressLine1 ?? null,
      registrationNumber: school.registrationNumber ?? profileQuery.data?.registrationNumber ?? null,
      trustName: school.trustName ?? profileQuery.data?.trustName ?? null,
      udiseCode: school.udiseCode ?? profileQuery.data?.udiseCode ?? logoSchool?.udiseCode ?? null,
      examLabel: `${examName.replace(/[\s,;:-]+$/, '')} - ${academicYearName}`,
    }),
    [academicYearName, examName, logoSchool, profileQuery.data, school],
  );

  const pageMarkup = useMemo(() => {
    const pages: string[] = [];
    const classAccents = buildClassAccentMap([
      ...plan.rooms.flatMap((room) => room.students),
      ...plan.unassigned,
    ]);
    plan.rooms.forEach((room) => {
      const pageCount = Math.max(
        1,
        Math.ceil(Math.max(...room.room.columnBenches, 1) / MAX_BENCHES_PER_PAGE),
      );
      for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
        const from = pageIndex * MAX_BENCHES_PER_PAGE;
        const to = from + MAX_BENCHES_PER_PAGE;
        // Render exactly the configured bench count for each column. Any benches
        // without assigned students are still drawn as empty seats.
        const benchesByColumn = room.room.columnBenches
          .map((benchCount, columnIndex) => {
            const start = Math.min(from, benchCount);
            const end = Math.min(to, benchCount);
            const source = room.columns[columnIndex] ?? [];
            return Array.from({ length: Math.max(0, end - start) }, (_, offset) => {
              const benchIndex = start + offset;
              return (
                source[benchIndex] ?? {
                  columnIndex,
                  benchIndex,
                  seats: [],
                }
              );
            });
          })
          .filter((column) => column.length > 0);
        pages.push(
          buildRoomPage(room, header, benchesByColumn, classAccents, pageIndex, pageCount),
        );
      }
    });
    if (plan.unassigned.length > 0) {
      pages.push(buildUnassignedPage(plan.unassigned, header, classAccents));
    }
    return pages;
  }, [header, plan]);

  const handlePrint = () => {
    setPrintBlocked(false);
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Hall Plan - ${escapeHtml(header.examLabel)}</title>
  <style>${PLAN_CSS}${PRINT_CSS}</style>
</head>
<body>
  ${pageMarkup.join('')}
  <script>window.onload = () => { window.focus(); window.print(); };</script>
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
      title="Exam hall plan"
      description={`${plan.rooms.length} room${plan.rooms.length === 1 ? '' : 's'} · ${pageMarkup.length} A4 landscape page${pageMarkup.length === 1 ? '' : 's'} · ${header.examLabel}`}
      icon={<Sticker className="h-5 w-5" />}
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
          <Button onClick={handlePrint}>
            <Printer className="h-4 w-4" /> Print hall plan
          </Button>
        </>
      }
    >
      <style>{PLAN_CSS}</style>
      <style>{PREVIEW_CSS}</style>
      <div className="hp-sheet-scroll" ref={sheetScrollRef}>
        {pageMarkup.map((markup, index) => (
          <div
            key={index}
            className="hp-sheet-holder"
            style={{ width: SHEET_WIDTH_PX * sheetScale, height: SHEET_HEIGHT_PX * sheetScale }}
          >
            <div
              className="hp-sheet-content"
              style={{ transform: `scale(${sheetScale})` }}
              dangerouslySetInnerHTML={{ __html: markup }}
            />
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default HallPlanPrintModal;
