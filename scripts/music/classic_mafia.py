#!/usr/bin/env python3
"""
Classic Mafia's soundtrack. See desk.py for how to run it.

A small town with a jazz club in it. Everybody tiptoes: bass and brushes and a
clarinet that knows more than it is saying. At night the same tune is a lullaby.
In court it is played very slowly, on something low.
"""
import numpy as np

from desk import *

# (beat, length in beats, note), over eight bars of four.
TUNE = [(0, .5, 'C5'), (1, .5, 'G4'), (2, .5, 'Ab4'), (2.5, .5, 'G4'), (3, .5, 'F#4'), (3.5, 1.4, 'G4'),
        (6, .5, 'Eb4'), (6.5, .5, 'G4'), (7, .9, 'C5'),
        (8, .5, 'C5'), (9, .5, 'Ab4'), (10, .5, 'Bb4'), (10.5, .5, 'Ab4'), (11, .5, 'G4'), (11.5, 1.4, 'Ab4'),
        (14, .5, 'B4'), (14.5, .5, 'D5'), (15, .9, 'F5'),
        (16, 1.4, 'Eb5'), (17.5, .5, 'D5'), (18, .5, 'C5'), (18.5, 1.4, 'G4'),
        (20, .5, 'Ab4'), (20.5, .5, 'C5'), (21, .5, 'Eb5'), (21.5, 2, 'Gb5'),
        (24, 1, 'F5'), (25, .5, 'D5'), (25.5, 1, 'Ab4'), (26.5, .5, 'G4'), (27, 1, 'B4'), (28, 2.5, 'C5')]

# One a bar: what the vibes hold, and what the bass walks.
CHANGES = [(['Eb4', 'G4', 'A4'], ['C2', 'Eb2', 'G2', 'A2']), (['Eb4', 'G4', 'A4'], ['Bb2', 'A2', 'G2', 'Eb2']),
           (['Ab3', 'Eb4', 'G4'], ['F2', 'Ab2', 'C3', 'Ab2']), (['F4', 'Ab4', 'B4'], ['G2', 'B2', 'D3', 'B2']),
           (['Eb4', 'G4', 'A4'], ['C3', 'G2', 'Eb2', 'G2']), (['C4', 'Eb4', 'Gb4'], ['Ab2', 'C3', 'Eb3', 'C3']),
           (['C4', 'F4', 'Ab4'], ['D2', 'F2', 'G2', 'B2']), (['Eb4', 'G4', 'D5'], ['C3', 'G2', 'C2', 'B1'])]


