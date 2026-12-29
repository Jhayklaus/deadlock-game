import { clsx } from 'clsx';

/** A few choices side by side in a tray, with the chosen one lifted out as paper. */
export const segTray = 'flex gap-1.5 rounded-2xl bg-pit/40 p-1.5';

export const segItem = (on: boolean, className?: string) => clsx(
  'flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3.5 font-extrabold transition-colors',
  on ? 'bg-paper text-print' : 'text-ink-muted hover:text-ink',
  className
);
