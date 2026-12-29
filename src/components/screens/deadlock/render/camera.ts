/**
 * The camera of a host who is watching.
 *
 * It either holds the whole station, stays on one person, or sits wherever it
 * was dragged to. Every change of mind is a glide rather than a cut, so you
 * never lose track of where on the station you are looking.
 */
import type { StationMap } from '../../../../data/stationMaps';
import { mapBounds } from '../../../../data/stationMaps';

export type Shot =
  | { readonly kind: 'whole' }
  | { readonly kind: 'follow'; readonly id: string }
  | { readonly kind: 'free' };

/** Screen height the camera's own buttons take up at the bottom. */
const BUTTONS = 62;
const CLOSEST = 2;
/** How close to come to somebody by default. */
const FOLLOWING = 0.85;

export class WatchCamera {
  x: number;
  y: number;
  scale = 0;
  private shot: Shot = { kind: 'whole' };
  private goal: { x: number; y: number; scale: number };
  private size = { w: 0, h: 0 };

  constructor(private map: StationMap) {
    this.x = map.width / 2;
    this.y = map.height / 2;
    this.goal = { x: this.x, y: this.y, scale: 0 };
  }

  /** Another game can be somewhere else altogether. */
  visit(map: StationMap) {
    if (map === this.map) return;
    this.map = map;
    this.scale = 0;
    this.shot = { kind: 'whole' };
  }

  private whole() {
    const { w, h } = this.size;
    const all = mapBounds(this.map);
    const scale = Math.max(0.05, Math.min(w / all.w, (h - BUTTONS) / all.h));
    return { x: all.x + all.w / 2, y: all.y + all.h / 2 + BUTTONS / 2 / scale, scale };
  }

  aim(shot: Shot) {
    if (shot.kind === 'follow' && this.shot.kind === 'whole') this.goal.scale = Math.max(this.scale, FOLLOWING);
    this.shot = shot;
  }

  /** One frame. `subject` is where the person being followed is, if they are anywhere. */
  step(dt: number, w: number, h: number, subject: { x: number; y: number } | null, calm: boolean) {
    this.size = { w, h };
    if (this.shot.kind === 'whole') this.goal = this.whole();
    else if (this.shot.kind === 'follow' && subject) {
      this.goal.x = subject.x;
      this.goal.y = subject.y - 24;
    }
    // Cut to it on the first frame, and for anyone who would rather not be flown about.
    const k = this.scale === 0 || calm ? 1 : 1 - Math.exp(-dt * 7);
    this.x += (this.goal.x - this.x) * k;
    this.y += (this.goal.y - this.y) * k;
    this.scale = this.scale === 0 ? this.goal.scale : this.scale * Math.pow(this.goal.scale / this.scale, k);
  }

  /** Closer or further, keeping whatever is under `at` (screen, from the middle) where it is. */
  zoom(by: number, at: { x: number; y: number } | null): Shot {
    const floor = this.whole().scale;
    const scale = Math.min(CLOSEST, Math.max(floor, this.goal.scale * by));
    if (by < 1 && scale <= floor * 1.02) this.shot = { kind: 'whole' };
    else if (this.shot.kind === 'whole') this.shot = { kind: 'free' };
    if (this.shot.kind === 'free' && at) {
      const { x, y } = this.goal;
      this.goal = {
        x: x + at.x / this.goal.scale - at.x / scale,
        y: y + at.y / this.goal.scale - at.y / scale,
        scale,
      };
      this.keepAboard();
    } else {
      this.goal = { ...this.goal, scale };
    }
    return this.shot;
  }

  /** Dragged by the hand. Follows it exactly, with no glide. */
  drag(dx: number, dy: number): Shot {
    this.shot = { kind: 'free' };
    this.goal = { x: this.x - dx / this.scale, y: this.y - dy / this.scale, scale: this.goal.scale };
    this.keepAboard();
    this.x = this.goal.x;
    this.y = this.goal.y;
    return this.shot;
  }

  private keepAboard() {
    this.goal.x = Math.max(0, Math.min(this.map.width, this.goal.x));
    this.goal.y = Math.max(0, Math.min(this.map.height, this.goal.y));
  }

  /** A point on the screen, from the middle of it, as a place on the station. */
  toWorld(x: number, y: number): { x: number; y: number } {
    return { x: this.x + x / this.scale, y: this.y + y / this.scale };
  }
}
