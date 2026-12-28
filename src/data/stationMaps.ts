/**
 * Deadlock maps.
 *
 * A map is data and nothing else: where the floor is, what stands on it, and
 * what can be used. Collision, sight, pathfinding, the drawing and the station
 * map overlay are all derived from one of these objects, so a second map is a
 * second object in `STATION_MAPS` and no new code.
 *
 * Units are world units. A crew member is about 40 wide and walks 200 a second.
 * Y grows downward, and the view is tilted: a wall north of you shows its face,
 * so floors must sit at least `WALL_HEIGHT + 20` apart vertically or one room's
 * wall would be drawn over the next room's floor.
 */

export type Point = readonly [number, number];

/** What the player does at a console. Each maps to a puzzle in the console UI. */
export type ConsoleTask =
  | 'wires' | 'memory' | 'keypad'
  | 'course' | 'shields' | 'dish' | 'upload' | 'filter' | 'sample'
  | 'fuel' | 'count' | 'scan' | 'coolant' | 'rods' | 'pressure' | 'clock'
  | 'waste' | 'breakers' | 'stabilise';

export type FloorStyle = 'deck' | 'grate' | 'tile' | 'carpet' | 'hazard' | 'plate';

export interface StationRoom {
  readonly id: string;
  readonly name: string;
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
  | 'generator' | 'core' | 'plant' | 'kiosk' | 'locker' | 'suit' | 'cart' | 'sofa';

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

export interface StationMap {
  readonly id: string;
  readonly name: string;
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
  /** The emergency button, and the point everyone gathers around. */
  readonly button: Point;
  readonly spawnRoomId: string;
}

export const WALL_HEIGHT = 56;

/** A rectangle with its corners cut: top-left, top-right, bottom-right, bottom-left. */
function cut(
  x: number, y: number, w: number, h: number,
  [tl, tr, br, bl]: readonly [number, number, number, number]
): Point[] {
  return [
    [x + tl, y], [x + w - tr, y],
    [x + w, y + tr], [x + w, y + h - br],
    [x + w - br, y + h], [x + bl, y + h],
    [x, y + h - bl], [x, y + tl],
  ];
}

const MERIDIAN: StationMap = {
  id: 'meridian',
  name: 'Meridian Station',
  width: 3200,
  height: 2300,
  spawnRoomId: 'corridor',
  button: [1600, 1060],

  rooms: [
    { id: 'bridge', name: 'Bridge', poly: cut(1270, 110, 660, 370, [150, 150, 30, 30]), floor: 'deck', light: '96 165 250', centre: [1600, 370] },
    { id: 'comms', name: 'Comms', poly: cut(380, 300, 500, 360, [80, 20, 20, 20]), floor: 'plate', light: '167 139 250', centre: [640, 480], sign: [560, 404] },
    { id: 'quarters', name: 'Quarters', poly: cut(2250, 200, 620, 420, [20, 90, 20, 20]), floor: 'carpet', light: '251 191 116', centre: [2500, 400] },
    { id: 'corridor', name: 'Atrium', poly: cut(1230, 790, 740, 540, [130, 130, 130, 130]), floor: 'tile', light: '110 231 183', centre: [1600, 1230] },
    { id: 'storage', name: 'Storage', poly: cut(150, 930, 640, 470, [20, 20, 20, 80]), floor: 'grate', light: '251 146 60', centre: [470, 1190], sign: [440, 1350] },
    { id: 'medbay', name: 'Medbay', poly: cut(2440, 870, 580, 410, [20, 20, 90, 20]), floor: 'tile', light: '94 234 212', centre: [2720, 1060], sign: [2715, 1004] },
    { id: 'engineering', name: 'Engineering', poly: cut(420, 1690, 760, 460, [20, 20, 20, 90]), floor: 'grate', light: '250 204 21', centre: [800, 1800], sign: [800, 1748] },
    { id: 'reactor', name: 'Reactor', poly: cut(2050, 1680, 660, 500, [140, 140, 140, 140]), floor: 'hazard', light: '74 222 128', centre: [2380, 1790], sign: [2370, 2122] },
    { id: 'airlock', name: 'Airlock', poly: cut(1410, 1740, 400, 400, [20, 20, 100, 100]), floor: 'plate', light: '148 163 184', centre: [1610, 1930] },
  ],

  halls: [
    { id: 'upper-west', name: 'the upper west hall', x: 860, y: 330, w: 430, h: 120 },
    { id: 'upper-east', name: 'the upper east hall', x: 1910, y: 330, w: 360, h: 120 },
    { id: 'spine', name: 'the hall under the Bridge', x: 1535, y: 460, w: 130, h: 350 },
    { id: 'west-drop', name: 'the hall between Comms and Storage', x: 520, y: 640, w: 130, h: 310 },
    { id: 'east-drop', name: 'the hall between Quarters and Medbay', x: 2600, y: 600, w: 130, h: 290 },
    { id: 'west', name: 'the west hall', x: 770, y: 1000, w: 480, h: 130 },
    { id: 'east', name: 'the east hall', x: 1950, y: 1000, w: 510, h: 130 },
    { id: 'south', name: 'the south hall', x: 1545, y: 1310, w: 130, h: 450 },
    { id: 'lower', name: 'the lower hall', x: 840, y: 1470, w: 1560, h: 120 },
    { id: 'lower-eng', name: 'the hall outside Engineering', x: 880, y: 1570, w: 130, h: 140 },
    { id: 'lower-rea', name: 'the hall outside the Reactor', x: 2250, y: 1570, w: 130, h: 130 },
    { id: 'service-west', name: 'the west service tunnel', x: 240, y: 1380, w: 120, h: 520 },
    { id: 'service-west-b', name: 'the west service tunnel', x: 240, y: 1780, w: 200, h: 120 },
    { id: 'service-east', name: 'the east service tunnel', x: 2790, y: 1260, w: 120, h: 700 },
    { id: 'service-east-b', name: 'the east service tunnel', x: 2690, y: 1840, w: 220, h: 120 },
  ],

  props: [
    // Bridge
    { kind: 'desk', x: 1470, y: 196, w: 260, d: 44, h: 30, v: 1 },
    { kind: 'chair', x: 1532, y: 262, w: 36, d: 26, h: 30 },
    { kind: 'chair', x: 1632, y: 262, w: 36, d: 26, h: 30 },
    { kind: 'desk', x: 1335, y: 268, w: 84, d: 40, h: 28, v: 2 },
    { kind: 'desk', x: 1781, y: 268, w: 84, d: 40, h: 28, v: 2 },
    // Comms
    { kind: 'rack', x: 396, y: 470, w: 54, d: 44, h: 84, tall: true },
    { kind: 'rack', x: 396, y: 530, w: 54, d: 44, h: 84, tall: true },
    { kind: 'desk', x: 600, y: 500, w: 150, d: 50, h: 28, v: 3 },
    { kind: 'chair', x: 657, y: 566, w: 36, d: 26, h: 30 },
    // Quarters
    { kind: 'bunk', x: 2292, y: 214, w: 130, d: 60, h: 66, tall: true },
    { kind: 'bunk', x: 2432, y: 214, w: 130, d: 60, h: 66, tall: true, v: 1 },
    { kind: 'sofa', x: 2740, y: 420, w: 104, d: 48, h: 28 },
    { kind: 'table', x: 2420, y: 470, w: 130, d: 62, h: 24, v: 1 },
    { kind: 'plant', x: 2282, y: 560, w: 34, d: 28, h: 58 },
    { kind: 'locker', x: 2800, y: 330, w: 50, d: 34, h: 74, tall: true },
    // Atrium
    { kind: 'table', x: 1505, y: 998, w: 190, d: 124, h: 26, round: true },
    { kind: 'plant', x: 1322, y: 952, w: 36, d: 28, h: 62 },
    { kind: 'plant', x: 1842, y: 952, w: 36, d: 28, h: 62 },
    { kind: 'plant', x: 1322, y: 1206, w: 36, d: 28, h: 62 },
    { kind: 'plant', x: 1842, y: 1206, w: 36, d: 28, h: 62 },
    // Storage
    { kind: 'crate', x: 388, y: 1056, w: 112, d: 70, h: 72, tall: true },
    { kind: 'crate', x: 506, y: 1070, w: 72, d: 56, h: 48, v: 1 },
    { kind: 'crate', x: 566, y: 1226, w: 116, d: 74, h: 82, tall: true, v: 2 },
    { kind: 'crate', x: 330, y: 1240, w: 90, d: 62, h: 60, tall: true, v: 1 },
    { kind: 'crate', x: 166, y: 1110, w: 70, d: 100, h: 86, tall: true },
    { kind: 'barrel', x: 176, y: 1230, w: 44, d: 34, h: 50, round: true },
    { kind: 'barrel', x: 206, y: 1262, w: 44, d: 34, h: 50, round: true, v: 1 },
    { kind: 'cart', x: 690, y: 1186, w: 76, d: 44, h: 34 },
    // Medbay
    { kind: 'bed', x: 2476, y: 1156, w: 118, d: 54, h: 26 },
    { kind: 'bed', x: 2632, y: 1156, w: 118, d: 54, h: 26, v: 1 },
    { kind: 'cart', x: 2476, y: 960, w: 60, d: 40, h: 32, v: 1 },
    { kind: 'rack', x: 2948, y: 890, w: 54, d: 40, h: 80, tall: true, v: 1 },
    // Engineering
    { kind: 'generator', x: 560, y: 1880, w: 190, d: 104, h: 84, tall: true },
    { kind: 'generator', x: 850, y: 1900, w: 170, d: 104, h: 84, tall: true, v: 1 },
    { kind: 'barrel', x: 1108, y: 1770, w: 44, d: 34, h: 50, round: true, v: 1 },
    { kind: 'crate', x: 660, y: 2078, w: 90, d: 54, h: 46, v: 1 },
    // Reactor
    { kind: 'core', x: 2280, y: 1862, w: 200, d: 144, h: 170, round: true, tall: true },
    // Airlock
    { kind: 'suit', x: 1432, y: 1870, w: 44, d: 34, h: 70 },
    { kind: 'suit', x: 1432, y: 1936, w: 44, d: 34, h: 70, v: 1 },
    { kind: 'locker', x: 1742, y: 1960, w: 50, d: 34, h: 74, tall: true },
  ],

  consoles: [
    { id: 'bridge-course', roomId: 'bridge', name: 'Plot a course', task: 'course', x: 1600, y: 236, mount: 'desk' },
    { id: 'bridge-shields', roomId: 'bridge', name: 'Prime the shields', task: 'shields', x: 1790, y: 412, mount: 'stand' },
    { id: 'comms-dish', roomId: 'comms', name: 'Tune the dish', task: 'dish', x: 540, y: 300, mount: 'wall' },
    { id: 'comms-upload', roomId: 'comms', name: 'Send the log', task: 'upload', x: 770, y: 300, mount: 'wall' },
    { id: 'quarters-filter', roomId: 'quarters', name: 'Clear the air filter', task: 'filter', x: 2650, y: 200, mount: 'wall' },
    { id: 'quarters-clock', roomId: 'quarters', name: 'Reset the wake-up clock', task: 'clock', x: 2380, y: 556, mount: 'stand' },
    { id: 'atrium-wires', roomId: 'corridor', name: 'Fix the junction box', task: 'wires', x: 1440, y: 790, mount: 'wall' },
    { id: 'atrium-lift', roomId: 'corridor', name: 'Restart the air pump', task: 'memory', x: 1760, y: 790, mount: 'wall' },
    { id: 'storage-fuel', roomId: 'storage', name: 'Fill a fuel can', task: 'fuel', x: 300, y: 930, mount: 'wall' },
    { id: 'storage-count', roomId: 'storage', name: 'Count the stock', task: 'count', x: 640, y: 1336, mount: 'stand' },
    { id: 'medbay-scan', roomId: 'medbay', name: 'Take a body scan', task: 'scan', x: 2880, y: 1050, mount: 'pad' },
    { id: 'medbay-sample', roomId: 'medbay', name: 'Find the bad sample', task: 'sample', x: 2800, y: 870, mount: 'wall' },
    { id: 'eng-coolant', roomId: 'engineering', name: 'Balance the coolant', task: 'coolant', x: 560, y: 1690, mount: 'wall' },
    { id: 'eng-wires', roomId: 'engineering', name: 'Rewire the generator', task: 'wires', x: 740, y: 1690, mount: 'wall' },
    { id: 'reactor-rods', roomId: 'reactor', name: 'Set the control rods', task: 'rods', x: 2130, y: 1960, mount: 'stand' },
    { id: 'reactor-start', roomId: 'reactor', name: 'Run the start sequence', task: 'memory', x: 2530, y: 2110, mount: 'stand' },
    { id: 'airlock-pressure', roomId: 'airlock', name: 'Equalise the pressure', task: 'pressure', x: 1480, y: 1740, mount: 'wall' },
    { id: 'airlock-code', roomId: 'airlock', name: 'Enter the hatch code', task: 'keypad', x: 1740, y: 1740, mount: 'wall' },
    { id: 'airlock-waste', roomId: 'airlock', name: 'Vent the waste', task: 'waste', x: 1610, y: 2080, mount: 'stand' },
  ],

  repairs: {
    lights: { id: 'fix-lights', roomId: 'engineering', name: 'Reset the breakers', task: 'breakers', x: 1090, y: 1690, mount: 'wall' },
    reactor: { id: 'fix-reactor', roomId: 'reactor', name: 'Stabilise the core', task: 'stabilise', x: 2480, y: 1680, mount: 'wall' },
  },

  vents: [
    { id: 'v-comms', roomId: 'comms', x: 820, y: 610, links: ['v-storage', 'v-airlock'] },
    { id: 'v-storage', roomId: 'storage', x: 730, y: 1350, links: ['v-airlock', 'v-comms'] },
    { id: 'v-airlock', roomId: 'airlock', x: 1746, y: 1842, links: ['v-comms', 'v-storage'] },
    { id: 'v-quarters', roomId: 'quarters', x: 2800, y: 570, links: ['v-medbay', 'v-engineering'] },
    { id: 'v-medbay', roomId: 'medbay', x: 2920, y: 1172, links: ['v-engineering', 'v-quarters'] },
    { id: 'v-engineering', roomId: 'engineering', x: 1110, y: 2090, links: ['v-quarters', 'v-medbay'] },
    { id: 'v-bridge', roomId: 'bridge', x: 1370, y: 430, links: ['v-reactor'] },
    { id: 'v-reactor', roomId: 'reactor', x: 2150, y: 1810, links: ['v-bridge'] },
  ],

  doors: [
    { id: 'd-bridge-w', roomId: 'bridge', x: 1246, y: 330, w: 22, h: 120 },
    { id: 'd-bridge-e', roomId: 'bridge', x: 1932, y: 330, w: 22, h: 120 },
    { id: 'd-bridge-s', roomId: 'bridge', x: 1535, y: 482, w: 130, h: 22 },
    { id: 'd-comms-e', roomId: 'comms', x: 882, y: 330, w: 22, h: 120 },
    { id: 'd-comms-s', roomId: 'comms', x: 520, y: 662, w: 130, h: 22 },
    { id: 'd-quarters-w', roomId: 'quarters', x: 2226, y: 330, w: 22, h: 120 },
    { id: 'd-quarters-s', roomId: 'quarters', x: 2600, y: 622, w: 130, h: 22 },
    { id: 'd-atrium-n', roomId: 'corridor', x: 1535, y: 766, w: 130, h: 22 },
    { id: 'd-atrium-w', roomId: 'corridor', x: 1206, y: 1000, w: 22, h: 130 },
    { id: 'd-atrium-e', roomId: 'corridor', x: 1972, y: 1000, w: 22, h: 130 },
    { id: 'd-atrium-s', roomId: 'corridor', x: 1545, y: 1332, w: 130, h: 22 },
    { id: 'd-storage-n', roomId: 'storage', x: 520, y: 906, w: 130, h: 22 },
    { id: 'd-storage-e', roomId: 'storage', x: 792, y: 1000, w: 22, h: 130 },
    { id: 'd-storage-s', roomId: 'storage', x: 240, y: 1402, w: 120, h: 22 },
    { id: 'd-medbay-n', roomId: 'medbay', x: 2600, y: 846, w: 130, h: 22 },
    { id: 'd-medbay-w', roomId: 'medbay', x: 2416, y: 1000, w: 22, h: 130 },
    { id: 'd-medbay-s', roomId: 'medbay', x: 2790, y: 1282, w: 120, h: 22 },
    { id: 'd-eng-n', roomId: 'engineering', x: 880, y: 1666, w: 130, h: 22 },
    { id: 'd-eng-w', roomId: 'engineering', x: 396, y: 1780, w: 22, h: 120 },
    { id: 'd-reactor-n', roomId: 'reactor', x: 2250, y: 1656, w: 130, h: 22 },
    { id: 'd-reactor-e', roomId: 'reactor', x: 2712, y: 1840, w: 22, h: 120 },
    { id: 'd-airlock-n', roomId: 'airlock', x: 1545, y: 1716, w: 130, h: 22 },
  ],
};

export const STATION_MAPS: Readonly<Record<string, StationMap>> = {
  [MERIDIAN.id]: MERIDIAN,
};

export const DEFAULT_STATION_MAP = MERIDIAN.id;

export function getStationMap(id?: string | null): StationMap {
  return (id && STATION_MAPS[id]) || MERIDIAN;
}

/** A console by id, repair points included. */
export function getConsole(id: string, map: StationMap = MERIDIAN): StationConsole | undefined {
  return map.consoles.find(c => c.id === id)
    ?? Object.values(map.repairs).find(c => c.id === id);
}

export function getStationRoom(id: string | null | undefined, map: StationMap = MERIDIAN): StationRoom | undefined {
  return map.rooms.find(r => r.id === id);
}

/** "Fix the junction box (Atrium)". For anywhere a task is named in text. */
export function describeConsole(id: string, map: StationMap = MERIDIAN): string {
  const c = getConsole(id, map);
  if (!c) return id;
  return `${c.name} (${getStationRoom(c.roomId, map)?.name ?? c.roomId})`;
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
export function assignTasks(count: number, map: StationMap = MERIDIAN): string[] {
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
