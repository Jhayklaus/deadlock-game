#!/usr/bin/env python3
"""
Undercover's soundtrack. See desk.py for how to run it.

A park bench, a newspaper with holes in it, and a guitar that has seen too many
films. Bongos keep watch. Somebody is whistling, a little too casually.
"""
import numpy as np

from desk import *

TUNE = [(0, 1.4, 'B4'), (1.5, .5, 'E5'), (2, 1.5, 'G5'), (3.5, .5, 'F#5'), (4, 1, 'E5'), (5, 2.5, 'C5'),
        (8, 1.4, 'A4'), (9.5, .5, 'C5'), (10, 1.5, 'E5'), (11.5, .5, 'D#5'), (12, 3, 'B4'),
        (16, 1.4, 'B4'), (17.5, .5, 'E5'), (18, 1, 'G5'), (19, 1, 'A5'), (20, 2.4, 'B5'), (22.5, .5, 'G5'), (23, 1, 'D5'),
        (24, 1, 'C5'), (25, 1, 'A4'), (26, 1.4, 'D#5'), (27.5, .5, 'F#5'), (28, 3, 'E5')]

# One a bar: the guitar's line in eighths, the chord, the root.
RIFFS = [(['E3', None, 'E3', 'G3', None, 'F#3', 'E3', None], ['G4', 'B4', 'E5'], 'E2'), (['C3', None, 'C3', 'E3', None, 'G3', 'F#3', None], ['G4', 'C5', 'E5'], 'C2'),
         (['A2', None, 'C3', 'E3', None, 'C3', 'A2', None], ['A4', 'C5', 'E5'], 'A2'), (['B2', None, 'D#3', 'F#3', None, 'A3', 'G3', 'F#3'], ['A4', 'B4', 'D#5'], 'B1'),
         (['E3', None, 'E3', 'G3', None, 'B3', 'A3', None], ['G4', 'B4', 'E5'], 'E2'), (['G2', None, 'B2', 'D3', None, 'G3', 'F#3', None], ['G4', 'B4', 'D5'], 'G2'),
         (['F#2', None, 'A2', 'C3', 'B2', None, 'D#3', 'F#3'], ['A4', 'C5', 'D#5'], 'B1'), (['E3', None, 'D3', None, 'C3', None, 'B2', None], ['G4', 'B4', 'D#5'], 'E2')]


