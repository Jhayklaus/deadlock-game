/**
 * What this player's client knows about the station right now.
 *
 * Positions change many times a second, and the game store writes itself to
 * localStorage on every change, so none of that belongs there. This is a plain
 * object the canvas reads each frame. Slow facts (bodies, tasks, cooldowns) do
 * go in the store, where the rest of the app can see them and a refresh keeps
 * them.
 *
 * You move the moment you press a key and tell the host afterwards. The host
 * only ever answers if it disagrees, by raising your sequence number.
 */
import { useGameStore } from '../store';
import type { NetworkMessage, StationEffect } from '../types';
import { stationRole } from '../../data/stationRoles';
import type { StationConsole, StationMap } from '../../data/stationMaps';
import { getConsole, getStationMap } from '../../data/stationMaps';
import type { StationGeometry } from './geometry';
import { canSee, getGeometry, placeAt, shutDoors, slide } from './geometry';
import {
  BODY_RANGE, BUTTON_RANGE, CREW_SIGHT, DARK_SIGHT, GHOST_SPEED, IMPOSTOR_SIGHT, KILL_RANGE,
  maskOf, REPORT_RANGE, SHOT_RANGE, TICK_HZ, TOUCH_RANGE, TRACK_MS, USE_RANGE, VENT_RANGE,
  VENT_SIGHT, WALK_SPEED,
} from './state';

interface Sample { t: number; x: number; y: number; f: number; a: number }

export interface Actor {
  id: string;
  x: number;
  y: number;
  /** Degrees. 90 faces the camera. */
  face: number;
  action: number;
  /** 0 hidden, 1 in plain sight. Eased, so people step out of the dark. */
  shown: number;
  /** Distance walked, which drives the legs. */
  gait: number;
  ghost: boolean;
  samples: Sample[];
}

export interface Effect { kind: StationEffect; x: number; y: number; at: number }
export interface Blip { x: number; y: number; at: number }

/** Everything the buttons and labels need, recomputed as you move. */
export interface Hud {
  place: string;
  use: { kind: 'task' | 'fake' | 'repair' | 'button' | 'cams'; id: string; label: string } | null;
  reportId: string | null;
  killId: string | null;
  /** The person or body this role's ability would be used on. */
  aimId: string | null;
  ventId: string | null;
  vented: boolean;
  /** A Jester on the floor. */
  lying: boolean;
  /** Nothing has come from the host for a while, so nobody else is moving. */
  adrift: boolean;
}

const EMPTY_HUD: Hud = {
  place: '', use: null, reportId: null, killId: null, aimId: null, ventId: null, vented: false, lying: false,
  adrift: false,
};

/** Others are drawn this far in the past, so there is always a next position to walk to. */
const DELAY_MS = 150;

/** Longer than any ordinary hiccup, short enough that nobody thinks the game broke. */
const ADRIFT_MS = 2500;

class StationWorld {
  /** The last one played on, so that a refresh does not start on the wrong one. */
  map: StationMap = getStationMap(useGameStore.getState().deadlock.mapId);
  me = { x: 0, y: 0, face: 90, action: 0, gait: 0, moving: false };
  /** -1 until the host has told us where we are. */
  seq = -1;
  vent: string | null = null;
  actors = new Map<string, Actor>();
  effects: Effect[] = [];
  blips: Blip[] = [];
  /** Where the person a Tracker tagged was last heard from. */
  track: Blip | null = null;
  sight = CREW_SIGHT;

  /** Set by whatever is reading the keyboard or the stick. Length 0 to 1. */
  input = { x: 0, y: 0 };
  /** At a console: no walking, and others see you working. */
  busy = false;
  /** A Jester lying on the floor. Walking gets them up again. */
  lying = false;
  /** Nobody is playing from here, so nothing is out of sight. Outlives a reset. */
  watching = false;

  hud: Hud = EMPTY_HUD;
  private listeners = new Set<() => void>();
  private clockOffset: number | null = null;
  private heardAt = 0;
  private lastSent = { at: 0, x: 0, y: 0, f: 0, a: -1 };

  get geo(): StationGeometry { return getGeometry(this.map); }

  reset() {
    this.seq = -1;
    this.vent = null;
    this.actors.clear();
    this.effects = [];
    this.blips = [];
    this.track = null;
    this.lying = false;
    this.input = { x: 0, y: 0 };
    this.busy = false;
    this.clockOffset = null;
    this.heardAt = 0;
    this.setHud(EMPTY_HUD);
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };
  getHud = () => this.hud;

