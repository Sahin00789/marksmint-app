import { Download, ExternalLink, FileText } from 'lucide-react';
import { Button } from '../../../components/ui/Button.js';
import { ErrorBanner, LoadingState, Pill } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { InlineProgress } from '../../../components/ui/TaskProgressLoader.js';
import type { NoticeBoardPdfData } from '../../../services/notice-board-pdf.service.js';
import type { TabulationRow } from '../../../types/results.js';

interface NoticeBoardResultModalProps {
  open: boolean;
  loading: boolean;
  pdfBusy: boolean;
  pdfProgress: number;
  error: unknown;
  data: NoticeBoardPdfData | null;
  onClose: () => void;
  onRetry: () => void;
  onDownload: () => void;
  onOpenPdf: () => void;
}

const ACCENT = '#0F766E';
const SOFT = '#ECFDF5';

const numberValue = (value: number | string | null | undefined): number => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

function subjectHeader(subject: { name: string; code?: string | null }, compact: boolean): string {
  const code = typeof subject.code === 'string' ? subject.code.trim() : '';
  if (compact && code) return code.toUpperCase();
  if (!compact) return subject.name;
  if (code) return code.toUpperCase();
  const words = subject.name.trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    const initials = words.map((w) => w[0]).join('').toUpperCase();
    if (initials.length >= 2 && initials.length <= 5) return initials;
  }
  return subject.name.slice(0, 4).toUpperCase();
}

function formatMark(row: TabulationRow, subjectId: string): { text: string; muted?: boolean; absent?: boolean } {
  const mark = row.subjects[subjectId];
  if (!mark) return { text: '-', muted: true };
  if (mark.outcome === 'ABSENT') return { text: 'AB', absent: true };
  if (mark.outcome === 'EXEMPT') return { text: 'EX', muted: true };
  if (mark.obtained === null || mark.obtained === undefined) return { text: '-', muted: true };
  return { text: String(numberValue(mark.obtained)) };
}

function sortRows(rows: TabulationRow[]): TabulationRow[] {
  return [...rows].sort((a, b) => {
    const rollCompare = String(a.rollNumber ?? '').localeCompare(String(b.rollNumber ?? ''), undefined, {
      numeric: true,
      sensitivity: 'base',
    });
    if (rollCompare !== 0) return rollCompare;
    return String(a.studentName ?? '').localeCompare(String(b.studentName ?? ''), undefined, { sensitivity: 'base' });
  });
}

function chunkRows(rows: TabulationRow[], size: number): TabulationRow[][] {
  if (rows.length === 0) return [[]];
  const pageCount = Math.ceil(rows.length / size);
  const balancedSize = Math.ceil(rows.length / pageCount);
  const chunks: TabulationRow[][] = [];
  for (let index = 0; index < rows.length; index += balancedSize) {
    chunks.push(rows.slice(index, index + balancedSize));
  }
  return chunks;
}

function rowsPerPage(subjectCount: number): number {
  // Mirrors the PDF's density: more subjects => slightly tighter rows.
  if (subjectCount >= 10) return 10;
  if (subjectCount >= 7) return 9;
  return 10;
}

function schoolAddress(data: NoticeBoardPdfData): string {
  const school = data.school;
  return [school.addressLine1, school.addressLine2, school.block, school.city, school.district, school.state, school.postalCode, school.country]
    .filter(Boolean)
    .join(', ');
}

function Badge({ label, value }: { label: string; value?: string | null }) {
  if (!value || !value.trim() || value.trim() === '-') return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-white px-2 py-0.5 text-[10px] text-[#0F172A]">
      <span className="font-semibold text-[#0F766E]">{label}:</span>
      <span className="font-medium">{value}</span>
    </span>
  );
}

