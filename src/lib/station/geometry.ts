/**
 * Where you can stand and what you can see.
 *
 * Everything is read from two distance fields rasterised from the map: one for
 * bodies (walls and all furniture) and one for sight (walls and tall furniture
 * only). A distance field answers "how far to the nearest wall from here" in
 * one lookup, which makes three otherwise separate problems the same problem:
 *
 *   - collision: if the answer is less than my radius, push me out along the
 *     slope. Sliding along walls and round corners falls out for free;
 *   - line of sight: step along the ray by the answer until it hits nothing;
 *   - soft shading against walls, which the renderer reads directly.
 *
 * Doors move, so they are not in the fields. They are a short list of
 * rectangles checked alongside.
 */
import type { Point, StationCamera, StationDoor, StationMap } from '../../data/stationMaps';
import { CAMERA_EYE, CAMERA_FRAME, sayRoom } from '../../data/stationMaps';

/** World units per field cell. Finer is smoother on the cut corners. */
const CELL = 5;

/** Half the width of the space a crew member takes up on the floor. */
export const BODY_RADIUS = 17;

export interface DistanceField {
  readonly cols: number;
  readonly rows: number;
  readonly cell: number;
  /** Positive in the open, negative inside something solid. */
  readonly data: Float32Array;
}

export interface StationGeometry {
  readonly map: StationMap;
  /** Walls and all furniture. */
  readonly body: DistanceField;
  /** Walls and tall furniture. */
  readonly sight: DistanceField;
  /** Walls alone, for shading. */
  readonly walls: DistanceField;
}

function insidePolygon(poly: ReadonlyArray<Point>, x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** One pass of the exact squared distance transform (Felzenszwalb). */
function transform1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s: number;
    do {
      const r = v[k];
      s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r);
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    d[q] = (q - r) * (q - r) + f[r];
  }
}

/** Squared distance, in cells, from every cell to the nearest cell where `on` is set. */
function distanceTo(on: Uint8Array, cols: number, rows: number): Float64Array {
  const FAR = 1e10;
  const out = new Float64Array(cols * rows);
  for (let i = 0; i < out.length; i++) out[i] = on[i] ? 0 : FAR;

  const size = Math.max(cols, rows);
  const f = new Float64Array(size);
  const d = new Float64Array(size);
  const v = new Int32Array(size);
  const z = new Float64Array(size + 1);

  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) f[y] = out[y * cols + x];
    transform1d(f, rows, d, v, z);
    for (let y = 0; y < rows; y++) out[y * cols + x] = d[y];
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) f[x] = out[y * cols + x];
    transform1d(f, cols, d, v, z);
    for (let x = 0; x < cols; x++) out[y * cols + x] = d[x];
  }
  return out;
}

function toField(solid: Uint8Array, cols: number, rows: number): DistanceField {
  const open = new Uint8Array(solid.length);
  for (let i = 0; i < solid.length; i++) open[i] = solid[i] ? 0 : 1;
  const toSolid = distanceTo(solid, cols, rows);
  const toOpen = distanceTo(open, cols, rows);
  const data = new Float32Array(solid.length);
  for (let i = 0; i < data.length; i++) {
    data[i] = solid[i]
      ? -(Math.sqrt(toOpen[i]) - 0.5) * CELL
      : (Math.sqrt(toSolid[i]) - 0.5) * CELL;
  }
  return { cols, rows, cell: CELL, data };
}

export function buildGeometry(map: StationMap): StationGeometry {
  const cols = Math.ceil(map.width / CELL);
  const rows = Math.ceil(map.height / CELL);
  const walls = new Uint8Array(cols * rows).fill(1);

  const fillWhere = (
    target: Uint8Array, value: 0 | 1,
    x0: number, y0: number, x1: number, y1: number,
    test: (x: number, y: number) => boolean
  ) => {
    const c0 = Math.max(0, Math.floor(x0 / CELL));
    const c1 = Math.min(cols - 1, Math.ceil(x1 / CELL));
    const r0 = Math.max(0, Math.floor(y0 / CELL));
    const r1 = Math.min(rows - 1, Math.ceil(y1 / CELL));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (test((c + 0.5) * CELL, (r + 0.5) * CELL)) target[r * cols + c] = value;
      }
    }
  };

  for (const room of map.rooms) {
    const xs = room.poly.map(p => p[0]);
    const ys = room.poly.map(p => p[1]);
    fillWhere(walls, 0, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys),
      (x, y) => insidePolygon(room.poly, x, y));
  }
  for (const h of map.halls) {
    fillWhere(walls, 0, h.x, h.y, h.x + h.w, h.y + h.h,
      (x, y) => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h);
  }

  const body = walls.slice();
  const sight = walls.slice();
  for (const p of map.props) {
    const inFootprint = p.round
      ? (x: number, y: number) => {
          const dx = (x - (p.x + p.w / 2)) / (p.w / 2);
          const dy = (y - (p.y + p.d / 2)) / (p.d / 2);
          return dx * dx + dy * dy <= 1;
        }
      : (x: number, y: number) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.d;
    fillWhere(body, 1, p.x, p.y, p.x + p.w, p.y + p.d, inFootprint);
    if (p.tall) fillWhere(sight, 1, p.x, p.y, p.x + p.w, p.y + p.d, inFootprint);
  }
  // Kiosks are furniture that happens to be a console.
  for (const c of [...map.consoles, ...Object.values(map.repairs)]) {
    if (c.mount !== 'stand') continue;
    fillWhere(body, 1, c.x - 24, c.y - 14, c.x + 24, c.y + 12,
      (x, y) => Math.abs(x - c.x) < 24 && y > c.y - 14 && y < c.y + 12);
  }

  return {
    map,
    body: toField(body, cols, rows),
    sight: toField(sight, cols, rows),
    walls: toField(walls, cols, rows),
  };
}

