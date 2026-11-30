import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { NavItemConfig } from '../../constants/nav.js';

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
      <header className="mb-4 flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 shadow-xs lg:hidden">
        <button
          type="button"
          onClick={goBack}
          aria-label={`Back from ${item.label}`}
          className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-[10px] border border-[#CBD5E1] bg-[#F8FAFC] text-[#536177] transition-colors hover:bg-[#F1F5F9]"
        >
          <ArrowLeft size={17} />
        </button>

        <span
          className="flex h-9 w-9 flex-none items-center justify-center rounded-[10px]"
          style={{ backgroundColor: item.accent.soft, color: item.accent.solid }}
        >
          <Icon size={16} strokeWidth={2.4} />
        </span>

        <span className="min-w-0">
          <span className="block text-[9px] font-bold uppercase tracking-[0.14em] text-[#8b97aa]">
            {item.crumb}
          </span>
          <strong className="block truncate text-sm font-bold tracking-tight text-[#0F172A]">
            {item.label}
          </strong>
        </span>
      </header>

      {children}
    </div>
  );
}
