import { ReactNode } from 'react';
import { clsx } from 'clsx';
import { Check, SkipForward } from 'lucide-react';
import { useGameStore } from '../../lib/store';
import type { Player, PlayerId } from '../../lib/types';
import ChatBox from '../ChatBox';
import DeadChat from '../DeadChat';
import MobileChatDrawer from '../MobileChatDrawer';
import Graveyard from '../Graveyard';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Avatar, Prop, type PropId } from '../art';

/**
 * The table everybody sits at: the game on one side, the talking on the other.
 * On a phone the talking is a drawer.
 */
export function Table({ children, side, chat }: {
  children: ReactNode;
  /** Shown above the chat. Phones get it above the game. */
  side?: ReactNode;
  /** Left out when there is nobody to talk to. */
  chat?: 'global' | 'mafia' | 'dead';
}) {
  if (!chat) return <div className="w-full max-w-3xl space-y-5 pb-20 lg:pb-0">{children}</div>;
  return (
    <div className="grid w-full max-w-7xl grid-cols-1 gap-5 pb-20 lg:grid-cols-12 lg:gap-6 lg:pb-0">
      {side && <div className="lg:hidden">{side}</div>}
      <div className="min-w-0 space-y-5 lg:col-span-7">{children}</div>
      {/* As tall as the window allows, so the box you type in is always there. */}
      <div className="sticky top-4 hidden h-[calc(100dvh-10.5rem)] max-h-[780px] min-h-[440px] flex-col gap-5 lg:col-span-5 lg:flex">
        {side && <div className="shrink-0">{side}</div>}
        {chat === 'dead'
          ? <DeadChat className="h-auto min-h-0 max-w-none flex-1" />
          : <ChatBox channel={chat} className="h-auto min-h-0 max-w-none flex-1" />}
      </div>
      <MobileChatDrawer channel={chat} />
    </div>
  );
}

/** What is going on, with something to look at. */
export function Headline({ art, title, children }: { art: PropId; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex items-center gap-4 sm:gap-6">
      <Prop id={art} className="-my-3 h-24 w-24 shrink-0 animate-bob sm:h-32 sm:w-32" />
      <div className="min-w-0">
        <h2 className="font-display text-display-sm text-ink poster sm:text-display">{title}</h2>
        {children && <div className="mt-2 text-lg leading-snug text-ink-muted">{children}</div>}
      </div>
    </header>
  );
}

/** Something read out to the whole table. */
export function Notice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-6 -rotate-[0.6deg] rounded-2xl bg-paper px-6 py-5 text-print solid-shadow-sm">
      <p className="text-sm font-extrabold text-print/55">{label}</p>
      <p className="mt-0.5 text-xl font-bold leading-snug">{children}</p>
    </div>
  );
}

