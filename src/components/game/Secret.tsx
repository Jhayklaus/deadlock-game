import { useState } from 'react';
import { clsx } from 'clsx';
import { Eye, EyeOff } from 'lucide-react';
import { useGameStore } from '../../lib/store';
import { roleLook } from '../../data/roleLook';
import { RoleChip, TONE_INK } from './RoleCards';

/** Where you are on the scale, from one end to the other. */
export function Scale({ value, low, high }: { value: number; low: string; high: string }) {
  const at = Math.max(0, Math.min(100, value));
  return (
    <div>
      <p className="text-center font-display text-display-lg leading-none">{value}</p>
      <div className="relative mt-3 h-5 rounded-full bg-print/15">
        {[25, 50, 75].map(t => <span key={t} className="absolute top-1 h-3 w-0.5 rounded bg-print/25" style={{ left: `${t}%` }} />)}
        <span className="absolute -top-1.5 h-8 w-4 -translate-x-1/2 rounded-full bg-[#e5344a] ring-4 ring-paper" style={{ left: `${at}%` }} />
      </div>
      <div className="mt-2.5 flex justify-between gap-4 text-sm font-bold leading-tight text-print/70">
        <span className="max-w-[45%] text-left">1: {low}</span>
        <span className="max-w-[45%] text-right">100: {high}</span>
      </div>
    </div>
  );
}

/** Whatever this game gave you to keep to yourself, printed on card. */
export function SecretFace() {
  const { mode, role, word, category, number } = useGameStore(state => ({
    mode: state.gameMode,
    role: state.myModeRoleId,
    word: state.myAssignedWord,
    category: state.myAssignedCategory,
    number: state.myAssignedNumber,
  }));

  if (mode === 'frequency_spy') {
    // The topic travels as the word, and the two ends of the scale as the category.
    const [low, high] = (category ?? 'Low|High').split('|');
    return (
      <div>
        <p className="mb-3 text-center text-lg font-extrabold leading-snug">{word ?? 'The topic'}</p>
        {number !== null && <Scale value={number} low={low} high={high} />}
      </div>
    );
  }

  const none = role === 'impostor' || role === 'blank';
  return (
    <div className="text-center">
      <p className="text-sm font-extrabold text-print/55">{mode === 'word_impostor' && category ? category : 'Your word'}</p>
      <p className={clsx('mt-1 break-words font-display text-display leading-tight', none && 'text-print/35')}>
        {role === 'impostor' ? '???' : role === 'blank' ? 'No word' : word ?? '...'}
      </p>
    </div>
  );
}

/** The card you hold while everybody talks. It can be put face down. */
export function SecretInHand() {
  const { mode, role } = useGameStore(state => ({ mode: state.gameMode, role: state.myModeRoleId }));
  const [hidden, setHidden] = useState(false);
  if (!role) return null;
  const look = roleLook(mode, role);

  return (
    <section aria-label="Your card" className="overflow-hidden rounded-[28px] bg-paper text-print solid-shadow-sm">
      <div className="flex items-center gap-3 p-3 pr-3.5">
        {hidden
          ? <span className="h-14 w-14 shrink-0 rounded-2xl bg-print/10" />
          : <RoleChip role={role} className="h-14 w-14 rounded-2xl" />}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-print/55">Your card</p>
          <p className={clsx('truncate font-display text-lg leading-tight', !hidden && TONE_INK[look.tone])}>{hidden ? 'Face down' : look.name}</p>
        </div>
        <button
          onClick={() => setHidden(h => !h)}
          aria-label={hidden ? 'Show your card' : 'Hide your card'}
          title={hidden ? 'Show your card' : 'Hide your card'}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-print/10 hover:bg-print/20"
        >
          {hidden ? <Eye size={20} strokeWidth={2.5} /> : <EyeOff size={20} strokeWidth={2.5} />}
        </button>
      </div>
      {!hidden && <div className="border-t-2 border-dashed border-print/20 px-5 pb-5 pt-4"><SecretFace /></div>}
    </section>
  );
}
