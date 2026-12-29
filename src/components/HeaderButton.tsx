import type { ButtonHTMLAttributes } from 'react';
import { clsx } from 'clsx';
import type { LucideIcon } from 'lucide-react';

/** The square keys along the top. The words join in when there is room. */
export function HeaderButton({ icon: Icon, label, text, className, ...rest }: {
  icon: LucideIcon;
  label: string;
  text?: string;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      title={label}
      aria-label={label}
      className={clsx(
        'inline-flex h-11 min-w-[2.75rem] items-center justify-center gap-2 rounded-2xl px-3 text-sm font-extrabold text-ink key key-surface',
        className
      )}
      {...rest}
    >
      <Icon size={19} strokeWidth={2.5} className="shrink-0" />
      {text && <span className="hidden md:inline">{text}</span>}
    </button>
  );
}
