import { useEffect, useMemo, useState } from 'react';
import { Download, IdCard, Printer } from 'lucide-react';
import { Button } from '../../../components/ui/Button.js';
import { ErrorBanner } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { InlineProgress, TaskProgressLoader } from '../../../components/ui/TaskProgressLoader.js';
import type { AdmitCardBundle } from '../../../types/domain.js';

export interface AdmitPrintAllPreviewModalProps {
  open: boolean;
  onClose: () => void;
  bundle: AdmitCardBundle;
}

export function AdmitPrintAllPreviewModal({
  open,
  onClose,
  bundle,
}: AdmitPrintAllPreviewModalProps) {
  const [error, setError] = useState<unknown>(null);
  const [previewError, setPreviewError] = useState<unknown>(null);
  const [pageImages, setPageImages] = useState<string[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [progress, setProgress] = useState(0);
  const [action, setAction] = useState<'print' | 'download' | null>(null);
  const [actionProgress, setActionProgress] = useState(0);
  const items = useMemo(
    () => bundle.students.map((student) => ({ bundle, student })),
    [bundle],
  );
  const busy = action !== null;

  /** Build the real print PDF once, then show each A4 page as an image (no viewer container). */
  useEffect(() => {
    if (!open || items.length === 0) return;
    let active = true;
    setPreviewError(null);
    setPageImages([]);
    setLoadingPages(true);
    setProgress(0);
    const report = (percent: number) => {
      if (active) setProgress(percent);
    };

    void (async () => {
      const service = await import('../../../services/pdf/admit-card-pdf.service.js');
      const renderer = await import('../../../services/pdf/pdf-page-images.js');
      const blob = await service.generateAllAdmitCardsPdfBlob(items, report);
      const images = await renderer.pdfBlobToPageDataUrls(blob, 1.5, (percent) =>
        report(70 + Math.round(percent * 0.3)),
      );
      if (active) {
        setPageImages(images);
        setProgress(100);
      }
    })()
      .catch((cause: unknown) => {
        if (active) setPreviewError(cause);
      })
      .finally(() => {
        if (active) setLoadingPages(false);
      });

    return () => {
      active = false;
    };
  }, [open, items]);

  const progressLabel =
    progress < 60
      ? 'Generating candidate QR codes…'
      : progress < 70
        ? 'Building the combined PDF…'
        : progress < 100
          ? 'Rendering A4 pages…'
          : 'Ready';

  const startAction = (kind: 'print' | 'download') => {
    setError(null);
    setAction(kind);
    setActionProgress(0);
  };

  const handlePrint = async () => {
    const target = window.open('', '_blank');
    startAction('print');
    try {
      const service = await import('../../../services/pdf/admit-card-pdf.service.js');
      const report = (percent: number) =>
        setActionProgress(
          Math.round((percent / service.ALL_ADMIT_CARDS_PDF_PROGRESS_TOTAL) * 100),
        );
      await service.openAllAdmitCardsPdf(items, target, report);
      setActionProgress(100);
    } catch (cause) {
      target?.close();
      setError(cause);
    } finally {
      setAction(null);
    }
  };

  const handleDownload = async () => {
    startAction('download');
    try {
      const service = await import('../../../services/pdf/admit-card-pdf.service.js');
      const report = (percent: number) =>
        setActionProgress(
          Math.round((percent / service.ALL_ADMIT_CARDS_PDF_PROGRESS_TOTAL) * 100),
        );
      await service.downloadAllAdmitCardsPdf(items, report);
      setActionProgress(100);
    } catch (cause) {
      setError(cause);
    } finally {
      setAction(null);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="All Admit Cards"
        description={`${bundle.students.length} A4 cards for ${bundle.class.className} · ${bundle.examination.name}`}
        icon={<IdCard className="h-5 w-5" />}
        size="wide"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button variant="secondary" loading={busy} onClick={() => void handlePrint()}>
              <Printer className="h-4 w-4" /> Open PDF for printing
            </Button>
            <Button loading={busy} onClick={() => void handleDownload()}>
              <Download className="h-4 w-4" /> Download all PDF
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {error ? <ErrorBanner error={error} title="Could not prepare the admit cards" /> : null}
          {previewError ? (
            <ErrorBanner error={previewError} title="Could not render the admit card pages" />
          ) : null}
          <p className="text-[11px] text-[#64748B]">
            These are the actual printable A4 admit pages, rendered from the same PDF used for
            printing — one page per student, each with that candidate’s real QR code and own subject
            schedule.
          </p>
          {loadingPages ? (
            <InlineProgress
              percent={progress}
              label={progressLabel}
              detail={`Preparing all ${items.length} A4 admit pages from the printable PDF.`}
            />
          ) : null}
          {!loadingPages && pageImages.length > 0 ? (
            <div className="space-y-6">
              {pageImages.map((src, index) => {
                const item = items[index];
                return (
                  <div key={item?.student.id ?? index} className="space-y-1.5">
                    <p className="text-[10px] font-semibold text-[#64748B]">
                      A4 page {index + 1} of {pageImages.length} · {item?.student.fullName ?? '—'} ·
                      Roll {item?.student.rollNumber ?? '—'}
                    </p>
                    <div className="overflow-hidden rounded-xl bg-[#F1F5F9] p-2 sm:p-3">
                      <img
                        src={src}
                        alt={`Printable A4 admit card page for ${item?.student.fullName ?? `student ${index + 1}`}`}
                        className="mx-auto w-full max-w-[794px] bg-white shadow-sm ring-1 ring-[#CBD5E1]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      </Modal>

      <TaskProgressLoader
        open={action !== null}
        percent={actionProgress}
        title={action === 'print' ? 'Preparing print PDF' : 'Downloading all admit cards'}
        label={
          actionProgress < 86
            ? 'Generating candidate QR codes…'
            : 'Building the combined PDF…'
        }
        detail={`${items.length} A4 admit cards · ${bundle.examination.name}`}
        message="Keep this window open while every candidate page is prepared."
      />
    </>
  );
}

export default AdmitPrintAllPreviewModal;
