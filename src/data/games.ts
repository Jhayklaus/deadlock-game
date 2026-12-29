import type { GameModeId } from '../lib/types';

/** What each game is called on the box. */
export const GAME_NAMES: Record<GameModeId, string> = {
  classic_mafia: 'Classic Mafia',
  word_impostor: 'Word Impostor',
  undercover: 'Undercover',
  frequency_spy: 'Frequency Spy',
  deadlock: 'Deadlock',
};

/** One line on what happens in it. */
export const GAME_PITCH: Record<GameModeId, string> = {
  classic_mafia: 'The town sleeps, somebody dies, and everybody has a story. Find the killers before they run out of neighbours.',
  word_impostor: 'Everyone knows the secret word except one of you. Give a clue, watch faces, vote out the bluffer.',
  undercover: 'Two words that are almost the same, and one player with nothing at all. Say enough to fit in.',
  frequency_spy: 'You are all on the same number from 1 to 100. One of you is miles off and talking anyway.',
  deadlock: 'Walk a broken space station in real time. Fix it, stick together, and report the bodies.',
};

/** What to tell a room that is waiting to start. */
export const GAME_LOBBY: Record<GameModeId, string> = {
  classic_mafia: 'Everybody looks innocent so far.',
  word_impostor: 'One of you will not know the word.',
  undercover: 'Two words, one agent, no eye contact.',
  frequency_spy: 'Tune in. Somebody is on the wrong station.',
  deadlock: 'Suit up. Not everyone here is crew.',
};

export const GAME_ORDER: ReadonlyArray<GameModeId> = ['classic_mafia', 'deadlock', 'word_impostor', 'undercover', 'frequency_spy'];
