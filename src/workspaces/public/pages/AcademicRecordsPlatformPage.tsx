import React from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  History,
  Info,
  ListChecks,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BrandMark } from '../../../components/brand/BrandLogo.js';
import { EASE_OUT } from '../../../components/motion/animations.js';
import {
  platformPage,
  type PlatformCard,
  type PlatformDeepDive,
  type PlatformLane,
} from '../data/platform-page.js';

const buttonClass =
  'group inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-[13px] font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4BF] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent sm:px-6 sm:py-3.5 sm:text-sm';

const shell = 'mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12';

const SmartLink: React.FC<{
  to: string;
  className: string;
  children: React.ReactNode;
}> = ({ to, className, children }) =>
  to.startsWith('#') ? (
    <a href={to} className={className}>
      {children}
    </a>
  ) : (
    <Link to={to} className={className}>
      {children}
    </Link>
  );

const Reveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className = '', delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 22 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: 0.55, ease: EASE_OUT, delay }}
    className={className}
  >
    {children}
  </motion.div>
);

const Eyebrow: React.FC<{ children: React.ReactNode; light?: boolean }> = ({
  children,
  light = false,
}) => (
  <span
    className={`inline-flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.24em] ${
      light ? 'text-teal-300' : 'text-[#0F766E]'
    }`}
  >
    <span
      aria-hidden
      className={`h-px w-6 ${light ? 'bg-teal-300/70' : 'bg-[#0F766E]/60'}`}
    />
    {children}
  </span>
);

const SectionTitle: React.FC<{
  eyebrow: string;
  title: string;
  description?: string;
  light?: boolean;
}> = ({ eyebrow, title, description, light = false }) => (
  <div className="max-w-3xl">
    <Eyebrow light={light}>{eyebrow}</Eyebrow>
    <h2
      className={`mt-5 text-balance text-3xl font-semibold leading-[1.15] tracking-[-0.035em] sm:text-4xl lg:text-[46px] ${
        light ? 'text-white' : 'text-[#0B1F24]'
      }`}
    >
      {title}
    </h2>
    {description && (
      <p
        className={`mt-5 max-w-2xl text-[15px] leading-8 ${
          light ? 'text-teal-100/70' : 'text-[#5B6B72]'
        }`}
      >
        {description}
      </p>
    )}
  </div>
);

