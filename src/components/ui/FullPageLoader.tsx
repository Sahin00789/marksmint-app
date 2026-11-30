import React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Spinner } from '../motion/Spinner.js';

export interface FullPageLoaderProps {
  open: boolean;
  title?: string;
  message?: string;
}

/** Blocking, page-wide loader dialog for operations the user must wait for. */
export const FullPageLoader: React.FC<FullPageLoaderProps> = ({
  open,
  title = 'Please wait',
  message = 'We are finishing your sign in. Do not close this page.',
}) =>
  createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="full-page-loader"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-5 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="dialog"
          aria-modal="true"
          aria-live="assertive"
          aria-label={title}
        >
          <motion.div
            className="flex w-full max-w-sm flex-col items-center gap-5 rounded-3xl border border-white/80 bg-white px-7 py-9 text-center shadow-[0_32px_100px_-24px_rgba(15,23,42,0.7)] ring-1 ring-slate-900/5"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <span className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-[#0F766E] text-white shadow-xl shadow-teal-900/25">
              <Spinner className="h-8 w-8 text-white" />
            </span>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold tracking-tight text-[#0F172A]">{title}</h2>
              <p className="text-sm leading-relaxed text-[#64748B]">{message}</p>
            </div>
            <div className="h-1 w-32 overflow-hidden rounded-full bg-teal-100">
              <motion.span
                className="block h-full w-1/3 rounded-full bg-[#0F766E]"
                animate={{ x: ['-100%', '300%'] }}
                transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