const cache = new Map<string, StationGeometry>();

export function getGeometry(map: StationMap): StationGeometry {
  let g = cache.get(map.id);
  if (!g) {
    g = buildGeometry(map);
    cache.set(map.id, g);
  }
  return g;
}

/** Distance at a point, blended between cells. */
export function sample(f: DistanceField, x: number, y: number): number {
  const gx = x / f.cell - 0.5;
  const gy = y / f.cell - 0.5;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  if (x0 < 0 || y0 < 0 || x0 >= f.cols - 1 || y0 >= f.rows - 1) return -100;
  const fx = gx - x0;
  const fy = gy - y0;
  const i = y0 * f.cols + x0;
  const d = f.data;
  const top = d[i] + (d[i + 1] - d[i]) * fx;
  const low = d[i + f.cols] + (d[i + f.cols + 1] - d[i + f.cols]) * fx;
  return top + (low - top) * fy;
}

/** Pushes a circle out of a rectangle. */
function pushOutOfRect(p: { x: number; y: number }, r: StationDoor, radius: number) {
  const nx = Math.max(r.x, Math.min(p.x, r.x + r.w));
  const ny = Math.max(r.y, Math.min(p.y, r.y + r.h));
  const dx = p.x - nx;
  const dy = p.y - ny;
  const d = Math.hypot(dx, dy);
  if (d >= radius) return;
  if (d > 0.001) {
    p.x = nx + (dx / d) * radius;
    p.y = ny + (dy / d) * radius;
    return;
  }
  // Standing in the doorway as it shut. Leave through whichever face is closer,
  // along the direction the door is thin in.
  if (r.w < r.h) p.x = p.x < r.x + r.w / 2 ? r.x - radius : r.x + r.w + radius;
  else p.y = p.y < r.y + r.h / 2 ? r.y - radius : r.y + r.h + radius;
}

/** Moves a body by (dx, dy), sliding along whatever is in the way. */
export function slide(
  g: StationGeometry,
  from: { x: number; y: number },
  dx: number, dy: number,
  shut: ReadonlyArray<StationDoor> = [],
  radius = BODY_RADIUS
): { x: number; y: number } {
  const p = { x: from.x, y: from.y };
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / 7));
  for (let s = 0; s < steps; s++) {
    p.x += dx / steps;
    p.y += dy / steps;
    for (let i = 0; i < 4; i++) {
      const d = sample(g.body, p.x, p.y);
      if (d >= radius) break;
      const e = 4;
      let gx = sample(g.body, p.x + e, p.y) - sample(g.body, p.x - e, p.y);
      let gy = sample(g.body, p.x, p.y + e) - sample(g.body, p.x, p.y - e);
      const len = Math.hypot(gx, gy);
      if (len < 0.0001) break;
      gx /= len;
      gy /= len;
      p.x += gx * (radius - d + 0.01);
      p.y += gy * (radius - d + 0.01);
    }
    for (const door of shut) pushOutOfRect(p, door, radius);
  }
  return p;
}

/** Can a body stand here? */
export function canStand(g: StationGeometry, x: number, y: number, slack = 4): boolean {
  return sample(g.body, x, y) >= BODY_RADIUS - slack;
}

