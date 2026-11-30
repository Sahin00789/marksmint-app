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

const numberValue = (value: number | string | null | undefined): number => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

function formatMark(row: TabulationRow, subjectId: string): { text: string; muted?: boolean; absent?: boolean } {
  const mark = row.subjects[subjectId];
  if (!mark) return { text: '-', muted: true };
  if (mark.outcome === 'ABSENT') return { text: 'AB', absent: true };
  if (mark.outcome === 'EXEMPT') return { text: 'EX', muted: true };
  if (mark.obtained === null || mark.obtained === undefined) return { text: '-', muted: true };
  return { text: String(numberValue(mark.obtained)) };
}

function ContextTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-gradient-to-b from-white to-[#F8FAFC] px-3 py-2.5 shadow-xs">
      <p className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">{label}</p>
      <p className="mt-1 truncate text-xs font-bold text-[#0F172A]" title={value}>
        {value}
      </p>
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
  const rows = data?.tabulation.rows ?? [];
  const compact = subjects.length > 7;
  const subjectLabel = (subject: { name: string; code?: string | null }) => {
    const code = typeof subject.code === 'string' ? subject.code.trim() : '';
    if (compact && code) return code.toUpperCase();
    if (!compact) return subject.name;
    const words = subject.name.trim().split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      const initials = words.map((w) => w[0]).join('').toUpperCase();
      if (initials.length >= 2 && initials.length <= 5) return initials;
    }
    return subject.name.slice(0, 4).toUpperCase();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<FileText className="h-5 w-5" />}
      title="Notice board result sheet"
      description="A4 landscape pages generated from the published snapshot, with the school header repeated on every page."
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
        {loading && <LoadingState label="Loading published result…" />}
        {pdfBusy ? (
          <InlineProgress
            percent={pdfProgress}
            label={
              pdfProgress < 40
                ? 'Preparing the school header and verification QR…'
                : 'Building the A4 landscape pages…'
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
            <div className="grid gap-3 sm:grid-cols-4">
              <ContextTile label="Selected class" value={data.className} />
              <ContextTile label="Examination" value={data.examinationName} />
              <ContextTile label="Academic year" value={data.academicYearName} />
              <ContextTile label="Published version" value={`v${data.publicationVersion}`} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#0F172A]">Published snapshot</span>
              <Pill tone="info">{rows.length} students</Pill>
              <Pill tone="neutral">{subjects.length} subjects</Pill>
              <span className="text-[11px] text-[#64748B]">
                Published {data.publishedDate?.slice(0, 10) ?? 'date not recorded'}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
              <table className="min-w-full border-collapse text-left text-xs">
                <thead className="bg-[#0F766E] text-white">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-2.5 font-bold">Roll</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-bold">Student</th>
                    {subjects.map((subject) => (
                      <th
                        key={subject.id}
                        className={`whitespace-nowrap ${compact ? 'px-2 py-2 text-[11px]' : 'px-3 py-2.5'} text-center font-bold`}
                        title={subject.name}
                      >
                        {subjectLabel(subject)}
                      </th>
                    ))}
                    <th className="whitespace-nowrap px-3 py-2.5 text-center font-bold">Total</th>
                    <th className="whitespace-nowrap px-3 py-2.5 text-center font-bold">%</th>
                    <th className="whitespace-nowrap px-3 py-2.5 text-center font-bold">Rank</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F6]">
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={subjects.length + 5}
                        className="px-3 py-6 text-center text-sm text-[#64748B]"
                      >
                        No students in this published result.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => (
                      <tr key={row.studentId} className="hover:bg-[#F8FAFC]">
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono font-bold text-[#0F172A]">
                          {row.rollNumber}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-[#0F172A]">
                          {row.studentName}
                        </td>
                        {subjects.map((subject) => {
                          const mark = formatMark(row, subject.id);
                          return (
                            <td
                              key={subject.id}
                              className={`whitespace-nowrap ${compact ? 'px-2 py-2' : 'px-3 py-2.5'} text-center font-mono ${
                                mark.absent
                                  ? 'font-bold text-[#B91C1C]'
                                  : mark.muted
                                    ? 'text-[#94A3B8]'
                                    : 'font-bold text-[#0F172A]'
                              }`}
                            >
                              {mark.text}
                            </td>
                          );
                        })}
                        <td className="whitespace-nowrap px-3 py-2.5 text-center font-mono">
                          <span className="font-bold text-[#0F172A]">{numberValue(row.totalObtained)}</span>
                          <span className="text-[#94A3B8]">/{numberValue(row.totalFull)}</span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center font-mono font-bold text-[#0F766E]">
                          {numberValue(row.percentage).toFixed(2)}%
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center font-mono font-bold text-[#0F766E]">
                          {row.rank ? `#${row.rank}` : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] leading-relaxed text-[#64748B]">
              Marks, totals, percentages and ranks come from the immutable published result. The PDF
              repeats the school header and table heading on each A4 landscape page so every page can
              be displayed separately.
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}