def tail(voting):
    """Following somebody. For the vote, they have noticed, and everyone walks faster."""
    beat = 60 / 104
    m = Mix(16 * 4 * beat, loop=True)
    clave = ((0, 1.5, 3), (1, 2.5))
    for bar in range(16):
        at = bar * 4 * beat
        riff, chord, root = RIFFS[bar % 8]
        for k, note in enumerate(riff):
            if note:
                m.add(twang(hz(note), 0.75 * beat), at + k * beat / 2, 0.4 if k % 4 == 0 else 0.32, -0.3, wet=0.22, echo=0.1)
                if voting:
                    m.add(twang(hz(up(note, 12)), 0.4 * beat), at + k * beat / 2, 0.14, 0.4, wet=0.25)
        for b, g in ((0, .5), (1.5, .36), (2, .42), (3.5, .3)):
            m.add(upright(hz(root) * (1.4983 if b == 2 else 1), 0.5 * beat, slide=0.02), at + b * beat, g, wet=0.05)
        # Two hands, sixteen taps, and one in eight does not turn up
        for k in range(16):
            if rng.random() < 0.13 and k % 4:
                continue
            high = k % 4 in (0, 3) or k in (6, 10)
            m.add(bongo(410 if high else 285, 0.5 if k % 8 == 6 else 0.1), at + k * beat / 4 + (0.012 if k % 2 else 0), (0.2 if k % 4 else 0.28) * rng.uniform(.75, 1.05), 0.55 if high else 0.3, wet=0.14)
        for k in range(8):
            m.add(shaker(0.05), at + k * beat / 2, 0.2 if k % 2 else 0.12, -0.6)
        for b in clave[bar % 2]:
            m.add(rim(), at + b * beat, 0.2, 0.15, wet=0.3)
        if bar % 2 == 0 or voting:
            for note in chord:
                m.add(vibes(hz(note), 1.8, wobble=6, decay=1.0), at + (1.5 if bar % 4 == 2 else 2.5) * beat, 0.1, wet=0.45)
        if voting:
            for b in range(4):
                m.add(kick(0.6, 0.2, 48), at + b * beat, 0.46)
                for k in range(4):
                    m.add(hat(0.018), at + (b + k / 4) * beat, 0.14 if k % 2 == 0 else 0.08, 0.3)
            m.add(snare(195, 0.13), at + beat, 0.28, wet=0.25)
            m.add(snare(195, 0.13), at + 3 * beat, 0.28, wet=0.25)
            for b in ((0, 1.5) if bar % 2 == 0 else (2.5, 3)):
                for k, note in enumerate(chord):
                    m.add(horn(hz(up(note, -12)), 0.22 * beat, scoop=0.02), at + b * beat, 0.2, (k - 1) * 0.5, wet=0.3)
            size = int(4 * beat * SR)
            shiver = lowpass(0.6 + 0.4 * np.sign(np.sin(2 * np.pi * np.arange(size) / SR / (beat / 4))), 40)
            m.add(saws(hz(chord[2]), 4 * beat, 1500 + 60 * bar, voices=4, spread=0.14)[:, :size] * shiver * env(size, 0.1, 0.1), at, 0.06, wet=0.4)
    for start in (0, 8):
        last = None
        for b, length, note in TUNE:
            when = (start * 4 + b) * beat
            f = hz(note)
            if start == 0 and not voting:
                # Round the corner, the first time
                m.add(vibes(f, length * beat + 0.8, wobble=6), when, 0.16, wet=0.6, echo=0.2)
            else:
                m.add(whistle(f, length * beat * 0.94, start=last), when, 0.22, 0.05, wet=0.55, echo=0.2)
                if voting:
                    m.add(twang(f, length * beat, tremolo=7), when, 0.2, 0.2, wet=0.4, echo=0.1)
            last = f
    return m.render(room=2.0, tone=4800, delay=0.75 * beat, feedback=0.32), m.n


# ── The moments ──────────────────────────────────────────────────────────────

def typing(m, at, count, gap=0.075, gain=0.35):
    for k in range(count):
        when = at + k * gap + rng.uniform(-0.014, 0.014)
        n = int(0.06 * SR)
        t = np.arange(n) / SR
        key = (bandpass(rng.standard_normal(n), 1800, 6500) * np.exp(-t * 150) * 1.4 + np.sin(2 * np.pi * rng.uniform(420, 560) * t) * np.exp(-t * 130) * 0.6)
        m.add(key, when, gain * rng.uniform(0.7, 1.1), rng.uniform(-0.3, 0.3), wet=0.12)


def reveal():
    """Your file. Read it, then eat it."""
    m = Mix(6.2)
    typing(m, 0.05, 13)
    m.add(bell(hz('E7'), 0.8, hard=0.5, ratio=2.0, decay=0.6), 1.1, 0.22, 0.4, wet=0.3)
    m.add(brush(0.24) * 1.8, 1.22, 0.6, wet=0.1)
    m.add(knock(140), 1.5, 0.8, wet=0.25)
    for k, note in enumerate(('E2', 'B2', 'E3', 'G3', 'B3', 'D#4', 'F#4')):
        m.add(twang(hz(note), 4.2 - k * 0.028, tremolo=6), 1.52 + k * 0.03, 0.3, -0.4 + k * 0.13, wet=0.5, echo=0.12)
    m.add(upright(hz('E2'), 2.6), 1.52, 0.55)
    last = None
    for at, length, note in ((2.5, .34, 'B4'), (2.88, .16, 'E5'), (3.06, .5, 'G5'), (3.6, .16, 'F#5'), (3.8, 1.2, 'E5')):
        m.add(whistle(hz(note), length, start=last), at, 0.3, 0.1, wet=0.7, echo=0.25)
        last = hz(note)
    for k in range(8):
        m.add(bongo(410 if k % 3 == 0 else 285, 0.2), 2.5 + k * 0.18, 0.2, 0.5, wet=0.2)
    return m.render(room=2.4, tone=4800, delay=0.36, feedback=0.35), None


