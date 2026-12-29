/**
 * Plays the music. What there is to play, and when, is in data/soundtracks.ts.
 *
 * One song on repeat would be simpler, but these games change under you: a loop
 * has to give way when the lights fail, the vote has to pick up on the same bar
 * the talking left off, and a meltdown has to hit its last note as the reactor
 * does.
 *
 * So these are decoded buffers rather than an <audio> element, because they have
 * to start on time, join end to end and fade across each other. Decoded audio is
 * large, so only what the current part of the game might need is kept, and it
 * is kept at 32 kHz.
 */
import { SOUNDTRACKS } from '../data/soundtracks';
import type { Loop, Soundtrack, Sting, Track } from '../data/soundtracks';
import { soundManager } from './sound';
import type { GameModeId, GamePhase } from './types';

export interface Cue {
  phase: GamePhase;
  loop: Loop | null;
  /** For music that runs against a clock: when it stops, by this computer's. */
  endsAt?: number;
}

/** How far into each file the loop begins. Must agree with PAD in scripts/music/desk.py. */
const LOOP_FROM = 0.5;
/** A hit that arrives later than this has missed its moment. */
const TOO_LATE_MS = 2500;
const SAMPLE_RATE = 32000;
/** How long an explosion has the room to itself. */
const AFTERMATH = 2.6;

interface Playing {
  track: Loop;
  seconds: number;
  once: boolean;
  source: AudioBufferSourceNode;
  gain: GainNode;
  /** Where in the track it began, and when. */
  from: number;
  at: number;
}

class Score {
  private mode: GameModeId = 'classic_mafia';
  private bytes = new Map<Track, Promise<ArrayBuffer>>();
  private buffers = new Map<Track, Promise<AudioBuffer | null>>();
  private cue: Cue | null = null;
  private playing: Playing | null = null;
  private bus: GainNode | null = null;
  private stings = new Map<Sting, { source: AudioBufferSourceNode | null; asked: number }>();
  /** Where each loop had got to, for the ones that pick up where they left off. */
  private places = new Map<Loop, number>();
  /** When something last blew up, on the audio clock. */
  private blast = -Infinity;
  private listening: AudioContext | null = null;

  constructor() {
    soundManager.onMuteChange(muted => {
      if (muted) this.silence(0.05);
      else if (this.cue) this.direct(this.mode, this.cue);
    });
  }

  private get book(): Soundtrack {
    return SOUNDTRACKS[this.mode];
  }

  /** Say what should be playing. Safe to repeat; null is for when there is no game on. */
  direct(mode: GameModeId, cue: Cue | null) {
    const before = this.cue;
    if (before && (!cue || mode !== this.mode)) this.leave();
    this.mode = mode;
    this.cue = cue;
    if (!cue || soundManager.getMuted()) return;
    if (cue.phase === 'role_assignment' && before?.phase !== 'role_assignment') this.places.clear();
    this.prepare(cue.phase);
    void this.bring(cue);
  }