def day(voting):
    """Good morning. The vote is the same sixteen bars with the whole band leaning in."""
    beat = 60 / 108
    m = Mix(16 * 4 * beat, loop=True)

    def at(bar, b):
        return (bar * 4 + swung(b)) * beat

    for bar in range(16):
        chord, walk = CHANGES[bar % 8]
        for b, note in enumerate(walk):
            m.add(upright(hz(note), 0.92 * beat, slide=0.03 if b == 0 else 0), at(bar, b), 0.5, wet=0.08)
            if b == 3 and bar % 2:
                m.add(upright(hz(note), 0.3 * beat), at(bar, b + .5), 0.24)
        # Brushes round and round, fingers on two and four
        for b in range(4):
            m.add(brush(0.85 * beat), at(bar, b), 0.3 if b % 2 else 0.2, -0.15)
            m.add(ride(0.3), at(bar, b), 0.16 if not voting else 0.26, 0.35)
            if b % 2:
                m.add(ride(0.2), at(bar, b + .5), 0.13 if not voting else 0.22, 0.35)
                m.add(snap(), at(bar, b), 0.3, -0.4, wet=0.35)
        stabs = (0, 1.5) if bar % 2 == 0 else (2.5,)
        for b in stabs:
            for k, note in enumerate(chord):
                m.add(vibes(hz(note), 1.5, decay=0.8), at(bar, b), 0.13, wet=0.35)
        if voting:
            m.add(kick(0.35, 0.2, 48), at(bar, 0), 0.42)
            m.add(kick(0.3, 0.2, 48), at(bar, 2), 0.36)
            m.add(snare(185, 0.13, 0.7), at(bar, 1), 0.2, wet=0.25)
            m.add(snare(185, 0.13, 0.7), at(bar, 3), 0.26, wet=0.25)
            if bar % 2:
                for b in (1.5, 2.5):
                    m.add(snare(190, 0.08, 0.5), at(bar, b), 0.1, wet=0.2)
            # Brass with its hands over its mouth, one word at a time
            for b in ((1.5, 3.5) if bar % 2 == 0 else (0, 2.5)):
                for k, note in enumerate(chord):
                    m.add(horn(hz(note), 0.24 * beat, scoop=0.02), at(bar, b), 0.17, (k - 1) * 0.4, wet=0.3)
            if bar % 8 == 7:
                for k in range(8):
                    m.add(snare(180 + 6 * k, 0.07), at(bar, 0) + (2 + k / 4) * beat, 0.07 + 0.02 * k, wet=0.2)

    for start in (0, 8):
        for b, length, note in TUNE:
            seconds = max(0.16, (swung(b + length) - swung(b)) * beat * (0.62 if length < 1 else 0.95))
            when = (start * 4 + swung(b)) * beat
            if start == 8 or voting:
                m.add(reed(hz(note), seconds), when, 0.27, -0.2, wet=0.3, echo=0.08)
            else:
                # First time round it is only plucked, so you are not sure you heard it
                m.add(pluck(hz(note), 0.5, bright=7, decay=0.8), when, 0.26, -0.2, wet=0.35, echo=0.12)
            if voting and start == 8:
                m.add(horn(hz(up(note, -12)), seconds, scoop=0.03), when, 0.2, 0.3, wet=0.3)
    # Somebody walks past the window
    if not voting:
        for bar in (3, 11):
            for k in range(6):
                m.add(knock(120, 0.4), at(bar, 0) + k * 0.5 * beat, 0.05 + 0.012 * k, -0.9 + 0.3 * k, wet=0.5)
    return m.render(room=1.7, tone=4600, delay=0.66 * beat, feedback=0.3), m.n


def crickets(m, count, gain):
    """Spaced out so that they never line up."""
    for k in range(count):
        n = int(0.42 * SR)
        t = np.arange(n) / SR
        pitch = rng.uniform(4100, 4700)
        chirp = np.sin(2 * np.pi * pitch * t) * np.clip(np.sin(2 * np.pi * 27 * t), 0, 1) ** 2 * env(n, 0.05, 0.12)
        m.add(chirp, k * (m.n / SR) / count + rng.uniform(0, 0.4), gain * rng.uniform(0.5, 1), rng.choice([-0.8, 0.75]), wet=0.25)


def owl(m, at, gain=0.2, pan=0.6):
    for d, length, f in ((0, .22, 392), (.42, .16, 385), (.66, .62, 370)):
        n = int(length * SR)
        t = np.arange(n) / SR
        x = np.sin(2 * np.pi * f * (1 - 0.05 * t / length) * t) + 0.25 * bandpass(rng.standard_normal(n), 300, 700)
        m.add(x * env(n, 0.05, 0.09), at + d, gain, pan, wet=1.0)


