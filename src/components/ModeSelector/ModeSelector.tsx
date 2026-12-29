import { clsx } from 'clsx';
import { Check } from 'lucide-react';
import { useGameStore } from '../../lib/store';
import { networkManager } from '../../lib/network';
import { GAME_NAMES, GAME_ORDER, GAME_PITCH } from '../../data/games';
import { getMode } from '../../modes/registry';
import { Scene } from '../art';

/** Swaps the whole room over to another game. Only the host sees it. */
export default function ModeSelector({ onPicked }: { onPicked?: () => void }) {
  const gameMode = useGameStore(state => state.gameMode);

  return (
    <div className="grid gap-4 p-5 pt-1 sm:grid-cols-2">
      {GAME_ORDER.map(id => {
        const { minPlayers, maxPlayers } = getMode(id);
        const on = gameMode === id;
        return (
          <button
            key={id}
            data-theme={id}
            aria-pressed={on}
            onClick={() => { networkManager.setGameMode(id); onPicked?.(); }}
            className={clsx(
              'relative flex items-center gap-3 overflow-hidden rounded-3xl bg-base p-3 pr-4 text-left solid-shadow-sm transition-transform hover:-translate-y-0.5',
              on && 'ring-4 ring-ink'
            )}
          >
            <Scene id={id} className="h-auto w-[104px] shrink-0" />
            <span className="min-w-0">
              <span className="flex items-center gap-2 font-display text-lg leading-tight text-ink">
                {GAME_NAMES[id]} {on && <Check size={18} strokeWidth={4} className="text-accent" />}
              </span>
              <span className="mt-1 line-clamp-2 text-sm leading-snug text-ink-muted">{GAME_PITCH[id]}</span>
              <span className="mt-1 block text-sm font-bold text-ink">{minPlayers} to {maxPlayers} players</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