def out():
    """Click. Got you."""
    m = Mix(5.4)
    for at in (0.02, 0.3, 0.52):
        n = int(0.09 * SR)
        t = np.arange(n) / SR
        shutter = bandpass(rng.standard_normal(n), 1500, 8000) * (np.exp(-t * 220) + np.where(t > 0.045, np.exp(-(t - 0.045) * 200), 0))
        m.add(shutter, at, 1.0, rng.uniform(-.5, .5), wet=0.25)
        flash = np.sin(2 * np.pi * np.cumsum(np.linspace(3000, 7000, int(0.5 * SR))) / SR) * env(int(0.5 * SR), 0.01, 0.45)
        m.add(flash, at + 0.05, 0.022, wet=0.4)
    hit = 0.95
    m.add(boom(2, 38), hit, 0.65, wet=0.25)
    for k, note in enumerate(('E3', 'G3', 'B3', 'D#4', 'F#4')):
        m.add(horn(hz(note), 1.4, scoop=0.05), hit, 0.26, (k - 2) * 0.3, wet=0.35)
    m.add(crash(1.8), hit, 0.35, wet=0.3)
    for k, note in enumerate(('E4', 'D#4', 'D4', 'C#4', 'C4', 'B3', 'A#3', 'A3')):
        m.add(twang(hz(note), 0.4), hit + 0.7 + k * 0.14, 0.4, 0.4 - 0.1 * k, wet=0.35)
        m.add(bongo(410 - 18 * k, 0.4), hit + 0.7 + k * 0.14, 0.22, -0.4, wet=0.2)
    end = hit + 0.7 + 8 * 0.14
    m.add(twang(hz('E2'), 2.6, tremolo=5, bend=0.06), end, 0.75, wet=0.5, echo=0.12)
    m.add(upright(hz('E2'), 1.8), end, 0.5)
    return m.render(room=2.0, tone=4800, delay=0.3, feedback=0.3), None


def safe():
    """Back behind the newspaper."""
    m = Mix(4.4)
    m.add(brush(0.35) * 1.8, 0.02, 0.8, -0.3, wet=0.15)
    m.add(brush(0.2) * 1.5, 0.4, 0.6, 0.3, wet=0.15)
    last = None
    for at, length, note in ((0.8, .3, 'E5'), (1.12, .14, 'F#5'), (1.28, .3, 'G5'), (1.62, .3, 'E5'), (1.98, 1.1, 'B4')):
        m.add(whistle(hz(note), length, start=last), at, 0.36, 0.1, wet=0.6, echo=0.2)
        last = hz(note)
    for at, note in ((0.8, 'E2'), (1.62, 'B1'), (1.98, 'E2')):
        m.add(upright(hz(note), 0.7), at, 0.6)
    for k, note in enumerate(('E3', 'B3', 'E4', 'G4', 'C#5')):
        m.add(twang(hz(note), 2.2, tremolo=6), 2.0 + k * 0.035, 0.17, -0.3, wet=0.45)
    return m.render(room=2.0, tone=4800, delay=0.3, feedback=0.3), None


