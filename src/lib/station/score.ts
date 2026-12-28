/**
 * Deadlock's music.
 *
 * The other modes put one song on repeat. The station needs more than that: a
 * loop for walking about that gives way when the lights fail, a meltdown that
 * hits its last bar as the reactor does, and a hit for the moments that stop
 * everybody in their tracks. All of it is written in scripts/deadlock_score.py.
 *
 * These are decoded buffers rather than an <audio> element because they have to
 * start on time, join end to end and fade across each other. Decoded audio is
 * large, so only what the current part of the game might need is kept, and it
 * is kept at 32 kHz.
 */
import { soundManager } from '../sound';

export type Loop = 'station' | 'dark' | 'meltdown' | 'meeting' | 'vote';
export type Sting = 'reveal' | 'report' | 'emergency' | 'death' | 'eject' | 'win' | 'lose' | 'jester';
type Track = Loop | Sting;

/** Which part of the game this is, which decides what to have ready. */
export type Act = 'briefing' | 'station' | 'meeting' | 'verdict' | 'ending';

export interface Cue {
  act: Act;
  loop: Loop | null;
  /** When the reactor blows, by this computer's clock. */
  endsAt?: number;
}

const READY: Record<Act, ReadonlyArray<Track>> = {
  briefing: ['reveal', 'station'],
  station: ['station', 'report', 'emergency', 'death', 'meltdown', 'dark'],
  meeting: ['report', 'emergency', 'meeting', 'vote', 'eject'],
  verdict: ['eject', 'station'],
  ending: ['win', 'lose', 'jester'],
};

/** Everything, in the order it is likely to be wanted. */
const ALL: ReadonlyArray<Track> = [
  'reveal', 'station', 'report', 'emergency', 'death', 'meeting', 'vote', 'meltdown', 'dark', 'eject', 'win', 'lose', 'jester',
];

/** How far into each file the loop begins. Must agree with PAD in the script. */
const LOOP_FROM = 0.5;
/** Seconds round, as printed by the script. The meltdown runs once. */
const LOOPS: Record<Exclude<Loop, 'meltdown'>, number> = {
  station: (32 * 4 * 60) / 92,
  dark: (24 * 60) / 56,
  meeting: (16 * 4 * 60) / 100,
  vote: (16 * 4 * 60) / 100,
};
/** The explosion lands here, so this is where the countdown has to run out. */
const MELTDOWN_SECONDS = 45;

/** People are talking over all of this, most of all in a meeting. */
const LEVELS: Record<Track, number> = {
  station: 0.36, dark: 0.55, meltdown: 0.42, meeting: 0.24, vote: 0.3,
  reveal: 0.5, report: 0.6, emergency: 0.55, death: 0.6, eject: 0.5, win: 0.5, lose: 0.5, jester: 0.55,
};

/** How long the loops keep out of the way of each hit. */
const HOLD: Record<Sting, number> = {
  reveal: 5.5, report: 3.8, emergency: 2.6, death: 2.4, eject: 4.5, win: 0, lose: 0, jester: 0,
};

/** A hit that arrives later than this has missed its moment. */
const TOO_LATE_MS = 2500;
const SAMPLE_RATE = 32000;
/** How long the explosion has the room to itself. */
const AFTERMATH = 2.6;

interface Playing {
  track: Loop;
  source: AudioBufferSourceNode;
  gain: GainNode;
  /** Where in the track it began, and when. */
  from: number;
  at: number;
}

class StationScore {
  private bytes = new Map<Track, Promise<ArrayBuffer>>();
  private buffers = new Map<Track, Promise<AudioBuffer | null>>();
  private cue: Cue | null = null;
  private playing: Playing | null = null;
  private bus: GainNode | null = null;
  private stings = new Map<Sting, { source: AudioBufferSourceNode | null; asked: number }>();
  /** Where each loop had got to, so the station picks up where it left off. */
  private places = new Map<Loop, number>();
  /** When the reactor blew, on the audio clock. */
  private blast = -Infinity;
  private listening: AudioContext | null = null;

  constructor() {
    soundManager.onMuteChange(muted => {
      if (muted) this.silence(0.05);
      else if (this.cue) this.direct(this.cue);
    });
  }

