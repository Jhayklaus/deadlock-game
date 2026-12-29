/**
 * Turning what the host holds into something a person can read.
 *
 * For a host who is watching instead of playing: whose side everyone is on, and
 * what each of them is doing this very moment, in every mode.
 */
import type { Observation } from './network';
import type { NightActions } from './nightResolution';
import type { GameModeId, GamePhase, Player, PlayerId, Role } from './types';
import { isMafiaRole, isTownRole } from './types';
import { sideOf } from '../data/stationRoles';

/** Whose side somebody is on, for colouring their name. */
export type Tone = 'good' | 'odd' | 'bad';

const HIDDEN = new Set(['impostor', 'undercover', 'frequency_spy']);

export function toneOf(mode: GameModeId, roleId: string | undefined): Tone {
  if (!roleId) return 'good';
  if (mode === 'deadlock') return ({ crew: 'good', neutral: 'odd', impostor: 'bad' } as const)[sideOf(roleId)];
  if (mode === 'classic_mafia') {
    return isMafiaRole(roleId as Role) ? 'bad' : isTownRole(roleId as Role) ? 'good' : 'odd';
  }
  return HIDDEN.has(roleId) ? 'bad' : roleId === 'blank' ? 'odd' : 'good';
}

export const TONE_TEXT: Record<Tone, string> = {
  good: 'text-success',
  odd: 'text-fuchsia-300',
  bad: 'text-danger',
};

type NameOf = (id: PlayerId) => string;

/** What somebody has chosen to do tonight, or null while they are still thinking. */
function tonight(id: PlayerId, night: NightActions, nameOf: NameOf): string | null {
  const visits: Array<[Record<PlayerId, PlayerId>, string]> = [
    [night.mafiaVote, 'Going to kill'],
    [night.serialKillerTargets, 'Going to kill'],
    [night.vigilanteTargets, 'Going to shoot'],
    [night.doctorTargets, 'Saving'],
    [night.bodyguardTargets, 'Guarding'],
    [night.detectiveTargets, 'Investigating'],
    [night.escortTargets, 'Keeping busy:'],
    [night.framerTargets, 'Framing'],
    [night.lookoutTargets, 'Watching'],
  ];
  for (const [chosen, verb] of visits) {
    if (chosen[id]) return `${verb} ${chosen[id] === id ? 'themselves' : nameOf(chosen[id])}`;
  }
  if (night.veteranAlerts[id]) return 'On alert, armed';
  if (night.survivorVests[id]) return 'Wearing a vest';
  const spell = night.witchControls[id];
  return spell ? `Sending ${nameOf(spell.victimId)} to ${nameOf(spell.newTargetId)}` : null;
}

/** One line on what a player is doing, or how they went. */
export function doingNow(
  player: Player,
  seen: Observation,
  game: { phase: GamePhase; mode: GameModeId; accusedId: PlayerId | null; guesserId: PlayerId | null; typing: boolean },
  nameOf: NameOf,
): string {
  const { id } = player;
  if (!player.isAlive) {
    if (game.phase === 'impostor_guess' && game.guesserId === id) return 'Guessing the word';
    const death = seen.deaths[id];
    if (!death) return 'Voted out';
    if (death.killedBy) return `Killed by ${death.killedBy}`;
    return /eliminated by the town/i.test(death.reason) ? 'Voted out' : 'Dead';
  }
  switch (game.phase) {
    case 'night':
      return tonight(id, seen.night, nameOf) ?? 'Nothing yet';
    case 'voting':
      if (!(id in seen.votes)) return 'Still deciding';
      return seen.votes[id] ? `Voted for ${nameOf(seen.votes[id]!)}` : 'Skipped the vote';
    case 'trial_defense':
      return id === game.accusedId ? 'On trial' : 'Listening';
    case 'trial_verdict':
      if (id === game.accusedId) return 'On trial';
      return ({ guilty: 'Guilty', innocent: 'Not guilty', abstain: 'Abstained' } as const)[seen.verdicts[id]]
        ?? 'Still deciding';
    default:
      return game.typing ? 'Typing…' : game.phase === 'day_discussion' ? 'Listening' : '';
  }
}
