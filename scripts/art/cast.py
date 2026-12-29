"""Who is who. `python cast.py <out> <group> [names…] [--draft]`"""
import sys
from suspects import *

# ── The twenty faces a player can wear. The order is the avatar's number. ───
FACES = [
    ('red', '#ee3a4e', lambda g, h, l, r: beanie(h, '#ffd23f', '#ffffff')),
    ('blue', '#2f7bff', lambda g, h, l, r: cap(h, '#ff5b3a', '#ffd23f')),
    ('yellow', '#ffc52e', lambda g, h, l, r: propeller(h)),
    ('green', '#2fb85a', lambda g, h, l, r: sprout(h)),
    ('purple', '#8a4dff', lambda g, h, l, r: bow(h, '#ff5fa2', (0.14, -0.10, 0.62), 1.35, (0, 0.2, 0))),
    ('orange', '#ff8a2b', lambda g, h, l, r: specs(h)),
    ('pink', '#ff6fae', lambda g, h, l, r: cat_ears(h, '#ff6fae', '#ffd3e4')),
    ('teal', '#16b8b0', lambda g, h, l, r: bucket_hat(h, '#ffd23f')),
    ('white', '#f4efe6', lambda g, h, l, r: chef(h)),
    ('ink', '#4a4560', lambda g, h, l, r: (top_hat(h), monocle(h))),
    ('lime', '#a6d92e', lambda g, h, l, r: mohawk(h, '#ff4d8d')),
    ('brown', '#a86a3d', lambda g, h, l, r: cowboy(h, '#5b3a22', '#e5344a')),
    ('sky', '#5cc4ff', lambda g, h, l, r: paper_hat(h)),
    ('coral', '#ff7a66', lambda g, h, l, r: (flower(h, (0.36, -0.40, 0.44), 1.25, rot=(0.3, 0.2, 0.55)))),
    ('indigo', '#4c52d9', lambda g, h, l, r: party_hat(h)),
    ('mint', '#7ce0b0', lambda g, h, l, r: moustache(h)),
    ('magenta', '#d92fb0', lambda g, h, l, r: star_shades(h)),
    ('sand', '#e3bd86', lambda g, h, l, r: fila(h)),
    ('steel', '#93a3b8', lambda g, h, l, r: saucepan(h)),
    ('plum', '#8c2f63', lambda g, h, l, r: gele(h)),
]
LOOKS = [(0.75, 0.0), (-0.75, 0.05), (0.5, 0.4), (-0.6, -0.2), (0.8, 0.2)]


def face(name):
    i = [f[0] for f in FACES].index(name)
    _, colour, wear = FACES[i]
    p = pawn(colour, look=LOOKS[i % 5], lid=(0.30, 0.18, 0.38, 0.24)[i % 4], mouth=('flat', 'smirk', 'oh', 'smirk')[i % 4], hands=False)
    wear(*p)


# ── The roles ───────────────────────────────────────────────────────────────

def up(h, x=0.0, y=-0.12, z=0.12):
    h.location.x += x
    h.location.y += y
    h.location.z += z


def civilian():
    g, h, l, r = pawn('#f0b35b', look=(0.5, 0.3), lid=0.12, mouth='oh')
    cap(h, '#6e8b4a', '#55703a', 0.25)
    up(r)
    rod(mat('#3a3f4c', rough=0.4), 0.02, 0.3, parent=r, loc=(0, -0.06, 0.2))
    box(mat('#ffdf7a', rough=0.2, glow=2.4), (0.17, 0.17, 0.24), 0.05, parent=r, loc=(0, -0.08, -0.26))
    for z in (-0.12, -0.40):
        box(mat('#3a3f4c', rough=0.4), (0.24, 0.24, 0.05), 0.02, parent=r, loc=(0, -0.08, z))


