import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { NavItemConfig } from '../../constants/nav.js';
import { SuppressPageHeadingContext } from '../ui/PageHeader.js';

export function SecondaryScreenAdapter({
  item,
  fallbackPath,
  useHistoryBack = true,
  children,
}: {
  item: NavItemConfig;
  fallbackPath: string;
  useHistoryBack?: boolean;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const Icon = item.icon;

  const goBack = () => {
    const historyIndex =
      typeof window !== 'undefined' &&
      typeof window.history.state?.idx === 'number'
        ? window.history.state.idx
        : 0;

    if (useHistoryBack && historyIndex > 0) {
      navigate(-1);
      return;
    }
    navigate(fallbackPath);
  };

  return (
    <div>
      <header className="mb-3 flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1.5 shadow-xs lg:hidden">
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
        <strong className="min-w-0 truncate text-[13px] font-bold tracking-tight text-[#0F172A]">
          {item.label}
        </strong>
      </header>

      <SuppressPageHeadingContext.Provider value>
        {children}
      </SuppressPageHeadingContext.Provider>
    </div>
  );
}
