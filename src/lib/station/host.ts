/**
 * The rules of the station. Runs only in the host's browser.
 *
 * Players move themselves and report where they are; everything that matters is
 * decided here from the host's own copy of the world. A client cannot walk
 * through a wall, kill from across a room, repair something it is not standing
 * at, or finish a task it was never given, because none of those are taken on
 * its word.
 */
import type { GameSettings, NetworkMessage, Player, SabotageKind } from '../types';
import {
  KILL_COOLDOWN_SECONDS, SABOTAGE_COOLDOWN_SECONDS, SABOTAGE_DURATIONS,
} from '../../modes/deadlock';
import type { StationDoor, StationMap } from '../../data/stationMaps';
import { getConsole, getStationMap, getStationRoom } from '../../data/stationMaps';
import type { StationGeometry } from './geometry';
import { canSee, canStand, canWalkStraight, getGeometry, placeAt, shutDoors } from './geometry';
import { walkDistance } from './nav';
import { StationBots } from './bots';
import type { StationState } from './state';
import {
  BUTTON_COOLDOWN_SECONDS, BUTTON_RANGE, CREW_SIGHT, DARK_SIGHT, GHOST_SPEED, IMPOSTOR_SIGHT,
  KILL_RANGE, REPORT_RANGE, SCAN_COOLDOWN_SECONDS, SCAN_RADIUS, SCAN_SECONDS, TICK_HZ,
  USE_RANGE, VENT_RANGE, WALK_SPEED,
} from './state';
import { startTicker } from './ticker';

/** What the rules need from the network layer. */
export interface StationPort {
  me(): string;
  players(): Record<string, Player>;
  settings(): GameSettings;
  roaming(): boolean;
  /** To every player, this one included. */
  toAll(message: NetworkMessage): void;
  /** To one player. Bots are ignored. */
  toOne(playerId: string, message: NetworkMessage): void;
  /** Marks a player dead and tells them who did it. */
  killed(targetId: string, killerId: string): void;
  meeting(callerId: string, bodyId: string | null, placeName: string): void;
  /** Publishes the task counts and ends the game if somebody has won. */
  settle(counts: { tasksCompleted: number; tasksTotal: number; reactorBlown?: boolean }): boolean;
  announce(text: string): void;
  remember(botId: string, text: string): void;
}

/**
 * How long someone may be gone before their work stops counting. A little more
 * than the relay waits before it gives a player up for good.
 */
const AWAY_MS = 25_000;

type Payload = Record<string, string | number | boolean | null>;

export class StationHost {
  state: StationState | null = null;
  map!: StationMap;
  geo!: StationGeometry;
  readonly bots: StationBots;

  private stopTicker: (() => void) | null = null;
  private lastTick = 0;
  private tickNo = 0;
  /** How far each player may still move, topped up with time. */
  private stride: Record<string, { left: number; at: number }> = {};
  private movedAt: Record<string, number> = {};
  private nextPing: Record<string, number> = {};
  /** When each dead bot finishes its next task. */
  private ghostWork: Record<string, number> = {};
  /** When each missing player was first noticed gone. */
  private awaySince: Record<string, number> = {};
  private lastCounts = '';

