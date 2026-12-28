#!/usr/bin/env python3
"""
Deadlock's soundtrack, written as code.

Renders every track the station plays into public/audio/deadlock/. Nothing here
is sampled: each sound is built from sine waves and noise, so there is nobody
to credit and nothing to license. Change a note, run it again, listen.

    pip install numpy        # and ffmpeg on the PATH
    python3 scripts/deadlock_score.py            # everything
    python3 scripts/deadlock_score.py meltdown   # just the ones you name

One tune runs through all of it: D, F, E, A, then B flat, D, C sharp. It is a
quiet bell while you walk about, a brass line while the reactor melts, plucked
strings while people argue, a waltz if the Jester wins.

Loops are written into a buffer that wraps round, echoes and reverb included, so
the end runs into the beginning with nothing to hide. Each file then carries a
little of its own end before the start and of its start after the end, because
mp3 pads both. See LOOPS in src/lib/station/score.ts, which must agree with the
lengths printed here.
"""
import pathlib
import subprocess
import sys

import numpy as np

SR = 44100
OUT = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'audio' / 'deadlock'
PAD = 1.0  # seconds of overlap on each side of a loop
rng = np.random.default_rng(7)

NAMES = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6,
         'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}


def hz(note):
    """'D4' or a midi number, to a frequency."""
    if isinstance(note, str):
        note = 12 * (int(note[-1]) + 1) + NAMES[note[:-1]]
    return 440.0 * 2 ** ((note - 69) / 12)


def up(note, semitones):
    return 12 * (int(note[-1]) + 1) + NAMES[note[:-1]] + semitones


# ── The desk ─────────────────────────────────────────────────────────────────

class Mix:
    """A stereo buffer. If it loops, anything past the end comes back in at the start."""

    def __init__(self, seconds, loop=False):
        self.n = int(round(seconds * SR))
        self.loop = loop
        self.dry = np.zeros((2, self.n))
        self.wet = np.zeros((2, self.n))
        self.echo = np.zeros((2, self.n))

    def _put(self, bus, x, at):
        i = int(round(at * SR))
        if self.loop:
            i %= self.n
            while x.shape[1] > 0:
                k = min(self.n - i, x.shape[1])
                bus[:, i:i + k] += x[:, :k]
                x, i = x[:, k:], 0
        elif i < self.n:
            if i < 0:
                x, i = x[:, -i:], 0
            k = min(self.n - i, x.shape[1])
            bus[:, i:i + k] += x[:, :k]

    def add(self, x, at, gain=1.0, pan=0.0, wet=0.0, echo=0.0):
        if x.ndim == 1:
            a = (pan + 1) * np.pi / 4
            x = np.stack([x * np.cos(a), x * np.sin(a)]) * 1.2
        x = x * gain
        self._put(self.dry, x, at)
        if wet:
            self._put(self.wet, x * wet, at)
        if echo:
            self._put(self.echo, x * echo, at)

    def _convolve(self, x, ir):
        n = self.n if self.loop else self.n + ir.shape[1]
        if self.loop and ir.shape[1] > n:
            ir = ir[:, :n]
        y = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)
        return y[:, :self.n]

    def render(self, room=2.2, tone=5200, delay=None, feedback=0.45, duck=None):
        echo = self.echo
        if delay:
            taps = np.zeros((2, int(SR * delay * 8) + 1))
            for k in range(1, 8):
                # Ping, pong
                taps[k % 2, int(SR * delay * k)] = feedback ** k
                taps[(k + 1) % 2, int(SR * delay * k)] = feedback ** k * 0.25
            mono = np.stack([echo.mean(0)] * 2)
            echo = lowpass(self._convolve(mono, taps), 3200, self.loop)
        out = self.dry + self._convolve(self.wet + echo * 0.35, reverb(room, tone)) + echo
        if duck is not None:
            out = out * duck
        return out


