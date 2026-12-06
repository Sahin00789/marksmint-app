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
      className="fixed inset-x-0 bottom-0 z-30 lg:hidden"
    >
      {/* Soft fade keeps page content legible behind the floating dock. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white via-white/90 to-transparent"
      />

      <div className="relative mx-auto w-full max-w-lg px-3 pb-[calc(8px+env(safe-area-inset-bottom))] pt-2">
        <div className="flex items-stretch gap-1 rounded-[22px] border border-[#E2E8F0]/90 bg-white/95 p-1.5 shadow-[0_18px_40px_-20px_rgba(15,23,42,0.35)] ring-1 ring-white/70 backdrop-blur-xl">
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
                className={`group relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[16px] px-1 py-2 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] active:scale-[0.97] ${
                  isActive ? 'font-bold' : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
                style={isActive ? { color: item.accent.text } : undefined}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-bottom-nav-active"
                    aria-hidden
                    className="absolute inset-0 rounded-[16px]"
                    style={{ backgroundColor: item.accent.soft }}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}

                <span
                  className={`relative flex h-8 w-8 items-center justify-center rounded-xl transition-all duration-200 ${
                    isActive
                      ? 'bg-white shadow-sm ring-1 ring-black/5'
                      : 'group-hover:bg-[#F1F5F9]'
                  }`}
                >
                  <Icon size={18} strokeWidth={isActive ? 2.5 : 2} />
                </span>

                <span className="relative max-w-full truncate text-[10px] font-semibold tracking-tight">
                  {item.short}
                </span>

                {isActive && (
                  <span
                    aria-hidden
                    className="absolute bottom-0.5 h-1 w-4 rounded-full"
                    style={{ backgroundColor: item.accent.solid }}
                  />
                )}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