def night():
    """The town, asleep. A lullaby with a note or two missing."""
    beat = 60 / 80
    m = Mix(16 * 3 * beat, loop=True)
    chords = [['C3', 'G3', 'Eb4']] * 4 + [['F2', 'C3', 'Ab3']] * 3 + [['G2', 'D3', 'B3']] + \
             [['C3', 'G3', 'Eb4']] * 2 + [['Ab2', 'Eb3', 'C4']] * 2 + [['D3', 'Ab3', 'C4'], ['G2', 'F3', 'B3'], ['C3', 'G3', 'Eb4'], ['G2', 'F3', 'B3']]
    song = [(0, 2, 'C5'), (2, 1, 'G4'), (3, 1, 'Ab4'), (4, 1, 'G4'), (5, 1, 'F#4'), (6, 3, 'G4'), (9, 1, 'Eb4'), (10, 1, 'G4'), (11, 1, 'C5'),
            (12, 2, 'C5'), (14, 1, 'Ab4'), (15, 1, 'Bb4'), (16, 1, 'Ab4'), (17, 1, 'G4'), (18, 3, 'Ab4'), (21, 1, 'B4'), (22, 1, 'D5'), (23, 1, 'F5'),
            (24, 2, 'Eb5'), (26, 1, 'D5'), (27, 2, 'C5'), (29, 1, 'G4'), (30, 1, 'Ab4'), (31, 1, 'C5'), (32, 1, 'Eb5'), (33, 3, 'Gb5'),
            (36, 2, 'F5'), (38, 1, 'D5'), (39, 1, 'Ab4'), (40, 1, 'G4'), (41, 1, 'B4'), (42, 4, 'C5')]
    for bar, chord in enumerate(chords):
        at = bar * 3 * beat
        m.add(upright(hz(chord[0]) / (2 if chord[0] in ('C3', 'D3') else 1), 2.2 * beat), at, 0.34, wet=0.2)
        for k, note in ((1, chord[1]), (2, chord[2])):
            m.add(pluck(hz(note), 1.0, bright=4), at + k * beat, 0.15, 0.3, wet=0.5)
        if bar % 2 == 0:
            m.add(pad(chord, 6.6 * beat, cut=430, attack=1.4, release=1.8), at, 0.24, wet=0.5)
    for b, length, note in song:
        # Wound by hand, so never quite on time
        when = b * beat + rng.uniform(-0.012, 0.02)
        m.add(bell(hz(up(note, 12)), 2.6, hard=0.7, ratio=4.0, decay=1.3), when, 0.17, -0.15, wet=0.7, echo=0.28)
        if length >= 2:
            m.add(choir(hz(note), length * beat + 1.0, 0.8, 1.1), when, 0.07, wet=1.0)
    crickets(m, 26, 0.022)
    owl(m, 13.4 * beat, 0.1, 0.7)
    owl(m, 37.4 * beat, 0.07, -0.7)
    wind = bandpass(np.stack([noise(m.n / SR)[:m.n], noise(m.n / SR)[:m.n]]), 160, 700, True)
    t = np.arange(m.n) / m.n
    m.dry += wind * 0.02 * (1 + 0.7 * np.sin(2 * np.pi * 2 * t))
    return m.render(room=3.4, tone=3600, delay=beat, feedback=0.4), m.n


