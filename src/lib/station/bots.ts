/**
 * Bots that live on the station.
 *
 * They get no shortcuts. A bot knows what it has personally seen, with the same
 * sight range and the same walls as a player in its seat, and it walks where it
 * goes. What it sees is written down, so when a meeting is called it can say
 * where it was, who it passed, and who was last with the victim. That record is
 * also what it votes on.
 */
import type { StationHost } from './host';
import { canSee, placeAt, slide } from './geometry';
import { findPath } from './nav';
import { getConsole, getStationRoom, sayRoom } from '../../data/stationMaps';
import { chanceOf } from '../../data/stationRoles';
import {
  BODY_RANGE, BUTTON_RANGE, KILL_RANGE, REPORT_RANGE, SHOT_RANGE, TOUCH_RANGE, VENT_RANGE, WALK_SPEED,
} from './state';

type Spot = { x: number; y: number };

type Goal =
  | { kind: 'task'; id: string }
  | { kind: 'fake'; id: string }
  | { kind: 'fix' }
  | { kind: 'body'; id: string }
  | { kind: 'eat'; id: string }
  | { kind: 'lie' }
  | { kind: 'button' }
  | { kind: 'cams' }
  | { kind: 'roam' }
  | { kind: 'hunt'; id: string; until: number }
  | { kind: 'vent'; id: string };

/** Something seen that settles an argument. */
type Deed = 'kill' | 'vent' | 'morph' | 'gone';

interface Sighting {
  at: number;
  place: string;
  with: string[];
  /** On a screen, not in person. */
  cam: boolean;
}

interface Brain {
  goal: Goal | null;
  path: Spot[];
  /** Doing something, or just standing about, until then. */
  waitUntil: number;
  /** What to do once the wait is over. */
  after: (() => void) | null;
  nextLook: number;
  nextRepath: number;
  stuckFor: number;
  seen: Record<string, Sighting>;
  /** Places visited this round, newest last. */
  trail: Array<{ place: string; doing: string | null }>;
  /** Things it watched happen. Not opinions. */
  witnessed: Array<{ who: string; what: Deed; victim: string | null; place: string; cam: boolean }>;
  /** A body it saw, in case the body is not there later. */
  corpse: { id: string; place: string } | null;
  /** Who it found lying on the floor, very much alive. */
  actors: string[];
  /** For a Medic: whoever its shield saved. */
  saved: string[];
  /** For a Tracker: who it tagged and where they went. */
  tail: { who: string; places: string[]; vented: boolean } | null;
  /** For a Sheriff: who it shot and lived to talk about. */
  shot: string | null;
  /** For an Engineer: whether it used the vents this round. */
  crawled: boolean;
  lyingUntil: number;
  /** Kept between rounds, fading. */
  suspicion: Record<string, number>;
  kills: Array<{ victim: string; place: string; at: number }>;
  bodyNoticedAt: number;
  ventUntil: number;
  mood: number;
  /** Lines ready to say in the coming meeting, best first. */
  lines: string[];
}

const BOT_SPEED = WALK_SPEED * 0.93;
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const pick = <T,>(xs: ReadonlyArray<T>): T => xs[Math.floor(Math.random() * xs.length)];

export class StationBots {
  private brains: Record<string, Brain> = {};
  private responders: string[] = [];
  private respondingTo = '';
  /**
   * How outnumbered the impostors are: 0 at four crew each, 1 from seven up.
   *
   * Every extra crew bot brings tasks but also hands to do them, while an
   * impostor kills no faster. So a big crew takes its time, and an impostor in a
   * small one is more patient. Without it a table of eight was a walkover for
   * the crew and a table of five one for the impostor.
   */
  private crowding = 1;

  constructor(private readonly host: StationHost) {}

  reset() {
    this.brains = {};
  }

  private fresh(old?: Brain): Brain {
    const suspicion: Record<string, number> = {};
    for (const [id, v] of Object.entries(old?.suspicion ?? {})) suspicion[id] = v >= 90 ? v : v * 0.6;
    return {
      goal: null, path: [], waitUntil: 0, after: null, nextLook: 0, nextRepath: 0, stuckFor: 0,
      seen: {}, trail: [], witnessed: [], suspicion, kills: [], bodyNoticedAt: 0, ventUntil: 0,
      corpse: null, actors: [], saved: [], tail: null, shot: null, crawled: false, lyingUntil: 0,
      mood: Math.random(), lines: [],
    };
  }

  beginRound(resuming = false) {
    const now = Date.now();
    const everyone = Object.values(this.host.port.players());
    const impostors = Math.max(1, this.host.state?.impostorIds.length ?? 1);
    this.crowding = Math.min(1, Math.max(0, ((everyone.length - impostors) / impostors - 4) / 3));
    for (const p of everyone) {
      if (!p.isBot || !p.isAlive) continue;
      const brain = this.fresh(this.brains[p.id]);
      // Nobody bolts off the instant the round starts.
      brain.waitUntil = now + (resuming ? 200 : rand(700, 3200));
      this.brains[p.id] = brain;
    }
    this.respondingTo = '';
  }

  private living(): string[] {
    return Object.values(this.host.port.players()).filter(p => p.isAlive).map(p => p.id);
  }

  private name(id: string): string {
    return this.host.port.players()[id]?.name ?? 'someone';
  }

  // ── For whoever is watching ───────────────────────────────────────────────

  /** What a bot has in mind, in a few words. Null for anyone who is not one. */
  doing(id: string): string | null {
    const b = this.brains[id];
    const { host } = this;
    if (!b || !host.port.players()[id]?.isBot) return null;
    const { goal } = b;
    const there = b.path.length === 0;
    const end = b.path[b.path.length - 1];
    switch (goal?.kind) {
      case 'task':
      case 'fake': {
        const name = getConsole(goal.id, host.map)?.name ?? 'a console';
        if (goal.kind === 'task') return there ? `Working: ${name}` : `Off to do a task: ${name}`;
        return there ? `Pretending to work: ${name}` : `Off to pretend: ${name}`;
      }
      case 'fix': {
        const what = host.state?.sabotage?.kind === 'reactor' ? 'the reactor' : 'the lights';
        return there ? `Fixing ${what}` : `Running to fix ${what}`;
      }
      case 'body': return `Going to report ${this.name(goal.id)}'s body`;
      case 'eat': return `Going to eat ${this.name(goal.id)}'s body`;
      case 'lie': return 'Looking for a spot to play dead';
      case 'button': return 'Heading for the emergency button';
      case 'cams': return 'Going to look at the cameras';
      case 'hunt': return `Hunting ${this.name(goal.id)}`;
      case 'vent': return 'Making for a vent';
      case 'roam': return end ? `Walking to ${placeAt(host.map, end.x, end.y).name}` : 'Wandering';
      default:
        return b.bodyNoticedAt && b.corpse ? `Staring at ${this.name(b.corpse.id)}'s body` : 'Looking around';
    }
  }