  private setHud(next: Hud) {
    const a = this.hud;
    if (a.place === next.place && a.reportId === next.reportId && a.killId === next.killId && a.aimId === next.aimId
      && a.ventId === next.ventId && a.vented === next.vented && a.lying === next.lying && a.adrift === next.adrift
      && a.use?.id === next.use?.id && a.use?.kind === next.use?.kind) return;
    this.hud = next;
    this.listeners.forEach(fn => fn());
  }

  // ── Messages from the host ────────────────────────────────────────────────

  receive(message: NetworkMessage) {
    const store = useGameStore.getState();
    const now = Date.now();
    switch (message.type) {
      case 'DEADLOCK_STATE': {
        const { sabotage, ...rest } = message.payload;
        this.map = getStationMap(rest.mapId);
        store.setDeadlock({
          ...rest,
          sabotage: sabotage && { kind: sabotage.kind, roomId: sabotage.roomId, endsAt: now + sabotage.endsIn },
        });
        return;
      }
      case 'DL_YOU': {
        this.heardAt = performance.now();
        const p = message.payload;
        if (p.seq !== this.seq) {
          this.seq = p.seq;
          this.me.x = p.x;
          this.me.y = p.y;
          this.lastSent.a = -1;
        }
        this.vent = p.vent;
        if (!p.tagged) this.track = null;
        store.setDeadlock({
          myTasks: p.tasks,
          myTasksDone: p.done,
          teammates: p.teammates,
          killReadyAt: now + p.killIn,
          sabotageReadyAt: now + p.sabotageIn,
          abilityReadyAt: now + p.abilityIn,
          abilityUntil: p.abilityFor > 0 ? now + p.abilityFor : 0,
          abilityLeft: p.abilityLeft,
          ventReadyAt: now + p.ventIn,
          ventUntil: p.ventFor > 0 ? now + p.ventFor : 0,
          disguise: p.disguise,
          tagged: p.tagged,
          eaten: p.eaten,
          appetite: p.appetite,
          buttonReadyAt: now + p.buttonIn,
          emergencyUsed: p.emergencyUsed,
        });
        return;
      }
      case 'DL_TICK':
      case 'DL_GHOSTS':
        this.applyRows(message.payload.t, message.payload.p, message.type === 'DL_GHOSTS');
        return;
      case 'DL_SCAN':
        for (let i = 0; i + 1 < message.payload.blips.length; i += 2) {
          this.blips.push({ x: message.payload.blips[i], y: message.payload.blips[i + 1], at: now });
        }
        return;
      case 'DL_TRACK':
        this.track = { ...message.payload, at: now };
        return;
      case 'DL_NOTE':
        store.setDeadlock({ note: { text: message.payload.text, at: now } });
        return;
      case 'DL_FX':
        this.effects.push({ ...message.payload, at: now });
        return;
    }
  }

  private applyRows(t: number, rows: ReadonlyArray<readonly [string, number, number, number, number]>, ghosts: boolean) {
    const arrival = performance.now();
    this.heardAt = arrival;
    // The quickest delivery seen so far is the best estimate of the clocks'
    // difference; let it drift slowly so a changed route is noticed.
    const offset = arrival - t;
    this.clockOffset = this.clockOffset === null || Math.abs(offset - this.clockOffset) > 2000
      ? offset
      : Math.min(this.clockOffset + 0.4, offset);

    const { myId, deadlock } = useGameStore.getState();
    // In disguise the room sees me as somebody else, and so does this message.
    const myMask = deadlock.disguise ? maskOf(deadlock.disguise) : myId;
    const present = new Set<string>();
    for (const [id, x, y, f, a] of rows) {
      present.add(id);
      if (id === myId || id === myMask) continue;
      let actor = this.actors.get(id);
      if (!actor || actor.ghost !== ghosts) {
        actor = { id, x, y, face: f, action: a, shown: 0, gait: 0, ghost: ghosts, samples: [] };
        this.actors.set(id, actor);
      }
      const last = actor.samples[actor.samples.length - 1];
      // A jump too far to walk is a teleport: do not glide across the map.
      if (last && Math.hypot(last.x - x, last.y - y) > 170) actor.samples = [];
      actor.samples.push({ t, x, y, f, a });
      if (actor.samples.length > 12) actor.samples.shift();
    }
    for (const [id, actor] of this.actors) {
      if (actor.ghost === ghosts && !present.has(id)) this.actors.delete(id);
    }
  }

  // ── Every frame ───────────────────────────────────────────────────────────

