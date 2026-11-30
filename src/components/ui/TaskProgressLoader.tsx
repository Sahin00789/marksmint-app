import React, { useId } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Spinner } from '../motion/Spinner.js';

export interface TaskProgressLoaderProps {
  open: boolean;
  /** Overall completion, 0–100. */
  percent: number;
  title?: string;
  /** Current phase, e.g. "Generating QR codes…". */
  label?: string;
  message?: string;
  /** Optional context such as the number of pages being prepared. */
  detail?: string;
}

const RING_RADIUS = 46;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

function safePercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Blocking loader for long PDF / QR jobs. Unlike FullPageLoader it shows a
 * determinate percentage so users can tell that work is progressing rather
 * than that the tab has frozen.
 */
export const TaskProgressLoader: React.FC<TaskProgressLoaderProps> = ({
  open,
  percent,
  title = 'Preparing your PDF',
  label,
  message = 'Generating the printable document. Keep this window open while we finish.',
  detail,
}) => {
  const value = safePercent(percent);
  const gradientId = `task-progress-gradient-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="task-progress-loader"
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/70 p-5 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="dialog"
          aria-modal="true"
          aria-live="polite"
          aria-label={`${title} ${value}%`}
        >
          <motion.div
            className="flex w-full max-w-sm flex-col items-center gap-5 rounded-3xl border border-white/80 bg-white px-7 py-8 text-center shadow-[0_32px_100px_-24px_rgba(15,23,42,0.7)] ring-1 ring-slate-900/5"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <div className="relative h-28 w-28">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
                <circle
                  cx="56"
                  cy="56"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="8"
                />
                <motion.circle
                  cx="56"
                  cy="56"
                  r={RING_RADIUS}
                  fill="none"
                  stroke={`url(#${gradientId})`}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={RING_LENGTH}
                  initial={false}
                  animate={{ strokeDashoffset: RING_LENGTH * (1 - value / 100) }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                />
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#0284C7" />
                    <stop offset="100%" stopColor="#0F766E" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-2xl font-black tabular-nums text-[#0F766E]">
                  {value}%
                </span>
                {value < 100 ? (
                  <Spinner className="mt-1 h-3.5 w-3.5 text-[#0284C7]" />
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg font-bold tracking-tight text-[#0F172A]">{title}</h2>
              {label ? (
                <p className="text-xs font-bold text-[#0F766E]" role="status">
                  {label}
                </p>
              ) : null}
              <p className="text-sm leading-relaxed text-[#64748B]">{message}</p>
              {detail ? <p className="text-[11px] text-[#94A3B8]">{detail}</p> : null}
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[#0284C7] to-[#0F766E]"
                initial={false}
                animate={{ width: `${value}%` }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
              />
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
};

export interface InlineProgressProps {
  percent: number;
  label?: string;
  detail?: string;
}

/** Compact version for progress shown inside an already-open dialog. */
export const InlineProgress: React.FC<InlineProgressProps> = ({ percent, label, detail }) => {
  const value = safePercent(percent);
  return (
    <div
      className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[#334155]">
        <span>{label ?? 'Preparing your PDF…'}</span>
        <span className="font-mono font-black tabular-nums text-[#0F766E]">{value}%</span>
      </div>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-[#0284C7] to-[#0F766E]"
          initial={false}
          animate={{ width: `${value}%` }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        />
      </div>
      {detail ? <p className="mt-1.5 text-[10px] text-[#64748B]">{detail}</p> : null}
    </div>
  );
};