  /** Whether it is still sitting at the screens. */
  atCams(id: string): boolean {
    const b = this.brains[id];
    return b?.goal?.kind === 'cams' && b.path.length === 0;
  }

  /** The way it means to walk from here. */
  route(id: string): ReadonlyArray<{ x: number; y: number }> {
    return this.brains[id]?.path ?? [];
  }

  /** Who it trusts least, out of 100, if it has a reason to doubt anybody. Impostors know, so they do not wonder. */
  suspect(id: string): { id: string; doubt: number } | null {
    const b = this.brains[id];
    if (!b || this.host.isImpostor(id)) return null;
    const [top] = this.living()
      .filter(o => o !== id && (b.suspicion[o] ?? 0) >= 10)
      .sort((x, y) => b.suspicion[y] - b.suspicion[x]);
    return top ? { id: top, doubt: Math.round(b.suspicion[top]) } : null;
  }

  // ── Every tick ────────────────────────────────────────────────────────────

  step(dt: number, now: number) {
    const { host } = this;
    const s = host.state;
    if (!s) return;
    this.assignResponders();

    for (const p of Object.values(host.port.players())) {
      if (!p.isBot || !p.isAlive || !s.pose[p.id]) continue;
      const b = (this.brains[p.id] ??= this.fresh());

      if (s.vent[p.id]) { this.insideVent(p.id, b, now); continue; }

      if (now >= b.nextLook) {
        b.nextLook = now + 300 + Math.random() * 120;
        this.look(p.id, b, now);
        // Looking can end the round, by reporting or by killing.
        if (!host.port.roaming()) return;
      }

      if (now < b.waitUntil) { this.stand(p.id, b); continue; }
      if (b.after) {
        const done = b.after;
        b.after = null;
        done();
        if (!host.port.roaming()) return;
        continue;
      }
      if (!b.goal) this.choose(p.id, b, now);
      this.walk(p.id, b, dt, now);
      if (!host.port.roaming()) return;
    }
  }

  private stand(id: string, b: Brain) {
    const p = this.host.state!.pose[id];
    const busy = b.goal && ['task', 'fake', 'fix', 'cams'].includes(b.goal.kind) && b.path.length === 0;
    const lying = b.lyingUntil > Date.now();
    this.host.setPose(id, p.x, p.y, busy ? 270 : p.f, lying ? 3 : busy ? 2 : 0);
  }

  private walk(id: string, b: Brain, dt: number, now: number) {
    const p = this.host.state!.pose[id];

    if (b.goal?.kind === 'hunt') {
      const prey = this.host.state!.pose[b.goal.id];
      if (!prey || now > b.goal.until || !this.host.isAlive(b.goal.id)) { b.goal = null; return; }
      if (now > b.nextRepath) {
        b.nextRepath = now + 450;
        b.path = findPath(this.host.geo, p.x, p.y, prey.x, prey.y);
      }
    }

    let left = BOT_SPEED * dt;
    let { x, y } = p;
    let face = p.f;
    const shut = this.host.shut();
    while (left > 0 && b.path.length > 0) {
      const next = b.path[0];
      const dx = next.x - x;
      const dy = next.y - y;
      const d = Math.hypot(dx, dy);
      if (d <= 3) { b.path.shift(); continue; }
      const step = Math.min(left, d);
      const to = slide(this.host.geo, { x, y }, (dx / d) * step, (dy / d) * step, shut);
      const got = Math.hypot(to.x - x, to.y - y);
      face = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360);
      x = to.x;
      y = to.y;
      left -= step;
      if (got < step * 0.3) {
        // A shut door, usually. Wait at it, and think again after a while.
        b.stuckFor += dt;
        if (b.stuckFor > 2.5) { b.stuckFor = 0; b.goal = null; b.path = []; }
        break;
      }
      b.stuckFor = 0;
    }
    const moved = Math.hypot(x - p.x, y - p.y) > 0.5;
    this.host.setPose(id, x, y, face, moved ? 1 : 0);

    const place = placeAt(this.host.map, x, y).name;
    if (b.trail[b.trail.length - 1]?.place !== place) {
      b.trail.push({ place, doing: null });
      if (b.trail.length > 12) b.trail.shift();
    }

