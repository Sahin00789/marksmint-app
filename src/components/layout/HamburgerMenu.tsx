import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, LogOut, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE_OUT } from '../motion/animations.js';
import type { NavItemConfig } from '../../constants/nav.js';
import { SchoolProfileCard, UserProfileCard } from '../profile/ProfileCards.js';
import { BrandMark } from '../brand/BrandLogo.js';

export interface HamburgerMenuProps {
  isAdmin: boolean;
  userFullName: string;
  userEmail: string;
  schoolName: string;
  schoolLogoUrl?: string | null;
  schoolDetail?: string;
  userDetail?: string;
  schoolProfilePath: string;
  userProfilePath: string;
  highFreqItems: NavItemConfig[];
  lowFreqItems: NavItemConfig[];
  sessionsItem?: NavItemConfig;
  open: boolean;
  onClose: () => void;
  onLogout: () => void;
}

export const HamburgerMenu: React.FC<HamburgerMenuProps> = ({
  isAdmin,
  userFullName,
  userEmail,
  schoolName,
  schoolLogoUrl,
  schoolDetail,
  userDetail,
  schoolProfilePath,
  userProfilePath,
  highFreqItems,
  lowFreqItems,
  sessionsItem,
  open,
  onClose,
  onLogout,
}) => {
  const location = useLocation();
  const [logoFailed, setLogoFailed] = useState(false);

  const roleAccent = isAdmin ? '#2563eb' : '#7c3aed';
  const roleLabel = isAdmin ? 'School Administrator' : 'Teacher Portal';

  useEffect(() => setLogoFailed(false), [schoolLogoUrl]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const isActivePath = (path: string) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  const renderItem = (item: NavItemConfig) => {
    const Icon = item.icon;
    const isActive = isActivePath(item.path);

    return (
      <Link
        key={item.id}
        to={item.path}
        onClick={onClose}
        aria-current={isActive ? 'page' : undefined}
        style={
          isActive
            ? {
                background: `linear-gradient(90deg, color-mix(in srgb, ${item.accent.solid} 48%, transparent) 0%, color-mix(in srgb, ${item.accent.solid} 10%, transparent) 100%)`,
                boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${item.accent.solid} 32%, transparent)`,
              }
            : undefined
        }
        className={`relative flex items-center gap-3 overflow-hidden rounded-xl px-2.5 py-2.5 text-[13px] font-semibold transition-all ${
          isActive ? 'text-white' : 'text-[#94a3b8] hover:bg-white/10 hover:text-white'
        }`}
      >
        {isActive && (
          <span
            aria-hidden
            className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full"
            style={{ backgroundColor: item.accent.solid }}
          />
        )}
        <span
          className="flex h-8 w-8 flex-none items-center justify-center rounded-lg"
          style={{
            backgroundColor: isActive ? item.accent.solid : 'rgba(255,255,255,0.08)',
            color: isActive ? '#ffffff' : item.accent.solid,
          }}
        >
          <Icon size={17} strokeWidth={isActive ? 2.4 : 2} />
        </span>
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {isActive ? (
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-white/80" />
        ) : (
          <ChevronRight aria-hidden className="h-3.5 w-3.5 shrink-0 text-white/25" />
        )}
      </Link>
    );
  };

  const sectionLabel = (label: string, count: number) => (
    <div className="mb-2 flex items-center justify-between px-2">
      <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#6b7f9e]">
        {label}
      </span>
      <span className="rounded-full bg-white/8 px-1.5 py-0.5 text-[9px] font-bold text-[#8ba0c2]">
        {count}
      </span>
    </div>
  );

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex select-none lg:hidden">
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 bg-black/65 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
          />

          {/* Drawer */}
          <motion.aside
            id="mobile-workspace-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation menu"
            className="relative z-10 flex h-full w-[88vw] max-w-[340px] flex-col border-r border-[#1a2f4d] bg-[#0f1e36] text-white shadow-2xl"
            style={{
              background: 'linear-gradient(180deg, #14294a 0%, #0f1e36 46%, #0b172a 100%)',
            }}
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
          >
            {/* Brand */}
            <div className="flex items-center justify-between gap-2 border-b border-white/8 px-3 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-white shadow-sm">
                  {schoolLogoUrl && !logoFailed ? (
                    <img
                      src={schoolLogoUrl}
                      alt={`${schoolName} logo`}
                      draggable={false}
                      onError={() => setLogoFailed(true)}
                      className="h-7 w-7 rounded-lg object-contain"
                    />
                  ) : (
                    <BrandMark className="h-7 w-7" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#7f96b8]">
                    MarksMint workspace
                  </p>
                  <p className="truncate text-sm font-extrabold leading-tight text-white">
                    {schoolName}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span
                      aria-hidden
                      className="h-[6px] w-[6px] flex-none rounded-full"
                      style={{ backgroundColor: roleAccent }}
                    />
                    <span className="truncate text-[9px] font-bold uppercase tracking-wide text-[#8ba0c2]">
                      {roleLabel}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/12 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/50"
              >
                <X size={18} />
              </button>
            </div>

            {/* School and user cards — open full profile screens */}
            <div className="space-y-2 border-b border-white/8 bg-[#0a1526]/60 px-3 py-3">
              <SchoolProfileCard
                name={schoolName}
                detail={schoolDetail ?? 'Institution'}
                to={schoolProfilePath}
                isActive={isActivePath(schoolProfilePath)}
                onClick={onClose}
              />
              {sessionsItem && (() => {
                const SessionsIcon = sessionsItem.icon;
                const isSessionsActive = isActivePath(sessionsItem.path);
                return (
                  <Link
                    to={sessionsItem.path}
                    onClick={onClose}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[12px] font-semibold transition-all ${
                      isSessionsActive
                        ? 'border-teal-400/40 bg-teal-400/10 text-teal-100'
                        : 'border-white/10 bg-white/5 text-[#b9c7de] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-7 w-7 flex-none items-center justify-center rounded-lg ${
                          isSessionsActive ? 'bg-teal-400/20 text-teal-100' : 'bg-white/10 text-[#dce5f4]'
                        }`}
                      >
                        <SessionsIcon size={14} />
                      </span>
                      <span className="truncate">{sessionsItem.label}</span>
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                        isSessionsActive ? 'bg-teal-400/20 text-teal-100' : 'bg-white/10 text-[#9fb3cf]'
                      }`}
                    >
                      Device
                    </span>
                  </Link>
                );
              })()}
              <UserProfileCard
                fullName={userFullName}
                email={userEmail}
                detail={userDetail ?? userEmail}
                to={userProfilePath}
                isActive={isActivePath(userProfilePath)}
                onClick={onClose}
              />
            </div>

            {/* Navigation */}
            <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4">
              {sectionLabel('Workspace', highFreqItems.length)}
              <div className="space-y-1">{highFreqItems.map(renderItem)}</div>

              {lowFreqItems.length > 0 && (
                <div className="mt-4 space-y-1 border-t border-white/8 pt-4">
                  {sectionLabel('Management', lowFreqItems.length)}
                  {lowFreqItems.map(renderItem)}
                </div>
              )}
            </nav>

            {/* Account */}
            <div className="border-t border-white/8 bg-[#0c182b] p-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#ff8a98]/18 bg-[#ff8a98]/8 px-3 py-2.5 text-[12px] font-semibold text-[#ffc4cc] transition hover:border-[#ff8a98]/35 hover:bg-[#ff8a98]/14 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff8a98]/50"
              >
                <span className="flex items-center gap-2.5">
                  <LogOut size={15} />
                  <span>Sign out</span>
                </span>
                <ChevronRight aria-hidden className="h-3.5 w-3.5 opacity-60" />
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
