"""
The studio: everything the soundtracks have in common.

Nothing here is sampled. Each sound is built from sine waves and noise, so there
is nobody to credit and nothing to license. The tunes are in the files beside
this one, one for each game. Change a note, run it again, listen.

    pip install numpy        # and ffmpeg on the PATH
    python3 scripts/music/undercover.py         # everything for one game
    python3 scripts/music/undercover.py vote    # just the ones you name

Loops are written into a buffer that wraps round, echoes and reverb included, so
the end runs into the beginning with nothing to hide. Each file then carries a
little of its own end before the start and of its start after the end, because
mp3 pads both. The lengths printed here must agree with src/data/soundtracks.ts.
"""
import pathlib
import subprocess
import sys

import numpy as np

SR = 44100
AUDIO = pathlib.Path(__file__).resolve().parents[2] / 'public' / 'audio'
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


# ── Smaller instruments ──────────────────────────────────────────────────────

def upright(freq, seconds, slide=0.0):
    """A double bass, pulled with one finger."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(freq * (1 - slide * np.exp(-t * 16))) / SR
    x = sum(g * np.sin(ph * (h + 1) + h * 0.3) * np.exp(-t * (1.5 + 0.9 * h))
            for h, g in enumerate((1, .66, .46, .24, .19, .12, .08, .06, .04)))
    thump = lowpass(rng.standard_normal(n), 320) * np.exp(-t * 60) * 1.6
    finger = bandpass(rng.standard_normal(n), 900, 2600) * np.exp(-t * 170) * 0.3
    return np.tanh((x + thump + finger) * 0.9) * env(n, 0.003, min(0.09, seconds / 3)) * 0.62


def vibes(freq, seconds, wobble=5.2, decay=1.0):
    """Metal bars with the fans on, drifting from ear to ear."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    x = (np.sin(2 * np.pi * freq * t) * np.exp(-t * 1.2 / decay)
         + 0.24 * np.sin(2 * np.pi * freq * 3.98 * t) * np.exp(-t * 5 / decay)
         + 0.07 * np.sin(2 * np.pi * freq * 9.9 * t) * np.exp(-t * 18)) * env(n, 0.002, min(0.25, seconds / 3)) * 0.5
    fan = 0.3 * np.sin(2 * np.pi * wobble * t + rng.uniform(0, 6))
    return np.stack([x * (0.75 + fan), x * (0.75 - fan)])


def marimba(freq, seconds=0.6, hard=1.0):
    """Wood, and a round tube under it."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    k = 5.5 * (freq / 440) ** 0.55
    x = (np.sin(2 * np.pi * freq * t) * np.exp(-t * k)
         + 0.36 * hard * np.sin(2 * np.pi * freq * 3.93 * t) * np.exp(-t * k * 4)
         + 0.13 * hard * np.sin(2 * np.pi * freq * 9.4 * t) * np.exp(-t * k * 10))
    tap = bandpass(rng.standard_normal(n), 700, 3000) * np.exp(-t * 260) * 0.3 * hard
    return (x + tap) * env(n, 0.0015, min(0.05, seconds / 4)) * 0.62


def reed(freq, seconds, scoop=0.03, vibrato=0.0045, breath=0.05):
    """A clarinet with something to hide."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    wave = vibrato * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - 0.22) / 0.4, 0, 1)
    ph = 2 * np.pi * np.cumsum(freq * (1 - scoop * np.exp(-t * 30) + wave)) / SR
    soft = np.clip(t / 0.07, 0.35, 1)
    x = np.zeros(n)
    for h, g in ((1, 1), (2, .09), (3, .52), (4, .08), (5, .27), (6, .05), (7, .15), (9, .07), (11, .04)):
        if freq * h < 12000:
            x += g * np.sin(ph * h) * soft ** (h * 0.35)
    x += bandpass(rng.standard_normal(n), 1500, 5000) * breath
    return x * env(n, 0.018, min(0.07, seconds / 3)) * 0.4


def horn(freq, seconds, wah=0.0, scoop=0.05):
    """A trumpet with a hat over it. `wah` takes the hat off and on that many times a second."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(freq * (1 - scoop * np.exp(-t * 24) + 0.006 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - 0.2) / 0.3, 0, 1))) / SR
    open_ = 0.5 - 0.5 * np.cos(2 * np.pi * wah * t) if wah else np.full(n, 0.35)
    peak = 750 + 1500 * open_
    x = np.zeros(n)
    for h in range(1, int(min(24, 11000 / freq)) + 1):
        f = freq * h
        x += np.sin(ph * h + h * 0.4) * (np.exp(-((f - peak) / 620) ** 2) + 0.35 * np.exp(-((f - 2900) / 700) ** 2) * open_ + 0.12) / h ** 0.35
    return np.tanh(x * 0.8) * env(n, 0.02, min(0.09, seconds / 3)) * 0.42


def whistle(freq, seconds, start=None):
    """Somebody with their hands in their pockets."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    f = np.full(n, float(freq))
    if start:
        f += (start - freq) * np.exp(-t / 0.035)
    f *= 1 + 0.009 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - 0.18) / 0.35, 0, 1)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.05 * np.sin(2 * ph) + 0.02 * np.sin(3 * ph)
    air = bandpass(rng.standard_normal(n), freq * 0.85, freq * 1.2) * 0.22
    return (x + air) * env(n, 0.03, min(0.09, seconds / 3)) * 0.42


