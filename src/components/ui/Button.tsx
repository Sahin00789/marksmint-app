import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Spinner } from '../motion/Spinner.js';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
type ButtonSize = 'xs' | 'sm' | 'md';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-[#0F766E] text-white border-transparent hover:bg-[#115E59] focus-visible:outline-[#0F766E]',
  secondary:
    'bg-[#F1F5F9] text-[#0F172A] border-transparent hover:bg-[#E2E8F0] focus-visible:outline-[#64748B]',
  danger:
    'bg-rose-600 text-white border-transparent hover:bg-rose-700 focus-visible:outline-rose-600',
  ghost:
    'bg-transparent text-[#0F766E] border-transparent hover:bg-teal-50 focus-visible:outline-[#0F766E]',
  outline:
    'bg-white text-[#0F172A] border-[#CBD5E1] hover:bg-[#F8FAFC] focus-visible:outline-[#64748B]',
};

const SIZES: Record<ButtonSize, string> = {
  xs: 'h-7 px-2.5 text-[11px] gap-1',
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading = false, className = '', children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center rounded-lg border font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {loading && <Spinner className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
});
