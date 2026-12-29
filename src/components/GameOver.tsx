import { useEffect } from 'react';
import { isWatching, useGameStore } from '../lib/store';
import { soundManager } from '../lib/sound';
import { classicWon } from '../lib/winner';
import type { ClassicWinner } from '../lib/types';
import { roleLook } from '../data/roleLook';
import { Ending } from './game/Ending';

const ENDINGS: Partial<Record<ClassicWinner, readonly [string, string]>> = {
  town: ['The Town wins', 'The killers are gone. Everyone can sleep tonight.'],
  mafia: ['The Mafia wins', 'There is nobody left who can stop them.'],
  serial_killer: ['The Serial Killer wins', 'It was the quiet one. It is always the quiet one.'],
  jester: ['The Jester wins', 'You voted them out. That was the whole plan.'],
};

export default function GameOver() {
  const { winner, roles, alsoWon, myId, watching } = useGameStore(state => ({
    winner: state.winner,
    roles: state.allRoles,
    alsoWon: state.alsoWon,
    myId: state.myId,
    watching: isWatching(state),
  }));
  useEffect(() => { soundManager.playVictorySound(); }, []);
  if (!winner || !roles) return null;

  const won = (id: string) => classicWon(winner, roles[id], alsoWon.includes(id));
  const [title, line] = ENDINGS[winner] ?? [`The ${roleLook('classic_mafia', winner).name} wins`, ''];
  return <Ending title={title} line={line} result={watching ? 'watched' : won(myId) ? 'won' : 'lost'} roles={roles} won={won} />;
}
