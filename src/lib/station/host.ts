/**
 * The rules of the station. Runs only in the host's browser.
 *
 * Players move themselves and report where they are; everything that matters is
 * decided here from the host's own copy of the world. A client cannot walk
 * through a wall, kill from across a room, repair something it is not standing
 * at, or finish a task it was never given, because none of those are taken on
 * its word.
 */
import type { GameSettings, NetworkMessage, Player, SabotageKind, StationEffect } from '../types';
import {
  KILL_COOLDOWN_SECONDS, SABOTAGE_COOLDOWN_SECONDS, SABOTAGE_DURATIONS,
} from '../../modes/deadlock';
import type { StationDoor, StationMap } from '../../data/stationMaps';
import { getConsole, getStationMap, getStationRoom, meetingPlace, repairPlace, sayRoom } from '../../data/stationMaps';
import type { StationRole } from '../../data/stationRoles';
import { stationRole } from '../../data/stationRoles';
import type { StationGeometry } from './geometry';
import { canSee, canStand, canWalkStraight, films, getGeometry, placeAt, shutDoors } from './geometry';
import { walkDistance } from './nav';
import { StationBots } from './bots';
import type { Pose, StationEventKind, StationState } from './state';
import {
  BODY_RANGE, BUTTON_COOLDOWN_SECONDS, BUTTON_RANGE, createStationState, CREW_SIGHT, DARK_SIGHT,
  ENGINEER_VENT_COOLDOWN_SECONDS, ENGINEER_VENT_SECONDS, faceOf, GHOST_SPEED, IMPOSTOR_SIGHT,
  KILL_RANGE, maskOf, REPORT_RANGE, SCAN_RADIUS, SHIELD_BREAK_SECONDS, SHOT_RANGE, TICK_HZ,
  TOUCH_RANGE, TRACK_MS, USE_RANGE, VENT_RANGE, WALK_SPEED,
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
  /** To the host, if they are sitting this one out. Goes no further than this browser. */
  toWatcher(message: NetworkMessage): void;
  /** Whether the host is sitting this one out. */
  watched(): boolean;
  /** Marks a player dead and tells them why, and who did it if anyone did. */
  killed(targetId: string, killerId: string | null, reason?: string): void;
  meeting(callerId: string, bodyId: string | null, placeName: string): void;
  /** Publishes the task counts and ends the game if somebody has won. */
  settle(counts: {
    tasksCompleted: number; tasksTotal: number; reactorBlown?: boolean; scavengerFed?: string;
  }): boolean;
  announce(text: string): void;
  remember(botId: string, text: string): void;
}

