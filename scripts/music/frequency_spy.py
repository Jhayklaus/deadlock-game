#!/usr/bin/env python3
"""
Frequency Spy's soundtrack. See desk.py for how to run it.

Late-night radio. Warm machines, a drum with the lid shut on it, and a morse key
spelling SPY to anybody who can read it. Between stations there is only static.
"""
import numpy as np

from desk import *

# Two bars each: chord, bass.
CHANGES = [(['A3', 'C4', 'E4', 'B4'], 'A1'), (['F3', 'A3', 'C4', 'E4'], 'F1'), (['D3', 'F3', 'A3', 'E4'], 'D2'), (['E3', 'A3', 'B3', 'D4'], 'E2')]

# (beat, length in beats, note), over eight bars of four. One long string, bent.
TUNE = [(0, 3, 'E5'), (3, 1, 'G5'), (4, 3.5, 'A5'), (8, 3, 'C6'), (11, 1, 'B5'), (12, 3.5, 'G5'), (16, 2, 'F5'), (18, 2, 'E5'), (20, 3.5, 'D5'), (24, 2, 'E5'), (26, 2, 'A5'), (28, 3.5, 'G#5')]

MORSE = {'S': '...', 'P': '.--.', 'Y': '-.--', 'O': '---', 'K': '-.-'}


def morse(m, word, at, unit, note='A5', gain=0.1, pan=0.5, wet=0.3, echo=0.2):
    """Dots are one unit, dashes three. Returns when it finishes."""
    for letter in word:
        for mark in MORSE[letter]:
            length = unit * (1 if mark == '.' else 3)
            n = int(length * SR)
            t = np.arange(n) / SR
            m.add(np.sin(2 * np.pi * hz(note) * t) * env(n, 0.004, 0.008), at, gain, pan, wet=wet, echo=echo)
            at += length + unit
        at += 2 * unit
    return at


