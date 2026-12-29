"""One scene for each game, the front page, the door, the logo and the props.

`python scenes.py <out> [names…] [--draft]`
"""
import sys
from cast import *
from mathutils import Matrix

TOP = '#fff3dc'


def disc(r, top, side, h=0.34, wide=1.0):
    lathe([(0, 0), (r - 0.05, 0), (r, -0.05), (r, -h), (r - 0.06, -h - 0.05), (0, -h - 0.05)], mat(side, rough=0.5, coat=0.2), smooth_profile=False, scale=(wide, 1, 1))
    lathe([(0, 0.012), (r - 0.22, 0.012), (r - 0.20, 0.0)], mat(top, rough=0.8, coat=0), smooth_profile=False, scale=(wide, 1, 1))


def lit(rim, at=(0, 0, 1.4), key=980, fill=230, back=950, world=0.34):
    studio(rim, key=key, fill=fill, rim_power=back, at=at, world=world)


def bulb(loc, colour='#ffd98a', power=60, size=0.2):
    light('POINT', loc, (0, 0, 0), power, size, colour)


def lamp(loc, h=3.0, post='#2a2036'):
    g = group('lamp', loc=loc)
    m = mat(post, rough=0.4, coat=0.3)
    lathe([(0.26, 0), (0.24, 0.10), (0.10, 0.20), (0.065, 0.40), (0.05, h - 0.3), (0.10, h - 0.15), (0.17, h - 0.08)], m, parent=g)
    ball(mat('#ffe6a3', glow=5), 0.25, parent=g, loc=(0, 0, h + 0.14))
    lathe([(0.32, 0), (0.18, 0.12), (0.05, 0.22), (0, 0.28)], m, parent=g, loc=(0, 0, h + 0.30))
    bulb((loc[0], loc[1] - 0.45, loc[2] + h), power=130)


def house(loc, wall, roof, size=(1.35, 1.1, 1.5), turn=0.0, lights='11'):
    g = group('house', loc=loc, rot=(0, 0, turn))
    w, d, h = size
    box(mat(wall, rough=0.6, coat=0.1), size, 0.07, parent=g, loc=(0, 0, h / 2))
    slab(mat(roof, rough=0.6, coat=0.1), [(-w * 0.62, 0), (w * 0.62, 0), (0, w * 0.62)], d * 1.22, 0.05, parent=g, loc=(0, 0, h - 0.03))
    box(mat(wall, rough=0.6), (0.22, 0.22, 0.6), 0.04, parent=g, loc=(w * 0.32, 0.1, h + 0.42))
    for i, on in enumerate(lights):
        x = (i - (len(lights) - 1) / 2) * 0.56
        box(mat('#2a2036', rough=0.5), (0.36, 0.06, 0.44), 0.03, parent=g, loc=(x, -d / 2, h * 0.66))
        glass = mat('#ffd66b', glow=2.6) if on == '1' else mat('#3b2f55', rough=0.2, coat=1)
        box(glass, (0.28, 0.07, 0.36), 0.02, parent=g, loc=(x, -d / 2 - 0.01, h * 0.66))
        box(mat('#2a2036', rough=0.5), (0.03, 0.09, 0.36), 0.01, parent=g, loc=(x, -d / 2 - 0.01, h * 0.66))
    box(mat('#6b3d2a', rough=0.5), (0.36, 0.08, 0.60), 0.05, parent=g, loc=(0, -d / 2, 0.30))
    ball(brass(), 0.03, parent=g, loc=(0.11, -d / 2 - 0.06, 0.30))


def bush(loc, size=0.5, colour='#3f8f5a'):
    for x, y, z, r in ((0, 0, 0.5, 0.7), (-0.6, 0.1, 0.35, 0.5), (0.6, 0.05, 0.38, 0.52)):
        ball(mat(colour, rough=0.8, coat=0), r * size, loc=(loc[0] + x * size, loc[1] + y * size, loc[2] + z * size))


