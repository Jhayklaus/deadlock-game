/**
 * The station itself: hull, walls, floors, and everything bolted to them.
 *
 * None of this moves, so it is painted once into square tiles as they come into
 * view and copied from there on. Painting the whole map up front would need a
 * canvas bigger than phones allow.
 *
 * Walls are not described anywhere in the map data. They are wherever the floor
 * is not: the floor's outline is stroked thick for the wall's top, then swept
 * upward to make the face you see at the back of each room.
 */
import type { StationHall, StationMap, StationRoom } from '../../../../data/stationMaps';
import { WALL_HEIGHT } from '../../../../data/stationMaps';
import type { StationGeometry } from '../../../../lib/station/geometry';
import { drawConsole, drawMonitorFrame } from './propArt';

type Ctx = CanvasRenderingContext2D;

const TILE = 400;

interface Shape {
  path: Path2D;
  light: string;
  x0: number; y0: number; x1: number; y1: number;
  room: StationRoom | null;
  hall: StationHall | null;
}

function shapesOf(map: StationMap): Shape[] {
  const halls = map.halls.map((h): Shape => {
    const path = new Path2D();
    path.rect(h.x, h.y, h.w, h.h);
    return { path, light: map.look.hallLight, x0: h.x, y0: h.y, x1: h.x + h.w, y1: h.y + h.h, room: null, hall: h };
  });
  const rooms = map.rooms.map((r): Shape => {
    const path = new Path2D();
    r.poly.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    const xs = r.poly.map(p => p[0]);
    const ys = r.poly.map(p => p[1]);
    return {
      path, light: r.light, room: r, hall: null,
      x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys),
    };
  });
  // Halls first, so a room's floor covers the end that pokes into it.
  return [...halls, ...rooms];
}

