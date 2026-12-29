import { useEffect, useRef } from 'react';
import { SOUNDTRACKS } from '../data/soundtracks';
import type { Sting } from '../data/soundtracks';
import { score } from '../lib/score';
import type { Cue } from '../lib/score';
import { isWatching, useGameStore } from '../lib/store';
import type { DeadlockView, GameModeId, GamePhase, GameState } from '../lib/types';
import { classicWon, didIWin } from '../lib/winner';

/** What this game should sound like right now. */
function cueFor(mode: GameModeId, phase: GamePhase, sabotage: DeadlockView['sabotage']): Cue | null {
  const { plays, ready } = SOUNDTRACKS[mode];
  if (!ready[phase]) return null;
  if (phase === 'roaming' && sabotage?.kind === 'reactor') return { phase, loop: 'meltdown', endsAt: sabotage.endsAt };
  if (phase === 'roaming' && sabotage?.kind === 'lights') return { phase, loop: 'dark' };
  return { phase, loop: plays[phase] ?? null };
}

/** The moment a phase opens with, for the games played around a table. */
function momentFor(s: GameState): Sting | null {
  const classic = s.gameMode === 'classic_mafia';
  switch (s.phase) {
    case 'role_assignment':
      return 'reveal';
    case 'night':
      return 'nightfall';
    case 'day_discussion':
      if (!classic) return null;
      return /found dead/.test(s.lastNightResult) ? 'murder' : 'morning';
    case 'trial_defense':
      return 'gavel';
    case 'elimination_reveal':
      return s.eliminationResult?.eliminatedId ? 'out' : 'safe';
    case 'game_over': {
      if (classic && s.winner === 'jester') return 'jester';
      const won = classic
        ? !!s.winner && classicWon(s.winner, s.allRoles?.[s.myId], s.alsoWon.includes(s.myId))
        : didIWin(s.modeWinnerId, s.allModeRoles, s.myId);
      return won || isWatching(s) ? 'win' : 'lose';
    }
    default:
      return null;
  }
}

/** Every game has a score of its own. This follows the game and tells it where we are. */
export function useSoundtrack() {
  const { phase, gameMode, sabotage, decided } = useGameStore(state => ({
    phase: state.phase,
    gameMode: state.gameMode,
    sabotage: state.deadlock.sabotage,
    // The phase can get here a moment before the result does.
    decided: state.gameMode === 'classic_mafia' ? !!state.winner && !!state.allRoles : !!state.modeWinnerId && !!state.allModeRoles,
  }));

  useEffect(() => {
    score.direct(gameMode, cueFor(gameMode, phase, sabotage));
  }, [phase, gameMode, sabotage?.kind, sabotage?.endsAt]);

  // A phase we refreshed into has had its moment already.
  const heard = useRef(phase);
  useEffect(() => {
    if (heard.current === phase || (phase === 'game_over' && !decided)) return;
    heard.current = phase;
    // Deadlock's happen where you can see them, so its own screens call for them.
    if (gameMode === 'deadlock') return;
    const moment = momentFor(useGameStore.getState());
    if (moment) score.sting(moment);
  }, [phase, gameMode, decided]);
}