def classic_mafia():
    disc(3.55, '#6a4a86', '#3a2350')
    house((-1.75, 1.35, 0), '#f07a5f', '#7d2f4b', turn=0.22, lights='10')
    house((0.0, 1.95, 0), '#ffe0ad', '#c9463f', size=(1.5, 1.1, 1.95))
    house((1.80, 1.30, 0), '#4fb3a9', '#2f5f7a', turn=-0.24, lights='01')
    lamp((2.55, -0.55, 0), 2.6)
    place(mafia, (0.0, -0.15, 0), 0.05, 1.08)
    place(detective, (1.55, -1.35, 0), -0.18, 0.86)
    place(civilian, (-1.65, -1.05, 0), 0.32, 0.86)
    lit('#ff8fb0')
    return (0, -14, 5.6), (0.05, 0, 1.42), 62, (1200, 1000)


def word_impostor():
    disc(3.55, '#b69aff', '#5a35c9')
    box(mat('#7a55e8', rough=0.5, coat=0.2), (6.0, 1.3, 1.05), 0.14, loc=(0, 1.35, 0.50))
    for i, (c, col, ink) in enumerate((('W', '#fff3dc', '#5a35c9'), ('?', '#ff5fa2', '#fff3dc'), ('R', '#ffd23f', '#5a35c9'), ('D', '#58d6c0', '#2b1b4d'))):
        tile(c, col, ink, 1.36, loc=(-2.19 + i * 1.46, 1.25, 1.74 + (0.12 if i == 1 else 0)), rot=(0, 0.12 if i == 1 else (-0.04, 0, 0.03, -0.05)[i], (0.12, 0.05, -0.05, -0.12)[i]))
    place(impostor, (0.0, -1.35, 0), 0.0, 0.92)
    place(lambda: face('yellow'), (-1.80, -0.95, 0), 0.55, 0.80)
    place(crewmate, (1.80, -0.95, 0), -0.45, 0.80)
    lit('#b8a2ff')
    return (0, -14, 5.0), (0, 0, 1.35), 62, (1200, 1000)


def paper(loc, turn, head, holes=False, scale=1.0):
    g = group('paper', loc=loc, rot=(-0.10, 0, turn), scale=scale)
    cut = []
    if holes:
        for s in (-1, 1):
            cut.append([(s * 0.21 + 0.13 * math.cos(a), 0.10 + 0.13 * math.sin(a)) for a in [TAU * i / 24 for i in range(24)]])
    slab(cloth('#f8f0dc'), [(-0.72, -0.48), (0.72, -0.48), (0.72, 0.48), (-0.72, 0.48)], 0.04, 0.008, parent=g, holes=cut)
    words(mat(INK, rough=0.7), head, FONT, 0.17, 0.01, 0.002, parent=g, loc=(0, -0.03, 0.35))
    for s in (-1, 1):
        for i in range(4):
            box(cloth('#a79c97'), (0.52, 0.012, 0.028), 0.004, parent=g, loc=(s * 0.35, -0.025, -0.12 - 0.085 * i))
    return g


def undercover_scene():
    disc(3.55, '#8fb06a', '#4e3a22')
    w, k = mat('#a5622e', rough=0.5, coat=0.2), mat('#2a2f3a', rough=0.4, coat=0.2)
    for i in range(3):
        box(w, (5.0, 0.27, 0.10), 0.04, loc=(0, 0.0 + i * 0.31, 0.62))
    for i in range(2):
        box(w, (5.0, 0.09, 0.27), 0.04, loc=(0, 0.95 + i * 0.05, 1.05 + i * 0.36), rot=(-0.14, 0, 0))
    for x in (-2.1, 2.1):
        box(k, (0.13, 0.95, 0.10), 0.03, loc=(x, 0.35, 0.53))
        for y in (0.0, 0.8):
            box(k, (0.13, 0.12, 0.55), 0.03, loc=(x, y, 0.27))
        box(k, (0.13, 0.12, 1.1), 0.03, loc=(x, 1.02, 1.0), rot=(-0.14, 0, 0))
    place(lambda: face('blue'), (-1.62, 0.32, 0.67), 0.35, 0.80)
    place(lambda: face('coral'), (1.62, 0.32, 0.67), -0.35, 0.80)
    g, h, l, r = pawn('#ff9d2e', look=(0.2, 0), lid=0.15, loc=(0, 0.28, 0.67), scale=0.84)
    trench(g)
    fedora(h, '#c99a5b', '#5a3617')
    paper((0, -0.50, 1.90), 0.0, 'NOTHING TO SEE', holes=True, scale=1.10)
    l.location, r.location = (-0.92, -0.92, 1.25), (0.92, -0.92, 1.25)
    lamp((-2.75, 0.75, 0), 3.0)
    bush((2.75, 0.9, 0), 0.75)
    bush((2.35, -1.5, 0), 0.45, '#57a866')
    bush((-2.2, -1.6, 0), 0.40, '#57a866')
    lit('#ffcf8a')
    return (0, -14, 4.8), (-0.05, 0, 1.55), 62, (1200, 1000)


