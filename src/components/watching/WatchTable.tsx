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
import CrewPortrait from '../screens/deadlock/CrewPortrait';
import EventLog from '../screens/deadlock/EventLog';
import { useSuits } from '../screens/deadlock/useSuits';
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
    <div className="grid w-full max-w-7xl grid-cols-1 gap-5 lg:grid-cols-12">
      {station && phase === 'day_discussion' && <CallSplash />}

      <div className="space-y-5 lg:col-span-7">
        <Card variant="glass">
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="min-w-0 flex-1">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-accent"><Eye size={14} /> You are watching</p>
              <h2 className="font-display text-2xl text-ink">{title}</h2>
              <p className="mt-1 text-sm text-ink-muted">{line}</p>
              {seen.subject && <p className="mt-1 text-sm text-ink">The topic: <strong>{seen.subject}</strong></p>}
            </div>
            {networkManager.canSkipAhead() && (
              <Button onClick={hurry} disabled={hurrying} variant="secondary">
                <FastForward size={16} /> {hurrying ? 'Hurrying…' : 'Skip ahead'}
              </Button>
            )}
          </div>

          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
            <h3 className="border-b border-edge/60 px-4 py-3 text-sm font-semibold text-ink">What really happened</h3>
            <EventLog log={log} className="max-h-72 overflow-y-auto py-2" />
          </Card>
        )}
      </div>

      <WatchingChat className="h-[460px] lg:sticky lg:top-6 lg:col-span-5 lg:h-[600px]" />
    </div>
  );
}

function Seat({ player, seen, votes, doing, nameOf }: {
  player: Player; seen: Observation; votes: number; doing: string; nameOf: (id: string) => string;
}) {
  const gameMode = useGameStore(state => state.gameMode);
  const suits = useSuits();
  const [open, setOpen] = useState(false);
  const { id, isAlive } = player;
  const notes = seen.notes[id] ?? [];
  // What they saw for themselves. What people say at the table counts on top of it.
  const doubt = gameMode === 'deadlock' && isAlive ? seen.station.bots.suspect(id) : null;

  return (
    <li className={clsx('relative rounded-xl border p-3', isAlive ? 'border-edge/60 bg-base/50' : 'border-edge/40 bg-base/30')}>
      <div className={clsx('flex items-center gap-3', !isAlive && 'opacity-60')}>
        {gameMode === 'deadlock' ? (
          <span className="grid w-10 shrink-0 place-items-center">
            <CrewPortrait suit={suits[id] ?? 0} size={isAlive ? 50 : 22} pose={isAlive ? 'standing' : 'body'} />
          </span>
        ) : (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-edge/60 bg-surface font-bold text-ink-muted">
            {player.name.replace(/^Bot_/, '').charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5">
            <span className={clsx('truncate text-sm font-semibold text-ink', !isAlive && 'line-through')}>{player.name}</span>
            {player.isBot && <Bot size={13} className="shrink-0 text-ink-muted" aria-label="Bot" />}
          </p>
          <p className={clsx('text-xs font-semibold capitalize', TONE_TEXT[toneOf(gameMode, seen.roles[id])])}>
            {seen.roleNames[id]}
            {seen.holding[id] && <span className="normal-case text-ink">: {seen.holding[id]}</span>}
          </p>
        </div>
        {votes > 0 && (
          <span className="grid h-7 min-w-[1.75rem] shrink-0 place-items-center rounded-full bg-accent px-2 text-xs font-bold text-black" aria-label={`${votes} votes against`}>
            {votes}
          </span>
        )}
      </div>

      {(doing || doubt) && (
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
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
            className="mt-1 flex min-h-[32px] items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink"
          >
            <ChevronDown size={13} className={clsx('transition-transform', open && 'rotate-180')} />
            What they know ({notes.length})
          </button>
          {open && (
            <ul className="mt-1 max-h-44 list-disc space-y-1 overflow-y-auto pl-4 text-xs leading-relaxed text-ink-muted">
              {[...notes].reverse().map((n, i) => <li key={i}>{n}</li>)}
            </ul>
          )}
        </>
      )}
    </li>
  );
}