/** The faces around the table, to pick one of. */
export function FaceBoard({ players, value, onPick, label, votes, note, locked, closed = false }: {
  players: ReadonlyArray<Player>;
  value: PlayerId | null;
  onPick: (id: PlayerId) => void;
  label: string;
  votes?: Record<string, number>;
  /** A few words under somebody's name. */
  note?: (player: Player) => ReactNode;
  /** On the board, but not to be picked. */
  locked?: (player: Player) => boolean;
  /** Nobody can be picked just now: it is only there to look at. */
  closed?: boolean;
}) {
  const myId = useGameStore(state => state.myId);
  return (
    <div role={closed ? 'group' : 'radiogroup'} aria-label={label} className="grid grid-cols-3 items-start gap-x-3 gap-y-5 sm:grid-cols-4 sm:gap-x-4">
      {players.map(player => {
        const picked = value === player.id;
        const out = !!locked?.(player);
        const count = votes?.[player.id] ?? 0;
        const extra = note?.(player) ?? (player.id === myId ? 'You' : null);
        return (
          <button
            key={player.id}
            type="button"
            role={closed ? undefined : 'radio'}
            aria-checked={closed ? undefined : picked}
            disabled={out || closed}
            onClick={() => onPick(player.id)}
            className={clsx('group relative min-w-0 rounded-3xl text-center', out && !closed && 'cursor-not-allowed')}
          >
            <span className="relative block">
              <Avatar
                player={player}
                dead={!player.isAlive}
                className={clsx(
                  'aspect-square w-full rounded-3xl transition-transform duration-150',
                  picked ? '-translate-y-1.5 ring-[5px] ring-accent' : 'solid-shadow-sm',
                  !picked && !out && !closed && 'group-hover:-translate-y-1',
                  out && 'opacity-50'
                )}
              />
              {picked && (
                <span className="absolute -right-2 -top-3.5 grid h-9 w-9 animate-pop place-items-center rounded-full bg-accent text-print">
                  <Check size={20} strokeWidth={4} />
                </span>
              )}
              {count > 0 && <Votes count={count} className="absolute -left-2 -top-2" />}
            </span>
            <span className={clsx('mt-2.5 block truncate font-bold leading-tight text-ink', !player.isAlive && 'line-through decoration-2')}>{player.name}</span>
            {extra && <span className="block truncate text-sm text-ink-muted">{extra}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Votes against somebody, as a slip of paper stuck to them. */
export function Votes({ count, className }: { count: number; className?: string }) {
  return (
    <span
      key={count}
      aria-label={`${count} ${count === 1 ? 'vote' : 'votes'}`}
      className={clsx('grid h-9 min-w-[2.25rem] -rotate-6 animate-pop place-items-center rounded-xl bg-paper px-2 font-display text-base-size leading-none text-print', className)}
    >
      {count}
    </span>
  );
}

/** Where the votes have gone so far. */
export function Tally({ players, votes }: { players: ReadonlyArray<Player>; votes?: Record<string, number> | null }) {
  const against = players.filter(p => (votes?.[p.id] ?? 0) > 0).sort((a, b) => votes![b.id] - votes![a.id]);
  const skips = votes?.SKIP ?? 0;
  if (!against.length && !skips) return <p className="py-3 text-center text-ink-muted">No votes in yet.</p>;
  const most = Math.max(skips, ...against.map(p => votes![p.id]));
  return (
    <ul className="space-y-2.5">
      {against.map(p => (
        <li key={p.id} className="flex items-center gap-3">
          <Avatar player={p} className="h-12 w-12 shrink-0 rounded-2xl" />
          <Bar name={p.name} count={votes![p.id]} most={most} />
        </li>
      ))}
      {skips > 0 && (
        <li className="flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-pit/40 text-ink-muted"><SkipForward size={20} strokeWidth={2.5} /></span>
          <Bar name="Skip" count={skips} most={most} />
        </li>
      )}
    </ul>
  );
}

function Bar({ name, count, most }: { name: string; count: number; most: number }) {
  return (
    <span className="relative flex h-12 min-w-0 flex-1 items-center overflow-hidden rounded-2xl bg-pit/40 px-4">
      <span className="absolute inset-y-0 left-0 bg-surface transition-[width] duration-500 ease-out-expo" style={{ width: `${(count / most) * 100}%` }} />
      <span className="relative truncate font-bold text-ink">{name}</span>
      <span className="relative ml-auto pl-3 font-display text-lg text-ink" aria-label={`${count} ${count === 1 ? 'vote' : 'votes'}`}>{count}</span>
    </span>
  );
}

/** Choosing somebody to throw out, and then waiting for everybody else. */
export function VoteBox({ voting, title, confirm, skip, done }: {
  voting: {
    targets: Player[];
    voteCounts: Record<string, number> | null | undefined;
    selectedVote: string | null;
    setSelectedVote: (id: string) => void;
    hasVoted: boolean;
    handleVote: () => void;
    handleSkip: () => void;
  };
  title: string;
  confirm: string;
  skip: string;
  done: string;
}) {
  const { targets, voteCounts, selectedVote, setSelectedVote, hasVoted, handleVote, handleSkip } = voting;
  const name = targets.find(p => p.id === selectedVote)?.name;

  if (hasVoted) {
    return (
      <div className="animate-in fade-in duration-300">
        <h3 className="mb-1 text-xl font-extrabold text-ink">Your vote is in</h3>
        <p className="mb-5 text-ink-muted">{done}</p>
        <Tally players={targets} votes={voteCounts} />
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
      <h3 className="mb-5 text-xl font-extrabold text-ink">{title}</h3>
      <FaceBoard players={targets} value={selectedVote} onPick={setSelectedVote} votes={voteCounts ?? undefined} label={title} />
      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <Button onClick={handleVote} disabled={!selectedVote} size="lg" className="sm:order-2 sm:flex-[2]">
          <span className="truncate">{name ? `${confirm} ${name}` : title}</span>
        </Button>
        <Button onClick={handleSkip} variant="secondary" size="lg" className="sm:flex-1">
          {skip}
          {!!voteCounts?.SKIP && <span className="rounded-lg bg-paper px-2 py-0.5 font-display text-sm text-print">{voteCounts.SKIP}</span>}
        </Button>
      </div>
    </div>
  );
}

/** You are dead, but the show goes on. */
export function GhostView({ title, line, children }: { title: string; line: string; children?: ReactNode }) {
  const { reason, killer, phase, players, votes } = useGameStore(state => ({
    reason: state.myDeathReason,
    killer: state.myKilledBy,
    phase: state.phase,
    players: state.players,
    votes: state.voteCounts,
  }));
  return (
    <Table chat="dead">
      <Card variant="glass">
        <Headline art="ghost" title={title}>{line}</Headline>
        {reason && <Notice label="What happened">{reason}</Notice>}

        {/* Yours alone. It is never posted to dead chat, which a living Medium
            reads: telling the others is your decision. */}
        {killer && (
          <div className="mb-6 rounded-3xl bg-surface p-5 solid-shadow-sm">
            <p className="font-bold text-ink-muted">Killed by</p>
            <p className="mt-0.5 font-display text-display-sm text-danger">{killer}</p>
            <p className="mt-2 text-ink-muted">
              Only you know this. Share it in the dead chat if you want to. A Medium may be listening.
            </p>
          </div>
        )}

        {phase === 'voting' && (
          <div className="mb-6">
            <h3 className="mb-3 text-xl font-extrabold text-ink">The vote so far</h3>
            <Tally players={Object.values(players).filter(p => p.isAlive)} votes={votes} />
          </div>
        )}
        {children}
      </Card>
      <Graveyard />
    </Table>
  );
}
