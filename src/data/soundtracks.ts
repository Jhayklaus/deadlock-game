import type { GameModeId, GamePhase } from '../lib/types';

/**
 * Which music each game plays, and when.
 *
 * Every game has a score of its own, in scripts/music, with one tune running
 * through it. The loops follow the phases; the stings are for the moments that
 * stop everybody in their tracks. lib/score.ts does the playing.
 */

export type Loop =
  | 'station' | 'dark' | 'meltdown' | 'meeting'
  | 'night' | 'day' | 'trial' | 'verdict'
  | 'play' | 'guess' | 'vote';

export type Sting =
  | 'reveal' | 'win' | 'lose' | 'jester'
  | 'report' | 'emergency' | 'death' | 'eject'
  | 'nightfall' | 'morning' | 'murder' | 'gavel'
  | 'out' | 'safe';

export type Track = Loop | Sting;

export interface Soundtrack {
  /** `seconds` once round, as printed by the script. */
  loops: Partial<Record<Loop, {
    seconds: number;
    level: number;
    /** Picks up where it left off, instead of from the top. */
    resumes?: boolean;
    /** Played once, so that it ends as the clock does. */
    once?: boolean;
  }>>;
  /** `hold` is how long the loops keep out of its way. */
  stings: Partial<Record<Sting, { level: number; hold?: number }>>;
  /** What plays through each phase. Anything missing is silence. */
  plays: Partial<Record<GamePhase, Loop>>;
  /** What each phase might call for, itself or as it ends. In the order it is likely to be wanted. */
  ready: Partial<Record<GamePhase, ReadonlyArray<Track>>>;
}

const bars = (count: number, tempo: number, beats = 4) => (count * beats * 60) / tempo;

const ENDINGS = { win: { level: 0.5 }, lose: { level: 0.5 } } as const;

/** The three word games go through the same phases. People talk over all of them. */
const wordGame = (seconds: number, guess?: number): Soundtrack => ({
  loops: {
    play: { seconds, level: 0.38 },
    vote: { seconds, level: 0.4 },
    ...(guess && { guess: { seconds: guess, level: 0.45 } }),
  },
  stings: { reveal: { level: 0.5, hold: 4.6 }, out: { level: 0.5 }, safe: { level: 0.5 }, ...ENDINGS },
  plays: { day_discussion: 'play', voting: 'vote', ...(guess && { impostor_guess: 'guess' }) },
  ready: {
    role_assignment: ['reveal', 'play'],
    day_discussion: ['play', 'vote'],
    voting: ['vote', 'out', 'safe', ...(guess ? ['guess'] as const : []), 'win', 'lose'],
    elimination_reveal: ['out', 'safe', 'play'],
    ...(guess && { impostor_guess: ['guess', 'win', 'lose', 'out', 'play'] }),
    game_over: ['win', 'lose'],
  },
});

export const SOUNDTRACKS: Record<GameModeId, Soundtrack> = {
  // Sneaky jazz by day, a lullaby by night, and something low and slow in court.
  classic_mafia: {
    loops: {
      night: { seconds: bars(16, 80, 3), level: 0.5 },
      day: { seconds: bars(16, 108), level: 0.38 },
      vote: { seconds: bars(16, 108), level: 0.4 },
      trial: { seconds: bars(8, 72), level: 0.42 },
      verdict: { seconds: bars(8, 72), level: 0.45 },
    },
    stings: {
      reveal: { level: 0.5, hold: 5 },
      nightfall: { level: 0.5, hold: 3.6 },
      morning: { level: 0.45, hold: 3.2 },
      murder: { level: 0.55, hold: 4.6 },
      gavel: { level: 0.5, hold: 3 },
      out: { level: 0.5 },
      safe: { level: 0.5 },
      ...ENDINGS,
      jester: { level: 0.55 },
    },
    plays: { night: 'night', day_discussion: 'day', voting: 'vote', trial_defense: 'trial', trial_verdict: 'verdict' },
    ready: {
      role_assignment: ['reveal', 'nightfall', 'night'],
      night: ['nightfall', 'night', 'morning', 'murder', 'day', 'win', 'lose'],
      day_discussion: ['morning', 'murder', 'day', 'vote'],
      voting: ['vote', 'gavel', 'trial', 'out', 'safe', 'nightfall', 'night'],
      trial_defense: ['gavel', 'trial', 'verdict'],
      trial_verdict: ['verdict', 'out', 'safe', 'nightfall', 'night'],
      elimination_reveal: ['out', 'safe', 'nightfall', 'night', 'win', 'lose', 'jester'],
      game_over: ['win', 'lose', 'jester'],
    },
  },

  // A game show made of wood.
  word_impostor: wordGame(bars(16, 116), bars(12, 96)),
  // A guitar in a trench coat, and somebody whistling.
  undercover: wordGame(bars(16, 104)),
  // Late-night radio, with a morse key.
  frequency_spy: wordGame(bars(16, 108)),

  deadlock: {
    loops: {
      station: { seconds: bars(32, 92), level: 0.36, resumes: true },
      dark: { seconds: bars(6, 56), level: 0.55 },
      // Forty-five seconds to the explosion, which is where the countdown has to run out.
      meltdown: { seconds: 45, level: 0.42, once: true },
      meeting: { seconds: bars(16, 100), level: 0.24 },
      // The meeting with more going on, bar for bar.
      vote: { seconds: bars(16, 100), level: 0.3 },
    },
    stings: {
      reveal: { level: 0.5, hold: 5.5 },
      report: { level: 0.6, hold: 3.8 },
      emergency: { level: 0.55, hold: 2.6 },
      death: { level: 0.6, hold: 2.4 },
      eject: { level: 0.5, hold: 4.5 },
      ...ENDINGS,
      jester: { level: 0.55 },
    },
    // Out on the station it depends what has been broken: see useSoundtrack.
    plays: { roaming: 'station', day_discussion: 'meeting', voting: 'vote' },
    ready: {
      role_assignment: ['reveal', 'station'],
      roaming: ['station', 'report', 'emergency', 'death', 'meltdown', 'dark'],
      day_discussion: ['report', 'emergency', 'meeting', 'vote', 'eject'],
      voting: ['report', 'emergency', 'meeting', 'vote', 'eject'],
      elimination_reveal: ['eject', 'station'],
      game_over: ['win', 'lose', 'jester'],
    },
  },
};