def frequency_scene():
    disc(3.55, '#2c8fa3', '#134652')
    radio((0, 0.85, 0), None, '#ff7a3a', 2.65)
    for i, R in enumerate((1.75, 2.15, 2.55)):
        ring(mat('#7df0ff', glow=2.4 - i * 0.5), R, 0.065, PI * 0.30, loc=(-0.66, 0.25, 1.35), rot=(PI / 2, -PI * 0.68, 0))
    place(frequency_spy, (0.72, 0.75, 2.07), -0.12, 0.72)
    place(operative, (-1.55, -1.05, 0), 0.30, 0.86)
    place(lambda: face('lime'), (1.70, -0.95, 0), -0.35, 0.86)
    lit('#8ff0ff')
    return (0, -14, 4.8), (0, 0, 1.72), 60, (1200, 1000)


def deadlock_scene():
    side, top = mat('#2a3d44', rough=0.4, coat=0.3), mat('#5d7c80', rough=0.55, metal=0.2)
    lathe([(0, 0), (3.5, 0), (3.6, -0.08), (3.6, -0.40), (3.4, -0.5), (0, -0.5)], side, steps=8, smooth_profile=False, smooth=False, rot=(0, 0, PI / 8))
    lathe([(0, 0.02), (3.3, 0.02), (3.32, 0)], top, steps=8, smooth_profile=False, smooth=False, rot=(0, 0, PI / 8))
    for i in range(8):
        a = PI / 8 + TAU * i / 8 + PI / 8
        box(mat('#46f0b0', glow=2.4), (0.9, 0.05, 0.06), 0.02, loc=(3.34 * math.cos(a), 3.34 * math.sin(a), -0.22), rot=(0, 0, a + PI / 2))
    # The reactor
    k = mat('#22313a', rough=0.35, coat=0.4)
    lathe([(0, 0), (1.05, 0), (1.05, 0.30), (0.80, 0.45), (0, 0.45)], k, smooth_profile=False, loc=(0, 1.35, 0))
    lathe([(0, 0), (0.80, 0), (1.05, 0.15), (1.05, 0.40), (0, 0.40)], k, smooth_profile=False, loc=(0, 1.35, 2.75))
    rod(mat('#46f0b0', glow=3.2), 0.52, 2.35, loc=(0, 1.35, 1.6))
    for z in (0.95, 1.6, 2.25):
        ring(steel('#9fb3bd'), 0.72, 0.075, loc=(0, 1.35, z))
    for a in (0.5, 2.1, 3.7, 5.3):
        rod(steel('#9fb3bd'), 0.05, 2.4, loc=(0.80 * math.cos(a), 1.35 + 0.80 * math.sin(a), 1.6))
    bulb((0, 0.1, 1.7), '#46f0b0', 160, 0.5)
    # A console with somebody at it
    box(k, (1.35, 0.6, 0.95), 0.10, loc=(2.05, 0.35, 0.48), rot=(0, 0, -0.5))
    box(mat('#7df0ff', glow=1.8), (1.05, 0.05, 0.46), 0.03, loc=(1.93, 0.13, 1.24), rot=(-0.35, 0, -0.5))
    place(lambda: robot(2), (1.15, -0.72, 0), 0.35, 0.80)
    place(station_engineer, (-1.95, -0.30, 0), 0.40, 0.84)
    # And somebody who is not
    lathe([(0.66, 0.0), (0.66, 0.09), (0.52, 0.09), (0.52, 0.0)], steel('#9fb3bd'), smooth_profile=False, loc=(-0.35, -1.70, 0.02))
    rod(mat('#06090c', rough=1, coat=0), 0.53, 0.03, loc=(-0.35, -1.70, 0.035))
    rod(steel('#9fb3bd'), 0.58, 0.07, loc=(0.95, -2.15, 0.10), rot=(0.10, 0.12, 0))
    g, *_ = robot(0, face=4, glow='#ff5a4d', visor='#2a060c', hands=False, loc=(-0.35, -1.62, -0.80), scale=0.90)
    for o in [o for o in g.children if o.location.z < 0.4]:
        bpy.data.objects.remove(o)
    k2 = mat('#28333f', rough=0.45, coat=0.2)
    ball(k2, 0.15, loc=(-0.98, -1.95, 0.14))
    fist = group('fist', loc=(0.34, -2.05, 0.42))
    ball(k2, 0.15, parent=fist)
    knife(fist, 0.95, 0.25)
    lit('#7dffcf')
    return (0, -14, 6.0), (0, 0, 1.18), 62, (1200, 1000)