def detective():
    g, h, l, r = pawn('#4a9be0', look=(0.8, 0.1), lid=0.32, mouth='flat')
    deerstalker(h)
    up(r, -0.10, -0.22, 0.10)
    magnifier(r)


def doctor():
    g, h, l, r = pawn('#eef6fa', look=(-0.5, -0.3), lid=0.2, mouth='smile')
    mirror_band(h)
    ring(mat('#27b6a8', rough=0.4), 0.40, 0.035, PI * 1.0, parent=g, loc=(0, -0.05, 0.92), rot=(-0.85, 0, PI))
    rod(steel(), 0.10, 0.05, parent=g, loc=(0, -0.60, 0.60), rot=(PI / 2 - 0.3, 0, 0))
    medkit((0.80, -0.35, 0), g)
    r.location.z = 0.62


def bodyguard():
    g, h, l, r = pawn('#3c4a63', look=(0, 0), lid=0.0, mouth='flat')
    shades(h)
    tie(g, '#17131f')
    up(l, 0.10, -0.32, 0.0)
    shield(l)
    tube(mat('#f4efe6', rough=0.4), [(0.60, -0.05, 0.0), (0.62, 0.0, -0.25), (0.45, 0.0, -0.5)], 0.02, parent=h)


def vigilante():
    g, h, l, r = pawn('#d9632b', look=(0.7, 0.0), lid=0.34, brow=0.3, mouth='flat')
    bandit(h)
    for s in (-1, 1):
        ball(mat('#ffffff', rough=0.1, coat=1), 0.15, parent=h, loc=(s * 0.21, -0.585, 0.05), scale=(1, 0.40, 0.62))
        ball(mat(INK, rough=0.1, coat=1), 0.07, parent=h, loc=(s * 0.21 + 0.05, -0.645, 0.05), scale=(1, 0.4, 1))
    cowboy(h, '#3b2c4d', '#ffd23f')
    up(r, -0.02, -0.12, 0.16)
    pistol(r)


def mayor():
    g, h, l, r = pawn('#7a4fd0', look=(-0.6, 0.1), lid=0.35, mouth='smile')
    top_hat(h, '#2a2036', '#ffd23f')
    tube(mat('#ffd23f', rough=0.4), [(-0.36, -0.12, 0.86), (0.05, -0.47, 0.66), (0.52, -0.42, 0.36)], 0.055, parent=g)
    rod(brass(), 0.13, 0.05, parent=g, loc=(0.10, -0.56, 0.56), rot=(PI / 2 - 0.3, 0, 0))
    up(r)
    gavel(r)


def medium():
    g, h, l, r = pawn('#a77bf0', look=(0.0, -0.5), lid=0.42, mouth='oh')
    ring(cloth('#ffb020'), 0.56, 0.085, parent=h, loc=(0, 0, 0.26))
    ball(cloth('#5a2fa8'), 0.62, above=0.42, parent=h)
    ball(mat('#2fe0c8', rough=0.05, coat=1, glow=0.5), 0.085, parent=h, loc=(0, -0.63, 0.31))
    for s in (-1, 1):
        ring(brass(), 0.10, 0.022, parent=h, loc=(s * 0.60, -0.05, -0.18), rot=(PI / 2, 0, 0.5))
    crystal((0, -0.98, 0), g)
    l.location = (-0.52, -0.92, 0.55)
    r.location = (0.52, -0.92, 0.55)


def escort():
    g, h, l, r = pawn('#ff5a8a', look=(-0.7, 0.1), lid=0.40, mouth='smirk')
    ball(cloth('#2a2036'), 0.42, parent=h, loc=(0.20, 0, 0.50), scale=(1, 0.9, 0.28), rot=(0, 0.35, 0))
    for i in range(3):
        ball(cloth(('#e5344a', '#ff8fb3', '#e5344a')[i]), 0.26, parent=h, loc=(0.40 + 0.05 * i, 0.02, 0.76 + 0.05 * i), scale=(0.28, 0.22, 1.1), rot=(0, 0.25 + 0.3 * i, 0))
    for i in range(13):
        a = PI + PI * i / 12
        ball(mat('#fff8ec', rough=0.12, coat=1), 0.055, parent=g, loc=(0.43 * math.cos(a), 0.40 * math.sin(a) - 0.06, 0.88 - 0.13 * math.sin(PI * i / 12)))
    up(r)
    flute(r)


