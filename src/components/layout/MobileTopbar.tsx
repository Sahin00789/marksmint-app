import React, { useEffect, useState } from 'react';
import { Calendar, Menu, X } from 'lucide-react';
import { schoolInitials } from '../../utils/school-initials.js';
import { NotificationBell } from '../notifications/NotificationBell.js';
import { SchoolBranchChip } from '../profile/SchoolBranchChip.js';

export interface MobileTopbarProps {
  schoolName: string;
  branchName?: string | null;
  schoolLogoUrl?: string | null;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  selectedYear: string;
  onYearClick?: () => void;
}

export const MobileTopbar: React.FC<MobileTopbarProps> = ({
  schoolName,
  branchName,
  schoolLogoUrl,
  drawerOpen,
  onToggleDrawer,
  selectedYear,
  onYearClick,
}) => {
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => setLogoFailed(false), [schoolLogoUrl]);

  return (
    <header className="z-20 flex h-[54px] min-[561px]:h-[60px] flex-none items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white/95 px-3 backdrop-blur-xs lg:hidden">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <button
          type="button"
          onClick={onToggleDrawer}
          aria-expanded={drawerOpen}
          aria-controls="mobile-workspace-drawer"
          aria-label={drawerOpen ? 'Close navigation drawer' : 'Open navigation drawer'}
          className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-[10px] border border-[#CBD5E1] bg-white text-[#334155] shadow-xs transition-all hover:border-[#0F766E]/40 hover:bg-teal-50 hover:text-[#0F766E] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]/50"
        >
          {drawerOpen ? <X size={19} strokeWidth={2.3} /> : <Menu size={19} strokeWidth={2.3} />}
        </button>

        <div className="flex min-w-0 items-center gap-2">
          {schoolLogoUrl && !logoFailed ? (
            <img
              src={schoolLogoUrl}
              alt={`${schoolName} logo`}
              draggable={false}
              onError={() => setLogoFailed(true)}
              className="h-6 w-6 shrink-0 rounded object-contain"
            />
          ) : (
            <span
              aria-hidden
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#0F766E] text-[8px] font-extrabold tracking-tight text-white"
            >
              {schoolInitials(schoolName, 'S').slice(0, 2)}
            </span>
          )}
          <div className="flex min-w-0 flex-col items-start gap-0.5">
            <span className="max-w-full truncate text-xs font-bold text-[#0F172A]">
              {schoolName}
            </span>
            <SchoolBranchChip branchName={branchName} truncate className="max-w-full" />
          </div>
        </div>
      </div>

      <div className="flex flex-none items-center gap-2">
        {onYearClick ? (
          <button
            type="button"
            onClick={onYearClick}
            aria-haspopup="dialog"
            aria-label={`Academic year: ${selectedYear}. Select or create an academic year.`}
            className="inline-flex h-9 max-w-[110px] items-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-[#F8FAFC] px-2 text-[10px] font-semibold text-[#0F172A] transition-colors hover:border-[#0F766E]/40 hover:bg-teal-50"
          >
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
            <span className="truncate">{selectedYear}</span>
          </button>
        ) : (
          <div
            className="inline-flex h-9 max-w-[110px] items-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-[#F8FAFC] px-2 text-[10px] font-semibold text-[#0F172A]"
            title={selectedYear}
          >
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
            <span className="truncate">{selectedYear}</span>
          </div>
        )}

        <NotificationBell />
      </div>
    </header>
  );
};