def lineup():
    """The usual suspects."""
    row = [(station_crew, -5.35, 0.7, 0.22, 0.98), (jester, -3.75, 0.15, 0.18, 1.0), (detective, -2.05, 0.75, 0.10, 1.02), (mafia, 0.0, -0.45, 0.0, 1.22),
           (undercover, 2.10, 0.65, -0.10, 1.02), (witch, 3.80, 0.2, -0.16, 1.0), (station_impostor, 5.40, 0.7, -0.24, 0.98)]
    for who, x, y, turn, size in row:
        place(who, (x, y, 0), turn, size)
    lit('#ff9aa8', at=(0, 0, 1.2), key=1500, fill=420, back=1700, world=0.36)
    floor()
    return (0, -24, 4.2), (0, 0, 1.45), 66, (2000, 800)


def door():
    """Somebody wants to know who is asking."""
    fr, wd, dk = mat('#2a1a33', rough=0.45, coat=0.3), mat('#8f2338', rough=0.45, coat=0.3), mat('#6d1629', rough=0.5, coat=0.2)
    box(fr, (3.5, 0.5, 5.3), 0.12, loc=(0, 0.35, 2.6))
    box(wd, (2.9, 0.4, 4.85), 0.08, loc=(0, 0.12, 2.42))
    for x in (-0.70, 0.70):
        box(dk, (1.02, 0.12, 1.55), 0.06, loc=(x, -0.06, 1.12))
        box(wd, (0.76, 0.14, 1.28), 0.06, loc=(x, -0.10, 1.12))
    slab(brass(), [(-1.0, -0.42), (1.0, -0.42), (1.0, 0.42), (-1.0, 0.42)], 0.16, 0.05, loc=(0, -0.14, 3.45), holes=[[(-0.80, -0.25), (0.80, -0.25), (0.80, 0.25), (-0.80, 0.25)]])
    box(mat('#08050c', rough=1, coat=0), (1.62, 0.04, 0.52), 0.01, loc=(0, -0.11, 3.45))
    for s in (-1, 1):
        ball(mat('#ffffff', rough=0.1, coat=1, glow=0.25), 0.27, loc=(s * 0.34, -0.10, 3.44), scale=(1.05, 0.40, 0.86))
        ball(mat(INK, rough=0.1, coat=1), 0.125, loc=(s * 0.34 + 0.05, -0.20, 3.42), scale=(1, 0.4, 1))
        ball(mat('#ffffff', glow=1.6), 0.03, loc=(s * 0.34 + 0.01, -0.255, 3.48))
        ball(mat('#3a1626', rough=0.6), 0.285, above=0.12, loc=(s * 0.34, -0.10, 3.44), scale=(1.05, 0.44, 0.88), rot=(0.05, s * -0.16, 0))
    for x in (-0.88, 0.88):
        for z in (3.11, 3.79):
            ball(brass(), 0.05, loc=(x, -0.23, z))
    ball(brass(), 0.17, loc=(1.12, -0.30, 2.25))
    rod(brass(), 0.10, 0.25, loc=(1.12, -0.15, 2.25), rot=(PI / 2, 0, 0))
    ring(brass(), 0.30, 0.055, loc=(0, -0.18, 2.55), rot=(PI / 2 - 0.15, 0, 0))
    ball(brass(), 0.10, loc=(0, -0.16, 2.86))
    box(mat('#4a2f57', rough=0.6), (4.1, 1.5, 0.28), 0.08, loc=(0, -0.35, -0.12))
    box(mat('#5d3d6c', rough=0.6), (3.4, 0.9, 0.24), 0.08, loc=(0, -0.05, 0.10))
    ball(mat('#ffdf8f', glow=5), 0.22, loc=(0, -0.62, 4.98))
    lathe([(0.50, 0), (0.30, 0.20), (0.08, 0.34), (0, 0.36)], brass(), loc=(0, -0.62, 5.05))
    tube(brass(), [(0, -0.62, 5.36), (0, -0.45, 5.62), (0, 0.0, 5.45)], 0.045)
    bulb((0, -1.1, 4.7), power=190, size=0.3)
    lit('#ff9aa8', at=(0, 0, 2.5), key=1500, fill=330, back=1100, world=0.30)
    return (-3.4, -15.5, 4.2), (0, 0, 2.66), 74, (880, 1160)


