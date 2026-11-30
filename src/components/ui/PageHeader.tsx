import React from 'react';
import { type LucideIcon, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

export interface PageHeaderProps {
  title: string;
  description?: React.ReactNode;
  /** A second, quieter line for constraints or where to go next. */
  help?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  icon?: LucideIcon;
  iconAccent?: { solid: string; soft: string };
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  help,
  breadcrumbs,
  icon: Icon,
  iconAccent,
  actions,
}) => {
  return (
    <div className="border-b border-[#E2E8F0] pb-5 mb-6">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav className="flex items-center gap-1.5 text-xs text-[#64748B] mb-2 font-medium">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={crumb.label}>
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />}
              {crumb.path ? (
                <Link to={crumb.path} className="hover:text-[#0F172A] transition-colors">
                  {crumb.label}
                </Link>
              ) : (
                <span className="text-[#0F172A] font-semibold">{crumb.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          {Icon && (
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
              style={{
                backgroundColor: iconAccent?.soft || '#F1F5F9',
                color: iconAccent?.solid || '#0F766E',
              }}
            >
              <Icon className="w-5 h-5" />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">{title}</h1>
            {description && (
              <div className="mt-0.5 max-w-2xl text-sm leading-6 text-[#64748B]">{description}</div>
            )}
            {help && (
              <div className="mt-1 flex items-start gap-1.5 text-[11px] leading-5 text-[#94A3B8]">{help}</div>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2.5 sm:ml-auto sm:w-auto sm:justify-end">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};