  /** Advances the world. Returns a position to report, when one is due. */
  step(dt: number): { s: number; x: number; y: number; f: number; a: number } | null {
    const store = useGameStore.getState();
    const alive = !!store.players[store.myId]?.isAlive;
    const dl = store.deadlock;
    const role = stationRole(store.myModeRoleId);
    const now = Date.now();
    const shut = dl.sabotage?.kind === 'doors' ? shutDoors(this.map, dl.sabotage.roomId) : [];

    // Me.
    const { me, input } = this;
    const pushing = Math.hypot(input.x, input.y);
    const canMove = this.seq >= 0 && !this.vent && !this.busy;
    me.moving = false;
    if (pushing > 0.12 || !alive || this.busy) this.lying = false;
    if (canMove && pushing > 0.12) {
      const speed = (alive ? WALK_SPEED : GHOST_SPEED) * Math.min(1, pushing);
      const dx = (input.x / pushing) * speed * dt;
      const dy = (input.y / pushing) * speed * dt;
      const to = alive
        ? slide(this.geo, me, dx, dy, shut)
        : {
            x: Math.max(60, Math.min(this.map.width - 60, me.x + dx)),
            y: Math.max(80, Math.min(this.map.height - 60, me.y + dy)),
          };
      const went = Math.hypot(to.x - me.x, to.y - me.y);
      me.moving = went > speed * dt * 0.15;
      if (me.moving) me.gait += went;
      me.x = to.x;
      me.y = to.y;
      me.face = ((Math.atan2(input.y, input.x) * 180) / Math.PI + 360) % 360;
    } else if (alive && shut.length > 0 && canMove) {
      // A door that shuts on you still has to put you on one side of it.
      const to = slide(this.geo, me, 0, 0, shut);
      me.x = to.x;
      me.y = to.y;
    }
    me.action = this.lying ? 3 : this.busy ? 2 : me.moving ? 1 : 0;

    // Sight eases towards its target, so the lights fail rather than blink.
    const wanted = !alive ? 900
      : this.vent ? VENT_SIGHT
      : role.side === 'impostor' ? IMPOSTOR_SIGHT
      : dl.sabotage?.kind === 'lights' ? DARK_SIGHT : CREW_SIGHT;
    this.sight += (wanted - this.sight) * Math.min(1, dt * 4);

    // Everyone else.
    const renderAt = performance.now() - (this.clockOffset ?? 0) - DELAY_MS;
    for (const actor of this.actors.values()) {
      this.interpolate(actor, renderAt);
      const visible = !alive || this.inSight(actor.x, actor.y, shut);
      actor.shown = Math.max(0, Math.min(1, actor.shown + (visible ? dt * 9 : -dt * 7)));
    }

    this.effects = this.effects.filter(e => now - e.at < 1400);
    this.blips = this.blips.filter(b => now - b.at < 1500);

    if (this.track && now - this.track.at > TRACK_MS * 5) this.track = null;

    this.updateHud(alive);

    // Tell the host, if there is anything to tell.
    if (this.seq < 0 || this.vent) return null;
    const last = this.lastSent;
    const at = performance.now();
    if (at - last.at < 1000 / TICK_HZ) return null;
    const f = Math.round(me.face);
    const changed = Math.abs(me.x - last.x) > 0.4 || Math.abs(me.y - last.y) > 0.4
      || last.a !== me.action || Math.abs(last.f - f) > 6;
    if (!changed) return null;
    this.lastSent = { at, x: me.x, y: me.y, f, a: me.action };
    return { s: this.seq, x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10, f, a: me.action };
  }

  private interpolate(actor: Actor, at: number) {
    const s = actor.samples;
    if (s.length === 0) return;
    let i = s.length - 1;
    while (i > 0 && s[i].t > at) i--;
    const a = s[i];
    const b = s[Math.min(i + 1, s.length - 1)];
    const span = b.t - a.t;
    const k = span > 0 ? Math.max(0, Math.min(1, (at - a.t) / span)) : 1;
    const x = a.x + (b.x - a.x) * k;
    const y = a.y + (b.y - a.y) * k;
    actor.gait += Math.hypot(x - actor.x, y - actor.y);
    actor.x = x;
    actor.y = y;
    // The short way round the circle.
    const turn = ((b.f - a.f + 540) % 360) - 180;
    actor.face = (a.f + turn * k + 360) % 360;
    actor.action = (k < 0.5 ? a : b).a;
  }

  /** Is a spot inside this player's view? */
  inSight(x: number, y: number, shut = this.shutNow()): boolean {
    if (this.watching) return true;
    if (Math.hypot(x - this.me.x, y - this.me.y) > this.sight) return false;
    return canSee(this.geo, this.me.x, this.me.y, x, y, shut);
  }

  shutNow() {
    const sab = useGameStore.getState().deadlock.sabotage;
    return sab?.kind === 'doors' ? shutDoors(this.map, sab.roomId) : [];
  }

