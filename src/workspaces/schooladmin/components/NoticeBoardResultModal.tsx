import { Download, ExternalLink, FileText } from 'lucide-react';
import { Suspense, lazy } from 'react';
import { Button } from '../../../components/ui/Button.js';
import { ErrorBanner, LoadingState, Pill } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { noticeBoardRowsPerPage } from '../../../services/pdf/notice-board-layout.js';
import type { NoticeBoardPdfData } from '../../../services/notice-board-pdf.service.js';

const NoticeBoardPdfPreview = lazy(async () => {
  const module = await import('../../../services/notice-board-pdf.service.js');
  return { default: module.NoticeBoardPdfPreview };
});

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
  error,
  data,
  onClose,
  onRetry,
  onDownload,
  onOpenPdf,
}: NoticeBoardResultModalProps) {
  const rows = data?.tabulation.rows ?? [];
  const subjects = data?.tabulation.subjects ?? [];
  const studentsPerPage = noticeBoardRowsPerPage(subjects.length);
  const pageCount = rows.length > 0 ? Math.ceil(rows.length / studentsPerPage) : 1;

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<FileText className="h-5 w-5" />}
      title="Notice board result sheet"
      description="A4 landscape print preview generated from the published snapshot. The same document is used for print and download."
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

            <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
              <Pill tone="info">{rows.length} students</Pill>
              <Pill tone="neutral">{subjects.length} subjects</Pill>
              <Pill tone="neutral">{studentsPerPage} students/page</Pill>
              <Pill tone="neutral">{pageCount} pages</Pill>
              <span className="text-[11px] font-medium text-[#64748B]">
                A4 landscape · same layout as printed pages
              </span>
            </div>

            <Suspense fallback={<LoadingState label="Preparing A4 preview." />}>
              <NoticeBoardPdfPreview data={data} />
            </Suspense>

            <p className="text-[11px] leading-relaxed text-[#64748B]">
              The preview, PDF and print output use the same document. Only the selected class’s students are included.
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}
