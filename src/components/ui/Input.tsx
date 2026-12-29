import React from 'react';
import { clsx } from 'clsx';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, ...props }, ref) => {
    return (
      <input
        ref={ref}
        aria-invalid={error || undefined}
        className={clsx(
          // Somewhere to write, so it is the colour of paper.
          'flex h-14 w-full rounded-2xl bg-paper px-5 text-lg font-bold text-print inset-tray',
          'placeholder:font-medium placeholder:text-print/45',
          'disabled:cursor-not-allowed disabled:opacity-50',
          error && 'ring-4 ring-danger',
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';