  constructor(readonly port: StationPort) {
    this.bots = new StationBots(this);
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  load(state: StationState) {
    this.state = state;
    this.map = getStationMap(state.mapId);
    this.geo = getGeometry(this.map);
    this.stride = {};
    this.movedAt = {};
    this.nextPing = {};
    this.ghostWork = {};
    this.awaySince = {};
    this.lastCounts = '';
    this.bots.reset();
  }

  clear() {
    this.stop();
    this.state = null;
  }

  /** Puts everyone round the table and lets them go. */
  beginRound() {
    const s = this.state;
    if (!s) return;
    const now = Date.now();
    const players = this.port.players();
    const settings = this.port.settings();
    const first = s.rounds === 0;
    s.rounds += 1;
    s.clock = now;
    s.bodies = [];
    s.unreported = [];
    s.vent = {};
    s.sabotage = null;
    s.scanUntil = {};

    // The seats are dealt fresh each round, so nobody learns the order.
    const everyone = Object.keys(players).sort(() => Math.random() - 0.5);
    const [bx, by] = this.map.button;
    everyone.forEach((id, i) => {
      const a = (i / Math.max(1, everyone.length)) * Math.PI * 2 + Math.PI / 2;
      this.place(id, bx + Math.cos(a) * 165, by + Math.sin(a) * 125);
      // Facing the table.
      s.pose[id].f = Math.round(((Math.atan2(-Math.sin(a), -Math.cos(a)) * 180) / Math.PI + 360) % 360);
    });

    const killWait = settings.deadlockKillCooldown ?? KILL_COOLDOWN_SECONDS;
    for (const id of s.impostorIds) {
      // A shorter wait at the very start, so the opening is not a dead minute.
      s.killReadyAt[id] = now + (first ? Math.min(killWait, 15) : killWait) * 1000;
      s.sabotageReadyAt[id] = Math.max(s.sabotageReadyAt[id] ?? 0, now + 12_000);
    }
    s.buttonReadyAt = now + BUTTON_COOLDOWN_SECONDS * 1000;

    this.bots.beginRound();
    this.publish();
    this.publishPrivate();
    this.run();
  }

  /**
   * Carries on after a refresh or a change of host.
   *
   * The snapshot can be a few seconds old, so everyone is put back where it
   * says and told so, rather than having their next step rejected.
   */
  resume() {
    const s = this.state;
    if (!s) return;
    // A copy from before anyone was placed. There is nothing to carry on from.
    if (Object.keys(s.pose).length === 0) {
      this.beginRound();
      return;
    }
    for (const id of Object.keys(s.pose)) s.seq[id] = (s.seq[id] ?? 0) + 1;
    this.catchUpClock(s);
    this.bots.beginRound(true);
    this.publish();
    this.publishPrivate();
    this.run();
  }

  /**
   * Moves every deadline on by however long the station stood still.
   *
   * It can take twenty seconds to replace a host. Without this a meltdown would
   * run out while nobody was able to move, and the crew would lose to a dropped
   * connection. It also absorbs any difference between the two hosts' clocks.
   */
  private catchUpClock(s: StationState) {
    const now = Date.now();
    const gap = s.clock ? now - s.clock : 0;
    s.clock = now;
    if (gap === 0) return;
    for (const times of [s.killReadyAt, s.sabotageReadyAt, s.scanReadyAt, s.scanUntil]) {
      for (const id of Object.keys(times)) times[id] += gap;
    }
    s.buttonReadyAt += gap;
    if (s.sabotage) s.sabotage.endsAt += gap;
    for (const body of s.bodies) body.at += gap;
  }

  private run() {
    this.stopTicker?.();
    this.lastTick = Date.now();
    this.stopTicker = startTicker(1000 / TICK_HZ, () => this.tick());
  }

  stop() {
    this.stopTicker?.();
    this.stopTicker = null;
  }

  // ── Questions about the world ─────────────────────────────────────────────

  isImpostor(id: string): boolean {
    return !!this.state?.impostorIds.includes(id);
  }

  isAlive(id: string): boolean {
    return !!this.port.players()[id]?.isAlive;
  }

  shut(): ReadonlyArray<StationDoor> {
    const sab = this.state?.sabotage;
    return sab?.kind === 'doors' ? shutDoors(this.map, sab.roomId) : [];
  }

  sightOf(id: string): number {
    if (this.isImpostor(id)) return IMPOSTOR_SIGHT;
    return this.state?.sabotage?.kind === 'lights' ? DARK_SIGHT : CREW_SIGHT;
  }

  /** Can one player see a spot right now? */
  sees(id: string, x: number, y: number): boolean {
    const p = this.state?.pose[id];
    if (!p) return false;
    if (Math.hypot(p.x - x, p.y - y) > this.sightOf(id)) return false;
    return canSee(this.geo, p.x, p.y, x, y, this.shut());
  }

  placeOf(id: string): string {
    const p = this.state?.pose[id];
    return p ? placeAt(this.map, p.x, p.y).name : 'the Atrium';
  }

  /** Where to stand to use a console. */
  standAt(consoleId: string): { x: number; y: number } | null {
    const c = getConsole(consoleId, this.map);
    if (!c) return null;
    return { x: c.x, y: c.mount === 'pad' ? c.y : c.y + 32 };
  }

  private near(id: string, x: number, y: number, range: number): boolean {
    const p = this.state?.pose[id];
    return !!p && Math.hypot(p.x - x, p.y - y) <= range;
  }

  /**
   * Station-wide work, counting only people who can still do some.
   *
   * Someone who has dropped out cannot finish their share, and counting it
   * would quietly make the crew's win impossible for the rest of the game. They
   * get a while to come back first: without it, the last person with work left
   * could win the game for the crew just by refreshing the page.
   */
  taskCounts(): { tasksCompleted: number; tasksTotal: number } {
    const s = this.state;
    if (!s) return { tasksCompleted: 0, tasksTotal: 0 };
    const now = Date.now();
    const players = this.port.players();
    let tasksCompleted = 0;
    let tasksTotal = 0;
    for (const [id, list] of Object.entries(s.tasks)) {
      if (s.impostorIds.includes(id)) continue;
      const finished = s.done[id]?.length ?? 0;
      tasksCompleted += finished;
      const p = players[id];
      if (!p || p.isBot || p.isOnline !== false) delete this.awaySince[id];
      else this.awaySince[id] ??= now;
      const here = !!p && now - (this.awaySince[id] ?? now) < AWAY_MS;
      tasksTotal += here ? list.length : finished;
    }
    return { tasksCompleted, tasksTotal };
  }

  // ── Publishing ────────────────────────────────────────────────────────────

  publicState() {
    const s = this.state!;
    return {
      mapId: s.mapId,
      colors: s.colors,
      bodies: s.bodies.map(b => ({ playerId: b.playerId, x: Math.round(b.x), y: Math.round(b.y) })),
      ...this.taskCounts(),
      sabotage: s.sabotage && {
        kind: s.sabotage.kind,
        roomId: s.sabotage.roomId,
        // Sent as time left. Two computers rarely agree on what time it is.
        endsIn: Math.max(0, s.sabotage.endsAt - Date.now()),
      },
    };
  }

  /** What one player is entitled to know about themselves. */
  privateState(id: string) {
    const s = this.state!;
    const now = Date.now();
    const pose = s.pose[id];
    const left = (t: number | undefined) => Math.max(0, (t ?? 0) - now);
    return {
      seq: s.seq[id] ?? 0,
      x: Math.round(pose?.x ?? this.map.button[0]),
      y: Math.round(pose?.y ?? this.map.button[1] + 125),
      vent: s.vent[id] ?? null,
      tasks: s.tasks[id] ?? [],
      done: s.done[id] ?? [],
      teammates: s.impostorIds.includes(id) ? s.impostorIds.filter(i => i !== id) : [],
      killIn: left(s.killReadyAt[id]),
      sabotageIn: left(s.sabotageReadyAt[id]),
      scanIn: left(s.scanReadyAt[id]),
      scanFor: left(s.scanUntil[id]),
      buttonIn: left(s.buttonReadyAt),
      emergencyUsed: s.emergenciesUsed.includes(id),
    };
  }

  publish() {
    if (!this.state) return;
    this.port.toAll({ type: 'DEADLOCK_STATE', senderId: this.port.me(), payload: this.publicState() });
  }

  tell(id: string) {
    if (!this.state) return;
    this.port.toOne(id, { type: 'DL_YOU', senderId: this.port.me(), payload: this.privateState(id) });
  }

  publishPrivate() {
    for (const p of Object.values(this.port.players())) if (!p.isBot) this.tell(p.id);
  }

  private effect(kind: 'vent' | 'kill', x: number, y: number) {
    this.port.toAll({
      type: 'DL_FX', senderId: this.port.me(),
      payload: { kind, x: Math.round(x), y: Math.round(y) },
    });
  }

  // ── The clock ─────────────────────────────────────────────────────────────

  private tick() {
    const s = this.state;
    if (!s || !this.port.roaming()) {
      this.stop();
      return;
    }
    const now = Date.now();
    const dt = Math.min(0.3, (now - this.lastTick) / 1000);
    this.lastTick = now;
    s.clock = now;
    this.tickNo += 1;

    this.bots.step(dt, now);
    // A bot may just have ended the round.
    if (!this.port.roaming()) return;

    if (s.sabotage && s.sabotage.endsAt <= now) {
      if (this.expireSabotage()) return;
    }
    if (this.ghostBotWork(now)) return;
    if (this.tickNo % TICK_HZ === 0 && this.recount()) return;
    this.pingScans(now);

    const players = this.port.players();
    const living: Array<[string, number, number, number, number]> = [];
    const dead: Array<[string, number, number, number, number]> = [];
    for (const [id, p] of Object.entries(s.pose)) {
      const player = players[id];
      if (!player) continue;
      const row: [string, number, number, number, number] = [id, Math.round(p.x), Math.round(p.y), p.f, p.a];
      if (!player.isAlive) {
        if (!player.isBot) dead.push(row);
      } else if (!s.vent[id]) {
        // Someone in a vent is simply missing, not flagged as hidden.
        living.push(row);
      }
    }
    this.port.toAll({ type: 'DL_TICK', senderId: this.port.me(), payload: { t: now, p: living } });

    if (dead.length > 0 && this.tickNo % 2 === 0) {
      for (const [id] of dead) {
        this.port.toOne(id, { type: 'DL_GHOSTS', senderId: this.port.me(), payload: { t: now, p: dead } });
      }
    }
  }

  /** Notices people leaving for good, or coming back. True if that ended the game. */
  private recount(): boolean {
    const counts = this.taskCounts();
    const key = `${counts.tasksCompleted}/${counts.tasksTotal}`;
    if (key === this.lastCounts) return false;
    const first = this.lastCounts === '';
    this.lastCounts = key;
    if (first) return false;
    if (this.port.settle(counts)) return true;
    this.publish();
    return false;
  }

  /** Dead crew bots keep working, unseen, or their share would never be done. */
  private ghostBotWork(now: number): boolean {
    const s = this.state!;
    for (const p of Object.values(this.port.players())) {
      if (!p.isBot || p.isAlive || s.impostorIds.includes(p.id)) continue;
      const next = (s.tasks[p.id] ?? []).find(t => !(s.done[p.id] ?? []).includes(t));
      if (!next) continue;
      this.ghostWork[p.id] ??= now + 18_000 + Math.random() * 14_000;
      if (now < this.ghostWork[p.id]) continue;
      this.ghostWork[p.id] = now + 18_000 + Math.random() * 14_000;
      if (this.finishTask(p.id, next)) return true;
    }
    return false;
  }

  private pingScans(now: number) {
    const s = this.state!;
    for (const [id, until] of Object.entries(s.scanUntil)) {
      if (until <= now) { delete s.scanUntil[id]; continue; }
      if (now < (this.nextPing[id] ?? 0)) continue;
      this.nextPing[id] = now + 600;
      const me = s.pose[id];
      if (!me) continue;
      const blips: number[] = [];
      for (const [other, p] of Object.entries(s.pose)) {
        if (other === id || !this.isAlive(other)) continue;
        // It senses movement. Standing still beats it, vent or no vent.
        if (now - (this.movedAt[other] ?? 0) > 900) continue;
        if (Math.hypot(p.x - me.x, p.y - me.y) > SCAN_RADIUS) continue;
        blips.push(Math.round(p.x), Math.round(p.y));
      }
      this.port.toOne(id, { type: 'DL_SCAN', senderId: this.port.me(), payload: { blips } });
    }
  }

  private expireSabotage(): boolean {
    const s = this.state!;
    const kind = s.sabotage!.kind;
    s.sabotage = null;
    if (kind === 'reactor') {
      this.port.announce('The reactor went critical. Nobody made it in time.');
      this.publish();
      return this.port.settle({ ...this.taskCounts(), reactorBlown: true });
    }
    this.port.announce(kind === 'lights' ? 'The lights flicker back on.' : 'The doors unseal.');
    this.publish();
    return false;
  }

  // ── Movement ──────────────────────────────────────────────────────────────

  /** Puts someone somewhere on the host's say-so. */
  private place(id: string, x: number, y: number) {
    const s = this.state!;
    s.pose[id] = { x, y, f: s.pose[id]?.f ?? 90, a: 0 };
    s.seq[id] = (s.seq[id] ?? 0) + 1;
    this.stride[id] = { left: 120, at: Date.now() };
  }

  /** A bot's own step. Trusted, because the host is the one taking it. */
  setPose(id: string, x: number, y: number, f: number, a: 0 | 1 | 2) {
    const s = this.state!;
    const p = s.pose[id];
    if (!p || Math.hypot(p.x - x, p.y - y) > 1) this.movedAt[id] = Date.now();
    s.pose[id] = { x, y, f, a };
  }

  /** A player says they are here now. */
  onPosition(id: string, seq: number, x: number, y: number, f: number, a: number) {
    const s = this.state;
    if (!s || !this.port.roaming()) return;
    const player = this.port.players()[id];
    const last = s.pose[id];
    if (!player || !last || seq !== s.seq[id] || s.vent[id]) return;
    if (![x, y, f].every(Number.isFinite)) return;

    const now = Date.now();
    const speed = player.isAlive ? WALK_SPEED : GHOST_SPEED;
    const stride = this.stride[id] ?? { left: 120, at: now };
    // Room for a bad connection to catch up, but not enough to cross a room.
    stride.left = Math.min(420, stride.left + ((now - stride.at) / 1000) * speed * 1.2);
    stride.at = now;
    this.stride[id] = stride;

    const moved = Math.hypot(x - last.x, y - last.y);
    let ok = moved <= stride.left + 12;
    let cost = moved;
    if (ok && player.isAlive && moved > 1) {
      ok = canStand(this.geo, x, y, 9) && !this.crossesShutDoor(last.x, last.y, x, y);
      if (ok && !canWalkStraight(this.geo, last.x, last.y, x, y, 6)) {
        // Round a corner between two updates is fine if the walk was possible.
        cost = walkDistance(this.geo, last.x, last.y, x, y);
        ok = cost <= stride.left + 40;
      }
    }
    if (!ok) {
      s.seq[id] += 1;
      this.tell(id);
      return;
    }
    stride.left = Math.max(0, stride.left - cost);
    if (moved > 3) this.movedAt[id] = now;
    s.pose[id] = {
      x, y,
      f: Math.round(((f % 360) + 360) % 360),
      a: a === 1 || a === 2 ? a : 0,
    };
  }

  private crossesShutDoor(ax: number, ay: number, bx: number, by: number): boolean {
    return this.shut().some(d => {
      const vertical = d.h > d.w;
      const mid = vertical ? d.x + d.w / 2 : d.y + d.h / 2;
      const a = (vertical ? ax : ay) - mid;
      const b = (vertical ? bx : by) - mid;
      if (a === 0 || a * b >= 0) return false;
      const t = a / (a - b);
      const cross = vertical ? ay + (by - ay) * t : ax + (bx - ax) * t;
      const lo = vertical ? d.y : d.x;
      const hi = lo + (vertical ? d.h : d.w);
      return cross > lo - 10 && cross < hi + 10;
    });
  }

  // ── Actions ───────────────────────────────────────────────────────────────

  /** Everything a player can do besides walk. Returns whether it was allowed. */
  act(id: string, type: string, payload: Payload): boolean {
    const s = this.state;
    if (!s) return false;
    if (type === 'DL_HELLO') {
      // A client that has just opened the station and knows nothing yet.
      this.port.toOne(id, { type: 'DEADLOCK_STATE', senderId: this.port.me(), payload: this.publicState() });
      this.tell(id);
      return true;
    }
    if (!this.port.roaming() || !this.port.players()[id] || !s.pose[id]) return false;

    switch (type) {
      case 'DL_KILL': return this.kill(id, String(payload.targetId ?? ''));
      case 'DL_VENT': return this.useVent(id, payload.ventId ? String(payload.ventId) : null);
      case 'DL_TASK': return this.task(id, String(payload.id ?? ''));
      case 'DL_SABOTAGE':
        return this.sabotage(id, String(payload.kind ?? ''), payload.roomId ? String(payload.roomId) : null);
      case 'DL_FIX': return this.repair(id);
      case 'DL_MEETING': return this.meet(id, payload.bodyId ? String(payload.bodyId) : null);
      case 'DL_SCAN': return this.scan(id);
      default: return false;
    }
  }

  private kill(id: string, targetId: string): boolean {
    const s = this.state!;
    if (!this.isAlive(id) || !this.isImpostor(id) || s.vent[id]) return false;
    if (!this.isAlive(targetId) || this.isImpostor(targetId) || s.vent[targetId]) return false;
    const now = Date.now();
    if ((s.killReadyAt[id] ?? 0) > now) { this.tell(id); return false; }
    const target = s.pose[targetId];
    const from = s.pose[id];
    // A little more reach than the button shows, since both are still moving.
    if (!target || !this.near(id, target.x, target.y, KILL_RANGE + 45)) return false;
    if (!canSee(this.geo, from.x, from.y, target.x, target.y, this.shut())) return false;

    const { x, y } = target;
    s.killReadyAt[id] = now + (this.port.settings().deadlockKillCooldown ?? KILL_COOLDOWN_SECONDS) * 1000;
    s.bodies.push({ playerId: targetId, x, y, killerId: id, at: now });
    s.unreported.push(targetId);
    delete s.scanUntil[targetId];

    // Whoever was watching remembers it, before anything moves.
    this.bots.sawKill(id, targetId, x, y);

    this.port.killed(targetId, id);
    this.place(id, x, y);
    this.effect('kill', x, y);
    this.publish();
    this.tell(id);
    this.tell(targetId);
    this.port.settle(this.taskCounts());
    return true;
  }

  private useVent(id: string, ventId: string | null): boolean {
    const s = this.state!;
    if (!this.isAlive(id) || !this.isImpostor(id)) return false;
    const inside = s.vent[id];

    if (!inside) {
      const vent = this.map.vents.find(v => v.id === ventId);
      if (!vent || !this.near(id, vent.x, vent.y, VENT_RANGE + 30)) return false;
      this.bots.sawVent(id, vent.x, vent.y);
      s.vent[id] = vent.id;
      this.place(id, vent.x, vent.y);
      this.movedAt[id] = Date.now();
      this.effect('vent', vent.x, vent.y);
      this.tell(id);
      return true;
    }

    if (!ventId || ventId === inside) {
      delete s.vent[id];
      const p = s.pose[id];
      this.place(id, p.x, p.y);
      this.bots.sawVent(id, p.x, p.y);
      this.effect('vent', p.x, p.y);
      this.tell(id);
      return true;
    }

    const here = this.map.vents.find(v => v.id === inside);
    const next = this.map.vents.find(v => v.id === ventId);
    if (!here || !next || !here.links.includes(next.id)) return false;
    s.vent[id] = next.id;
    this.place(id, next.x, next.y);
    this.movedAt[id] = Date.now();
    this.tell(id);
    return true;
  }

  private task(id: string, consoleId: string): boolean {
    const s = this.state!;
    if (this.isImpostor(id)) return false;
    if (!(s.tasks[id] ?? []).includes(consoleId) || (s.done[id] ?? []).includes(consoleId)) return false;
    const c = getConsole(consoleId, this.map);
    if (!c || !this.near(id, c.x, c.y, USE_RANGE + 40)) return false;
    this.finishTask(id, consoleId);
    return true;
  }

  /** Returns true if that was the one that won it. */
  private finishTask(id: string, consoleId: string): boolean {
    const s = this.state!;
    s.done[id] = [...(s.done[id] ?? []), consoleId];
    this.publish();
    this.tell(id);
    return this.port.settle(this.taskCounts());
  }

  private sabotage(id: string, kind: string, roomId: string | null): boolean {
    const s = this.state!;
    // Dead impostors keep this one power, so being caught is not the end.
    if (!this.isImpostor(id) || s.sabotage) return false;
    if (kind !== 'lights' && kind !== 'doors' && kind !== 'reactor') return false;
    const now = Date.now();
    if ((s.sabotageReadyAt[id] ?? 0) > now) { this.tell(id); return false; }

    let sealed: string | null = null;
    if (kind === 'doors') {
      const here = s.pose[id];
      sealed = getStationRoom(roomId, this.map)?.id ?? placeAt(this.map, here.x, here.y).roomId;
      if (!sealed) return false;
    }

    const wait = (this.port.settings().deadlockSabotageCooldown ?? SABOTAGE_COOLDOWN_SECONDS) * 1000;
    // Shared, or two impostors could keep the station broken without a gap.
    for (const other of s.impostorIds) s.sabotageReadyAt[other] = now + wait;
    s.sabotage = { kind: kind as SabotageKind, roomId: sealed, endsAt: now + SABOTAGE_DURATIONS[kind as SabotageKind] * 1000 };

    this.port.announce(
      kind === 'lights' ? 'The lights went out. Someone reset the breakers in Engineering.'
        : kind === 'doors' ? `The doors to ${getStationRoom(sealed, this.map)?.name ?? 'a room'} slammed shut.`
        : 'REACTOR MELTDOWN. Someone get to the Reactor.'
    );
    this.publish();
    for (const other of s.impostorIds) this.tell(other);
    return true;
  }

  private repair(id: string): boolean {
    const s = this.state!;
    if (!this.isAlive(id) || this.isImpostor(id) || !s.sabotage || s.sabotage.kind === 'doors') return false;
    const point = this.map.repairs[s.sabotage.kind];
    if (!this.near(id, point.x, point.y, USE_RANGE + 40)) return false;
    const name = this.port.players()[id]?.name ?? 'Someone';
    const kind = s.sabotage.kind;
    s.sabotage = null;
    this.port.announce(kind === 'reactor' ? `${name} stabilised the reactor.` : `${name} got the lights back on.`);
    this.publish();
    return true;
  }

  private meet(id: string, bodyId: string | null): boolean {
    const s = this.state!;
    if (!this.isAlive(id) || s.vent[id]) return false;

    let placeName = 'the Atrium';
    if (bodyId) {
      const body = s.bodies.find(b => b.playerId === bodyId);
      if (!body || !this.near(id, body.x, body.y, REPORT_RANGE + 40)) return false;
      const me = s.pose[id];
      if (!canSee(this.geo, me.x, me.y, body.x, body.y, this.shut())) return false;
      placeName = placeAt(this.map, body.x, body.y).name;
    } else {
      if (s.emergenciesUsed.includes(id) || s.buttonReadyAt > Date.now()) return false;
      // The button is dead during a meltdown, or it would be the easy way out.
      if (s.sabotage?.kind === 'reactor') return false;
      const [bx, by] = this.map.button;
      if (!this.near(id, bx, by, BUTTON_RANGE + 30)) return false;
      s.emergenciesUsed.push(id);
    }

    this.stop();
    this.bots.beforeMeeting(id, bodyId, placeName);
    s.bodies = [];
    s.unreported = [];
    s.sabotage = null;
    s.scanUntil = {};
    s.vent = {};
    this.port.meeting(id, bodyId, placeName);
    this.publish();
    this.publishPrivate();
    return true;
  }

  private scan(id: string): boolean {
    const s = this.state!;
    if (!this.isAlive(id) || this.isImpostor(id)) return false;
    const now = Date.now();
    if ((s.scanReadyAt[id] ?? 0) > now) { this.tell(id); return false; }
    s.scanUntil[id] = now + SCAN_SECONDS * 1000;
    s.scanReadyAt[id] = now + SCAN_COOLDOWN_SECONDS * 1000;
    this.nextPing[id] = 0;
    this.tell(id);
    return true;
  }
}