def theremin(notes, seconds, m, at, gain, wet=0.6):
    """`notes` is (start, note) in seconds. It never lets go between them."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    f = np.full(n, float(hz(notes[0][1])))
    for start, note in notes[1:]:
        f += (hz(note) - f) * np.clip((t - start) / 0.13, 0, 1) ** 1.5
    f *= 1 + 0.010 * np.sin(2 * np.pi * 5.8 * t) * np.clip(t / 0.5, 0, 1)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.28 * np.sin(2 * ph) + 0.1 * np.sin(3 * ph)
    m.add(x * env(n, 0.2, 0.35) * 0.4, at, gain, -0.1, wet=wet, echo=0.2)


def air(voting):
    """On the air. For the vote the needle goes into the red."""
    beat = 60 / 108
    m = Mix(16 * 4 * beat, loop=True)
    for bar in range(16):
        at = bar * 4 * beat
        chord, root = CHANGES[(bar // 2) % 4]
        r = hz(root)
        if bar % 2 == 0:
            m.add(pad(chord, 8.4 * beat, cut=700 + 60 * (bar % 8), attack=0.8, release=1.2), at, 0.24, wet=0.4)
        # Low machine
        for k in range(8):
            size = int(0.42 * beat * SR)
            x = saws(r * (2 if k % 4 == 3 else 1) * (2 if r < 50 else 1), 0.42 * beat, np.linspace(900 if voting else 620, 200, size), voices=3, spread=0.07)
            m.add(np.tanh(x * 1.5) * env(size, 0.004, 0.05), at + k * beat / 2, 0.27)
            if k % 2 == 0:
                m.add(sub(r * (2 if r < 50 else 1), 0.42 * beat), at + k * beat / 2, 0.22)
        # The arpeggio, turning its own filter up and down
        order = [0, 2, 1, 3, 2, 1, 3, 2, 0, 3, 2, 1, 3, 1, 2, 3]
        for k in range(16):
            if not voting and bar % 8 < 2 and k % 2:
                continue
            turn = 0.5 - 0.5 * np.cos(2 * np.pi * (bar * 16 + k) / 128)
            size = int(0.26 * beat * SR)
            cut = (900 + 2600 * turn) * (1.3 if voting else 1) * np.linspace(1, 0.4, size)
            x = saws(hz(up(chord[order[k]], 12)), 0.26 * beat, cut, voices=2, spread=0.08) * env(size, 0.003, 0.05)
            m.add(x, at + k * beat / 4, 0.17, np.sin((bar * 16 + k) * 0.39) * 0.6, wet=0.12, echo=0.34)
        # Drums, with the lid shut
        m.add(kick(0.8, 0.24, 46), at, 0.56)
        m.add(kick(0.8, 0.24, 46), at + 2.5 * beat, 0.46)
        for b in (1, 3):
            size = int(0.24 * SR)
            gate = lowpass(noise(0.24), 3800) * np.where(np.arange(size) < size * 0.8, 1, 0) * np.linspace(1, 0.55, size)
            m.add(snare(178, 0.16), at + b * beat, 0.32, wet=0.15)
            m.add(np.stack([gate, np.roll(gate, 90)]) * env(size, 0.002, 0.012), at + b * beat, 0.07)
        for k in range(8 if not voting else 16):
            step = 4 / (8 if not voting else 16)
            m.add(hat(0.022 if k % 2 == 0 else 0.04), at + k * step * beat, 0.17 if k % 2 else 0.1, 0.3)
        if voting:
            m.add(kick(0.8, 0.24, 46), at + 1 * beat, 0.42)
            m.add(kick(0.8, 0.24, 46), at + 3 * beat, 0.42)
            m.add(clap(), at + 3 * beat, 0.22, wet=0.3)
            size = int(4 * beat * SR)
            warn = saws(hz(up(chord[3], 12)) * (1 + 0.012 * np.sin(2 * np.pi * np.arange(size) / SR / beat)), size / SR, 1500 + 90 * bar, voices=4, spread=0.12)[:, :size]
            duck = np.clip(((np.arange(size) / SR) % beat) / beat * 1.6, 0, 1)
            m.add(warn * duck * env(size, 0.05, 0.05), at, 0.1, wet=0.3)
            if bar % 8 == 7:
                for k in range(12):
                    m.add(snare(180 + 8 * k, 0.08), at + (1 + k / 4) * beat, 0.07 + 0.018 * k, wet=0.2)
    unit = beat / 4
    for bar in (2, 10) if not voting else (2, 6, 10, 14):
        morse(m, 'SPY', bar * 4 * beat, unit, gain=0.075 if not voting else 0.09)
    for start in ((8,) if not voting else (0, 8)):
        for phrase in ([n for n in TUNE if n[0] < 8], [n for n in TUNE if 8 <= n[0] < 16], [n for n in TUNE if 16 <= n[0] < 24], [n for n in TUNE if n[0] >= 24]):
            first, (last, length, _) = phrase[0][0], phrase[-1]
            theremin([((b - first) * beat, note) for b, _, note in phrase], (last + length - first) * beat, m, (start * 4 + first) * beat, 0.21 if not voting else 0.27)
    hiss = static(m.n / SR + 0.1)[:m.n] * 0.016
    hiss[:200] *= np.linspace(0, 1, 200)
    hiss[-200:] *= np.linspace(1, 0, 200)
    m.dry += np.stack([hiss, np.roll(hiss, 400)])
    duck = pump(m.n, beat * (1 if voting else 2), 0.22 if voting else 0.14, 6)
    return m.render(room=2.2, tone=5200, delay=0.75 * beat, feedback=0.42, duck=duck), m.n


# ── The moments ──────────────────────────────────────────────────────────────

def dial(m, at, seconds, start=300, end=2600, gain=0.16):
    """Somebody turning the knob."""
    n = int(seconds * SR)
    t = np.linspace(0, 1, n)
    f = start * (end / start) ** (t + 0.09 * np.sin(2 * np.pi * 2.5 * t))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (0.6 + 0.4 * np.sin(2 * np.pi * 13 * t))
    m.add(x * env(n, 0.03, 0.05), at, gain, wet=0.2)


def reveal():
    """Turn the dial until something answers."""
    m = Mix(6.4)
    m.add(static(1.7) * np.concatenate([np.ones(int(1.3 * SR)), np.linspace(1, 0, int(1.7 * SR) - int(1.3 * SR))]), 0, 0.17, wet=0.1)
    dial(m, 0.1, 0.55, 300, 2400)
    dial(m, 0.95, 0.5, 2600, 620)
    # A dance band, for about as long as you would listen to one
    for k, note in enumerate(('C5', 'E5', 'G5', 'E5')):
        m.add(horn(hz(note), 0.06), 0.62 + k * 0.075, 0.2, 0.3)
    lock = 1.55
    m.add(knock(210, 0.8), lock, 0.5, wet=0.15)
    m.add(sub(hz('A1') * 1, 3.2, release=1.6), lock, 0.5)
    m.add(pad(['A2', 'E3', 'A3', 'C4', 'B4'], 4.6, cut=1500, attack=0.06, release=3), lock, 0.5, wet=0.4)
    m.add(kick(0.8), lock, 0.5)
    for k in range(16):
        note = ('A4', 'E5', 'C5', 'B5')[k % 4]
        size = int(0.13 * SR)
        m.add(saws(hz(note), 0.13, 3200 - 130 * k, voices=2, spread=0.08) * env(size, 0.003, 0.05), lock + k * 0.139, 0.22 * (1 - k / 22), np.sin(k) * 0.6, wet=0.2, echo=0.4)
    morse(m, 'SPY', lock + 0.55, 0.075, gain=0.14, pan=0.1, wet=0.4, echo=0.1)
    return m.render(room=2.4, tone=5400, delay=0.21, feedback=0.45), None


def out():
    """Off the air."""
    m = Mix(5.2)
    n = int(0.75 * SR)
    t = np.arange(n) / SR
    m.add(np.sin(2 * np.pi * 1000 * t) * env(n, 0.003, 0.006), 0, 0.26)
    cut = 0.78
    m.add(knock(120, 1.2), cut, 1.0, wet=0.3)
    m.add(boom(2.0, 36), cut, 0.8, wet=0.25)
    size = int(2.0 * SR)
    fall = np.geomspace(hz('A4'), hz('A1'), size)
    m.add(saws(fall, 2.0, np.geomspace(4200, 260, size), voices=5, spread=0.16) * env(size, 0.01, 0.8), cut, 0.42, wet=0.35)
    s = static(2.9)
    m.add(s * env(len(s), 0.02, 2.0), cut + 0.05, 0.32, wet=0.15)
    dial(m, cut + 0.5, 1.4, 1900, 160, 0.13)
    for k, note in enumerate(('E4', 'C4', 'A3')):
        m.add(bell(hz(note), 2.2, hard=1.2, ratio=1.0), cut + 1.75 + k * 0.32, 0.36, 0.2, wet=0.6, echo=0.2)
    return m.render(room=2.6, tone=4600, delay=0.32, feedback=0.4), None


def safe():
    """Everybody stays tuned."""
    m = Mix(4.0)
    s = static(0.5)
    m.add(s * env(len(s), 0.02, 0.3), 0, 0.2)
    dial(m, 0.05, 0.4, 700, 1300, 0.12)
    m.add(pad(['F3', 'A3', 'C4', 'G4'], 3.2, cut=1200, attack=0.05, release=2.2), 0.5, 0.45, wet=0.4)
    m.add(sub(hz('F2'), 1.8, release=1.0), 0.5, 0.4)
    morse(m, 'OK', 0.62, 0.075, note='C6', gain=0.16, pan=0, wet=0.4, echo=0.15)
    return m.render(room=2.2, tone=5000, delay=0.3, feedback=0.35), None


def win():
    """Number one, for the first week running."""
    beat = 60 / 128
    m = Mix(7.6)
    line = [(0, 1, 'A5'), (1, .5, 'C#6'), (1.5, .5, 'E6'), (2, 1.5, 'D6'), (3.5, .5, 'C#6'), (4, 1, 'B5'), (5, .5, 'D6'), (5.5, .5, 'F#6'), (6, 1, 'E6'), (7, 1, 'G#6'), (8, 5, 'A6')]
    for b, length, note in line:
        seconds = length * beat * 0.92
        size = int(seconds * SR)
        x = saws(hz(up(note, -12)), seconds, sweep([(0, 5200), (seconds, 2000)], size), voices=6, spread=0.16)
        m.add(x * env(size, 0.006, 0.05 if length < 3 else 1.3), b * beat, 0.36, wet=0.3, echo=0.18)
        m.add(bell(hz(note), 1.2, hard=0.8, ratio=2.0), b * beat, 0.1, 0.3, wet=0.4)
    for b, chord, root in ((0, ['A3', 'C#4', 'E4'], 'A1'), (2, ['D3', 'F#3', 'A3'], 'D2'), (4, ['B3', 'D4', 'F#4'], 'B1'), (6, ['E3', 'G#3', 'B3'], 'E2'), (8, ['A3', 'C#4', 'E4', 'B4'], 'A1')):
        long = b == 8
        m.add(pad(chord, 2 * beat + 0.3 if not long else 3.6, cut=2600, attack=0.02, release=0.3 if not long else 2.4), b * beat, 0.42, wet=0.3)
        for k in range(4 if not long else 1):
            f = hz(root) * (2 if hz(root) < 58 else 1)
            m.add(sub(f, 0.4 * beat if not long else 2.4, release=0.05 if not long else 1.2), (b + k / 2) * beat, 0.42)
            size = int(0.4 * beat * SR)
            m.add(np.tanh(saws(f, 0.4 * beat, 900, voices=3, spread=0.07) * 1.5) * env(size, 0.004, 0.05), (b + k / 2) * beat, 0.26)
        for k in range(8 if not long else 20):
            note = chord[(k * 2 + k // 3) % 3]
            size = int(0.24 * beat * SR)
            m.add(saws(hz(up(note, 12)), 0.24 * beat, 3600, voices=2, spread=0.08) * env(size, 0.003, 0.04), (b + k / 4) * beat, 0.15 * (1 if not long else 1 - k / 21), np.sin(k) * 0.6, wet=0.15, echo=0.3)
    for b in range(8):
        m.add(kick(0.9), b * beat, 0.55)
        m.add(hat(0.05, 7000), (b + .5) * beat, 0.26, 0.2)
        if b % 2:
            m.add(snare(185, 0.2), b * beat, 0.42, wet=0.3)
            m.add(clap(), b * beat, 0.3, wet=0.3)
    m.add(riser(3 * beat, 500, 8000), 5 * beat, 0.3)
    m.add(crash(3.4), 8 * beat, 0.7, wet=0.35)
    m.add(boom(1.8, 41), 8 * beat, 0.5, wet=0.2)
    morse(m, 'OK', 8 * beat + 0.9, 0.08, note='A6', gain=0.09, pan=0.4)
    return m.render(room=2.0, tone=6200, delay=0.75 * beat, feedback=0.35), None


def lose():
    """This station has now closed down for the night."""
    m = Mix(8.0)
    beat = 0.66
    # The tape is running out of puff
    def droop(at):
        return 1 - 0.035 * (at / 6) ** 2
    for b, chord, root in ((0, ['A3', 'C4', 'E4'], 'A1'), (2.5, ['F3', 'A3', 'C4'], 'F1'), (5, ['D3', 'F3', 'A3'], 'D2'), (7.5, ['E3', 'G#3', 'D4'], 'E2')):
        for note in chord:
            m.add(pad([note], 2.3, cut=800, attack=0.25, release=1.2), b * beat, 0.26, wet=0.4)
        m.add(sub(hz(root) * (2 if hz(root) < 58 else 1), 1.6, release=0.8), b * beat, 0.4)
    for b, note in ((0, 'E5'), (1, 'C5'), (1.5, 'B4'), (2.5, 'A4'), (3.5, 'C5'), (4, 'E5'), (5, 'F5'), (6, 'E5'), (6.5, 'D5'), (7.5, 'B4')):
        m.add(bell(hz(note) * droop(b * beat), 2.4, hard=1.1, ratio=1.0, decay=1.3), b * beat, 0.36, -0.1, wet=0.6, echo=0.25)
    off = 9.3 * beat
    m.add(knock(210, 0.8), off, 0.5, wet=0.15)
    s = static(1.6)
    m.add(s * env(len(s), 0.02, 1.2), off + 0.05, 0.22, wet=0.1)
    dial(m, off + 0.05, 0.5, 1400, 90, 0.16)
    return m.render(room=2.8, tone=3800, delay=0.44, feedback=0.4), None


TRACKS = {
    'play': (lambda: air(False), -19.5, 96),
    'vote': (lambda: air(True), -17.5, 96),
    'reveal': (reveal, -16.5, 96),
    'out': (out, -15.5, 96),
    'safe': (safe, -17, 80),
    'win': (win, -14.5, 112),
    'lose': (lose, -16.5, 96),
}

if __name__ == '__main__':
    run('frequency_spy', TRACKS)
