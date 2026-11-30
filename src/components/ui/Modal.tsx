import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { scaleIn } from '../motion/animations.js';

export type ModalSize = 'sm' | 'md' | 'lg' | 'wide' | 'xl' | 'full';

export interface ModalProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
  compact?: boolean;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-2xl',
  lg: 'max-w-4xl',
  wide: 'max-w-6xl',
  xl: 'max-w-6xl',
  full: 'max-w-full',
};

/** Only the topmost open dialog responds to Escape, so stacked modals close one at a time. */
const modalStack: Array<() => void> = [];

export function Modal({
  open,
  title,
  description,
  icon,
  onClose,
  children,
  footer,
  size = 'md',
  compact = false,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const close = () => onClose();
    modalStack.push(close);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && modalStack[modalStack.length - 1] === close) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      const index = modalStack.indexOf(close);
      if (index >= 0) modalStack.splice(index, 1);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="modal-backdrop"
          className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-md sm:items-center sm:p-5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
        >
          <button
            type="button"
            aria-label="Close dialog"
            className="absolute inset-0 cursor-default"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            variants={scaleIn}
            initial="initial"
            animate="animate"
            exit="exit"
            className={`relative flex w-full ${SIZE_CLASSES[size]} flex-col overflow-hidden rounded-t-2xl border border-white/80 bg-white shadow-[0_28px_90px_-20px_rgba(15,23,42,0.45)] ring-1 ring-slate-900/5 sm:rounded-3xl ${
              compact ? 'max-h-[96dvh] sm:max-h-[94dvh]' : 'max-h-[94dvh] sm:max-h-[92dvh]'
            }`}
          >
            <div
              className={`relative flex items-start justify-between gap-2 border-b border-[#EEF2F6] bg-gradient-to-br from-white via-white to-teal-50/60 sm:gap-4 ${
                compact ? 'px-4 py-2.5 sm:px-5 sm:py-3.5' : 'px-4 py-3 sm:px-7 sm:py-6'
              }`}
            >
              <div className={`flex min-w-0 items-start ${compact ? 'gap-2 sm:gap-2.5' : 'gap-2.5 sm:gap-3.5'}`}>
                {icon && (
                  <span
                    className={`flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-[#0F766E] text-white shadow-lg shadow-teal-900/15 ring-2 ring-white ${
                      compact ? 'h-8 w-8 sm:h-9 sm:w-9' : 'h-9 w-9 sm:h-11 sm:w-11 sm:rounded-2xl'
                    }`}
                  >
                    {icon}
                  </span>
                )}
                <div className="min-w-0">
                  <h2
                    className={`font-bold tracking-tight text-[#0F172A] ${
                      compact ? 'text-sm sm:text-lg' : 'text-base sm:text-xl'
                    }`}
                  >
                    {title}
                  </h2>
                  {description && (
                    <div
                      className={`leading-relaxed text-[#64748B] ${
                        compact ? 'mt-0.5 text-[10px] sm:text-xs' : 'mt-1 text-[11px] sm:mt-1.5 sm:text-sm'
                      } ${
                        typeof description === 'string' ? 'line-clamp-2 sm:line-clamp-none' : ''
                      }`}
                    >
                      {description}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 rounded-full p-1.5 text-[#64748B] transition-all hover:bg-slate-100 hover:text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 sm:p-2"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div
              className={`min-h-0 flex-1 overflow-y-auto ${
                compact ? 'px-3 py-2 sm:px-5 sm:py-3' : 'px-3 py-3 sm:px-7 sm:py-6'
              }`}
            >
              {children}
            </div>
            {footer && (
              <div
                className={`flex flex-col-reverse gap-2 border-t border-[#EEF2F6] bg-gradient-to-t from-[#F8FAFC] to-white sm:flex-row sm:justify-end sm:gap-2.5 ${
                  compact ? 'px-4 py-2.5 sm:px-5 sm:py-3' : 'px-4 py-3 sm:px-7 sm:py-4'
                }`}
              >
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
