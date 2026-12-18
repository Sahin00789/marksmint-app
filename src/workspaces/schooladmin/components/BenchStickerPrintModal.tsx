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
import type { AdmitCardBundle, AdmitCardStudent } from '../../../types/domain.js';

export interface BenchStickerPrintModalProps {
  open: boolean;
  onClose: () => void;
  bundles: readonly AdmitCardBundle[];
}

const STICKERS_PER_PAGE = 21; // A4 portrait: 3 columns × 7 rows
const SHEET_WIDTH_MM = 210;
const SHEET_HEIGHT_MM = 297;
const MM_TO_PX = 96 / 25.4;
const SHEET_WIDTH_PX = SHEET_WIDTH_MM * MM_TO_PX;
const SHEET_HEIGHT_PX = SHEET_HEIGHT_MM * MM_TO_PX;
const THEME = PRINT_THEMES.benchSticker;

const STICKER_CSS = `
${printThemeCssVars(THEME)}
.bench-sticker, .bench-sticker * { box-sizing: border-box; }
.bench-sticker {
  width: 64mm; height: 38mm; position: relative; overflow: hidden;
  display: flex; flex-direction: column;
  font-family: ${PRINT_FONT_STACK}; ${PRINT_FONT_SMOOTHING} color: var(--print-ink);
  background: #fff; border: 0.25mm solid var(--print-primary); border-radius: 1.4mm;
  break-inside: avoid; page-break-inside: avoid;
  -webkit-print-color-adjust: exact; print-color-adjust: exact;
}
.bench-sticker__head {
  height: 10mm; flex: none; display: flex; align-items: center; gap: 1.3mm;
  padding: 1mm 1.4mm 0.8mm; color: #fff;
  background: linear-gradient(110deg, var(--print-deep), var(--print-primary));
  border-bottom: 0.6mm solid var(--print-primary);
}
.bench-sticker__logo {
  width: 7mm; height: 7mm; flex: none; border-radius: 1mm; overflow: hidden;
  display: flex; align-items: center; justify-content: center;
  background: var(--print-softest); border: 0.2mm solid var(--print-border); color: var(--print-primary);
  font-size: 7pt; font-weight: 900; letter-spacing: -0.2mm;
}
.bench-sticker__logo img { width: 100%; height: 100%; object-fit: contain; display: block; }
.bench-sticker__school { flex: 1; min-width: 0; }
.bench-sticker__school-name {
  font-size: 6.8pt; line-height: 1.05; font-weight: 900; letter-spacing: -0.06mm;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.bench-sticker__address {
  margin-top: 0.5mm; color: var(--print-on-dark); font-size: 4.1pt; font-weight: 700; line-height: 1.1;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.bench-sticker__meta {
  flex: none; display: flex; gap: 1mm; padding: 0.6mm 1.4mm 0.4mm;
  background: var(--print-softest); border-bottom: 0.15mm dashed var(--print-border);
  font-size: 4.1pt; font-weight: 800; color: var(--print-primary); white-space: nowrap; overflow: hidden;
}
.bench-sticker__meta span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.bench-sticker__meta b { color: var(--print-ink); margin-right: 0.3mm; }
.bench-sticker__exam {
  height: 6mm; flex: none; display: flex; align-items: center; justify-content: center;
  padding: 0 1.2mm; color: #fff; text-align: center;
  background: linear-gradient(95deg, var(--print-deep), var(--print-primary));
  font-size: 7.2pt; font-weight: 900; letter-spacing: 0.08mm; text-transform: uppercase;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.bench-sticker__identity {
  flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 1.2mm;
  padding: 1mm 1.4mm 1.1mm;
}
.bench-sticker__field {
  min-width: 0; border-radius: 1.1mm; border: 0.15mm solid var(--print-border); background: var(--print-softest);
  display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
}
.bench-sticker__field--roll { background: var(--print-soft); border-color: var(--print-border); }
.bench-sticker__field-label {
  font-size: 4.1pt; font-weight: 900; letter-spacing: 0.3mm; text-transform: uppercase; color: var(--print-primary);
}
.bench-sticker__field--roll .bench-sticker__field-label { color: var(--print-deep); }
.bench-sticker__field-value {
  max-width: 100%; padding: 0 0.5mm; font-size: 11pt; line-height: 1.05; font-weight: 900; color: var(--print-ink);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.bench-sticker__field--roll .bench-sticker__field-value { font-size: 15pt; color: var(--print-deep); }
.bench-sticker__brandline {
  flex: none; height: 4.5mm; padding: 0 1.4mm 0.5mm;
  display: flex; align-items: flex-end; justify-content: center;
}
.bench-sticker__brand { flex: none; }
${SCHOOL_BRANCH_CHIP_CSS}
.bench-sticker .school-branch-line { flex-wrap: nowrap; gap: 0.4mm; min-width: 0; }
.bench-sticker .school-branch-chip {
  flex: 0 1 auto; max-width: 60%; padding: 0.08mm 0.5mm; border-radius: 99px;
  border-width: 0.1mm; font-size: 3.8pt; line-height: 1.1; letter-spacing: 0;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
`;