def reverb(seconds, tone):
    """A room: noise that dies away, darker as it goes."""
    n = int(seconds * 1.4 * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal((2, n))
    bright = lowpass(ir, tone, False) * np.exp(-t * 6.9 / seconds * 1.5)
    dark = lowpass(ir, tone * 0.28, False) * np.exp(-t * 6.9 / seconds) * 1.6
    ir = bright + dark
    ir[:, :int(0.012 * SR)] = 0
    ir = highpass(ir, 160, False)
    return ir / np.sqrt((ir ** 2).sum(axis=1, keepdims=True)) * 0.55


def _shape(x, curve, loop):
    n = x.shape[-1]
    size = n if loop else n + SR // 2
    f = np.fft.rfftfreq(size, 1 / SR)
    return np.fft.irfft(np.fft.rfft(x, size) * curve(f), size)[..., :n]


def lowpass(x, cut, loop=False, order=2):
    return _shape(x, lambda f: 1 / np.sqrt(1 + (f / cut) ** (2 * order)), loop)


def highpass(x, cut, loop=False, order=2):
    return _shape(x, lambda f: 1 / np.sqrt(1 + (cut / np.maximum(f, 1e-6)) ** (2 * order)), loop)


def bandpass(x, lo, hi, loop=False):
    return highpass(lowpass(x, hi, loop), lo, loop)


def env(n, attack, release, curve=1.0):
    """Up over `attack` seconds, down over the last `release`."""
    e = np.ones(n)
    a = min(n, max(1, int(attack * SR)))
    r = min(n, max(1, int(release * SR)))
    e[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 1.5
    e[n - r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 1.5
    return e ** curve


def sweep(points, n):
    """A line through (seconds, value) points."""
    t = np.arange(n) / SR
    return np.interp(t, [p[0] for p in points], [p[1] for p in points])


# ── Instruments ──────────────────────────────────────────────────────────────

def saws(freq, seconds, cut, voices=5, spread=0.11, odd=False, most=60):
    """
    Detuned saw waves through a filter that can move.

    Built a harmonic at a time, so the filter is just how loud each one is, and
    nothing ever folds back over the top of the hearing range.
    """
    n = int(seconds * SR)
    t = np.arange(n) / SR
    freq = np.broadcast_to(np.asarray(freq, float), (n,)) if np.ndim(freq) else np.full(n, float(freq))
    cut = np.broadcast_to(np.asarray(cut, float), (n,))
    phase = 2 * np.pi * np.cumsum(freq) / SR
    base = freq.max()
    top = int(min(most, 16000 / base, cut.max() * 3.2 / freq.min()))
    out = np.zeros((2, n))
    for v in range(voices):
        off = (v - (voices - 1) / 2) / max(1, (voices - 1) / 2)
        ratio = 2 ** (off * spread / 12)
        start = rng.uniform(0, 2 * np.pi)
        pan = off * 0.8 * (1 if v % 2 else -1)
        left, right = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        voice = np.zeros(n)
        ph = phase * ratio + start
        for h in range(1, max(2, top + 1), 2 if odd else 1):
            f = freq * h
            voice += np.sin(ph * h) / h / np.sqrt(1 + (f / cut) ** 6)
        out[0] += voice * left
        out[1] += voice * right
    return out / np.sqrt(voices) * 0.55


def sub(freq, seconds, attack=0.008, release=0.08, drive=1.6, start=None, glide=0.06):
    """A deep sine, warmed until small speakers can find it."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    f = np.full(n, float(freq))
    if start:
        f = freq + (start - freq) * np.exp(-t / glide)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR)
    return np.tanh(x * drive) / np.tanh(drive) * env(n, attack, release)


def bell(freq, seconds, hard=2.6, ratio=3.5, decay=1.0):
    """Two sines, one bending the other. Glass, more or less, depending on `hard`."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    mod = np.sin(2 * np.pi * freq * ratio * t) * hard * np.exp(-t * 5 / decay)
    x = np.sin(2 * np.pi * freq * t + mod) + 0.28 * np.sin(2 * np.pi * freq * 2.001 * t) * np.exp(-t * 4 / decay)
    return x * np.exp(-t * 2.4 / decay) * env(n, 0.003, min(0.2, seconds / 3)) * 0.6


def toll(freq, seconds):
    """A big, slightly wrong church bell."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for ratio, level, die in [(0.5, .7, .5), (1, 1, .8), (1.19, .75, 1.1), (1.5, .45, 1.4), (2, .7, 1.7),
                              (2.51, .3, 2.4), (2.66, .28, 2.6), (3.01, .24, 3), (4.1, .16, 4.2), (5.4, .1, 6)]:
        x += level * np.sin(2 * np.pi * freq * ratio * t + rng.uniform(0, 6)) * np.exp(-t * die)
    return x * env(n, 0.002, 0.4) * 0.3


def pluck(freq, seconds, bright=9, decay=1.0):
    """A string, plucked with the flat of the finger."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for h in range(1, bright + 1):
        if freq * h > 15000:
            break
        x += np.sin(2 * np.pi * freq * h * (1 + 0.0004 * h * h) * t) / h ** 1.25 * np.exp(-t * (3.2 + 2.1 * h) / decay)
    return x * env(n, 0.002, min(0.05, seconds / 4)) * 0.6


def choir(freq, seconds, attack=1.0, release=1.5):
    """People who are not there, singing 'ah'."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    for v in range(6):
        wob = 1 + 0.0035 * np.sin(2 * np.pi * (4.6 + v * 0.23) * t + v) + (v - 2.5) * 0.0017
        ph = 2 * np.pi * np.cumsum(freq * wob) / SR + v
        x = np.zeros(n)
        for h in range(1, int(min(26, 6000 / freq)) + 1):
            f = freq * h
            vowel = sum(g * np.exp(-((f - c) / w) ** 2) for c, w, g in [(700, 190, 1), (1120, 210, .55), (2600, 420, .22)])
            x += np.sin(ph * h) * (vowel + 0.06) / h ** 0.35
        pan = (v - 2.5) / 3
        out[0] += x * np.cos((pan + 1) * np.pi / 4)
        out[1] += x * np.sin((pan + 1) * np.pi / 4)
    return out * env(n, attack, release) * 0.16


def noise(seconds):
    return rng.standard_normal(int(seconds * SR))


def kick(hard=1.0, tail=0.34, low=46):
    n = int((tail + 0.1) * SR)
    t = np.arange(n) / SR
    f = low + 150 * np.exp(-t * 38) + 900 * hard * np.exp(-t * 320)
    x = np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * (1.5 + hard)) * np.exp(-t * 5 / tail * 0.8)
    return x * env(n, 0.001, 0.06) * 0.9


def snare(tone=190, tail=0.2, snap=1.0):
    n = int((tail + 0.15) * SR)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * (tone * t + 14 * (1 - np.exp(-t * 60)))) * np.exp(-t * 26)
    wires = bandpass(rng.standard_normal(n), 1300, 9500) * np.exp(-t * 6 / tail)
    return (body * 0.7 + wires * 0.55 * snap) * env(n, 0.001, 0.05)


def rim():
    n = int(0.09 * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 1720 * t) * 0.5 + np.sin(2 * np.pi * 690 * t)) * np.exp(-t * 85) * 0.6


def hat(tail=0.035, tone=7800):
    n = int(tail * 5 * SR)
    t = np.arange(n) / SR
    return highpass(rng.standard_normal(n), tone, order=4) * np.exp(-t / tail) * 0.42


def crash(seconds=2.6):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    x = np.stack([highpass(rng.standard_normal(n), 3600) for _ in range(2)])
    return x * np.exp(-t * 2.6 / seconds * 1.6) * env(n, 0.002, 0.5) * 0.35


def riser(seconds, lo=300, hi=7000):
    """Air rushing in."""
    n = int(seconds * SR)
    out = np.zeros((2, n))
    steps = 24
    edges = np.linspace(0, n, steps + 1).astype(int)
    fade = int(0.03 * SR)
    src = rng.standard_normal((2, n + fade))
    for k in range(steps):
        a, b = edges[k], min(n + fade, edges[k + 1] + fade)
        cut = lo * (hi / lo) ** (k / (steps - 1))
        piece = bandpass(src[:, a:b], cut * 0.6, cut * 1.5)
        w = np.ones(b - a)
        w[:fade] *= np.linspace(0, 1, fade)
        w[-fade:] *= np.linspace(1, 0, fade)
        end = min(n, b)
        out[:, a:end] += (piece * w)[:, :end - a]
    return out * np.linspace(0, 1, n) ** 2.2 * 0.6


def boom(seconds=3.0, low=32):
    """Something very large, landing."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    f = low + 70 * np.exp(-t * 9)
    x = np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * 2.6) * np.exp(-t * 3.4 / seconds * 1.4)
    grit = lowpass(rng.standard_normal(n), 420) * np.exp(-t * 7) * 1.4
    return (x + grit) * env(n, 0.002, 0.5) * 0.85


def braam(notes, seconds, peak=1500):
    """The brass every film trailer has owned since 2010."""
    n = int(seconds * SR)
    cut = sweep([(0, 260), (0.09, peak), (seconds * 0.4, peak * 0.42), (seconds, 170)], n)
    x = sum(saws(hz(k), seconds, cut, voices=7, spread=0.2) for k in notes)
    return np.tanh(x * 1.5) * env(n, 0.03, seconds * 0.55) * 0.55


def pad(notes, seconds, cut=900, attack=1.2, release=1.6, spread=0.12, voices=5):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    move = cut * (1 + 0.28 * np.sin(2 * np.pi * t / max(4.0, seconds) - np.pi / 2))
    x = sum(saws(hz(k), seconds, move, voices=voices, spread=spread, most=26) for k in notes)
    return x * env(n, attack, release) / np.sqrt(len(notes)) * 0.5


def pump(n, beat, depth=0.35, shape=5.0, loop_from=0.0):
    """Everything ducking out of the way of the kick."""
    t = (np.arange(n) / SR - loop_from) % beat
    return 1 - depth * np.exp(-t * shape / beat)


# ── The tune ─────────────────────────────────────────────────────────────────

# (beat, length in beats, note), over four bars of four.
TUNE = [(0, 1.5, 'D5'), (1.5, .5, 'F5'), (2, 1, 'E5'), (3, 3, 'A4'),
        (8, 1.5, 'Bb4'), (9.5, .5, 'D5'), (10, 3, 'C#5')]


# ── Tracks ───────────────────────────────────────────────────────────────────

def station():
    """Walking about. Half-time, roomy, a little too calm."""
    bpm, bars = 92, 32
    beat = 60 / bpm
    m = Mix(bars * 4 * beat, loop=True)
    chords = [(['D3', 'A3', 'C4', 'F4'], 'D2'), (['Bb2', 'F3', 'A3', 'D4'], 'Bb1'),
              (['G2', 'D3', 'Bb3', 'F4'], 'G1'), (['A2', 'E3', 'G3', 'C#4'], 'A1')]

    for bar in range(0, bars, 2):
        notes, root = chords[(bar // 2) % 4]
        at = bar * 4 * beat
        section = bar // 8
        m.add(pad(notes, 8.6 * beat, cut=[620, 820, 1050, 700][section], attack=1.4, release=1.8), at, 0.26, wet=0.35)
        # The hum of the place
        m.add(sub(hz(root), 7.6 * beat, attack=0.5, release=1.2, drive=1.2), at, 0.15 if section in (0, 3) else 0.08)

    # Bass: long notes that lean into the next chord
    for bar in range(8, 32):
        notes, root = chords[(bar // 2) % 4]
        r, at = hz(root), bar * 4 * beat
        busy = 16 <= bar < 24
        m.add(sub(r, 1.35 * beat, drive=2.3), at, 0.4)
        m.add(sub(r, .4 * beat, drive=2.3), at + 1.75 * beat, 0.3)
        if bar % 2 == 0:
            m.add(sub(r, 1.1 * beat, drive=2.3), at + 2.5 * beat, 0.32)
        else:
            m.add(sub(r * 1.4983, .7 * beat, drive=2.3), at + 2.5 * beat, 0.28)
            m.add(sub(r, .6 * beat, drive=2.3, start=r * 1.4983), at + 3.25 * beat, 0.28)
        if busy:
            m.add(sub(r * 2, .22 * beat, drive=3), at + 3.75 * beat, 0.16)

    # Drums come in with the bass and thin out again before the loop turns
    for bar in range(4, 32):
        at = bar * 4 * beat
        full = 8 <= bar < 30
        if full:
            m.add(kick(0.7), at, 0.55)
            m.add(kick(0.5), at + 1.75 * beat, 0.34)
            if bar % 2:
                m.add(kick(0.5), at + 3.5 * beat, 0.32)
            m.add(snare(182, 0.22), at + 2 * beat, 0.34, wet=0.32)
            m.add(rim(), at + 2 * beat, 0.16, 0.2)
        for k in range(16):
            # Pushed a hair late on the off-beats
            swing = 0.055 * beat if k % 2 else 0
            level = [.20, .06, .12, .07][k % 4] * (0.8 if bar < 8 else 1)
            if rng.random() < 0.88:
                m.add(hat(0.018 if k % 4 else 0.03), at + k * beat / 4 + swing, level * rng.uniform(.75, 1.1), 0.3)
        if bar % 4 == 3 and full:
            for k in range(6):
                m.add(hat(0.016), at + (3 + k / 6) * beat, 0.06 + 0.022 * k, -0.25)
        if bar % 8 == 6:
            m.add(hat(0.16, 6200), at + 3.5 * beat, 0.15, -0.2, wet=0.2)

    # Arpeggio, wandering across the room
    for bar in range(4, 32):
        if 24 <= bar < 28:
            continue
        notes, _ = chords[(bar // 2) % 4]
        for k, pick in enumerate([0, 2, 3, 1, 2, 3, 2, 1]):
            if (bar * 8 + k) % 7 == 5:
                continue
            f = hz(up(notes[pick], 12))
            m.add(pluck(f, 0.7, bright=5), bar * 4 * beat + k * beat / 2, 0.13, np.sin(bar + k * 0.8) * 0.7, wet=0.25, echo=0.42)

    # The tune, on glass
    for start in (0, 16, 20, 28):
        for at, length, note in TUNE:
            f = hz(note)
            m.add(bell(f, max(1.6, length * beat + 1.2), hard=1.7, decay=1.5), (start * 4 + at) * beat, 0.17, -0.12, wet=0.6, echo=0.4)
            if start == 20:
                m.add(bell(f * 2, 1.4, hard=0.8), (start * 4 + at) * beat, 0.045, 0.4, wet=0.7, echo=0.4)

    # Something pinging, somewhere below you
    for bar in range(0, bars, 4):
        m.add(bell(hz('A6'), 1.8, hard=0.3, ratio=1.0, decay=0.7), (bar * 4 + 6.5) * beat, 0.05, 0.6, wet=1.1, echo=0.7)

    air = bandpass(np.stack([noise(m.n / SR)[:m.n], noise(m.n / SR)[:m.n]]), 140, 900, True)
    m.dry += air * 0.012
    return m.render(room=3.2, tone=4200, delay=0.75 * beat, feedback=0.5), m.n


def dark():
    """The lights are out. Mostly a heartbeat."""
    beat = 60 / 56
    m = Mix(24 * beat, loop=True)
    for k in range(24):
        for off, g in ((0, 1.0), (0.27, 0.66)):
            m.add(kick(0.12, 0.26, 38), k * beat + off * beat, 0.62 * g * (0.82 + 0.18 * np.sin(k * np.pi / 12)))
    for k, notes in enumerate((['D2', 'A2', 'Eb3'], ['D2', 'Ab2', 'D3'], ['D2', 'A2', 'E3'], ['C#2', 'G2', 'E3'])):
        m.add(pad(notes, 7.6 * beat, cut=420, attack=2.2, release=2.4, spread=0.22), k * 6 * beat, 0.4, wet=0.5)
    for k, note in enumerate(('A4', 'Bb4', 'G#4', 'A4')):
        m.add(choir(hz(note), 6.2 * beat, 2.4, 2.6), (k * 6 + 2) * beat, 0.15, wet=0.9)
    # The hull, settling
    for at, f, pan in ((3.4, 91, -.7), (8.7, 74, .6), (14.2, 117, -.3), (19.6, 83, .8)):
        n = int(1.8 * SR)
        t = np.arange(n) / SR
        bend = f * (1 + 0.16 * np.sin(2 * np.pi * 0.9 * t) + 0.05 * np.sin(2 * np.pi * 7 * t))
        groan = saws(bend, 1.8, 900, voices=2, spread=0.4).mean(0) * env(n, 0.5, 0.9)
        m.add(bandpass(groan, 200, 1500), at * beat, 0.42, pan, wet=1.3)
    for at, note in ((5, 'D6'), (11, 'C#6'), (17, 'F6'), (22.5, 'E6')):
        m.add(bell(hz(note), 2.4, hard=0.5, decay=1.2), at * beat, 0.05, rng.uniform(-.8, .8), wet=1.2, echo=0.6)
    hiss = bandpass(np.stack([noise(m.n / SR)[:m.n], noise(m.n / SR)[:m.n]]), 300, 2400, True)
    t = np.arange(m.n) / m.n
    m.dry += hiss * 0.014 * (1 + 0.8 * np.sin(2 * np.pi * 3 * t))
    return m.render(room=4.5, tone=2600, delay=beat * 0.5, feedback=0.55), m.n


def meltdown():
    """
    Forty-five seconds, exactly as long as the reactor takes.

    128 beats a minute makes that 24 bars, so the last bar runs out as the clock
    does, and what lands on the next downbeat is the explosion. It never loops:
    the game starts it wherever the countdown happens to be.
    """
    beat = 60 / 128
    m = Mix(24 * 4 * beat + 4.5)
    n = m.n

    def siren(at, bars_, gain):
        size = int(bars_ * 4 * beat * SR)
        t = np.arange(size) / SR
        f = 415 * 2 ** (0.5 * (0.5 - 0.5 * np.cos(2 * np.pi * t / (2 * beat * 2))))
        x = saws(f, size / SR, 1500, voices=3, spread=0.1, odd=True)[:, :size]
        m.add(x * env(size, 0.02, 0.1), at, gain, wet=0.35)

    m.add(boom(3.2), 0, 0.85, wet=0.25)
    m.add(braam(['D2', 'A2', 'D3', 'Eb3'], 3.2), 0, 0.6, wet=0.3)
    m.add(crash(), 0, 0.5, wet=0.2)
    siren(0, 4, 0.12)
    siren(4 * 4 * beat, 4, 0.055)
    siren(16 * 4 * beat, 7.5, 0.06)

    # Bass: the same note, over and over, until it climbs
    roots = ['D2'] * 8 + ['D2', 'D2', 'F2', 'E2'] * 2 + ['D2', 'D2', 'F2', 'E2', 'G2', 'G#2', 'A2', 'Bb2']
    for bar, root in enumerate(roots):
        r = hz(root)
        for k in range(16):
            at = (bar * 4 + k / 4) * beat
            if bar == 23 and k >= 12:
                break
            if bar < 8 and k % 2:
                continue
            open_ = 260 + 110 * bar + (420 if k % 4 == 0 else 0)
            octave = 2 if bar >= 8 and k % 4 == 3 else 1
            length = 0.23 * beat if bar >= 8 else 0.42 * beat
            size = int(length * SR)
            x = saws(r * octave, length, np.linspace(open_ * 1.5, open_ * 0.5, size), voices=3, spread=0.09)
            m.add(np.tanh(x * 1.6) * env(size, 0.003, 0.03), at, 0.3)
            if k % 4 == 0:
                m.add(sub(r, 0.8 * beat, drive=2.0), at, 0.24)

    for bar in range(24):
        at = bar * 4 * beat
        # A clock, always
        for k in range(8 if bar < 16 else 16):
            step = beat / (2 if bar < 16 else 4)
            if bar == 23 and k * step >= 3 * beat:
                break
            m.add(rim(), at + k * step, 0.2 if k % 2 == 0 else 0.11, 0.4 if k % 2 else -0.4, wet=0.15)
        if bar < 4:
            continue
        for b in range(4):
            if bar == 23 and b == 3:
                break
            if bar >= 8 or b % 2 == 0:
                m.add(kick(1.0, 0.26, 50), at + b * beat, 0.62)
            if bar >= 8:
                m.add(hat(0.05, 7000), at + (b + 0.5) * beat, 0.26, 0.2)
                for k in range(4):
                    m.add(hat(0.018), at + (b + k / 4) * beat, 0.1, -0.3)
            if bar >= 12 and b % 2 == 1:
                m.add(snare(205, 0.17), at + b * beat, 0.42, wet=0.25)
        if bar in (7, 15):
            for k in range(16):
                m.add(snare(200 + k * 5, 0.08), at + (2 + k / 8) * beat, 0.08 + 0.022 * k, wet=0.2)
        if bar in (8, 12, 16, 20):
            m.add(crash(), at, 0.42, wet=0.2)
            m.add(boom(1.6, 38), at, 0.45)

    # The tune, on brass, twice, the second time too high for comfort
    for start, lift, gain in ((8, -12, 0.27), (12, -12, 0.3), (16, 0, 0.27), (20, 3, 0.29)):
        for at, length, note in TUNE:
            seconds = length * beat * (0.96 if length > 1 else 0.9)
            size = int(seconds * SR)
            cut = sweep([(0, 700), (0.05, 2600), (seconds, 1100)], size)
            f = hz(up(note, lift))
            x = saws(f, seconds, cut, voices=5, spread=0.13) + 0.6 * saws(f / 2, seconds, cut * 0.8, voices=3)
            m.add(np.tanh(x * 1.3) * env(size, 0.012, 0.06), (start * 4 + at) * beat, gain, wet=0.3)

    # Strings, screwing themselves tighter
    for k, (bar, notes) in enumerate(((4, ['D4', 'Eb4']), (8, ['D4', 'A4']), (12, ['F4', 'Bb4']), (16, ['G#4', 'D5']), (20, ['A4', 'Eb5', 'Bb5']))):
        length = 4 * 4 * beat
        size = int(length * SR)
        shiver = 0.62 + 0.38 * np.sign(np.sin(2 * np.pi * np.arange(size) / SR / (beat / 4)))
        x = pad(notes, length, cut=1500 + 500 * k, attack=1.2, release=0.2, spread=0.16)[:, :size]
        m.add(x * lowpass(shiver, 40), bar * 4 * beat, 0.24 + 0.03 * k, wet=0.35)

    m.add(riser(7 * 4 * beat, 250, 8500), 16 * 4 * beat, 0.42, wet=0.2)
    for k in range(24):
        m.add(snare(180 + k * 7, 0.07), (22 * 4 + 4 + k / 8) * beat, 0.07 + 0.013 * k, wet=0.2)

    # One beat of nothing. Then everything.
    end = 24 * 4 * beat
    m.add(boom(4.4, 27), end, 1.35, wet=0.4)
    m.add(boom(2.0, 60), end + 0.05, 0.7, wet=0.3)
    m.add(braam(['D1', 'D2', 'Ab2'], 4.2, 1100), end, 0.7, wet=0.4)
    m.add(crash(4.2), end, 1.1, wet=0.4)
    rubble = lowpass(np.stack([noise(4.4), noise(4.4)]), 900) * np.exp(-np.arange(int(4.4 * SR)) / SR * 1.1)
    m.add(rubble, end, 0.8, wet=0.3)
    duck = np.ones(n)
    a, b = int(8 * 4 * beat * SR), int(end * SR)
    duck[a:b] = pump(b - a, beat, 0.22, 6)
    return m.render(room=1.9, tone=5200, duck=duck), None


def argument(voting):
    """Meetings. The vote is the same sixteen bars with the walls closing in."""
    beat = 60 / 100
    m = Mix(16 * 4 * beat, loop=True)
    chords = [(['D3', 'F3', 'A3'], 'D2'), (['D3', 'F3', 'Bb3'], 'Bb1'),
              (['E3', 'G3', 'Bb3'], 'G1'), (['E3', 'G3', 'C#4'], 'A1')]
    for bar in range(16):
        notes, root = chords[(bar // 2) % 4]
        at = bar * 4 * beat
        if bar % 2 == 0:
            m.add(pad(notes, 8.5 * beat, cut=520 if not voting else 800, attack=1.0, release=1.2), at, 0.2, wet=0.4)
        # Tick, tock
        for b in range(4):
            m.add(rim(), at + b * beat, 0.17, -0.35, wet=0.3)
            m.add(rim()[::1] * 0.8, at + (b + .5) * beat, 0.09, 0.35, wet=0.3)
        for k in range(8):
            size = int(0.3 * beat * SR)
            level = 0.3 if k % 4 == 0 else 0.2
            x = saws(hz(root) * 1.0, 0.3 * beat, np.linspace(520, 170, size), voices=3, spread=0.06) * env(size, 0.004, 0.07)
            m.add(np.tanh(x * 1.4), at + k * beat / 2, level)
            if k in (0, 3, 6):
                m.add(sub(hz(root), 0.42 * beat, drive=1.8), at + k * beat / 2, 0.2)
        # Plucked strings, two by two, like people exchanging looks
        shape = [0, None, 2, 1, None, 2, None, 1] if bar % 2 == 0 else [2, None, 1, None, 0, 1, None, None]
        for k, pick in enumerate(shape):
            if pick is None:
                continue
            m.add(pluck(hz(up(notes[pick], 12)), 0.45, bright=7, decay=0.7), at + k * beat / 2, 0.23, 0.35 if k % 2 else -0.25, wet=0.35, echo=0.16)
    for start in (4, 12):
        for at, length, note in TUNE:
            m.add(pluck(hz(note), 0.9, bright=8), (start * 4 + at) * beat, 0.3, 0.1, wet=0.45, echo=0.22)
            if voting:
                m.add(bell(hz(up(note, 12)), 1.2, hard=1.2), (start * 4 + at) * beat, 0.05, 0.3, wet=0.6)
    if voting:
        for bar in range(16):
            at = bar * 4 * beat
            for b in range(4):
                m.add(kick(0.35, 0.24, 42), at + b * beat, 0.42)
                m.add(kick(0.2, 0.2, 42), at + (b + .75) * beat, 0.2)
                for k in range(4):
                    m.add(hat(0.014), at + (b + k / 4) * beat, 0.11 if k % 2 else 0.17, 0.25)
            m.add(snare(170, 0.16, 0.8), at + 3 * beat, 0.24, wet=0.4)
            notes, _ = chords[(bar // 2) % 4]
            for k in range(16):
                size = int(0.2 * beat * SR)
                x = saws(hz(up(notes[[0, 1, 2, 1][k % 4]], 12)), 0.2 * beat, 1700 + 60 * bar, voices=3, spread=0.1) * env(size, 0.006, 0.04)
                m.add(x, at + k * beat / 4, 0.085 + 0.003 * bar, wet=0.25)
        for start in (6, 14):
            m.add(riser(8 * beat, 300, 5200), start * 4 * beat, 0.16, wet=0.2)
    return m.render(room=2.0, tone=4200, delay=0.75 * beat, feedback=0.35), m.n


def report():
    """Somebody has found somebody."""
    m = Mix(6.5)
    n = int(0.42 * SR)
    m.add(riser(0.42, 500, 6000) * 1.6, 0, 0.6)
    hit = 0.42
    m.add(boom(4.5, 30), hit, 1.0, wet=0.3)
    m.add(braam(['D1', 'D2', 'A2', 'Eb3'], 3.6, 1900), hit, 0.8, wet=0.4)
    m.add(crash(3), hit, 0.5, wet=0.3)
    # Strings, dug in with the heel of the bow
    for k, note in enumerate(('A5', 'Bb5', 'Eb6', 'E6')):
        size = int(2.4 * SR)
        t = np.arange(size) / SR
        f = hz(note) * (1 - 0.05 * np.clip((t - 0.5) / 1.9, 0, 1)) * (1 + 0.006 * np.sin(2 * np.pi * 6.5 * t))
        x = saws(f, 2.4, sweep([(0, 6500), (0.4, 3800), (2.4, 900)], size), voices=4, spread=0.24)
        m.add(x * env(size, 0.008, 1.9), hit, 0.11, (k - 1.5) * 0.4, wet=0.6)
    m.add(boom(2.5, 34), hit + 0.62, 0.65, wet=0.3)
    # For whom
    for at, note, g in ((0.62, 'D3', .8), (2.2, 'F3', .55), (3.5, 'E3', .5)):
        m.add(toll(hz(note), 3.6), hit + at, g, wet=0.8)
    return m.render(room=3.4, tone=5200), None


def emergency():
    """The red button."""
    m = Mix(5.2)
    for k in range(3):
        at = k * 0.42
        size = int(0.34 * SR)
        t = np.arange(size) / SR
        for f, g in ((311, .5), (440, .5)):
            x = saws(f * (1 + 0.012 * np.exp(-t * 14)), 0.34, 2600, voices=3, spread=0.09, odd=True)
            m.add(np.tanh(x * 2.2) * env(size, 0.006, 0.06), at, g * 0.42, wet=0.3)
        m.add(kick(1.0, 0.3, 48), at, 0.7, wet=0.1)
    m.add(boom(3.2, 34), 1.26, 0.85, wet=0.3)
    m.add(braam(['D2', 'A2', 'D3', 'F3'], 2.8, 1300), 1.26, 0.6, wet=0.35)
    m.add(crash(2.4), 1.26, 0.35, wet=0.3)
    m.add(toll(hz('D3'), 3), 1.26, 0.4, wet=0.6)
    return m.render(room=2.6, tone=5000), None


def reveal():
    """Turning your card over."""
    m = Mix(7.5)
    m.add(boom(3.4, 31), 0.05, 0.7, wet=0.3)
    m.add(pad(['D3', 'A3', 'E4', 'F4'], 6.4, cut=1100, attack=0.5, release=3.4), 0.05, 0.42, wet=0.5)
    m.add(choir(hz('D4'), 5.6, 0.9, 3.2), 0.2, 0.2, wet=0.9)
    m.add(choir(hz('A4'), 5.4, 1.2, 3.0), 0.3, 0.15, wet=0.9)
    beat = 0.56
    for at, length, note in TUNE[:4]:
        m.add(bell(hz(note), 3.0, hard=1.9, decay=1.7), 0.35 + at * beat, 0.32, -0.1, wet=0.7, echo=0.35)
    m.add(kick(0.2, 0.3, 40), 3.3, 0.5)
    m.add(kick(0.2, 0.3, 40), 3.55, 0.34)
    return m.render(room=3.6, tone=4800, delay=0.42, feedback=0.4), None


def death():
    """You, specifically."""
    m = Mix(4.6)
    m.add(boom(2.6, 34), 0, 0.95, wet=0.25)
    for k, note in enumerate(('D5', 'Eb5', 'A5')):
        size = int(1.5 * SR)
        x = saws(hz(note) * np.linspace(1, 0.8, size) ** 1.2, 1.5, sweep([(0, 6000), (0.2, 2600), (1.5, 500)], size), voices=4, spread=0.3)
        m.add(x * env(size, 0.004, 1.3), 0, 0.2, (k - 1) * 0.5, wet=0.4)
    for at, g in ((0.95, .7), (1.2, .45), (2.05, .5), (2.32, .3), (3.35, .28)):
        m.add(kick(0.1, 0.26, 38), at, g, wet=0.15)
    m.add(choir(hz('D4'), 3.6, 1.0, 2.2), 0.8, 0.16, wet=1.0)
    return m.render(room=3.2, tone=3600), None


def eject():
    """The airlock, and then a very long way down."""
    m = Mix(6.4)
    t = np.arange(int(1.5 * SR)) / SR
    gust = bandpass(np.stack([noise(1.5), noise(1.5)]), 350, 5200) * np.exp(-t * 2.4) * env(len(t), 0.03, 0.5)
    m.add(gust, 0.1, 0.42, wet=0.3)
    m.add(boom(2.4, 36), 0.08, 0.7, wet=0.3)
    size = int(5.6 * SR)
    fall = np.geomspace(hz('A3'), hz('D2'), size)
    m.add(saws(fall, 5.6, 620, voices=5, spread=0.2) * env(size, 0.7, 3.0), 0.3, 0.3, wet=0.6)
    m.add(pad(['D3', 'F3', 'A3'], 5.6, cut=700, attack=1.6, release=2.8), 0.6, 0.35, wet=0.6)
    for at, note in ((1.5, 'D5'), (2.3, 'F5'), (2.75, 'E5'), (3.4, 'A4')):
        m.add(bell(hz(note), 2.8, hard=1.0, decay=1.6), at, 0.22, 0.2, wet=1.1, echo=0.5)
    return m.render(room=4.2, tone=3800, delay=0.5, feedback=0.5), None


def win():
    """The same tune, let out into the light. D major, and it means it."""
    beat = 60 / 112
    m = Mix(9.0)
    bright = [(0, 1, 'D5'), (1, .5, 'F#5'), (1.5, .5, 'E5'), (2, 1, 'A5'), (3, .5, 'B5'), (3.5, .5, 'A5'), (4, 1, 'F#5'), (5, 1, 'A5'), (6, 5, 'D6')]
    for at, length, note in bright:
        seconds = length * beat + 0.12
        size = int(seconds * SR)
        cut = sweep([(0, 900), (0.05, 4200), (seconds, 1900)], size)
        for lift, g in ((0, .28), (-12, .24), (-5 if note != 'D6' else -8, .13)):
            x = saws(hz(up(note, lift)), seconds, cut, voices=5, spread=0.1)
            m.add(x * env(size, 0.012, 0.16 if length < 3 else 1.6), at * beat, g, wet=0.4)
        m.add(bell(hz(up(note, 12)), 1.6, hard=1.2), at * beat, 0.09, 0.2, wet=0.6, echo=0.3)
    for at, notes, length in ((0, ['D3', 'A3', 'D4', 'F#4'], 2), (2, ['G2', 'D3', 'B3', 'D4'], 2), (4, ['A2', 'E3', 'A3', 'C#4'], 2), (6, ['D3', 'A3', 'D4', 'F#4'], 6)):
        m.add(pad(notes, length * beat + 0.6, cut=2200, attack=0.05, release=0.6 if length < 4 else 2.4), at * beat, 0.42, wet=0.4)
        m.add(sub(hz(notes[0]) / (2 if notes[0][-1] == '3' else 1), length * beat, release=0.4), at * beat, 0.4)
    for b in range(6):
        m.add(kick(0.8), b * beat, 0.5)
        if b % 2:
            m.add(snare(200, 0.2), b * beat, 0.36, wet=0.3)
        for k in range(4):
            m.add(hat(0.02), (b + k / 4) * beat, 0.12, 0.3)
    for k in range(8):
        m.add(snare(210, 0.08), (5 + k / 8) * beat, 0.1 + 0.03 * k, wet=0.2)
    m.add(boom(2.6, 37), 6 * beat, 0.6, wet=0.2)
    m.add(crash(3.6), 6 * beat, 0.75, wet=0.4)
    m.add(crash(2), 0, 0.4, wet=0.3)
    return m.render(room=2.6, tone=6500, delay=0.75 * beat, feedback=0.35), None


def lose():
    """The station, without you."""
    m = Mix(9.0)
    beat = 0.72
    m.add(boom(4, 28), 0, 0.85, wet=0.35)
    m.add(braam(['D1', 'D2', 'A2', 'F3'], 4.4, 950), 0, 0.6, wet=0.4)
    for k, (at, notes) in enumerate(((0, ['D3', 'F3', 'A3']), (3, ['Bb2', 'D3', 'G3']), (6, ['A2', 'C#3', 'G3']), (8, ['D2', 'A2', 'Eb3']))):
        m.add(pad(notes, 3.4 * beat if k < 3 else 3.2, cut=760 - 90 * k, attack=0.3, release=1.6), at * beat, 0.42, wet=0.5)
    for at, note in ((1, 'D5'), (2.5, 'F5'), (3, 'E5'), (4, 'A4'), (6, 'Bb4'), (7, 'A4'), (8, 'D4')):
        size = int(2.2 * SR)
        x = saws(hz(up(note, -12)), 2.2, sweep([(0, 500), (0.15, 1500), (2.2, 400)], size), voices=5, spread=0.14)
        m.add(x * env(size, 0.05, 1.6), at * beat, 0.24, wet=0.6)
        m.add(toll(hz(up(note, -12)), 2.6), at * beat, 0.16, wet=0.9)
    m.add(choir(hz('D4'), 5.8, 1.4, 3.4), 2.6, 0.2, wet=1.0)
    return m.render(room=4.0, tone=3600), None


def jester():
    """A music box somebody has wound too far."""
    beat = 0.36
    m = Mix(9.4)
    tune = [(0, 'D5'), (2, 'F5'), (3, 'E5'), (5, 'A4'), (6, 'Bb4'), (8, 'D5'), (9, 'C#5'), (11, 'E5'), (12, 'D5'), (13, 'F5'), (14, 'A5'), (15, 'G#5'), (16, 'A5'), (17, 'Bb5'), (18, 'D6')]
    # It runs down, then remembers itself
    def when(b):
        return 0.15 + b * beat * (1 + 0.012 * b)
    for b, note in tune:
        f = hz(note) * (1 + rng.uniform(-0.004, 0.004))
        m.add(bell(f, 1.8, hard=0.9, ratio=4.0, decay=1.0), when(b), 0.34, 0.15, wet=0.4, echo=0.12)
        m.add(bell(f * 2.006, 1.0, hard=0.5, ratio=3.0, decay=0.6), when(b), 0.09, 0.35, wet=0.4)
    for bar, (root, a, c) in enumerate((('D3', 'F4', 'A4'), ('A2', 'E4', 'G4'), ('Bb2', 'D4', 'F4'), ('A2', 'E4', 'G4'), ('D3', 'F4', 'A4'), ('A2', 'E4', 'C#5'))):
        m.add(pluck(hz(root), 0.7, bright=10), when(bar * 3), 0.5, -0.2, wet=0.25)
        m.add(sub(hz(root) / 2, 0.24), when(bar * 3), 0.22)
        for k in (1, 2):
            for note in (a, c):
                m.add(pluck(hz(note), 0.3, bright=6, decay=0.6), when(bar * 3 + k), 0.2, -0.3, wet=0.25)
    # Ha
    end = when(18)
    m.add(crash(1.6), end, 0.3, wet=0.3)
    m.add(boom(1.6, 45), end, 0.45, wet=0.2)
    for k in range(7):
        size = int(0.13 * SR)
        f = np.geomspace(hz('A5') * 0.92 ** k, hz('D5') * 0.92 ** k, size)
        x = saws(f, 0.13, 2600, voices=3, spread=0.12, odd=True) * env(size, 0.008, 0.05)
        m.add(x, end + 0.4 + k * 0.155, 0.24, np.sin(k) * 0.5, wet=0.45, echo=0.2)
    m.add(toll(hz('D3'), 2.4), end + 1.6, 0.3, wet=0.8)
    return m.render(room=2.4, tone=5200, delay=0.27, feedback=0.3), None


# ── Getting it out of the door ───────────────────────────────────────────────

# name: (writer, target loudness, mp3 kbps)
TRACKS = {
    'station': (station, -17, 112),
    'dark': (dark, -20, 80),
    'meltdown': (meltdown, -13.5, 112),
    'meeting': (lambda: argument(False), -20, 96),
    'vote': (lambda: argument(True), -18, 96),
    'report': (report, -13, 112),
    'emergency': (emergency, -14, 112),
    'reveal': (reveal, -17, 96),
    'death': (death, -15, 96),
    'eject': (eject, -17, 96),
    'win': (win, -14.5, 112),
    'lose': (lose, -15.5, 96),
    'jester': (jester, -16, 96),
}


def loudness(x):
    """Roughly LUFS: a tilt towards what ears notice, then the louder moments."""
    y = highpass(x, 60)
    y = y + 0.58 * highpass(x, 1700)
    size = int(0.4 * SR)
    power = np.array([(y[:, i:i + size] ** 2).mean(axis=1).sum() for i in range(0, max(1, y.shape[1] - size), size // 4)])
    level = -0.691 + 10 * np.log10(np.maximum(power, 1e-12))
    loud = power[level > -60]
    gate = -0.691 + 10 * np.log10(loud.mean()) - 10
    return -0.691 + 10 * np.log10(power[level > gate].mean())


def master(x, target):
    """Up to level, with the peaks leaned on rather than cut off."""
    x = highpass(x, 28, order=2)
    gain = 1.0
    for _ in range(6):
        y = 0.89 * np.tanh(x * gain / 0.89 * 0.9)
        gain *= 10 ** ((target - loudness(y)) / 20)
    y = 0.89 * np.tanh(x * gain / 0.89 * 0.9)
    return y


def write(name):
    writer, target, rate = TRACKS[name]
    x, loop = writer()
    if loop:
        # Wrapped before mastering, so the filters see a loop too
        p = int(PAD * SR)
        x = np.concatenate([x[:, -2 * p:], x, x[:, :2 * p]], axis=1)
        x = master(x, target)[:, p:-p]
    else:
        x = master(x, target)
        tail = int(0.35 * SR)
        x[:, -tail:] *= np.linspace(1, 0, tail) ** 1.5
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f'{name}.mp3'
    pcm = (np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(
        ['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-',
         '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{rate}k', '-joint_stereo', '1', str(path)],
        input=pcm, check=True)
    length = f'loops every {loop / SR:.4f}s' if loop else f'{x.shape[1] / SR:.1f}s'
    print(f'{name:10} {length:24} {loudness(x):6.1f} LUFS  peak {np.abs(x).max():.2f}  {path.stat().st_size / 1024:6.0f} KB')


if __name__ == '__main__':
    for name in sys.argv[1:] or TRACKS:
        write(name)
