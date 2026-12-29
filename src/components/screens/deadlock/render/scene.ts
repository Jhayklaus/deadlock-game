/**
 * One frame of the station.
 *
 * Painted back to front: space, the station, then everything standing on it
 * sorted by how far down the screen its feet are, then the dark. The dark is a
 * sheet with the player's line of sight cut out of it, so what you cannot see
 * is a shape on the floor and not just a circle round you.
 */
import type { StationCamera, StationDoor, StationMap, StationProp } from '../../../../data/stationMaps';
import { CAMERA_EYE, CAMERA_FRAME, WALL_HEIGHT } from '../../../../data/stationMaps';
import { films, sightOutline } from '../../../../lib/station/geometry';
import type { stationWorld } from '../../../../lib/station/world';
import type { StationState } from '../../../../lib/station/state';
import { faceOf } from '../../../../lib/station/state';
import type { StationRole } from '../../../../data/stationRoles';
import { sideOf, stationRole } from '../../../../data/stationRoles';
import type { DeadlockView, Player } from '../../../../lib/types';
import { consoleGlow, drawCamera, drawConsole, drawCore, drawMonitorScreens, drawProp, PROP_MARGIN } from './propArt';
import type { Look } from './crewArt';
import { drawBody, drawCrew, drawGhost } from './crewArt';
import { StationTiles } from './mapArt';
import { suitFor } from './palette';

type Ctx = CanvasRenderingContext2D;
type World = typeof stationWorld;

export interface SceneFacts {
  myId: string;
  alive: boolean;
  role: StationRole;
  players: Record<string, Player>;
  deadlock: DeadlockView;
  calm: boolean;
  /** Everyone talking that this player can hear. */
  speaking?: ReadonlyArray<string>;
  /** Set for a host who is watching instead of playing. Everything is lit, and nobody is `me`. */
  watch?: WatchFacts;
}

export interface WatchFacts {
  /** The middle of the picture in world units, and CSS pixels to a unit. */
  camera: { x: number; y: number; scale: number };
  station: StationState;
  /** Whoever the camera is on: how far they see, and where they mean to go. */
  focus: { id: string; sight: number; route: ReadonlyArray<{ x: number; y: number }> } | null;
}

/** World units to CSS pixels. Everyone gets a similar view, whatever the screen. */
export function viewScale(width: number, height: number): number {
  return Math.min(Math.max(width / 1280, height / 760), Math.min(width, height) / 540);
}

/** People never get smaller on screen than this, however far out the camera is. */
const SMALLEST_PERSON = 27;

/** The scale to paint fixed things at while the camera zooms: the next step up of a short ladder. */
function detailFor(scale: number): number {
  return Math.pow(1.45, Math.ceil(Math.log(scale) / Math.log(1.45) - 0.001));
}

export class StationScene {
  private map: StationMap;
  private tiles: StationTiles;
  private sprites = new Map<string, { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number }>();
  private spriteScale = 0;
  private fog = document.createElement('canvas');
  private outside: HTMLCanvasElement;
  private cam = { x: 0, y: 0, set: false };
  private doorClose = 0;
  private lastSealed: string | null = null;
  private alarm = 0;

  constructor(private readonly world: World) {
    this.map = world.map;
    this.tiles = new StationTiles(world.map, world.geo);
    this.outside = paintOutside(world.map);
    // The floor stencils need the font, which may arrive after the first tile.
    document.fonts?.ready.then(() => this.tiles.clear());
  }

  /** The next game may be on the other map, and the first word from the host may say so. */
  private visit() {
    if (this.map === this.world.map) return;
    this.map = this.world.map;
    this.tiles = new StationTiles(this.map, this.world.geo);
    this.outside = paintOutside(this.map);
    this.sprites.clear();
    this.cam.set = false;
    this.doorClose = 0;
  }

