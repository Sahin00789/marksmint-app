import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { NavItemConfig } from '../../constants/nav.js';

export interface MobileBottomNavProps {
  primaryItems: NavItemConfig[];
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ primaryItems }) => {
  const location = useLocation();

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      style={{ gridTemplateColumns: `repeat(${primaryItems.length}, minmax(0, 1fr))` }}
      className="fixed inset-x-0 bottom-0 z-30 grid border-t border-[#E2E8F0] bg-white/97 backdrop-blur-md px-1 pt-0.5 pb-[calc(4px+env(safe-area-inset-bottom))] lg:hidden shadow-lg select-none"
    >
      {primaryItems.map((item) => {
        const Icon = item.icon;
        const isActive =
          location.pathname === item.path ||
          location.pathname.startsWith(`${item.path}/`);

        return (
          <Link
            key={item.id}
            to={item.path}
            aria-current={isActive ? 'page' : undefined}
            style={
              isActive
                ? {
                    backgroundColor: item.accent.soft,
                    color: item.accent.solid,
                  }
                : undefined
            }
            className={`flex flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 py-1 transition-all ${
              isActive ? 'font-bold' : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            <Icon size={16} strokeWidth={isActive ? 2.5 : 2} />
            <span className="text-[9px] font-semibold tracking-tight">{item.short}</span>
          </Link>
        );
      })}
    </nav>
  );
};