/** Enough to scroll back through a long game without weighing down the host's saved state. */
const LOG_KEPT = 160;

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
  private nextTrack: Record<string, number> = {};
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
    // A copy saved by an older version of the game may be missing whole fields.
    this.state = { ...createStationState([], {}, {}), ...state };
    if (!state.roles) {
      this.state.roles = Object.fromEntries(Object.keys(state.tasks).map(id =>
        [id, state.impostorIds.includes(id) ? 'station_impostor' : 'station_crew']));
    }
    this.map = getStationMap(state.mapId);
    this.geo = getGeometry(this.map);
    this.stride = {};
    this.movedAt = {};
    this.nextPing = {};
    this.nextTrack = {};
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
    this.dropAbilities(s);
    for (const id of Object.keys(s.used)) {
      if (this.roleOf(id).ability?.uses?.per !== 'game') s.used[id] = 0;
    }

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
    for (const id of everyone) {
      if (this.roleOf(id).id === 'station_sheriff') s.killReadyAt[id] = now + 20_000;
    }
    s.buttonReadyAt = now + BUTTON_COOLDOWN_SECONDS * 1000;
    this.record('round', null, `Round ${s.rounds} begins`);

    this.bots.beginRound();
    this.publish();
    this.publishPrivate();
    this.run();
  }

  /** Everything that ends with the round, or with a meeting. */
  private dropAbilities(s: StationState) {
    s.vent = {};
    s.ventUntil = {};
    s.atCams = [];
    s.abilityUntil = {};
    s.shields = {};
    s.tags = {};
    s.disguises = {};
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
    const timers = [s.killReadyAt, s.sabotageReadyAt, s.abilityReadyAt, s.abilityUntil, s.ventReadyAt, s.ventUntil];
    for (const times of timers) {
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

  roleOf(id: string): StationRole {
    return stationRole(this.state?.roles[id]);
  }

  /** Whether a player's tasks are real. */
  works(id: string): boolean {
    return this.roleOf(id).side === 'crew';
  }

  /** Who somebody appears to be. */
  faceOf(id: string): string {
    return this.state?.disguises[id] ?? id;
  }

  /** Who is really behind an id a client has sent. */
  private unmask(shown: string): string {
    const face = faceOf(shown);
    if (face === shown) return shown;
    const disguises = this.state?.disguises ?? {};
    return Object.keys(disguises).find(id => disguises[id] === face) ?? face;
  }

  usesLeft(id: string): number | null {
    const role = this.roleOf(id);
    const most = role.id === 'station_sheriff' ? 1 : role.ability?.uses?.count;
    return most === undefined ? null : Math.max(0, most - (this.state?.used[id] ?? 0));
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
    return p ? placeAt(this.map, p.x, p.y).name : meetingPlace(this.map);
  }

  // ── The cameras ───────────────────────────────────────────────────────────

  /** Whether the cameras are running: somebody is at them, and there is power. */
  camsLive(): boolean {
    const s = this.state;
    return !!s && s.atCams.length > 0 && s.sabotage?.kind !== 'lights';
  }

  /** Whether a spot is being watched right now, by whoever is at the cameras. */
  filmed(x: number, y: number): boolean {
    if (!this.camsLive()) return false;
    const shut = this.shut();
    return this.map.cameras.some(c => films(this.geo, c, x, y, shut));
  }

  /** Can one player see a spot on the screens in front of them? */
  watches(id: string, x: number, y: number): boolean {
    return !!this.state?.atCams.includes(id) && this.filmed(x, y);
  }

  /** Whoever got up, was killed or dropped out is not watching any more. */
  private checkCams() {
    const s = this.state!;
    if (s.atCams.length === 0) return;
    const players = this.port.players();
    const { x, y } = this.map.monitor;
    const still = s.atCams.filter(id => {
      const p = players[id];
      return p?.isAlive && !s.vent[id] && this.near(id, x, y, USE_RANGE + 40)
        && (p.isBot ? this.bots.atCams(id) : p.isOnline !== false);
    });
    if (still.length === s.atCams.length) return;
    s.atCams = still;
    this.publish();
  }

  private sitAtCams(id: string, on: boolean): boolean {
    const s = this.state!;
    const already = s.atCams.includes(id);
    if (!on) {
      if (already) {
        s.atCams = s.atCams.filter(i => i !== id);
        this.publish();
      }
      return true;
    }
    const { x, y } = this.map.monitor;
    if (!this.isAlive(id) || s.vent[id] || !this.near(id, x, y, USE_RANGE + 40)) return false;
    if (already) return true;
    s.atCams.push(id);
    this.record('cams', id, `${this.nameOf(id)} sat down at the cameras`);
    this.publish();
    return true;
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
      if (!this.works(id)) continue;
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
      camsLive: this.camsLive(),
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
    const mates = s.impostorIds.includes(id) ? s.impostorIds.filter(i => i !== id) : [];
    return {
      seq: s.seq[id] ?? 0,
      x: Math.round(pose?.x ?? this.map.button[0]),
      y: Math.round(pose?.y ?? this.map.button[1] + 125),
      vent: s.vent[id] ?? null,
      tasks: s.tasks[id] ?? [],
      done: s.done[id] ?? [],
      teammates: [...mates, ...mates.filter(i => s.disguises[i]).map(i => maskOf(s.disguises[i]))],
      killIn: left(s.killReadyAt[id]),
      sabotageIn: left(s.sabotageReadyAt[id]),
      abilityIn: left(s.abilityReadyAt[id]),
      abilityFor: left(s.abilityUntil[id]),
      abilityLeft: this.usesLeft(id),
      ventIn: left(s.ventReadyAt[id]),
      ventFor: left(s.ventUntil[id]),
      disguise: s.disguises[id] ?? null,
      tagged: s.tags[id]?.as ?? null,
      eaten: s.eaten[id] ?? 0,
      appetite: s.appetite,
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

  /** Writes down what really happened, if anybody is there to read it. */
  private record(kind: StationEventKind, who: string | null, text: string) {
    if (!this.port.watched()) return;
    const { log } = this.state!;
    log.push({ n: (log[log.length - 1]?.n ?? 0) + 1, at: Date.now(), kind, who, text });
    if (log.length > LOG_KEPT) log.shift();
  }

  /** How a vote ended, for the log. */
  voted(id: string | null) {
    if (this.state) this.record('vote', id, id ? `${this.nameOf(id)} was ejected` : 'Nobody was ejected');
  }

  /** What somebody is up to right now. */
  doing(id: string): string {
    const s = this.state;
    const p = s?.pose[id];
    if (!s || !p) return '';
    if (!this.isAlive(id)) {
      const left = (s.tasks[id] ?? []).length - (s.done[id] ?? []).length;
      return this.works(id) && left > 0 ? 'Dead, still working' : 'Dead';
    }
    if (s.vent[id]) return 'Inside a vent';
    if (p.a === 3) return 'Playing dead';
    if (s.atCams.includes(id)) return s.sabotage?.kind === 'lights' ? 'Staring at dead screens' : 'Watching the cameras';
    const plan = this.bots.doing(id);
    if (plan) return plan;
    if (p.a === 2) {
      const consoles = [...this.map.consoles, ...Object.values(this.map.repairs)];
      const at = consoles.find(c => Math.hypot(c.x - p.x, c.y - p.y) < USE_RANGE);
      return at ? `At a console: ${at.name}` : 'At a console';
    }
    return p.a === 1 ? 'Walking' : 'Standing still';
  }

  /** Shows something happening to whoever could see it, or to just the people named. */
  private effect(kind: StationEffect, x: number, y: number, only?: ReadonlyArray<string>) {
    this.port.toWatcher({
      type: 'DL_FX', senderId: this.port.me(), payload: { kind, x: Math.round(x), y: Math.round(y) },
    });
    for (const p of Object.values(this.port.players())) {
      if (p.isBot || (only ? !only.includes(p.id) : p.isAlive && !this.sees(p.id, x, y) && !this.watches(p.id, x, y))) continue;
      this.port.toOne(p.id, {
        type: 'DL_FX', senderId: this.port.me(),
        payload: { kind, x: Math.round(x), y: Math.round(y) },
      });
    }
  }

  /** Something one player gets to know and nobody else does. */
  private whisper(id: string, text: string) {
    this.port.toOne(id, { type: 'DL_NOTE', senderId: this.port.me(), payload: { text } });
    if (this.port.players()[id]?.isBot) this.port.remember(id, text);
  }

  private nameOf(id: string): string {
    return this.port.players()[id]?.name ?? 'Someone';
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
    this.runAbilities(now);
    this.checkCams();

    const players = this.port.players();
    const living: Array<[string, number, number, number, number]> = [];
    /** The same without the lies: nobody in disguise, nobody hidden. */
    const truth: Array<[string, number, number, number, number]> = [];
    const dead: Array<[string, number, number, number, number]> = [];
    for (const [id, p] of Object.entries(s.pose)) {
      const player = players[id];
      if (!player) continue;
      const shown = s.disguises[id] && player.isAlive ? maskOf(s.disguises[id]) : id;
      const row: [string, number, number, number, number] = [shown, Math.round(p.x), Math.round(p.y), p.f, p.a];
      if (!player.isAlive) {
        if (!player.isBot) dead.push(row);
        continue;
      }
      truth.push([id, row[1], row[2], row[3], row[4]]);
      // Someone in a vent is simply missing, not flagged as hidden.
      if (!s.vent[id]) living.push(row);
    }
    this.port.toAll({ type: 'DL_TICK', senderId: this.port.me(), payload: { t: now, p: living } });
    this.port.toWatcher({ type: 'DL_TICK', senderId: this.port.me(), payload: { t: now, p: truth } });
    this.port.toWatcher({ type: 'DL_GHOSTS', senderId: this.port.me(), payload: { t: now, p: dead } });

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
      if (!p.isBot || p.isAlive || !this.works(p.id)) continue;
      const next = (s.tasks[p.id] ?? []).find(t => !(s.done[p.id] ?? []).includes(t));
      if (!next) continue;
      this.ghostWork[p.id] ??= now + 18_000 + Math.random() * 14_000;
      if (now < this.ghostWork[p.id]) continue;
      this.ghostWork[p.id] = now + 18_000 + Math.random() * 14_000;
      if (this.finishTask(p.id, next)) return true;
    }
    return false;
  }

  /** Everything that carries on by itself once somebody has started it. */
  private runAbilities(now: number) {
    const s = this.state!;
    for (const [id, until] of Object.entries(s.abilityUntil)) {
      if (until <= now) {
        delete s.abilityUntil[id];
        if (s.disguises[id]) this.unmasked(id);
      } else if (this.roleOf(id).ability?.id === 'scan') {
        this.pingScan(id, now);
      }
    }
    for (const [id, until] of Object.entries(s.ventUntil)) {
      if (until <= now && s.vent[id]) this.leaveVent(id);
    }
    for (const [id, tag] of Object.entries(s.tags)) {
      if (now < (this.nextTrack[id] ?? 0)) continue;
      this.nextTrack[id] = now + TRACK_MS;
      const p = s.pose[tag.id];
      if (!this.isAlive(id) || !p) { delete s.tags[id]; continue; }
      if (!this.isAlive(tag.id)) {
        // The dead have no pulse to follow, and that is news in itself.
        delete s.tags[id];
        const where = placeAt(this.map, p.x, p.y).name;
        this.whisper(id, `The signal from ${this.nameOf(tag.as)} went dead in ${where}.`);
        this.tell(id);
        continue;
      }
      this.bots.sawTag(id, tag.as, p.x, p.y, !!s.vent[tag.id]);
      this.port.toOne(id, {
        type: 'DL_TRACK', senderId: this.port.me(), payload: { x: Math.round(p.x), y: Math.round(p.y) },
      });
    }
  }

  private pingScan(id: string, now: number) {
    const s = this.state!;
    const me = s.pose[id];
    if (!me || now < (this.nextPing[id] ?? 0)) return;
    this.nextPing[id] = now + 600;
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

  private expireSabotage(): boolean {
    const s = this.state!;
    const kind = s.sabotage!.kind;
    s.sabotage = null;
    if (kind === 'reactor') {
      this.port.announce('The reactor went critical. Nobody made it in time.');
      this.record('sabotage', null, 'The reactor went critical');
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
  setPose(id: string, x: number, y: number, f: number, a: Pose['a']) {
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
      a: a === 1 || a === 2 || (a === 3 && this.roleOf(id).ability?.id === 'playdead') ? a : 0,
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
      // A client that has just opened the station and knows nothing yet. Nothing
      // is open on its screen either, the cameras included.
      this.sitAtCams(id, false);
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
      case 'DL_CAMS': return this.sitAtCams(id, payload.on === true);
      case 'DL_MEETING': return this.meet(id, payload.bodyId ? String(payload.bodyId) : null);
      case 'DL_ABILITY': return this.ability(id, payload.targetId ? String(payload.targetId) : null);
      default: return false;
    }
  }

  private kill(id: string, shownId: string): boolean {
    const s = this.state!;
    const role = this.roleOf(id);
    const gun = role.id === 'station_sheriff';
    const targetId = this.unmask(shownId);
    if (!role.canKill || !this.isAlive(id) || s.vent[id] || targetId === id) return false;
    if (!this.isAlive(targetId) || s.vent[targetId]) return false;
    if (!gun && this.isImpostor(targetId)) return false;
    const now = Date.now();
    if ((s.killReadyAt[id] ?? 0) > now || this.usesLeft(id) === 0) { this.tell(id); return false; }
    const target = s.pose[targetId];
    const from = s.pose[id];
    // A little more reach than the button shows, since both are still moving.
    if (!target || !this.near(id, target.x, target.y, (gun ? SHOT_RANGE : KILL_RANGE) + 45)) return false;
    if (!canSee(this.geo, from.x, from.y, target.x, target.y, this.shut())) return false;

    const { x, y } = target;
    if (gun) s.used[id] = (s.used[id] ?? 0) + 1;
    s.killReadyAt[id] = now + this.killWait();

    const medic = Object.keys(s.shields).find(m => s.shields[m] === targetId && this.isAlive(m));
    if (medic) {
      // Only the two people who know about the shield find out it was hit.
      delete s.shields[medic];
      s.killReadyAt[id] = now + SHIELD_BREAK_SECONDS * 1000;
      this.effect('shield', x, y, [id, medic]);
      this.record('saved', id, `${this.nameOf(id)} went for ${this.nameOf(targetId)}, but ${this.nameOf(medic)}'s shield held`);
      this.whisper(id, `${this.nameOf(faceOf(shownId))} was shielded by a Medic.`);
      this.whisper(medic, `Your shield just stopped an attack on ${this.nameOf(targetId)}.`);
      this.bots.sawAttack(medic, targetId);
      this.tell(id);
      this.tell(medic);
      return true;
    }

    // Whoever was watching remembers it, before anything moves.
    this.bots.sawKill(id, targetId, x, y);
    this.effect(gun ? 'shot' : 'kill', x, y);

    const misfire = gun && this.works(targetId);
    const victim = misfire ? id : targetId;
    const at = s.pose[victim];
    s.bodies.push({ playerId: victim, x: at.x, y: at.y, killerId: id, at: now });
    s.unreported.push(victim);
    delete s.abilityUntil[victim];
    delete s.disguises[victim];
    this.record('kill', id, misfire
      ? `${this.nameOf(id)} shot ${this.nameOf(targetId)}, who was crew, and died for it`
      : `${this.nameOf(id)} ${gun ? 'shot' : 'killed'} ${this.nameOf(victim)} in ${placeAt(this.map, x, y).name}`);
    if (misfire) {
      this.port.killed(id, null, `You shot ${this.nameOf(faceOf(shownId))}, who was crew. It cost you your own life.`);
    } else {
      this.port.killed(victim, id);
      if (!gun) this.place(id, x, y);
    }
    this.publish();
    this.tell(id);
    this.tell(victim);
    this.port.settle(this.taskCounts());
    return true;
  }

  private killWait(): number {
    return (this.port.settings().deadlockKillCooldown ?? KILL_COOLDOWN_SECONDS) * 1000;
  }

  private useVent(id: string, ventId: string | null): boolean {
    const s = this.state!;
    const role = this.roleOf(id);
    if (!this.isAlive(id) || !role.canVent) return false;
    const inside = s.vent[id];
    const now = Date.now();
    const visitor = role.side !== 'impostor';

    if (!inside) {
      const vent = this.map.vents.find(v => v.id === ventId);
      if (!vent || !this.near(id, vent.x, vent.y, VENT_RANGE + 30)) return false;
      if ((s.ventReadyAt[id] ?? 0) > now) { this.tell(id); return false; }
      this.bots.sawVent(id, vent.x, vent.y);
      this.effect('vent', vent.x, vent.y);
      s.vent[id] = vent.id;
      if (visitor) s.ventUntil[id] = now + ENGINEER_VENT_SECONDS * 1000;
      this.place(id, vent.x, vent.y);
      this.record('vent', id, `${this.nameOf(id)} got into a vent in ${this.placeOf(id)}`);
      this.movedAt[id] = now;
      this.tell(id);
      return true;
    }

    if (!ventId || ventId === inside) {
      this.leaveVent(id);
      return true;
    }

    const here = this.map.vents.find(v => v.id === inside);
    const next = this.map.vents.find(v => v.id === ventId);
    if (!here || !next || !here.links.includes(next.id)) return false;
    s.vent[id] = next.id;
    this.place(id, next.x, next.y);
    this.movedAt[id] = now;
    this.tell(id);
    return true;
  }

  private leaveVent(id: string) {
    const s = this.state!;
    delete s.vent[id];
    delete s.ventUntil[id];
    if (this.roleOf(id).side !== 'impostor') {
      s.ventReadyAt[id] = Date.now() + ENGINEER_VENT_COOLDOWN_SECONDS * 1000;
    }
    const p = s.pose[id];
    this.place(id, p.x, p.y);
    this.record('vent', id, `${this.nameOf(id)} climbed out of a vent in ${this.placeOf(id)}`);
    this.bots.sawVent(id, p.x, p.y);
    this.effect('vent', p.x, p.y);
    this.tell(id);
  }

  // ── What makes each role different ────────────────────────────────────────

  /** The F key. What it does depends on who is pressing it. */
  private ability(id: string, shownId: string | null): boolean {
    const s = this.state!;
    const { ability } = this.roleOf(id);
    if (!ability || !this.isAlive(id)) return false;
    const now = Date.now();
    if ((s.abilityReadyAt[id] ?? 0) > now || this.usesLeft(id) === 0) { this.tell(id); return false; }

    const target = shownId ? this.unmask(shownId) : null;
    if (!this.perform(id, ability.id, target, shownId ? faceOf(shownId) : null, now)) return false;

    // Eating the last body can end the game, and there is nothing to tell then.
    if (!this.port.roaming()) return true;
    if (ability.uses) s.used[id] = (s.used[id] ?? 0) + 1;
    const lasts = (ability.lasts ?? 0) * 1000;
    if (lasts) s.abilityUntil[id] = now + lasts;
    s.abilityReadyAt[id] = now + ability.cooldown * 1000 + (ability.id === 'disguise' ? lasts : 0);
    for (const other of ability.id === 'disguise' ? s.impostorIds : [id]) this.tell(other);
    return true;
  }

  private perform(id: string, what: string, target: string | null, face: string | null, now: number): boolean {
    const s = this.state!;
    const me = s.pose[id];
    switch (what) {
      case 'scan':
        this.nextPing[id] = 0;
        this.record('ability', id, `${this.nameOf(id)} started scanning`);
        return true;

      case 'override': {
        if (!s.sabotage) return false;
        const { kind } = s.sabotage;
        s.sabotage = null;
        this.record('fix', id, `${this.nameOf(id)} fixed the ${kind} remotely`);
        // Says it was done, not by whom. That is the Engineer's to tell.
        this.port.announce(
          kind === 'reactor' ? 'The Engineer stabilised the reactor remotely.'
            : kind === 'lights' ? 'The Engineer got the lights back on remotely.'
            : 'The Engineer forced the doors open.'
        );
        this.publish();
        return true;
      }

      case 'shield':
      case 'tag': {
        if (!target || target === id || !this.isAlive(target) || s.vent[target]) return false;
        const p = s.pose[target];
        if (!p || !this.near(id, p.x, p.y, TOUCH_RANGE + 45)) return false;
        if (!canSee(this.geo, me.x, me.y, p.x, p.y, this.shut())) return false;
        const name = this.nameOf(face ?? target);
        if (what === 'shield') {
          s.shields[id] = target;
          this.record('ability', id, `${this.nameOf(id)} shielded ${this.nameOf(target)}`);
          this.effect('shield', p.x, p.y, [id]);
          this.whisper(id, `${name} is shielded until the next meeting.`);
        } else {
          s.tags[id] = { id: target, as: face ?? target };
          this.record('ability', id, `${this.nameOf(id)} tagged ${this.nameOf(target)}`);
          this.nextTrack[id] = 0;
          this.whisper(id, `You tagged ${name}. Follow the arrow.`);
        }
        return true;
      }

      case 'eat':
      case 'clean': {
        const body = s.bodies.find(b => b.playerId === target);
        if (!body || s.vent[id] || !this.near(id, body.x, body.y, BODY_RANGE + 40)) return false;
        if (!canSee(this.geo, me.x, me.y, body.x, body.y, this.shut())) return false;
        this.bots.sawBodyGo(id, body.playerId, body.x, body.y);
        s.bodies = s.bodies.filter(b => b !== body);
        this.record('ability', id,
          `${this.nameOf(id)} ${what === 'eat' ? 'ate' : 'got rid of'} ${this.nameOf(body.playerId)}'s body`);
        this.effect('gone', body.x, body.y);
        this.publish();
        if (what === 'clean') {
          s.killReadyAt[id] = Math.max(s.killReadyAt[id] ?? 0, now + this.killWait());
        } else {
          s.eaten[id] = (s.eaten[id] ?? 0) + 1;
          if (s.eaten[id] >= s.appetite) this.port.settle({ ...this.taskCounts(), scavengerFed: id });
        }
        return true;
      }

      case 'disguise': {
        // Anyone the living still believe is alive will do.
        const player = target ? this.port.players()[target] : null;
        if (!player || target === id || (!player.isAlive && !s.unreported.includes(player.id))) return false;
        s.disguises[id] = player.id;
        this.record('ability', id, `${this.nameOf(id)} turned into ${player.name}`);
        this.bots.sawMorph(id, player.id, me.x, me.y);
        if (!s.vent[id]) this.effect('morph', me.x, me.y);
        return true;
      }

      default:
        // Playing dead is only a pose, and arrives as one.
        return false;
    }
  }

  private unmasked(id: string) {
    const s = this.state!;
    const p = s.pose[id];
    const was = s.disguises[id];
    delete s.disguises[id];
    this.record('ability', id, `${this.nameOf(id)} turned back`);
    this.bots.sawMorph(id, was, p.x, p.y);
    if (!s.vent[id]) this.effect('morph', p.x, p.y);
    for (const other of s.impostorIds) this.tell(other);
  }

  private task(id: string, consoleId: string): boolean {
    const s = this.state!;
    if (!this.works(id)) return false;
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
    const c = getConsole(consoleId, this.map);
    this.record('task', id,
      `${this.nameOf(id)}${this.isAlive(id) ? '' : "'s ghost"} finished a task: ${c?.name ?? 'something'}`);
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
    this.record('sabotage', id, `${this.nameOf(id)} ${
      kind === 'lights' ? 'cut the lights'
        : kind === 'doors' ? `sealed ${sayRoom(getStationRoom(sealed, this.map))}`
        : 'set off a meltdown'}`);
    s.sabotage = { kind: kind as SabotageKind, roomId: sealed, endsAt: now + SABOTAGE_DURATIONS[kind as SabotageKind] * 1000 };

    this.port.announce(
      kind === 'lights' ? `The lights went out. Someone reset the breakers in ${repairPlace(this.map, 'lights')}.`
        : kind === 'doors' ? `The doors to ${sayRoom(getStationRoom(sealed, this.map))} slammed shut.`
        : `REACTOR MELTDOWN. Someone get to ${repairPlace(this.map, 'reactor')}.`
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
    const name = this.nameOf(this.faceOf(id));
    const kind = s.sabotage.kind;
    s.sabotage = null;
    this.port.announce(kind === 'reactor' ? `${name} stabilised the reactor.` : `${name} got the lights back on.`);
    this.record('fix', id, `${this.nameOf(id)} ${kind === 'reactor' ? 'stabilised the reactor' : 'got the lights back on'}`);
    this.publish();
    return true;
  }

  private meet(id: string, bodyId: string | null): boolean {
    const s = this.state!;
    if (!this.isAlive(id) || s.vent[id]) return false;

    let placeName = meetingPlace(this.map);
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

    const found = s.bodies.find(b => b.playerId === bodyId);
    this.record('meeting', id, bodyId
      ? `${this.nameOf(id)} reported ${this.nameOf(bodyId)}'s body in ${placeName}`
      : `${this.nameOf(id)} pressed the emergency button`);
    this.stop();
    this.bots.beforeMeeting(id, bodyId, placeName);
    s.bodies = [];
    s.unreported = [];
    s.sabotage = null;
    this.dropAbilities(s);
    this.port.meeting(id, bodyId, placeName);
    this.publish();
    this.publishPrivate();
    if (found && this.roleOf(id).id === 'station_medic') {
      const ago = Math.max(5, Math.round((Date.now() - found.at) / 5000) * 5);
      this.whisper(id, `${this.nameOf(found.playerId)} had been dead for about ${ago} seconds when you got there.`);
    }
    return true;
  }
}
