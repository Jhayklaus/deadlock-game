import { useEffect } from 'react';
import { useGameStore } from '../lib/store';
import { soundManager } from '../lib/sound';
import type { Cue } from '../lib/station/score';
import { stationScore } from '../lib/station/score';
import type { DeadlockView, GamePhase } from '../lib/types';

/** What the station should sound like right now. */
function stationCue(phase: GamePhase, sabotage: DeadlockView['sabotage']): Cue | null {
  switch (phase) {
    case 'role_assignment':
      return { act: 'briefing', loop: null };
    case 'roaming':
      return sabotage?.kind === 'reactor' ? { act: 'station', loop: 'meltdown', endsAt: sabotage.endsAt }
        : { act: 'station', loop: sabotage?.kind === 'lights' ? 'dark' : 'station' };
    case 'day_discussion':
      return { act: 'meeting', loop: 'meeting' };
    case 'voting':
      return { act: 'meeting', loop: 'vote' };
    case 'elimination_reveal':
      return { act: 'verdict', loop: null };
    case 'game_over':
      return { act: 'ending', loop: null };
    default:
      return null;
  }
}

/** Deadlock has a score of its own. Every other mode plays the theme. */
export function useSoundtrack() {
  const { phase, gameMode, sabotage } = useGameStore(state => ({
    phase: state.phase, gameMode: state.gameMode, sabotage: state.deadlock.sabotage,
  }));

  useEffect(() => {
    const play = () => {
      if (gameMode !== 'deadlock' && phase !== 'lobby' && phase !== 'game_over') soundManager.playBackgroundMusic();
      else soundManager.stopBackgroundMusic();
    };
    play();
    // Unmuting mid-game should bring the music straight back.
    return soundManager.onMuteChange(muted => { if (!muted) play(); });
  }, [phase, gameMode]);

  useEffect(() => {
    stationScore.direct(gameMode === 'deadlock' ? stationCue(phase, sabotage) : null);
  }, [phase, gameMode, sabotage?.kind, sabotage?.endsAt]);
}