function PreviewPage({
  data,
  rows,
  pageNumber,
  pageCount,
}: {
  data: NoticeBoardPdfData;
  rows: TabulationRow[];
  pageNumber: number;
  pageCount: number;
}) {
  const subjects = data.tabulation.subjects;
  const compact = subjects.length > 7;
  const published = data.publishedDate ? String(data.publishedDate).slice(0, 10) : '-';
  const address = schoolAddress(data);

  return (
    <div className="mx-auto w-full max-w-[1122px]">
      <div
        className="relative flex w-full flex-col overflow-hidden bg-white shadow-[0_1px_2px_rgba(15,23,42,0.08),0_8px_24px_rgba(15,23,42,0.08)]"
        style={{ aspectRatio: '297 / 210', border: '1px solid #CBD5E1' }}
      >
        {/* Brand header */}
        <div className="border-b-[3px] px-8 pt-6 pb-4" style={{ borderColor: ACCENT, background: `linear-gradient(180deg, ${SOFT} 0%, #FFFFFF 100%)` }}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              {data.school.logoUrl ? (
                <img src={data.school.logoUrl} alt="" className="h-14 w-14 shrink-0 rounded-md border border-[#D1FAE5] bg-white object-contain p-1" />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-[#A7F3D0] text-lg font-black" style={{ color: ACCENT, backgroundColor: SOFT }}>
                  {(data.school.name || 'S').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: ACCENT }}>
                  {data.school.branchName || 'School'}
                </p>
                <h3 className="mt-0.5 text-[22px] font-black uppercase leading-tight tracking-wide text-[#0F172A]">
                  {data.school.name}
                </h3>
                {data.school.motto ? <p className="mt-1 text-[11px] italic text-[#475569]">{data.school.motto}</p> : null}
                {address ? <p className="mt-1 text-[10px] leading-relaxed text-[#64748B]">{address}</p> : null}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge label="Run by" value={data.school.trustName} />
                  <Badge label="Board" value={data.school.affiliatedBoard} />
                  <Badge label="Reg. no." value={data.school.registrationNumber} />
                  <Badge label="UDISE" value={data.school.udiseCode} />
                </div>
              </div>
            </div>
            <div className="hidden shrink-0 text-right sm:block">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">Published result</p>
              <p className="mt-1 text-xs font-bold text-[#0F172A]">Version {data.publicationVersion}</p>
              <p className="mt-0.5 text-[10px] text-[#64748B]">Issued {published}</p>
            </div>
          </div>
        </div>

        {/* Title band */}
        <div className="mx-8 mt-4 rounded-md px-4 py-3 text-center" style={{ backgroundColor: SOFT, border: '1px solid #A7F3D0' }}>
          <p className="text-[18px] font-black uppercase tracking-wide" style={{ color: ACCENT }}>
            {data.examinationName} - {data.className}
          </p>
          <p className="mt-1 inline-block rounded-full px-3 py-0.5 text-[10px] font-semibold text-[#334155]" style={{ backgroundColor: '#FFFFFF', border: '1px solid #D1FAE5' }}>
            Academic Year {data.academicYearName || '-'} &bull; Published Result Notice Board
          </p>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-x-auto overflow-y-hidden px-8 pb-20 pt-3">
          <table className="w-full border-collapse text-left" style={{ fontSize: compact ? 9.5 : 10.5 }}>
            <thead>
              <tr style={{ backgroundColor: ACCENT, color: '#FFFFFF' }}>
                <th className="whitespace-nowrap border border-[#0B5F56] px-2 py-2 text-center font-bold">ROLL</th>
                <th className="whitespace-nowrap border border-[#0B5F56] px-2 py-2 text-left font-bold">STUDENT NAME</th>
                {subjects.map((subject) => (
                  <th key={subject.id} className="whitespace-nowrap border border-[#0B5F56] px-1.5 py-2 text-center font-bold" title={subject.name}>
                    {subjectHeader(subject, compact)}
                  </th>
                ))}
                <th className="whitespace-nowrap border border-[#0B5F56] px-2 py-2 text-center font-bold">TOTAL</th>
                <th className="whitespace-nowrap border border-[#0B5F56] px-2 py-2 text-center font-bold">%</th>
                <th className="whitespace-nowrap border border-[#0B5F56] px-2 py-2 text-center font-bold">RANK</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={subjects.length + 5} className="border border-[#CBD5E1] px-3 py-8 text-center text-sm text-[#64748B]">
                    No students in the published result for this class.
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={row.studentId} style={{ backgroundColor: index % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                    <td className="whitespace-nowrap border border-[#CBD5E1] px-2 py-[6px] text-center font-mono font-bold text-[#0F172A]">
                      {row.rollNumber}
                    </td>
                    <td className="whitespace-nowrap border border-[#CBD5E1] px-2 py-[6px] font-semibold text-[#0F172A]">
                      {row.studentName}
                    </td>
                    {subjects.map((subject) => {
                      const mark = formatMark(row, subject.id);
                      return (
                        <td
                          key={subject.id}
                          className={`whitespace-nowrap border border-[#CBD5E1] px-1.5 py-[6px] text-center font-mono ${
                            mark.absent ? 'font-bold text-[#B45309]' : mark.muted ? 'text-[#94A3B8]' : 'font-bold text-[#0F172A]'
                          }`}
                        >
                          {mark.text}
                        </td>
                      );
                    })}
                    <td className="whitespace-nowrap border border-[#CBD5E1] px-2 py-[6px] text-center font-mono">
                      <span className="font-bold text-[#0F172A]">{numberValue(row.totalObtained)}</span>
                      <span className="text-[#94A3B8]">/{numberValue(row.totalFull)}</span>
                    </td>
                    <td className="whitespace-nowrap border border-[#CBD5E1] px-2 py-[6px] text-center font-mono font-bold" style={{ color: ACCENT }}>
                      {numberValue(row.percentage).toFixed(2)}%
                    </td>
                    <td className="whitespace-nowrap border border-[#CBD5E1] px-2 py-[6px] text-center font-mono font-bold" style={{ color: ACCENT }}>
                      {row.rank ? `#${row.rank}` : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="absolute inset-x-0 bottom-0 border-t border-[#CBD5E1] px-8 py-4">
          <div className="flex items-end justify-between gap-4">
            <div className="min-w-0 text-[10px] leading-relaxed text-[#64748B]">
              <p>Published snapshot &bull; Version {data.publicationVersion} &bull; Issued {published}</p>
              <p>
                Notice board display: {data.className} &bull; {data.examinationName} &bull; {data.academicYearName} &nbsp;|&nbsp; Page {pageNumber} of {pageCount}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="mb-2 text-[10px] font-bold text-[#334155]">Principal / Authorised Officer</p>
              <div className="ml-auto mb-1 h-px-0 w-40 border-b border-[#64748B]" />
              <p className="text-[9px] text-[#64748B]">Verify against the published result before display.</p>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-1 text-center text-[10px] font-medium text-[#94A3B8]">A4 landscape preview — page {pageNumber} of {pageCount}</p>
    </div>
  );
}

export function NoticeBoardResultModal({
  open,
  loading,
  pdfBusy,
  pdfProgress,
  error,
  data,
  onClose,
  onRetry,
  onDownload,
  onOpenPdf,
}: NoticeBoardResultModalProps) {
  const subjects = data?.tabulation.subjects ?? [];
  const rows = sortRows(data?.tabulation.rows ?? []);
  const pages = chunkRows(rows, rowsPerPage(subjects.length));

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<FileText className="h-5 w-5" />}
      title="Notice board result sheet"
      description="A4 landscape layout preview, matching the generated PDF pages."
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            variant="secondary"
            onClick={onOpenPdf}
            disabled={!data || pdfBusy}
            loading={pdfBusy}
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open PDF
          </Button>
          <Button onClick={onDownload} disabled={!data || pdfBusy} loading={pdfBusy}>
            <Download className="h-3.5 w-3.5" /> Download PDF
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {loading && <LoadingState label="Loading published result." />}
        {pdfBusy ? (
          <InlineProgress
            percent={pdfProgress}
            label={
              pdfProgress < 40
                ? 'Preparing the school header and verification QR.'
                : 'Building the A4 landscape pages.'
            }
          />
        ) : null}
        {!loading && Boolean(error) && (
          <ErrorBanner
            error={error}
            title="Published result is not available"
            onRetry={onRetry}
          />
        )}

        {!loading && !error && data && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="info">{rows.length} students</Pill>
              <Pill tone="neutral">{subjects.length} subjects</Pill>
              <Pill tone="neutral">{pages.length} page{pages.length === 1 ? '' : 's'}</Pill>
              <span className="text-[11px] text-[#64748B]">
                Published {data.publishedDate?.slice(0, 10) ?? 'date not recorded'}
              </span>
            </div>

            <div className="max-h-[72vh] overflow-auto rounded-xl bg-[#E2E8F0] p-3 sm:p-4">
              <div className="space-y-5">
                {pages.map((pageRows, index) => (
                  <PreviewPage
                    key={`page-${index}`}
                    data={data}
                    rows={pageRows}
                    pageNumber={index + 1}
                    pageCount={pages.length}
                  />
                ))}
              </div>
            </div>

            <p className="text-[11px] leading-relaxed text-[#64748B]">
              Preview matches the A4 landscape PDF page layout (school header, title band, table, and footer repeated per page).
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}