def court(verdict):
    """All rise. While the town decides, the drums come in under the same eight bars."""
    beat = 60 / 72
    m = Mix(8 * 4 * beat, loop=True)
    roots = ['C2', 'C2', 'Ab1', 'G1', 'C2', 'Db2', 'G1', 'G1']
    tops = [['Eb3', 'G3'], ['Eb3', 'Ab3'], ['Eb3', 'C4'], ['D3', 'B3'], ['Eb3', 'G3'], ['F3', 'Ab3'], ['F3', 'B3'], ['D3', 'Ab3']]
    for bar in range(8):
        at = bar * 4 * beat
        for k in range(8):
            size = int(0.3 * beat * SR)
            x = saws(hz(roots[bar]), 0.3 * beat, np.linspace(700, 240, size), voices=4, spread=0.08) * env(size, 0.012, 0.09)
            if k not in (3, 6):
                m.add(np.tanh(x * 1.3), at + k * beat / 2, 0.32 if k % 4 == 0 else 0.2, wet=0.25)
        m.add(pad(tops[bar], 4.3 * beat, cut=780, attack=0.7, release=0.9), at, 0.25, wet=0.45)
        if bar % 2 == 0:
            m.add(timpani(hz(roots[bar]), 2.2), at, 0.42, wet=0.4)
        # The clock on the wall
        for b in range(4):
            m.add(block(1250), at + b * beat, 0.12, 0.5, wet=0.3)
            m.add(block(960), at + (b + .5) * beat, 0.09, 0.5, wet=0.3)
        if verdict:
            for b in range(4):
                m.add(kick(0.15, 0.24, 42), at + b * beat, 0.42)
                m.add(kick(0.1, 0.2, 42), at + (b + .27) * beat, 0.26)
            for k in range(16):
                swell = (bar % 4 * 16 + k) / 64
                m.add(snare(175, 0.06, 0.8), at + k * beat / 4, 0.035 + 0.1 * swell, 0.1, wet=0.25)
            m.add(timpani(hz(roots[bar]), 1.2), at + 3.5 * beat, 0.3, wet=0.3)
            size = int(4 * beat * SR)
            shiver = lowpass(0.6 + 0.4 * np.sign(np.sin(2 * np.pi * np.arange(size) / SR / (beat / 6))), 40)
            for note in tops[bar]:
                m.add(saws(hz(up(note, 12)), 4 * beat, 1500 + 160 * bar, voices=4, spread=0.14)[:, :size] * shiver * env(size, 0.2, 0.2), at, 0.075, wet=0.4)
    for b, length, note in [(0, 1, 'C4'), (1, 1, 'G3'), (2, .5, 'Ab3'), (2.5, .5, 'G3'), (3, .5, 'F#3'), (3.5, 2.5, 'G3'), (8, 1, 'C4'), (9, 1, 'Ab3'), (10, 1, 'G3'), (11, 1, 'F3'), (12, 3, 'B3'),
                            (16, 1.5, 'Eb4'), (17.5, .5, 'D4'), (18, 1, 'C4'), (19, 1, 'G3'), (20, 3, 'Ab3'), (24, 1, 'F4'), (25, 1, 'D4'), (26, 1, 'Ab3'), (27, 1, 'G3'), (28, 3, 'B3')]:
        m.add(reed(hz(note), length * beat * 0.92, scoop=0.02), b * beat, 0.25, -0.25, wet=0.5)
    return m.render(room=2.8, tone=3800), m.n


# ── The moments ──────────────────────────────────────────────────────────────

def reveal():
    """A card, slid across the table."""
    m = Mix(6.6)
    beat = 0.42
    m.add(brush(0.5) * 1.6, 0, 0.7, -0.2, wet=0.2)
    m.add(knock(150), 0.42, 0.6, wet=0.2)
    for b, note in ((0, 'C2'), (4, 'Ab2'), (6, 'G2'), (8, 'C2')):
        m.add(upright(hz(note), 1.6 if b < 8 else 2.6, slide=0.05), 0.5 + b * beat, 0.62, wet=0.15)
    for b, length, note in TUNE[:6]:
        m.add(reed(hz(note), 0.2 if length < 1 else 0.8), 0.5 + b * beat, 0.34, -0.1, wet=0.4, echo=0.12)
        m.add(pluck(hz(up(note, -12)), 0.6), 0.5 + b * beat, 0.16, 0.3, wet=0.3)
    for note in ('Eb4', 'G4', 'A4', 'D5'):
        m.add(vibes(hz(note), 3.4, decay=1.8), 0.5 + 8 * beat, 0.17, wet=0.5)
    for b in (1, 3, 5, 7):
        m.add(snap(), 0.5 + b * beat, 0.36, 0.4, wet=0.4)
    return m.render(room=2.2, tone=4600, delay=0.3, feedback=0.3), None


