import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useGameStore } from '../../../lib/store';
import { stationScore } from '../../../lib/station/score';
import { networkManager } from '../../../lib/network';
import CrewPortrait from './CrewPortrait';

/** The same scatter every time, without anybody having to place ninety stars. */
const scatter = (i: number, seed: number) => ((Math.sin(i * seed) * 43758.5453) % 1 + 1) % 1 * 100;

/** Out of the airlock they go. Or nobody does. */
export default function Ejection() {
  const { result, players, colors } = useGameStore(state => ({
    result: state.eliminationResult,
    players: state.players,
    colors: state.deadlock.colors,
  }));
  const stars = useMemo(
    () => Array.from({ length: 90 }, (_, i) => ({
      left: scatter(i, 12.9898), top: scatter(i, 78.233), size: i % 9 === 0 ? 6 : i % 4 === 0 ? 4 : 2, dim: 0.3 + ((i * 13) % 70) / 100,
    })),
    []
  );
  const someoneGone = !!result?.eliminatedId;
  useEffect(() => { if (someoneGone) stationScore.sting('eject'); }, [someoneGone]);

  if (!result) return null;
  const gone = result.eliminatedId ? players[result.eliminatedId] : null;
  // A watching host already knows, so there is no use being coy about it.
  const role = result.revealedRole ?? (gone && networkManager.observe()?.roleNames[gone.id]);

  return createPortal(
    <div data-theme="deadlock" className="fixed inset-0 z-50 overflow-hidden bg-[#130c33] font-sans" role="status">
      {stars.map((s, i) => (
        <span key={i} className="absolute rounded-full bg-paper" style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, opacity: s.dim }} />
      ))}
      {/* Somebody else's planet, and a long way down. */}
      <span aria-hidden="true" className="absolute -bottom-[95vmax] left-1/2 h-[120vmax] w-[120vmax] -translate-x-1/2 rounded-full bg-[#f0525a] shadow-[inset_0_2.2vmax_0_#ff8f7a,inset_0_5vmax_0_#d93a50]" />
      <span aria-hidden="true" className="absolute right-[8%] top-[10%] h-[11vmin] w-[11vmin] rounded-full bg-[#ffc52e] shadow-[inset_-1.6vmin_-1.2vmin_0_#d98f12]" />
      {gone && (
        <div className="absolute left-0 top-[20%] animate-eject">
          <CrewPortrait suit={colors[gone.id] ?? 0} size={170} />
        </div>
      )}
      <div className="absolute inset-x-0 top-[48%] px-6 text-center animate-in fade-in slide-in-from-bottom-2 duration-700">
        <h2 className="font-display text-display text-paper [text-shadow:0_6px_0_#06031a] sm:text-display-lg">
          {gone ? `${gone.name} was ejected` : 'Nobody was ejected'}
        </h2>
        <p className="mx-auto mt-5 w-fit max-w-md rounded-2xl bg-paper px-6 py-3 text-lg font-bold leading-snug text-print shadow-[0_5px_0_#06031a]">
          {gone
            ? role ? `Their role: ${role}.` : 'Whether that was the right call, the station will tell you.'
            : result.resultText}
        </p>
      </div>
    </div>,
    document.body
  );
}