    if (b.path.length === 0 && b.goal) this.arrive(id, b, now);
  }

  private go(id: string, b: Brain, goal: Goal, to: Spot) {
    const p = this.host.state!.pose[id];
    b.goal = goal;
    b.stuckFor = 0;
    b.path = findPath(this.host.geo, p.x, p.y, to.x, to.y);
    if (b.path.length === 0 && Math.hypot(p.x - to.x, p.y - to.y) > 60) {
      b.goal = null;
      b.waitUntil = Date.now() + 800;
    }
  }

  private idle(b: Brain, now: number, lo = 500, hi = 2600) {
    b.goal = null;
    b.path = [];
    b.waitUntil = now + rand(lo, hi);
  }

  private arrive(id: string, b: Brain, now: number) {
    const goal = b.goal!;
    const { host } = this;
    switch (goal.kind) {
      case 'task':
      case 'fake': {
        const last = b.trail[b.trail.length - 1];
        if (last) last.doing = getConsole(goal.id, host.map)?.name ?? null;
        b.waitUntil = now + rand(6500, 13000) * (1 + 0.35 * this.crowding);
        b.after = () => {
          if (goal.kind === 'task') host.act(id, 'DL_TASK', { id: goal.id });
          this.idle(b, Date.now(), 300, 2600 + 2200 * this.crowding);
        };
        return;
      }
      case 'fix':
        b.waitUntil = now + rand(2600, 5200);
        b.after = () => { host.act(id, 'DL_FIX', {}); this.idle(b, Date.now(), 300, 1200); };
        return;
      case 'body':
        if (!host.act(id, 'DL_MEETING', { bodyId: goal.id })) this.idle(b, now);
        return;
      case 'eat':
        host.act(id, 'DL_ABILITY', { targetId: goal.id });
        if (host.port.roaming()) this.idle(b, now, 200, 900);
        return;
      case 'lie':
        b.goal = null;
        b.lyingUntil = now + rand(8000, 16000);
        b.waitUntil = b.lyingUntil;
        return;
      case 'button':
        if (!host.act(id, 'DL_MEETING', { bodyId: null })) this.idle(b, now, 1500, 3000);
        return;
      case 'cams':
        if (!host.act(id, 'DL_CAMS', { on: true })) { this.idle(b, now); return; }
        if (b.trail.length > 0) b.trail[b.trail.length - 1].doing = 'the cameras';
        b.waitUntil = now + rand(9000, 17000);
        b.after = () => { host.act(id, 'DL_CAMS', { on: false }); this.idle(b, Date.now(), 300, 1500); };
        return;
      case 'vent': {
        if (this.crowd(id).length > 0 || this.onFilm(b, host.state!.pose[id]) || !host.act(id, 'DL_VENT', { ventId: goal.id })) { this.idle(b, now); return; }
        b.goal = null;
        b.ventUntil = now + rand(1200, 2600);
        return;
      }
      case 'roam':
        this.idle(b, now, 600, 3200);
        return;
      case 'hunt':
        // Reached where they were; the next repath carries on from here.
        return;
    }
  }

  // ── Deciding what to do ───────────────────────────────────────────────────

  private choose(id: string, b: Brain, now: number) {
    const { host } = this;
    const s = host.state!;
    const role = host.roleOf(id).id;
    if (host.isImpostor(id)) { this.scheme(id, b, now); return; }
    if (role === 'station_jester') { this.clown(id, b); return; }
    if (role === 'station_scavenger' && this.forage(id, b, now)) return;

    // Settle it now, if it is armed and knows who.
    if (role === 'station_sheriff' && host.usesLeft(id)! > 0) {
      const wanted = this.living().find(o => o !== id && (b.suspicion[host.faceOf(o)] ?? 0) >= 100
        && b.seen[host.faceOf(o)] && now - b.seen[host.faceOf(o)].at < 9000);
      if (wanted) {
        b.goal = { kind: 'hunt', id: wanted, until: now + 14_000 };
        b.nextRepath = 0;
        return;
      }
    }

    const sab = s.sabotage;
    if (sab && sab.kind !== 'doors' && this.responders.includes(id)) {
      const to = host.standAt(host.map.repairs[sab.kind].id)!;
      this.go(id, b, { kind: 'fix' }, { x: to.x + rand(-16, 16), y: to.y + rand(0, 8) });
      return;
    }

    // Seen on a screen, so it is still a walk away.
    const found = b.corpse && s.bodies.find(c => c.playerId === b.corpse!.id);
    if (found) {
      this.go(id, b, { kind: 'body', id: found.playerId }, { x: found.x, y: found.y });
      if (b.goal) return;
    }

    // It has seen something it cannot un-see and there is no body to report.
    const [bx, by] = host.map.button;
    const vanished = b.corpse && !s.bodies.some(c => c.playerId === b.corpse!.id);
    if ((b.witnessed.length > 0 || vanished) && !s.emergenciesUsed.includes(id) && s.buttonReadyAt < now + 6000
        && sab?.kind !== 'reactor') {
      const a = rand(0, Math.PI * 2);
      this.go(id, b, { kind: 'button' }, { x: bx + Math.cos(a) * (BUTTON_RANGE - 5), y: by + Math.sin(a) * 100 });
      return;
    }

    const todo = host.works(id) ? (s.tasks[id] ?? []).filter(t => !(s.done[id] ?? []).includes(t)) : [];
    if (!host.works(id) && Math.random() < 0.7) { this.pretend(id, b); return; }
    if (this.camsFree() && Math.random() < (todo.length > 0 ? 0.06 : 0.3)) { this.goToCams(id, b); return; }
    if (todo.length > 0 && Math.random() < 0.78 - 0.16 * this.crowding) {
      const p = s.pose[id];
      // Usually the nearest one, so routes look like routes.
      const byDistance = todo
        .map(t => ({ t, at: host.standAt(t)! }))
        .sort((a, c) => Math.hypot(a.at.x - p.x, a.at.y - p.y) - Math.hypot(c.at.x - p.x, c.at.y - p.y));
      const next = Math.random() < 0.7 ? byDistance[0] : pick(byDistance);
      this.go(id, b, { kind: 'task', id: next.t }, { x: next.at.x + rand(-14, 14), y: next.at.y + rand(0, 8) });
      return;
    }
    this.roam(id, b);
  }

  private roam(id: string, b: Brain) {
    const [x, y] = pick(this.host.map.rooms).centre;
    this.go(id, b, { kind: 'roam' }, { x: x + rand(-70, 70), y: y + rand(-40, 40) });
  }

  /** One pair of eyes is enough, and dead screens are no use to anybody. */
  private camsFree(): boolean {
    const s = this.host.state!;
    return s.atCams.length === 0 && s.sabotage?.kind !== 'lights'
      && !Object.values(this.brains).some(b => b.goal?.kind === 'cams');
  }

  private goToCams(id: string, b: Brain) {
    const { x, y } = this.host.map.monitor;
    this.go(id, b, { kind: 'cams' }, { x: x + rand(-14, 14), y: y + 32 + rand(0, 8) });
  }

  /** Impostors can see the light on a camera too. The odd one forgets to look up. */
  private onFilm(b: Brain, at: Spot): boolean {
    return b.mood > 0.12 && this.host.filmed(at.x, at.y);
  }

  /** Stands at a console with nothing to do there. */
  private pretend(id: string, b: Brain) {
    const c = pick(this.host.map.consoles);
    const at = this.host.standAt(c.id)!;
    this.go(id, b, { kind: 'fake', id: c.id }, { x: at.x + rand(-14, 14), y: at.y + rand(0, 8) });
  }

  /** A Jester wants to be noticed, by the wrong people, for the wrong reasons. */
  private clown(id: string, b: Brain) {
    const { host } = this;
    const s = host.state!;
    const roll = Math.random();
    if (roll < 0.3) {
      const [x, y] = pick(host.map.rooms).centre;
      this.go(id, b, { kind: 'lie' }, { x: x + rand(-90, 90), y: y + rand(-50, 50) });
      return;
    }
    const others = this.living().filter(o => o !== id && s.pose[o] && !s.vent[o]);
    if (roll < 0.65 && others.length > 0) {
      const p = s.pose[pick(others)];
      this.go(id, b, { kind: 'roam' }, { x: p.x + rand(-40, 40), y: p.y + rand(-20, 20) });
      if (b.goal) return;
    }
    this.pretend(id, b);
  }

  /** A Scavenger goes where the food is, though not suspiciously fast. */
  private forage(id: string, b: Brain, now: number): boolean {
    const s = this.host.state!;
    if ((s.abilityReadyAt[id] ?? 0) > now + 3000) return false;
    const p = s.pose[id];
    const meal = s.bodies
      .filter(c => now - c.at > 6000 + b.mood * 9000)
      .sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y))[0];
    if (!meal) return false;
    this.go(id, b, { kind: 'eat', id: meal.playerId }, { x: meal.x, y: meal.y });
    return !!b.goal;
  }

  /** An impostor between kills: look busy, break things, find someone alone. */
  private scheme(id: string, b: Brain, now: number) {
    const { host } = this;
    const s = host.state!;

    if (!s.sabotage && (s.sabotageReadyAt[id] ?? 0) <= now && Math.random() < 0.3) {
      const roll = Math.random();
      if (roll < 0.42) host.act(id, 'DL_SABOTAGE', { kind: 'lights', roomId: null });
      else if (roll < 0.78) host.act(id, 'DL_SABOTAGE', { kind: 'reactor', roomId: null });
      else host.act(id, 'DL_SABOTAGE', { kind: 'doors', roomId: pick(host.map.rooms).id });
    }

    const ready = (s.killReadyAt[id] ?? 0) <= now + 4000;
    if (ready && Math.random() < 0.6) {
      // Drift towards someone, without yet meaning to do anything about it.
      const prey = this.living().filter(o => !host.isImpostor(o) && s.pose[o]);
      if (prey.length > 0) {
        const p = s.pose[pick(prey)];
        const room = placeAt(host.map, p.x, p.y).roomId;
        const [cx, cy] = getStationRoom(room, host.map)?.centre ?? [p.x, p.y];
        this.go(id, b, { kind: 'roam' }, { x: cx + rand(-60, 60), y: cy + rand(-30, 30) });
        return;
      }
    }
    // As good a place as any to be found minding your own business.
    if (this.camsFree() && Math.random() < 0.06) { this.goToCams(id, b); return; }
    this.pretend(id, b);
  }

  /** The nearest few crew bots deal with a sabotage; the rest carry on. */
  private assignResponders() {
    const { host } = this;
    const s = host.state!;
    const sab = s.sabotage;
    const key = sab && sab.kind !== 'doors' ? `${sab.kind}:${sab.endsAt}` : '';
    if (key === this.respondingTo) return;
    this.respondingTo = key;
    this.responders = [];
    if (!sab || sab.kind === 'doors') return;

    const point = host.map.repairs[sab.kind];
    const players = host.port.players();
    this.responders = this.living()
      .filter(id => players[id].isBot && !host.isImpostor(id) && s.pose[id])
      .sort((a, b) =>
        Math.hypot(s.pose[a].x - point.x, s.pose[a].y - point.y) -
        Math.hypot(s.pose[b].x - point.x, s.pose[b].y - point.y))
      .slice(0, sab.kind === 'reactor' ? 3 : 2);
    const now = Date.now();
    for (const id of this.responders) {
      const b = this.brains[id];
      if (!b || b.goal?.kind === 'body') continue;
      b.after = null;
      this.idle(b, now, 400, 1600);
    }
  }

  // ── Seeing things ─────────────────────────────────────────────────────────

  /** Living people this bot can see, not counting itself. */
  private crowd(id: string): string[] {
    const s = this.host.state!;
    return this.living().filter(o =>
      o !== id && s.pose[o] && !s.vent[o] && this.host.sees(id, s.pose[o].x, s.pose[o].y));
  }

  private look(id: string, b: Brain, now: number) {
    const { host } = this;
    const s = host.state!;
    const visible = this.crowd(id);
    const onScreen = s.atCams.includes(id)
      ? this.living().filter(o => o !== id && !visible.includes(o) && s.pose[o] && !s.vent[o]
        && host.watches(id, s.pose[o].x, s.pose[o].y))
      : [];
    const everyone = [...visible, ...onScreen];
    for (const o of everyone) {
      const p = s.pose[o];
      // It remembers the face it saw, which is not always the right one.
      const face = host.faceOf(o);
      b.seen[face] = {
        at: now,
        place: placeAt(host.map, p.x, p.y).name,
        with: everyone.filter(q => q !== o && Math.hypot(s.pose[q].x - p.x, s.pose[q].y - p.y) < 230)
          .map(q => host.faceOf(q)),
        cam: onScreen.includes(o),
      };
      if (p.a === 3 && !b.actors.includes(face)) {
        b.actors.push(face);
        // Half of them smell a Jester. The other half are the reason Jesters win.
        if (b.mood < 0.5) this.doubt(b, face, 22);
      }
    }

    const body = s.bodies.find(c => host.sees(id, c.x, c.y) || host.watches(id, c.x, c.y));

    if (host.isImpostor(id)) {
      this.useAbility(id, b, visible, now);
      this.consider(id, b, visible, now);
      return;
    }
    this.useAbility(id, b, visible, now);
    if (!host.port.roaming() || !host.isAlive(id)) return;
    const role = host.roleOf(id).id;
    if (role === 'station_scavenger') return;
    if (role === 'station_jester') {
      // Not a word about it. Just stands there until somebody else walks in.
      if (body && !b.bodyNoticedAt) {
        b.bodyNoticedAt = now;
        b.after = null;
        this.go(id, b, { kind: 'roam' }, { x: body.x + rand(-60, 60), y: body.y + rand(-20, 30) });
      }
      return;
    }

    if (body && b.goal?.kind !== 'body') {
      if (!b.bodyNoticedAt) {
        b.bodyNoticedAt = now;
        b.corpse = { id: body.playerId, place: placeAt(host.map, body.x, body.y).name };
        b.after = null;
        b.path = [];
        b.goal = null;
        // The beat it takes to understand what you are looking at.
        b.waitUntil = now + rand(500, 1300);
        // Whoever is standing over a body has some explaining to do.
        for (const o of everyone) {
          if (Math.hypot(s.pose[o].x - body.x, s.pose[o].y - body.y) < 260) this.doubt(b, host.faceOf(o), 34);
        }
      } else if (now >= b.waitUntil) {
        this.go(id, b, { kind: 'body', id: body.playerId }, { x: body.x, y: body.y });
      }
    }
    if (b.goal?.kind === 'body') {
      const target = s.bodies.find(c => c.playerId === (b.goal as { id: string }).id);
      const p = s.pose[id];
      if (target && Math.hypot(target.x - p.x, target.y - p.y) < REPORT_RANGE) {
        host.act(id, 'DL_MEETING', { bodyId: target.playerId });
      }
    }
  }

  /** Whether this role's own trick is worth doing right now. */
  private useAbility(id: string, b: Brain, visible: string[], now: number) {
    const { host } = this;
    const s = host.state!;
    const me = s.pose[id];
    const role = host.roleOf(id).id;
    const ready = (s.abilityReadyAt[id] ?? 0) <= now && host.usesLeft(id) !== 0;
    const close = (range: number) => visible.filter(o => Math.hypot(s.pose[o].x - me.x, s.pose[o].y - me.y) < range);
    const doubted = (o: string) => b.suspicion[host.faceOf(o)] ?? 0;

    switch (role) {
      case 'station_engineer': {
        const sab = s.sabotage;
        const dire = sab?.kind === 'reactor' && sab.endsAt - now < 20_000;
        if (ready && sab && (dire ? Math.random() < 0.3 : sab.kind === 'lights' && Math.random() < 0.01)) {
          host.act(id, 'DL_ABILITY', {});
          return;
        }
        const vent = host.map.vents.find(v => Math.hypot(v.x - me.x, v.y - me.y) < VENT_RANGE);
        if (vent && !b.after && visible.length === 0 && (s.ventReadyAt[id] ?? 0) <= now && Math.random() < 0.06
            && host.act(id, 'DL_VENT', { ventId: vent.id })) {
          b.goal = null;
          b.path = [];
          b.ventUntil = now + rand(1000, 2500);
        }
        return;
      }
      case 'station_medic': {
        const patient = close(TOUCH_RANGE).filter(o => doubted(o) < 20)[0];
        if (ready && patient && Math.random() < 0.12) host.act(id, 'DL_ABILITY', { targetId: patient });
        return;
      }
      case 'station_tracker': {
        const mark = close(TOUCH_RANGE).sort((x, y) => doubted(y) - doubted(x))[0];
        if (ready && mark && !s.tags[id] && Math.random() < 0.15) {
          if (host.act(id, 'DL_ABILITY', { targetId: mark })) {
            b.tail = { who: host.faceOf(mark), places: [], vented: false };
          }
        }
        return;
      }
      case 'station_sheriff': {
        if ((s.killReadyAt[id] ?? 0) > now || host.usesLeft(id) === 0) return;
        const mark = close(SHOT_RANGE).find(o => doubted(o) >= 100);
        if (!mark || Math.random() > 0.6) return;
        const face = host.faceOf(mark);
        if (host.act(id, 'DL_KILL', { targetId: mark }) && host.isAlive(id) && !host.isAlive(mark)) {
          b.shot = face;
          b.goal = null;
        }
        return;
      }
      case 'station_scavenger': {
        const meal = s.bodies.find(c => Math.hypot(c.x - me.x, c.y - me.y) < BODY_RANGE);
        if (ready && meal && visible.length === 0) host.act(id, 'DL_ABILITY', { targetId: meal.playerId });
        return;
      }
      case 'station_mimic': {
        if (!ready || s.disguises[id] || visible.length > 0) return;
        if ((s.killReadyAt[id] ?? 0) > now + 6000 || Math.random() > 0.2) return;
        const faces = this.living().filter(o => !host.isImpostor(o));
        if (faces.length > 1) host.act(id, 'DL_ABILITY', { targetId: pick(faces) });
        return;
      }
    }
  }

  /** Is this the moment? */
  private consider(id: string, b: Brain, visible: string[], now: number) {
    const { host } = this;
    const s = host.state!;
    if ((s.killReadyAt[id] ?? 0) > now) return;
    const me = s.pose[id];
    const crew = visible.filter(o => !host.isImpostor(o));

    if (crew.length !== 1 || this.onFilm(b, s.pose[crew[0]])) {
      // Somebody else is watching. Act natural.
      if (b.goal?.kind === 'hunt') this.idle(b, now, 300, 1200);
      return;
    }
    const target = crew[0];
    const p = s.pose[target];
    const d = Math.hypot(p.x - me.x, p.y - me.y);
    if (d < KILL_RANGE * 0.85) {
      if (Math.random() < 0.3 + 0.3 * this.crowding && host.act(id, 'DL_KILL', { targetId: target })) {
        if (!host.port.roaming()) return;
        // A Medic may have had other ideas.
        if (host.isAlive(target)) { this.leave(id, b, now); return; }
        b.kills.push({ victim: target, place: placeAt(host.map, p.x, p.y).name, at: now });
        const tidy = host.roleOf(id).id === 'station_cleaner' && (s.abilityReadyAt[id] ?? 0) <= now;
        if (tidy && Math.random() < 0.6) {
          b.goal = null;
          b.path = [];
          b.waitUntil = now + rand(900, 2000);
          b.after = () => {
            host.act(id, 'DL_ABILITY', { targetId: target });
            this.leave(id, b, Date.now());
          };
          return;
        }
        this.leave(id, b, now);
      }
      return;
    }
    if (d < 420 && b.goal?.kind !== 'hunt' && Math.random() < 0.2 + 0.25 * this.crowding) {
      b.after = null;
      b.waitUntil = 0;
      b.nextRepath = 0;
      b.goal = { kind: 'hunt', id: target, until: now + 9000 };
      b.path = [];
    }
  }

  /** Get away from what it just did. */
  private leave(id: string, b: Brain, now: number) {
    const { host } = this;
    const p = host.state!.pose[id];
    b.after = null;
    b.waitUntil = now + rand(150, 600);
    const vent = host.map.vents
      .filter(v => Math.hypot(v.x - p.x, v.y - p.y) < 420 && !this.onFilm(b, v)
        && canSee(host.geo, p.x, p.y, v.x, v.y, host.shut()))
      .sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0];
    if (vent && Math.random() < 0.6) {
      this.go(id, b, { kind: 'vent', id: vent.id }, { x: vent.x, y: vent.y });
      return;
    }
    const far = host.map.consoles.filter(c => Math.hypot(c.x - p.x, c.y - p.y) > 800);
    const c = pick(far.length ? far : host.map.consoles);
    const at = host.standAt(c.id)!;
    this.go(id, b, { kind: 'fake', id: c.id }, at);
  }

  private insideVent(id: string, b: Brain, now: number) {
    const { host } = this;
    const s = host.state!;
    if (now < b.ventUntil) return;
    const here = host.map.vents.find(v => v.id === s.vent[id]);
    if (!here) return;
    const evil = host.isImpostor(id);
    const watched = this.living().some(o =>
      o !== id && !(evil && host.isImpostor(o)) && s.pose[o] && !s.vent[o]
      && Math.hypot(s.pose[o].x - here.x, s.pose[o].y - here.y) < 420
      && canSee(host.geo, here.x, here.y, s.pose[o].x, s.pose[o].y, host.shut()));
    const justKilledHere = b.kills.some(k => k.place === placeAt(host.map, here.x, here.y).name && now - k.at < 20_000);
    if (watched || justKilledHere || (evil && this.onFilm(b, here) && Math.random() < 0.7)) {
      const p = s.pose[id];
      host.act(id, 'DL_VENT', { ventId: pick(here.links) });
      b.ventUntil = now + rand(900, 2200);
      if (p) p.a = 0;
      return;
    }
    host.act(id, 'DL_VENT', { ventId: null });
    this.idle(b, now, 200, 900);
  }

  /** Called by the rules as a kill happens. */
  sawKill(killerId: string, victimId: string, x: number, y: number) {
    // A Sheriff who fires in front of people looks exactly like an impostor.
    this.witness(killerId, 'kill', victimId, x, y);
  }

  sawVent(whoId: string, x: number, y: number) {
    if (this.host.roleOf(whoId).id === 'station_engineer' && this.brains[whoId]) this.brains[whoId].crawled = true;
    this.witness(whoId, 'vent', null, x, y);
  }

  /** Somebody turned into somebody else, or back again. */
  sawMorph(whoId: string, faceId: string, x: number, y: number) {
    if (!this.host.state!.vent[whoId]) this.witness(whoId, 'morph', faceId, x, y, whoId);
  }

  sawBodyGo(whoId: string, victimId: string, x: number, y: number) {
    this.witness(whoId, 'gone', victimId, x, y);
  }

  /** A shield was hit. Only its owner ever finds out. */
  sawAttack(medicId: string, targetId: string) {
    const b = this.brains[medicId];
    if (!b) return;
    b.saved.push(targetId);
    b.suspicion[targetId] = -100;
  }

  /** A Tracker's signal, and what it suggests. */
  sawTag(trackerId: string, face: string, x: number, y: number, inVent: boolean) {
    const b = this.brains[trackerId];
    if (!b || b.tail?.who !== face) return;
    const place = placeAt(this.host.map, x, y).name;
    if (b.tail.places[b.tail.places.length - 1] !== place) b.tail.places.push(place);
    if (inVent && !b.tail.vented) {
      b.tail.vented = true;
      this.doubt(b, face, this.engineerAbout() ? 40 : 90);
    }
  }

  /** Whether being seen in a vent has an innocent explanation in this game. */
  private engineerAbout(): boolean {
    return chanceOf(this.host.port.settings().deadlockRoles, 'station_engineer') !== 'off';
  }

  private witness(whoId: string, what: Deed, victim: string | null, x: number, y: number, as?: string) {
    const { host } = this;
    const players = host.port.players();
    const now = Date.now();
    const who = as ?? host.faceOf(whoId);
    for (const id of this.living()) {
      if (id === whoId || (id === victim && what !== 'morph') || !players[id].isBot || host.isImpostor(id)) continue;
      if (host.state!.vent[id]) continue;
      const cam = !host.sees(id, x, y);
      if (cam && !host.watches(id, x, y)) continue;
      const b = (this.brains[id] ??= this.fresh());
      const place = placeAt(host.map, x, y).name;
      b.witnessed.push({ who, what, victim, place, cam });
      // It knows perfectly well that it did not do that itself.
      if (who === id) continue;
      b.suspicion[who] = what === 'vent' && this.engineerAbout() ? Math.max(62, b.suspicion[who] ?? 0) : 100;
      b.after = null;
      this.idle(b, now, 500, 1100);
    }
  }

  private doubt(b: Brain, who: string, by: number) {
    b.suspicion[who] = Math.min(95, (b.suspicion[who] ?? 0) + by);
  }

  // ── Meetings ──────────────────────────────────────────────────────────────

  /** Turns what each bot saw into notes for its chat, and lines it can fall back on. */
  beforeMeeting(callerId: string, bodyId: string | null, bodyPlace: string) {
    const { host } = this;
    const now = Date.now();
    const players = host.port.players();
    const at = (id: string) => `@${this.name(id)}`;
    const ago = (t: number) => `${Math.max(1, Math.round((now - t) / 1000))}s before the meeting`;

    for (const id of this.living()) {
      if (!players[id].isBot) continue;
      const b = (this.brains[id] ??= this.fresh());
      const note = (text: string) => host.port.remember(id, text);
      const lines: string[] = [];
      const evil = host.isImpostor(id);
      const role = host.roleOf(id).id;
      const stops = b.trail.slice(-5);
      const route = stops.map(t => (t.doing ? `${t.place} (${t.doing})` : t.place)).join(', then ');
      const lastWork = [...b.trail].reverse().find(t => t.doing);
      const where = lastWork ?? stops[stops.length - 1];
      const job = !lastWork?.doing ? '' : lastWork.doing === 'the cameras' ? ' at the cameras' : ` on "${lastWork.doing}"`;

      note(bodyId
        ? `Meeting: ${id === callerId ? 'you' : at(callerId)} reported ${at(bodyId)}'s body in ${bodyPlace}.`
        : `Meeting: ${id === callerId ? 'you' : at(callerId)} pressed the emergency button.`);
      if (route) note(`Your route this round: ${route}.`);

      if (evil) {
        for (const k of b.kills) {
          note(`You killed ${at(k.victim)} in ${k.place}. Do not admit it, and do not say you were there.`);
        }
        const worn = host.state!.disguises[id];
        if (worn) note(`You were disguised as ${at(worn)} when the meeting was called. Anyone who saw you saw them.`);
        const mates = host.state!.impostorIds.filter(i => i !== id);
        if (mates.length) note(`Your fellow impostor is ${mates.map(at).join(', ')}. Never accuse them.`);
        const alibi = pick(host.map.consoles.filter(c =>
          !b.kills.some(k => k.place === sayRoom(getStationRoom(c.roomId, host.map)))));
        const place = sayRoom(getStationRoom(alibi.roomId, host.map));
        note(`Your story: you were in ${place}, doing "${alibi.name}".`);
        lines.push(`I was in ${place}, "${alibi.name}". Saw nobody.`);
        const fall = this.living().filter(o => !host.isImpostor(o) && o !== callerId);
        if (fall.length) lines.push(`Where was ${at(pick(fall))}? I did not see them all round.`);
      }

      for (const w of b.witnessed) {
        if (w.who === id) {
          note(`You SAW somebody wearing YOUR face ${w.what === 'kill' ? `kill ${at(w.victim!)}` : 'up to no good'} in ${w.place}. There is a Mimic.`);
          lines.unshift(`Somebody who looked like me was in ${w.place}. It was not me. There is a Mimic.`);
          continue;
        }
        const [text, line] = this.testimony(w, at);
        note(text);
        lines.unshift(line);
      }
      if (b.corpse && b.corpse.id !== bodyId && !players[b.corpse.id]?.isAlive) {
        note(`You SAW ${at(b.corpse.id)}'s body in ${b.corpse.place}, and then it was gone. Somebody got rid of it.`);
        lines.unshift(`I saw ${at(b.corpse.id)} dead in ${b.corpse.place}. Then the body was gone.`);
      }
      for (const o of b.actors) {
        note(`You found ${at(o)} lying on the floor pretending to be dead. A Jester does that, and a Jester wants to be voted out.`);
        lines.push(b.mood < 0.5 ? `${at(o)} was lying on the floor playing dead. Sus.` : `${at(o)} was playing dead. Do not give a Jester what they want.`);
      }
      this.trade(role, b, bodyId === null || id !== callerId ? null : bodyId, note, lines, at);

      if (!evil && bodyId) {
        const victim = b.seen[bodyId];
        if (victim && now - victim.at < 60_000) {
          const withThem = victim.with.filter(o => o !== id && players[o]?.isAlive);
          note(`You last saw ${at(bodyId)} in ${victim.place}, ${ago(victim.at)}`
            + (withThem.length ? `, with ${withThem.map(at).join(' and ')}.` : ', alone.'));
          for (const o of withThem) this.doubt(b, o, 32);
          lines.push(withThem.length
            ? `Last I saw ${at(bodyId)} was in ${victim.place}, with ${at(withThem[0])}.`
            : `I saw ${at(bodyId)} alone in ${victim.place} not long ago.`);
        }
        const nearby = Object.entries(b.seen)
          .filter(([o, v]) => o !== bodyId && players[o]?.isAlive && v.place === bodyPlace && now - v.at < 30_000);
        for (const [o, v] of nearby) {
          note(`You saw ${at(o)} in ${bodyPlace}, where the body was, ${ago(v.at)}.`);
          this.doubt(b, o, 26);
          if (o !== callerId) lines.push(`${at(o)} was in ${bodyPlace} just before this. Explain?`);
        }
      }

      const others = Object.entries(b.seen)
        .filter(([o, v]) => o !== bodyId && players[o]?.isAlive && now - v.at < 45_000)
        .sort((x, y) => y[1].at - x[1].at)
        .slice(0, 4);
      if (others.length) {
        note(`Seen recently: ${others.map(([o, v]) => `${at(o)} in ${v.place}${v.cam ? ' on the cameras' : ''} (${ago(v.at)})`).join('; ')}.`);
      }
      // Company is an alibi, for both of you.
      if (!evil && others[0] && where) {
        lines.push(`I was in ${where.place}${job}. ${at(others[0][0])} was in ${others[0][1].place}.`);
      } else if (!evil && where) {
        lines.push(`I was in ${where.place}${job}. Did not see anyone.`);
      }
      if (bodyId && id === callerId) lines.unshift(`Found ${at(bodyId)} in ${bodyPlace}. Who was near there?`);
      if (!bodyId && id !== callerId) lines.push(`${at(callerId)}, why the button?`);

      b.lines = role === 'station_jester' ? this.nonsense(bodyId, at) : lines;
    }
  }

  /** What a witness knows, and how it would say it. */
  private testimony(w: Brain['witnessed'][number], at: (id: string) => string): [string, string] {
    const who = at(w.who);
    const where = `in ${w.place}${w.cam ? ', on the cameras' : ''}`;
    switch (w.what) {
      case 'kill':
        return [
          `You SAW ${who} kill ${at(w.victim!)} ${where}. Say so. Only a Sheriff who shot an impostor could explain it.`,
          `It was ${who}. I watched them kill ${at(w.victim!)} ${where}.`,
        ];
      case 'morph':
        return [
          `You SAW ${who} change into ${at(w.victim!)}, or back again, ${where}. ${who} is the Mimic, an impostor. This is certain.`,
          `${who} is a Mimic. I saw them turn into ${at(w.victim!)} ${where}. Vote ${who}.`,
        ];
      case 'gone':
        return [
          `You SAW ${who} make ${at(w.victim!)}'s body disappear ${where}. They are a Cleaner or a Scavenger, not crew.`,
          `I saw ${who} get rid of ${at(w.victim!)}'s body ${where}. That is who I would vote.`,
        ];
      default:
        return this.engineerAbout()
          ? [
            `You SAW ${who} use a vent ${where}. Impostors can, and so can the Engineer. Ask them.`,
            `${who} came through a vent ${where}. I saw it. Engineer or impostor?`,
          ]
          : [
            `You SAW ${who} use a vent ${where}. Only impostors can. This is certain.`,
            `${who} came through a vent ${where}. I saw it.`,
          ];
    }
  }

  /** What somebody with a trade learned from it. */
  private trade(
    role: string, b: Brain, found: string | null,
    note: (text: string) => void, lines: string[], at: (id: string) => string
  ) {
    const s = this.host.state!;
    if (role === 'station_medic') {
      for (const o of b.saved) lines.unshift(`Medic here. My shield saved ${at(o)} from an attack, so it is not them.`);
      const body = found && s.bodies.find(c => c.playerId === found);
      if (body) lines.unshift(`${at(found)} died about ${Math.max(5, Math.round((Date.now() - body.at) / 5000) * 5)} seconds before I got there.`);
    }
    if (role === 'station_tracker' && b.tail && b.tail.places.length > 0) {
      const route = b.tail.places.slice(-5).join(', then ');
      note(`You tagged ${at(b.tail.who)}. They went: ${route}.${b.tail.vented ? ' They used the VENTS.' : ''}`);
      lines.unshift(b.tail.vented
        ? `I tagged ${at(b.tail.who)} and the signal went through a vent. Explain that.`
        : `I am the Tracker. ${at(b.tail.who)} went ${route}.`);
    }
    if (role === 'station_sheriff' && b.shot) {
      note(`You shot ${at(b.shot)} and you are still alive, so they were not crew.`);
      lines.unshift(`I am the Sheriff. I shot ${at(b.shot)}, and they were not crew.`);
    }
    if (role === 'station_engineer' && b.crawled) {
      note('You used the vents this round. If anyone saw you, tell them you are the Engineer.');
      lines.unshift('If you saw me in a vent, that is my job. I am the Engineer.');
    }
  }

  /** A Jester's idea of an alibi. */
  private nonsense(bodyId: string | null, at: (id: string) => string): string[] {
    const [a, b] = [...this.host.map.rooms].sort(() => Math.random() - 0.5);
    const lines = [
      'I was around. Does it matter where exactly?',
      `I may have been in ${sayRoom(a)}. Or ${sayRoom(b)}. One of those.`,
      'Why is everyone looking at me?',
    ];
    if (bodyId) lines.push(`I may have walked past ${at(bodyId)}. I did not think it was important.`);
    return lines.sort(() => Math.random() - 0.5);
  }

  /** Something true to say in a meeting when there is no AI to phrase it. */
  statement(id: string): string | null {
    return this.brains[id]?.lines.shift() ?? null;
  }

  /**
   * Who this bot would vote for on its own evidence, plus what people have said.
   * Null is a deliberate skip: a guess costs the crew a person.
   */
  hunch(id: string, chat: ReadonlyArray<{ senderId: string; content: string }>): string | null {
    const { host } = this;
    const b = this.brains[id];
    if (!b || !host.state) return null;
    const alive = this.living().filter(o => o !== id);
    const evil = host.isImpostor(id);
    // Anything, so long as nobody agrees on anybody else.
    if (host.roleOf(id).id === 'station_jester') return Math.random() < 0.5 ? pick(alive) : null;

    const score: Record<string, number> = {};
    for (const o of alive) score[o] = evil ? 0 : (b.suspicion[o] ?? 0);

    // Each person counts once per target, however often they repeat it.
    const heard = new Set<string>();
    for (const m of chat) {
      if (m.senderId === id) continue;
      const text = m.content.toLowerCase();
      // A vague alibi speaks against whoever gave it, once.
      if (/does it matter|why is everyone looking|\bi may have\b/.test(text) && m.senderId in score && !heard.has(m.senderId)) {
        heard.add(m.senderId);
        score[m.senderId] += b.mood < 0.5 ? 13 : 5;
      }
      if (/\bengineer\b/.test(text) && /\bi am\b|\bi'm\b|\bmy job\b/.test(text) && m.senderId in score && !heard.has(m.senderId)) {
        // Claiming it is cheap, so it only buys the benefit of the doubt.
        heard.add(m.senderId);
        score[m.senderId] -= 34;
      }
      const clears = /\bshield\b.*\bsaved\b|\bnot them\b/.test(text);
      const strong = /\b(saw|watched|caught)\b/.test(text) && /\b(kill|killed|vent|vented|venting)\b/.test(text);
      const weak = clears || /\b(sus|suspicious|vote|liar|lying|impostor|imposter|kill|killer|explain|it's|it was)\b|just before this|last i saw/.test(text);
      if (!strong && !weak) continue;
      for (const o of alive) {
        if (o === m.senderId || !text.includes(this.name(o).toLowerCase())) continue;
        const key = `${m.senderId}>${o}`;
        if (heard.has(key)) continue;
        heard.add(key);
        // An accuser it already distrusts carries less weight.
        const trust = 1 - Math.min(0.8, Math.max(0, b.suspicion[m.senderId] ?? 0) / 100);
        score[o] += (clears ? -40 : strong ? 40 : 15) * trust;
      }
    }

    const pool = evil ? alive.filter(o => !host.isImpostor(o)) : alive;
    const ranked = pool.map(o => [o, score[o] + Math.random() * 4] as const).sort((x, y) => y[1] - x[1]);
    const top = ranked[0];
    if (!top) return null;
    // An impostor joins whatever is already rolling, and otherwise stays quiet.
    if (evil) return top[1] > 12 ? top[0] : null;
    return top[1] >= 24 ? top[0] : null;
  }
}
