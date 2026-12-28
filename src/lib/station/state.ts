/**
 * The state of a Deadlock round, and the numbers that shape it.
 *
 * Plain JSON on purpose: the host serialises the whole thing for host
 * migration and for surviving its own page refresh.
 */
import type { SabotageKind } from '../types';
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

export const SCAN_SECONDS = 6;
export const SCAN_COOLDOWN_SECONDS = 40;
export const SCAN_RADIUS = 760;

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
  /** 1 walking, 2 busy at a console. */
  a: 0 | 1 | 2;
}

export interface StationBodyState {
  playerId: string;
  x: number;
  y: number;
  /** Host only: who did it, for the bots that watched. */
  killerId: string;
  at: number;
}

export interface StationState {
  mapId: string;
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
  scanReadyAt: Record<string, number>;
  scanUntil: Record<string, number>;
  buttonReadyAt: number;
  emergenciesUsed: string[];
  sabotage: { kind: SabotageKind; roomId: string | null; endsAt: number } | null;
  /** Killed this round and not yet known to the living. */
  unreported: string[];
  rounds: number;
  /** The host's time at its last tick. Every other time here is on this clock. */
  clock: number;
}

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
  impostorIds: ReadonlyArray<string>,
  tasks: Record<string, string[]>,
  mapId: string = DEFAULT_STATION_MAP
): StationState {
  const colors = suitsFor(playerIds);
  return {
    mapId,
    impostorIds: [...impostorIds],
    colors,
    pose: {},
    seq: {},
    vent: {},
    tasks,
    done: {},
    bodies: [],
    killReadyAt: {},
    sabotageReadyAt: {},
    scanReadyAt: {},
    scanUntil: {},
    buttonReadyAt: 0,
    emergenciesUsed: [],
    sabotage: null,
    unreported: [],
    rounds: 0,
    clock: 0,
  };
}
