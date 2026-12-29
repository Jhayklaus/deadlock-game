import { useEffect } from 'react';
import { clsx } from 'clsx';
import { Check, Minus, ThumbsDown, ThumbsUp } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useGameStore } from '../lib/store';
import { networkManager } from '../lib/network';
import { soundManager } from '../lib/sound';
import type { Verdict } from '../lib/types';
import { BustArt, Prop } from './art';
import { Card } from './ui/Card';
import { Table } from './game/Table';

const VERDICTS: ReadonlyArray<{ value: Verdict; label: string; icon: LucideIcon; look: string }> = [
  { value: 'guilty', label: 'Guilty', icon: ThumbsDown, look: 'key-danger text-white' },
  { value: 'abstain', label: 'Abstain', icon: Minus, look: 'key-surface text-ink' },
  { value: 'innocent', label: 'Innocent', icon: ThumbsUp, look: '[--key:94_214_132] text-print' },
];

/**
 * The trial: the accused speaks, then the jury decides.
 *
 * Covers both `trial_defense` and `trial_verdict`, since the two share a
 * layout and only differ in what the lower half offers.
 */
export default function TrialPhase() {
  const { phase, players, myId, accusedId, verdictCounts, myVerdict } = useGameStore(state => ({
    phase: state.phase,
    players: state.players,
    myId: state.myId,
    accusedId: state.accusedId,
    verdictCounts: state.verdictCounts,
    myVerdict: state.myVerdict,
  }));

  useEffect(() => { soundManager.playPhaseChange(); }, [phase]);

  const accused = accusedId ? players[accusedId] : null;
  if (!accused) return null;

  const isAccused = myId === accusedId;
  const isAlive = !!players[myId]?.isAlive;
  const isDefense = phase === 'trial_defense';
  const { guilty, innocent, cast, total } = verdictCounts;

  return (
    <Table chat={isAlive ? 'global' : 'dead'}>
      <Card variant="glass" padding="lg" className="overflow-hidden">
        {/* In the dock */}
        <div className="relative mx-auto h-48 w-64 sm:h-72 sm:w-80">
          <span className="absolute left-1/2 top-2 h-36 w-36 -translate-x-1/2 rounded-full bg-paper/15 sm:h-52 sm:w-52" />
          <BustArt player={accused} className="absolute left-1/2 top-0 h-36 w-36 -translate-x-1/2 sm:h-52 sm:w-52" />
          <Prop id="stand" className="absolute -bottom-4 left-1/2 h-48 w-48 max-w-none -translate-x-1/2 sm:h-72 sm:w-72" />
        </div>
        <h2 className="mt-5 text-center font-display text-display-sm text-ink poster sm:text-display">
          {isAccused ? 'You are on trial' : `${accused.name} is on trial`}
        </h2>

        {isDefense ? (
          <p className="mx-auto mt-4 max-w-md text-center text-lg leading-snug text-ink-muted">
            {isAccused
              ? 'Say something. Claim a role, name a suspect, explain yourself. The jury votes next.'
              : `Hear them out. You vote on it once they are done.`}
          </p>
        ) : (
          <>
            {isAccused || !isAlive ? (
              <p className="mt-6 text-center text-lg font-bold text-ink">
                {isAccused ? 'You do not get a vote on this one.' : 'The dead have no vote.'}
              </p>
            ) : (
              <>
                <div className="mt-6 grid grid-cols-3 gap-3">
                  {VERDICTS.map(({ value, label, icon: Icon, look }) => (
                    <button
                      key={value}
                      onClick={() => networkManager.sendVerdict(value)}
                      aria-pressed={myVerdict === value}
                      className={clsx('key relative flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-3xl font-extrabold', look, myVerdict === value && 'ring-[5px] ring-paper')}
                    >
                      <Icon size={28} strokeWidth={2.5} />
                      {label}
                      {myVerdict === value && (
                        <span className="absolute -right-2 -top-2 grid h-8 w-8 animate-pop place-items-center rounded-full bg-paper text-print"><Check size={18} strokeWidth={4} /></span>
                      )}
                    </button>
                  ))}
                </div>
                {myVerdict && <p className="mt-5 text-center text-ink-muted">You can change your mind until time runs out.</p>}
              </>
            )}

            {/* The scales */}
            <div className="mx-auto mt-6 flex max-w-md items-stretch gap-2 text-center" aria-label={`${guilty} guilty, ${innocent} innocent`}>
              <Side count={guilty} label="Guilty" winning={guilty > innocent} tone="text-danger" />
              <Side count={innocent} label="Innocent" winning={innocent >= guilty && cast > 0} tone="text-success" />
            </div>
            <p className="mt-3 text-center text-ink-muted">
              {cast > 0 ? `${cast} of ${total} have voted.` : 'Nobody has voted yet.'}{guilty === innocent && cast > 0 && ' A tie lets them go.'}
            </p>
          </>
        )}
      </Card>
    </Table>
  );
}

function Side({ count, label, winning, tone }: { count: number; label: string; winning: boolean; tone: string }) {
  return (
    <div className={clsx('flex-1 rounded-3xl px-4 py-3 transition-colors', winning ? 'bg-surface solid-shadow-sm' : 'bg-pit/30')}>
      <p key={count} className={clsx('animate-pop font-display text-display-lg leading-none tabular', tone)}>{count}</p>
      <p className="mt-1 font-bold text-ink">{label}</p>
    </div>
  );
}