def nightfall():
    """Lights out, one window at a time."""
    m = Mix(5.6)
    for k, note in enumerate(('C6', 'G5', 'Eb5', 'C5', 'Ab4', 'G4')):
        m.add(bell(hz(note), 2.8, hard=0.9, ratio=4.0, decay=1.4), 0.1 + k * 0.3 * (1 + 0.05 * k), 0.26, -0.5 + 0.2 * k, wet=0.8, echo=0.2)
    m.add(pad(['C3', 'G3', 'Eb4'], 5.0, cut=560, attack=0.9, release=2.8), 0.2, 0.5, wet=0.5)
    m.add(upright(hz('C2'), 2.6), 2.05, 0.6, wet=0.3)
    owl(m, 2.6, 0.26, 0.6)
    return m.render(room=3.4, tone=3800, delay=0.4, feedback=0.35), None


def birds(m, times, gain=0.1):
    for at, pan in times:
        for k in range(int(rng.integers(2, 5))):
            n = int(0.09 * SR)
            t = np.linspace(0, 1, n)
            f = rng.uniform(2700, 3600) * (1 + 0.35 * np.sin(np.pi * t * rng.choice([1, 1.6])))
            m.add(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.012, 0.03), at + k * 0.13, gain, pan, wet=0.6)


def morning():
    """Everybody is still here."""
    beat = 0.36
    m = Mix(5.4)
    for b, length, note in ((0, .5, 'C5'), (1, .5, 'G4'), (2, .5, 'A4'), (2.5, .5, 'G4'), (3, .5, 'F#4'), (3.5, .5, 'G4'), (5, .5, 'B4'), (6, 2, 'C5')):
        m.add(reed(hz(note), 0.17 if length < 1 else 0.7), 0.15 + swung(b) * beat, 0.32, -0.1, wet=0.35)
        m.add(bell(hz(up(note, 12)), 1.2, hard=0.6), 0.15 + swung(b) * beat, 0.09, 0.3, wet=0.5)
    for b, note, chord in ((0, 'C2', ['E4', 'G4']), (2, 'F2', ['F4', 'A4']), (4, 'G2', ['F4', 'B4']), (6, 'C2', ['E4', 'G4', 'D5'])):
        m.add(upright(hz(note), 0.8 if b < 6 else 1.8), 0.15 + b * beat, 0.55, wet=0.1)
        for c in chord:
            m.add(vibes(hz(c), 1.0 if b < 6 else 2.6, decay=1.2), 0.15 + (b + (0 if b == 6 else 1)) * beat, 0.16, wet=0.4)
    birds(m, ((0.05, -.7), (0.9, .6), (2.0, -.4), (2.9, .75), (3.5, -.6)))
    return m.render(room=1.8, tone=5600), None


def murder():
    """Everybody is not still here."""
    m = Mix(6.2)
    m.add(boom(3.4, 32), 0, 0.8, wet=0.3)
    for k, note in enumerate(('C3', 'Gb3', 'B3', 'F4')):
        size = int(1.9 * SR)
        x = saws(hz(note), 1.9, sweep([(0, 4200), (0.25, 1800), (1.9, 420)], size), voices=5, spread=0.16)
        m.add(x * env(size, 0.006, 1.5), 0, 0.23, (k - 1.5) * 0.4, wet=0.4)
        m.add(horn(hz(note), 1.5, scoop=0.08), 0.01, 0.24, (1.5 - k) * 0.3, wet=0.35)
    m.add(crash(2.2), 0, 0.3, wet=0.3)
    for at, note, g in ((0.95, 'C3', .75), (2.2, 'C3', .6), (3.45, 'C3', .5)):
        m.add(toll(hz(note), 3.2), at, g, wet=0.8)
    for at, note in ((1.3, 'C4'), (1.9, 'G3'), (2.5, 'Ab3'), (3.1, 'F#3'), (3.45, 'G3')):
        m.add(reed(hz(note), 0.55 if at < 3.4 else 1.5), at, 0.24, -0.2, wet=0.7)
    return m.render(room=3.2, tone=4200), None


