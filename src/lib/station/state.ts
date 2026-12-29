/**
 * The state of a Deadlock round, and the numbers that shape it.
 *
 * Plain JSON on purpose: the host serialises the whole thing for host
 * migration and for surviving its own page refresh.
 */
import type { SabotageKind } from '../types';
import type { StationRoleId } from '../../data/stationRoles';
import { appetiteFor, sideOf } from '../../data/stationRoles';
import { DEFAULT_STATION_MAP, WALL_HEIGHT } from '../../data/stationMaps';

/** World units a second. */
export const WALK_SPEED = 205;
export const GHOST_SPEED = 270;

/** How far each side sees. Lights-out only affects the crew. */
export const CREW_SIGHT = 390;
export const IMPOSTOR_SIGHT = 500;
export const DARK_SIGHT = 135;
export const VENT_SIGHT = 210;

export const USE_RANGE = 88;
export const BUTTON_RANGE = 150;
export const REPORT_RANGE = 135;
export const KILL_RANGE = 105;
export const VENT_RANGE = 72;

/** The Sheriff's gun carries further than a knife. */
export const SHOT_RANGE = 210;
/** Shielding or tagging somebody. */
export const TOUCH_RANGE = 125;
/** Eating or cleaning up a body. */
export const BODY_RANGE = 100;

export const SCAN_RADIUS = 760;

/** An engineer is quick in the vents, not at home in them. */
export const ENGINEER_VENT_SECONDS = 12;
export const ENGINEER_VENT_COOLDOWN_SECONDS = 20;

/** What a killer waits after hitting a shield. Long enough to be caught standing there. */
export const SHIELD_BREAK_SECONDS = 10;

/** How often a Tracker hears from the person they tagged. */
export const TRACK_MS = 700;

/** Nobody can hit the button in the first moments of a round. */
export const BUTTON_COOLDOWN_SECONDS = 15;

/** Position updates a second, in both directions. */
export const TICK_HZ = 12;

/** Characters are drawn standing up from their feet, about this tall. */
export const BODY_HEIGHT = WALL_HEIGHT;

export interface Pose {
  x: number;
  y: number;
  /** Degrees, 0 facing right, 90 facing the camera. */
  f: number;
  /** 1 walking, 2 busy at a console, 3 lying down pretending to be dead. */
  a: 0 | 1 | 2 | 3;
}

export interface StationBodyState {
  playerId: string;
  x: number;
  y: number;
  /** Host only: who did it, for the bots that watched. */
  killerId: string;
  at: number;
}

export type StationEventKind =
  | 'round' | 'kill' | 'saved' | 'vent' | 'ability' | 'task' | 'sabotage' | 'fix' | 'cams' | 'meeting' | 'vote';

/** One line of the station's logbook. */
export interface StationEvent {
  n: number;
  at: number;
  kind: StationEventKind;
  /** Whose doing it was. */
  who: string | null;
  text: string;
}

export interface StationState {
  mapId: string;
  roles: Record<string, StationRoleId>;
  impostorIds: string[];
  /** Suit colour per player, fixed for the whole game. */
  colors: Record<string, number>;
  pose: Record<string, Pose>;
  /** Bumped whenever the host moves someone, so stale positions are ignored. */
  seq: Record<string, number>;
  /** Who is inside which vent. */
  vent: Record<string, string>;
  tasks: Record<string, string[]>;
  done: Record<string, string[]>;
  bodies: StationBodyState[];
  killReadyAt: Record<string, number>;
  sabotageReadyAt: Record<string, number>;
  /** Each role's own ability. What it does is up to the role. */
  abilityReadyAt: Record<string, number>;
  abilityUntil: Record<string, number>;
  /** Uses spent, bullets included. */
  used: Record<string, number>;
  ventReadyAt: Record<string, number>;
  ventUntil: Record<string, number>;
  /** Who is sitting at the cameras. */
  atCams: string[];
  /** Medic to the person they are protecting. */
  shields: Record<string, string>;
  /** Tracker to the person they tagged, and the name that person was using. */
  tags: Record<string, { id: string; as: string }>;
  /** Mimic to the person they look like. */
  disguises: Record<string, string>;
  /** Scavengers, and how many bodies they have been through. */
  eaten: Record<string, number>;
  appetite: number;
  buttonReadyAt: number;
  emergenciesUsed: string[];
  sabotage: { kind: SabotageKind; roomId: string | null; endsAt: number } | null;
  /** Killed this round and not yet known to the living. */
  unreported: string[];
  /** What really happened. Kept only for a host who is not playing, and never sent to a player. */
  log: StationEvent[];
  rounds: number;
  /** The host's time at its last tick. Every other time here is on this clock. */
  clock: number;
}

/**
 * A disguised player is sent to everyone under this id instead of their own, so
 * nothing on the wire says who is underneath.
 */
export const maskOf = (id: string): string => `as:${id}`;
/** Whose name and suit to show for an id, mask or not. */
export const faceOf = (id: string): string => (id.startsWith('as:') ? id.slice(3) : id);

/**
 * Who wears what. Worked out from the ids alone, so the lobby can already show
 * people the suit they will be in.
 */
export function suitsFor(playerIds: ReadonlyArray<string>): Record<string, number> {
  const colors: Record<string, number> = {};
  [...playerIds].sort().forEach((id, i) => { colors[id] = i; });
  return colors;
}

export function createStationState(
  playerIds: ReadonlyArray<string>,
  roles: Record<string, StationRoleId>,
  tasks: Record<string, string[]>,
  mapId: string = DEFAULT_STATION_MAP
): StationState {
  const colors = suitsFor(playerIds);
  return {
    mapId,
    roles,
    impostorIds: playerIds.filter(id => sideOf(roles[id]) === 'impostor'),
    colors,
    pose: {},
    seq: {},
    vent: {},
    tasks,
    done: {},
    bodies: [],
    killReadyAt: {},
    sabotageReadyAt: {},
    abilityReadyAt: {},
    abilityUntil: {},
    used: {},
    ventReadyAt: {},
    ventUntil: {},
    atCams: [],
    shields: {},
    tags: {},
    disguises: {},
    eaten: {},
    appetite: appetiteFor(playerIds.length),
    buttonReadyAt: 0,
    emergenciesUsed: [],
    sabotage: null,
    unreported: [],
    log: [],
    rounds: 0,
    clock: 0,
  };
}
