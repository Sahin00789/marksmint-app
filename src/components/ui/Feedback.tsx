import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, type LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { apiErrorDetails, apiErrorMessage } from '../../utils/api-error.js';
import { fadeUp, scaleIn } from '../motion/animations.js';
import { Spinner } from '../motion/Spinner.js';

export function ErrorBanner({
  error,
  title = 'Could not complete the request',
  onRetry,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
}) {
  if (!error) return null;
  const details = apiErrorDetails(error);
  return (
    <motion.div
      variants={scaleIn}
      initial="initial"
      animate="animate"
      className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-rose-900"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold">{title}</p>
          <p className="mt-0.5 text-xs text-rose-800">{apiErrorMessage(error)}</p>
          {details.length > 0 && (
            <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-[11px] text-rose-700">
              {details.map((detail, index) => (
                <li key={`${detail.path ?? 'field'}-${index}`}>
                  {detail.path ? `${detail.path}: ` : ''}
                  {detail.message}
                </li>
              ))}
            </ul>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 text-[11px] font-bold text-rose-800 underline underline-offset-2"
            >
              Try again
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <motion.div
      variants={fadeUp}
      initial="initial"
      animate="animate"
      className="flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-10 text-sm text-[#64748B]"
    >
      <Spinner className="h-4 w-4 text-[#0F766E]" />
      <span>{label}</span>
    </motion.div>
  );
}

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
  compact = false,
}: {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  action?: ReactNode;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <motion.div
        variants={fadeUp}
        initial="initial"
        animate="animate"
        className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5 text-left"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#64748B] ring-1 ring-[#E2E8F0]">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h3 className="text-xs font-bold text-[#0F172A]">{title}</h3>
          {description && <p className="mt-0.5 text-[11px] leading-5 text-[#64748B]">{description}</p>}
          {action && <div className="mt-2">{action}</div>}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={fadeUp}
      initial="initial"
      animate="animate"
      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white px-6 py-12 text-center"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#64748B]">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-bold text-[#0F172A]">{title}</h3>
      {description && <p className="mt-1 max-w-md text-xs text-[#64748B]">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </motion.div>
  );
}

export type PillTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'purple';

const PILL_TONES: Record<PillTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-rose-50 text-rose-700 border-rose-200',
  info: 'bg-sky-50 text-sky-700 border-sky-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
};

export function Pill({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: PillTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${PILL_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
