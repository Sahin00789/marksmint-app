import React from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import type { NavItemConfig } from '../../constants/nav.js';
import { ConnectionStatusBadge } from '../status/ConnectionStatus.js';
import { NotificationBell } from '../notifications/NotificationBell.js';
import { SchoolBranchChip } from '../profile/SchoolBranchChip.js';

export interface DesktopTopbarProps {
  schoolName: string;
  branchName?: string | null;
  activeItem?: NavItemConfig;
  selectedYear: string;
  onYearClick?: () => void;
}

export const DesktopTopbar: React.FC<DesktopTopbarProps> = ({
  schoolName,
  branchName,
  activeItem,
  selectedYear,
  onYearClick,
}) => {
  const Icon = activeItem?.icon;

  return (
    <header className="z-20 hidden h-[70px] flex-none items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white/95 px-6 backdrop-blur-xs lg:flex">
      <div className="flex min-w-0 items-center gap-4">
        {/* School identity — profile shortcuts live in the desktop sidenav */}
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 flex-none items-center justify-center rounded-[9px] bg-[#0F766E] text-[11px] font-extrabold text-white shadow-2xs">
            {schoolName.slice(0, 2).toUpperCase()}
          </span>
          <div className="flex min-w-0 flex-col items-start gap-1">
            <span className="max-w-[280px] truncate text-[15px] font-extrabold tracking-tight text-[#0F172A]">
              {schoolName}
            </span>
            <SchoolBranchChip
              branchName={branchName}
              truncate
              className="max-w-[280px]"
            />
          </div>
        </div>

        <span className="h-6 w-px bg-[#E2E8F0]" />

        {/* Screen Title & Crumb */}
        {activeItem && (
          <div className="flex min-w-0 items-center gap-2.5">
            {Icon && (
              <span
                style={{
                  backgroundColor: activeItem.accent.soft,
                  color: activeItem.accent.solid,
                }}
                className="flex h-8 w-8 flex-none items-center justify-center rounded-[9px] shadow-2xs"
              >
                <Icon size={16} strokeWidth={2.4} />
              </span>
            )}
            <div className="min-w-0">
              <span className="block truncate text-[10px] font-bold tracking-[0.14em] text-[#8b97aa] uppercase">
                {activeItem.crumb}
              </span>
              <strong className="block truncate text-[14px] font-bold text-[#0F172A] tracking-tight">
                {activeItem.label}
              </strong>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        {/* Academic Year Pill */}
        {onYearClick ? (
          <button
            type="button"
            onClick={onYearClick}
            aria-haspopup="dialog"
            title="Select or create an academic year"
            className="group flex max-w-[260px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F1F5F9] px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#0F766E]/40 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
          >
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
            <span className="truncate">{selectedYear}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#64748B] transition-transform group-hover:translate-y-0.5" />
          </button>
        ) : (
          <div className="flex max-w-[260px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F1F5F9] px-3 py-1.5 text-xs font-semibold text-[#0F172A]">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
            <span className="truncate">{selectedYear}</span>
          </div>
        )}

        <ConnectionStatusBadge />

        {/* Notification Bell */}
        <NotificationBell />
      </div>
    </header>
  );
};
