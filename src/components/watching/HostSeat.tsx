import { clsx } from 'clsx';
import { Eye, Gamepad2 } from 'lucide-react';
import { useGameStore } from '../../lib/store';
import { networkManager } from '../../lib/network';

/**
 * Whether the host plays or watches.
 *
 * The host gets the choice. Everyone else is only told, and only when the answer
 * is unusual, because a host who is not in the list of players looks like a bug.
 */
export default function HostSeat({ className }: { className?: string }) {
  const { spectator, hostId, isHost } = useGameStore(state => ({
    spectator: state.spectator, hostId: state.hostId, isHost: state.myId === state.hostId,
  }));
  const watching = !!spectator && spectator.id === hostId;

  if (!isHost) {
    if (!watching) return null;
    return (
      <p className={clsx('flex items-center gap-2.5 rounded-xl border border-edge/60 bg-base/40 px-3.5 py-2.5 text-sm text-ink-muted', className)}>
        <Eye size={16} className="shrink-0 text-accent" />
        <span><strong className="text-ink">{spectator.name}</strong> is hosting, but only watching this one.</span>
      </p>
    );
  }

  const seats = [
    { on: false, icon: Gamepad2, label: 'Play' },
    { on: true, icon: Eye, label: 'Watch' },
  ];
  return (
    <div className={clsx('rounded-xl border border-edge/60 bg-base/40 p-3', className)}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <div role="radiogroup" aria-label="Are you playing?" className="flex shrink-0 gap-1 rounded-lg border border-edge/60 bg-base/60 p-1">
          {seats.map(({ on, icon: Icon, label }) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={watching === on}
              onClick={() => networkManager.setHostWatching(on)}
              className={clsx(
                'flex min-h-[40px] items-center gap-2 rounded-md px-3.5 text-sm font-semibold transition-colors',
                watching === on ? 'bg-accent text-base' : 'text-ink-muted hover:text-ink'
              )}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
        <p className="min-w-[14rem] flex-1 text-xs leading-relaxed text-ink-muted">
          {watching
            ? 'You run the room but are not in the game. You will see every role, every move and every vote.'
            : 'You are playing. Choose Watch to sit this one out and see everything, even with only bots in the room.'}
        </p>
      </div>
    </div>
  );
}