def gavel():
    """Order. Order."""
    m = Mix(4.6)
    for at, g in ((0.02, 1.0), (0.34, 0.85), (0.86, 1.1)):
        m.add(knock(165, 1.3), at, g, wet=0.35)
        m.add(knock(90, 0.3), at + 0.004, g * 0.5, wet=0.2)
    hit = 1.25
    m.add(timpani(hz('C2'), 2.6), hit, 0.8, wet=0.4)
    for k, note in enumerate(('C2', 'G2', 'C3', 'Eb3', 'Ab3')):
        size = int(2.6 * SR)
        x = saws(hz(note), 2.6, sweep([(0, 500), (0.08, 2200), (2.6, 380)], size), voices=5, spread=0.13)
        m.add(x * env(size, 0.02, 1.9), hit, 0.17, (k - 2) * 0.35, wet=0.4)
    for k in range(5):
        m.add(timpani(hz('G1') * (1 if k % 2 else 1.5), 0.7), hit + 1.1 + k * 0.17, 0.16 + 0.05 * k, wet=0.3)
    m.add(timpani(hz('C2'), 1.4), hit + 2.0, 0.6, wet=0.4)
    return m.render(room=2.6, tone=4200), None


def out():
    """Guilty. The cell door, and a trombone nobody asked for."""
    m = Mix(5.8)
    m.add(knock(165, 1.3), 0.0, 1.0, wet=0.35)
    clang = sum(np.sin(2 * np.pi * f * np.arange(int(1.6 * SR)) / SR) * np.exp(-np.arange(int(1.6 * SR)) / SR * d) for f, d in ((233, 4), (371, 5), (598, 6), (947, 8), (1523, 11)))
    m.add(clang * env(len(clang), 0.001, 0.4) * 0.22, 0.42, 1.0, wet=0.5)
    m.add(boom(1.8, 40), 0.42, 0.7, wet=0.2)
    for k in range(5):
        m.add(knock(420 + 30 * k, 0.6), 0.42 + 0.05 + 0.028 * k, 0.16, 0.3, wet=0.4)
    at = 1.25
    for k, (note, length) in enumerate((('Eb4', .42), ('D4', .42), ('Db4', .42), ('C4', 1.9))):
        when = at + k * 0.5
        m.add(horn(hz(up(note, -12)), length, wah=2.4 if length < 1 else 5.2, scoop=0.07), when, 0.5, -0.15, wet=0.4)
        m.add(horn(hz(note), length, wah=2.4 if length < 1 else 5.2, scoop=0.07), when, 0.22, 0.2, wet=0.4)
        m.add(upright(hz(up(note, -24)), length), when, 0.5, wet=0.1)
        m.add(snap(), when + 0.25, 0.2, 0.5, wet=0.4)
    return m.render(room=2.2, tone=4400), None


def safe():
    """Nobody hangs today."""
    m = Mix(4.4)
    for at, note, length in ((0.05, 'G4', .16), (0.27, 'Ab4', .16), (0.49, 'G4', .16), (0.71, 'F#4', .16), (0.93, 'G4', .6)):
        m.add(reed(hz(note), length), at, 0.34, -0.1, wet=0.4)
    for at, note in ((0.05, 'C3'), (0.93, 'G2'), (1.7, 'C2')):
        m.add(upright(hz(note), 0.8 if at < 1.5 else 2.2), at, 0.6, wet=0.15)
    for note in ('Eb4', 'G4', 'A4', 'D5'):
        m.add(vibes(hz(note), 2.6, decay=1.5), 1.7, 0.17, wet=0.5)
    m.add(brush(0.5), 1.7, 0.5, wet=0.2)
    return m.render(room=2.2, tone=4200), None