def veteran():
    g, h, l, r = pawn('#8a9a5b', look=(0.4, 0.0), lid=0.38, brow=0.2, mouth='flat')
    helmet(h)
    for i, c in enumerate(('#e5344a', '#2f7bff', '#ffd23f')):
        x = -0.24 + i * 0.16
        box(mat(c, rough=0.5), (0.10, 0.04, 0.12), 0.01, parent=g, loc=(x, -0.42 - 0.02 * (i == 1), 0.72), rot=(-0.3, 0, x * 0.8))
        star(brass(), 0.075, 0.04, parent=g, loc=(x, -0.475 - 0.02 * (i == 1), 0.60), rot=(-0.3, 0, x * 0.8))
    up(r, 0.0, -0.05, 0.05)
    box(mat('#5a3a1e', rough=0.5), (0.11, 0.09, 0.60), 0.04, parent=r, loc=(0.0, -0.05, -0.02))
    rod(mat('#3a3f4c', rough=0.35, metal=0.6), 0.038, 0.95, parent=r, loc=(0.0, -0.05, 0.62))
    ball(mat('#ff7a1a', rough=0.4), 0.075, parent=r, loc=(0, -0.05, 1.10))


def lookout():
    g, h, l, r = pawn('#27b0a0', look=(0, 0), lid=0, mouth='oh')
    beanie(h, '#ff7a3a', '#fff3dc')
    binoculars(h)
    l.location = (-0.48, -0.86, 1.40)
    r.location = (0.48, -0.86, 1.40)


def spy():
    g, h, l, r = pawn('#5d6b86', look=(0, 0), lid=0, mouth='smirk')
    shades(h)
    fedora(h, '#3b465c', '#17131f')
    headphones(h, '#17131f', '#ffd23f')
    up(r)
    box(mat('#2a2f3a', rough=0.4), (0.20, 0.13, 0.36), 0.04, parent=r, loc=(0, -0.08, 0.14))
    rod(steel(), 0.018, 0.5, parent=r, loc=(0.06, -0.08, 0.52))
    ball(mat('#ff3b3b', glow=5), 0.035, parent=r, loc=(-0.04, -0.15, 0.24))


def mafia():
    g, h, l, r = pawn('#d92a40', look=(0.7, 0.0), lid=0.46, brow=0.26, mouth='smirk')
    fedora(h, '#231a2e', '#ffd23f')
    tie(g, '#17131f')
    up(r)
    knife(r, 1.15, 0.12)


def framer():
    g, h, l, r = pawn('#b3345f', look=(0.8, -0.1), lid=0.4, brow=0.15, mouth='smirk')
    g2 = group('beret', loc=(0.10, 0, 0.44), rot=(0, 0.28, 0), parent=h)
    lathe([(0.42, 0), (0.62, 0.08), (0.62, 0.17), (0.40, 0.25), (0, 0.27)], cloth('#231a2e'), parent=g2)
    ball(cloth('#231a2e'), 0.05, parent=g2, loc=(0, 0, 0.30))
    up(r, 0.06, -0.20, 0.05)
    frame(r)
    up(l)
    rod(mat('#8a4f24', rough=0.45), 0.03, 0.5, parent=l, loc=(0, -0.05, 0.16))
    ball(mat('#ffd23f', rough=0.4), 0.07, parent=l, loc=(0, -0.05, 0.46), scale=(0.9, 0.9, 1.6))


