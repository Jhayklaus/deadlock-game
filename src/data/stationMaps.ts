/**
 * Deadlock maps.
 *
 * A map is data and nothing else: where the floor is, what stands on it, and
 * what can be used. Collision, sight, pathfinding, the drawing, the cameras and
 * the map overlay are all derived from one of these objects, so another map is
 * another file in `maps/`, a line in `STATION_MAPS`, and no new code.
 *
 * Units are world units. A crew member is about 40 wide and walks 200 a second.
 * Y grows downward, and the view is tilted: a wall north of you shows its face,
 * so floors must sit at least `WALL_HEIGHT + 20` apart vertically or one room's
 * wall would be drawn over the next room's floor.
 *
 * Ids are unique across every map, so a task can be named from its id alone.
 */
import { HARMATTAN } from './maps/harmattan';
import { MERIDIAN } from './maps/meridian';

export type Point = readonly [number, number];

/** What the player does at a console. Each maps to a puzzle in the console UI. */
export type ConsoleTask =
  | 'wires' | 'memory' | 'keypad'
  | 'course' | 'shields' | 'dish' | 'upload' | 'filter' | 'sample'
  | 'fuel' | 'count' | 'scan' | 'coolant' | 'rods' | 'pressure' | 'clock'
  | 'waste' | 'breakers' | 'stabilise';

export type FloorStyle = 'deck' | 'grate' | 'tile' | 'carpet' | 'hazard' | 'plate' | 'moss';

export interface StationRoom {
  readonly id: string;
  readonly name: string;
  /** Said with a "the": the Bridge, but just Medbay. */
  readonly the?: boolean;
  readonly poly: ReadonlyArray<Point>;
  readonly floor: FloorStyle;
  /** Light colour, as "r g b". Tints the floor and wall. */
  readonly light: string;
  /** Where bots head when told to go here. */
  readonly centre: Point;
  /** Where the name is stencilled, if furniture is standing on the centre. */
  readonly sign?: Point;
}

