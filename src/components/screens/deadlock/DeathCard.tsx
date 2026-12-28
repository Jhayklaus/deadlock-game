import { useEffect } from 'react';
import { useGameStore } from '../../../lib/store';
import { sideOf } from '../../../data/stationRoles';
import CrewPortrait from './CrewPortrait';

/** The last thing you see alive: who did it. */
export default function DeathCard({ onClose }: { onClose: () => void }) {
  const { players, myId, myKilledBy, myDeathReason, side, colors } = useGameStore(state => ({
    players: state.players,
    myId: state.myId,
    myKilledBy: state.myKilledBy,
    myDeathReason: state.myDeathReason,
    side: sideOf(state.myModeRoleId),
    colors: state.deadlock.colors,
  }));
  const killer = Object.values(players).find(p => p.name === myKilledBy);

  useEffect(() => {
    const t = setTimeout(onClose, 4200);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <button
      type="button"
      onClick={onClose}
      className="absolute inset-0 z-40 flex w-full cursor-pointer flex-col items-center justify-center bg-red-950/80 animate-in fade-in duration-200"
    >
      <span className="flex w-full items-end justify-center gap-6 border-y-4 border-red-500/70 bg-black/80 py-8 animate-in zoom-in-95 duration-300 sm:gap-14">
        {killer && <CrewPortrait suit={colors[killer.id] ?? 0} size={150} />}
        <CrewPortrait suit={colors[myId] ?? 0} size={92} pose="body" />
      </span>
      <span className="mt-6 px-4 text-center font-display text-3xl text-red-200 sm:text-4xl">
        {myKilledBy ? `${myKilledBy} killed you` : 'You are dead'}
      </span>
      <span className="mt-2 max-w-sm px-4 text-center text-sm text-red-100/80">
        {!myKilledBy && myDeathReason && <span className="mb-1 block text-[1rem] text-red-100">{myDeathReason}</span>}
        You are a ghost now. Walls will not stop you
        {side === 'crew' ? ', and finishing your tasks still helps the crew.' : side === 'impostor' ? ', and you can still sabotage.' : '.'}
      </span>
    </button>
  );
}
