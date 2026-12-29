#!/usr/bin/env python3
"""
Word Impostor's soundtrack. See desk.py for how to run it.

A game show made of wood. Marimba, claps and a bass that cannot stand still, and
every so often one note that does not belong, which is the whole game.
"""
import numpy as np

from desk import *

TUNE = [(0, .5, 'A4'), (.5, .5, 'C5'), (1.5, .5, 'D5'), (2, 1, 'C5'), (3.5, .5, 'A4'), (4, .5, 'F4'), (4.5, .5, 'A4'), (5.5, 1.5, 'G4'),
        (8, .5, 'Bb4'), (8.5, .5, 'D5'), (9.5, .5, 'F5'), (10, 1, 'D5'), (11.5, .5, 'Bb4'), (12, .5, 'G4'), (12.5, .5, 'Bb4'), (13.5, .5, 'A4'), (14, .5, 'G4'), (14.5, 1, 'E4'),
        (16, .5, 'A4'), (16.5, .5, 'C5'), (17.5, .5, 'D5'), (18, 1, 'C5'), (19.5, .5, 'A4'), (20, .5, 'F#4'), (20.5, .5, 'A4'), (21, .5, 'C5'), (21.5, 1.5, 'Eb5'),
        (24, .5, 'D5'), (24.5, .5, 'Bb4'), (25.5, .5, 'G4'), (26, .5, 'E4'), (26.5, .5, 'G4'), (27.5, .5, 'A4'), (28, 1, 'F4'), (29.5, .5, 'C5'), (30, 1, 'F5')]

# One a bar: three notes for the marimba, and where the bass lives.
CHANGES = [(['F4', 'A4', 'C5'], 'F2', 'C3'), (['F4', 'A4', 'D5'], 'D2', 'A2'), (['F4', 'Bb4', 'D5'], 'G2', 'D3'), (['E4', 'Bb4', 'C5'], 'C2', 'G2'),
           (['F4', 'A4', 'C5'], 'F2', 'C3'), (['F#4', 'A4', 'C5'], 'D2', 'A2'), (['F4', 'Bb4', 'D5'], 'G2', 'C3'), (['F4', 'A4', 'C5'], 'F2', 'C3')]


def play(voting):
    """Giving clues. For the vote, everybody starts pointing: same bars, more elbows."""
    beat = 60 / 116
    m = Mix(16 * 4 * beat, loop=True)
    for bar in range(16):
        at = bar * 4 * beat
        chord, low, high = CHANGES[bar % 8]
        for b, note, g in ((0, low, .55), (1.5, high, .4), (2, low, .42), (3.5, high, .36)):
            m.add(upright(hz(note), 0.42 * beat), at + b * beat, g, wet=0.06)
        # Round and round, with holes in it
        for k, pick in enumerate([0, None, 2, 1, None, 2, 0, None, 1, None, 2, 0, None, 1, 2, None]):
            if pick is None and not (voting and k % 4 == 1):
                continue
            m.add(marimba(hz(chord[pick or 0]), 0.42), at + k * beat / 4, 0.17 if k % 4 else 0.24, 0.45 if k % 2 else 0.1, wet=0.14)
        for k in range(8):
            m.add(shaker(0.05 if k % 2 else 0.075), at + k * beat / 2, 0.3 if k % 2 else 0.18, -0.35)
        for b in (1, 3):
            m.add(clap(), at + b * beat, 0.24, 0.1, wet=0.22)
        for b, f in ((0.75, 820), (2.5, 1080), (2.75, 820)) if bar % 2 else ((3.25, 1080), (3.5, 820)):
            m.add(block(f), at + b * beat, 0.17, -0.6, wet=0.2)
        if voting:
            for b in range(4):
                m.add(kick(0.7, 0.2, 50), at + b * beat, 0.5)
                m.add(hat(0.03), at + (b + .5) * beat, 0.24, 0.3)
                m.add(marimba(hz(up(chord[b % 3], 12)), 0.25), at + (b + .5) * beat, 0.12, -0.5, wet=0.2)
            m.add(snare(210, 0.1, 0.8), at + 1 * beat, 0.24, wet=0.2)
            m.add(snare(210, 0.1, 0.8), at + 3 * beat, 0.24, wet=0.2)
            for b in (0, 1.5, 3):
                for note in chord:
                    m.add(horn(hz(up(note, -12)), 0.2 * beat, scoop=0.02), at + b * beat, 0.1, 0.3, wet=0.2)
            if bar % 4 == 3:
                for k in range(8):
                    m.add(bongo(260 + 26 * k, 0.4), at + (2 + k / 4) * beat, 0.16 + 0.02 * k, -0.4 + 0.1 * k, wet=0.15)
    for start in (0, 8):
        for b, length, note in TUNE:
            when = (start * 4 + b) * beat
            if start == 8 or voting:
                m.add(whistle(hz(up(note, 12)), length * beat * 0.85), when, 0.17, -0.1, wet=0.3, echo=0.12)
                m.add(vibes(hz(note), 0.9, decay=0.7), when, 0.25, wet=0.25)
            else:
                m.add(vibes(hz(note), 0.9, decay=0.7), when, 0.24, wet=0.3, echo=0.1)
        # The one that does not belong
        for bar, note in ((3, 'Gb3'), (7, 'B2')):
            m.add(reed(hz(note), 0.5 * beat, scoop=0.06), ((start + bar) * 4 + 3) * beat, 0.42, 0.5, wet=0.2)
    return m.render(room=1.3, tone=5600, delay=0.75 * beat, feedback=0.3), m.n


