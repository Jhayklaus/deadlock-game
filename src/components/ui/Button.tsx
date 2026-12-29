import React from 'react';
import { clsx } from 'clsx';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'accent' | 'primary' | 'secondary' | 'paper' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  isLoading?: boolean;
  fullWidth?: boolean;
}

/**
 * A button is a key: it has a side, and it goes down when you press it.
 *
 * `accent` is the one thing to do next on a screen. `secondary` is everything
 * else you can press, `paper` is for a pressed-card look on dark trays.
 */
const VARIANTS = {
  accent: 'key text-print',
  primary: 'key text-print',
  paper: 'key key-paper text-print',
  danger: 'key key-danger text-white',
  secondary: 'key key-surface text-ink',
  ghost: 'text-ink-muted hover:bg-ink/10 hover:text-ink',
  outline: 'border-2 border-ink/25 text-ink hover:border-ink/50 hover:bg-ink/5',
};

const SIZES = {
  sm: 'min-h-[40px] px-4 text-sm rounded-xl',
  md: 'min-h-[48px] px-5 text-base-size rounded-2xl',
  lg: 'min-h-[60px] px-8 text-xl rounded-2xl',
  icon: 'h-12 w-12 rounded-2xl',
};

export const Button = ({
  className,
  variant = 'accent',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  children,
  disabled,
  ...props
}: ButtonProps) => (
  <button
    className={clsx(
      'relative inline-flex items-center justify-center gap-2.5 font-extrabold leading-tight',
      'transition-[transform,box-shadow,filter,background-color,border-color] duration-100',
      'disabled:cursor-not-allowed disabled:opacity-45 disabled:saturate-50',
      VARIANTS[variant],
      SIZES[size],
      fullWidth && 'w-full',
      className
    )}
    disabled={disabled || isLoading}
    {...props}
  >
    {isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
    {children}
  </button>
);