  /**
   * What one of the cameras can see: the same station, from somewhere else.
   *
   * Everybody's place is already known here, so nothing has to be sent for it.
   * Whatever the camera cannot see round is left as dark as it is out there.
   */
  drawFeed(ctx: Ctx, w: number, h: number, dpr: number, time: number, camera: StationCamera, facts: SceneFacts) {
    this.visit();
    const { world } = this;
    const scale = (w * dpr) / CAMERA_FRAME.w;
    const W = w * dpr;
    const H = h * dpr;
    const left = camera.look[0] - CAMERA_FRAME.w / 2;
    const top = camera.look[1] - H / scale / 2;
    const shut = world.shutNow();
    const seen = (x: number, y: number) => films(world.geo, camera, x, y, shut);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#04070c';
    ctx.fillRect(0, 0, W, H);
    this.tiles.draw(ctx, left, top, scale, W, H);
    ctx.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
    this.drawStanding(ctx, facts, time, 0.07, scale, { left, top, right: left + CAMERA_FRAME.w, bottom: top + H / scale }, seen);
    this.drawEffects(ctx, seen);
    this.drawShade(ctx, { x: camera.x, y: camera.y + CAMERA_EYE }, 900, 'rgba(2,5,8,0.88)', scale, left, top, W, H);

    ctx.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
    ctx.font = `600 ${(11 * dpr) / scale}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = (3 * dpr) / scale;
    ctx.strokeStyle = 'rgba(3,8,12,0.85)';
    ctx.fillStyle = '#eef6f4';
    for (const a of world.actors.values()) {
      const name = facts.players[faceOf(a.id)]?.name;
      if (!name || a.ghost || a.action === 3 || !seen(a.x, a.y)) continue;
      ctx.strokeText(name, a.x, a.y - 88);
      ctx.fillText(name, a.x, a.y - 88);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  draw(ctx: Ctx, cssW: number, cssH: number, dpr: number, dt: number, time: number, facts: SceneFacts) {
    this.visit();
    const { world, cam } = this;
    const { me } = world;
    const { watch } = facts;
    const scale = (watch?.camera.scale ?? viewScale(cssW, cssH)) * dpr;
    const detail = watch ? detailFor(scale) : scale;
    const W = cssW * dpr;
    const H = cssH * dpr;

    // Camera: straight to the spot on a jump, otherwise a short trail behind.
    const goX = me.x;
    const goY = me.y - 24;
    if (watch) {
      cam.x = watch.camera.x;
      cam.y = watch.camera.y;
    } else if (!cam.set || Math.hypot(goX - cam.x, goY - cam.y) > 420) {
      cam.x = goX; cam.y = goY; cam.set = true;
    } else {
      const k = 1 - Math.exp(-dt * 9);
      cam.x += (goX - cam.x) * k;
      cam.y += (goY - cam.y) * k;
    }
    const left = cam.x - W / scale / 2;
    const top = cam.y - H / scale / 2;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.map.look.outside === 'dust') this.drawDust(ctx, W, H, scale, left, top, facts.calm ? 0 : time);
    else this.drawSpace(ctx, W, H, dpr);
    this.tiles.draw(ctx, left, top, scale, W, H, detail);

    ctx.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
    this.drawFloorSigns(ctx, facts, time);
    this.drawCameras(ctx, facts, time);
    if (watch) this.drawFocus(ctx, watch, time);
    this.drawStanding(ctx, facts, time, dt, detail, { left, top, right: left + W / scale, bottom: top + H / scale });
    this.drawEffects(ctx, (x, y) => world.inSight(x, y));

    if (facts.alive) this.drawDark(ctx, facts, scale, left, top, W, H);

    ctx.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
    if (watch) {
      this.drawWatchLabels(ctx, facts, watch, scale, dpr);
    } else {
      this.drawScan(ctx, facts);
      this.drawNames(ctx, facts, scale, dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.drawArrows(ctx, facts, scale, left, top, W, H, dpr, time);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.drawAlarm(ctx, facts, W, H, dt, time);
  }

  private drawSpace(ctx: Ctx, W: number, H: number, dpr: number) {
    ctx.fillStyle = '#04070c';
    ctx.fillRect(0, 0, W, H);
    const size = this.outside.width * dpr * 0.75;
    const ox = -(((this.cam.x * 0.22 * dpr) % size) + size) % size;
    const oy = -(((this.cam.y * 0.22 * dpr) % size) + size) % size;
    for (let y = oy; y < H; y += size) {
      for (let x = ox; x < W; x += size) ctx.drawImage(this.outside, x, y, size, size);
    }
  }

  /** Open ground, which stays put under the building, with the storm going over it. */
  private drawDust(ctx: Ctx, W: number, H: number, scale: number, left: number, top: number, time: number) {
    ctx.fillStyle = '#1d130c';
    ctx.fillRect(0, 0, W, H);
    const size = this.outside.width * Math.max(scale, 0.35);
    const from = (offset: number) => -(((offset % size) + size) % size);
    for (let y = from(top * scale); y < H; y += size) {
      for (let x = from(left * scale); x < W; x += size) ctx.drawImage(this.outside, x, y, size, size);
    }
    ctx.fillStyle = 'rgba(222,160,104,0.1)';
    const streak = 340 * Math.max(scale, 0.35);
    for (let i = 0; i < 26; i++) {
      const speed = 190 + ((i * 53) % 130);
      const span = W + streak * 2;
      const x = ((((i * 397 + time * speed * scale - left * scale) % span) + span) % span) - streak;
      const y = ((((i * 211 + Math.sin(time * 0.7 + i) * 9 - top * scale) % H) + H) % H);
      ctx.beginPath(); ctx.ellipse(x, y, streak * (0.4 + (i % 4) * 0.16), (1.6 + (i % 3)) * Math.max(scale, 0.5), 0.05, 0, 7); ctx.fill();
    }
  }

  /** The cameras, their lights, and the screens they come out on. */
  private drawCameras(ctx: Ctx, facts: SceneFacts, time: number) {
    const { map, hud } = this.world;
    const live = facts.deadlock.camsLive;
    const dead = facts.deadlock.sabotage?.kind === 'lights';
    for (const c of map.cameras) drawCamera(ctx, c, live, time);
    drawMonitorScreens(ctx, map.monitor, live, dead, hud.use?.kind === 'cams', time);
  }

  /** Glows on the floor and wall that say "this one is yours". */
  private drawFloorSigns(ctx: Ctx, facts: SceneFacts, time: number) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.4);
    for (const { console: c, urgent } of this.world.targets()) {
      const glow = urgent ? '#f87171' : consoleGlow(c);
      const fy = c.mount === 'pad' ? c.y : c.y + 30;
      ctx.strokeStyle = glow;
      ctx.globalAlpha = 0.3 + pulse * 0.45;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(c.x, fy, 26 + pulse * 5, 13 + pulse * 2.5, 0, 0, 7); ctx.stroke();
      if (c.mount === 'wall') {
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.roundRect(c.x - 39, c.y - 52, 78, 47, 7); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    const hud = this.world.hud;
    if (facts.role.canVent && facts.alive) {
      const here = this.world.map.vents.find(v => v.id === (this.world.vent ?? hud.ventId));
      if (here) {
        ctx.strokeStyle = `rgba(248,113,113,${0.5 + pulse * 0.4})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(here.x - 38, here.y - 27, 76, 53, 8); ctx.stroke();
      }
    }
  }

  private sprite(p: StationProp, scale: number) {
    if (this.spriteScale !== scale) {
      this.sprites.clear();
      this.spriteScale = scale;
    }
    const key = `${p.kind}:${p.x}:${p.y}`;
    let s = this.sprites.get(key);
    if (!s) {
      const m = PROP_MARGIN;
      const x = p.x - m.side;
      const y = p.y - p.h - m.above;
      const w = p.w + m.side * 2;
      const h = p.d + p.h + m.above + m.below;
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(w * scale);
      canvas.height = Math.ceil(h * scale);
      const c = canvas.getContext('2d')!;
      c.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
      drawProp(c, p);
      s = { canvas, x, y, w: canvas.width / scale, h: canvas.height / scale };
      this.sprites.set(key, s);
    }
    return s;
  }

  private drawStanding(
    ctx: Ctx, facts: SceneFacts, time: number, dt: number, detail: number,
    view: { left: number; top: number; right: number; bottom: number },
    /** What a camera can see. Left out for the player's own eyes. */
    lens?: (x: number, y: number) => boolean
  ) {
    const { world } = this;
    const { deadlock: dl, watch } = facts;
    const size = watch ? enlarged(watch.camera.scale) : 1;
    const list: Array<{ y: number; draw: () => void }> = [];
    const visible = (x: number, y: number, pad = 160) =>
      x > view.left - pad && x < view.right + pad && y > view.top - pad && y < view.bottom + pad + 60;

    for (const p of world.map.props) {
      if (!visible(p.x + p.w / 2, p.y)) continue;
      list.push({
        y: p.y + p.d,
        draw: () => {
          if (p.kind === 'core') { drawCore(ctx, p, time, dl.sabotage?.kind === 'reactor'); return; }
          const s = this.sprite(p, detail);
          ctx.drawImage(s.canvas, s.x, s.y, s.w, s.h);
        },
      });
    }
    for (const c of world.map.consoles) {
      if (c.mount === 'stand' && visible(c.x, c.y)) list.push({ y: c.y + 12, draw: () => drawConsole(ctx, c) });
    }

    // Doors slide shut and slide open again, so keep the last ones around.
    const sealed = dl.sabotage?.kind === 'doors' ? dl.sabotage.roomId : null;
    if (sealed) this.lastSealed = sealed;
    this.doorClose = Math.max(0, Math.min(1, this.doorClose + (sealed ? dt * 6 : -dt * 4)));
    if (this.doorClose > 0) {
      for (const d of world.map.doors) {
        if (d.roomId !== this.lastSealed) continue;
        list.push({ y: d.y + d.h, draw: () => drawDoor(ctx, d, this.doorClose, time) });
      }
    }

    for (const b of dl.bodies) {
      if (!visible(b.x, b.y)) continue;
      const shown = lens ? lens(b.x, b.y) : !facts.alive || world.inSight(b.x, b.y);
      if (shown) list.push({ y: b.y - 6, draw: () => at(ctx, b.x, b.y, 1, () => drawBody(ctx, dl.colors[b.playerId] ?? 0, time), size) });
    }

    for (const a of world.actors.values()) {
      if (!visible(a.x, a.y) || (lens ? a.ghost || !lens(a.x, a.y) : a.shown <= 0.01)) continue;
      const face = watch?.station.disguises[a.id] ?? faceOf(a.id);
      const look = { suit: dl.colors[face] ?? 0, face: a.face, gait: a.gait, action: a.action, time };
      // Down a vent, but the watcher can see through the floor.
      const alpha = lens ? 1 : watch?.station.vent[a.id] ? a.shown * 0.45 : a.shown;
      list.push({ y: a.y, draw: () => at(ctx, a.x, a.y, alpha, () => drawPerson(ctx, look, a.ghost), size) });
    }

    if (!lens && !world.vent && world.seq >= 0) {
      const { me } = world;
      const look = { suit: dl.colors[dl.disguise ?? facts.myId] ?? 0, face: me.face, gait: me.gait, action: me.action, time };
      list.push({ y: me.y + 0.1, draw: () => at(ctx, me.x, me.y, 1, () => drawPerson(ctx, look, !facts.alive)) });
    }

    // Who the buttons are pointing at
    const aim = facts.role.ability?.aim;
    const body = aim === 'body' ? dl.bodies.find(b => b.playerId === world.hud.aimId) : null;
    for (const [target, colour] of [
      [world.hud.killId ? world.actors.get(world.hud.killId) : null, 'rgba(248,80,80,0.95)'],
      [aim === 'player' && world.hud.aimId ? world.actors.get(world.hud.aimId) : body, 'rgba(94,234,212,0.95)'],
    ] as const) {
      if (!target || !facts.alive || lens) continue;
      list.push({
        y: target.y - 0.5,
        draw: () => {
          ctx.strokeStyle = colour;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(target.x, target.y + 1, body ? 44 : 25, body ? 18 : 11, 0, 0, 7); ctx.stroke();
        },
      });
    }

    list.sort((a, b) => a.y - b.y);
    for (const item of list) item.draw();
  }

  private drawEffects(ctx: Ctx, seen: (x: number, y: number) => boolean) {
    const now = Date.now();
    for (const e of this.world.effects) {
      const k = (now - e.at) / 900;
      if (k > 1 || !seen(e.x, e.y)) continue;
      if (e.kind === 'shield') {
        ctx.strokeStyle = `rgba(110,231,255,${(1 - k) * 0.95})`;
        ctx.fillStyle = `rgba(110,231,255,${(1 - k) * 0.18})`;
        ctx.lineWidth = 4 - k * 2;
        ctx.beginPath(); ctx.ellipse(e.x, e.y - 34, 34 + k * 12, 50 + k * 14, 0, 0, 7); ctx.fill(); ctx.stroke();
      } else if (e.kind === 'morph') {
        // A body made of static
        for (let i = 0; i < 26; i++) {
          const a = Math.sin(i * 91.7) * 43758.5;
          const b = Math.sin(i * 47.3 + 1) * 12543.1;
          const u = a - Math.floor(a);
          const v = b - Math.floor(b);
          ctx.fillStyle = `rgba(${i % 3 ? '216,180,254' : '248,113,113'},${(1 - k) * 0.85})`;
          ctx.fillRect(e.x - 26 + u * 52 + (u - 0.5) * k * 50, e.y - 78 * v - k * 22, 7 * (1 - k) + 2, 3.4);
        }
      } else if (e.kind === 'gone') {
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = `rgba(148,163,184,${(1 - k) * 0.5})`;
          ctx.beginPath(); ctx.arc(e.x + Math.cos(i * 0.8) * (18 + k * 34), e.y - 8 - k * 26 + Math.sin(i * 0.8) * 10, 8 + k * 7, 0, 7); ctx.fill();
        }
      } else if (e.kind === 'vent') {
        ctx.strokeStyle = `rgba(200,220,235,${(1 - k) * 0.8})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, 24 + k * 50, 13 + k * 26, 0, 0, 7); ctx.stroke();
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9;
          ctx.fillStyle = `rgba(190,205,215,${(1 - k) * 0.4})`;
          ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * k * 46, e.y - k * 30 + Math.sin(a) * k * 18, 6 + k * 7, 0, 7); ctx.fill();
        }
      } else {
        if (e.kind === 'shot' && k < 0.18) {
          ctx.fillStyle = 'rgba(255,244,200,0.85)';
          ctx.beginPath(); ctx.arc(e.x, e.y - 34, 42 * (1 - k * 4), 0, 7); ctx.fill();
        }
        for (let i = 0; i < 9; i++) {
          const a = i * 0.7 + 0.3;
          ctx.fillStyle = `rgba(200,30,42,${1 - k})`;
          ctx.beginPath();
          ctx.arc(e.x + Math.cos(a) * k * 48, e.y - 18 + Math.sin(a) * k * 26 + k * k * 24, 4.2 * (1 - k) + 1, 0, 7);
          ctx.fill();
        }
      }
    }
  }

  private drawDark(ctx: Ctx, facts: SceneFacts, scale: number, left: number, top: number, W: number, H: number) {
    const { me, sight } = this.world;
    const blackout = facts.deadlock.sabotage?.kind === 'lights' && facts.role.side !== 'impostor';
    this.drawShade(ctx, me, sight, blackout ? 'rgba(2,4,7,0.965)' : 'rgba(3,6,10,0.83)', scale, left, top, W, H);
  }

  /** A sheet of dark over the lot, with a hole cut in it for what can be seen from one spot. */
  private drawShade(
    ctx: Ctx, me: { x: number; y: number }, sight: number, dark: string,
    scale: number, left: number, top: number, W: number, H: number
  ) {
    const { world, fog } = this;
    // Half size: softer edges for a quarter of the work.
    const w = Math.ceil(W / 2);
    const h = Math.ceil(H / 2);
    if (fog.width !== w || fog.height !== h) { fog.width = w; fog.height = h; }
    const f = fog.getContext('2d')!;

    f.setTransform(1, 0, 0, 1, 0, 0);
    f.globalCompositeOperation = 'source-over';
    f.clearRect(0, 0, w, h);
    f.fillStyle = dark;
    f.fillRect(0, 0, w, h);

    const outline = sightOutline(world.geo, me.x, me.y, sight, world.shutNow());
    const k = scale / 2;
    f.setTransform(k, 0, 0, k, -left * k, -top * k);
    const path = new Path2D();
    for (let i = 0; i < outline.length; i += 2) {
      if (i) path.lineTo(outline[i], outline[i + 1]); else path.moveTo(outline[i], outline[i + 1]);
    }
    path.closePath();

    f.globalCompositeOperation = 'destination-out';
    // Cut once at the floor and again up the wall, so a wall you can see the
    // foot of shows its whole face, and so does anyone standing against it.
    const steps = 7;
    f.lineWidth = 9;
    f.lineJoin = 'round';
    for (let i = 0; i <= steps; i++) {
      const up = (WALL_HEIGHT * i) / steps;
      const g = f.createRadialGradient(me.x, me.y + up, sight * 0.5, me.x, me.y + up, sight);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.72, 'rgba(0,0,0,0.92)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      f.save();
      f.translate(0, -up);
      f.fillStyle = g;
      f.fill(path);
      if (i === 0 || i === steps) {
        f.strokeStyle = g;
        f.globalAlpha = 0.5;
        f.stroke(path);
      }
      f.restore();
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(fog, 0, 0, w, h, 0, 0, w * 2, h * 2);
  }

  private drawScan(ctx: Ctx, facts: SceneFacts) {
    const now = Date.now();
    const { me } = this.world;
    if (facts.role.ability?.id === 'scan' && facts.deadlock.abilityUntil > now) {
      const k = (now % 1200) / 1200;
      ctx.strokeStyle = `rgba(94,234,212,${(1 - k) * 0.5})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(me.x, me.y, 40 + k * 700, 30 + k * 560, 0, 0, 7); ctx.stroke();
    }
    for (const b of this.world.blips) {
      const k = (now - b.at) / 1500;
      ctx.fillStyle = `rgba(94,234,212,${(1 - k) * 0.95})`;
      ctx.beginPath(); ctx.arc(b.x, b.y - 24, 7, 0, 7); ctx.fill();
      ctx.strokeStyle = `rgba(94,234,212,${(1 - k) * 0.8})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(b.x, b.y - 24, 9 + k * 24, 0, 7); ctx.stroke();
    }
    // A tag shows through everything, including the dark.
    const { track } = this.world;
    if (track) {
      const k = (now % 900) / 900;
      ctx.strokeStyle = tagColour(facts);
      ctx.lineWidth = 3;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.ellipse(track.x, track.y, 14 + k * 26, 7 + k * 13, 0, 0, 7); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  private drawNames(ctx: Ctx, facts: SceneFacts, scale: number, dpr: number) {
    const { world } = this;
    const px = 13.5 * dpr;
    ctx.font = `600 ${px / scale}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.lineWidth = (3.6 * dpr) / scale;
    const label = (id: string, x: number, y: number, alpha: number, colour: string) => {
      const name = facts.players[faceOf(id)]?.name;
      if (!name || alpha <= 0.02) return;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = 'rgba(3,8,12,0.85)';
      ctx.fillStyle = colour;
      ctx.strokeText(name, x, y);
      ctx.fillText(name, x, y);
      ctx.globalAlpha = 1;
    };
    for (const a of world.actors.values()) {
      // Corpses do not wear name tags, so somebody playing dead must not either.
      if (a.action === 3 && facts.alive) continue;
      const mate = facts.deadlock.teammates.includes(a.id);
      label(a.id, a.x, a.y - 86, a.shown * (a.ghost ? 0.7 : 1), mate ? '#ff8080' : '#eef6f4');
      if (a.shown > 0.3 && facts.speaking?.includes(a.id)) drawTalking(ctx, a.x, a.y - 106, a.shown);
    }
    if (!world.vent && world.seq >= 0) {
      const top = world.me.y - (world.lying ? 40 : 86);
      label(facts.deadlock.disguise ?? facts.myId, world.me.x, top, 1, SIDE_COLOURS[facts.role.side]);
      if (facts.speaking?.includes(facts.myId)) drawTalking(ctx, world.me.x, top - 20, 1);
    }
  }

  /** What the person the camera is on can see, and the way they are going. */
  private drawFocus(ctx: Ctx, watch: WatchFacts, time: number) {
    const { focus, station } = watch;
    const actor = focus && this.world.actors.get(focus.id);
    if (!focus || !actor || actor.ghost) return;
    const px = 1 / watch.camera.scale;
    const glow = SIDE_COLOURS[sideOf(station.roles[focus.id])];

    if (!station.vent[focus.id]) {
      const outline = sightOutline(this.world.geo, actor.x, actor.y, focus.sight, this.world.shutNow());
      ctx.beginPath();
      for (let i = 0; i < outline.length; i += 2) {
        if (i) ctx.lineTo(outline[i], outline[i + 1]); else ctx.moveTo(outline[i], outline[i + 1]);
      }
      ctx.closePath();
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = glow;
      ctx.fill();
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = glow;
      ctx.lineWidth = 1.5 * px;
      ctx.stroke();
    }

    const end = focus.route[focus.route.length - 1];
    if (end) {
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2.5 * px;
      ctx.lineJoin = 'round';
      ctx.setLineDash([7 * px, 7 * px]);
      ctx.lineDashOffset = -time * 26 * px;
      ctx.beginPath();
      ctx.moveTo(actor.x, actor.y);
      for (const p of focus.route) ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(end.x, end.y, 5 * px, 0, 7);
      ctx.fillStyle = '#fde68a';
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.strokeStyle = glow;
    ctx.lineWidth = 2.5 * px;
    const size = enlarged(watch.camera.scale);
    ctx.beginPath(); ctx.ellipse(actor.x, actor.y + 1, 26 * size, 12 * size, 0, 0, 7); ctx.stroke();
  }

  /** Names in the colour of whose side they are really on, with the role underneath. */
  private drawWatchLabels(ctx: Ctx, facts: SceneFacts, watch: WatchFacts, scale: number, dpr: number) {
    const { station, focus, camera } = watch;
    const size = enlarged(camera.scale);
    const far = camera.scale < 0.3;
    const line = (text: string, x: number, y: number, px: number, colour: string, alpha: number) => {
      ctx.font = `600 ${(px * dpr) / scale}px Inter, system-ui, sans-serif`;
      ctx.lineWidth = (3.4 * dpr) / scale;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = 'rgba(3,8,12,0.88)';
      ctx.fillStyle = colour;
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
      ctx.globalAlpha = 1;
    };
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';

    if (camera.scale < 0.24) {
      // Too far out to read the signs on the floor.
      for (const r of this.world.map.rooms) line(r.name, r.centre[0], r.centre[1] + 6, 10, 'rgba(226,240,238,0.9)', 0.55);
    }
    const u = dpr / scale;
    for (const b of facts.deadlock.bodies) {
      line(facts.players[b.playerId]?.name ?? '', b.x, b.y - 26 * size - 2 * u, far ? 10 : 12, '#94a3b8', 1);
    }
    /** Labels already down, so that people standing together do not talk over each other. */
    const taken: Array<{ x0: number; x1: number; y0: number; y1: number }> = [];
    const people = [...this.world.actors.values()].sort((a, b) => b.y - a.y || (a.id < b.id ? -1 : 1));
    for (const a of people) {
      const name = facts.players[a.id]?.name;
      if (!name) continue;
      const colour = SIDE_COLOURS[sideOf(station.roles[a.id])];
      const mask = station.disguises[a.id];
      const note = a.ghost ? 'ghost'
        : mask ? `looks like ${facts.players[mask]?.name ?? 'somebody else'}`
        : station.vent[a.id] ? 'in a vent'
        : null;
      const under = note ?? (far && focus?.id !== a.id ? null : stationRole(station.roles[a.id]).name);
      ctx.font = `600 ${(far ? 11 : 13.5) * u}px Inter, system-ui, sans-serif`;
      const half = Math.max(ctx.measureText(name).width, under ? ctx.measureText(under).width * 0.85 : 0) / 2;
      const tall = (under ? 25 : 13) * u;
      let top = a.y - 86 * size;
      // Up past whatever is in the way, lowest first.
      for (const t of taken) {
        if (a.x + half > t.x0 && a.x - half < t.x1 && top > t.y0 && top - tall < t.y1) top = t.y0 - u;
      }
      taken.push({ x0: a.x - half, x1: a.x + half, y0: top - tall, y1: top });
      taken.sort((p, q) => q.y1 - p.y1);
      if (under) {
        line(name, a.x, top - 12 * u, far ? 11 : 13.5, colour, a.ghost ? 0.7 : 1);
        line(under, a.x, top, far ? 9.5 : 11, note ? '#fde68a' : '#cbd5e1', a.ghost ? 0.7 : 1);
      } else {
        line(name, a.x, top, far ? 11 : 13.5, colour, a.ghost ? 0.7 : 1);
      }
      if (facts.speaking?.includes(a.id)) {
        ctx.save();
        ctx.translate(a.x, top - tall - 2 * u);
        ctx.scale(u, u);
        drawTalking(ctx, 0, 0, 1);
        ctx.restore();
      }
    }
  }

  /** Pointers at the edge of the screen for things you are needed at. */
  private drawArrows(
    ctx: Ctx, facts: SceneFacts, scale: number, left: number, top: number, W: number, H: number, dpr: number, time: number
  ) {
    const cx = (this.world.me.x - left) * scale;
    const cy = (this.world.me.y - 24 - top) * scale;
    const { role, deadlock: dl } = facts;
    const targets: Array<{ x: number; y: number; urgent: boolean; colour: string }> = [];
    for (const { console: c, urgent } of this.world.targets()) {
      // Nobody needs leading to a job they are only pretending to do.
      if (urgent || role.side === 'crew') targets.push({ x: c.x, y: c.y, urgent, colour: urgent ? '#f87171' : 'rgba(251,191,36,0.75)' });
    }
    if (role.ability?.id === 'eat' && facts.alive) {
      for (const b of dl.bodies) targets.push({ x: b.x, y: b.y, urgent: true, colour: '#e879f9' });
    }
    if (this.world.track) targets.push({ ...this.world.track, urgent: true, colour: tagColour(facts) });
    for (const { x: wx, y: wy, urgent, colour } of targets) {
      const x = (wx - left) * scale;
      const y = (wy - top) * scale;
      const inset = 60 * dpr;
      if (x > inset && x < W - inset && y > inset && y < H - inset) continue;
      const a = Math.atan2(y - cy, x - cx);
      // On an ellipse inside the screen, clear of the buttons in the corners.
      const rx = Math.min(W * 0.36, 430 * dpr);
      const ry = Math.min(H * 0.34, 300 * dpr);
      const px = cx + Math.cos(a) * rx;
      const py = cy + Math.sin(a) * ry;
      const beat = urgent ? 1 + 0.14 * Math.sin(time * 8) : 1;
      const s = (urgent ? 13 : 8) * dpr * beat;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a);
      ctx.fillStyle = colour;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.moveTo(s * 1.25, 0); ctx.lineTo(-s * 0.8, s); ctx.lineTo(-s * 0.3, 0); ctx.lineTo(-s * 0.8, -s);
      ctx.closePath();
      ctx.stroke(); ctx.fill();
      ctx.restore();
    }
  }

  private drawAlarm(ctx: Ctx, facts: SceneFacts, W: number, H: number, dt: number, time: number) {
    const on = facts.deadlock.sabotage?.kind === 'reactor';
    this.alarm = Math.max(0, Math.min(1, this.alarm + (on ? dt * 3 : -dt * 3)));
    if (this.alarm <= 0) return;
    const beat = facts.calm ? 0.6 : 0.5 + 0.5 * Math.sin(time * 5.2);
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.56);
    g.addColorStop(0, 'rgba(220,38,38,0)');
    g.addColorStop(1, `rgba(220,38,38,${0.42 * beat * this.alarm})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
}

const SIDE_COLOURS = { crew: '#a7f3d0', neutral: '#f0abfc', impostor: '#ff8080' } as const;

function tagColour(facts: SceneFacts): string {
  return suitFor(facts.deadlock.colors[facts.deadlock.tagged ?? ''] ?? 0).light;
}

/** Three bars over the head of whoever is talking. */
function drawTalking(ctx: Ctx, x: number, y: number, alpha: number) {
  const now = Date.now();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(3,8,12,0.8)';
  ctx.beginPath(); ctx.roundRect(x - 15, y - 20, 30, 20, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 5, y - 1); ctx.lineTo(x + 5, y - 1); ctx.lineTo(x, y + 5); ctx.fill();
  ctx.fillStyle = '#4ade80';
  for (let i = 0; i < 3; i++) {
    const h = 4 + 7 * Math.abs(Math.sin(now / 130 + i * 1.3));
    ctx.beginPath(); ctx.roundRect(x - 9 + i * 7, y - 10 - h / 2, 4, h, 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPerson(ctx: Ctx, look: Look, ghost: boolean) {
  if (ghost) drawGhost(ctx, look);
  else if (look.action === 3) drawBody(ctx, look.suit, look.time);
  else drawCrew(ctx, look);
}

/** How much bigger than life to draw people, so that they can still be told apart from far out. */
function enlarged(scale: number): number {
  return Math.max(1, SMALLEST_PERSON / (84 * scale));
}

function at(ctx: Ctx, x: number, y: number, alpha: number, draw: () => void, size = 1) {
  ctx.save();
  ctx.translate(x, y);
  if (size !== 1) ctx.scale(size, size);
  ctx.globalAlpha = alpha;
  draw();
  ctx.restore();
}

/** Two halves meeting in the middle. */
function drawDoor(ctx: Ctx, d: StationDoor, k: number, time: number) {
  const H = WALL_HEIGHT;
  const light = Math.sin(time * 7) > 0 ? '#f87171' : '#7f1d1d';
  if (d.w > d.h) {
    const half = (d.w / 2) * k;
    for (const x of [d.x, d.x + d.w - half]) {
      ctx.fillStyle = '#2f3d49';
      ctx.fillRect(x, d.y + d.h - H, half, H);
      ctx.fillStyle = '#5b6f7f';
      ctx.fillRect(x, d.y - H, half, d.h);
      ctx.fillStyle = 'rgba(233,185,73,0.85)';
      ctx.fillRect(x, d.y + d.h - 24, half, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x, d.y + d.h - 8, half, 8);
    }
    ctx.fillStyle = light;
    ctx.fillRect(d.x + d.w / 2 - 4, d.y + d.h - H + 10, 8, 8);
  } else {
    const half = (d.h / 2) * k;
    for (const y of [d.y, d.y + d.h - half]) {
      ctx.fillStyle = '#5b6f7f';
      ctx.fillRect(d.x, y - H, d.w, half);
      ctx.fillStyle = '#2f3d49';
      ctx.fillRect(d.x, y - H + half, d.w, H);
      ctx.fillStyle = 'rgba(233,185,73,0.85)';
      ctx.fillRect(d.x + d.w / 2 - 2.5, y - H + 2, 5, Math.max(0, half - 4));
    }
    ctx.fillStyle = light;
    ctx.fillRect(d.x + d.w / 2 - 4, d.y + d.h / 2 - H - 4, 8, 8);
  }
}

/** A square of whatever the place stands in, made to repeat. */
function paintOutside(map: StationMap): HTMLCanvasElement {
  return map.look.outside === 'dust' ? paintSand() : paintStars();
}

function paintSand(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 640;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2a1b11';
  ctx.fillRect(0, 0, 640, 640);
  let seed = 23;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // Anything that crosses an edge is drawn again on the far side of it.
  const wrap = (x: number, y: number, draw: () => void) => {
    for (const dx of [-640, 0, 640]) for (const dy of [-640, 0, 640]) {
      ctx.save(); ctx.translate(x + dx, y + dy); draw(); ctx.restore();
    }
  };
  for (let i = 0; i < 34; i++) {
    const [w, h, light] = [60 + rnd() * 150, 5 + rnd() * 10, rnd() < 0.5];
    wrap(rnd() * 640, rnd() * 640, () => {
      ctx.fillStyle = light ? 'rgba(214,150,96,0.07)' : 'rgba(0,0,0,0.12)';
      ctx.beginPath(); ctx.ellipse(0, 0, w, h, 0.06, 0, 7); ctx.fill();
    });
  }
  for (let i = 0; i < 46; i++) {
    const r = 2 + rnd() * 7;
    wrap(rnd() * 640, rnd() * 640, () => {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(1.5, 2, r, r * 0.6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#4a3222';
      ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.6, 0, 0, 7); ctx.fill();
    });
  }
  return c;
}

function paintStars(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 640;
  const ctx = c.getContext('2d')!;
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = `rgba(${200 + rnd() * 55},${215 + rnd() * 40},255,${0.15 + rnd() * 0.65})`;
    const s = rnd() < 0.08 ? 2.4 : 1.2;
    ctx.fillRect(rnd() * 640, rnd() * 640, s, s);
  }
  return c;
}
