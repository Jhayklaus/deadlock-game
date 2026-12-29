import type { GameModeId } from '../lib/types';

/**
 * The three games that are all talk: everyone holds a secret, and one secret is
 * wrong. They play on the same screens and only the words on them change.
 */
export interface WordGame {
  /** What your card says under your name, by role. */
  readonly roles: Record<string, { side: string; advice: string }>;
  readonly waiting: string;
  readonly table: string;
  readonly opening: string;
  readonly talk: string;
  readonly talkLine: string;
  readonly vote: string;
  readonly confirm: string;
  readonly skip: string;
  readonly done: string;
  readonly out: string;
  readonly outLine: string;
}

export const WORD_GAMES: Partial<Record<GameModeId, WordGame>> = {
  word_impostor: {
    roles: {
      crewmate: {
        side: 'You know the word',
        advice: 'Give a clue that only somebody who knows the word would give. Too easy, and the Impostor learns it too.',
      },
      impostor: {
        side: 'You do not know the word',
        advice: 'Listen, nod, and bluff. If they vote you out you still get one guess at the word.',
      },
    },
    waiting: 'The table is about to open.',
    table: 'The table',
    opening: 'Everyone gives one clue. One of you is guessing.',
    talk: 'Give a clue',
    talkLine: 'One each. Watch who stays vague.',
    vote: 'Who does not know the word?',
    confirm: 'Accuse',
    skip: 'Skip',
    done: 'Waiting for the rest of the table.',
    out: 'You are out',
    outLine: 'You can watch, but the table cannot hear you.',
  },
  undercover: {
    roles: {
      common: {
        side: 'You are one of the many',
        advice: 'Say something true about your word without giving it away. Somebody here has a different one.',
      },
      undercover: {
        side: 'Your word is the odd one',
        advice: 'It is close to theirs, but not the same. Work out what they have, then talk about that.',
      },
      blank: {
        side: 'You have no word at all',
        advice: 'Go late, listen hard, and sound sure of yourself.',
      },
    },
    waiting: 'The briefing starts in a moment.',
    table: 'The briefing',
    opening: 'Describe your word without saying it. Somebody has a different one.',
    talk: 'Describe your word',
    talkLine: 'Careful. Your word might be the odd one.',
    vote: 'Whose word is different?',
    confirm: 'Expose',
    skip: 'Skip',
    done: 'Waiting for the other agents.',
    out: 'Your cover is blown',
    outLine: 'You can watch, but nobody can hear you.',
  },
  frequency_spy: {
    roles: {
      frequency_civilian: {
        side: 'You are on the right station',
        advice: 'Everyone else is near this number too. Say where you would put it, and listen for who is miles off.',
      },
      frequency_spy: {
        side: 'You are on the wrong station',
        advice: 'Their number is nowhere near yours. Work out where they are and drift over.',
      },
    },
    waiting: 'Going on air in a moment.',
    table: 'On air',
    opening: 'Give a clue to where you are on the scale. Never say the number.',
    talk: 'Where are you on the scale?',
    talkLine: 'Give an example, not a number.',
    vote: 'Who is on another station?',
    confirm: 'Cut off',
    skip: 'Pass',
    done: 'Waiting for the other listeners.',
    out: 'You are off air',
    outLine: 'You can listen in, but nobody hears you.',
  },
};
