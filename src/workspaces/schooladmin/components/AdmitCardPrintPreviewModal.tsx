import { lazy, Suspense, useState } from 'react';
import { Download, IdCard, Printer } from 'lucide-react';
import { Button } from '../../../components/ui/Button.js';
import { ErrorBanner, LoadingState } from '../../../components/ui/Feedback.js';
import { Modal } from '../../../components/ui/Modal.js';
import { TaskProgressLoader } from '../../../components/ui/TaskProgressLoader.js';
import type { AdmitCardBundle, AdmitCardStudent } from '../../../types/domain.js';

const AdmitCardPdfPreview = lazy(async () => {
  const module = await import('../../../services/pdf/admit-card-pdf.service.js');
  return { default: module.AdmitCardPdfPreview };
});

export interface AdmitCardPrintPreviewModalProps {
  open: boolean;
  onClose: () => void;
  bundle: AdmitCardBundle;
  student: AdmitCardStudent;
}

export function AdmitCardPrintPreviewModal({
  open,
  onClose,
  bundle,
  student,
}: AdmitCardPrintPreviewModalProps) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const data = { bundle, student };

  const handlePrint = async () => {
    setError(null);
    setBusy(true);
    setProgress(0);
    const target = window.open('', '_blank');
    try {
      const service = await import('../../../services/pdf/admit-card-pdf.service.js');
      await service.openAdmitCardPdf(data, target, setProgress);
    } catch (cause) {
      target?.close();
      setError(cause);
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async () => {
    setError(null);
    setBusy(true);
    setProgress(0);
    try {
      const service = await import('../../../services/pdf/admit-card-pdf.service.js');
      await service.downloadAdmitCardPdf(data, setProgress);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TaskProgressLoader
        open={busy}
        percent={progress}
        title="Preparing your admit card"
        label={
          progress < 40 ? 'Generating the candidate verification QR…' : 'Building the A4 PDF…'
        }
        detail={`${student.fullName} · Roll ${student.rollNumber ?? '—'}`}
      />
      <Modal
      open={open}
      onClose={onClose}
      title="Admit Card Preview"
      description={`${student.fullName} · Roll ${student.rollNumber ?? '—'} · A4 portrait`}
      icon={<IdCard className="h-5 w-5" />}
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button variant="secondary" loading={busy} onClick={() => void handlePrint()}>
            <Printer className="h-4 w-4" /> Print
          </Button>
          <Button loading={busy} onClick={() => void handleDownload()}>
            <Download className="h-4 w-4" /> Download PDF
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {error ? <ErrorBanner error={error} title="Could not prepare the admit card" /> : null}
        <p className="text-[11px] text-[#64748B]">
          This is the exact PDF that will be printed or downloaded — one A4 page with the schedule,
          instructions and verification QR.
        </p>
        <Suspense fallback={<LoadingState label="Preparing A4 preview…" />}>
          <AdmitCardPdfPreview data={data} />
        </Suspense>
      </div>
      </Modal>
    </>
  );
}

export default AdmitCardPrintPreviewModal;