def win():
    """The getaway, with the top down."""
    beat = 60 / 152
    m = Mix(7.4)
    line = [(0, 1, 'E5'), (1, .5, 'G#5'), (1.5, 1, 'B5'), (2.5, .5, 'A5'), (3, 1, 'G#5'), (4, 1, 'A5'), (5, .5, 'C#6'), (5.5, 1, 'B5'), (6.5, .5, 'A5'), (7, 1, 'F#5'), (8, .5, 'G#5'), (8.5, .5, 'A5'), (9, 1, 'B5'), (10, 5, 'E6')]
    for b, length, note in line:
        m.add(twang(hz(up(note, -12)), length * beat + 0.1), b * beat, 0.42, -0.2, wet=0.35, echo=0.1)
        for lift, g, pan in ((-12, .28, .3), (-17, .16, -.3)):
            m.add(horn(hz(up(note, lift)), length * beat * 0.9, wah=0 if length < 3 else 5, scoop=0.03), b * beat, g, pan, wet=0.3)
        m.add(whistle(hz(note), length * beat * 0.9), b * beat, 0.12, 0.1, wet=0.5)
    for b in range(10):
        root = ('E2', 'E2', 'E2', 'E2', 'A2', 'A2', 'A2', 'F#2', 'B1', 'B1')[b]
        for x in (0, .5):
            m.add(upright(hz(root) * (1 if x == 0 else 2), 0.42 * beat), (b + x) * beat, 0.46)
        m.add(kick(0.8, 0.2), b * beat, 0.46)
        if b % 2:
            m.add(snare(200, 0.15), b * beat, 0.36, wet=0.25)
            m.add(clap(), b * beat, 0.2, wet=0.25)
        for k in range(4):
            m.add(bongo(410 if k in (0, 3) else 290, 0.2), (b + k / 4) * beat, 0.2, 0.5, wet=0.12)
            m.add(hat(0.02), (b + k / 4) * beat, 0.13, 0.3)
    end = 10 * beat
    for k, note in enumerate(('E2', 'B2', 'E3', 'G#3', 'B3', 'C#4', 'E4')):
        m.add(twang(hz(note), 3.4, tremolo=6), end + k * 0.022, 0.26, -0.4 + 0.13 * k, wet=0.45)
    m.add(crash(3.2), end, 0.65, wet=0.35)
    m.add(kick(0.9), end, 0.6)
    m.add(boom(1.6, 41), end, 0.35, wet=0.2)
    return m.render(room=1.9, tone=5400, delay=0.75 * beat, feedback=0.3), None


def lose():
    """They always knew."""
    beat = 0.62
    m = Mix(7.8)
    for k, note in enumerate(('E2', 'B2', 'E3', 'G3', 'B3', 'D#4')):
        m.add(twang(hz(note), 3.2, tremolo=4.5), k * 0.05, 0.26, -0.4 + 0.16 * k, wet=0.5)
    last = None
    for b, length, note in ((1, 1.3, 'B4'), (2.5, .5, 'E5'), (3, 1.4, 'G5'), (4.5, .5, 'F#5'), (5, 1, 'E5'), (6, 1, 'C5'), (7, .9, 'A4'), (8, 3, 'B4')):
        m.add(whistle(hz(note) * (0.985 if b >= 7 else 1), length * beat, start=last), b * beat, 0.32, 0.1, wet=0.9, echo=0.2)
        last = hz(note)
    for b, chord, root in ((0, ['E3', 'G3', 'B3'], 'E2'), (3, ['C3', 'G3', 'E4'], 'C2'), (6, ['A2', 'E3', 'C4'], 'A1'), (8, ['B2', 'F#3', 'D#4'], 'B1'), (9.6, ['E3', 'G3', 'B3'], 'E2')):
        m.add(upright(hz(root), 1.9), b * beat, 0.55, wet=0.15)
        m.add(pad(chord, 2.4, cut=560, attack=0.3, release=1.4), b * beat, 0.28, wet=0.45)
    # Footsteps, going
    for k in range(9):
        m.add(knock(130, 0.5), (1 + k) * beat, 0.24 - 0.022 * k, -0.6 + 0.16 * k, wet=0.5 + 0.06 * k)
    return m.render(room=3.0, tone=3800, delay=0.46, feedback=0.35), None


TRACKS = {
    'play': (lambda: tail(False), -19.5, 96),
    'vote': (lambda: tail(True), -17.5, 96),
    'reveal': (reveal, -16.5, 96),
    'out': (out, -15.5, 96),
    'safe': (safe, -17, 80),
    'win': (win, -14.5, 112),
    'lose': (lose, -16.5, 96),
}

if __name__ == '__main__':
    run('undercover', TRACKS)
