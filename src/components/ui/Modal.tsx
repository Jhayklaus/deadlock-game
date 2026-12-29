import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { clsx } from 'clsx';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const Modal = ({ isOpen, onClose, title, children, className }: ModalProps) => {
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  // The keyboard comes in with it, and goes back to where it was afterwards.
  useEffect(() => {
    if (!isOpen) return;
    const before = document.activeElement as HTMLElement | null;
    (box.current?.querySelector<HTMLElement>('[data-first]') ?? box.current)?.focus();
    return () => before?.focus?.();
  }, [isOpen]);

  // Escape closes the dialog, and Tab goes round inside it — expected of anything modal.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab' || !box.current) return;
      const stops = [...box.current.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary')]
        .filter(el => !el.hasAttribute('disabled') && el.offsetParent);
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const edge = e.shiftKey ? at <= 0 : at === -1 || at === stops.length - 1;
      if (!edge || !stops.length) return;
      e.preventDefault();
      stops[e.shiftKey ? stops.length - 1 : 0].focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <div
        className="absolute inset-0 bg-pit/80 animate-in fade-in duration-200"
        onClick={onClose}
      />
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-takes-keys
        className={clsx(
          'relative w-full outline-none max-w-2xl rounded-[28px] bg-base solid-shadow-lg',
          'flex flex-col max-h-[90vh] overflow-hidden',
          'animate-in fade-in zoom-in-95 slide-in-from-bottom-2 duration-300',
          className
        )}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-4 shrink-0">
          <div id={titleId} className="font-display text-xl text-ink">{title}</div>
          <button
            onClick={onClose}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl key key-surface text-ink"
            aria-label="Close"
          >
            <X size={20} strokeWidth={3} />
          </button>
        </div>
        <div className="overflow-y-auto flex-1">{children}</div>
      </div>
    </div>,
    document.body
  );
};