def win():
    """The band has been waiting all night to play this."""
    beat = 60 / 176
    m = Mix(7.6)
    line = [(0, 1, 'C5'), (1.5, .5, 'G4'), (2, .5, 'A4'), (2.5, .5, 'G4'), (3, 1, 'E5'), (4.5, .5, 'D5'), (5, .5, 'E5'), (5.5, .5, 'F5'), (6, .5, 'F#5'), (6.5, 1, 'G5'), (8, .5, 'A5'), (8.5, .5, 'G5'), (9.5, .5, 'B5'), (10, 5, 'C6')]
    for b, length, note in line:
        seconds = length * beat * (0.8 if length <= 1 else 1)
        for lift, g, pan in ((0, .3, -.2), (-12, .24, .3), (-5, .15, 0)):
            m.add(horn(hz(up(note, lift)), seconds, wah=0 if length < 3 else 6, scoop=0.03), swung(b) * beat, g, pan, wet=0.35)
        m.add(reed(hz(note), seconds), swung(b) * beat, 0.16, -0.4, wet=0.3)
    for b, note in enumerate(('C3', 'E3', 'G3', 'A3', 'D3', 'F3', 'G3', 'B2', 'F2', 'G2')):
        m.add(upright(hz(note), 0.9 * beat), b * beat, 0.5)
        m.add(ride(0.25), b * beat, 0.3, 0.3)
        if b % 2:
            m.add(snare(195, 0.14), b * beat, 0.34, wet=0.25)
            m.add(ride(0.2), swung(b + .5) * beat, 0.25, 0.3)
        else:
            m.add(kick(0.5, 0.2), b * beat, 0.45)
    for k in range(6):
        m.add(snare(200, 0.07), (8.5 + k / 4) * beat, 0.12 + 0.04 * k, wet=0.2)
    end = 10 * beat
    for note in ('C3', 'G3', 'E4', 'A4', 'D5'):
        m.add(vibes(hz(note), 3.6, decay=1.8), end, 0.18, wet=0.45)
    m.add(upright(hz('C2'), 2.8), end, 0.7)
    m.add(kick(0.8), end, 0.6)
    m.add(crash(3.4), end, 0.6, wet=0.35)
    m.add(kick(0.7), end + 5.6 * beat, 0.5)
    m.add(snare(190, 0.2), end + 5.6 * beat, 0.35, wet=0.3)
    return m.render(room=1.9, tone=5400), None


def lose():
    """Last orders."""
    beat = 0.62
    m = Mix(8.2)
    for b, chord, bass in ((0, ['Eb4', 'G4', 'A4'], 'C2'), (3, ['C4', 'F4', 'Ab4'], 'D2'), (5, ['F4', 'Ab4', 'B4'], 'G1'), (7, ['Eb4', 'G4', 'B4'], 'C2')):
        m.add(upright(hz(bass), 1.9 if b < 7 else 3.4), b * beat, 0.6, wet=0.2)
        m.add(pad(chord, 2.6 if b < 7 else 3.6, cut=700, attack=0.2, release=1.6), b * beat, 0.26, wet=0.4)
        for note in chord:
            m.add(vibes(hz(note), 2.4, decay=1.6), b * beat, 0.12, wet=0.5)
    for b, length, note in ((0.5, .5, 'C5'), (1, .5, 'G4'), (1.5, .5, 'Ab4'), (2, .5, 'G4'), (2.5, .5, 'F#4'), (3, 1.6, 'F4'), (5, .5, 'Ab4'), (5.5, .5, 'G4'), (6, .8, 'D4'), (7, 4, 'C4')):
        m.add(horn(hz(note), length * beat, wah=0 if length < 3 else 4.6, scoop=0.05), b * beat, 0.4, -0.1, wet=0.6)
    m.add(boom(2.6, 34), 7 * beat, 0.4, wet=0.3)
    for b in range(1, 9, 2):
        m.add(brush(0.5), b * beat, 0.4, 0.2, wet=0.2)
    return m.render(room=3.0, tone=3600), None


