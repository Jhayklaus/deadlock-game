import { useEffect } from 'react';
import { isWatching, useGameStore } from '../../../lib/store';
import { stationScore } from '../../../lib/station/score';
import { networkManager } from '../../../lib/network';
import { didIWin, roleWon, winVerb } from '../../../lib/winner';
import { Ending } from '../../game/Ending';
import { Card } from '../../ui/Card';
import EventLog from './EventLog';

export default function GameOver() {
  const { winner, label, line, roles, myId, watching } = useGameStore(state => ({
    winner: state.modeWinnerId,
    label: state.modeWinnerLabel,
    line: state.modeWinnerDescription,
    roles: state.allModeRoles,
    myId: state.myId,
    watching: isWatching(state),
  }));

  const log = networkManager.observe()?.station.state?.log ?? [];
  const iWon = didIWin(winner, roles, myId);
  const known = !!winner && !!roles;
  useEffect(() => {
    if (known) stationScore.sting(winner === 'station_jester' ? 'jester' : iWon || watching ? 'win' : 'lose');
  }, [known]);

  return (
    <Ending
      title={`${label ?? 'Nobody'} ${winVerb(label)}`}
      line={line}
      result={watching ? 'watched' : iWon ? 'won' : 'lost'}
      roles={roles}
      won={id => roleWon(winner, roles[id])}
    >
      {watching && log.length > 0 && (
        <Card variant="glass" padding="none">
          <details>
            <summary className="cursor-pointer px-7 py-6 font-display text-xl text-ink">How it happened</summary>
            <EventLog log={log} className="max-h-96 overflow-y-auto px-3 pb-5" />
          </details>
        </Card>
      )}
    </Ending>
  );
}
