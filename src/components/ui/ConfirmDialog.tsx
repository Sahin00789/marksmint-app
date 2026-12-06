import { AlertTriangle, Trash2, type LucideIcon } from 'lucide-react';
import { Button } from './Button.js';
import { Modal } from './Modal.js';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  note?: string;
  error?: string | null;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  /** Override the default warning/trash icon for non-destructive confirmations. */
  icon?: LucideIcon;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Styled replacement for window.confirm, safe to stack above another modal. */
export function ConfirmDialog({
  open,
  title,
  message,
  note,
  error,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  icon,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const danger = tone === 'danger';
  const Icon = icon ?? (danger ? Trash2 : AlertTriangle);

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onCancel();
      }}
      title={title}
      icon={<Icon className="h-5 w-5" />}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-semibold leading-relaxed ${
            danger
              ? 'border-rose-200 bg-rose-50/80 text-rose-900'
              : 'border-teal-200 bg-teal-50/80 text-teal-900'
          }`}
        >
          {message}
        </div>
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}
        {note && (
          <p className="flex items-start gap-2 text-xs leading-relaxed text-[#64748B]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            {note}
          </p>
        )}
      </div>
    </Modal>
  );
}