def twang(freq, seconds, tremolo=0.0, bend=0.0):
    """A surf guitar, all bridge, dripping with springs."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ph = 2 * np.pi * np.cumsum(freq * (1 + bend * np.exp(-t * 7))) / SR
    x = np.zeros(n)
    for h in range(1, 23):
        if freq * h > 9000:
            break
        # Picked close to the bridge, so some of the harmonics go missing
        x += np.sin(ph * h * (1 + 0.00006 * h * h)) * np.sin(np.pi * h * 0.11) / h ** 0.55 * np.exp(-t * (1.1 + 0.34 * h))
    x = np.tanh(x * 1.5)
    if tremolo:
        x = x * (0.68 + 0.32 * np.sin(2 * np.pi * tremolo * t + 1.2))
    return x * env(n, 0.0015, min(0.08, seconds / 3)) * 0.42


def bongo(freq, slap=0.0):
    n = int(0.32 * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(freq * (1 + 0.35 * np.exp(-t * 90))) / SR) * np.exp(-t * (15 + 22 * slap))
    skin = bandpass(rng.standard_normal(n), 900, 5200) * np.exp(-t * 150) * (0.25 + slap)
    return (x + 0.3 * np.sin(2 * np.pi * freq * 1.59 * t) * np.exp(-t * 30) + skin) * env(n, 0.001, 0.05) * 0.6


def shaker(length=0.07):
    n = int(length * 2.2 * SR)
    t = np.arange(n) / SR
    return bandpass(rng.standard_normal(n), 4200, 12000) * np.clip(t / (length * 0.35), 0, 1) * np.exp(-t / length * 2.4) * 0.5


def clap():
    """Four pairs of hands, nearly together."""
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    shape = sum(np.where(t >= d, np.exp(-(t - d) * 170), 0) for d in (0, .009, .019)) + np.where(t >= .027, np.exp(-(t - .027) * 26), 0)
    return bandpass(rng.standard_normal(n), 900, 3800) * shape * 0.7


def snap():
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    return (bandpass(rng.standard_normal(n), 1700, 4600) * 1.3 + np.sin(2 * np.pi * 2300 * t) * 0.35) * np.exp(-t * 70) * 0.7


def block(freq):
    """A wood block. Two of them make a clock."""
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * freq * 2.72 * t) * np.exp(-t * 60)) * np.exp(-t * 48) * env(n, 0.001, 0.03) * 0.6


def timpani(freq, seconds=1.8, roll=0.0):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    x = sum(g * np.sin(2 * np.pi * freq * r * (1 + 0.02 * np.exp(-t * 30)) * t) * np.exp(-t * d)
            for r, g, d in ((1, 1, 2.2), (1.5, .55, 3), (1.99, .35, 4), (2.44, .2, 5.5)))
    x += lowpass(rng.standard_normal(n), 700) * np.exp(-t * 45) * 1.4
    if roll:
        x = x * (0.75 + 0.25 * np.sin(2 * np.pi * roll * t))
    return x * env(n, 0.002, min(0.3, seconds / 3)) * 0.6


def ride(tail=0.5):
    n = int(tail * 2.4 * SR)
    t = np.arange(n) / SR
    ping = sum(np.sin(2 * np.pi * f * t + f) for f in (3170, 4210, 5350, 6470, 8120)) * 0.09
    return (ping * np.exp(-t * 9) + highpass(rng.standard_normal(n), 6500) * np.exp(-t * 2.4 / tail) * 0.2) * env(n, 0.001, 0.1)


def brush(length=0.3):
    """Wire on a snare drum, going round."""
    n = int(length * SR)
    t = np.linspace(0, 1, n)
    return bandpass(rng.standard_normal(n), 1800, 9000) * np.sin(np.pi * t) ** 0.8 * (1 - 0.5 * t) * 0.3


def knock(freq=170, hard=1.0):
    """Wood on wood."""
    n = int(0.4 * SR)
    t = np.arange(n) / SR
    x = sum(g * np.sin(2 * np.pi * freq * r * t) * np.exp(-t * d) for r, g, d in ((1, 1, 20), (2.3, .7, 32), (4.1, .5, 48), (6.7, .3, 70)))
    return np.tanh((x + bandpass(rng.standard_normal(n), 500, 5000) * np.exp(-t * 140) * hard) * 1.4) * env(n, 0.0008, 0.08) * 0.7


def static(seconds, lo=900, hi=5200, crackle=0.6):
    """Nothing on this station."""
    n = int(seconds * SR)
    x = bandpass(rng.standard_normal(n), lo, hi)
    slow = lowpass(rng.standard_normal(n), 9) * 40
    pops = np.zeros(n)
    at = rng.integers(0, n, int(seconds * 26 * crackle) + 1)
    pops[at] = rng.uniform(-1, 1, len(at)) * 2.5
    return x * np.clip(0.6 + slow, 0.15, 1.4) * 0.5 + bandpass(pops, 700, 7000)


def swung(beat, amount=0.64):
    """Where a beat falls when the off-beats are lazy."""
    whole = np.floor(beat)
    part = beat - whole
    return whole + (part * 2 * amount if part < 0.5 else amount + (part - 0.5) * 2 * (1 - amount))


# ── Getting it out of the door ───────────────────────────────────────────────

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


def write(game, name, track):
    writer, target, rate = track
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
    out = AUDIO / game
    out.mkdir(parents=True, exist_ok=True)
    path = out / f'{name}.mp3'
    pcm = (np.clip(x.T, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(
        ['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-',
         '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{rate}k', '-joint_stereo', '1', str(path)],
        input=pcm, check=True)
    length = f'loops every {loop / SR:.4f}s' if loop else f'{x.shape[1] / SR:.1f}s'
    print(f'{name:10} {length:24} {loudness(x):6.1f} LUFS  peak {np.abs(x).max():.2f}  {path.stat().st_size / 1024:6.0f} KB')


def run(game, tracks):
    for name in sys.argv[1:] or tracks:
        write(game, name, tracks[name])
