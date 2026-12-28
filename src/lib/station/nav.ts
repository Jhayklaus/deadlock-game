/**
 * Pathfinding, for bots and for checking that a player's jump was walkable.
 *
 * A* over a coarse grid sampled from the body field, then the path is pulled
 * tight so bots walk in lines rather than along grid steps. Cells close to a
 * wall cost more, which keeps them in the middle of a hall like a person.
 */
import type { StationGeometry } from './geometry';
import { BODY_RADIUS, canWalkStraight, sample } from './geometry';

const STEP = 20;
const CLEAR = BODY_RADIUS + 3;

interface Grid {
  readonly cols: number;
  readonly rows: number;
  /** 0 is blocked; otherwise the cost of standing there. */
  readonly cost: Float32Array;
}

const grids = new WeakMap<StationGeometry, Grid>();

function gridFor(g: StationGeometry): Grid {
  const known = grids.get(g);
  if (known) return known;
  const cols = Math.ceil(g.map.width / STEP);
  const rows = Math.ceil(g.map.height / STEP);
  const cost = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const d = sample(g.body, (c + 0.5) * STEP, (r + 0.5) * STEP);
      cost[r * cols + c] = d < CLEAR ? 0 : d < 44 ? 1 + (44 - d) / 22 : 1;
    }
  }
  const grid = { cols, rows, cost };
  grids.set(g, grid);
  return grid;
}

function nearestOpen(grid: Grid, x: number, y: number): number {
  const c0 = Math.min(grid.cols - 1, Math.max(0, Math.floor(x / STEP)));
  const r0 = Math.min(grid.rows - 1, Math.max(0, Math.floor(y / STEP)));
  for (let ring = 0; ring < 12; ring++) {
    let best = -1;
    let bestD = Infinity;
    for (let r = r0 - ring; r <= r0 + ring; r++) {
      for (let c = c0 - ring; c <= c0 + ring; c++) {
        if (Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== ring) continue;
        if (r < 0 || c < 0 || r >= grid.rows || c >= grid.cols) continue;
        const i = r * grid.cols + c;
        if (!grid.cost[i]) continue;
        const d = Math.hypot((c + 0.5) * STEP - x, (r + 0.5) * STEP - y);
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

/** Waypoints from one point to another, excluding the start. Empty if there is no way. */
export function findPath(
  g: StationGeometry, ax: number, ay: number, bx: number, by: number
): Array<{ x: number; y: number }> {
  const grid = gridFor(g);
  const start = nearestOpen(grid, ax, ay);
  const goal = nearestOpen(grid, bx, by);
  if (start < 0 || goal < 0) return [];

  const { cols, rows, cost } = grid;
  const best = new Float32Array(cols * rows).fill(Infinity);
  const from = new Int32Array(cols * rows).fill(-1);
  const gc = goal % cols;
  const gr = Math.floor(goal / cols);
  const guess = (i: number) => {
    const dx = Math.abs((i % cols) - gc);
    const dy = Math.abs(Math.floor(i / cols) - gr);
    return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
  };

  // A small binary heap of [priority, cell].
  const heap: Array<[number, number]> = [[guess(start), start]];
  const push = (item: [number, number]) => {
    let i = heap.push(item) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = (): [number, number] => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };

  best[start] = 0;
  while (heap.length > 0) {
    const [priority, at] = pop();
    if (at === goal) break;
    if (priority > best[at] + guess(at) + 0.001) continue;
    const c = at % cols;
    const r = Math.floor(at / cols);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const n = nr * cols + nc;
        if (!cost[n]) continue;
        // No cutting diagonally between two blocked cells.
        if (dr && dc && (!cost[r * cols + nc] || !cost[nr * cols + c])) continue;
        const next = best[at] + (dr && dc ? 1.414 : 1) * cost[n];
        if (next < best[n]) {
          best[n] = next;
          from[n] = at;
          push([next + guess(n), n]);
        }
      }
    }
  }

  if (start !== goal && from[goal] < 0) return [];

  const cells: Array<{ x: number; y: number }> = [];
  for (let i = goal; i >= 0 && i !== start; i = from[i]) {
    cells.push({ x: ((i % cols) + 0.5) * STEP, y: (Math.floor(i / cols) + 0.5) * STEP });
  }
  cells.reverse();
  // Finish on the exact spot when a body fits there.
  if (sample(g.body, bx, by) >= BODY_RADIUS) cells.push({ x: bx, y: by });

  // Pull it tight: from each point, skip to the furthest one in a clear line.
  const out: Array<{ x: number; y: number }> = [];
  let cur = { x: ax, y: ay };
  let i = 0;
  while (i < cells.length) {
    let far = i;
    for (let j = Math.min(cells.length - 1, i + 40); j > i; j--) {
      if (canWalkStraight(g, cur.x, cur.y, cells[j].x, cells[j].y, CLEAR)) { far = j; break; }
    }
    cur = cells[far];
    out.push(cur);
    i = far + 1;
  }
  return out;
}

/** Walking distance between two points, or Infinity if there is no way. */
export function walkDistance(g: StationGeometry, ax: number, ay: number, bx: number, by: number): number {
  if (canWalkStraight(g, ax, ay, bx, by, BODY_RADIUS - 4)) return Math.hypot(bx - ax, by - ay);
  const path = findPath(g, ax, ay, bx, by);
  if (path.length === 0) return Infinity;
  let total = 0;
  let px = ax;
  let py = ay;
  for (const p of path) {
    total += Math.hypot(p.x - px, p.y - py);
    px = p.x;
    py = p.y;
  }
  return total;
}