  /** One of the big moments. */
  sting(track: Sting) {
    const part = this.book.stings[track];
    if (!part || soundManager.getMuted()) return;
    const asked = Date.now();
    // React mounts everything twice in development.
    if (asked - (this.stings.get(track)?.asked ?? 0) < 700) return;
    this.stings.set(track, { source: null, asked });

    void this.load(track).then(async buffer => {
      const ctx = this.context();
      if (ctx && ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise(done => setTimeout(done, 400))]);
      const now = this.stings.get(track);
      if (!buffer || !ctx || !this.cue || soundManager.getMuted() || now?.asked !== asked) return;
      // Not while the browser is still holding the sound back, either: it would
      // all come out at once on the next click.
      if (ctx.state !== 'running' || Date.now() - asked > TOO_LATE_MS) return;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = part.level;
      source.connect(gain).connect(ctx.destination);
      // If the reactor has just gone up, let it finish before the verdict.
      const wait = this.book.ready.game_over?.includes(track) ? this.blast + AFTERMATH - ctx.currentTime : 0;
      source.start(ctx.currentTime + Math.max(0, wait));
      source.onended = () => { if (this.stings.get(track) === now) now.source = null; };
      now.source = source;
      this.duck(part.hold ?? 0);
    });
  }

  // ── Loops ─────────────────────────────────────────────────────────────────

  private async bring(cue: Cue) {
    const { loop } = cue;
    if (this.playing?.track === loop) return;
    if (!loop) return this.stop(this.exploding() ? null : 1.2);

    const part = this.book.loops[loop];
    const buffer = await this.load(loop);
    const ctx = this.context();
    // Things move on while a file is loading.
    if (!part || !buffer || !ctx || this.cue?.loop !== loop || this.playing?.track === loop || soundManager.getMuted()) return;

    const last = this.playing;
    let from: number;
    let fade = 1.6;
    if (part.once) {
      from = Math.max(0, part.seconds - ((this.cue.endsAt ?? 0) - Date.now()) / 1000);
      fade = 0.05;
    } else if (last && !last.once && last.seconds === part.seconds) {
      // The same length means the same tune with more going on, bar for bar.
      from = this.position(last);
    } else {
      from = part.resumes ? this.places.get(loop) ?? 0 : 0;
    }
    this.stop(part.once ? 0.25 : this.exploding() ? null : 1.4);

    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    const start = part.once ? 0 : LOOP_FROM;
    if (!part.once) {
      source.loop = true;
      source.loopStart = LOOP_FROM;
      source.loopEnd = LOOP_FROM + part.seconds;
    }
    const at = ctx.currentTime;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(part.level, at + fade);
    source.connect(gain).connect(this.music(ctx));
    source.start(at, start + from);
    this.playing = { track: loop, seconds: part.seconds, once: !!part.once, source, gain, from, at };
  }

  /** Seconds into the track, going round. */
  private position(p: Playing): number {
    const raw = p.from + (p.source.context.currentTime - p.at);
    return p.once ? raw : raw % p.seconds;
  }

  /** Nobody got there. Let it finish. */
  private exploding(): boolean {
    return !!this.playing?.once && this.position(this.playing) > this.playing.seconds - 1;
  }

  /** Fades out whatever is playing, or lets it run to its own end if `fade` is null. */
  private stop(fade: number | null) {
    const p = this.playing;
    if (!p) return;
    this.playing = null;
    this.places.set(p.track, this.position(p));
    const now = p.source.context.currentTime;
    if (fade === null) {
      this.blast = now;
      return;
    }
    p.gain.gain.cancelScheduledValues(now);
    p.gain.gain.setTargetAtTime(0, now, fade / 4);
    p.source.stop(now + fade * 1.5);
  }

  /** The loops share a volume, so a hit can push them all down at once. */
  private music(ctx: AudioContext): GainNode {
    if (!this.bus || this.bus.context !== ctx) {
      this.bus = ctx.createGain();
      this.bus.connect(ctx.destination);
    }
    return this.bus;
  }

  private duck(seconds: number) {
    const ctx = this.context();
    if (!ctx || !seconds) return;
    const { gain } = this.music(ctx);
    const now = ctx.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(0.12, now, 0.05);
    gain.setTargetAtTime(1, now + seconds, 0.7);
  }

  private silence(fade: number) {
    this.stop(fade);
    this.stings.forEach(s => s.source?.stop());
    this.stings.clear();
    // Whatever was still fading out goes with it.
    const { bus } = this;
    if (!bus) return;
    this.bus = null;
    bus.gain.cancelScheduledValues(0);
    bus.gain.setTargetAtTime(0, bus.context.currentTime, fade / 4);
    setTimeout(() => bus.disconnect(), fade * 1500);
  }

  private leave() {
    this.silence(0.5);
    this.buffers.clear();
    this.bytes.clear();
    this.places.clear();
  }

  // ── Files ─────────────────────────────────────────────────────────────────

  private prepare(phase: GamePhase) {
    const { ready } = this.book;
    const now = ready[phase] ?? [];
    now.forEach(track => void this.load(track));
    new Set(Object.values(ready).flat()).forEach(track => void this.fetch(track).catch(() => undefined));
    for (const track of this.buffers.keys()) if (!now.includes(track)) this.buffers.delete(track);
  }

  private fetch(track: Track): Promise<ArrayBuffer> {
    let bytes = this.bytes.get(track);
    if (!bytes) {
      bytes = fetch(`${import.meta.env.BASE_URL ?? '/'}audio/${this.mode}/${track}.mp3`).then(r => {
        if (!r.ok) throw new Error(`${track}: ${r.status}`);
        return r.arrayBuffer();
      });
      this.bytes.set(track, bytes);
      // A lost connection is not for ever. Try again next time it is wanted.
      bytes.catch(() => { if (this.bytes.get(track) === bytes) this.bytes.delete(track); });
    }
    return bytes;
  }

  private load(track: Track): Promise<AudioBuffer | null> {
    let buffer = this.buffers.get(track);
    if (!buffer) {
      buffer = this.fetch(track).then(decode).catch(err => {
        console.warn('No music:', err);
        if (this.buffers.get(track) === buffer) this.buffers.delete(track);
        return null;
      });
      this.buffers.set(track, buffer);
    }
    return buffer;
  }

  private context(): AudioContext | null {
    const ctx = soundManager.audio();
    if (ctx && this.listening !== ctx) {
      this.listening = ctx;
      // The browser held the sound back until a click, or a phone call did.
      // Loops carry on from where they were; a countdown has a clock to keep.
      ctx.addEventListener('statechange', () => {
        if (ctx.state !== 'running' || !this.playing?.once || !this.cue) return;
        this.stop(0.05);
        void this.bring(this.cue);
      });
    }
    return ctx;
  }
}

/** At a lower rate than it was made: a third less memory, and nobody can tell on a phone. */
async function decode(bytes: ArrayBuffer): Promise<AudioBuffer> {
  // Decoding empties what it is given, and these get decoded more than once.
  const copy = bytes.slice(0);
  try {
    return await new OfflineAudioContext(2, 1, SAMPLE_RATE).decodeAudioData(copy);
  } catch {
    const ctx = soundManager.audio();
    if (!ctx) throw new Error('no audio here');
    return ctx.decodeAudioData(bytes.slice(0));
  }
}

export const score = new Score();