# ── Props ───────────────────────────────────────────────────────────────────

def ballot():
    b, d = mat('#e5344a', rough=0.4, coat=0.4), mat('#9f1f35', rough=0.4, coat=0.3)
    box(b, (1.9, 1.3, 1.4), 0.14, loc=(0, 0, 0.72))
    box(d, (2.06, 1.46, 0.24), 0.09, loc=(0, 0, 1.45))
    box(mat('#17070c', rough=1, coat=0), (0.95, 0.16, 0.04), 0.01, loc=(0, -0.05, 1.57))
    star(mat('#ffd23f', rough=0.3, coat=0.5), 0.40, 0.10, loc=(0, -0.67, 0.72))
    g = group('slip', loc=(0, -0.05, 2.0), rot=(0, 0.12, 0))
    box(cloth('#fffaf0'), (0.82, 0.05, 1.05), 0.015, parent=g)
    for s in (-1, 1):
        tube(mat('#e5344a', rough=0.5), [(-0.22, -0.045, s * 0.22 + 0.12), (0.22, -0.045, -s * 0.22 + 0.12)], 0.055, parent=g)
    hand('#2f7bff', flip=True, loc=(0.52, -0.22, 2.42), scale=1.5)


def grave():
    s = mat('#a9adc4', rough=0.75, coat=0)
    out = [(-0.75, 0), (0.75, 0)] + [(0.75 * math.cos(a), 1.35 + 0.75 * math.sin(a)) for a in [PI * i / 20 for i in range(21)]]
    slab(s, out, 0.42, 0.07, rot=(0, -0.05, 0))
    words(mat('#4a4c66', rough=0.8), 'R.I.P.', FONT, 0.42, 0.03, 0.006, loc=(0.02, -0.225, 1.28), rot=(0, -0.05, 0))
    box(mat('#4a4c66', rough=0.8), (0.82, 0.03, 0.05), 0.01, loc=(0, -0.22, 0.95), rot=(0, -0.05, 0))
    box(mat('#4a4c66', rough=0.8), (0.52, 0.03, 0.05), 0.01, loc=(0, -0.22, 0.80), rot=(0, -0.05, 0))
    h = group('h', loc=(0.34, 0, 1.78))
    fedora(h, up=0.10, tilt=(0.05, 0.42, 0))
    ball(mat('#6f8f4e', rough=0.9, coat=0), 1.25, loc=(0, -0.1, -0.10), scale=(1, 0.72, 0.20))
    flower(group('f'), (-0.62, -0.72, 0.42), 1.0, '#ff6fae')
    tube(vinyl('#3fae52'), [(-0.62, -0.70, 0.08), (-0.62, -0.70, 0.4)], 0.028)


