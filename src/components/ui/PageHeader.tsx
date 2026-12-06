import React from 'react';
import { type LucideIcon } from 'lucide-react';

export const SuppressPageHeadingContext = React.createContext(false);

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

export interface PageHeaderProps {
  title: string;
  /** @deprecated Screen titles no longer show supporting text. */
  description?: React.ReactNode;
  /** @deprecated Screen titles no longer show supporting text. */
  help?: React.ReactNode;
  /** @deprecated Screen titles no longer show breadcrumbs. */
  breadcrumbs?: BreadcrumbItem[];
  icon?: LucideIcon;
  iconAccent?: { solid: string; soft: string };
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  icon: Icon,
  iconAccent,
  actions,
}) => {
  const suppressPageHeading = React.useContext(SuppressPageHeadingContext);

  if (suppressPageHeading && !actions) return null;

  return (
    <div className="border-b border-[#E2E8F0] pb-5 mb-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        {!suppressPageHeading && (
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
            <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">{title}</h1>
          </div>
        )}

        {actions && (
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2.5 sm:ml-auto sm:w-auto sm:justify-end">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};
