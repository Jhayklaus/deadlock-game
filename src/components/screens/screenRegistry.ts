import { lazy, ComponentType } from 'react';
import type { GameModeId } from '../../lib/types';

export interface ModeScreens {
  lobby: ComponentType;
  roleReveal: ComponentType;
  dayPhase: ComponentType;
  gameOver: ComponentType;
  impostorGuess?: ComponentType;
  /** Deadlock: the station map, shown during the roaming phase. */
  station?: ComponentType;
  /** The same place, for a host who is watching instead of playing. */
  watchStation?: ComponentType;
  /** Replaces the shared vote-result screen. */
  elimination?: ComponentType;
}

// One lobby for every game: the room looks the same, only the paint changes.
const LobbyRoom = lazy(() => import('./LobbyRoom'));

// The three talking games differ in what is on the cards, not in how they play.
const wordScreens: ModeScreens = {
  lobby: LobbyRoom,
  roleReveal: lazy(() => import('./WordReveal')),
  dayPhase: lazy(() => import('./WordDay')),
  gameOver: lazy(() => import('./WordGameOver')),
};

const screenRegistry: Record<GameModeId, ModeScreens> = {
  classic_mafia: {
    lobby: LobbyRoom,
    roleReveal: lazy(() => import('../RoleCard')),
    dayPhase: lazy(() => import('../DayPhase')),
    gameOver: lazy(() => import('../GameOver')),
  },
  word_impostor: { ...wordScreens, impostorGuess: lazy(() => import('./ImpostorGuess')) },
  undercover: wordScreens,
  frequency_spy: wordScreens,
  deadlock: {
    lobby: LobbyRoom,
    roleReveal: lazy(() => import('./deadlock/RoleReveal')),
    // Meetings share the voting machinery but are framed around the station,
    // so they get their own screen rather than Word Impostor's.
    dayPhase: lazy(() => import('./deadlock/Meeting')),
    gameOver: lazy(() => import('./deadlock/GameOver')),
    station: lazy(() => import('./deadlock/Station')),
    watchStation: lazy(() => import('./deadlock/Watch')),
    elimination: lazy(() => import('./deadlock/Ejection')),
  },
};

export function getScreens(modeId: GameModeId): ModeScreens {
  return screenRegistry[modeId];
}
