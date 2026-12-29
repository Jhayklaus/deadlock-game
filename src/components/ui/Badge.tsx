import React from 'react';
import { clsx } from 'clsx';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline' | 'accent';
}

export const Badge = ({
  className,
  variant = 'default',
  children,
  ...props
}: BadgeProps) => {
  const baseStyles = 'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold';

  const variants = {
    default: 'bg-pit/45 text-ink',
    accent: 'bg-accent text-print',
    success: 'bg-success text-print',
    warning: 'bg-warning text-print',
    danger: 'bg-danger text-print',
    info: 'bg-info text-print',
    outline: 'border-2 border-ink/25 text-ink',
  };

  return (
    <span className={clsx(baseStyles, variants[variant], className)} {...props}>
      {children}
    </span>
  );
};
