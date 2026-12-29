import type { ReactNode, Ref } from 'react';
import { clsx } from 'clsx';
import { X } from 'lucide-react';

/** Something held up in front of the station. Click past it to put it down. */
export default function Panel({ label, title, note, icon, danger, onClose, closeLabel, panelRef, className, children }: {
  /** What a screen reader calls it. */
  label: string;
  title?: ReactNode;
  note?: ReactNode;
  icon?: ReactNode;
  danger?: boolean;
  onClose: () => void;
  closeLabel: string;
  panelRef?: Ref<HTMLDivElement>;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-3">
      <div className="absolute inset-0 bg-pit/55" onClick={onClose} />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={clsx('relative max-h-full w-full animate-pop overflow-y-auto rounded-[28px] bg-surface p-5 outline-none solid-shadow-lg', className)}
      >
        <div className="mb-4 flex items-start gap-3.5">
          {icon && <span className={clsx('grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-print', danger ? 'bg-danger' : 'bg-accent')}>{icon}</span>}
          <div className="min-w-0 flex-1 self-center">
            {title && <h3 className="font-display text-lg leading-tight text-ink">{title}</h3>}
            {note && <p className="mt-0.5 leading-snug text-ink-muted">{note}</p>}
          </div>
          <button onClick={onClose} aria-label={closeLabel} className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl key key-paper text-print">
            <X size={20} strokeWidth={3} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
