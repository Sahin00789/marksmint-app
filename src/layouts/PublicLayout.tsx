import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useOutlet } from 'react-router-dom';
import {
  ArrowUp,
  ArrowUpRight,
  ChevronRight,
  LifeBuoy,
  Mail,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { PageTransition } from '../components/motion/PageTransition.js';
import { RouteLoader } from '../components/ui/AppLoader.js';
import { EASE_OUT, listItem, stagger } from '../components/motion/animations.js';
import { BrandLogo } from '../components/brand/BrandLogo.js';
import { LEGAL_PUBLIC_LINKS, PRIMARY_PUBLIC_LINKS, SITE } from '../constants/site.js';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-teal-50 text-[#0F766E]'
      : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F766E]'
  }`;

const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
  `group flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all ${
    isActive
      ? 'border-transparent bg-gradient-to-r from-[#0F766E] to-[#0D9488] text-white shadow-[0_10px_20px_-14px_rgba(15,118,110,0.9)]'
      : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-teal-200 hover:bg-teal-50/60 hover:text-[#0F766E]'
  }`;

export const PublicLayout: React.FC = () => {
  const location = useLocation();
  const outlet = useOutlet();
  const [menuOpen, setMenuOpen] = useState(false);
  // The platform landing page manages its own full-width sections and gutters.
  const isImmersivePage = location.pathname === '/academic-records-platform';

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#F6F7F9]">
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0]/80 bg-white/85 backdrop-blur-xl">
        <div className="flex w-full items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/publishedresults"
            className="group flex items-center gap-2.5 text-xl font-bold tracking-tight text-[#0F172A]"
            aria-label="MarksMint — published results"
          >
            <span className="sm:hidden">
              <BrandLogo
                size="sm"
                tagline={false}
                className="w-auto shrink-0 transition-transform group-hover:-translate-y-0.5"
              />
            </span>
            <span className="hidden sm:inline-flex">
              <BrandLogo className="h-12 w-auto shrink-0 transition-transform group-hover:-translate-y-0.5" />
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
              {PRIMARY_PUBLIC_LINKS.map((link) => (
                <NavLink key={link.to} to={link.to} className={linkClass}>
                  {link.label}
                </NavLink>
              ))}
            </nav>

            <span className="mx-1 hidden h-5 w-px bg-[#E2E8F0] lg:block" />

            <Link
              to="/auth/login"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#0D9488] px-3.5 py-2 text-sm font-semibold text-white shadow-[0_10px_22px_-12px_rgba(15,118,110,0.8)] transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_26px_-12px_rgba(15,118,110,0.9)] active:translate-y-0 sm:px-4"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                Admin<span className="hidden sm:inline"> Login</span>
              </span>
            </Link>

            <button
              type="button"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="public-mobile-nav"
              onClick={() => setMenuOpen((open) => !open)}
              className={`relative inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border transition-all md:hidden ${
                menuOpen
                  ? 'border-transparent bg-gradient-to-br from-[#0F766E] to-[#0D9488] text-white shadow-[0_8px_18px_-10px_rgba(15,118,110,0.9)]'
                  : 'border-[#E2E8F0] bg-white text-[#0F766E] hover:border-teal-200 hover:bg-teal-50'
              }`}
            >
              <AnimatePresence mode="wait" initial={false}>
                {menuOpen ? (
                  <motion.span
                    key="close"
                    initial={{ rotate: -90, opacity: 0, scale: 0.7 }}
                    animate={{ rotate: 0, opacity: 1, scale: 1 }}
                    exit={{ rotate: 90, opacity: 0, scale: 0.7 }}
                    transition={{ duration: 0.16, ease: EASE_OUT }}
                    className="absolute"
                  >
                    <X className="h-5 w-5" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="open"
                    initial={{ rotate: 90, opacity: 0, scale: 0.7 }}
                    animate={{ rotate: 0, opacity: 1, scale: 1 }}
                    exit={{ rotate: -90, opacity: 0, scale: 0.7 }}
                    transition={{ duration: 0.16, ease: EASE_OUT }}
                    className="absolute"
                  >
                    <Menu className="h-5 w-5" />
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {menuOpen && (
            <motion.nav
              id="public-mobile-nav"
              aria-label="Mobile navigation"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.26, ease: EASE_OUT }}
              className="overflow-hidden md:hidden"
            >
              <div className="px-3 pb-3 pt-2 sm:px-4">
                <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-2.5 shadow-[0_24px_50px_-30px_rgba(15,23,42,0.45)]">
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-teal-50/90 via-teal-50/30 to-transparent"
                  />

                  <motion.div
                    variants={stagger(0.04)}
                    initial="initial"
                    animate="animate"
                    className="relative"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2 px-1">
                      <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#94A3B8]">
                        Explore
                      </p>
                      <span className="inline-flex items-center gap-1 rounded-full border border-teal-100 bg-teal-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#0F766E]">
                        <ShieldCheck className="h-3 w-3" />
                        Public portal
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {PRIMARY_PUBLIC_LINKS.map((link, index) => (
                        <motion.div
                          key={link.to}
                          variants={listItem}
                          className={
                            index === PRIMARY_PUBLIC_LINKS.length - 1 ? 'col-span-2' : ''
                          }
                        >
                          <NavLink
                            to={link.to}
                            className={mobileLinkClass}
                            onClick={() => setMenuOpen(false)}
                          >
                            <span className="min-w-0 flex-1 truncate">{link.label}</span>
                            <ChevronRight className="h-4 w-4 flex-none opacity-50 transition-transform group-hover:translate-x-0.5" />
                          </NavLink>
                        </motion.div>
                      ))}
                    </div>

                    <div className="mt-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2">
                      <p className="px-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[#94A3B8]">
                        Legal &amp; policies
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {LEGAL_PUBLIC_LINKS.map((link) => (
                          <NavLink
                            key={link.to}
                            to={link.to}
                            onClick={() => setMenuOpen(false)}
                            className={({ isActive }) =>
                              `rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                                isActive
                                  ? 'border-teal-200 bg-teal-50 text-[#0F766E]'
                                  : 'border-[#E2E8F0] bg-white text-[#64748B] hover:border-teal-200 hover:bg-teal-50/60 hover:text-[#0F766E]'
                              }`
                            }
                          >
                            {link.label}
                          </NavLink>
                        ))}
                      </div>
                    </div>

                    <div className="mt-2 flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0F766E] to-[#0D9488] text-white shadow-sm">
                        <ShieldCheck className="h-3.5 w-3.5" />
                      </span>
                      <p className="min-w-0 text-[10px] leading-4 text-[#64748B]">
                        Find a published result, then verify it with your roll number and date of
                        birth.
                      </p>
                    </div>
                  </motion.div>
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main className={`w-full flex-1 ${isImmersivePage ? '' : 'p-4 sm:p-6 lg:p-8'}`}>
        {/* Keep the page mounted across navigations and load lazy pages inside
            the layout so the header/footer never disappear behind a loader. */}
        <React.Suspense fallback={<RouteLoader label="Loading…" />}>
          <PageTransition className="w-full">{outlet}</PageTransition>
        </React.Suspense>
      </main>

      <footer className="relative overflow-hidden bg-[#0B1F26] text-slate-300">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(ellipse at 8% 0%, rgba(20,184,166,0.16), transparent 55%), radial-gradient(ellipse at 95% 100%, rgba(13,148,136,0.13), transparent 50%)',
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#2DD4BF]/70 to-transparent" />

        <div className="relative w-full px-4 sm:px-6 lg:px-8">
          <div className="grid gap-x-8 gap-y-7 py-8 md:grid-cols-2 lg:grid-cols-12 lg:py-9">
            <div className="lg:col-span-4">
              <Link to="/publishedresults" className="group inline-flex items-center gap-2.5">
                <span className="flex h-14 items-center justify-center rounded-lg bg-white/95 px-2.5 shadow ring-1 ring-white/20">
                  <BrandLogo className="h-12 w-auto shrink-0" />
                </span>
              </Link>
              <p className="mt-2.5 max-w-sm text-[11px] leading-5 text-slate-400">
                {SITE.shortDescription}
              </p>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-teal-300/20 bg-teal-400/10 px-2.5 py-1 text-[10px] font-semibold text-teal-200">
                <ShieldCheck className="h-3 w-3" />
                Immutable published snapshots
              </span>
            </div>

            <div className="lg:col-span-2">
              <span className="block h-0.5 w-6 rounded-full bg-[#2DD4BF]" />
              <h2 className="mt-2.5 text-[11px] font-bold uppercase tracking-[0.18em] text-white">
                Explore
              </h2>
              <ul className="mt-2.5 space-y-1.5">
                {PRIMARY_PUBLIC_LINKS.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="group inline-flex items-center gap-1.5 text-xs text-slate-400 transition-colors hover:text-teal-200"
                    >
                      <ChevronRight className="h-3 w-3 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-300" />
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-2">
              <span className="block h-0.5 w-6 rounded-full bg-[#2DD4BF]" />
              <h2 className="mt-2.5 text-[11px] font-bold uppercase tracking-[0.18em] text-white">
                Legal &amp; policies
              </h2>
              <ul className="mt-2.5 space-y-1.5">
                {LEGAL_PUBLIC_LINKS.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="group inline-flex items-center gap-1.5 text-xs text-slate-400 transition-colors hover:text-teal-200"
                    >
                      <ChevronRight className="h-3 w-3 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-300" />
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-4">
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-teal-400/15 text-teal-200">
                    <LifeBuoy className="h-3.5 w-3.5" />
                  </span>
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-200">
                    Direct support
                  </h2>
                  <span className="ml-auto text-[11px] font-semibold text-white">Need help?</span>
                </div>
                <div className="mt-2.5 space-y-1.5">
                  <a
                    href={`mailto:${SITE.supportEmail}`}
                    className="group flex items-center gap-2.5 rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-2 transition-colors hover:border-teal-300/30 hover:bg-teal-400/10"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0 text-teal-300" />
                    <span className="min-w-0 flex-1 truncate text-[11px] text-slate-200">
                      <span className="text-slate-400">Email:</span> {SITE.supportEmail}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-500 transition-colors group-hover:text-teal-200" />
                  </a>
                  <a
                    href={SITE.whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex items-center gap-2.5 rounded-lg border border-white/5 bg-white/[0.03] px-2.5 py-2 transition-colors hover:border-emerald-300/30 hover:bg-emerald-400/10"
                  >
                    <WhatsAppIcon className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                    <span className="min-w-0 flex-1 truncate text-[11px] text-slate-200">
                      <span className="text-slate-400">WhatsApp:</span> {SITE.whatsappNumber}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-500 transition-colors group-hover:text-emerald-300" />
                  </a>
                </div>
                <p className="mt-2 text-[10px] leading-4 text-slate-500">
                  Wrong result? Only the school that published it can change the record.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative border-t border-white/10 bg-[#07171C]">
          <div className="flex w-full flex-col items-center justify-between gap-2 px-4 py-3.5 text-[11px] text-slate-400 sm:flex-row sm:px-6 lg:px-8">
            <p>
              {SITE.name} {SITE.descriptor} &copy; {new Date().getFullYear()} · Built for records a
              school can stand behind.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              <Link to="/privacy" className="transition-colors hover:text-teal-200">
                Privacy
              </Link>
              <Link to="/terms" className="transition-colors hover:text-teal-200">
                Terms
              </Link>
              <Link to="/cookies" className="transition-colors hover:text-teal-200">
                Cookies
              </Link>
              <span className="h-3 w-px bg-white/15" />
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-1 font-semibold text-teal-200 transition-colors hover:text-teal-100"
              >
                Back to top
                <ArrowUp className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

/** WhatsApp glyph keeps the contact card recognisable without an extra dependency. */
const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.966-.273-.099-.471-.148-.67.15-.197.297-.767.963-.94 1.16-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.795-1.484-1.784-1.66-2.087-.173-.297-.018-.458.13-.606.136-.133.296-.347.445-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.508-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.492.709.306 1.262.489 1.694.625.712.227 1.36.195 1.87.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.885 9.888-9.885 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.55 4.142 1.595 5.945L0 24l6.335-1.652a11.882 11.882 0 005.723 1.47h.005c6.554 0 11.89-5.335 11.89-11.893 0-3.18-1.264-6.17-3.558-8.418z" />
  </svg>
);