def serial_killer():
    g, h, l, r = pawn('#6d7f94', look=(0, -0.05), lid=0.0, eyes=False)
    m = mat('#f6f1e4', rough=0.35, coat=0.3)
    ball(m, 0.605, parent=h, loc=(0, -0.045, -0.01), scale=(0.90, 1.0, 0.92))
    for s in (-1, 1):
        ball(mat(INK, rough=0.3), 0.105, parent=h, loc=(s * 0.20, -0.595, 0.08), scale=(1.15, 0.4, 0.95))
        ball(mat('#ff3030', glow=4), 0.028, parent=h, loc=(s * 0.20 + 0.02, -0.645, 0.08))
        slab(mat('#e5344a', rough=0.5), [(-0.05, 0.10), (0.05, 0.10), (0, -0.10)], 0.03, 0.01, parent=h, loc=(s * 0.33, -0.52, -0.16), rot=(0, 0, s * 0.55))
    for x, z in ((-0.08, -0.20), (0, -0.20), (0.08, -0.20), (-0.08, -0.30), (0, -0.30), (0.08, -0.30), (0, 0.30), (-0.08, 0.34), (0.08, 0.34)):
        ball(mat(INK, rough=0.5), 0.022, parent=h, loc=(x, -0.645 + abs(z) * abs(z) * 0.42 + abs(x) * 0.1, z), scale=(1, 0.5, 1))
    up(r)
    slab(steel(), [(-0.06, 0.12), (0.30, 0.12), (0.32, 0.58), (-0.06, 0.62)], 0.045, 0.012, parent=r, loc=(0, -0.05, 0.05), holes=[[(0.20, 0.50), (0.25, 0.50), (0.25, 0.54), (0.20, 0.54)]])
    rod(mat('#5a3617', rough=0.45), 0.055, 0.34, parent=r, loc=(0, -0.05, 0.0), round=0.04)


def jester():
    g, h, l, r = pawn('#ff9a3d', look=(-0.7, 0.3), lid=0.14, mouth='smile')
    jester_hat(h)
    for i in range(10):
        a = TAU * i / 10
        ball(cloth(('#8a3ffc', '#ffd23f')[i % 2]), 0.15, parent=g, loc=(0.40 * math.cos(a), 0.40 * math.sin(a), NECK - 0.02), scale=(1, 1, 0.55))
    up(r, 0.10, -0.15, -0.14)
    marotte(r)


def survivor():
    g, h, l, r = pawn('#c98a4b', look=(0.6, 0.35), lid=0.05, mouth='oh')
    ring(cloth('#fbf4e4'), 0.575, 0.055, parent=h, loc=(0, 0, 0.27), rot=(0.12, 0.10, 0), scale=(1, 1, 1.7))
    ring(cloth('#fbf4e4'), 0.565, 0.05, parent=h, loc=(0, 0, 0.36), rot=(-0.08, -0.14, 0), scale=(1, 1, 1.7))
    ball(cloth('#e5344a'), 0.06, parent=h, loc=(0.26, -0.54, 0.31), scale=(1, 0.4, 1))
    lathe([(0.60, 0.24), (0.56, 0.36), (0.47, 0.58), (0.42, 0.78), (0.37, 0.84)], cloth('#ff7a1a'), parent=g)
    for s in (-1, 1):
        box(cloth('#cc5a0c'), (0.17, 0.08, 0.16), 0.03, parent=g, loc=(s * 0.23, -0.46, 0.44), rot=(-0.35, 0, s * 0.45))
    up(r)
    torch(r)


def executioner():
    g, h, l, r = pawn('#4d3b63', look=(0.0, -0.1), eyes=False)
    hood(h, '#1d1728')
    for s in (-1, 1):
        ball(mat('#ffffff', rough=0.1, coat=1), 0.15, parent=h, loc=(s * 0.21, -0.575, 0.05), scale=(1, 0.42, 0.62))
        ball(mat(INK, rough=0.1, coat=1), 0.062, parent=h, loc=(s * 0.21 + 0.03, -0.635, 0.05), scale=(1, 0.4, 1))
    up(r, 0.02, -0.10, -0.05)
    axe(r)


