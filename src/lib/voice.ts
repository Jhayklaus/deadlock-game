/**
 * In-app voice.
 *
 * Audio is routed by the game, not by the players: the server decides which
 * channel each person belongs to and whether they may speak, from the host's
 * own authoritative state. That is the whole point of doing this in-app rather
 * than linking out to a call — "stay muted outside discussion" is enforced,
 * not promised.
 *
 * How loud each person is, is up to whoever is listening. Most of the time
 * everyone is as loud as everyone else; on the Deadlock station `setEars` says
 * how far away they are.
 *
 * Entirely optional. With no LiveKit credentials configured the server reports
 * voice as unavailable and nothing here ever runs.
 */
import type {
  Room,
  RemoteParticipant,
  RemoteTrack,
  RemoteTrackPublication,
  RemoteAudioTrack,
} from 'livekit-client';

/**
 * livekit-client is ~550KB, and most deployments never configure voice at all.
 * Loading it on demand keeps it out of the main bundle entirely — the chunk is
 * only fetched once a player actually joins a voice channel.
 */
type LiveKitModule = typeof import('livekit-client');
let liveKitModule: LiveKitModule | null = null;

async function loadLiveKit(): Promise<LiveKitModule> {
  if (!liveKitModule) {
    liveKitModule = await import('livekit-client');
  }
  return liveKitModule;
}

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

export type VoiceChannel = 'town' | 'mafia' | 'dead';

export interface VoiceGrant {
  token: string | null;
  url: string | null;
  channel: VoiceChannel | null;
  canPublish: boolean;
  reason: string;
}

/** How one person sounds from where you are. */
export interface Sound {
  /** 0 to 1. */
  volume: number;
  /** Through a wall. */
  muffled: boolean;
  /** -1 hard left, 1 hard right. */
  pan: number;
}

export type Ears = (id: string) => Sound;

const PLAIN: Sound = { volume: 1, muffled: false, pan: 0 };
/** How often to work out again how far away everybody is. */
const LISTEN_MS = 90;
/** Somebody out of earshot for this long is not worth the bandwidth. */
const FORGET_MS = 2500;

/** One person's voice on its way to the speakers. */
interface Voice {
  pub: RemoteTrackPublication;
  muffle: BiquadFilterNode;
  pan: StereoPannerNode;
  gain: GainNode;
  heard: boolean;
  quietSince: number;
}

export interface VoiceStatus {
  /** Whether the server has LiveKit configured at all. */
  available: boolean;
  connected: boolean;
  channel: VoiceChannel | null;
  canPublish: boolean;
  /** What the player asked for. */
  muted: boolean;
  /** Why the game is keeping their microphone off whatever they asked for. */
  held: string | null;
  reason: string;
  /** Everyone talking that this player can hear, themselves included. */
  speaking: string[];
  error: string | null;
}

type Listener = (status: VoiceStatus) => void;

class VoiceManager {
  private room: Room | null = null;
  private listeners = new Set<Listener>();
  private available: boolean | null = null;
  private currentKey: string | null = null;
  private connecting = false;
  /** Asked for while still connecting to the last one. */
  private next: [string, string, boolean] | null = null;
  /** Goes up on leaving, so that a connection still being made knows it is not wanted. */
  private visit = 0;

  private audio: AudioContext | null = null;
  private voices = new Map<string, Voice>();
  private ears: Ears | null = null;
  private listening: ReturnType<typeof setInterval> | null = null;
  private talking: string[] = [];
  private mic: Promise<void> = Promise.resolve();

