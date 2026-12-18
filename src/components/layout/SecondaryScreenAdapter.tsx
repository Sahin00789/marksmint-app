import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import type { NavItemConfig } from '../../constants/nav.js';
import { SuppressPageHeadingContext } from '../ui/PageHeader.js';

/** Browser history index, or 0 when the platform does not expose one. */
export function getHistoryIndex(): number {
  if (typeof window === 'undefined') return 0;
  const idx = window.history.state?.idx;
  return typeof idx === 'number' ? idx : 0;
}

type SecondaryScreenTopbarProps = {
  item: NavItemConfig;
  fallbackPath: string;
  useHistoryBack?: boolean;
  /**
   * History index captured when the workspace shell mounted. Only entries
   * pushed after this point are guaranteed to be inside the app.
   */
  initialHistoryIndex?: number;
};

/** Fixed mobile back header for secondary (management/profile) screens. */
export function SecondaryScreenTopbar({
  item,
  fallbackPath,
  useHistoryBack = true,
  initialHistoryIndex = 0,
}: SecondaryScreenTopbarProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const Icon = item.icon;

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await queryClient.refetchQueries({ type: 'active' });
    } finally {
      setRefreshing(false);
    }
  };

  const goBack = () => {
    // `idx > 0` is not enough: after a deep link or reload the previous entry
    // can belong to another site, so going back would leave the app. Only use
    // history when the app itself pushed entries since it mounted; otherwise
    // fall back to the remembered parent screen (replacing the entry so the
    // back stack cannot loop).
    if (useHistoryBack && getHistoryIndex() > initialHistoryIndex) {
      navigate(-1);
      return;
    }
    navigate(fallbackPath, { replace: true });
  };

  return (
    <header className="sticky top-0 z-20 flex flex-none items-center gap-2 border-b border-[#E2E8F0] bg-white px-3 py-2 shadow-xs lg:hidden">
      <button
        type="button"
        onClick={goBack}
        aria-label={`Back from ${item.label}`}
        className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#536177] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
      >
        <ArrowLeft size={16} />
      </button>
      <span
        aria-hidden="true"
        className="flex h-8 w-8 flex-none items-center justify-center rounded-lg"
        style={{ backgroundColor: item.accent.soft, color: item.accent.solid }}
      >
        <Icon size={15} strokeWidth={2.4} />
      </span>
      <strong className="min-w-0 flex-1 truncate text-[13px] font-bold tracking-tight text-[#0F172A]">
        {item.label}
      </strong>
      <button
        type="button"
        onClick={() => void handleRefresh()}
        disabled={refreshing}
        aria-label={refreshing ? 'Refreshing data' : 'Refresh data'}
        className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#536177] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] disabled:cursor-not-allowed disabled:opacity-70"
      >
        <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
      </button>
    </header>
  );
}

export function SecondaryScreenAdapter({
  children,
  ...props
}: SecondaryScreenTopbarProps & { children: ReactNode }) {
  return (
    <div>
      <SecondaryScreenTopbar {...props} />

      <SuppressPageHeadingContext.Provider value>
        {children}
      </SuppressPageHeadingContext.Provider>
    </div>
  );
}