export interface StationHall {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export type PropKind =
  | 'table' | 'desk' | 'chair' | 'rack' | 'bunk' | 'crate' | 'barrel' | 'bed'
  | 'generator' | 'core' | 'plant' | 'kiosk' | 'locker' | 'suit' | 'cart' | 'sofa'
  | 'planter' | 'telescope' | 'rover' | 'tank' | 'bench';

/** Furniture. The footprint blocks walking; `tall` ones block sight too. */
export interface StationProp {
  readonly kind: PropKind;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly d: number;
  readonly h: number;
  readonly round?: boolean;
  readonly tall?: boolean;
  /** Picks a variation of the artwork. */
  readonly v?: number;
}

export interface StationConsole {
  readonly id: string;
  readonly roomId: string;
  readonly name: string;
  readonly task: ConsoleTask;
  readonly x: number;
  readonly y: number;
  /** `wall` hangs on the wall face behind it, `stand` is a kiosk, `pad` is a floor
   * plate, and `desk` uses the furniture already there. */
  readonly mount: 'wall' | 'stand' | 'pad' | 'desk';
}

export interface StationVent {
  readonly id: string;
  readonly roomId: string;
  readonly x: number;
  readonly y: number;
  readonly links: ReadonlyArray<string>;
}

export interface StationDoor {
  readonly id: string;
  readonly roomId: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Where the cameras are watched from: a wall of screens, with `y` the top edge of its room. */
export interface StationMonitor {
  readonly roomId: string;
  readonly x: number;
  readonly y: number;
}

/**
 * A camera on a wall. `y` is the top edge of the floor it hangs over, since a
 * wall only shows its face on that side.
 */
export interface StationCamera {
  readonly id: string;
  /** What it says in the corner of the picture. */
  readonly name: string;
  readonly x: number;
  readonly y: number;
  /** The middle of the picture. */
  readonly look: Point;
}

/** How much of the floor one camera's picture covers. */
export const CAMERA_FRAME = { w: 640, h: 400 } as const;
/** How far out from its wall a camera's eye is, which decides what it can see round. */
export const CAMERA_EYE = 24;

/** What the place is made of, and what it stands in. */
export interface StationLook {
  readonly outside: 'space' | 'dust';
  /** Outer plating, then the top edge of the walls. Each drawn inside the last. */
  readonly hull: readonly [string, string, string, string];
  readonly rim: readonly [string, string, string, string];
  /** Wall faces at the foot, as r, g, b. They get lighter going up. */
  readonly wall: readonly [number, number, number];
  readonly hall: string;
  readonly hallLight: string;
}

export interface StationMap {
  readonly id: string;
  readonly name: string;
  /** One line for the host, choosing. */
  readonly blurb: string;
  readonly look: StationLook;
  readonly width: number;
  readonly height: number;
  readonly rooms: ReadonlyArray<StationRoom>;
  readonly halls: ReadonlyArray<StationHall>;
  readonly props: ReadonlyArray<StationProp>;
  readonly consoles: ReadonlyArray<StationConsole>;
  /** Repair points. Only live while that sabotage is running. */
  readonly repairs: Readonly<Record<'lights' | 'reactor', StationConsole>>;
  readonly vents: ReadonlyArray<StationVent>;
  readonly doors: ReadonlyArray<StationDoor>;
  readonly monitor: StationMonitor;
  readonly cameras: ReadonlyArray<StationCamera>;
  /** The room with windows in its back wall. */
  readonly windows: string;
  /** The way outside, painted on the floor against a bottom wall. */
  readonly hatch: { readonly x: number; readonly y: number; readonly w: number };
  /** The emergency button, and the point everyone gathers around. */
  readonly button: Point;
  readonly spawnRoomId: string;
}

export const WALL_HEIGHT = 56;

export const STATION_MAPS: Readonly<Record<string, StationMap>> = {
  [MERIDIAN.id]: MERIDIAN,
  [HARMATTAN.id]: HARMATTAN,
};

export const DEFAULT_STATION_MAP = MERIDIAN.id;

/** What the host can ask for: one of the maps, or a different one each game. */
export const SURPRISE_MAP = 'surprise';

export function getStationMap(id?: string | null): StationMap {
  return (id && STATION_MAPS[id]) || MERIDIAN;
}

/** Settles which map a game is played on. */
export function chooseMap(wanted?: string | null): StationMap {
  if (wanted !== SURPRISE_MAP) return getStationMap(wanted);
  const maps = Object.values(STATION_MAPS);
  return maps[Math.floor(Math.random() * maps.length)];
}

const everyMap = (map?: StationMap) => (map ? [map] : Object.values(STATION_MAPS));

/** A console by id, repair points included. On one map if you say which, otherwise on any. */
export function getConsole(id: string, map?: StationMap): StationConsole | undefined {
  for (const m of everyMap(map)) {
    const found = m.consoles.find(c => c.id === id) ?? Object.values(m.repairs).find(c => c.id === id);
    if (found) return found;
  }
  return undefined;
}

export function getStationRoom(id: string | null | undefined, map?: StationMap): StationRoom | undefined {
  for (const m of everyMap(map)) {
    const found = m.rooms.find(r => r.id === id);
    if (found) return found;
  }
  return undefined;
}

/** A room as it goes in a sentence: "the Bridge", "Medbay". */
export function sayRoom(room: StationRoom | undefined): string {
  return room ? `${room.the ? 'the ' : ''}${room.name}` : 'a room';
}

/** Where meetings are called and held. */
export function meetingPlace(map: StationMap): string {
  return sayRoom(getStationRoom(map.spawnRoomId, map));
}

/** Where somebody has to go when that breaks. */
export function repairPlace(map: StationMap, kind: 'lights' | 'reactor'): string {
  return sayRoom(getStationRoom(map.repairs[kind].roomId, map));
}

/** The box round everything that has a floor, walls included. */
export function mapBounds(map: StationMap): { x: number; y: number; w: number; h: number } {
  const xs = [...map.rooms.flatMap(r => r.poly.map(p => p[0])), ...map.halls.flatMap(h => [h.x, h.x + h.w])];
  const ys = [...map.rooms.flatMap(r => r.poly.map(p => p[1])), ...map.halls.flatMap(h => [h.y, h.y + h.h])];
  const x = Math.min(...xs) - 60;
  const y = Math.min(...ys) - WALL_HEIGHT - 20;
  return { x, y, w: Math.max(...xs) + 60 - x, h: Math.max(...ys) + 60 - y };
}

/** "Fix the junction box (Atrium)". For anywhere a task is named in text. */
export function describeConsole(id: string): string {
  const c = getConsole(id);
  if (!c) return id;
  return `${c.name} (${getStationRoom(c.roomId)?.name ?? c.roomId})`;
}

function shuffled<T>(xs: ReadonlyArray<T>): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Deals one player their consoles.
 *
 * Spread over different rooms first, and only doubling up in a room once every
 * room has one, so a task list always means crossing the station and being seen.
 */
export function assignTasks(count: number, map: StationMap): string[] {
  const byRoom = new Map<string, StationConsole[]>();
  for (const c of shuffled(map.consoles)) {
    const list = byRoom.get(c.roomId) ?? [];
    list.push(c);
    byRoom.set(c.roomId, list);
  }

  const picked: string[] = [];
  const rooms = shuffled([...byRoom.keys()]);
  for (let round = 0; picked.length < count && round < map.consoles.length; round++) {
    for (const roomId of rooms) {
      const next = byRoom.get(roomId)?.[round];
      if (next && picked.length < count) picked.push(next.id);
    }
  }
  return picked;
}
