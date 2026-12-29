import { useEffect } from 'react';
import { useGameStore } from '../../../lib/store';
import { sideOf } from '../../../data/stationRoles';
import { CrewArt } from '../../art';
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
      className="absolute inset-0 z-40 flex w-full cursor-pointer flex-col items-center justify-center overflow-hidden bg-[#a3142c] animate-in fade-in duration-200"
    >
      <span className="sunburst absolute inset-0 opacity-40" aria-hidden="true" />
      <span className="relative flex items-end justify-center gap-4 sm:gap-10 sideways:gap-6">
        {killer && <CrewArt suit={colors[killer.id] ?? 0} className="h-56 w-56 animate-pop sm:h-80 sm:w-80 sideways:h-40 sideways:w-40" />}
        <span className="pb-4"><CrewPortrait suit={colors[myId] ?? 0} size={92} pose="body" /></span>
      </span>
      <span className="relative -mt-3 animate-stamp rounded-3xl bg-paper px-7 py-4 text-center font-display text-3xl text-print shadow-[0_8px_0_#4d0512] sm:text-5xl">
        {myKilledBy ? `${myKilledBy} killed you` : 'You are dead'}
      </span>
      <span className="relative mt-6 max-w-md px-5 text-center text-lg font-bold leading-snug text-paper">
        {!myKilledBy && myDeathReason && <span className="mb-1 block">{myDeathReason}</span>}
        You are a ghost now. Walls will not stop you
        {side === 'crew' ? ', and finishing your tasks still helps the crew.' : side === 'impostor' ? ', and you can still sabotage.' : '.'}
      </span>
    </button>
  );
}
