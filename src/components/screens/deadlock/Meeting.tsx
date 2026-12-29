import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';
import { Check, Info, Siren } from 'lucide-react';
import { useGameStore } from '../../../lib/store';
import { useVoting } from '../../../hooks/useVoting';
import { stationScore } from '../../../lib/station/score';
import { getConsole, getStationRoom } from '../../../data/stationMaps';
import { stationRole } from '../../../data/stationRoles';
import type { Player } from '../../../lib/types';
import { CrewArt } from '../../art';
import { FaceBoard, Headline, Notice, Table } from '../../game/Table';
import { Card } from '../../ui/Card';
import { Button } from '../../ui/Button';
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

  const role = stationRole(myModeRoleId);
  const isImpostor = role.side === 'impostor';
  const call = deadlock.lastMeeting;
  // Told to you alone, as the meeting was called.
  const note = call && deadlock.note && deadlock.note.at >= call.at - 1500 ? deadlock.note.text : null;
  const caller = call ? players[call.callerId]?.name ?? 'Someone' : null;
  const victim = call?.bodyId ? players[call.bodyId]?.name ?? 'a crewmate' : null;
  const canVote = isAlive && phase === 'voting' && !hasVoted;
  const board = Object.values(players).sort((a, b) => Number(b.isAlive) - Number(a.isAlive));

  const under = (p: Player) => {
    if (!p.isAlive) return 'Dead';
    if (p.id === myId) return 'You';
    if (p.id === call?.callerId) return 'Called it';
    return isImpostor && deadlock.teammates.includes(p.id) ? <span className="font-bold text-danger">Impostor too</span> : null;
  };

  return (
    <>
      <CallSplash />
      <Table chat={isAlive ? 'global' : 'dead'} side={isAlive ? <Jobs mine={role.side === 'crew'} /> : undefined}>
        <Card variant="glass" padding="lg">
          <Headline art={victim ? 'grave' : 'ballot'} title={victim ? 'Body reported' : 'Emergency meeting'}>
            {call && (
              <p className="text-ink">
                {victim ? <><strong>{caller}</strong> found <strong>{victim}</strong> in {call.place}.</> : <><strong>{caller}</strong> pressed the button.</>}
              </p>
            )}
            <p>
              {!isAlive ? 'You can watch, but the living cannot hear you.'
                : phase === 'day_discussion'
                  ? isImpostor ? 'Say where you were, and hope nobody was watching.'
                    : role.id === 'station_jester' ? 'Get them to vote for you. Do not look like you are trying.' : 'Say where you were and who you saw. The vote comes next.'
                  : hasVoted ? 'Your vote is in. Waiting for the rest.' : 'Pick someone to eject, or skip.'}
            </p>
          </Headline>

          {isAlive && note && (
            <div className="mb-6 flex items-start gap-3 rounded-2xl bg-info px-5 py-4 font-bold leading-snug text-print">
              <Info size={22} strokeWidth={2.5} className="shrink-0" />
              <p>{note} <span className="font-medium text-print/70">Only you know this.</span></p>
            </div>
          )}
          {!isAlive && myDeathReason && (
            <Notice label="What happened">{myDeathReason}{myKilledBy && <> It was <span className="text-[#c01f38]">{myKilledBy}</span>.</>}</Notice>
          )}

          <FaceBoard
            players={board}
            label="The crew"
            value={selectedVote}
            onPick={setSelectedVote}
            votes={phase === 'voting' ? voteCounts ?? undefined : undefined}
            note={under}
            locked={p => !p.isAlive}
            closed={!canVote}
          />

          {canVote && (
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button onClick={handleVote} disabled={!selectedVote} size="lg" className="sm:order-2 sm:flex-[2]">
                <span className="truncate">{selectedVote ? `Eject ${players[selectedVote]?.name ?? ''}` : 'Eject'}</span>
              </Button>
              <Button onClick={handleSkip} variant="secondary" size="lg" className="sm:flex-1">Skip</Button>
            </div>
          )}
        </Card>
      </Table>
    </>
  );
}

/** What you were in the middle of. Useful when somebody asks. */
function Jobs({ mine }: { mine: boolean }) {
  const deadlock = useGameStore(state => state.deadlock);
  if (deadlock.myTasks.length === 0) return null;
  return (
    <Card variant="glass" className="hidden lg:block">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-lg font-extrabold text-ink">{mine ? 'Your tasks' : 'Your cover story'}</h3>
        <p className="text-sm text-ink-muted">Station repairs: {deadlock.tasksCompleted}/{deadlock.tasksTotal}</p>
      </div>
      <TaskLines />
    </Card>
  );
}

/** The jobs you were given, and which of them are done. */
export function TaskLines({ className }: { className?: string }) {
  const deadlock = useGameStore(state => state.deadlock);
  return (
    <ul className={clsx('space-y-2', className)}>
      {deadlock.myTasks.map(id => {
        const c = getConsole(id);
        const done = deadlock.myTasksDone.includes(id);
        return (
          <li key={id} className="flex items-start gap-2.5 leading-snug">
            <span className={clsx('grid h-5 w-5 shrink-0 place-items-center rounded-md', done ? 'bg-success text-print' : 'bg-pit')}>
              {done && <Check size={14} strokeWidth={4} />}
            </span>
            <span className={done ? 'text-ink-muted line-through' : 'text-ink'}>
              <strong className={done ? undefined : 'text-warning'}>{getStationRoom(c?.roomId)?.name}</strong>: {c?.name}
            </span>
          </li>
        );
      })}
    </ul>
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
      className={clsx(
        'fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden font-sans animate-in fade-in duration-150',
        call.bodyId ? 'bg-[#a3142c]' : 'bg-[#b8600a]'
      )}
    >
      <span className="sunburst absolute inset-0 opacity-40" aria-hidden="true" />
      <span className="relative flex items-end justify-center gap-4 sm:gap-10">
        <CrewArt suit={colors[call.callerId] ?? 0} className="h-56 w-56 animate-pop sm:h-80 sm:w-80 sideways:h-40 sideways:w-40" />
        {call.bodyId
          ? <span className="pb-4"><CrewPortrait suit={colors[call.bodyId] ?? 0} size={96} pose="body" /></span>
          : (
            <span className="mb-6 grid h-28 w-28 animate-throb place-items-center rounded-full bg-[#e5344a] text-white shadow-[inset_0_6px_0_#ff8f8f,0_12px_0_#5c0716] sm:h-36 sm:w-36">
              <Siren size={64} strokeWidth={2.5} />
            </span>
          )}
      </span>
      <span className="relative -mt-3 animate-stamp rounded-3xl bg-paper px-7 py-4 text-center font-display text-3xl text-print shadow-[0_8px_0_rgb(0_0_0/0.45)] sm:text-6xl">
        {call.bodyId ? 'Body reported' : 'Emergency meeting'}
      </span>
      <span className="relative mt-6 px-5 text-center text-xl font-bold text-paper">
        {players[call.callerId]?.name ?? 'Someone'}
        {call.bodyId ? ` found ${players[call.bodyId]?.name ?? 'a crewmate'} in ${call.place}` : ' pressed the button'}
      </span>
    </button>,
    document.body
  );
}