def witch():
    g, h, l, r = pawn('#62c46a', look=(0.6, -0.2), lid=0.36, brow=0.18, mouth='smirk')
    witch_hat(h)
    ball(vinyl('#4faf58'), 0.075, parent=h, loc=(0, -0.62, -0.08), scale=(0.9, 1.7, 0.9), rot=(-0.3, 0, 0))
    up(r)
    wand(r)
    lathe([(0, 0.02), (0.22, 0.04), (0.33, 0.18), (0.30, 0.34), (0.33, 0.38), (0.27, 0.38), (0.25, 0.32)], mat('#2a2f3a', rough=0.4, metal=0.4), parent=g, loc=(-0.76, -0.55, 0))
    ball(mat('#c4ff4d', glow=1.6), 0.25, parent=g, loc=(-0.76, -0.55, 0.33), scale=(1, 1, 0.15))
    for x, z, s in ((-0.82, 0.52, 0.07), (-0.68, 0.64, 0.05), (-0.78, 0.78, 0.035)):
        ball(mat('#c4ff4d', glow=1.2), s, parent=g, loc=(x, -0.55, z))
    l.location = (-0.98, -0.35, 0.92)


# Word games -----------------------------------------------------------------

def crewmate():
    g, h, l, r = pawn('#4c8dff', look=(0.0, -0.2), lid=0.15, mouth='smile')
    beanie(h, '#ffd23f', '#ff5fa2')
    tile('A', parent=g, loc=(0, -0.90, 0.62), rot=(0.05, 0.05, 0), size=0.58)
    l.location, r.location = (-0.42, -0.94, 0.56), (0.42, -0.94, 0.56)


def impostor():
    g, h, l, r = pawn('#7b4dff', look=(0.8, 0.0), lid=0.25)
    disguise(h)
    tile('?', '#ff5fa2', '#fff3dc', parent=g, loc=(0, -0.90, 0.62), rot=(0.05, -0.08, 0), size=0.58)
    l.location, r.location = (-0.42, -0.94, 0.56), (0.42, -0.94, 0.56)


def common():
    g, h, l, r = pawn('#ffc52e', look=(-0.5, 0.0), lid=0.2, mouth='flat')
    slab(cloth('#f6efdd'), [(-0.55, -0.36), (0.55, -0.36), (0.55, 0.36), (-0.55, 0.36)], 0.05, 0.01, parent=g, loc=(0, -0.92, 0.60), rot=(-0.12, 0, 0))
    words(mat(INK, rough=0.7), 'NEWS', FONT, 0.21, 0.01, 0.002, parent=g, loc=(0, -0.985, 0.82), rot=(-0.12, 0, 0))
    box(cloth('#8a8090'), (0.40, 0.012, 0.26), 0.004, parent=g, loc=(-0.25, -0.965, 0.52), rot=(-0.12, 0, 0))
    for i in range(5):
        box(cloth('#8a8090'), (0.42, 0.012, 0.025), 0.004, parent=g, loc=(0.25, -0.945 - 0.006 * i, 0.64 - 0.062 * i), rot=(-0.12, 0, 0))
    l.location, r.location = (-0.60, -0.92, 0.58), (0.60, -0.92, 0.58)
    cap(h, '#7a5a3a', '#5e4329', 0.0)


def undercover():
    g, h, l, r = pawn('#ff9d2e', look=(0, 0), lid=0, mouth='smirk')
    trench(g)
    fedora(h, '#c99a5b', '#5a3617')
    shades(h)
    up(r)
    box(cloth('#e2b56a'), (0.52, 0.05, 0.62), 0.02, parent=r, loc=(0.02, -0.14, 0.12), rot=(0, 0.12, 0))
    words(mat('#c72c3b', rough=0.6), 'TOP\nSECRET', FONT, 0.115, 0.01, 0.002, parent=r, loc=(0.02, -0.175, 0.14), rot=(0, 0.12, 0))