  private near(x: number, y: number, range: number): boolean {
    return Math.hypot(x - this.me.x, y - this.me.y) <= range;
  }

  private updateHud(alive: boolean) {
    const { deadlock: dl, myModeRoleId } = useGameStore.getState();
    const role = stationRole(myModeRoleId);
    const impostor = role.side === 'impostor';
    const { me, map } = this;
    const place = placeAt(map, me.x, me.y).name;
    const adrift = this.heardAt > 0 && performance.now() - this.heardAt > ADRIFT_MS;

    if (this.vent) {
      this.setHud({ ...EMPTY_HUD, place, vented: true, ventId: this.vent, adrift });
      return;
    }

    let use: Hud['use'] = null;
    const sab = dl.sabotage;
    const repair = sab && sab.kind !== 'doors' ? map.repairs[sab.kind] : null;
    if (alive && !impostor && repair && this.near(repair.x, repair.y, USE_RANGE)) {
      use = { kind: 'repair', id: repair.id, label: repair.name };
    }
    if (!use) {
      let best: StationConsole | null = null;
      let bestD = USE_RANGE;
      for (const c of map.consoles) {
        const d = Math.hypot(c.x - me.x, c.y - me.y);
        if (d > bestD) continue;
        if (!dl.myTasks.includes(c.id) || dl.myTasksDone.includes(c.id)) continue;
        // Only from in front of a wall or kiosk, never from the next room.
        if (alive && c.mount !== 'pad' && !canSee(this.geo, me.x, me.y, c.x, c.y + 20)) continue;
        best = c;
        bestD = d;
      }
      if (best) {
        if (role.side === 'crew') use = { kind: 'task', id: best.id, label: best.name };
        else if (alive) use = { kind: 'fake', id: best.id, label: best.name };
      }
    }
    if (!use && alive && this.near(map.monitor.x, map.monitor.y, USE_RANGE)
      && placeAt(map, me.x, me.y).roomId === map.monitor.roomId) {
      use = { kind: 'cams', id: 'cams', label: 'Watch the cameras' };
    }
    if (!use && alive && this.near(map.button[0], map.button[1], BUTTON_RANGE)) {
      use = { kind: 'button', id: 'button', label: 'Emergency meeting' };
    }

    let reportId: string | null = null;
    let killId: string | null = null;
    let aimId: string | null = null;
    let ventId: string | null = null;
    if (alive) {
      reportId = dl.bodies.find(b => this.near(b.x, b.y, REPORT_RANGE) && this.inSight(b.x, b.y))?.playerId ?? null;
      if (role.canKill) killId = this.nearest(role.side === 'impostor' ? KILL_RANGE : SHOT_RANGE, dl.teammates);
      if (role.canVent) ventId = map.vents.find(v => this.near(v.x, v.y, VENT_RANGE))?.id ?? null;
      if (role.ability?.aim === 'player') aimId = this.nearest(TOUCH_RANGE);
      if (role.ability?.aim === 'body') {
        aimId = dl.bodies.find(b => this.near(b.x, b.y, BODY_RANGE) && this.inSight(b.x, b.y))?.playerId ?? null;
      }
    }
    this.setHud({ place, use, reportId, killId, aimId, ventId, vented: false, lying: this.lying, adrift });
  }

  /** The closest living person in plain sight. */
  private nearest(range: number, except: ReadonlyArray<string> = []): string | null {
    let id: string | null = null;
    let best = range;
    for (const a of this.actors.values()) {
      if (a.ghost || a.shown < 0.4 || except.includes(a.id)) continue;
      const d = Math.hypot(a.x - this.me.x, a.y - this.me.y);
      if (d < best && this.inSight(a.x, a.y)) { best = d; id = a.id; }
    }
    return id;
  }

  /** The consoles worth pointing at: a repair first, otherwise your own tasks. */
  targets(): Array<{ console: StationConsole; urgent: boolean }> {
    const { deadlock: dl, myModeRoleId } = useGameStore.getState();
    const sab = dl.sabotage;
    const out: Array<{ console: StationConsole; urgent: boolean }> = [];
    if (sab && sab.kind !== 'doors' && stationRole(myModeRoleId).side !== 'impostor') {
      out.push({ console: this.map.repairs[sab.kind], urgent: true });
    }
    for (const id of dl.myTasks) {
      if (dl.myTasksDone.includes(id)) continue;
      const c = getConsole(id, this.map);
      if (c) out.push({ console: c, urgent: false });
    }
    return out;
  }
}

export const stationWorld = new StationWorld();
