import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useGameStore } from '../../../lib/store';
import { stationScore } from '../../../lib/station/score';
import CrewPortrait from './CrewPortrait';
import { networkManager } from '../../../lib/network';

/** Out of the airlock they go. Or nobody does. */
export default function Ejection() {
  const { result, players, colors } = useGameStore(state => ({
    result: state.eliminationResult,
    players: state.players,
    colors: state.deadlock.colors,
  }));
  const stars = useMemo(
    () => Array.from({ length: 90 }, (_, i) => ({
      left: (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * 100, top: (Math.sin(i * 78.233) * 12543.123 % 1 + 1) % 1 * 100, size: i % 9 === 0 ? 3 : 1.5, dim: 0.25 + ((i * 13) % 70) / 100,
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
    <div data-theme="deadlock" className="fixed inset-0 z-50 overflow-hidden bg-[#03060b] font-sans" role="status">
      {stars.map((s, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-sky-100"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, opacity: s.dim }}
        />
      ))}
      {gone && (
        <div className="absolute left-0 top-[24%] animate-eject">
          <CrewPortrait suit={colors[gone.id] ?? 0} size={150} />
        </div>
      )}
      <div className="absolute inset-x-0 top-[56%] px-6 text-center animate-in fade-in slide-in-from-bottom-2 duration-700">
        <h2 className="font-display text-3xl text-ink sm:text-5xl">
          {gone ? `${gone.name} was ejected` : 'Nobody was ejected'}
        </h2>
        <p className="mx-auto mt-4 max-w-md text-[1rem] leading-relaxed text-slate-300">
          {gone
            ? role ? `Their role: ${role}.` : 'Whether that was the right call, the station will tell you.'
            : result.resultText}
        </p>
      </div>
    </div>,
    document.body
  );
}
