import { useState } from 'react';
import { clsx } from 'clsx';
import { Bot, ChevronDown, Eye, FastForward } from 'lucide-react';
import { useGameStore } from '../../lib/store';
import { networkManager } from '../../lib/network';
import type { Observation } from '../../lib/network';
import { doingNow, TONE_TEXT, toneOf } from '../../lib/watching';
import type { Player } from '../../lib/types';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import EventLog from '../screens/deadlock/EventLog';
import { Avatar } from '../art';
import { RoleChip } from '../game/RoleCards';
import { Votes } from '../game/Table';
import { CallSplash } from '../screens/deadlock/Meeting';
import WatchingChat from './WatchingChat';
import { useObservation } from './useObservation';

/**
 * The table, for a host who is not sitting at it.
 *
 * One screen for every phase of every mode where people sit and talk: who
 * everyone really is, what they were dealt, what they are choosing right now,
 * and every channel to read. Votes and night moves show as they are made, not
 * when they are announced.
 */
export default function WatchTable() {
  const seen = useObservation();
  const { players, phase, gameMode, round, accusedId, guesserId, call, typing } = useGameStore(state => ({
    players: state.players,
    phase: state.phase,
    gameMode: state.gameMode,
    round: state.round,
    accusedId: state.accusedId,
    guesserId: state.impostorGuessPlayerId,
    call: state.deadlock.lastMeeting,
    typing: state.typingPlayers,
  }));
  const [hurrying, setHurrying] = useState(false);
  if (!seen) return null;

  const nameOf = (id: string) => players[id]?.name ?? 'someone';
  const station = gameMode === 'deadlock' ? seen.station : null;
  const [title, line] = ((): [string, string] => {
    switch (phase) {
      case 'role_assignment': return ['Roles are out', 'This is who everyone really is. It starts in a moment.'];
      case 'night': return ['Night', 'Who is visiting whom, as they make up their minds.'];
      case 'voting': return ['Voting', 'Every vote, as it is cast.'];
      case 'trial_defense': return [`${nameOf(accusedId ?? '')} is on trial`, 'They get to speak before the jury decides.'];
      case 'trial_verdict': return ['The jury is deciding', `${nameOf(accusedId ?? '')} needs more people for them than against.`];
      case 'impostor_guess': return [`${nameOf(guesserId ?? '')} gets one guess`, 'Name the word and the Impostor still wins.'];
      default:
        if (!station || !call) return [`Discussion, round ${round}`, 'Listen in. Nobody knows you are here.'];
        return call.bodyId
          ? ['Body reported', `${nameOf(call.callerId)} found ${nameOf(call.bodyId)} in ${call.place}.`]
          : ['Emergency meeting', `${nameOf(call.callerId)} pressed the button.`];
    }
  })();

  const received: Record<string, number> = {};
  if (phase === 'voting') for (const id of Object.values(seen.votes)) if (id) received[id] = (received[id] ?? 0) + 1;
  const board = Object.values(players).sort((a, b) => Number(b.isAlive) - Number(a.isAlive));
  const log = station?.state?.log ?? [];

  const hurry = async () => {
    setHurrying(true);
    await networkManager.skipAhead();
    setHurrying(false);
  };

  return (
    <div className="grid w-full max-w-7xl grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
      {station && phase === 'day_discussion' && <CallSplash />}

      <div className="space-y-5 lg:col-span-7">
        <Card variant="glass" padding="lg">
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1">
              <p className="mb-1.5 flex items-center gap-2 font-bold text-accent"><Eye size={20} strokeWidth={2.5} /> You are watching</p>
              <h2 className="font-display text-display-sm text-ink poster sm:text-display">{title}</h2>
              <p className="mt-2.5 text-lg leading-snug text-ink-muted">{line}</p>
              {seen.subject && <p className="mt-1 text-lg text-ink">The topic: <strong>{seen.subject}</strong></p>}
            </div>
            {networkManager.canSkipAhead() && (
              <Button onClick={hurry} disabled={hurrying} variant="secondary">
                <FastForward size={20} strokeWidth={2.5} /> {hurrying ? 'Hurrying…' : 'Skip ahead'}
              </Button>
            )}
          </div>

          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {board.map(p => (
              <Seat
                key={p.id}
                player={p}
                seen={seen}
                votes={received[p.id] ?? 0}
                doing={doingNow(p, seen, { phase, mode: gameMode, accusedId, guesserId, typing: !!typing[p.id] }, nameOf)}
                nameOf={nameOf}
              />
            ))}
          </ul>
        </Card>

        {station && phase !== 'role_assignment' && log.length > 0 && (
          <Card variant="glass" padding="none">
            <h3 className="px-7 pb-2 pt-6 font-display text-xl text-ink">What really happened</h3>
            <EventLog log={log} className="max-h-80 overflow-y-auto px-3 pb-5" />
          </Card>
        )}
      </div>

      <WatchingChat className="h-[520px] lg:sticky lg:top-4 lg:col-span-5 lg:h-[calc(100dvh-10.5rem)] lg:max-h-[780px] lg:min-h-[440px]" />
    </div>
  );
}