def guess():
    """One answer, and a very large clock."""
    beat = 60 / 96
    m = Mix(12 * 4 * beat, loop=True)
    roots = ['F2', 'F2', 'Eb2', 'Eb2', 'Db2', 'Db2', 'C2', 'C2', 'F2', 'Gb2', 'C2', 'C2']
    tops = [('C5', 'Db5'), ('C5', 'Db5'), ('Bb4', 'B4'), ('Bb4', 'B4'), ('Ab4', 'A4'), ('Ab4', 'A4'), ('G4', 'Ab4'), ('G4', 'E5'), ('C5', 'Db5'), ('Db5', 'D5'), ('E5', 'F5'), ('G5', 'Ab5')]
    for bar in range(12):
        at = bar * 4 * beat
        for b in range(4):
            m.add(block(1180 if b % 2 == 0 else 880), at + b * beat, 0.42, 0.3 if b % 2 else -0.3, wet=0.35)
            m.add(kick(0.15, 0.22, 44), at + b * beat, 0.34)
            m.add(kick(0.1, 0.2, 44), at + (b + .28) * beat, 0.2)
        for k in range(16):
            note = tops[bar][k % 2]
            m.add(marimba(hz(note), 0.24, 0.7), at + k * beat / 4, 0.1 + 0.05 * (k / 16) + (0.05 if k % 4 == 0 else 0), 0.4, wet=0.3)
        for b in (0, 1.5, 3):
            m.add(upright(hz(roots[bar]), 0.6 * beat), at + b * beat, 0.45, wet=0.1)
        m.add(pad([up(roots[bar], 12), up(roots[bar], 19), up(roots[bar], 24)], 4.2 * beat, cut=520 + 40 * bar, attack=0.5, release=0.7), at, 0.22, wet=0.4)
        if bar % 4 == 3:
            m.add(timpani(hz(roots[bar]), 1.4), at + 2 * beat, 0.4, wet=0.3)
            m.add(timpani(hz(roots[bar]) * 1.5, 1.0), at + 3 * beat, 0.32, wet=0.3)
    return m.render(room=1.9, tone=4600), m.n


# ── The moments ──────────────────────────────────────────────────────────────