/** Distance along a ray to a rectangle, or Infinity. */
function rayToRect(ox: number, oy: number, dx: number, dy: number, r: StationDoor): number {
  let near = -Infinity;
  let far = Infinity;
  if (Math.abs(dx) < 1e-9) {
    if (ox < r.x || ox > r.x + r.w) return Infinity;
  } else {
    const a = (r.x - ox) / dx;
    const b = (r.x + r.w - ox) / dx;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  if (Math.abs(dy) < 1e-9) {
    if (oy < r.y || oy > r.y + r.h) return Infinity;
  } else {
    const a = (r.y - oy) / dy;
    const b = (r.y + r.h - oy) / dy;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far && far > 0 ? Math.max(0, near) : Infinity;
}

/** How far you can see from a point in a direction, up to `max`. */
export function castRay(
  g: StationGeometry, ox: number, oy: number, dx: number, dy: number, max: number,
  shut: ReadonlyArray<StationDoor> = [], through = g.sight
): number {
  let limit = max;
  for (const door of shut) limit = Math.min(limit, rayToRect(ox, oy, dx, dy, door));
  let t = 0;
  for (let i = 0; i < 90 && t < limit; i++) {
    const d = sample(through, ox + dx * t, oy + dy * t);
    if (d < 1) break;
    t += Math.max(2, d * 0.96);
  }
  return Math.min(t, limit);
}

/** Is there a clear line between two points? */
export function canSee(
  g: StationGeometry, ax: number, ay: number, bx: number, by: number,
  shut: ReadonlyArray<StationDoor> = []
): boolean {
  const dist = Math.hypot(bx - ax, by - ay);
  if (dist < 1) return true;
  return castRay(g, ax, ay, (bx - ax) / dist, (by - ay) / dist, dist, shut) >= dist - 6;
}

/** The same, for a voice: walls and shut doors are in the way, furniture is not. */
export function canHear(
  g: StationGeometry, ax: number, ay: number, bx: number, by: number,
  shut: ReadonlyArray<StationDoor> = []
): boolean {
  const dist = Math.hypot(bx - ax, by - ay);
  if (dist < 1) return true;
  return castRay(g, ax, ay, (bx - ax) / dist, (by - ay) / dist, dist, shut, g.walls) >= dist - 6;
}

/** Is a spot in a camera's picture? */
export function films(
  g: StationGeometry, camera: StationCamera, x: number, y: number,
  shut: ReadonlyArray<StationDoor> = []
): boolean {
  const [cx, cy] = camera.look;
  if (Math.abs(x - cx) > CAMERA_FRAME.w / 2 || Math.abs(y - cy) > CAMERA_FRAME.h / 2) return false;
  return canSee(g, camera.x, camera.y + CAMERA_EYE, x, y, shut);
}

/** Can a body walk straight from one point to another? */
export function canWalkStraight(
  g: StationGeometry, ax: number, ay: number, bx: number, by: number, radius = BODY_RADIUS
): boolean {
  const dist = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(1, Math.ceil(dist / 8));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (sample(g.body, ax + (bx - ax) * t, ay + (by - ay) * t) < radius) return false;
  }
  return true;
}

/**
 * The outline of everything visible from a point, as flat x,y pairs.
 *
 * A ring of rays, then extra ones squeezed in wherever two neighbours disagree
 * about how far they got. That disagreement is a corner, and without the extra
 * rays shadows would jitter around corners as you walk.
 */
export function sightOutline(
  g: StationGeometry, x: number, y: number, radius: number,
  shut: ReadonlyArray<StationDoor> = []
): number[] {
  const RAYS = 160;
  const out: number[] = [];
  const cast = (a: number) => castRay(g, x, y, Math.cos(a), Math.sin(a), radius, shut);
  const push = (a: number, t: number) => { out.push(x + Math.cos(a) * t, y + Math.sin(a) * t); };

  const refine = (a0: number, t0: number, a1: number, t1: number, depth: number) => {
    if (depth === 0 || Math.abs(t0 - t1) < 14 + Math.min(t0, t1) * 0.06) return;
    const am = (a0 + a1) / 2;
    const tm = cast(am);
    refine(a0, t0, am, tm, depth - 1);
    push(am, tm);
    refine(am, tm, a1, t1, depth - 1);
  };

  const first = cast(0);
  let pa = 0;
  let pt = first;
  push(0, first);
  for (let i = 1; i <= RAYS; i++) {
    const a = (i / RAYS) * Math.PI * 2;
    const t = i === RAYS ? first : cast(a);
    refine(pa, pt, a, t, 5);
    if (i < RAYS) push(a, t);
    pa = a;
    pt = t;
  }
  return out;
}

export interface Place {
  /** A room id, or null in a hall. */
  readonly roomId: string | null;
  /** Something you could say out loud: "Medbay", "the Lab", "the west hall". */
  readonly name: string;
}

/** Names the spot someone is standing in. */
export function placeAt(map: StationMap, x: number, y: number): Place {
  for (const r of map.rooms) {
    if (insidePolygon(r.poly, x, y)) return { roomId: r.id, name: sayRoom(r) };
  }
  for (const h of map.halls) {
    if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h) return { roomId: null, name: h.name };
  }
  // Only a ghost can be out here.
  return { roomId: null, name: 'the outer hull' };
}

export function shutDoors(map: StationMap, roomId: string | null | undefined): ReadonlyArray<StationDoor> {
  return roomId ? map.doors.filter(d => d.roomId === roomId) : [];
}