def ghost():
    g = group('ghost', loc=(0, 0, 0.20))
    m = mat('#eef0ff', rough=0.35, coat=0.4, glow=0.18)
    n, k, rows, bm = 72, 26, [], bmesh.new()
    for j in range(k + 1):
        t = j / k
        z = 2.0 - 2.0 * t
        r = 0.78 * math.sin(min(1, t * 2.1) * PI / 2) ** 0.75 + 0.10 * max(0, t - 0.5)
        rows.append([bm.verts.new((r * (1 + 0.09 * max(0, t - 0.55) * 2 * math.cos(6 * TAU * i / n)) * math.cos(TAU * i / n),
                                   r * (1 + 0.09 * max(0, t - 0.55) * 2 * math.cos(6 * TAU * i / n)) * math.sin(TAU * i / n),
                                   z + (0.14 * math.cos(6 * TAU * i / n) if j == k else 0))) for i in range(n)])
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    me = bpy.data.meshes.new('ghost')
    bm.to_mesh(me)
    bm.free()
    kit_add(me, m, g)
    for s in (-1, 1):
        ball(mat(INK, rough=0.1, coat=1), 0.12, parent=g, loc=(s * 0.24, -0.72, 1.32), scale=(0.9, 0.4, 1.25))
        ball(mat('#ffffff', glow=1.4), 0.032, parent=g, loc=(s * 0.24 - 0.03, -0.77, 1.38))
        ball(m, 0.20, parent=g, loc=(s * 0.82, -0.30, 0.95), scale=(1.4, 0.9, 0.8), rot=(0, s * 0.5, 0))
        ball(vinyl('#ffb3c7'), 0.09, parent=g, loc=(s * 0.42, -0.70, 1.12), scale=(1.2, 0.3, 0.7))
    ball(mat(INK, rough=0.3), 0.075, parent=g, loc=(0, -0.79, 1.08), scale=(1, 0.4, 1.2))
    ring(brass('#ffd76a'), 0.40, 0.055, parent=g, loc=(0.06, 0, 2.20), rot=(0.18, 0.14, 0))


def trophy():
    b = brass('#ffc02e')
    lathe([(0, 0.75), (0.16, 0.75), (0.14, 1.0), (0.42, 1.18), (0.74, 1.55), (0.82, 2.05), (0.88, 2.30), (0.82, 2.31), (0.74, 2.05), (0.4, 1.4), (0, 1.3)], b)
    lathe([(0, 0.40), (0.52, 0.40), (0.50, 0.48), (0.20, 0.62), (0.14, 0.78), (0, 0.8)], b)
    box(mat('#8f1f35', rough=0.4, coat=0.4), (1.25, 1.0, 0.40), 0.08, loc=(0, 0, 0.20))
    for s in (-1, 1):
        tube(b, [(s * 0.80, 0, 2.08), (s * 1.22, 0, 2.0), (s * 1.12, 0, 1.50), (s * 0.60, 0, 1.36)], 0.075)
    star(mat('#fff6df', rough=0.3, coat=0.5), 0.34, 0.12, loc=(0, -0.74, 1.80), rot=(0.18, 0, 0))
    ball(mat('#ffffff', rough=0.3), 0.001)


