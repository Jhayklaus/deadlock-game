import type { StationEffect } from './types';

const MUTE_KEY = 'mafieux-muted';

class SoundManager {
  private context: AudioContext | null = null;
  private isMuted: boolean = false;
  private muteListeners = new Set<(muted: boolean) => void>();

  constructor() {
    // Remember the choice across sessions. Wrapped because storage can throw
    // in private browsing, where silently defaulting to unmuted is fine.
    try {
      this.isMuted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.isMuted = false;
    }
    // Initialize AudioContext on first user interaction if possible, 
    // or lazily when playing sound.
    try {
      const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
      if (AudioContextClass) {
        this.context = new AudioContextClass();
      }
    } catch (e) {
      console.warn('Web Audio API not supported');
    }
  }

  /** Whether sound is currently off. */
  getMuted(): boolean {
    return this.isMuted;
  }

  /** Subscribe to mute changes; returns an unsubscribe function. */
  onMuteChange(fn: (muted: boolean) => void): () => void {
    this.muteListeners.add(fn);
    return () => this.muteListeners.delete(fn);
  }

  setMuted(muted: boolean) {
    this.isMuted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Storage unavailable — the choice just will not persist.
    }

    this.muteListeners.forEach(fn => fn(muted));
  }

  toggleMuted(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  private initContext() {
    if (this.context?.state === 'suspended') {
      this.context.resume();
    }
    if (!this.context) {
       try {
        const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
        if (AudioContextClass) {
          this.context = new AudioContextClass();
        }
      } catch (e) {
        console.warn('Web Audio API not supported');
      }
    }
  }

  /** The shared context, woken if it can be. Until the player clicks something, it may not. */
  audio(): AudioContext | null {
    this.initContext();
    if (this.context?.state === 'suspended') this.armGesture();
    return this.context;
  }

  playBeep(frequency: number = 440, duration: number = 0.1, type: OscillatorType = 'sine') {
    if (this.isMuted) return;
    this.initContext();
    if (!this.context) return;

    const osc = this.context.createOscillator();
    const gain = this.context.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, this.context.currentTime);
    
    gain.gain.setValueAtTime(0.1, this.context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + duration);

    osc.connect(gain);
    gain.connect(this.context.destination);

    osc.start();
    osc.stop(this.context.currentTime + duration);
  }

  playCountdownTick() {
    // High pitched short tick for countdown
    this.playBeep(880, 0.05, 'square');
  }

  playCountdownUrgent() {
    // Urgent tick
    this.playBeep(1200, 0.1, 'sawtooth');
  }

  private gestureArmed = false;

  /**
   * Browsers refuse to start audio before the player has interacted with the
   * page, and the first thing that wants music is a phase change the player
   * did not necessarily click. Wait for the next real interaction instead of
   * giving up.
   */
  private armGesture() {
    if (this.gestureArmed || typeof window === 'undefined') return;
    this.gestureArmed = true;

    const go = () => {
      window.removeEventListener('pointerdown', go);
      window.removeEventListener('keydown', go);
      this.gestureArmed = false;
      if (!this.isMuted) this.initContext();
    };
    window.addEventListener('pointerdown', go, { once: true });
    window.addEventListener('keydown', go, { once: true });
  }

  playKillSound() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.context) return;

    // Sharp noise/impact
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(800, this.context.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, this.context.currentTime + 0.1); // Quick drop

    gain.gain.setValueAtTime(0.2, this.context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(this.context.destination);

    osc.start();
    osc.stop(this.context.currentTime + 0.1);
  }

  // ── The station ───────────────────────────────────────────────────────────

  /** One sliding note. The building block for everything below. */
  private slide(from: number, to: number, duration: number, options: {
    type?: OscillatorType; volume?: number; delay?: number;
  } = {}) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.context) return;
    const { type = 'sine', volume = 0.1, delay = 0 } = options;
    const at = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), at + duration);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + Math.min(0.02, duration / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain);
    gain.connect(this.context.destination);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }

  private noiseBuffer: AudioBuffer | null = null;

  /** A burst of filtered noise: air, metal, boots. */
  private hiss(frequency: number, duration: number, volume: number, delay = 0) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.context) return;
    if (!this.noiseBuffer) {
      this.noiseBuffer = this.context.createBuffer(1, this.context.sampleRate, this.context.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const at = this.context.currentTime + delay;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 1.1;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.context.destination);
    source.start(at, Math.random() * 0.5);
    source.stop(at + duration + 0.02);
  }

  private leftFoot = false;

  playStep() {
    this.leftFoot = !this.leftFoot;
    this.hiss(this.leftFoot ? 260 : 320, 0.07, 0.05);
  }

  playVent() {
    this.hiss(1700, 0.28, 0.13);
    this.slide(240, 90, 0.2, { type: 'square', volume: 0.05 });
  }

  playPowerDown() {
    this.slide(420, 40, 1.1, { type: 'sawtooth', volume: 0.08 });
  }

  playDoor() {
    this.hiss(700, 0.22, 0.16);
    this.slide(110, 55, 0.24, { type: 'square', volume: 0.08, delay: 0.12 });
  }

  /** Something broken has been put right. */
  playRestored() {
    this.slide(180, 520, 0.5, { type: 'triangle', volume: 0.09 });
  }

  playScan() {
    this.slide(900, 1500, 0.5, { volume: 0.07 });
    this.slide(900, 1500, 0.5, { volume: 0.03, delay: 0.3 });
  }

  playTaskDone() {
    [523, 659, 784].forEach((f, i) => this.slide(f, f, 0.18, { type: 'triangle', volume: 0.09, delay: i * 0.08 }));
  }

  /** The quieter things that can happen where you can see them. */
  playStationEffect(kind: Exclude<StationEffect, 'kill'>) {
    switch (kind) {
      case 'vent': return this.playVent();
      case 'shot':
        this.hiss(1100, 0.32, 0.42);
        this.slide(190, 42, 0.3, { type: 'square', volume: 0.16 });
        return;
      case 'shield':
        this.slide(1250, 1900, 0.35, { type: 'triangle', volume: 0.09 });
        this.slide(620, 930, 0.6, { volume: 0.07 });
        return;
      case 'morph':
        this.slide(240, 1500, 0.32, { type: 'sawtooth', volume: 0.035 });
        this.slide(1500, 300, 0.4, { type: 'square', volume: 0.025, delay: 0.2 });
        return;
      case 'gone':
        this.hiss(420, 0.5, 0.2);
        this.hiss(900, 0.3, 0.1, 0.25);
    }
  }
}


export const soundManager = new SoundManager();
