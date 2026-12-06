import React from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { BrandLogo, BrandMark } from '../brand/BrandLogo.js';
import { EASE_OUT } from '../motion/animations.js';

export interface AppLoaderProps {
  title?: string;
  message?: string;
  /** Optional secondary line, used for slow-network or retry hints. */
  detail?: string;
}

/**
 * Full-screen branded boot loader. Shown while the HttpOnly refresh session is
 * exchanged for an access token, so a slow start still feels intentional.
 */
export const AppLoader: React.FC<AppLoaderProps> = ({
  title = 'Restoring your session',
  message = 'Reconnecting you to your workspace securely.',
  detail,
}) => (
  <div
    className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#F4F7F6] px-4 py-10"
    role="status"
    aria-live="polite"
    aria-busy="true"
  >
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage:
          'radial-gradient(ellipse at 20% 10%, rgba(20,184,166,0.14), transparent 55%), radial-gradient(ellipse at 85% 90%, rgba(15,118,110,0.10), transparent 55%)',
      }}
    />
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-40"
      style={{
        backgroundImage: 'radial-gradient(circle, rgba(15,118,110,0.12) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}
    />
    <div
      aria-hidden
      className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-teal-200/30 blur-3xl"
    />
    <div
      aria-hidden
      className="pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-emerald-200/25 blur-3xl"
    />

    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, ease: EASE_OUT }}
      className="relative w-full max-w-[360px]"
    >
      <div className="rounded-[1.75rem] border border-white/90 bg-white/90 px-6 py-7 text-center shadow-[0_30px_80px_-36px_rgba(15,23,42,0.35)] ring-1 ring-[#E2E8F0]/80 backdrop-blur sm:px-8 sm:py-9">
        <div className="flex justify-center">
          <BrandLogo size="md" />
        </div>

        <div className="mt-6 flex justify-center">
          <span className="relative flex h-14 w-14 items-center justify-center" aria-hidden="true">
            <motion.span
              className="absolute inset-0 rounded-full border-[3px] border-teal-100/80 border-r-[#14B8A6] border-t-[#0F766E]"
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 1.05, ease: 'linear' }}
            />
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-900/5">
              <BrandMark className="h-6 w-6" alt="" />
            </span>
          </span>
        </div>

        <h1 className="mt-4 text-base font-bold tracking-tight text-[#0F172A] sm:text-lg">
          {title}
        </h1>
        <p className="mx-auto mt-1 max-w-[16rem] text-[12.5px] leading-relaxed text-[#64748B] sm:text-sm">
          {message}
        </p>
        {detail ? <p className="mt-1.5 text-[11px] text-[#94A3B8]">{detail}</p> : null}

        <div className="mx-auto mt-5 h-1.5 w-full max-w-[190px] overflow-hidden rounded-full bg-teal-50 ring-1 ring-inset ring-teal-100/80">
          <motion.span
            className="block h-full w-1/2 rounded-full bg-gradient-to-r from-[#0284C7] to-[#0F766E]"
            animate={{ x: ['-120%', '240%'] }}
            transition={{ repeat: Infinity, duration: 1.35, ease: 'easeInOut' }}
          />
        </div>

        <p className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-teal-100 bg-teal-50/70 px-2.5 py-1 text-[10px] font-semibold text-[#0F766E]">
          <ShieldCheck className="h-3 w-3" />
          Secure session restore
        </p>
      </div>
    </motion.div>
  </div>
);

/** Lighter fallback for lazy-loaded routes so navigation never shows a blank panel. */
export const RouteLoader: React.FC<{ label?: string }> = ({ label = 'Loading…' }) => (
  <div
    className="flex min-h-[55vh] items-center justify-center px-4"
    role="status"
    aria-live="polite"
  >
    <div className="flex flex-col items-center gap-3.5 text-center">
      <span className="relative flex h-12 w-12 items-center justify-center" aria-hidden="true">
        <motion.span
          className="absolute inset-0 rounded-full border-2 border-teal-100/80 border-t-[#0F766E]"
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 0.9, ease: 'linear' }}
        />
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-slate-900/5">
          <BrandMark className="h-5 w-5" alt="" />
        </span>
      </span>
      <div>
        <p className="text-sm font-semibold text-[#334155]">{label}</p>
        <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#94A3B8]">
          MarksMint
        </p>
      </div>
    </div>
  </div>
);