def moon():
    m = mat('#ffe39a', rough=0.5, coat=0.2, glow=0.35)
    a0 = [(-0.15 + 1.05 * math.cos(a), 1.25 + 1.05 * math.sin(a)) for a in [PI * 0.355 + (TAU - PI * 0.71) * i / 60 for i in range(61)]]
    a1 = [(0.33 + 0.90 * math.cos(a), 1.25 + 0.90 * math.sin(a)) for a in [-PI * 0.525 - (TAU - PI * 1.05) * i / 60 for i in range(61)]]
    slab(m, a0 + a1, 0.5, 0.07)
    tube(mat(INK, rough=0.5), [(-0.86, -0.30, 1.42), (-0.77, -0.32, 1.35), (-0.67, -0.30, 1.42)], 0.028)
    tube(mat(INK, rough=0.5), [(-0.80, -0.30, 1.05), (-0.72, -0.32, 1.01), (-0.64, -0.30, 1.05)], 0.024)
    star(mat('#fff3dc', rough=0.4, glow=0.6), 0.22, 0.12, loc=(0.40, 0, 1.45), rot=(0, 0.2, 0))
    star(mat('#ffb0c8', rough=0.4, glow=0.5), 0.15, 0.09, loc=(0.98, 0, 1.10), rot=(0, -0.2, 0))
    for x, y, z, r in ((0.35, -0.3, 0.32, 0.36), (0.78, -0.25, 0.26, 0.27), (-0.10, -0.25, 0.24, 0.28), (0.45, -0.35, 0.16, 0.34)):
        ball(mat('#cfd3ff', rough=0.8, coat=0), r, loc=(x, y, z))


def sun():
    ball(mat('#ffc02e', rough=0.4, coat=0.4, glow=0.35), 0.78, loc=(0, 0, 1.35), scale=(1, 0.75, 1))
    for i in range(10):
        a = TAU * i / 10
        box(mat('#ff8a2b', rough=0.4, coat=0.4, glow=0.25), (0.22, 0.2, 0.40), 0.09, loc=(1.10 * math.sin(a), 0, 1.35 + 1.10 * math.cos(a)), rot=(0, a, 0))
    shades(group('h', loc=(0, 0.02, 1.36), scale=1.12))
    tube(mat(INK, rough=0.5), [(-0.20, -0.56, 1.06), (0.0, -0.58, 0.98), (0.22, -0.54, 1.08)], 0.03)


def stand():
    """The dock with nobody in it, for whoever is on trial tonight."""
    w, d = mat('#a5622e', rough=0.45, coat=0.3), mat('#7d451d', rough=0.5, coat=0.2)
    box(w, (2.1, 0.22, 1.05), 0.06, loc=(0, -0.62, 0.55))
    box(d, (2.3, 0.42, 0.16), 0.06, loc=(0, -0.62, 1.10))
    for x in (-0.66, 0, 0.66):
        box(d, (0.50, 0.08, 0.68), 0.04, loc=(x, -0.74, 0.52))


def dock():
    """Somebody has some explaining to do."""
    stand()
    g, h, l, r = pawn('#ff8a2b', look=(-0.3, 0.55), lid=0.0, brow=-0.32, mouth='oh', loc=(0, 0.25, 0.42))
    for x, z in ((0.60, 0.42), (-0.62, 0.30)):
        ball(mat('#8fdcff', rough=0.05, coat=1, glow=0.3), 0.075, parent=h, loc=(x, -0.18, z), scale=(0.8, 0.8, 1.35))
    l.location, r.location = (-0.42, -0.90, 0.88), (0.42, -0.90, 0.88)


def envelope():
    r = mat('#fff3dc', rough=0.6, coat=0.1)
    g = group('e', loc=(0, 0, 1.2), rot=(0, -0.10, 0))
    box(r, (2.3, 0.14, 1.5), 0.06, parent=g)
    slab(mat('#f0dcb8', rough=0.6), [(-1.12, 0.73), (1.12, 0.73), (0, -0.16)], 0.07, 0.02, parent=g, loc=(0, -0.09, 0))
    rod(mat('#c21f36', rough=0.35, coat=0.6), 0.32, 0.12, parent=g, loc=(0, -0.17, -0.10), rot=(PI / 2, 0, 0), round=0.05)
    words(mat('#ffd9c9', rough=0.4), 'M', FONT, 0.32, 0.03, 0.006, parent=g, loc=(0, -0.245, -0.11))


