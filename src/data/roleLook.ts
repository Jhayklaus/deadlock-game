/**
 * How each role is shown: whose side it is on, and the colour its card is
 * printed in. The figure itself is `public/art/roles/<art>.webp`.
 */
import type { GameModeId } from '../lib/types';
import { toneOf, type Tone } from '../lib/watching';
import { STATION_ROLES } from './stationRoles';

export interface RoleLook {
  readonly art: string;
  readonly name: string;
  readonly tone: Tone;
  readonly back: string;
}

/** Picked to set the figure off, not to match it. */
const BACKS: Record<string, string> = {
  mafia: '#ffb3a7', framer: '#ffc3cf', detective: '#ffd789', doctor: '#7fd6c2', civilian: '#a9dcf0',
  vigilante: '#ffd36b', mayor: '#ffcf5e', serial_killer: '#e5566a', jester: '#a7e3d4', bodyguard: '#ffcb66',
  medium: '#ffd08a', escort: '#bfe6d8', veteran: '#ffcf7d', lookout: '#ffc9a0', spy: '#8fd8e6',
  survivor: '#a8d8f0', executioner: '#ff8f7a', witch: '#cbb2ff',
  crewmate: '#ffd789', impostor: '#ffb8dc', common: '#a6d8ef', undercover: '#a8ecd2', blank: '#c98a4b',
  frequency_civilian: '#ffcf8f', frequency_spy: '#a9dcff',
  station_crew: '#ffd98f', station_engineer: '#8fdcc6', station_medic: '#ff9c8f', station_tracker: '#ffc48f',
  station_sheriff: '#93cdf2', station_jester: '#ffe08a', station_scavenger: '#d3b8ff', station_impostor: '#f7c3b0',
  station_mimic: '#f9d58a', station_cleaner: '#9fe0d2',
};

const NAMES: Record<string, string> = {
  frequency_civilian: 'Operative', frequency_spy: 'Rogue', undercover: 'Undercover', blank: 'The Blank',
};

export function roleLook(mode: GameModeId, roleId: string): RoleLook {
  const plain = roleId.replace(/^station_/, '').replace(/_/g, ' ');
  return {
    art: roleId === 'frequency_civilian' ? 'operative' : roleId,
    name: NAMES[roleId] ?? Object.values(STATION_ROLES).find(r => r.id === roleId)?.name
      ?? plain.replace(/\b\w/g, c => c.toUpperCase()),
    tone: toneOf(mode, roleId),
    back: BACKS[roleId] ?? '#ffd789',
  };
}