/** Darkness gathered along the foot of the walls, read off the distance field. */
function wallShade(geo: StationGeometry): HTMLCanvasElement {
  const { cols, rows, data } = geo.walls;
  const c = document.createElement('canvas');
  c.width = cols;
  c.height = rows;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(cols, rows);
  for (let i = 0; i < data.length; i++) {
    const d = data[i];
    const k = d <= 0 ? 1 : Math.max(0, 1 - d / 52);
    img.data[i * 4 + 3] = Math.round(k * k * 150);
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** A repeatable random number, so a tile looks the same however often it is painted. */
function noise(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function paintFloor(ctx: Ctx, s: Shape, hall: string) {
  const { x0, y0, x1, y1 } = s;
  const style = s.room?.floor ?? 'hall';
  ctx.save();
  ctx.clip(s.path);

  const base = {
    deck: '#26313d', grate: '#2b2f33', tile: '#36454f', carpet: '#47382f',
    hazard: '#2b3331', plate: '#2f353f', moss: '#2b3a2c', hall,
  }[style];
  ctx.fillStyle = base;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

  const grid = (size: number, each: (x: number, y: number, i: number, j: number) => void) => {
    for (let y = Math.floor(y0 / size) * size, j = Math.floor(y0 / size); y < y1; y += size, j++) {
      for (let x = Math.floor(x0 / size) * size, i = Math.floor(x0 / size); x < x1; x += size, i++) each(x, y, i, j);
    }
  };

  switch (style) {
    case 'tile':
      grid(46, (x, y, i, j) => {
        ctx.fillStyle = `rgba(255,255,255,${(i + j) % 2 ? 0.028 : 0.07 + noise(i, j) * 0.02})`;
        ctx.fillRect(x + 1, y + 1, 44, 44);
      });
      break;
    case 'deck':
      grid(92, (x, y, i, j) => {
        ctx.fillStyle = `rgba(170,205,255,${0.02 + noise(i, j) * 0.045})`;
        ctx.fillRect(x + 1.5, y + 1.5, 89, 89);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        for (const [bx, by] of [[8, 8], [84, 8], [8, 84], [84, 84]]) ctx.fillRect(x + bx - 1.5, y + by - 1.5, 3, 3);
      });
      break;
    case 'grate':
      ctx.strokeStyle = 'rgba(0,0,0,0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let y = y0; y < y1; y += 13) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
      ctx.stroke();
      grid(104, (x, y) => {
        ctx.strokeStyle = 'rgba(255,255,255,0.075)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, 104, 104);
      });
      break;
    case 'carpet':
      grid(16, (x, y, i, j) => {
        ctx.fillStyle = `rgba(255,220,180,${noise(i, j) * 0.05})`;
        ctx.fillRect(x, y, 16, 16);
      });
      ctx.strokeStyle = 'rgba(251,191,116,0.3)';
      ctx.lineWidth = 60;
      ctx.stroke(s.path);
      ctx.strokeStyle = 'rgba(71,56,47,1)';
      ctx.lineWidth = 52;
      ctx.stroke(s.path);
      break;
    case 'hazard':
      grid(58, (x, y, i, j) => {
        const ox = j % 2 ? 29 : 0;
        ctx.fillStyle = `rgba(190,255,215,${0.02 + noise(i, j) * 0.04})`;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
          const px = x + ox + 29 + Math.cos(a) * 31;
          const py = y + 29 + Math.sin(a) * 31;
          if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.fill();
      });
      break;
    case 'moss':
      // Duckboards over damp soil
      grid(26, (x, y, i, j) => {
        ctx.fillStyle = `rgba(134,239,172,${0.02 + noise(i, j) * 0.05})`;
        ctx.beginPath(); ctx.ellipse(x + noise(j, i) * 26, y + 13, 9 + noise(i, 2) * 9, 5, noise(i, j) * 3, 0, 7); ctx.fill();
      });
      grid(118, (x, y) => {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x, y0, 4, y1 - y0);
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.fillRect(x + 4, y, 110, 112);
      });
      break;
    case 'plate':
      grid(22, (x, y, i, j) => {
        ctx.save();
        ctx.translate(x + 11, y + 11);
        ctx.rotate((i + j) % 2 ? 0.7 : -0.7);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(-6, -1.5, 12, 3);
        ctx.restore();
      });
      break;
    default:
      grid(65, (x, y, i, j) => {
        ctx.fillStyle = `rgba(190,235,240,${0.018 + noise(i, j) * 0.03})`;
        ctx.fillRect(x + 1.5, y + 1.5, 62, 62);
      });
  }

  // Guide line down the middle of a hall.
  if (s.hall) {
    const { x, y, w, h } = s.hall;
    ctx.fillStyle = 'rgba(110,231,183,0.2)';
    if (w > h) ctx.fillRect(x, y + h / 2 - 2, w, 4);
    else ctx.fillRect(x + w / 2 - 2, y, 4, h);
  }

  // Scuffs
  for (let i = 0; i < ((x1 - x0) * (y1 - y0)) / 16000; i++) {
    const px = x0 + noise(i, x0) * (x1 - x0);
    const py = y0 + noise(y0, i) * (y1 - y0);
    ctx.fillStyle = 'rgba(0,0,0,0.09)';
    ctx.beginPath(); ctx.ellipse(px, py, 8 + noise(i, 3) * 26, 3 + noise(i, 5) * 8, noise(i, 7) * 3, 0, 7); ctx.fill();
  }

  if (s.room) {
    // The room's own light, pooled in the middle.
    const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const r = Math.max(x1 - x0, y1 - y0) * 0.6;
    const g = ctx.createRadialGradient(cx, cy, 20, cx, cy, r);
    g.addColorStop(0, `rgb(${s.room.light} / 0.2)`);
    g.addColorStop(1, `rgb(${s.room.light} / 0.02)`);
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // And its name, stencilled where you walk in.
    ctx.font = '700 44px "Share Tech Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = `rgb(${s.room.light} / 0.22)`;
    const [sx, sy] = s.room.sign ?? s.room.centre;
    ctx.fillText(s.room.name.toUpperCase(), sx, sy);
  }
  ctx.restore();
}

function hazardStripe(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#1a1d20';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(233,185,73,0.75)';
  for (let k = -h; k < w + h; k += 18) {
    ctx.beginPath();
    ctx.moveTo(x + k, y + h); ctx.lineTo(x + k + 9, y + h);
    ctx.lineTo(x + k + 9 + h, y); ctx.lineTo(x + k + h, y);
    ctx.fill();
  }
  ctx.restore();
}

/** A row of windows along a room's back wall, and whatever is outside it. */
function paintWindows(ctx: Ctx, map: StationMap, room: StationRoom) {
  const y = room.poly[0][1];
  const [xa, xb] = [room.poly[0][0] + 12, room.poly[1][0] - 12];
  const n = 4;
  const w = (xb - xa) / n;
  const dust = map.look.outside === 'dust';
  for (let i = 0; i < n; i++) {
    const x = xa + i * w + 4;
    ctx.fillStyle = map.look.rim[1];
    ctx.beginPath(); ctx.roundRect(x - 3, y - 51, w - 2, 41, 6); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y - 48, w - 8, 35, 4); ctx.clip();
    if (dust) {
      const sky = ctx.createLinearGradient(0, y - 48, 0, y - 13);
      sky.addColorStop(0, '#7a3f1d'); sky.addColorStop(0.7, '#d98a4a'); sky.addColorStop(1, '#8a4f2a');
      ctx.fillStyle = sky;
      ctx.fillRect(x, y - 48, w, 35);
      ctx.fillStyle = 'rgba(255,236,196,0.9)';
      ctx.beginPath(); ctx.arc(xa + (xb - xa) * 0.72, y - 33, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#5b2f17';
      ctx.beginPath(); ctx.moveTo(x, y - 13);
      for (let k = 0; k <= 8; k++) ctx.lineTo(x + (k / 8) * w, y - 21 - noise(k + i * 8, 2) * 7);
      ctx.lineTo(x + w, y - 13); ctx.fill();
    } else {
      ctx.fillStyle = '#060b1a';
      ctx.fillRect(x, y - 48, w, 35);
      const g = ctx.createRadialGradient(xb - 60, y + 6, 10, xb - 60, y + 6, 96);
      g.addColorStop(0, '#6fa8ff'); g.addColorStop(0.72, '#23509c'); g.addColorStop(0.76, 'rgba(90,150,255,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y - 48, w, 35);
      ctx.fillStyle = '#fff';
      for (let k = 0; k < 12; k++) {
        ctx.globalAlpha = 0.3 + noise(k, i) * 0.7;
        ctx.fillRect(x + noise(k, i + 9) * w, y - 48 + noise(i + 4, k) * 32, 1.6, 1.6);
      }
    }
    ctx.restore();
  }
}

/** Things fixed to one room that are not furniture. */
function paintFixtures(ctx: Ctx, map: StationMap) {
  for (const d of map.doors) {
    const wide = d.w > d.h;
    hazardStripe(ctx, d.x, d.y, d.w, d.h);
    ctx.fillStyle = map.look.rim[1];
    if (wide) {
      ctx.fillRect(d.x - 2, d.y - WALL_HEIGHT + 14, 9, WALL_HEIGHT + d.h - 14);
      ctx.fillRect(d.x + d.w - 7, d.y - WALL_HEIGHT + 14, 9, WALL_HEIGHT + d.h - 14);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(d.x - 2, d.y - WALL_HEIGHT + 14, 2, WALL_HEIGHT + d.h - 14);
      ctx.fillRect(d.x + d.w - 7, d.y - WALL_HEIGHT + 14, 2, WALL_HEIGHT + d.h - 14);
    } else {
      ctx.fillRect(d.x - 1, d.y - WALL_HEIGHT, d.w + 2, WALL_HEIGHT + 5);
      ctx.fillRect(d.x - 1, d.y + d.h - 7, d.w + 2, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.13)';
      ctx.fillRect(d.x - 1, d.y - WALL_HEIGHT, 3, WALL_HEIGHT + 5);
    }
  }

  for (const v of map.vents) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.roundRect(v.x - 36, v.y - 22, 72, 48, 7); ctx.fill();
    ctx.fillStyle = '#5a6975';
    ctx.beginPath(); ctx.roundRect(v.x - 34, v.y - 23, 68, 45, 6); ctx.fill();
    ctx.fillStyle = '#0c1115';
    ctx.beginPath(); ctx.roundRect(v.x - 28, v.y - 18, 56, 35, 3); ctx.fill();
    ctx.fillStyle = '#46545f';
    for (let i = 0; i < 5; i++) ctx.fillRect(v.x - 28, v.y - 15 + i * 7.2, 56, 3.6);
    ctx.fillStyle = '#8b9aa6';
    for (const [bx, by] of [[-30.5, -20], [28.5, -20], [-30.5, 17.5], [28.5, 17.5]]) ctx.fillRect(v.x + bx, v.y + by, 2.4, 2.4);
  }

  const front = map.rooms.find(r => r.id === map.windows);
  if (front) paintWindows(ctx, map, front);

  hazardStripe(ctx, map.hatch.x, map.hatch.y, map.hatch.w, 16);

  for (const c of [...map.consoles, ...Object.values(map.repairs)]) {
    if (c.mount === 'wall' || c.mount === 'pad') drawConsole(ctx, c);
  }
  drawMonitorFrame(ctx, map.monitor);
}

export class StationTiles {
  private readonly shapes: Shape[];
  private readonly shade: HTMLCanvasElement;
  private tiles = new Map<string, { canvas: HTMLCanvasElement; used: number }>();
  private stamp = 0;

  constructor(private readonly map: StationMap, private readonly geo: StationGeometry) {
    this.shapes = shapesOf(map);
    this.shade = wallShade(geo);
  }

  /** Forgets every tile, e.g. once the stencil font has loaded. */
  clear() { this.tiles.clear(); }

  /**
   * Copies the visible part of the station. The context is in screen pixels.
   *
   * `detail` is the scale the tiles are painted at. A camera that zooms keeps
   * it the same while `scale` moves, and gets a few new tiles a frame when it
   * changes instead of all of them at once.
   */
  draw(ctx: Ctx, camX: number, camY: number, scale: number, width: number, height: number, detail = scale) {
    this.stamp += 1;
    let budget = detail === scale ? Infinity : 3;
    const x0 = Math.floor(camX / TILE);
    const y0 = Math.floor(camY / TILE);
    const x1 = Math.floor((camX + width / scale) / TILE);
    const y1 = Math.floor((camY + height / scale) / TILE);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        let tile = this.known(tx, ty, detail);
        if (!tile && budget <= 0) tile = this.stale(tx, ty);
        if (!tile) {
          tile = this.tile(tx, ty, detail);
          budget -= 1;
        }
        if (!tile) continue;
        // Rounded at both edges, so neighbours meet without a hairline.
        const left = Math.round((tx * TILE - camX) * scale);
        const top = Math.round((ty * TILE - camY) * scale);
        const right = Math.round(((tx + 1) * TILE - camX) * scale);
        const bottom = Math.round(((ty + 1) * TILE - camY) * scale);
        ctx.drawImage(tile, left, top, right - left, bottom - top);
      }
    }
    if (this.tiles.size > 48) {
      for (const [k, t] of this.tiles) if (this.stamp - t.used > 120) this.tiles.delete(k);
    }
  }

  private known(tx: number, ty: number, detail: number): HTMLCanvasElement | null {
    const tile = this.tiles.get(`${tx},${ty}@${detail}`);
    if (!tile) return null;
    tile.used = this.stamp;
    return tile.canvas;
  }

  /** The same tile, painted for some other scale. */
  private stale(tx: number, ty: number): HTMLCanvasElement | null {
    const prefix = `${tx},${ty}@`;
    for (const [key, tile] of this.tiles) if (key.startsWith(prefix)) return tile.canvas;
    return null;
  }

  private tile(tx: number, ty: number, detail: number): HTMLCanvasElement | null {
    if (tx < -1 || ty < -1 || tx * TILE > this.map.width + 200 || ty * TILE > this.map.height + 200) return null;
    const key = `${tx},${ty}@${detail}`;
    const canvas = document.createElement('canvas');
    const px = Math.ceil(TILE * detail);
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext('2d')!;
    const k = px / TILE;
    ctx.setTransform(k, 0, 0, k, -tx * TILE * k, -ty * TILE * k);
    this.paint(ctx, tx * TILE, ty * TILE);
    this.tiles.set(key, { canvas, used: this.stamp });
    return canvas;
  }

  private paint(ctx: Ctx, x: number, y: number) {
    const reach = 170;
    const near = this.shapes.filter(s =>
      s.x1 > x - reach && s.x0 < x + TILE + reach && s.y1 > y - reach && s.y0 < y + TILE + reach);
    if (near.length === 0) return;
    const H = WALL_HEIGHT;
    ctx.lineJoin = 'round';

    const lifted = (up: number, fn: (s: Shape) => void) => {
      ctx.save();
      ctx.translate(0, -up);
      near.forEach(fn);
      ctx.restore();
    };
    const outline = (width: number, colour: string) => {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      for (const up of [0, H]) lifted(up, s => ctx.stroke(s.path));
    };

    // Hull plating, then the top edge of the walls.
    const { hull, rim, wall, hall } = this.map.look;
    [196, 186, 150, 146].forEach((w, i) => outline(w, hull[i]));
    [40, 34, 29, 20].forEach((w, i) => outline(w, rim[i]));

    // Wall faces: the floor's outline swept up, lighter towards the top.
    for (let up = H; up >= 0; up -= 2) {
      const t = up / H;
      const strip = up <= H - 5 && up > H - 10;
      const skirting = up < 7;
      const face = `rgb(${wall.map(c => Math.round(skirting ? c * 0.69 : c + t * 34)).join(' ')})`;
      lifted(up, s => {
        ctx.fillStyle = strip ? `rgb(${s.light} / 1)` : face;
        ctx.fill(s.path);
      });
    }
    // Panel seams on the faces
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    for (const s of near) {
      ctx.save();
      const clip = new Path2D();
      clip.rect(s.x0, s.y0 - H, s.x1 - s.x0, H + 170);
      ctx.clip(clip);
      for (let px = Math.ceil(s.x0 / 96) * 96; px < s.x1; px += 96) {
        // Only where this column is wall: the top edge of the shape here.
        const top = topEdge(s, px);
        if (top !== null) ctx.fillRect(px - 1, top - H + 11, 2, H - 18);
      }
      ctx.restore();
    }
    ctx.restore();

    for (const s of near) paintFloor(ctx, s, hall);

    // Shade along the walls, over the floors only.
    ctx.save();
    const floors = new Path2D();
    near.forEach(s => floors.addPath(s.path));
    ctx.clip(floors, 'nonzero');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.shade, 0, 0, this.geo.walls.cols * this.geo.walls.cell, this.geo.walls.rows * this.geo.walls.cell);
    ctx.restore();

    paintFixtures(ctx, this.map);
  }
}

/** Where a shape's upper edge is in one column. */
function topEdge(s: Shape, x: number): number | null {
  if (s.hall) return s.hall.y;
  const poly = s.room!.poly;
  let best: number | null = null;
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[(i + 1) % poly.length];
    if (ax === bx || x < Math.min(ax, bx) || x > Math.max(ax, bx)) continue;
    const y = ay + ((x - ax) / (bx - ax)) * (by - ay);
    if (best === null || y < best) best = y;
  }
  return best;
}