  /** Say what should be playing. Safe to repeat; null leaves Deadlock altogether. */
  direct(cue: Cue | null) {
    const before = this.cue;
    this.cue = cue;
    if (!cue) {
      if (before) this.leave();
      return;
    }
    if (soundManager.getMuted()) return;
    if (cue.act === 'briefing' && before?.act !== 'briefing') this.places.clear();
    this.prepare(cue.act);
    void this.bring(cue);
  }

  /** One of the big moments. */
  sting(track: Sting) {
    if (soundManager.getMuted()) return;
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
      gain.gain.value = LEVELS[track];
      source.connect(gain).connect(ctx.destination);
      // If the reactor has just gone up, let it finish before the verdict.
      const wait = READY.ending.includes(track) ? this.blast + AFTERMATH - ctx.currentTime : 0;
      source.start(ctx.currentTime + Math.max(0, wait));
      source.onended = () => { if (this.stings.get(track) === now) now.source = null; };
      now.source = source;
      this.duck(HOLD[track]);
    });
  }

  // ── Loops ─────────────────────────────────────────────────────────────────

  private async bring(cue: Cue) {
    const { loop } = cue;
    if (this.playing?.track === loop) return;
    if (!loop) return this.stop(this.exploding() ? null : 1.2);

    const buffer = await this.load(loop);
    const ctx = this.context();
    // Things move on while a file is loading.
    if (!buffer || !ctx || this.cue?.loop !== loop || this.playing?.track === loop || soundManager.getMuted()) return;

    const last = this.playing;
    let from: number;
    let fade = 1.6;
    if (loop === 'meltdown') {
      from = Math.max(0, MELTDOWN_SECONDS - ((this.cue.endsAt ?? 0) - Date.now()) / 1000);
      fade = 0.05;
    } else if (last && LOOPS[loop] === LOOPS[last.track as keyof typeof LOOPS]) {
      // The vote is the meeting with more going on, bar for bar.
      from = this.position(last);
    } else {
      from = loop === 'station' ? this.places.get('station') ?? 0 : 0;
    }
    this.stop(loop === 'meltdown' ? 0.25 : this.exploding() ? null : 1.4);

    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    const start = loop === 'meltdown' ? 0 : LOOP_FROM;
    if (loop !== 'meltdown') {
      source.loop = true;
      source.loopStart = LOOP_FROM;
      source.loopEnd = LOOP_FROM + LOOPS[loop];
    }
    const at = ctx.currentTime;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(LEVELS[loop], at + fade);
    source.connect(gain).connect(this.music(ctx));
    source.start(at, start + from);
    this.playing = { track: loop, source, gain, from, at };
  }

  /** Seconds into the track, going round. */
  private position(p: Playing): number {
    const raw = p.from + (p.source.context.currentTime - p.at);
    return p.track === 'meltdown' ? raw : raw % LOOPS[p.track];
  }

  /** Nobody got there. Let it finish. */
  private exploding(): boolean {
    return this.playing?.track === 'meltdown' && this.position(this.playing) > MELTDOWN_SECONDS - 1;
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
    if (this.bus) {
      this.bus.gain.cancelScheduledValues(0);
      this.bus.gain.value = 1;
    }
  }

  private leave() {
    this.silence(0.5);
    this.buffers.clear();
    this.bytes.clear();
    this.places.clear();
  }

  // ── Files ─────────────────────────────────────────────────────────────────

  private prepare(act: Act) {
    ALL.forEach(track => void this.fetch(track).catch(() => undefined));
    for (const track of this.buffers.keys()) if (!READY[act].includes(track)) this.buffers.delete(track);
    READY[act].forEach(track => void this.load(track));
  }

  private fetch(track: Track): Promise<ArrayBuffer> {
    let bytes = this.bytes.get(track);
    if (!bytes) {
      bytes = fetch(`${import.meta.env.BASE_URL ?? '/'}audio/deadlock/${track}.mp3`).then(r => {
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
      // Loops carry on from where they were; the meltdown has a clock to keep.
      ctx.addEventListener('statechange', () => {
        if (ctx.state !== 'running' || this.playing?.track !== 'meltdown' || !this.cue) return;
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

export const stationScore = new StationScore();
