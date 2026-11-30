import React, { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { Compass, Info, type LucideIcon } from 'lucide-react';
import { Button } from './Button.js';
import { Modal } from './Modal.js';

export interface FlowStep {
  label: string;
  detail: string;
}

export interface FlowGuideProps {
  steps: FlowStep[];
  title?: string;
  note?: string;
  icon?: LucideIcon;
  className?: string;
}

/**
 * A small, always-visible info pill that opens the real sequence of actions
 * for the current dashboard screen in a modal. The pill is portalled to the
 * body so it stays in the viewport corner while the page canvas scrolls.
 */
export const FlowGuide: React.FC<FlowGuideProps> = ({
  steps,
  title = 'How this works',
  note,
  icon: Icon = Compass,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      {createPortal(
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Open ${title} guide`}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={`fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-[#99D6CC] bg-white/95 px-3 py-2 text-[11px] font-bold text-[#0F766E] shadow-[0_12px_30px_-12px_rgba(15,118,110,0.65)] backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-[#E9F7F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4BF] focus-visible:ring-offset-2 lg:bottom-6 lg:right-6 print:hidden ${className}`}
        >
          <Info className="h-3.5 w-3.5" />
          <span>Guide</span>
        </button>,
        document.body,
      )}

      <Modal
        open={open}
        title={title}
        description="The steps behind this screen, in order"
        icon={<Icon className="h-5 w-5" />}
        onClose={close}
        size="md"
        footer={
          <Button size="sm" onClick={close}>
            Got it
          </Button>
        }
      >
        <ol className="grid gap-3 sm:grid-cols-2">
          {steps.map((step, index) => (
            <li
              key={`${step.label}-${index}`}
              className="flex gap-3 rounded-2xl border border-[#E2EAE8] bg-[#F8FAFC] px-4 py-3.5"
            >
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0F766E] text-[10px] font-bold tabular-nums text-white">
                {index + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-bold text-[#0F172A]">{step.label}</span>
                <span className="mt-1 block text-[12px] leading-6 text-[#64748B]">{step.detail}</span>
              </span>
            </li>
          ))}
        </ol>
        {note && (
          <p className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#CBEAE3] bg-[#E9F7F3]/70 px-4 py-3 text-[12px] leading-6 text-[#115E59]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
            <span>{note}</span>
          </p>
        )}
      </Modal>
    </>
  );
};
