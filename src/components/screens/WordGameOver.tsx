import { useEffect } from 'react';
import { isWatching, useGameStore } from '../../lib/store';
import { soundManager } from '../../lib/sound';
import { didIWin, roleWon, winVerb } from '../../lib/winner';
import { Ending } from '../game/Ending';

export default function WordGameOver() {
  const { winnerId, label, line, roles, myId, watching } = useGameStore(state => ({
    winnerId: state.modeWinnerId,
    label: state.modeWinnerLabel,
    line: state.modeWinnerDescription,
    roles: state.allModeRoles,
    myId: state.myId,
    watching: isWatching(state),
  }));
  useEffect(() => { soundManager.playVictorySound(); }, []);

  return (
    <Ending
      title={label ? `${label} ${winVerb(label)}` : 'Game over'}
      line={line}
      result={watching ? 'watched' : didIWin(winnerId, roles, myId) ? 'won' : 'lost'}
      roles={roles}
      won={id => roleWon(winnerId, roles[id])}
    />
  );
}
