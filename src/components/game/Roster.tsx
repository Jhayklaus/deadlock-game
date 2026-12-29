import { clsx } from 'clsx';
import { useGameStore } from '../../lib/store';
import { Avatar } from '../art';

/** Who is still at the table, and who is typing. */
export function Roster() {
  const { players, myId, typing } = useGameStore(state => ({ players: state.players, myId: state.myId, typing: state.typingPlayers }));
  return (
    <ul className="grid grid-cols-4 gap-x-3 gap-y-4 sm:grid-cols-5 md:grid-cols-6">
      {Object.values(players).filter(p => p.isAlive).map(p => (
        <li key={p.id} className="relative min-w-0 text-center">
          <Avatar player={p} className={clsx('aspect-square w-full rounded-3xl solid-shadow-sm', p.id === myId && 'ring-4 ring-accent')} />
          {typing[p.id] && (
            <span className="absolute -right-1.5 -top-2 flex gap-1 rounded-full rounded-bl-sm bg-paper px-2 py-1.5" aria-label="typing">
              {[0, 1, 2].map(i => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-print" style={{ animationDelay: `${i * 120}ms` }} />)}
            </span>
          )}
          <span className="mt-2 block truncate text-sm font-bold text-ink">{p.id === myId ? 'You' : p.name}</span>
        </li>
      ))}
    </ul>
  );
}