def reveal():
    """Letters, tipped out of a bag."""
    m = Mix(5.4)
    for k in range(22):
        at = 0.05 + 0.75 * (k / 22) ** 0.8 + rng.uniform(0, 0.02)
        m.add(block(rng.uniform(700, 1900)), at, rng.uniform(0.15, 0.4), rng.uniform(-.8, .8), wet=0.15)
    for k, note in enumerate(('F4', 'A4', 'C5', 'D5', 'F5', 'A5', 'C6')):
        m.add(marimba(hz(note), 0.5), 0.95 + k * 0.075, 0.42, -0.5 + k * 0.16, wet=0.2)
    end = 1.55
    for note in ('F2', 'F3'):
        m.add(upright(hz(note), 1.6), end, 0.55, wet=0.1)
    for note in ('A4', 'C5', 'F5'):
        m.add(vibes(hz(note), 2.8, decay=1.5), end, 0.22, wet=0.45)
        m.add(marimba(hz(note), 0.6), end, 0.3, wet=0.2)
    m.add(clap(), end, 0.5, wet=0.3)
    m.add(ride(1.2), end, 0.5, 0.2, wet=0.3)
    # And the question
    for at, note in ((2.45, 'C5'), (2.68, 'Eb5'), (2.91, 'Gb5')):
        m.add(whistle(hz(note), 0.2 if note != 'Gb5' else 0.7), at, 0.36, 0.1, wet=0.5, echo=0.2)
    m.add(block(820), 3.6, 0.4, -0.3, wet=0.4)
    return m.render(room=1.6, tone=5600, delay=0.23, feedback=0.3), None


def out():
    """Wrong answer. Trapdoor."""
    m = Mix(5.0)
    for at, length in ((0, 0.2), (0.27, 0.85)):
        size = int(length * SR)
        for f in (117, 124.5, 175):
            m.add(np.tanh(saws(f, length, 2400, voices=2, spread=0.05, odd=True) * 2) * env(size, 0.004, 0.03), at, 0.22, wet=0.12)
    size = int(1.0 * SR)
    t = np.arange(size) / SR
    slide = np.sin(2 * np.pi * np.cumsum(np.geomspace(1500, 260, size)) / SR) * env(size, 0.02, 0.1)
    m.add(slide * (1 + 0.1 * np.sin(2 * np.pi * 9 * t)), 1.25, 0.3, wet=0.4, echo=0.15)
    for k, note in enumerate(('F5', 'E5', 'Eb5', 'D5', 'Db5', 'C5', 'B4', 'Bb4', 'A4', 'Ab4')):
        m.add(marimba(hz(note), 0.4), 1.3 + k * 0.09, 0.3, 0.5 - k * 0.1, wet=0.2)
    m.add(boom(1.4, 46), 2.35, 0.75, wet=0.2)
    m.add(timpani(hz('F2'), 1.8), 2.35, 0.6, wet=0.3)
    for k in range(6):
        m.add(block(rng.uniform(500, 1300)), 2.4 + k * 0.09 * (1 + k * 0.12), 0.34 - 0.045 * k, rng.uniform(-.6, .6), wet=0.3)
    return m.render(room=1.6, tone=5000, delay=0.2, feedback=0.3), None


def safe():
    """Nobody? Nobody."""
    m = Mix(3.8)
    for at, note in ((0.05, 'C5'), (0.25, 'A4'), (0.45, 'F4'), (0.8, 'Gb4'), (1.0, 'Gb4')):
        m.add(marimba(hz(note), 0.5), at, 0.5, -0.1, wet=0.25)
        m.add(upright(hz(up(note, -24)), 0.3), at, 0.3)
    m.add(reed(hz('F3'), 0.7, scoop=0.08), 1.4, 0.5, 0.2, wet=0.3)
    m.add(block(820), 2.1, 0.4, 0.4, wet=0.4)
    m.add(block(1100), 2.28, 0.4, -0.4, wet=0.4)
    return m.render(room=1.5, tone=5000), None


