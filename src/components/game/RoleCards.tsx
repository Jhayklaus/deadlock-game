import { ReactNode } from 'react';
import { clsx } from 'clsx';
import { useGameStore } from '../../lib/store';
import { roleLook } from '../../data/roleLook';
import type { Tone } from '../../lib/watching';
import { RoleArt } from '../art';

/** Ink on card stock, dark enough to read in every room. */
export const TONE_INK: Record<Tone, string> = {
  good: 'text-[#0d6a52]',
  odd: 'text-[#7a35b8]',
  bad: 'text-[#c01f38]',
};

/**
 * Your card, dealt face down and turned over.
 *
 * The same card in every game: the figure on top, who you are, and whatever
 * else you were given to keep to yourself.
 */
export function DealtCard({ role, side, children, waiting, wide }: {
  /** Role id, as the game knows it. */
  role: string;
  /** Whose side that is, in a few words. */
  side: string;
  children?: ReactNode;
  /** What everyone is waiting for. */
  waiting: string;
  wide?: boolean;
}) {
  const mode = useGameStore(state => state.gameMode);
  const look = roleLook(mode, role);

  return (
    <div className={clsx('mx-auto w-full', wide ? 'max-w-3xl' : 'max-w-sm')}>
      <div className="deal">
        <div className="deal-back" aria-hidden="true">
          <img src="/art/badge.webp" alt="" className="h-28 w-28 rounded-[28px]" />
        </div>
        <article className={clsx(
          'deal-front overflow-hidden rounded-[32px] bg-paper text-print solid-shadow-lg',
          wide && 'md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]'
        )}>
          <div className={clsx('relative overflow-hidden', wide && 'grid place-items-end')} style={{ backgroundColor: look.back }}>
            <span className="sunburst absolute inset-0" aria-hidden="true" />
            <RoleArt role={look.art} className={clsx('relative mx-auto h-auto', wide ? 'w-56 md:w-full' : 'w-[82%] max-w-[300px]')} />
          </div>
          <div className={clsx('px-6 pb-7 pt-5', wide ? 'text-left' : 'text-center')}>
            <p className={clsx('font-extrabold', TONE_INK[look.tone])}>{side}</p>
            <h1 className="mt-1 font-display text-display leading-none sm:text-display-lg">{look.name}</h1>
            {children}
          </div>
        </article>
      </div>
      <p className="mt-7 text-center font-bold text-ink-muted">{waiting}</p>
    </div>
  );
}

/** A small round-cornered portrait of a role, on its own colour. */
export function RoleChip({ role, className }: { role: string; className?: string }) {
  const mode = useGameStore(state => state.gameMode);
  const look = roleLook(mode, role);
  return (
    <span className={clsx('block shrink-0 overflow-hidden', className)} style={{ backgroundColor: look.back }}>
      <RoleArt role={look.art} className="h-full w-full object-cover" />
    </span>
  );
}
