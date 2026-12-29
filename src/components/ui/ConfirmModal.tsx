import type { ReactNode } from 'react';
import { Prop } from '../art';
import type { PropId } from '../art';
import { Button } from './Button';
import { Modal } from './Modal';

/**
 * Asks before doing something that cannot be undone.
 *
 * Use this rather than the browser's own confirm(), which looks like somebody
 * else's website and stops every clock on the page until it is answered. On the
 * host's computer that is everybody's clock.
 */
export function ConfirmModal({ isOpen, title, children, art, yes, no, onYes, onNo }: {
  isOpen: boolean;
  title: string;
  children: ReactNode;
  art: PropId;
  yes: string;
  no: string;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <Modal isOpen={isOpen} onClose={onNo} title={title} className="max-w-md">
      <div className="px-5 pb-6">
        <div className="flex items-center gap-4">
          <Prop id={art} className="h-28 w-28 shrink-0 object-contain" />
          <p className="text-base-size leading-relaxed text-ink">{children}</p>
        </div>
        <div className="mt-5 flex gap-3">
          {/* The safe one is under your thumb when you press Enter without reading. */}
          <Button variant="secondary" className="flex-1" onClick={onNo} data-first>{no}</Button>
          <Button variant="danger" className="flex-1" onClick={onYes}>{yes}</Button>
        </div>
      </div>
    </Modal>
  );
}
