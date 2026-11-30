import { Link } from 'react-router-dom';
import { Building2, ChevronRight, type LucideIcon } from 'lucide-react';
import { initials } from '../../utils/initials.js';

interface ProfileCardProps {
  title: string;
  detail: string;
  to: string;
  icon?: LucideIcon;
  avatar?: string;
  ariaLabel: string;
  isActive?: boolean;
  onClick?: () => void;
}

function ProfileCard({
  title,
  detail,
  to,
  icon: Icon,
  avatar,
  ariaLabel,
  isActive = false,
  onClick,
}: ProfileCardProps) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-current={isActive ? 'page' : undefined}
      className={`group flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14B8A6] ${
        isActive
          ? 'border-white/25 bg-white/12'
          : 'border-white/8 bg-white/5 hover:border-white/15 hover:bg-white/10'
      }`}
    >
      {avatar ? (
        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full border border-white/10 bg-[#1e3a66] text-[11px] font-bold text-white">
          {avatar}
        </span>
      ) : (
        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-[#0F766E]/18 text-[#2dd4bf]">
          {Icon && <Icon size={16} />}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] font-semibold text-[#eef3fb]">{title}</span>
        <span className="block truncate text-[10px] text-[#8ba0c2]">{detail}</span>
      </span>
      <ChevronRight
        size={14}
        className="flex-none text-[#7d92b3] transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}

export function SchoolProfileCard({
  name,
  detail,
  to,
  isActive,
  onClick,
}: {
  name: string;
  detail: string;
  to: string;
  isActive?: boolean;
  onClick?: () => void;
}) {
  return (
    <ProfileCard
      title={name || 'Institution'}
      detail={detail || 'School profile'}
      to={to}
      icon={Building2}
      ariaLabel="Open school profile"
      isActive={isActive}
      onClick={onClick}
    />
  );
}

export function UserProfileCard({
  fullName,
  email,
  detail,
  to,
  isActive,
  onClick,
}: {
  fullName: string;
  email: string;
  detail: string;
  to: string;
  isActive?: boolean;
  onClick?: () => void;
}) {
  return (
    <ProfileCard
      title={fullName || 'User'}
      detail={detail || email}
      to={to}
      avatar={initials(fullName || 'User')}
      ariaLabel="Open my profile"
      isActive={isActive}
      onClick={onClick}
    />
  );
}