const SHEET_CSS = `
.a4-sticker-sheet {
  width: 210mm; height: 297mm; padding: 6mm; box-sizing: border-box;
  display: flex; align-items: center; justify-content: center;
  background: #fff; border: 1px solid #eef2f7; border-radius: 2mm;
  box-shadow: 0 12px 28px -14px rgba(15,23,42,.4);
  break-after: page; page-break-after: always;
}
.a4-sticker-sheet:last-child { break-after: auto; page-break-after: auto; }
.a4-sticker-sheet__grid {
  flex: 0 0 auto; display: grid;
  grid-template-columns: repeat(3, 64mm); grid-template-rows: repeat(7, 38mm);
  gap: 3mm; width: 198mm; height: 284mm;
}
`;

const PREVIEW_CSS = `
.bench-sheet-scroll {
  width: 100%; overflow: auto; display: flex; flex-direction: column;
  align-items: center; gap: 24px; padding: 8px 0 16px;
}
.bench-sheet-holder { flex: 0 0 auto; overflow: hidden; }
.bench-sheet-content { transform-origin: top left; }
`;

const PRINT_CSS = `
${printFontFaceCss()}
@page { size: A4 portrait; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; font-family: ${PRINT_FONT_STACK}; ${PRINT_FONT_SMOOTHING} }
.a4-sticker-sheet { border: none; border-radius: 0; box-shadow: none; }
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

interface StickerOptions {
  schoolName: string;
  branchName: string | null;
  logoUrl: string | null;
  address: string | null;
  registrationNumber: string | null;
  trustName: string | null;
  udiseCode: string | null;
  academicYearName: string;
  examName: string;
  className: string;
}

interface StickerEntry {
  student: AdmitCardStudent;
  options: StickerOptions;
}

function formatExamLabel(examName: string, academicYearName: string): string {
  const exam = examName.replace(/[\s,;:-]+$/, '').trim();
  const year = academicYearName.trim();
  if (!exam) return 'EXAMINATION';
  if (!year || exam.toLowerCase().endsWith(year.toLowerCase())) return exam;
  return `${exam} - ${year}`;
}

function buildStickerMarkup(student: AdmitCardStudent, options: StickerOptions): string {
  const mark = schoolInitials(options.schoolName);
  const logo = options.logoUrl
    ? `<img src="${escapeHtml(options.logoUrl)}" alt="" />`
    : `<span style="font-size:${(7 * monogramFontScale(mark)).toFixed(1)}pt">${escapeHtml(mark)}</span>`;

  const meta = (label: string, value: string | null | undefined) =>
    `<span title="${escapeHtml(value ?? '')}"><b>${escapeHtml(label)}</b> ${escapeHtml(value?.trim() || '—')}</span>`;
  const optionalMeta = (label: string, value: string | null | undefined) => {
    const clean = value?.trim();
    return clean ? meta(label, clean) : '';
  };
  const examLabel = formatExamLabel(options.examName, options.academicYearName);

  return `
  <div class="bench-sticker">
    <div class="bench-sticker__head">
      <div class="bench-sticker__logo">${logo}</div>
      <div class="bench-sticker__school">
        <div class="school-branch-line">
          <div class="bench-sticker__school-name" title="${escapeHtml(options.schoolName)}">${escapeHtml(options.schoolName)}</div>
          ${schoolBranchChipHtml(options.branchName)}
        </div>
        <div class="bench-sticker__address" title="${escapeHtml(options.address)}">${escapeHtml(options.address || '—')}</div>
      </div>
    </div>
    <div class="bench-sticker__meta">
      ${meta('REG:', options.registrationNumber)}
      ${meta('RUN BY:', options.trustName)}
      ${optionalMeta('UDISE:', options.udiseCode)}
    </div>
    <div class="bench-sticker__exam" title="${escapeHtml(examLabel)}">${escapeHtml(examLabel)}</div>
    <div class="bench-sticker__identity">
      <div class="bench-sticker__field">
        <div class="bench-sticker__field-label">Class</div>
        <div class="bench-sticker__field-value" title="${escapeHtml(options.className)}">${escapeHtml(options.className || '—')}</div>
      </div>
      <div class="bench-sticker__field bench-sticker__field--roll">
        <div class="bench-sticker__field-label">Roll No.</div>
        <div class="bench-sticker__field-value" title="${escapeHtml(student.rollNumber)}">${escapeHtml(student.rollNumber || '—')}</div>
      </div>
    </div>
    <div class="bench-sticker__brandline">${marksMintLockupHtml('bench-sticker__brand', { heightMm: 3 })}</div>
  </div>`;
}

function buildSheetMarkup(pageEntries: readonly StickerEntry[]): string {
  return `
  <div class="a4-sticker-sheet">
    <div class="a4-sticker-sheet__grid">
      ${pageEntries.map((entry) => buildStickerMarkup(entry.student, entry.options)).join('')}
    </div>
  </div>`;
}

export function BenchStickerPrintModal({
  open,
  onClose,
  bundles,
}: BenchStickerPrintModalProps) {
  const school = useAuthStore((state) => state.school);
  const [printBlocked, setPrintBlocked] = useState(false);
  const [sheetScale, setSheetScale] = useState(1);
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const sheetScrollRef = useRef<HTMLDivElement>(null);

  const allClassIds = useMemo(() => bundles.map((bundle) => bundle.class.classId), [bundles]);

  useEffect(() => {
    if (open) setSelectedClassIds(allClassIds);
  }, [open, allClassIds]);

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
  const profile = profileQuery.data;

  const toggleClass = (classId: string) => {
    setSelectedClassIds((current) =>
      current.includes(classId)
        ? current.filter((id) => id !== classId)
        : [...current, classId],
    );
  };

  const visibleBundles = useMemo(
    () => bundles.filter((bundle) => selectedClassIds.includes(bundle.class.classId)),
    [bundles, selectedClassIds],
  );
  const allSelected = selectedClassIds.length === bundles.length;

  const entries = useMemo<StickerEntry[]>(
    () =>
      visibleBundles.flatMap((bundle) => {
        const options: StickerOptions = {
          schoolName: profile?.name ?? school?.name ?? bundle.school.name,
          branchName: profile?.branchName ?? school?.branchName ?? bundle.school.branchName,
          logoUrl: profile?.logoUrl ?? school?.logoUrl ?? null,
          address: bundle.school.address?.trim() || profile?.addressLine1 || null,
          registrationNumber:
            bundle.school.registrationNumber ?? profile?.registrationNumber ?? null,
          trustName: bundle.school.trustName ?? profile?.trustName ?? null,
          udiseCode:
            bundle.school.udiseCode ?? profile?.udiseCode ?? school?.udiseCode ?? null,
          academicYearName: bundle.academicYear.name,
          examName: bundle.examination.name,
          className: bundle.class.className,
        };
        return bundle.students.map((student) => ({ student, options }));
      }),
    [visibleBundles, profile, school?.name, school?.logoUrl, school?.udiseCode],
  );

  const pages = useMemo(() => {
    const result: StickerEntry[][] = [];
    for (let index = 0; index < entries.length; index += STICKERS_PER_PAGE) {
      result.push(entries.slice(index, index + STICKERS_PER_PAGE));
    }
    return result;
  }, [entries]);

  const handlePrint = () => {
    setPrintBlocked(false);
    const pageHtml = pages.map((pageEntries) => buildSheetMarkup(pageEntries)).join('');

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Bench Stickers - ${escapeHtml(
    formatExamLabel(
      bundles[0]?.examination.name ?? 'Examination',
      bundles[0]?.academicYear.name ?? '',
    ),
  )}</title>
  <style>${SHEET_CSS}${STICKER_CSS}${PRINT_CSS}</style>
</head>
<body>
  ${pageHtml}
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
      title="Print bench stickers"
      description={`${entries.length} sticker${entries.length === 1 ? '' : 's'} · ${pages.length} A4 page${pages.length === 1 ? '' : 's'} · ${visibleBundles.length} of ${bundles.length} classes · ${bundles[0]?.examination.name ?? ''}`}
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
          <Button onClick={handlePrint} disabled={entries.length === 0}>
            <Printer className="h-4 w-4" /> Print stickers
          </Button>
        </>
      }
    >
      <style>{STICKER_CSS}</style>
      <style>{SHEET_CSS}</style>
      <style>{PREVIEW_CSS}</style>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wide text-[#94A3B8]">
          Filter classes
        </span>
        <button
          type="button"
          onClick={() => setSelectedClassIds(allClassIds)}
          className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
            allSelected
              ? 'border-[#047857] bg-emerald-50 text-[#047857]'
              : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
          }`}
        >
          All classes
        </button>
        {bundles.map((bundle) => {
          const selected = selectedClassIds.includes(bundle.class.classId);
          return (
            <label
              key={bundle.class.classId}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                selected
                  ? 'border-[#047857] bg-emerald-50 text-[#047857]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={selected}
                onChange={() => toggleClass(bundle.class.classId)}
              />
              {bundle.class.className}
            </label>
          );
        })}
      </div>
      <p className="mb-2 text-[11px] text-[#64748B]">
        {STICKERS_PER_PAGE} stickers per A4 portrait sheet. Class and roll number are enlarged for
        quick bench identification.
      </p>
      <div className="bench-sheet-scroll" ref={sheetScrollRef}>
        {entries.length === 0 && (
          <p className="py-8 text-center text-xs text-[#64748B]">
            Select at least one class to preview stickers.
          </p>
        )}
        {pages.map((pageEntries, pageIndex) => (
          <div
            key={pageIndex}
            className="bench-sheet-holder"
            style={{
              width: SHEET_WIDTH_PX * sheetScale,
              height: SHEET_HEIGHT_PX * sheetScale,
            }}
          >
            <div
              className="bench-sheet-content"
              style={{ transform: `scale(${sheetScale})` }}
              dangerouslySetInnerHTML={{
                __html: buildSheetMarkup(pageEntries),
              }}
            />
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default BenchStickerPrintModal;
