import React from 'react';
import { clsx } from 'clsx';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'glass' | 'interactive' | 'outline' | 'accent';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card = ({
  className,
  variant = 'default',
  padding = 'md',
  children,
  ...props
}: CardProps) => {
  const baseStyles = 'rounded-3xl';

  const variants = {
    // A piece standing on the table.
    default: 'bg-surface solid-shadow-sm',
    // The big tray most screens are laid out on.
    glass: 'bg-elevated inset-tray !rounded-[32px]',
    interactive:
      'bg-surface solid-shadow-sm cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0.5',
    outline: 'border-2 border-dashed border-ink/20',
    accent: 'bg-paper text-print solid-shadow-sm',
  };

  const paddings = {
    none: '',
    sm: 'p-3',
    md: 'p-5',
    lg: 'p-7',
  };

  /**
   * A card you can click is a control, and has to behave like one.
   *
   * These were plain divs with an onClick: no role, no tab stop, no keyboard
   * handler. Vote targets, night targets and the mode cards are all built from
   * them, so the primary interaction of every mode could not be reached with a
   * keyboard and was announced to a screen reader as a block of text. Anything
   * the caller sets explicitly still wins.
   */
  const clickable = typeof props.onClick === 'function';
  const a11y = clickable
    ? {
        role: props.role ?? 'button',
        tabIndex: props.tabIndex ?? 0,
        onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
          props.onKeyDown?.(e);
          if (e.defaultPrevented) return;
          // Space scrolls the page by default; a button must not.
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            props.onClick?.(e as unknown as React.MouseEvent<HTMLDivElement>);
          }
        },
      }
    : {};

  return (
    <div
      className={clsx(
        baseStyles,
        variants[variant],
        paddings[padding],
        clickable && '',
        className
      )}
      {...props}
      {...a11y}
    >
      {children}
    </div>
  );
};

export const CardHeader = ({ className, children }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={clsx('mb-4 pb-1', className)}>{children}</div>
);

export const CardTitle = ({ className, children }: React.HTMLAttributes<HTMLHeadingElement>) => (
  <h3 className={clsx('text-lg font-bold text-ink', className)}>
    {children}
  </h3>
);

export const CardContent = ({ className, children }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={clsx('text-ink-muted leading-relaxed', className)}>{children}</div>
);
