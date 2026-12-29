import { useEffect } from 'react';
import { isWatching, useGameStore } from '../../../lib/store';
import { stationScore } from '../../../lib/station/score';
import { networkManager } from '../../../lib/network';
import { Card } from '../../ui/Card';
import { Button } from '../../ui/Button';
import { Trophy, Skull, RotateCcw, Crosshair, Wrench, Sparkles, Eye } from 'lucide-react';
import { didIWin, roleWon, winVerb } from '../../../lib/winner';
import { stationRole } from '../../../data/stationRoles';
import CrewPortrait from './CrewPortrait';
import { useSuits } from './useSuits';
import EventLog from './EventLog';

export default function GameOver() {
  const { modeWinnerId, modeWinnerLabel, modeWinnerDescription, players, allModeRoles, myId, isHost, watching } =
    useGameStore(state => ({
      modeWinnerId: state.modeWinnerId,
      modeWinnerLabel: state.modeWinnerLabel,
      modeWinnerDescription: state.modeWinnerDescription,
      players: state.players,
      allModeRoles: state.allModeRoles,
      myId: state.myId,
      isHost: state.myId === state.hostId,
      watching: isWatching(state),
    }));

  const colors = useSuits();
  const log = networkManager.observe()?.station.state?.log ?? [];
  const headline = modeWinnerId === 'impostor' ? 'text-danger' : modeWinnerId === 'crew' ? 'text-success' : 'text-fuchsia-300';
  const iWon = didIWin(modeWinnerId, allModeRoles, myId);
  const known = !!modeWinnerId && !!allModeRoles;
  useEffect(() => {
    if (known) stationScore.sting(modeWinnerId === 'station_jester' ? 'jester' : iWon || watching ? 'win' : 'lose');
  }, [known]);

  return (
    <div className="w-full max-w-lg mx-auto animate-in fade-in zoom-in-95 duration-500">
      <Card variant="glass" className="text-center py-10">
        <div className={`w-16 h-16 mx-auto mb-5 rounded-2xl grid place-items-center border ${
          watching ? 'bg-accent/10 border-accent/40 text-accent'
            : iWon ? 'bg-success/10 border-success/40 text-success' : 'bg-danger/10 border-danger/40 text-danger'
        }`}>
          {watching ? <Eye size={28} /> : iWon ? <Trophy size={28} /> : <Skull size={28} />}
        </div>

        <p className={`text-[10px] uppercase tracking-[0.3em] mb-1 font-bold ${
          iWon ? 'text-success' : 'text-ink-muted'
        }`}>
          {watching ? 'You were watching' : iWon ? 'You win' : 'You lose'}
        </p>
        <h1 className={`font-display text-4xl mb-3 ${headline}`}>
          {modeWinnerLabel ?? 'Nobody'} {winVerb(modeWinnerLabel)}
        </h1>
        <p className="text-sm text-ink-muted max-w-sm mx-auto leading-relaxed mb-7">
          {modeWinnerDescription}
        </p>

        <div className="text-left max-w-xs mx-auto mb-7">
          <p className="text-[10px] uppercase tracking-[0.2em] text-ink-muted mb-2.5">Who was who</p>
          <ul className="space-y-1.5">
            {Object.values(players).map(p => {
              const role = stationRole(allModeRoles[p.id]);
              const Icon = role.side === 'impostor' ? Crosshair : role.side === 'neutral' ? Sparkles : Wrench;
              return (
                <li key={p.id} className="flex items-center gap-3 text-sm">
                  <span className="grid w-11 shrink-0 place-items-center">
                    {p.isAlive
                      ? <CrewPortrait suit={colors[p.id] ?? 0} size={44} />
                      : <CrewPortrait suit={colors[p.id] ?? 0} size={22} pose="body" />}
                  </span>
                  <span className={p.isAlive ? 'text-ink' : 'text-ink-muted line-through'}>
                    {p.name}
                  </span>
                  <span className={`ml-auto flex items-center gap-1.5 text-xs ${
                    role.side === 'impostor' ? 'text-danger' : role.side === 'neutral' ? 'text-fuchsia-300' : 'text-ink-muted'
                  }`}>
                    <Icon size={12} />
                    {role.name}
                    {roleWon(modeWinnerId, role.id) && <Trophy size={12} className="text-warning" aria-label="won" />}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {watching && log.length > 0 && (
          <details className="mx-auto mb-7 max-w-md rounded-xl border border-edge/60 bg-base/40 text-left">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink">How it happened</summary>
            <EventLog log={log} className="max-h-80 overflow-y-auto border-t border-edge/60 py-2" />
          </details>
        )}

        {isHost && (
          <Button onClick={() => networkManager.playAgain()} variant="accent" size="lg">
            <RotateCcw size={16} /> Back to lobby
          </Button>
        )}
      </Card>
    </div>
  );
}
