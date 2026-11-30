import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import type { NavItemConfig } from '../../constants/nav.js';
import { SchoolProfileCard, UserProfileCard } from '../profile/ProfileCards.js';
import { BrandMark } from '../brand/BrandLogo.js';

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
  sessionsItem?: NavItemConfig;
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
  sessionsItem,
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
          <BrandMark className="h-8 w-8 shrink-0" />
          <span className="font-extrabold text-base tracking-tight text-[#0F172A]">
            MarksMint
          </span>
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
      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto space-y-1 pr-0.5">
        {/* High-frequency daily screens */}
        <div className="space-y-1">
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
        {sessionsItem && (() => {
          const SessionsIcon = sessionsItem.icon;
          const isSessionsActive =
            location.pathname === sessionsItem.path ||
            location.pathname.startsWith(`${sessionsItem.path}/`);
          return (
            <Link
              to={sessionsItem.path}
              className={`flex items-center justify-between gap-2 rounded-[10px] border px-2.5 py-2 text-[11px] font-semibold transition-all ${
                isSessionsActive
                  ? 'border-teal-400/40 bg-teal-400/10 text-teal-100'
                  : 'border-white/10 bg-white/5 text-[#b9c7de] hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className={`flex h-6 w-6 flex-none items-center justify-center rounded-md ${
                    isSessionsActive ? 'bg-teal-400/20 text-teal-100' : 'bg-white/10 text-[#dce5f4]'
                  }`}
                >
                  <SessionsIcon size={13} />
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
          isActive={location.pathname === userProfilePath}
        />

        <button
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[12px] font-semibold text-[#8ba0c2] transition hover:bg-[rgba(255,120,135,.12)] hover:text-[#ffd7dc]"
        >
          <LogOut size={15} />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
};
