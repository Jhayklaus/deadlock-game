import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';
import { useGameStore } from '../../../lib/store';
import { useVoting } from '../../../hooks/useVoting';
import { stationScore } from '../../../lib/station/score';
import { getConsole, getStationRoom } from '../../../data/stationMaps';
import { stationRole } from '../../../data/stationRoles';
import ChatBox from '../../ChatBox';
import DeadChat from '../../DeadChat';
import MobileChatDrawer from '../../MobileChatDrawer';
import { Card } from '../../ui/Card';
import { Button } from '../../ui/Button';
import { Siren, SkipForward, CheckCircle, Check, Info, Megaphone } from 'lucide-react';
import CrewPortrait from './CrewPortrait';
import { useSuits } from './useSuits';

/** How long the "somebody found something" card stays up. */
const SPLASH_MS = 3200;

/**
 * A Deadlock meeting.
 *
 * Reuses the shared voting hook. Everybody is on the board from the start, the
 * dead included, because who is missing is the first thing anyone looks for.
 */
export default function Meeting() {
  const { myId, players, isAlive, myDeathReason, myKilledBy, myModeRoleId, deadlock } = useGameStore(state => ({
    myId: state.myId,
    players: state.players,
    isAlive: !!state.players[state.myId]?.isAlive,
    myDeathReason: state.myDeathReason,
    myKilledBy: state.myKilledBy,
    myModeRoleId: state.myModeRoleId,
    deadlock: state.deadlock,
  }));
  const { voteCounts, phase, selectedVote, setSelectedVote, hasVoted, handleVote, handleSkip } = useVoting();

  const suits = useSuits();
  const role = stationRole(myModeRoleId);
  const isImpostor = role.side === 'impostor';
  const call = deadlock.lastMeeting;
  // Told to you alone, as the meeting was called.
  const note = call && deadlock.note && deadlock.note.at >= call.at - 1500 ? deadlock.note.text : null;
  const caller = call ? players[call.callerId]?.name ?? 'Someone' : null;
  const victim = call?.bodyId ? players[call.bodyId]?.name ?? 'a crewmate' : null;
  const canVote = isAlive && phase === 'voting' && !hasVoted;
  const board = Object.values(players).sort((a, b) => Number(b.isAlive) - Number(a.isAlive));

  return (
    <div className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-5 pb-28 lg:pb-0">
      <CallSplash />

      <div className="lg:col-span-7 space-y-5">
        <Card variant="glass">
          <div className="mb-5 text-center">
            <h2 className="flex items-center justify-center gap-2.5 font-display text-2xl text-accent">
              {victim ? <Megaphone size={22} /> : <Siren size={22} />}
              {victim ? 'Body reported' : 'Emergency meeting'}
            </h2>
            {call && (
              <p className="mt-1.5 text-sm text-ink">
                {victim ? <><strong>{caller}</strong> found <strong>{victim}</strong> in {call.place}.</> : <><strong>{caller}</strong> pressed the button.</>}
              </p>
            )}
            <p className="mt-1 text-sm text-ink-muted">
              {!isAlive ? 'You can watch, but the living cannot hear you.'
                : phase === 'day_discussion'
                  ? isImpostor ? 'Say where you were, and hope nobody was watching.'
                    : role.id === 'station_jester' ? 'Get them to vote for you. Do not look like you are trying.' : 'Say where you were and who you saw. The vote comes next.'
                  : hasVoted ? 'Vote cast. Waiting for the rest.' : 'Pick someone to eject, or skip.'}
            </p>
            {isAlive && note && (
              <p className="mx-auto mt-3 flex max-w-md items-center justify-center gap-2 rounded-xl border border-cyan-300/40 bg-cyan-950/60 px-3.5 py-2 text-sm text-cyan-50">
                <Info size={15} className="shrink-0" /> <span>{note} <span className="text-cyan-200/70">Only you know this.</span></span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5" role={canVote ? 'radiogroup' : undefined} aria-label="The crew">
            {board.map(p => {
              const picked = selectedVote === p.id;
              const votes = phase === 'voting' ? voteCounts?.[p.id] ?? 0 : 0;
              const mate = isImpostor && deadlock.teammates.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  role={canVote ? 'radio' : undefined}
                  aria-checked={canVote ? picked : undefined}
                  disabled={!canVote || !p.isAlive}
                  onClick={() => setSelectedVote(p.id)}
                  className={clsx(
                    'relative flex min-h-[68px] items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors',
                    !p.isAlive ? 'border-edge/40 bg-base/30 opacity-55'
                      : picked ? 'border-accent bg-accent/15'
                      : 'border-edge/60 bg-base/50',
                    canVote && p.isAlive && !picked && 'hover:border-accent/60'
                  )}
                >
                  <span className="grid w-12 shrink-0 place-items-center">
                    {p.isAlive
                      ? <CrewPortrait suit={suits[p.id] ?? 0} size={52} />
                      : <CrewPortrait suit={suits[p.id] ?? 0} size={25} pose="body" />}
                  </span>
                  <span className="min-w-0">
                    <span className={clsx('block truncate text-sm font-semibold', mate ? 'text-danger' : 'text-ink', !p.isAlive && 'line-through')}>
                      {p.name}
                    </span>
                    <span className="block text-[11px] text-ink-muted">
                      {!p.isAlive ? 'Dead' : p.id === myId ? 'You' : p.id === call?.callerId ? 'Called it' : mate ? 'Impostor too' : ' '}
                    </span>
                  </span>
                  {votes > 0 && (
                    <span className="absolute right-2 top-2 grid h-6 min-w-[1.5rem] place-items-center rounded-full bg-accent px-1.5 text-xs font-bold text-base" aria-label={`${votes} votes`}>
                      {votes}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {canVote && (
            <div className="mt-5 flex gap-3">
              <Button onClick={handleSkip} variant="secondary" fullWidth>
                <SkipForward size={16} /> Skip
              </Button>
              <Button onClick={handleVote} disabled={!selectedVote} variant="accent" fullWidth>
                <CheckCircle size={16} /> {selectedVote ? `Eject ${players[selectedVote]?.name ?? ''}` : 'Eject'}
              </Button>
            </div>
          )}
        </Card>

        {!isAlive && myDeathReason && (
          <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-center text-sm text-ink">
            {myDeathReason}{myKilledBy && <> It was <strong className="text-danger">{myKilledBy}</strong>.</>}
          </p>
        )}
      </div>

      <div className="hidden lg:flex lg:col-span-5 flex-col gap-4 sticky top-6 h-fit">
        {isAlive && (
          <Card variant="glass" padding="sm">
            <div className="mb-2 flex items-center justify-between text-xs">
              <p className="font-semibold text-ink">{role.side === 'crew' ? 'Your tasks' : 'Your cover story'}</p>
              <p className="text-ink-muted">Station repairs: {deadlock.tasksCompleted}/{deadlock.tasksTotal}</p>
            </div>
            <ul className="space-y-1">
              {deadlock.myTasks.map(id => {
                const done = deadlock.myTasksDone.includes(id);
                const c = getConsole(id);
                return (
                  <li key={id} className={clsx('flex items-center gap-2 text-sm', done ? 'text-success' : 'text-ink')}>
                    <span className={clsx('grid h-3.5 w-3.5 shrink-0 place-items-center rounded-sm border', done ? 'border-success' : 'border-ink-muted/60')}>
                      {done && <Check size={10} />}
                    </span>
                    {getStationRoom(c?.roomId)?.name}: {c?.name}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
        <div className="h-[520px]">
          {isAlive ? <ChatBox /> : <DeadChat className="h-full max-w-none" />}
        </div>
      </div>

      <MobileChatDrawer channel={isAlive ? 'global' : 'dead'} />
    </div>
  );
}

/** The card that slams down when a meeting is called. */
export function CallSplash() {
  const { call, players } = useGameStore(state => ({ call: state.deadlock.lastMeeting, players: state.players }));
  const colors = useSuits();
  const [show, setShow] = useState(() => !!call && Date.now() - call.at < SPLASH_MS);

  useEffect(() => {
    if (!show) return;
    stationScore.sting(call?.bodyId ? 'report' : 'emergency');
    const t = setTimeout(() => setShow(false), SPLASH_MS);
    return () => clearTimeout(t);
  }, [show]);

  if (!show || !call) return null;
  return createPortal(
    <button
      type="button"
      data-theme="deadlock"
      onClick={() => setShow(false)}
      className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-black/85 font-sans animate-in fade-in duration-150"
    >
      <span className="flex w-full items-end justify-center gap-6 border-y-4 border-red-500 bg-red-950 py-8 animate-in zoom-in-95 duration-300 sm:gap-12">
        <CrewPortrait suit={colors[call.callerId] ?? 0} size={150} />
        {call.bodyId
          ? <CrewPortrait suit={colors[call.bodyId] ?? 0} size={88} pose="body" />
          : <Siren size={110} className="text-red-400" />}
      </span>
      <span className="mt-6 px-4 text-center font-display text-3xl text-red-200 sm:text-5xl">
        {call.bodyId ? 'Body reported' : 'Emergency meeting'}
      </span>
      <span className="mt-2 px-4 text-center text-[1rem] text-red-100/85">
        {players[call.callerId]?.name ?? 'Someone'}
        {call.bodyId ? ` found ${players[call.bodyId]?.name ?? 'a crewmate'} in ${call.place}` : ' pressed the button'}
      </span>
    </button>,
    document.body
  );
}