  private status: VoiceStatus = {
    available: false,
    connected: false,
    channel: null,
    canPublish: false,
    muted: true,
    held: null,
    reason: '',
    speaking: [],
    error: null,
  };

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.status);
    return () => this.listeners.delete(fn);
  }

  private emit(patch: Partial<VoiceStatus>) {
    this.status = { ...this.status, ...patch };
    this.listeners.forEach(fn => fn(this.status));
  }

  getStatus(): VoiceStatus {
    return this.status;
  }

  /** Asks the server once whether voice is configured at all. */
  async checkAvailability(): Promise<boolean> {
    if (this.available !== null) return this.available;
    try {
      const res = await fetch(`${SERVER_URL}/api/voice-config`);
      const data = await res.json();
      this.available = Boolean(data?.enabled);
    } catch {
      this.available = false;
    }
    this.emit({ available: this.available });
    return this.available;
  }

  /**
   * Brings the connection in line with the player's current grant.
   *
   * Called whenever the phase changes, and again shortly after, since the
   * server may still be going by what the host told it a moment before. A
   * changed channel means tearing the old connection down and building a new
   * one, because channels are separate LiveKit rooms — that separation is what
   * stops night Mafia audio reaching the Town.
   *
   * `ghost` is a player who knows they are dead, whatever the server thinks.
   */
  async sync(roomId: string, userId: string, ghost = false): Promise<void> {
    if (!(await this.checkAvailability())) return;
    if (this.connecting) {
      this.next = [roomId, userId, ghost];
      return;
    }
    this.connecting = true;
    try {
      // Dying cuts you off mid-word, not once the server has caught up.
      if (ghost && this.status.channel !== 'dead') await this.disconnect();
      await this.join(roomId, userId, ghost);
    } finally {
      this.connecting = false;
      const { next } = this;
      this.next = null;
      if (next) void this.sync(...next);
    }
  }

  private async join(roomId: string, userId: string, ghost: boolean): Promise<void> {
    const { visit } = this;
    let grant: VoiceGrant;
    try {
      const res = await fetch(`${SERVER_URL}/api/voice-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId, userId }),
      });
      if (!res.ok) {
        // 409 just means the host has not published state yet; try again later.
        if (res.status !== 409) this.emit({ error: 'Voice unavailable' });
        return;
      }
      grant = await res.json();
    } catch {
      this.emit({ error: 'Could not reach the voice service' });
      return;
    }
    if (visit !== this.visit) return;
    // The server has not heard the news yet. The living must not hear a ghost.
    if (ghost && grant.channel !== 'dead') return;

    // No channel: this player has no voice right now (asleep at night).
    if (!grant.channel || !grant.token || !grant.url) {
      await this.disconnect();
      this.emit({ channel: null, canPublish: false, reason: grant.reason, error: null });
      return;
    }

    const key = `${grant.channel}:${grant.canPublish}`;
    if (this.room && this.currentKey === key) {
      this.emit({ reason: grant.reason });
      return; // Already in the right place with the right rights.
    }

    try {
      await this.disconnect();

      const { Room } = await loadLiveKit();
      const audio = new AudioContext();
      const room = new Room({ adaptiveStream: true, dynacast: true, webAudioMix: { audioContext: audio } });
      this.audio = audio;
      this.room = room;
      this.wire(room);

      await room.connect(grant.url, grant.token);
      if (visit !== this.visit) {
        await room.disconnect();
        return;
      }

      // Join muted. Audio should never start flowing without a deliberate act.
      if (grant.canPublish) {
        await room.localParticipant.setMicrophoneEnabled(false);
      }

      this.currentKey = key;
      this.emit({
        connected: true,
        channel: grant.channel,
        canPublish: grant.canPublish,
        muted: true,
        reason: grant.reason,
        error: null,
      });
      this.wakeOnTouch(room);
    } catch {
      this.emit({ connected: false, error: 'Could not join voice' });
      this.drop();
    }
  }

  /** Browsers keep a page silent until it has been touched, e.g. after a refresh. */
  private wakeOnTouch(room: Room) {
    if (room.canPlaybackAudio && this.audio?.state === 'running') return;
    const wake = () => {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
      if (this.room === room) void room.startAudio().catch(() => {});
    };
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
  }

  private wire(room: Room) {
    // Safe: wire() is only reached after loadLiveKit() has resolved.
    const { RoomEvent } = liveKitModule!;
    room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack, pub: RemoteTrackPublication, participant: RemoteParticipant) => {
      if (track.kind !== 'audio' || !this.audio) return;
      // Our own volume, ahead of the library's: it has to start where the ears
      // say, or somebody across the station would shout once as they arrive.
      const audio = this.audio;
      const voice: Voice = {
        pub,
        muffle: audio.createBiquadFilter(),
        pan: audio.createStereoPanner(),
        gain: audio.createGain(),
        heard: true,
        quietSince: 0,
      };
      voice.muffle.type = 'lowpass';
      voice.gain.gain.value = 0;
      this.voices.set(participant.identity, voice);
      (track as RemoteAudioTrack).setWebAudioPlugins([voice.muffle, voice.pan, voice.gain]);
      // Attach off-DOM: the element only needs to exist for audio to play.
      const el = track.attach();
      el.id = `voice-${participant.identity}`;
      el.style.display = 'none';
      document.body.appendChild(el);
      this.mix();
    });

    room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack, pub: RemoteTrackPublication, participant: RemoteParticipant) => {
      track.detach().forEach(el => el.remove());
      // Somebody who came straight back may already have a new one.
      if (this.voices.get(participant.identity)?.pub === pub) this.voices.delete(participant.identity);
    });

    room.on(RoomEvent.ActiveSpeakersChanged, speakers => {
      this.talking = speakers.map(s => s.identity);
      this.tellSpeaking();
    });

    room.on(RoomEvent.Disconnected, () => {
      // One that was replaced says goodbye after the new one is up.
      if (this.room !== room) return;
      this.drop();
      this.emit({ connected: false });
    });
  }

  // ── Who is how loud ───────────────────────────────────────────────────────

  /** Says how far away everybody is. Null puts them all back in the same room. */
  setEars(ears: Ears | null) {
    this.ears = ears;
    if (this.listening) clearInterval(this.listening);
    this.listening = ears ? setInterval(() => this.mix(), LISTEN_MS) : null;
    this.mix();
  }

  private mix() {
    const { audio } = this;
    if (!audio) return;
    const now = Date.now();
    for (const [id, voice] of this.voices) {
      const { volume, muffled, pan } = this.ears ? this.ears(id) : PLAIN;
      voice.heard = volume > 0.01;
      voice.gain.gain.setTargetAtTime(volume, audio.currentTime, 0.07);
      voice.muffle.frequency.setTargetAtTime(muffled ? 620 : 20000, audio.currentTime, 0.07);
      voice.pan.pan.setTargetAtTime(pan, audio.currentTime, 0.07);
      if (voice.heard) {
        voice.quietSince = 0;
        voice.pub.setEnabled(true);
      } else {
        voice.quietSince ||= now;
        if (now - voice.quietSince > FORGET_MS) voice.pub.setEnabled(false);
      }
    }
    this.tellSpeaking();
  }

  /** Only ever mentions people who can be heard: the rest is not yours to know. */
  private tellSpeaking() {
    const me = this.room?.localParticipant.identity;
    const speaking = this.talking.filter(id => id === me || this.voices.get(id)?.heard);
    if (speaking.join() !== this.status.speaking.join()) this.emit({ speaking });
  }

  // ── Your own microphone ───────────────────────────────────────────────────

  /** Keeps the microphone off for as long as there is a reason to, without forgetting it was on. */
  hold(reason: string | null) {
    if (reason === this.status.held) return;
    this.emit({ held: reason });
    void this.applyMic();
  }

  /** One change at a time, so that quick taps end on the last thing asked for. */
  private applyMic(): Promise<void> {
    this.mic = this.mic.then(async () => {
      const { room } = this;
      const { muted, held, canPublish } = this.status;
      if (!room || !canPublish) return;
      try {
        await room.localParticipant.setMicrophoneEnabled(!muted && !held);
      } catch {
        if (this.room === room) this.emit({ muted: true, error: 'Microphone unavailable' });
      }
    });
    return this.mic;
  }

  /** Returns the new muted state. */
  async toggleMute(): Promise<boolean> {
    if (!this.room || !this.status.canPublish) return true;
    this.emit({ muted: !this.status.muted, error: null });
    await this.applyMic();
    return this.status.muted;
  }

  /** Out of the room for good, whatever was still being set up. */
  leave(): Promise<void> {
    this.visit += 1;
    this.next = null;
    return this.disconnect();
  }

  private async disconnect(): Promise<void> {
    const { room } = this;
    if (!room) return;
    this.drop();
    try {
      await room.disconnect();
    } catch {
      // Already gone.
    }
    this.emit({ connected: false, channel: null, canPublish: false });
  }

  /** Forgets a connection that is over. */
  private drop() {
    for (const id of this.voices.keys()) document.getElementById(`voice-${id}`)?.remove();
    this.voices.clear();
    this.talking = [];
    this.room = null;
    this.currentKey = null;
    void this.audio?.close().catch(() => {});
    this.audio = null;
    this.emit({ speaking: [], muted: true });
  }
}

export const voiceManager = new VoiceManager();