def jester():
    """A steam organ, with somebody inside it laughing."""
    beat = 0.3
    m = Mix(8.4)

    def pipe(f, seconds):
        n = int(seconds * SR)
        t = np.arange(n) / SR
        x = sum(g * np.sin(2 * np.pi * f * h * (1 + 0.004 * np.sin(2 * np.pi * 6 * t)) * t) for h, g in ((1, 1), (2, .5), (3, .18), (4, .22)))
        return (x + bandpass(rng.standard_normal(n), 1800, 6000) * 0.1) * env(n, 0.02, min(0.04, seconds / 4)) * 0.3
    tune = [(0, 1, 'C5'), (1, .5, 'G4'), (1.5, .5, 'Ab4'), (2, .5, 'G4'), (2.5, .5, 'F#4'), (3, 2, 'G4'), (5, 1, 'B4'), (6, 1, 'C5'), (7, 1, 'D5'), (8, 1, 'Eb5'), (9, 1, 'D5'), (10, 1, 'Ab4'), (11, 1, 'B4'),
            (12, 1, 'C5'), (13, 1, 'Eb5'), (14, 1, 'G5'), (15, 1, 'F#5'), (16, .5, 'G5'), (16.5, .5, 'Ab5'), (17, 1, 'B5'), (18, 1.6, 'C6')]
    for b, length, note in tune:
        m.add(pipe(hz(note), length * beat * 0.85), 0.1 + b * beat, 0.6, 0.15, wet=0.3)
        m.add(pipe(hz(note) * 2.01, length * beat * 0.7), 0.1 + b * beat, 0.16, -0.3, wet=0.3)
    for bar, (root, a, c) in enumerate((('C3', 'Eb4', 'G4'), ('G2', 'D4', 'F4'), ('Ab2', 'Eb4', 'Ab4'), ('G2', 'F4', 'B4'), ('C3', 'Eb4', 'G4'), ('G2', 'F4', 'B4'))):
        m.add(horn(hz(root), 0.5 * beat, scoop=0.02), 0.1 + bar * 3 * beat, 0.55, -0.2, wet=0.2)
        m.add(kick(0.6, 0.18), 0.1 + bar * 3 * beat, 0.36)
        for k in (1, 2):
            for note in (a, c):
                m.add(pipe(hz(note), 0.4 * beat), 0.1 + (bar * 3 + k) * beat, 0.24, -0.35, wet=0.25)
            m.add(ride(0.1), 0.1 + (bar * 3 + k) * beat, 0.3, 0.3)
    end = 0.1 + 18 * beat
    m.add(crash(1.8), end, 0.45, wet=0.3)
    m.add(kick(0.8), end, 0.5)
    for k in range(7):
        m.add(horn(hz('Eb5') * 0.93 ** k, 0.12, scoop=-0.1), end + 0.55 + k * 0.15, 0.36, np.sin(k) * 0.5, wet=0.4)
    return m.render(room=2.0, tone=5200), None


TRACKS = {
    'day': (lambda: day(False), -19.5, 96),
    'vote': (lambda: day(True), -17.5, 96),
    'night': (night, -21, 80),
    'trial': (lambda: court(False), -20, 80),
    'verdict': (lambda: court(True), -18, 96),
    'reveal': (reveal, -16.5, 96),
    'nightfall': (nightfall, -17.5, 80),
    'morning': (morning, -17, 96),
    'murder': (murder, -14.5, 96),
    'gavel': (gavel, -15, 96),
    'out': (out, -15.5, 96),
    'safe': (safe, -17.5, 80),
    'win': (win, -14.5, 112),
    'lose': (lose, -16, 96),
    'jester': (jester, -15.5, 96),
}

if __name__ == '__main__':
    run('classic_mafia', TRACKS)