function Seat({ player, seen, votes, doing, nameOf }: {
  player: Player; seen: Observation; votes: number; doing: string; nameOf: (id: string) => string;
}) {
  const gameMode = useGameStore(state => state.gameMode);
  const [open, setOpen] = useState(false);
  const { id, isAlive } = player;
  const notes = seen.notes[id] ?? [];
  // What they saw for themselves. What people say at the table counts on top of it.
  const doubt = gameMode === 'deadlock' && isAlive ? seen.station.bots.suspect(id) : null;

  return (
    <li className={clsx('relative rounded-3xl p-3.5', isAlive ? 'bg-surface solid-shadow-sm' : 'bg-pit/30')}>
      <div className={clsx('flex items-center gap-3', !isAlive && 'opacity-60')}>
        <span className="relative shrink-0">
          <Avatar player={player} dead={!isAlive} className="h-14 w-14 rounded-2xl" />
          {seen.roles[id] && <RoleChip role={seen.roles[id]} className="absolute -bottom-1.5 -right-2 h-8 w-8 rounded-lg ring-[3px] ring-surface" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5">
            <span className={clsx('truncate font-bold text-ink', !isAlive && 'line-through')}>{player.name}</span>
            {player.isBot && <Bot size={16} strokeWidth={2.5} className="shrink-0 text-ink-muted" aria-label="Bot" />}
          </p>
          <p className={clsx('text-sm font-bold capitalize', TONE_TEXT[toneOf(gameMode, seen.roles[id])])}>
            {seen.roleNames[id]}
            {seen.holding[id] && <span className="normal-case text-ink">: {seen.holding[id]}</span>}
          </p>
        </div>
        {votes > 0 && (
          <Votes count={votes} className="shrink-0" />
        )}
      </div>

      {(doing || doubt) && (
        <p className="mt-2.5 text-sm leading-snug text-ink-muted">
          {doing && <span className={clsx(isAlive && !/^(Listening|Nothing yet|Still deciding)$/.test(doing) && 'text-ink')}>{doing}</span>}
          {doubt && (
            <span className="text-warning">
              {doing && '. '}{doubt.doubt >= 100 ? 'Certain about' : 'Own hunch:'} {nameOf(doubt.id)}{doubt.doubt < 100 && ` (${doubt.doubt}%)`}
            </span>
          )}
        </p>
      )}

      {notes.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setOpen(o => !o)}
            aria-expanded={open}
            className="mt-1 flex min-h-[40px] items-center gap-1.5 text-sm font-bold text-ink-muted hover:text-ink"
          >
            <ChevronDown size={17} strokeWidth={3} className={clsx('transition-transform', open && 'rotate-180')} />
            What they know ({notes.length})
          </button>
          {open && (
            <ul className="mt-1 max-h-44 list-disc space-y-1 overflow-y-auto pl-5 text-sm leading-snug text-ink-muted">
              {[...notes].reverse().map((n, i) => <li key={i}>{n}</li>)}
            </ul>
          )}
        </>
      )}
    </li>
  );
}
