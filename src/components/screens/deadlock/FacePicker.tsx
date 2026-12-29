import { useRef } from 'react';
import { VenetianMask } from 'lucide-react';
import { useGameStore } from '../../../lib/store';
import { networkManager } from '../../../lib/network';
import { Avatar } from '../../art';
import Panel from './Panel';

/** Whose face a Mimic would like to borrow. */
export default function FacePicker({ onClose }: { onClose: () => void }) {
  const { players, myId, teammates } = useGameStore(state => ({
    players: state.players, myId: state.myId, teammates: state.deadlock.teammates,
  }));
  const row = useRef<HTMLDivElement>(null);
  const faces = Object.values(players).filter(p => p.isAlive && p.id !== myId && !teammates.includes(p.id));

  const move = (step: number) => {
    const buttons = [...(row.current?.querySelectorAll('button') ?? [])];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(at + step + buttons.length) % buttons.length]?.focus();
  };

  return (
    <Panel
      label="Choose a disguise"
      title="Who do you want to be?"
      note="Fifteen seconds in their suit, under their name. Anyone watching will see you change."
      icon={<VenetianMask size={24} strokeWidth={2.5} />}
      danger
      onClose={onClose}
      closeLabel="Stay as you are"
      className="max-w-xl"
    >
      <div
        ref={row}
        className="grid grid-cols-3 gap-3 pb-1 sm:grid-cols-5"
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
            className="min-w-0 rounded-3xl text-center"
          >
            <Avatar player={p} className="aspect-square w-full rounded-3xl solid-shadow-sm transition-transform hover:-translate-y-1" />
            <span className="mt-2 block truncate text-sm font-bold text-ink">{p.name}</span>
          </button>
        ))}
      </div>
    </Panel>
  );
}
