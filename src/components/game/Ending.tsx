import { ReactNode } from 'react';
import { clsx } from 'clsx';
import { RotateCcw, Trophy } from 'lucide-react';
import { useGameStore } from '../../lib/store';
import { networkManager } from '../../lib/network';
import { roleLook } from '../../data/roleLook';
import type { PlayerId } from '../../lib/types';
import { Avatar, Prop } from '../art';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Table } from './Table';
import { RoleChip } from './RoleCards';

const BITS = ['#ffc52e', '#e5344a', '#46f0b0', '#ff9fd0', '#7cc4ff', '#fff3dc'];

/** Paper everywhere. Nobody has to tidy it up. */
function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden motion-reduce:hidden">
      {Array.from({ length: 70 }, (_, i) => (
        <span
          key={i}
          className="confetti"
          style={{
            left: `${(i * 37) % 100}%`,
            width: 8 + (i % 3) * 4,
            height: 12 + (i % 4) * 4,
            backgroundColor: BITS[i % BITS.length],
            animationDelay: `${(i * 53) % 1400}ms`,
            animationDuration: `${2400 + ((i * 91) % 1700)}ms`,
          }}
        />
      ))}
    </div>
  );
}

/** How it ended, who everyone was, and another go. */
export function Ending({ title, line, result, roles, won, children }: {
  title: string;
  line?: string | null;
  result: 'won' | 'lost' | 'watched';
  roles: Record<PlayerId, string>;
  /** Everyone who gets to be smug about it. */
  won: (id: PlayerId) => boolean;
  children?: ReactNode;
}) {
  const { players, myId, isHost, mode } = useGameStore(state => ({
    players: state.players,
    myId: state.myId,
    isHost: state.myId === state.hostId,
    mode: state.gameMode,
  }));
  const everyone = Object.values(players).sort((a, b) => Number(won(b.id)) - Number(won(a.id)));

  return (
    <Table chat="global">
      {result !== 'lost' && <Confetti />}

      <Card variant="glass" padding="lg" className="text-center">
        <Prop id={result === 'lost' ? 'grave' : 'trophy'} className="mx-auto -mb-1 -mt-2 h-44 w-44 animate-pop sm:h-56 sm:w-56" />
        <p className={clsx(
          'mx-auto w-fit -rotate-2 animate-stamp rounded-2xl px-5 py-2 font-display text-lg',
          result === 'lost' ? 'bg-pit text-ink' : 'bg-accent text-print'
        )}>
          {result === 'watched' ? 'You were watching' : result === 'won' ? 'You win' : 'You lose'}
        </p>
        <h1 className="mt-5 font-display text-display text-ink poster-lg sm:text-display-lg">{title}</h1>
        {line && <p className="mx-auto mt-4 max-w-md text-lg leading-snug text-ink-muted">{line}</p>}

        {isHost ? (
          <Button onClick={() => networkManager.playAgain()} size="lg" className="mt-7 w-full sm:w-auto sm:min-w-[260px]">
            <RotateCcw size={22} strokeWidth={3} /> Play again
          </Button>
        ) : (
          <p className="mt-7 font-bold text-ink-muted">Waiting for the host to start another.</p>
        )}
      </Card>

      <Card variant="glass" padding="lg">
        <h2 className="mb-5 font-display text-xl text-ink">Who was who</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {everyone.map(p => {
            const role = roles[p.id];
            const smug = won(p.id);
            return (
              <li key={p.id} className={clsx('flex min-w-0 items-center gap-3 rounded-3xl p-2.5 pr-4', smug ? 'bg-paper text-print solid-shadow-sm' : 'bg-pit/30 text-ink')}>
                <Avatar player={p} dead={!p.isAlive} className={clsx('h-14 w-14 shrink-0 rounded-2xl', !p.isAlive && 'opacity-70')} />
                <span className="min-w-0 flex-1">
                  <span className={clsx('block truncate font-bold leading-tight', !p.isAlive && 'line-through decoration-2')}>
                    {p.name}{p.id === myId && ' (you)'}
                  </span>
                  {role && <span className={clsx('block text-sm', smug ? 'text-print/70' : 'text-ink-muted')}>{roleLook(mode, role).name}</span>}
                </span>
                {smug && <Trophy size={18} strokeWidth={2.5} className="shrink-0" aria-label="won" />}
                {role && <RoleChip role={role} className="h-12 w-12 rounded-2xl" />}
              </li>
            );
          })}
        </ul>
      </Card>
      {children}
    </Table>
  );
}
