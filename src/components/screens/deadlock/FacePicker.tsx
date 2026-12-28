import { useRef } from 'react';
import { useGameStore } from '../../../lib/store';
import { networkManager } from '../../../lib/network';
import CrewPortrait from './CrewPortrait';
import { useSuits } from './useSuits';

/** Whose face a Mimic would like to borrow. */
export default function FacePicker({ onClose }: { onClose: () => void }) {
  const { players, myId, teammates } = useGameStore(state => ({
    players: state.players, myId: state.myId, teammates: state.deadlock.teammates,
  }));
  const suits = useSuits();
  const row = useRef<HTMLDivElement>(null);
  const faces = Object.values(players).filter(p => p.isAlive && p.id !== myId && !teammates.includes(p.id));

  const move = (step: number) => {
    const buttons = [...(row.current?.querySelectorAll('button') ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(at + step + buttons.length) % buttons.length]?.focus();
  };

  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center p-3 sm:items-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose a disguise"
        className="relative max-h-full w-full max-w-xl overflow-y-auto rounded-2xl border border-danger/50 bg-elevated p-4 text-center shadow-2xl
          animate-in fade-in slide-in-from-bottom-4 duration-200"
      >
        <h3 className="font-heading text-lg font-semibold text-ink">Who do you want to be?</h3>
        <p className="mb-3 text-sm text-ink-muted">Fifteen seconds in their suit, under their name. Anyone watching will see you change.</p>
        <div
          ref={row}
          className="grid grid-cols-3 gap-2 sm:grid-cols-5"
          onKeyDown={e => {
            const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
            if (step) { e.preventDefault(); move(step); }
          }}
        >
          {faces.map((p, i) => (
            <button
              key={p.id}
              type="button"
              autoFocus={i === 0}
              onClick={() => { networkManager.sendDeadlockAbility(p.id); onClose(); }}
              className="flex min-h-[44px] flex-col items-center gap-1 rounded-xl border border-edge/60 bg-base/60 px-1 pb-2 pt-2.5 text-xs font-semibold text-ink
                transition-colors hover:border-danger focus-visible:border-danger focus-visible:bg-danger/15"
            >
              <CrewPortrait suit={suits[p.id] ?? 0} size={60} />
              <span className="w-full truncate">{p.name}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose} className="mt-3 min-h-[44px] rounded-lg px-5 text-sm font-semibold text-ink-muted hover:text-ink">
          Stay as you are
        </button>
      </div>
    </div>
  );
}