const FeatureCard: React.FC<{
  item: PlatformCard;
  variant?: 'plain' | 'dark' | 'soft';
  className?: string;
}> = ({ item, variant = 'plain', className = '' }) => {
  const Icon = item.icon;
  const dark = variant === 'dark';

  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-[26px] border p-6 transition-all duration-300 hover:-translate-y-1 sm:p-7 ${
        dark
          ? 'border-[#0F766E]/40 bg-gradient-to-br from-[#0B3B37] via-[#0F5A52] to-[#0D9488] text-white shadow-[0_30px_70px_-40px_rgba(13,148,136,0.9)]'
          : variant === 'soft'
            ? 'border-[#D6E9E5] bg-gradient-to-br from-[#F0FAF7] to-white text-[#0B1F24] shadow-[0_20px_60px_-45px_rgba(15,118,110,0.7)]'
            : 'border-[#E2EAE8] bg-white text-[#0B1F24] shadow-[0_18px_50px_-45px_rgba(15,23,42,0.45)] hover:border-[#99D6CC] hover:shadow-[0_30px_70px_-45px_rgba(15,118,110,0.65)]'
      } ${className}`}
    >
      {!dark && (
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-teal-100/40 blur-3xl transition-opacity duration-300 group-hover:opacity-100 opacity-0"
        />
      )}
      <span
        className={`relative flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ${
          dark
            ? 'bg-white/15 text-teal-100 ring-white/20'
            : 'bg-[#E9F7F3] text-[#0F766E] ring-[#CBEAE3]'
        }`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <h3 className="relative mt-6 text-lg font-semibold tracking-[-0.02em] sm:text-xl">
        {item.title}
      </h3>
      <p
        className={`relative mt-3 text-[13px] leading-7 sm:text-sm ${
          dark ? 'text-teal-50/75' : 'text-[#64748B]'
        }`}
      >
        {item.description}
      </p>
      <span
        aria-hidden
        className={`relative mt-auto pt-6 text-teal-300/80 transition-transform duration-300 group-hover:translate-x-1 ${
          dark ? 'text-white/70' : ''
        }`}
      >
        <ArrowUpRight className="h-4 w-4" />
      </span>
    </article>
  );
};

const LaneCard: React.FC<{ lane: PlatformLane; dark?: boolean }> = ({ lane, dark = false }) => {
  const Icon = lane.icon;
  return (
    <article
      className={`h-full rounded-[26px] border p-6 sm:p-7 ${
        dark
          ? 'border-[#0F766E]/40 bg-gradient-to-br from-[#0B3B37] via-[#0F5A52] to-[#0D9488] text-white shadow-[0_30px_70px_-40px_rgba(13,148,136,0.9)]'
          : 'border-[#E2EAE8] bg-white text-[#0B1F24] shadow-[0_18px_50px_-45px_rgba(15,23,42,0.45)]'
      }`}
    >
      <div className="flex items-start gap-4">
        <span
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ${
            dark ? 'bg-white/15 text-teal-100 ring-white/20' : 'bg-[#E9F7F3] text-[#0F766E] ring-[#CBEAE3]'
          }`}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <h3 className="text-lg font-semibold tracking-[-0.02em] sm:text-xl">{lane.title}</h3>
          <p className={`mt-1 text-[11px] font-medium ${dark ? 'text-teal-100/65' : 'text-[#94A3B8]'}`}>
            {lane.subtitle}
          </p>
        </div>
      </div>
      <ul className="mt-6 space-y-3.5">
        {lane.points.map((point) => (
          <li
            key={point}
            className={`flex gap-3 text-[13px] leading-6 ${dark ? 'text-teal-50/80' : 'text-[#52656B]'}`}
          >
            <CheckCircle2
              className={`mt-1 h-4 w-4 shrink-0 ${dark ? 'text-teal-300' : 'text-[#0F766E]'}`}
            />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </article>
  );
};

const LifecycleRail: React.FC = () => (
  <div className="mt-8 rounded-[26px] border border-[#E2EAE8] bg-white p-5 sm:p-6">
    <div className="flex flex-wrap items-stretch gap-2 sm:flex-nowrap sm:gap-3">
      {platformPage.lifecycle.map((state, index) => (
        <React.Fragment key={state.label}>
          <div className="min-w-[150px] flex-1 rounded-2xl border border-[#E2EAE8] bg-[#F7F9F8] px-4 py-3">
            <p className="text-[10px] font-bold tracking-[0.16em] text-[#0F766E]">{state.label}</p>
            <p className="mt-1 text-[11px] leading-5 text-[#64748B]">{state.detail}</p>
          </div>
          {index < platformPage.lifecycle.length - 1 && (
            <ArrowRight className="hidden h-4 w-4 shrink-0 self-center text-[#94A3B8] sm:block" />
          )}
        </React.Fragment>
      ))}
    </div>
    <div className="mt-5 flex items-start gap-2.5 border-t border-[#E2EAE8] pt-4">
      <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
      <p className="text-[12px] leading-6 text-[#64748B]">{platformPage.lifecycleNote}</p>
    </div>
  </div>
);

const ReleasePipeline: React.FC = () => (
  <div className="mt-12">
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
      {platformPage.releaseStages.map((stage, index) => (
        <div
          key={stage.title}
          className="group relative rounded-[22px] border border-[#E2EAE8] bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#99D6CC] hover:shadow-[0_28px_65px_-45px_rgba(15,118,110,0.65)]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B1F24] text-[11px] font-bold tabular-nums text-white transition-colors group-hover:bg-[#0F766E]">
            0{index + 1}
          </span>
          <h3 className="mt-4 text-sm font-semibold tracking-[-0.01em] text-[#0B1F24]">{stage.title}</h3>
          <p className="mt-2 text-[12px] leading-6 text-[#64748B]">{stage.detail}</p>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#E9F7F3] px-2.5 py-1 text-[10px] font-semibold text-[#0F766E]">
            <BadgeCheck className="h-3 w-3" />
            {stage.artifact}
          </span>
        </div>
      ))}
    </div>
    <div className="mt-6 flex items-start gap-3 rounded-2xl border border-teal-300/20 bg-[#0B2E2A] px-5 py-4 text-white">
      <History className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" />
      <p className="text-[12px] leading-6 text-teal-50/80">{platformPage.releaseNote}</p>
    </div>
  </div>
);

const DeepDiveCard: React.FC<{ item: PlatformDeepDive; dark?: boolean }> = ({ item, dark = false }) => {
  const Icon = item.icon;
  return (
    <article
      className={`group flex h-full flex-col rounded-[26px] border p-6 transition-all duration-300 hover:-translate-y-1 sm:p-7 ${
        dark
          ? 'border-[#0F766E]/40 bg-gradient-to-br from-[#0B3B37] via-[#0F5A52] to-[#0D9488] text-white shadow-[0_30px_70px_-40px_rgba(13,148,136,0.9)]'
          : 'border-[#E2EAE8] bg-white text-[#0B1F24] shadow-[0_18px_50px_-45px_rgba(15,23,42,0.45)] hover:border-[#99D6CC]'
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex h-11 w-11 items-center justify-center rounded-2xl ring-1 ${
            dark ? 'bg-white/15 text-teal-100 ring-white/20' : 'bg-[#E9F7F3] text-[#0F766E] ring-[#CBEAE3]'
          }`}
        >
          <Icon className="h-5 w-5" />
        </span>
        <span className={`text-[10px] font-bold uppercase tracking-[0.18em] ${dark ? 'text-teal-300' : 'text-[#0F766E]'}`}>
          {item.eyebrow}
        </span>
      </div>
      <h3 className="mt-5 text-lg font-semibold tracking-[-0.025em] sm:text-xl">{item.title}</h3>
      <p className={`mt-2 text-[13px] leading-7 ${dark ? 'text-teal-50/75' : 'text-[#64748B]'}`}>
        {item.description}
      </p>
      <ul className="mt-5 space-y-2.5">
        {item.bullets.map((bullet) => (
          <li
            key={bullet}
            className={`flex gap-2.5 text-[12px] leading-6 ${dark ? 'text-teal-50/75' : 'text-[#52656B]'}`}
          >
            <ChevronRight className={`mt-1 h-3.5 w-3.5 shrink-0 ${dark ? 'text-teal-300' : 'text-[#0F766E]'}`} />
            <span>{bullet}</span>
          </li>
        ))}
      </ul>
      <p
        className={`mt-6 border-t pt-4 text-[11px] font-medium leading-6 ${
          dark ? 'border-white/15 text-teal-200/70' : 'border-[#E2EAE8] text-[#94A3B8]'
        }`}
      >
        {item.footnote}
      </p>
    </article>
  );
};

const sectionLinks = [
  { href: '#why', label: 'What it solves' },
  { href: '#features', label: 'Features' },
  { href: '#lifecycle', label: 'Marks lifecycle' },
  { href: '#release', label: 'Release pipeline' },
  { href: '#workflow', label: 'How it works' },
  { href: '#roles', label: 'How to use it' },
  { href: '#details', label: 'In detail' },
  { href: '#trust', label: 'Built for trust' },
  { href: '#faq', label: 'FAQ' },
];

const tabs = [
  { id: 'admin', label: 'Administrator', short: 'Admin' },
  { id: 'teacher', label: 'Teacher', short: 'Teacher' },
  { id: 'family', label: 'Student or family', short: 'Family' },
];

/** Marketing landing page for the platform, written for school leaders and families. */
export const AcademicRecordsPlatformPage: React.FC = () => {
  const [activeRole, setActiveRole] = React.useState(0);

  React.useEffect(() => {
    const previousTitle = document.title;
    document.title = `${platformPage.title} | MarksMint`;
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const guide = platformPage.roleGuides[activeRole];

  const onTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return;
    }
    event.preventDefault();
    const direction = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
    setActiveRole((current) => (current + direction + tabs.length) % tabs.length);
  };

  return (
    <div className="w-full bg-[#F7F9F8]">
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-[#041B1B] text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 65% 60% at 8% 0%, rgba(20,184,166,0.25), transparent 70%), radial-gradient(ellipse 55% 55% at 92% 18%, rgba(13,148,136,0.22), transparent 72%), radial-gradient(ellipse 60% 50% at 55% 100%, rgba(2,44,44,0.85), transparent 70%)',
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.09]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.85) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-40 top-1/3 h-[520px] w-[520px] rounded-full border border-teal-300/10"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 top-[42%] h-[340px] w-[340px] rounded-full border border-teal-300/10"
        />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#041B1B] to-transparent" />

        <div
          className={`${shell} relative grid min-h-[min(880px,calc(100svh-60px))] items-center gap-14 py-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16 lg:py-24`}
        >
          <div className="relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
              className="inline-flex items-center gap-2 rounded-full border border-teal-300/25 bg-white/[0.06] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-teal-100 backdrop-blur-sm"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-300" />
              {platformPage.eyebrow}
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.06 }}
              className="mt-7 text-balance text-[clamp(2.6rem,5.5vw,5rem)] font-semibold leading-[1.05] tracking-[-0.045em] text-white"
            >
              {platformPage.headlineLead}{' '}
              <span className="bg-gradient-to-r from-[#5EEAD4] via-[#99F6E4] to-[#FDE68A] bg-clip-text text-transparent">
                {platformPage.headlineAccent}
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.12 }}
              className="mt-7 max-w-2xl text-balance text-base leading-8 text-teal-50/75 sm:text-lg"
            >
              {platformPage.summary}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.18 }}
              className="mt-9 flex flex-wrap items-center gap-3"
            >
              <SmartLink
                to={platformPage.primaryCta.to}
                className={`${buttonClass} bg-white text-[#0B3B37] shadow-[0_20px_45px_-20px_rgba(255,255,255,0.6)] hover:-translate-y-0.5 hover:bg-teal-50`}
              >
                {platformPage.primaryCta.label}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </SmartLink>
              <SmartLink
                to={platformPage.secondaryCta.to}
                className={`${buttonClass} border border-white/20 bg-white/[0.06] text-white backdrop-blur-sm hover:-translate-y-0.5 hover:border-white/40 hover:bg-white/[0.12]`}
              >
                {platformPage.secondaryCta.label}
                <ArrowUpRight className="h-4 w-4" />
              </SmartLink>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.3 }}
              className="mt-12 flex flex-wrap items-center gap-x-7 gap-y-3 border-t border-white/10 pt-6"
            >
              {platformPage.proofPoints.map((point) => {
                const Icon = point.icon;
                return (
                  <span
                    key={point.label}
                    className="inline-flex items-center gap-2.5 text-xs font-medium text-teal-50/80"
                  >
                    <Icon className="h-4 w-4 text-teal-300" />
                    {point.label}
                  </span>
                );
              })}
            </motion.div>
          </div>

          {/* Illustrative public verification card — not live school data. */}
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.2 }}
            className="relative mx-auto w-full max-w-lg lg:max-w-none"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-6 -z-10 rounded-[50%] bg-teal-300/25 blur-[90px]"
            />

            <div className="relative rounded-[28px] border border-white/20 bg-[#F9FBFA] p-4 text-[#0B1F24] shadow-[0_45px_110px_-35px_rgba(0,0,0,0.8)] sm:p-6">
              <div className="flex items-center justify-between gap-3 border-b border-[#E2EAE8] pb-4">
                <div className="flex items-center gap-2.5">
                  <BrandMark className="h-9 w-9" />
                  <span className="text-base font-bold tracking-tight">MarksMint</span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F7F3] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#0F766E] ring-1 ring-[#CBEAE3]">
                  <ShieldCheck className="h-3 w-3" />
                  Published
                </span>
              </div>

              <div className="mt-6 flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#94A3B8]">
                  Verify a result
                </p>
                <span className="text-[10px] font-semibold text-[#0F766E]">Step 1 of 1</span>
              </div>

              <div className="mt-3 grid gap-2.5">
                <div className="flex items-center justify-between rounded-xl border border-[#E2EAE8] bg-white px-3.5 py-3 text-xs text-[#475569] shadow-sm">
                  Select your school
                  <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" />
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E2EAE8] bg-white px-3.5 py-3 text-xs text-[#475569] shadow-sm">
                  Choose the published result
                  <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-[#E2EAE8] bg-white px-3.5 py-3 text-xs text-[#475569] shadow-sm">
                    Roll number
                  </div>
                  <div className="rounded-xl border border-[#E2EAE8] bg-white px-3.5 py-3 text-xs text-[#475569] shadow-sm">
                    Date of birth
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#0D9488] py-3.5 text-xs font-semibold text-white shadow-[0_16px_30px_-16px_rgba(15,118,110,0.9)]">
                <Search className="h-4 w-4" />
                Verify result
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#CBEAE3] bg-[#E9F7F3]/75 p-3.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                <p className="text-[11px] leading-5 text-[#115E59]">
                  Only the published record is shown — no account, no access to other students.
                </p>
              </div>
              <p className="mt-3 text-center text-[9px] font-medium uppercase tracking-[0.16em] text-[#94A3B8]">
                Illustrative preview
              </p>
            </div>

            <div className="mm-float absolute -left-5 top-20 hidden items-center gap-2 rounded-2xl border border-white/15 bg-[#0B2F2C]/90 px-4 py-3 text-xs font-medium text-teal-50 shadow-2xl backdrop-blur-md lg:flex">
              <BadgeCheck className="h-4 w-4 text-teal-300" />
              Checked before release
            </div>
            <div className="absolute -bottom-5 right-4 hidden items-center gap-2 rounded-2xl border border-white/15 bg-white/95 px-4 py-3 text-xs font-medium text-[#0B1F24] shadow-2xl backdrop-blur-md lg:flex">
              <Lock className="h-4 w-4 text-[#0F766E]" />
              Versioned result snapshots
            </div>
          </motion.div>
        </div>
      </section>

      {/* Proof strip */}
      <section className="border-b border-[#E2EAE8] bg-white">
        <div className={`${shell} grid gap-6 py-8 sm:grid-cols-3 sm:gap-10`}>
          {platformPage.proofPoints.map((point, index) => {
            const Icon = point.icon;
            return (
              <div
                key={point.label}
                className={`flex items-center gap-4 ${index > 0 ? 'sm:border-l sm:border-[#E2EAE8] sm:pl-10' : ''}`}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E9F7F3] text-[#0F766E] ring-1 ring-[#CBEAE3]">
                  <Icon className="h-5 w-5" />
                </span>
                <p className="text-sm font-semibold tracking-[-0.01em] text-[#0B1F24]">
                  {point.label}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* On this page */}
      <div className="sticky top-[60px] z-30 border-b border-[#E2EAE8]/80 bg-[#F7F9F8]/90 backdrop-blur-xl">
        <nav
          aria-label="Platform page contents"
          className={`${shell} flex items-center gap-2 overflow-x-auto py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
        >
          <span className="mr-2 hidden shrink-0 text-[10px] font-bold uppercase tracking-[0.2em] text-[#94A3B8] lg:inline">
            On this page
          </span>
          {sectionLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="shrink-0 rounded-full border border-[#DDE7E4] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#52656B] transition-all hover:border-[#0F766E] hover:bg-[#E9F7F3] hover:text-[#0F766E]"
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>

      {/* What it solves */}
      <section id="why" className={`${shell} scroll-mt-36 py-20 sm:py-28`}>
        <Reveal>
          <SectionTitle
            eyebrow="What it solves"
            title="The records that matter should not live in loose files."
            description="MarksMint replaces the scattered sheets, copied templates and last-minute checks with one clear chain from student details to published result."
          />
        </Reveal>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {platformPage.problems.map((item, index) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.title} delay={index * 0.06}>
                <article className="group relative h-full rounded-[24px] border border-[#E2EAE8] bg-white p-6 shadow-[0_18px_50px_-45px_rgba(15,23,42,0.45)] transition-all duration-300 hover:-translate-y-1 hover:border-[#99D6CC] hover:shadow-[0_30px_70px_-45px_rgba(15,118,110,0.6)]">
                  <div className="flex items-start justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F1F5F4] text-[#0F766E] ring-1 ring-[#E2EAE8] transition-colors group-hover:bg-[#E9F7F3]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-[11px] font-bold tabular-nums tracking-[0.18em] text-[#CBD5E1]">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-6 text-base font-semibold tracking-[-0.02em] text-[#0B1F24]">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-[13px] leading-7 text-[#64748B]">{item.description}</p>
                </article>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Features */}
      <section
        id="features"
        className="scroll-mt-36 border-y border-[#E2EAE8] bg-white py-20 sm:py-28"
      >
        <div className={shell}>
          <Reveal>
            <SectionTitle
              eyebrow="Platform features"
              title="One connected record, from setup to publication."
              description="Every feature feeds the same academic record, so a marksheet, an admit card and a published result agree with each other."
            />
          </Reveal>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {platformPage.features.map((item, index) => (
              <Reveal
                key={item.title}
                delay={(index % 4) * 0.06}
                className={
                  index === 0 || index === platformPage.features.length - 1
                    ? 'lg:col-span-2'
                    : ''
                }
              >
                <FeatureCard
                  item={item}
                  variant={index === 0 ? 'dark' : index === platformPage.features.length - 1 ? 'soft' : 'plain'}
                />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Marks lifecycle */}
      <section id="lifecycle" className="scroll-mt-36 border-y border-[#E2EAE8] bg-white py-20 sm:py-28">
        <div className={shell}>
          <Reveal>
            <SectionTitle
              eyebrow="One record, two desks"
              title="Private drafts on one side. A verified release on the other."
              description="Teachers and administrators work in the same record but with different responsibilities. The handoff between them is explicit, so nothing reaches a family by accident."
            />
          </Reveal>
          <div className="mt-12 grid gap-4 lg:grid-cols-2">
            {platformPage.lanes.map((lane, index) => (
              <Reveal key={lane.title} delay={index * 0.08}>
                <LaneCard lane={lane} dark={index === 1} />
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.1}>
            <LifecycleRail />
          </Reveal>
        </div>
      </section>

      {/* Release pipeline */}
      <section id="release" className={`${shell} scroll-mt-36 py-20 sm:py-28`}>
        <Reveal>
          <SectionTitle
            eyebrow="Release pipeline"
            title="Nothing goes public on a hope."
            description="Publication is a deliberate sequence of checks and snapshots. Every step produces something the school can point to later."
          />
        </Reveal>
        <Reveal delay={0.08}>
          <ReleasePipeline />
        </Reveal>
      </section>

      {/* How it works */}
      <section id="workflow" className={`${shell} scroll-mt-36 py-20 sm:py-28`}>
        <Reveal>
          <SectionTitle
            eyebrow="How it works"
            title="A predictable path from exam setup to verified result."
            description="The same six-step flow works for a single examination or a full academic year."
          />
        </Reveal>

        <div aria-hidden className="mt-12 hidden items-center gap-2 lg:flex">
          {platformPage.workflow.map((step, index) => (
            <React.Fragment key={step.title}>
              <span className="h-2.5 w-2.5 rounded-full border-2 border-[#0F766E] bg-white" />
              {index < platformPage.workflow.length - 1 && (
                <span className="h-px flex-1 bg-gradient-to-r from-[#0F766E]/50 to-[#0F766E]/20" />
              )}
            </React.Fragment>
          ))}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {platformPage.workflow.map((step, index) => (
            <Reveal key={step.title} delay={(index % 3) * 0.06}>
              <article className="group h-full rounded-[24px] border border-[#E2EAE8] bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#99D6CC] hover:shadow-[0_28px_65px_-45px_rgba(15,118,110,0.65)] sm:p-7">
                <div className="flex items-center gap-4">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0B1F24] text-sm font-bold tabular-nums text-white transition-colors group-hover:bg-[#0F766E]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="text-base font-semibold tracking-[-0.02em] text-[#0B1F24]">
                    {step.title}
                  </h3>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#F1F5F9] px-2.5 py-1 text-[10px] font-semibold text-[#52656B]">
                    {step.owner}
                  </span>
                </div>
                <p className="mt-4 text-[13px] leading-7 text-[#64748B]">{step.description}</p>
                <div className="mt-5 flex items-start gap-2 border-t border-[#E2EAE8] pt-4">
                  <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
                  <p className="text-[11px] leading-5 text-[#64748B]">
                    <span className="font-bold text-[#0B1F24]">Output </span>
                    {step.output}
                  </p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* How to use it */}
      <section
        id="roles"
        className="scroll-mt-36 border-y border-[#E2EAE8] bg-white py-20 sm:py-28"
      >
        <div className={shell}>
          <Reveal>
            <SectionTitle
              eyebrow="How to use the portal"
              title="Pick your role, then follow the steps that apply to you."
              description="The workspace adapts to what each person is responsible for — and families never need to sign in at all."
            />
          </Reveal>

          <div className="mt-12 grid gap-6 lg:grid-cols-[minmax(240px,0.34fr)_minmax(0,0.66fr)] lg:gap-10">
            <div
              role="tablist"
              aria-label="Portal roles"
              className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex-col lg:overflow-visible lg:pb-0"
            >
              {tabs.map((tab, index) => {
                const Icon = platformPage.roleGuides[index].icon;
                const selected = activeRole === index;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`role-tab-${tab.id}`}
                    aria-selected={selected}
                    aria-controls="role-panel"
                    tabIndex={selected ? 0 : -1}
                    onKeyDown={onTabKeyDown}
                    onClick={() => setActiveRole(index)}
                    className={`flex shrink-0 items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] lg:w-full ${
                      selected
                        ? 'border-[#0F766E] bg-[#0B1F24] text-white shadow-[0_20px_45px_-28px_rgba(11,31,36,0.9)]'
                        : 'border-[#E2EAE8] bg-[#F7F9F8] text-[#52656B] hover:border-[#99D6CC] hover:text-[#0F766E]'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        selected ? 'bg-white/15 text-teal-200' : 'bg-white text-[#0F766E] ring-1 ring-[#E2EAE8]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{tab.label}</span>
                      <span
                        className={`mt-0.5 hidden text-[11px] leading-4 lg:block ${
                          selected ? 'text-teal-100/65' : 'text-[#94A3B8]'
                        }`}
                      >
                        {platformPage.roleGuides[index].audience}
                      </span>
                      <span
                        className={`mt-0.5 block text-[10px] lg:hidden ${
                          selected ? 'text-teal-100/65' : 'text-[#94A3B8]'
                        }`}
                      >
                        {tab.short}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              id="role-panel"
              role="tabpanel"
              aria-labelledby={`role-tab-${tabs[activeRole].id}`}
              className="relative overflow-hidden rounded-[28px] border border-[#E2EAE8] bg-[#F7F9F8] p-6 shadow-[0_30px_80px_-55px_rgba(15,23,42,0.55)] sm:p-9"
            >
              <div
                aria-hidden
                className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-teal-100/50 blur-3xl"
              />
              <AnimatePresence mode="wait">
                <motion.div
                  key={tabs[activeRole].id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                  className="relative"
                >
                  <div className="flex items-start gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0F766E] text-white shadow-lg shadow-teal-900/20">
                      {React.createElement(guide.icon, { className: 'h-5 w-5' })}
                    </span>
                    <div>
                      <h3 className="text-xl font-semibold tracking-[-0.025em] text-[#0B1F24]">
                        {guide.label}
                      </h3>
                      <p className="mt-1 text-[11px] font-medium text-[#94A3B8]">{guide.audience}</p>
                    </div>
                  </div>
                  <p className="mt-6 max-w-2xl text-sm leading-7 text-[#52656B]">{guide.intro}</p>

                  <ol className="mt-7 grid gap-3 sm:grid-cols-2">
                    {guide.steps.map((step, stepIndex) => (
                      <li
                        key={step}
                        className="flex gap-3 rounded-2xl border border-[#E2EAE8] bg-white px-4 py-3.5 text-[12px] leading-6 text-[#475569]"
                      >
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E9F7F3] text-[10px] font-bold tabular-nums text-[#0F766E]">
                          {stepIndex + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>

                  <div className="mt-7 flex items-start gap-3 rounded-2xl border border-[#CBEAE3] bg-[#E9F7F3]/70 p-4">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]" />
                    <p className="text-[12px] leading-6 text-[#115E59]">{guide.note}</p>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* Feature details */}
      <section id="details" className="scroll-mt-36 border-y border-[#E2EAE8] bg-white py-20 sm:py-28">
        <div className={shell}>
          <Reveal>
            <SectionTitle
              eyebrow="In detail"
              title="The small decisions that make the record dependable."
              description="These are the behaviours behind the headline features — the details that matter when a school is accountable for what it publishes."
            />
          </Reveal>
          <div className="mt-12 grid gap-4 md:grid-cols-2">
            {platformPage.deepDives.map((item, index) => (
              <Reveal key={item.title} delay={(index % 2) * 0.07}>
                <DeepDiveCard item={item} dark={index === 2} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Built for trust */}
      <section
        id="trust"
        className="relative isolate scroll-mt-36 overflow-hidden bg-[#061F20] py-20 text-white sm:py-28"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 60% 60% at 5% 0%, rgba(20,184,166,0.17), transparent 68%), radial-gradient(ellipse 50% 50% at 95% 100%, rgba(13,148,136,0.15), transparent 70%)',
          }}
        />
        <div className={shell}>
          <Reveal>
            <SectionTitle
              light
              eyebrow="Built for trust"
              title="Checks before release. Stability after release."
              description="The platform is deliberately narrow: it protects the integrity of the record instead of trying to be everything a school might use."
            />
          </Reveal>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {platformPage.trustPoints.map((item, index) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={index * 0.06}>
                  <article className="group h-full rounded-[24px] border border-white/10 bg-white/[0.04] p-6 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-teal-300/35 hover:bg-white/[0.07]">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-300/12 text-teal-200 ring-1 ring-teal-300/20">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-6 text-base font-semibold tracking-[-0.02em] text-white">
                      {item.title}
                    </h3>
                    <p className="mt-3 text-[13px] leading-7 text-teal-50/60">{item.description}</p>
                  </article>
                </Reveal>
              );
            })}
          </div>

          <Reveal delay={0.1}>
            <div className="mt-8 flex items-start gap-3 rounded-2xl border border-teal-300/20 bg-teal-300/[0.07] px-5 py-4">
              <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-teal-200" />
              <p className="text-[13px] leading-7 text-teal-50/80">{platformPage.boundaryNote}</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className={`${shell} scroll-mt-36 py-20 sm:py-28`}>
        <Reveal>
          <SectionTitle
            eyebrow="Quick answers"
            title="Common questions about the platform."
            description="Short answers to what schools and families ask most often before they get started."
          />
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-2">
          {platformPage.faqs.map((faq, index) => (
            <Reveal key={faq.question} delay={(index % 2) * 0.06}>
              <details className="group h-full rounded-[24px] border border-[#E2EAE8] bg-white p-5 shadow-[0_18px_50px_-45px_rgba(15,23,42,0.45)] transition-all open:border-[#99D6CC] sm:p-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-[#0B1F24] marker:hidden">
                  {faq.question}
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F1F5F4] text-[#0F766E] transition-colors group-open:bg-[#E9F7F3]">
                    <Plus className="h-4 w-4 transition-transform duration-200 group-open:rotate-45" />
                  </span>
                </summary>
                <p className="mt-4 pr-10 text-[13px] leading-7 text-[#64748B]">{faq.answer}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative isolate overflow-hidden bg-[#0B2E2A] text-white">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 45% 85% at 0% 0%, rgba(45,212,191,0.24), transparent 70%), radial-gradient(ellipse 45% 80% at 100% 100%, rgba(13,148,136,0.28), transparent 70%)',
          }}
        />
        <div className={`${shell} py-20 sm:py-24`}>
          <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <Eyebrow light>Ready when you are</Eyebrow>
              <h2 className="mt-5 text-balance text-3xl font-semibold leading-[1.12] tracking-[-0.04em] sm:text-4xl lg:text-[52px]">
                Give every result a record you can stand behind.
              </h2>
              <p className="mt-5 max-w-xl text-[15px] leading-8 text-teal-50/70">
                Explore the workflow, or go straight to the public portal to verify a result your
                school has already published.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link
                to="/auth/register"
                className={`${buttonClass} bg-white text-[#0B3B37] shadow-[0_20px_45px_-22px_rgba(255,255,255,0.65)] hover:-translate-y-0.5 hover:bg-teal-50`}
              >
                Start with MarksMint
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                to="/publishedresults"
                className={`${buttonClass} border border-white/25 bg-white/[0.06] text-white backdrop-blur-sm hover:-translate-y-0.5 hover:border-white/45 hover:bg-white/[0.12]`}
              >
                View results portal
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="h-1 bg-gradient-to-r from-[#0F766E] via-[#2DD4BF] to-[#FDE68A]" />
    </div>
  );
};