def shush():
    """For the parts of the game where nobody may talk."""
    g, h, l, r = pawn('#8a4dff', look=(0.5, 0.2), lid=0.25, mouth='oh')
    r.location = (0.14, -0.78, 1.12)
    ball(vinyl('#8a4dff'), 0.07, parent=r, loc=(-0.12, -0.02, 0.22), scale=(1, 1, 2.0))
    beanie(h, '#2a2036', '#ffd23f')


# ── The name ────────────────────────────────────────────────────────────────

def letter(ch, size, depth, front, side, round=0.035):
    """A solid letter, one colour on its face and another down its sides."""
    o = words(front, ch, FONT, size, depth, round, align='LEFT')
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    me.materials.clear()
    me.materials.append(front)
    me.materials.append(side)
    for p in me.polygons:
        p.material_index = 0 if p.normal.z > 0.6 else 1
        p.use_smooth = False
    xs, ys = [v.co.x for v in me.vertices], [v.co.y for v in me.vertices]
    me.transform(Matrix.Translation((-min(xs), -min(ys), 0)))
    n = bpy.data.objects.new(ch, me)
    bpy.context.scene.collection.objects.link(n)
    n.rotation_euler = (PI / 2, 0, 0)
    return n, max(xs) - min(xs), max(ys) - min(ys)


def logo():
    front, side = mat('#fff3dc', rough=0.4, coat=0.3), mat('#7d1226', rough=0.4, coat=0.3)
    x, gap = 0.0, 0.13
    for i, ch in enumerate('MAF*EUX'):
        bounce = (0.02, -0.06, 0.04, 0, -0.04, 0.05, -0.03)[i]
        if ch == '*':
            g, h, l, r = pawn('#e5344a', look=(0.6, 0.0), lid=0.42, brow=0.24, hands=False, loc=(x + 0.80, -0.05, 0), scale=0.93)
            fedora(h, '#231a2e', '#ffd23f', tilt=(0.03, -0.14, 0))
            x += 1.60 + gap
            continue
        o, w, h = letter(ch, 2.5, 0.95, front, side)
        o.location, o.rotation_euler = (x, 0, bounce), (PI / 2, (-0.03, 0.03, -0.03, 0, 0.03, -0.03, 0.04)[i], 0)
        x += w + gap
    studio('#ffb3bd', key=1150, fill=420, rim_power=800, at=(x / 2, 0, 1), world=0.45)
    return (x / 2, -22, 5.6), (x / 2, 0, 1.17), None, (1800, 520), x + 0.35


def badge():
    """The app's icon."""
    g, h, l, r = pawn('#e5344a', look=(0.65, 0.0), lid=0.42, brow=0.24, mouth='smirk', hands=False)
    fedora(h, '#231a2e', '#ffd23f')
    tie(g, '#17131f')
    studio('#ffd0a0', key=520, fill=200, rim_power=640, at=(0, 0, 1.4), world=0.6)
    return (0, -13, 2.6), (0, 0, 1.52), None, (512, 512), 2.0


SCENES = {'classic_mafia': classic_mafia, 'word_impostor': word_impostor, 'undercover': undercover_scene, 'frequency_spy': frequency_scene,
          'deadlock': deadlock_scene, 'lineup': lineup, 'door': door, 'logo': logo, 'badge': badge}
PROPS = {f.__name__: f for f in (ballot, grave, ghost, trophy, moon, sun, stand, dock, envelope, shush)}


def main():
    out, *rest = sys.argv[1:]
    draft = '--draft' in rest
    want = [r for r in rest if not r.startswith('--')] or [*SCENES, *PROPS]
    for name in want:
        reset()
        if name in PROPS:
            PROPS[name]()
            stage(mid=1.30, wide=2.9, tall=2.9)
            px = 230 if draft else 520
            shoot(f'{out}/{name}.png', px, px, 16 if draft else 72, 0.15)
            continue
        at, to, lens, (w, h), *ortho = SCENES[name]()
        camera(at, to, lens or 50, ortho=ortho[0] if ortho else None)
        k = 0.45 if draft else 1
        shoot(f'{out}/{name}.png', int(w * k), int(h * k), 16 if draft else 88, 0.1)


if __name__ == '__main__':
    main()