def blank():
    g, h, l, r = pawn('#f3f0ea', look=(0.2, 0.6), lid=0.0, mouth='oh')
    slab(cloth('#ffffff'), [(-0.30, -0.38), (0.30, -0.38), (0.30, 0.38), (-0.30, 0.38)], 0.05, 0.02, parent=g, loc=(0, -0.92, 0.62), rot=(-0.10, 0.06, 0))
    l.location, r.location = (-0.38, -0.94, 0.55), (0.38, -0.94, 0.55)
    for x, z, s in ((0.60, 0.62, 0.05), (0.76, 0.78, 0.075), (0.92, 1.02, 0.13)):
        ball(mat('#ffffff', rough=0.5), s, parent=h, loc=(x, 0, z - 0.25))


def operative():
    g, h, l, r = pawn('#22b7d8', look=(-0.4, 0.2), lid=0.3, mouth='flat')
    headphones(h)
    radio((0.0, -0.98, 0.0), g, '#ffb020', 0.62)
    l.location, r.location = (-0.56, -0.90, 0.42), (0.56, -0.90, 0.42)


def frequency_spy():
    g, h, l, r = pawn('#ff5b3a', look=(0.8, 0.1), lid=0.42, brow=0.22, mouth='smirk')
    headphones(h, '#17131f', '#7df0ff', aerial=True)
    up(r)
    box(mat('#2a2f3a', rough=0.4, coat=0.3), (0.34, 0.16, 0.56), 0.06, parent=r, loc=(0, -0.10, 0.16))
    box(mat('#ff3b3b', glow=2.2), (0.24, 0.03, 0.14), 0.012, parent=r, loc=(0, -0.18, 0.30))
    for i in range(6):
        ball(mat('#c9d2dc', rough=0.4), 0.03, parent=r, loc=(-0.08 + 0.08 * (i % 3), -0.185, 0.12 - 0.09 * (i // 3)))
    tube(steel(), [(0.12, -0.10, 0.44), (0.16, -0.10, 0.72)], 0.018, parent=r)


# The station ----------------------------------------------------------------

def station_crew():
    g, h, l, r = robot(1)
    r.location = (0.74, -0.40, 0.72)
    out = [(-0.05, -0.42), (0.05, -0.42), (0.055, 0.10), (0.15, 0.20), (0.15, 0.36), (0.06, 0.30), (0.0, 0.24), (-0.06, 0.30), (-0.15, 0.36), (-0.15, 0.20), (-0.055, 0.10)]
    slab(steel(), out, 0.09, 0.02, parent=r, loc=(0, -0.10, 0.22), rot=(0, 0.2, 0))


def station_engineer():
    g, h, l, r = robot(4, face=2)
    ball(mat('#ffd23f', rough=0.35, coat=0.4), 0.70, above=0.22, parent=h, loc=(0, 0, 0.14), scale=(1, 0.88, 0.80))
    lathe([(0.60, 0), (0.80, -0.02), (0.80, 0.03), (0.60, 0.05)], mat('#ffd23f', rough=0.35, coat=0.4), parent=h, loc=(0, -0.03, 0.29), scale=(1, 0.95, 1))
    r.location = (0.72, -0.44, 0.70)
    rod(mat('#e5344a', rough=0.35), 0.06, 0.62, parent=r, loc=(0, -0.08, 0.14), round=0.03)
    for s in (-1, 1):
        slab(steel(), [(0, 0), (s * 0.18, 0.08), (s * 0.18, 0.28), (s * 0.08, 0.28), (s * 0.08, 0.14)], 0.09, 0.02, parent=r, loc=(0, -0.08, 0.40))


def station_medic():
    g, h, l, r = robot(8, face=3)
    red = mat('#e5344a', rough=0.35, glow=0.2)
    box(red, (0.26, 0.05, 0.09), 0.015, parent=h, loc=(0, -0.44, 0.44), rot=(-0.6, 0, 0))
    box(red, (0.09, 0.05, 0.26), 0.015, parent=h, loc=(0, -0.44, 0.44), rot=(-0.6, 0, 0))
    medkit((0.86, -0.42, 0), g)
    l.location = (-0.74, -0.42, 0.74)
    shield(l, '#34d3e8', mark=False)


def station_tracker():
    g, h, l, r = robot(5, face=1)
    r.location = (0.66, -0.52, 0.72)
    box(mat('#28333f', rough=0.4), (0.62, 0.09, 0.50), 0.05, parent=r, loc=(0, -0.10, 0.16), rot=(-0.12, 0.08, 0))
    box(mat('#083a2c', rough=0.2, glow=0.4), (0.52, 0.03, 0.40), 0.02, parent=r, loc=(0, -0.155, 0.165), rot=(-0.12, 0.08, 0))
    for R in (0.07, 0.14):
        ring(mat('#3df2a6', glow=2.5), R, 0.009, parent=r, loc=(0, -0.178, 0.165), rot=(PI / 2 - 0.12, 0.08, 0))
    ball(mat('#ff5b3a', glow=5), 0.034, parent=r, loc=(0.08, -0.185, 0.24))
    lathe([(0.02, 0), (0.24, 0.10), (0.26, 0.12), (0.03, 0.05)], steel(), parent=h, loc=(0.42, 0, 0.52), rot=(0.5, 0.5, 0))


def station_sheriff():
    g, h, l, r = robot(2, face=4)
    cowboy(h, '#7a4a24', '#e5344a')
    star(brass(), 0.14, 0.05, parent=g, loc=(-0.22, -0.36, 0.86))
    r.location = (0.70, -0.44, 0.72)
    pistol(r)


def station_jester():
    g, h, l, r = robot(6, face=3)
    j = group('up', loc=(0, 0, 0.06), scale=1.04, parent=h)
    jester_hat(j)
    r.location = (0.74, -0.40, 0.70)
    marotte(r)


def station_scavenger():
    g, h, l, r = robot(10, face=4, glow='#ffd76a')
    slab(mat('#ffffff', rough=0.5), [(-0.28, 0.16), (0.28, 0.16), (0.22, -0.20), (0, -0.34), (-0.22, -0.20)], 0.04, 0.012, parent=g, loc=(0, -0.38, 0.92), rot=(-0.05, 0, 0))
    r.location, l.location = (0.74, -0.44, 0.72), (-0.74, -0.44, 0.72)
    rod(steel(), 0.03, 0.62, parent=r, loc=(0, -0.08, 0.12))
    for x in (-0.085, 0, 0.085):
        rod(steel(), 0.018, 0.24, parent=r, loc=(x, -0.08, 0.60))
    box(steel(), (0.21, 0.04, 0.05), 0.015, parent=r, loc=(0, -0.08, 0.47))
    knife(l, 0.95)


def station_impostor():
    g, h, l, r = robot(0, face=4, glow='#ff5a4d', visor='#2a060c')
    r.location = (0.74, -0.42, 0.74)
    knife(r, 1.2, 0.12)


def station_mimic():
    g, h, l, r = robot(3, face=0, glow='#ff5a4d')
    m = group('mask', loc=(0.80, -0.62, 0.86), rot=(0, 0.12, -0.18), scale=0.62, parent=g)
    box(vinyl(SUITS[1]), (1.22, 0.34, 0.98), 0.16, parent=m)
    box(mat('#28333f', rough=0.4), (0.94, 0.12, 0.68), 0.05, parent=m, loc=(0, -0.15, -0.02))
    box(mat('#0b1420', rough=0.06, coat=1), (0.84, 0.10, 0.58), 0.045, parent=m, loc=(0, -0.19, -0.02))
    for s in (-1, 1):
        rod(mat('#a8f8ff', glow=2.6), 0.10, 0.03, parent=m, loc=(s * 0.18, -0.25, -0.02), rot=(PI / 2, 0, 0))
    r.location = (0.80, -0.55, 0.52)


def station_cleaner():
    g, h, l, r = robot(11, face=2, glow='#ff5a4d')
    r.location = (0.74, -0.40, 0.74)
    rod(mat('#ffd23f', rough=0.4), 0.035, 1.5, parent=r, loc=(0, -0.08, 0.22))
    box(mat('#3a3f4c', rough=0.4), (0.34, 0.14, 0.09), 0.03, parent=r, loc=(0, -0.08, -0.46))
    for i in range(9):
        tube(cloth('#f3ead6'), [(-0.14 + i * 0.035, -0.08, -0.46), (-0.20 + i * 0.05, -0.12 - 0.03 * (i % 2), -0.60), (-0.24 + i * 0.06, -0.10, -0.70)], 0.034, parent=r)
    lathe([(0, 0.02), (0.20, 0.02), (0.27, 0.40), (0.24, 0.40), (0.18, 0.06)], mat('#2f7bff', rough=0.35), smooth_profile=False, parent=g, loc=(-0.86, -0.35, 0))
    ball(mat('#ffffff', rough=0.3), 0.10, parent=g, loc=(-0.92, -0.37, 0.40))
    ball(mat('#ffffff', rough=0.3), 0.13, parent=g, loc=(-0.80, -0.33, 0.41))


ROLES = [civilian, detective, doctor, bodyguard, vigilante, mayor, medium, escort, veteran, lookout, spy, mafia, framer,
         serial_killer, jester, survivor, executioner, witch]
WORDS = [crewmate, impostor, common, undercover, blank, operative, frequency_spy]
STATION = [station_crew, station_engineer, station_medic, station_tracker, station_sheriff, station_jester,
           station_scavenger, station_impostor, station_mimic, station_cleaner]


def stage(rim='#ffd9c4', tall=2.62, wide=2.6, mid=1.18):
    studio(rim, key=520, fill=170, rim_power=620, world=0.55)
    floor()
    camera((0.0, -13, 3.1), (0, 0, mid), 100, ortho=max(tall, wide))


def place(who, loc=(0, 0, 0), turn=0.0, scale=1.0, tilt=0.0):
    """Stands a finished character somewhere in a scene."""
    before = set(bpy.data.objects)
    who()
    g = group('placed', loc=loc, rot=(0, tilt, turn), scale=scale)
    for o in set(bpy.data.objects) - before - {g}:
        if o.parent is None:
            o.parent = g
    return g


def main():
    out, kind, *rest = sys.argv[1:]
    draft = '--draft' in rest
    want = [r for r in rest if not r.startswith('--')]
    px, n = (230, 16) if draft else (600, 72)
    jobs = {'faces': [(f[0], lambda n=f[0]: face(n)) for f in FACES], 'roles': [(f.__name__, f) for f in ROLES + WORDS + STATION],
            'crew': [(f'{i}', lambda i=i: robot(i)) for i in range(12)]}[kind]
    for name, build in jobs:
        if want and name not in want:
            continue
        reset()
        build()
        if kind == 'faces':
            stage(mid=1.70, wide=2.34, tall=2.34)
            shoot(f'{out}/{name}.png', px if draft else 320, px if draft else 320, n, 0.15)
        elif kind == 'crew':
            stage(mid=1.17, wide=2.5, tall=2.5)
            shoot(f'{out}/{name}.png', px if draft else 320, px if draft else 320, n, 0.15)
        else:
            stage(mid=1.34, wide=2.95, tall=2.95)
            shoot(f'{out}/{name}.png', px, px, n, 0.15)


if __name__ == '__main__':
    main()
