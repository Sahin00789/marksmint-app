import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Home, LogOut } from 'lucide-react';
import type { NavItemConfig } from '../../constants/nav.js';
import { SchoolProfileCard, UserProfileCard } from '../profile/ProfileCards.js';
import { BrandLogo } from '../brand/BrandLogo.js';
import { LEGAL_PUBLIC_LINKS } from '../../constants/site.js';

export { initials } from '../../utils/initials.js';

export interface DesktopSidenavProps {
  isAdmin: boolean;
  userFullName: string;
  userEmail: string;
  schoolName: string;
  schoolDetail?: string;
  userDetail?: string;
  schoolProfilePath: string;
  userProfilePath: string;
  highFreqItems: NavItemConfig[];
  lowFreqItems: NavItemConfig[];
  onLogout: () => void;
}

export const DesktopSidenav: React.FC<DesktopSidenavProps> = ({
  isAdmin,
  userFullName,
  userEmail,
  schoolName,
  schoolDetail,
  userDetail,
  schoolProfilePath,
  userProfilePath,
  highFreqItems,
  lowFreqItems,
  onLogout,
}) => {
  const location = useLocation();

  const roleAccent = isAdmin ? '#2563eb' : '#7c3aed';
  const roleLabel = isAdmin ? 'School Administrator' : 'Teacher Portal';

  return (
    <aside
      className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col pt-[22px] pb-[18px] px-3.5 text-[#dce5f4] lg:flex select-none border-r border-[#1a2f4d]"
      style={{
        background: 'linear-gradient(180deg, #14294a 0%, #0f1e36 46%, #0b172a 100%)',
      }}
    >
      {/* Brand Lockup mounted on a white plate matching VidyaSetu */}
      <Link
        to={highFreqItems[0]?.path ?? (isAdmin ? '/schooladmin/students' : '/teacher/marks')}
        className="flex w-full flex-col items-center gap-2 rounded-[13px] px-1 py-1.5 text-center transition hover:bg-white/6"
      >
        <div className="flex w-full items-center justify-center gap-2.5 rounded-[12px] bg-white px-3 py-2 shadow-xs">
          <BrandLogo size="nav" className="w-auto shrink-0" />
        </div>
        <span className="flex items-center gap-1.5 text-[9.5px] font-semibold tracking-[0.1em] text-[#8ba0c2] uppercase">
          <span
            aria-hidden
            className="h-[6px] w-[6px] flex-none rounded-full"
            style={{ backgroundColor: roleAccent }}
          />
          <span className="truncate">{roleLabel}</span>
        </span>
      </Link>

      {/* School card — opens the school profile page */}
      <div className="mt-3">
        <SchoolProfileCard
          name={schoolName}
          detail={schoolDetail ?? 'Institution'}
          to={schoolProfilePath}
          isActive={location.pathname === schoolProfilePath}
        />
      </div>

      {/* Workspace Divider with Hairline Gradient */}
      <span className="mt-[22px] mb-2 mx-2 flex items-center gap-2 text-[9px] font-bold tracking-[0.16em] text-[#6b7f9e] uppercase">
        <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-transparent to-white/12" />
        Workspace
        <span aria-hidden className="h-px w-6 bg-white/12" />
      </span>

      {/* Navigation Groups */}
      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
        {/* High-frequency daily screens */}
        <div className="space-y-0.5">
          {highFreqItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              location.pathname === item.path ||
              location.pathname.startsWith(`${item.path}/`);

            return (
              <Link
                key={item.id}
                to={item.path}
                style={
                  isActive
                    ? {
                        background: `linear-gradient(90deg, color-mix(in srgb, ${item.accent.solid} 46%, transparent) 0%, color-mix(in srgb, ${item.accent.solid} 10%, transparent) 100%)`,
                        boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${item.accent.solid} 30%, transparent)`,
                      }
                    : undefined
                }
                className={`flex items-center gap-2 rounded-[10px] px-2 py-1.5 text-left text-[12px] font-semibold transition-all ${
                  isActive
                    ? 'text-white'
                    : 'text-[#94a3b8] hover:bg-white/6 hover:text-white'
                }`}
              >
                <span
                  className="flex h-6 w-6 flex-none items-center justify-center rounded-[8px]"
                  style={{
                    backgroundColor: isActive ? item.accent.solid : 'rgba(255,255,255,0.08)',
                    color: isActive ? '#ffffff' : item.accent.solid,
                  }}
                >
                  <Icon size={15} strokeWidth={isActive ? 2.4 : 2} />
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Low-frequency occasional screens */}
        {lowFreqItems.length > 0 && (
          <div className="mt-3 pt-3 border-t border-white/8 space-y-1">
            <span className="block px-2 mb-1.5 text-[8.5px] font-bold tracking-[0.14em] text-[#6b7f9e] uppercase">
              Management
            </span>
            {lowFreqItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                location.pathname === item.path ||
                location.pathname.startsWith(item.path);

              return (
                <Link
                  key={item.id}
                  to={item.path}
                  style={
                    isActive
                      ? {
                          background: `linear-gradient(90deg, color-mix(in srgb, ${item.accent.solid} 46%, transparent) 0%, color-mix(in srgb, ${item.accent.solid} 10%, transparent) 100%)`,
                          boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${item.accent.solid} 30%, transparent)`,
                        }
                      : undefined
                  }
                  className={`flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[12px] font-semibold transition-all ${
                    isActive
                      ? 'text-white'
                      : 'text-[#94a3b8] hover:bg-white/6 hover:text-white'
                  }`}
                >
                  <span
                    className="flex h-7 w-7 flex-none items-center justify-center rounded-[8px]"
                    style={{
                      backgroundColor: isActive ? item.accent.solid : 'rgba(255,255,255,0.08)',
                      color: isActive ? '#ffffff' : item.accent.solid,
                    }}
                  >
                    <Icon size={16} strokeWidth={isActive ? 2.4 : 2} />
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        )}
      </nav>

      {/* Pinned Account card & Sign Out */}
      <div className="mt-auto pt-3 border-t border-white/8 space-y-1.5">
        <UserProfileCard
          fullName={userFullName}
          email={userEmail}
          detail={userDetail ?? userEmail}
          to={userProfilePath}
          isActive={location.pathname === userProfilePath}
        />

        <Link
          to="/publishedresults"
          className="flex items-center justify-center gap-1.5 rounded-[10px] px-2 py-2 text-[12px] font-semibold text-[#8ba0c2] transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/50"
        >
          <Home size={15} className="flex-none" />
          <span className="truncate">Public results home</span>
        </Link>

        <div className="grid grid-cols-2 gap-1.5">
          <Link
            to={isAdmin ? '/schooladmin/guide' : '/teacher/guide'}
            className={`flex min-w-0 items-center justify-center gap-1.5 rounded-[10px] px-2 py-2 text-[12px] font-semibold transition ${
              location.pathname === (isAdmin ? '/schooladmin/guide' : '/teacher/guide')
                ? 'bg-[#13365e] text-white'
                : 'text-[#8ba0c2] hover:bg-[rgba(255,255,255,.06)] hover:text-[#d5e2f5]'
            }`}
          >
            <BookOpen size={15} className="flex-none" />
            <span className="truncate">User guide</span>
          </Link>

          <button
            type="button"
            onClick={onLogout}
            className="flex min-w-0 items-center justify-center gap-1.5 rounded-[10px] px-2 py-2 text-[12px] font-semibold text-[#8ba0c2] transition hover:bg-[rgba(255,120,135,.12)] hover:text-[#ffd7dc]"
          >
            <LogOut size={15} className="flex-none" />
            <span className="truncate">Sign out</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-1 text-[9.5px] font-medium text-[#6b7f9e]">
          {LEGAL_PUBLIC_LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="transition-colors hover:text-[#dce5f4] hover:underline"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </aside>
  );
};