def win():
    """Ding ding ding."""
    beat = 60 / 138
    m = Mix(7.0)
    line = [(0, 'F5'), (.5, 'A5'), (1, 'C6'), (1.75, 'A5'), (2, 'C6'), (2.75, 'D6'), (3, 'C6'), (4, 'Bb5'), (4.5, 'D6'), (5, 'F6'), (5.75, 'E6'), (6, 'D6'), (6.5, 'E6'), (7, 'G6'), (8, 'F6')]
    for b, note in line:
        for lift, g in ((0, .3), (-12, .34)):
            m.add(marimba(hz(up(note, lift)), 0.5), b * beat, g, 0.2, wet=0.2)
        m.add(vibes(hz(up(note, -12)), 1.0 if b < 8 else 3, decay=0.8 if b < 8 else 1.8), b * beat, 0.2, wet=0.3)
        m.add(horn(hz(up(note, -12)), 0.2 if b < 8 else 1.8, scoop=0.02), b * beat, 0.3, -0.25, wet=0.3)
    for b, chord, low in ((0, ['F4', 'A4', 'C5'], 'F2'), (2, ['F4', 'A4', 'D5'], 'D2'), (4, ['F4', 'Bb4', 'D5'], 'Bb2'), (6, ['E4', 'Bb4', 'C5'], 'C2'), (8, ['F4', 'A4', 'C5', 'F5'], 'F2')):
        for x in (0, .75, 1.5) if b < 8 else (0,):
            m.add(upright(hz(low), 0.4 if b < 8 else 2.2), (b + x) * beat, 0.5)
            for note in chord:
                m.add(horn(hz(up(note, -12)), 0.14 if b < 8 else 1.8, scoop=0.02), (b + x) * beat, 0.15, 0.35, wet=0.25)
    for b in range(8):
        m.add(kick(0.8, 0.2), b * beat, 0.5)
        m.add(shaker(), (b + .5) * beat, 0.4, 0.4)
        if b % 2:
            m.add(clap(), b * beat, 0.4, wet=0.25)
            m.add(snare(205, 0.14), b * beat, 0.3, wet=0.2)
    end = 8 * beat
    m.add(crash(3), end, 0.6, wet=0.35)
    m.add(kick(0.9), end, 0.6)
    for k in range(9):
        m.add(bell(hz('C7'), 0.7, hard=0.4, ratio=2.0, decay=0.6), end + 0.5 + k * 0.11, 0.16, 0.4 if k % 2 else -0.4, wet=0.3)
    return m.render(room=1.6, tone=6200), None


def lose():
    """And you were doing so well."""
    beat = 0.5
    m = Mix(7.0)
    for b, length, note in ((0, .9, 'C5'), (1, .9, 'B4'), (2, .9, 'Bb4'), (3, 2.6, 'A4')):
        m.add(horn(hz(up(note, -12)), length * beat, wah=2 if length < 1 else 5, scoop=0.06), b * beat, 0.5, -0.1, wet=0.4)
        m.add(marimba(hz(note), 0.6), b * beat, 0.3, 0.3, wet=0.25)
        m.add(upright(hz(up(note, -31)), length * beat), b * beat, 0.5)
    for b, note in ((5.5, 'A4'), (6, 'C5'), (7, 'D5'), (7.5, 'C5'), (8.5, 'Ab4'), (9, 'F4')):
        m.add(vibes(hz(note), 2.2, decay=1.4), b * beat, 0.3, wet=0.5)
    for chord, b in ((['F3', 'C4', 'Eb4'], 3), (['Db3', 'Ab3', 'F4'], 6.5), (['F3', 'C4', 'Ab4'], 9)):
        m.add(pad(chord, 2.2, cut=620, attack=0.2, release=1.3), b * beat, 0.34, wet=0.4)
        m.add(upright(hz(up(chord[0], -12)), 1.6), b * beat, 0.45)
    m.add(block(820), 11 * beat, 0.4, 0.4, wet=0.5)
    m.add(block(620), 11.5 * beat, 0.4, -0.4, wet=0.5)
    return m.render(room=2.2, tone=4200), None


TRACKS = {
    'play': (lambda: play(False), -19.5, 96),
    'vote': (lambda: play(True), -17.5, 96),
    'guess': (guess, -18.5, 80),
    'reveal': (reveal, -16.5, 96),
    'out': (out, -15.5, 96),
    'safe': (safe, -17, 80),
    'win': (win, -14.5, 112),
    'lose': (lose, -16, 96),
}

if __name__ == '__main__':
    run('word_impostor', TRACKS)
