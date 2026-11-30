import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  ShieldCheck,
  Ban,
  UserCheck,
  UserX,
  type LucideIcon,
} from 'lucide-react';

export type StatusType =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'VERIFIED'
  | 'APPROVED'
  | 'COMPLETED'
  | 'REJECTED'
  | 'PUBLISHED'
  | 'NOT_ENTERED'
  | 'MISSING'
  | 'PRESENT'
  | 'ABSENT'
  | 'EXEMPTED'
  | 'LEAVE'
  | 'HALF_DAY'
  | 'ACTIVE'
  | 'PLANNED'
  | 'CLOSED'
  | 'LOCKED'
  | 'UNLOCKED'
  | 'UNPUBLISHED'
  | 'STALE_SOURCE';

interface BadgeConfig {
  label: string;
  icon: LucideIcon;
  classes: string;
}

const BADGE_CONFIGS: Record<StatusType, BadgeConfig> = {
  DRAFT: {
    label: 'Draft',
    icon: FileText,
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  SUBMITTED: {
    label: 'Awaiting approval',
    icon: Clock,
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  VERIFIED: {
    label: 'Verified',
    icon: CheckCircle2,
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  APPROVED: {
    label: 'Approved',
    icon: CheckCircle2,
    classes: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  COMPLETED: {
    label: 'Completed',
    icon: CheckCircle2,
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  REJECTED: {
    label: 'Returned for correction',
    icon: AlertTriangle,
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  PUBLISHED: {
    label: 'Published',
    icon: ShieldCheck,
    classes: 'bg-emerald-600 text-white border-emerald-700 shadow-xs font-semibold',
  },
  NOT_ENTERED: {
    label: 'Not entered',
    icon: Clock,
    classes: 'bg-transparent text-slate-500 border-dashed border-slate-300',
  },
  MISSING: { label: 'Missing', icon: AlertTriangle, classes: 'bg-rose-50 text-rose-700 border-rose-200' },
  PRESENT: {
    label: 'Present',
    icon: UserCheck,
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  ABSENT: {
    label: 'Absent',
    icon: UserX,
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  EXEMPTED: {
    label: 'Exempted',
    icon: Ban,
    classes: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  LEAVE: {
    label: 'Leave',
    icon: Clock,
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  HALF_DAY: {
    label: 'Half Day (0.5)',
    icon: Clock,
    classes: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
  ACTIVE: {
    label: 'Active',
    icon: CheckCircle2,
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  PLANNED: {
    label: 'Planned',
    icon: Clock,
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  CLOSED: {
    label: 'Closed',
    icon: Ban,
    classes: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  LOCKED: {
    label: 'Locked',
    icon: ShieldCheck,
    classes: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  UNLOCKED: {
    label: 'Unlocked',
    icon: CheckCircle2,
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  UNPUBLISHED: {
    label: 'Not published',
    icon: Clock,
    classes: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  STALE_SOURCE: {
    label: 'Out of date — review required',
    icon: AlertTriangle,
    classes: 'bg-rose-50 text-rose-700 border-rose-300 font-semibold',
  },
};

export interface BadgeProps {
  status: StatusType;
  customLabel?: string;
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({ status, customLabel, size = 'md' }) => {
  const config = BADGE_CONFIGS[status] || {
    label: status,
    icon: Clock,
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const Icon = config.icon;
  const isSm = size === 'sm';

  return (
    <span
      className={`inline-flex items-center gap-1.5 border rounded-full ${
        isSm ? 'px-2 py-0.5 text-[11px] h-5' : 'px-2.5 py-1 text-xs h-6'
      } ${config.classes} font-medium select-none tracking-tight transition-all`}
    >
      <Icon className={isSm ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      <span>{customLabel || config.label}</span>
    </span>
  );
};
