import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { NavItemConfig } from '../../constants/nav.js';

export interface MobileBottomNavProps {
  primaryItems: NavItemConfig[];
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ primaryItems }) => {
  const location = useLocation();

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E8F0]/80 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-20px_rgba(15,23,42,0.35)] backdrop-blur-xl lg:hidden"
    >
      <div className="mx-auto flex w-full max-w-lg items-stretch gap-1 px-2 py-1.5">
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
              className={`group relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] active:scale-[0.97] ${
                isActive ? 'font-bold' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
              style={isActive ? { color: item.accent.text } : undefined}
            >
              {isActive && (
                <motion.span
                  layoutId="mobile-bottom-nav-active"
                  aria-hidden
                  className="absolute inset-0 rounded-xl"
                  style={{ backgroundColor: item.accent.soft }}
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}

              <span
                className={`relative flex h-6 w-6 items-center justify-center rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-white shadow-sm ring-1 ring-black/5'
                    : 'group-hover:bg-[#F1F5F9]'
                }`}
              >
                <Icon size={18} strokeWidth={isActive ? 2.5 : 2} />
              </span>

              <span className="relative max-w-full truncate text-[9.5px] font-semibold tracking-tight">
                {item.short}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};
