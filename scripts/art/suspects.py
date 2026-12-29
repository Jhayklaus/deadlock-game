"""The Suspects: pawns with something to hide, and the station's robots."""
import math
import os
from kit import *

INK = '#17131f'
PAPER = '#fff3dc'
FONT = os.environ.get('ART_FONT', os.path.join(os.path.dirname(__file__), 'RammettoOne.ttf'))
PI = math.pi

BODY = [(0, 0), (0.60, 0), (0.70, 0.03), (0.73, 0.11), (0.69, 0.20), (0.57, 0.28), (0.49, 0.38),
        (0.42, 0.55), (0.35, 0.74), (0.31, 0.88), (0.28, 0.97), (0, 0.98)]
NECK = 0.96
HEAD = 1.49


def steel(c='#c9d2dc'):
    return mat(c, **STEEL)


def brass(c='#e9b13c'):
    return mat(c, **BRASS)


def cloth(c):
    return mat(c, **CLOTH)


def vinyl(c):
    return mat(c, **VINYL)


def pawn(colour, look=(0.6, 0.05), lid=0.35, brow=None, mouth=None, hands=True, eyes=True, **kw):
    """`look` is where the pupils point, `lid` how far the lids are down, `brow` the angry tilt."""
    g = group('pawn', **kw)
    m = vinyl(colour)
    lathe(BODY, m, parent=g)
    ring(m, 0.33, 0.085, parent=g, loc=(0, 0, NECK))
    head = group('head', loc=(0, 0, HEAD), parent=g)
    ball(m, 0.60, parent=head, scale=(1, 0.97, 0.95))
    if eyes:
        for side in (-1, 1):
            eye = group('eye', parent=head, rot=(0, 0, side * 0.37))
            at = group('at', parent=eye, loc=(0, -0.50, 0.05), scale=(0.95, 0.52, 1.14))
            ball(mat('#ffffff', rough=0.1, coat=1.0), 0.19, parent=at)
            ball(mat(INK, rough=0.08, coat=1.0), 0.097, parent=at, loc=(look[0] * 0.085, -0.125, look[1] * 0.085))
            ball(mat('#ffffff', glow=1.5), 0.022, parent=at, loc=(look[0] * 0.085 - 0.03, -0.215, look[1] * 0.085 + 0.045))
            if lid:
                ball(m, 0.197, above=1 - 2 * lid, parent=at, rot=(0.12, 0, 0))
            if brow is not None:
                rod(mat(INK, rough=0.5), 0.036, 0.27, parent=eye, loc=(0, -0.565, 0.335), rot=(0, PI / 2 - side * brow, 0), round=0.034)
    if mouth == 'smirk':
        tube(mat(INK, rough=0.5), [(-0.10, -0.565, -0.235), (0.03, -0.575, -0.255), (0.15, -0.555, -0.20)], 0.021, parent=head)
    elif mouth == 'flat':
        tube(mat(INK, rough=0.5), [(-0.09, -0.565, -0.235), (0.09, -0.565, -0.235)], 0.021, parent=head)
    elif mouth == 'oh':
        ball(mat(INK, rough=0.5), 0.062, parent=head, loc=(0.0, -0.555, -0.24), scale=(0.9, 0.35, 1.1))
    elif mouth == 'smile':
        tube(mat(INK, rough=0.5), [(-0.12, -0.555, -0.20), (0, -0.57, -0.265), (0.12, -0.555, -0.20)], 0.021, parent=head)
    left = right = None
    if hands:
        left = hand(colour, parent=g, loc=(-0.76, -0.22, 0.72))
        right = hand(colour, parent=g, loc=(0.76, -0.22, 0.72), flip=True)
    return g, head, left, right


def hand(colour, flip=False, **kw):
    """A mitten that floats beside the body."""
    g = group('hand', **kw)
    m = vinyl(colour)
    s = -1 if flip else 1
    ball(m, 0.17, parent=g, scale=(0.92, 1, 1.05))
    ball(m, 0.075, parent=g, loc=(s * 0.13, -0.07, 0.07), scale=(1, 1, 1.35), rot=(0, s * 0.6, 0))
    return g


# ── Things to wear ──────────────────────────────────────────────────────────

def fedora(head, colour='#2a2036', band='#e02c44', tilt=(0.03, -0.12, 0.0), up=0.36):
    g = group('fedora', loc=(0, 0.02, up), rot=tilt, parent=head)
    m = cloth(colour)
    lathe([(0.40, 0.02), (0.60, -0.015), (0.78, 0.015), (0.85, 0.07), (0.86, 0.10), (0.83, 0.105), (0.77, 0.055), (0.60, 0.03), (0.40, 0.06)], m, parent=g)
    lathe([(0.53, 0.0), (0.53, 0.12), (0.515, 0.30), (0.47, 0.42), (0.37, 0.475), (0.24, 0.43), (0.10, 0.385), (0, 0.38)], m, parent=g, scale=(0.98, 1.02, 1))
    lathe([(0.535, 0.03), (0.552, 0.04), (0.550, 0.15), (0.532, 0.16)], mat(band, rough=0.45, coat=0.2), parent=g, smooth_profile=False, scale=(0.985, 1.025, 1))
    return g


def tie(g, colour='#e02c44'):
    m = mat(colour, rough=0.5, coat=0.15)
    slab(m, [(-0.075, 0), (0.075, 0), (0.05, -0.13), (-0.05, -0.13)], 0.08, 0.02, parent=g, loc=(0, -0.41, 0.90), rot=(-0.14, 0, 0))
    slab(m, [(-0.045, 0), (0.045, 0), (0.105, -0.34), (0, -0.45), (-0.105, -0.34)], 0.06, 0.02, parent=g, loc=(0, -0.45, 0.79), rot=(-0.27, 0, 0))


def bow(parent, colour, loc=(0, 0, 0), size=1.0, rot=(0, 0, 0)):
    g = group('bow', loc=loc, scale=size, rot=rot, parent=parent)
    m = mat(colour, rough=0.45, coat=0.25)
    for s in (-1, 1):
        ball(m, 0.17, parent=g, loc=(s * 0.18, 0, 0), scale=(1.15, 0.55, 0.85), rot=(0, s * 0.25, 0))
    ball(m, 0.09, parent=g, loc=(0, -0.04, 0), scale=(0.9, 0.9, 1.1))


def beanie(head, colour, pom):
    g = group('beanie', loc=(0, 0.03, 0.12), rot=(-0.1, 0, 0), parent=head)
    m = cloth(colour)
    ball(m, 0.625, above=0.10, parent=g, scale=(1, 1, 0.98))
    ring(m, 0.60, 0.095, parent=g, loc=(0, 0, 0.12), scale=(1, 1, 1.35))
    ball(cloth(pom), 0.15, parent=g, loc=(0, 0, 0.72))


def cap(head, colour, peak=None, turn=0.35):
    g = group('cap', loc=(0, 0.0, 0.14), rot=(-0.06, 0, turn), parent=head)
    m = cloth(colour)
    ball(m, 0.622, above=0.14, parent=g, scale=(1, 1, 0.90))
    out = [(0.50 * math.cos(a), -0.40 - 0.52 * math.sin(a)) for a in [PI * i / 20 for i in range(21)]]
    slab(cloth(peak or colour), out, 0.06, 0.028, parent=g, loc=(0, 0, 0.12), rot=(-PI / 2 + 0.16, 0, 0))
    ball(cloth(peak or colour), 0.06, parent=g, loc=(0, 0, 0.56))


def propeller(head):
    g = group('prop', loc=(0, 0.0, 0.14), rot=(-0.05, 0.08, 0), parent=head)
    ball(cloth('#e5344a'), 0.622, above=0.14, parent=g, scale=(1, 1, 0.86))
    ring(cloth('#2f7bff'), 0.605, 0.055, parent=g, loc=(0, 0, 0.10))
    rod(steel(), 0.03, 0.2, parent=g, loc=(0, 0, 0.62))
    for s in (-1, 1):
        ball(mat('#ffd23f', rough=0.3), 0.2, parent=g, loc=(s * 0.22, 0, 0.72), scale=(1.2, 0.42, 0.13), rot=(s * 0.35, 0, 0.3))
    ball(mat('#2f7bff', rough=0.3), 0.055, parent=g, loc=(0, 0, 0.74))


def sprout(head):
    tube(vinyl('#3fae52'), [(0, 0, 0.52), (0.02, 0, 0.70), (0.0, 0, 0.84)], 0.036, parent=head)
    for s in (-1, 1):
        ball(vinyl('#58cf62'), 0.2, parent=head, loc=(s * 0.21, 0, 0.93), scale=(1.15, 0.62, 0.20), rot=(0, -s * 0.42, 0))


def cone_hat(head):
    g = group('cone', loc=(0, 0, 0.44), rot=(0.02, -0.10, 0), parent=head)
    o = mat('#ff7a1a', rough=0.45)
    box(o, (0.92, 0.92, 0.07), 0.035, parent=g, rot=(0, 0, 0.3))
    lathe([(0.36, 0.03), (0.06, 0.82), (0, 0.83)], o, smooth_profile=False, parent=g)
    for a, b in ((0.22, 0.38), (0.52, 0.64)):
        r = lambda z: 0.36 - 0.30 * (z - 0.03) / 0.79 + 0.008
        lathe([(r(a), a), (r(b), b)], mat('#fffaf0', rough=0.5), smooth_profile=False, parent=g)


def cat_ears(head, colour, inner):
    for s in (-1, 1):
        e = group('ear', loc=(s * 0.33, 0, 0.44), rot=(0, s * 0.42, 0), parent=head)
        lathe([(0.21, -0.06), (0.17, 0.10), (0.09, 0.27), (0.025, 0.35), (0, 0.355)], vinyl(colour), parent=e, scale=(1, 0.6, 1))
        lathe([(0.13, -0.02), (0.10, 0.10), (0.05, 0.20), (0, 0.25)], vinyl(inner), parent=e, loc=(0, -0.065, 0.0), scale=(1, 0.45, 1))


def bucket_hat(head, colour):
    g = group('bucket', loc=(0, 0.02, 0.26), rot=(-0.06, 0.05, 0), parent=head)
    lathe([(0.55, 0.05), (0.72, -0.10), (0.80, -0.17), (0.82, -0.155), (0.74, -0.06), (0.57, 0.10), (0.52, 0.32), (0.46, 0.38), (0.30, 0.40), (0, 0.40)], cloth(colour), parent=g)
    ring(cloth(PAPER), 0.565, 0.022, parent=g, loc=(0, 0, 0.09))


def chef(head):
    g = group('chef', loc=(0, 0.02, 0.36), rot=(-0.02, 0.10, 0), parent=head)
    m = cloth('#fffdf7')
    lathe([(0.47, 0), (0.48, 0.30), (0, 0.31)], m, smooth_profile=False, parent=g)
    for i in range(7):
        a = TAU * i / 7
        ball(m, 0.26, parent=g, loc=(0.32 * math.cos(a), 0.32 * math.sin(a), 0.46), scale=(1, 1, 0.95))
    ball(m, 0.36, parent=g, loc=(0, 0, 0.54))


def top_hat(head, colour='#2a2036', band='#8a5bff', up=0.38, tilt=(0.02, 0.12, 0)):
    g = group('top', loc=(0, 0.02, up), rot=tilt, parent=head)
    m = mat(colour, rough=0.42, coat=0.2)
    lathe([(0.40, 0), (0.66, -0.01), (0.74, 0.04), (0.74, 0.07), (0.64, 0.05), (0.44, 0.06)], m, parent=g)
    lathe([(0.45, 0.0), (0.44, 0.35), (0.485, 0.66), (0.47, 0.69), (0, 0.69)], m, smooth_profile=False, parent=g)
    lathe([(0.455, 0.05), (0.462, 0.06), (0.455, 0.20), (0.445, 0.21)], mat(band, rough=0.4), smooth_profile=False, parent=g)


def monocle(head):
    ring(brass(), 0.235, 0.026, parent=head, loc=(0.20, -0.62, 0.05), rot=(PI / 2, 0, 0.30), scale=(1, 1.12, 1))
    tube(brass(), [(0.42, -0.52, -0.05), (0.50, -0.45, -0.30), (0.42, -0.40, -0.55)], 0.014, parent=head)


def mohawk(head, colour):
    for i in range(6):
        a = -0.75 + i * 0.36
        lathe([(0.12, -0.05), (0.09, 0.14), (0.03, 0.30), (0, 0.32)], vinyl(colour), parent=head,
              loc=(0, 0.56 * math.sin(a), 0.54 * math.cos(a)), rot=(-a, 0, 0), scale=(1.15, 1.35, 1.25 - abs(i - 2) * 0.12))


def cowboy(head, colour='#a5652f', band='#ffd23f'):
    g = group('cowboy', loc=(0, 0.02, 0.36), rot=(0.0, 0.08, 0), parent=head)
    m = cloth(colour)
    n, rings = 72, []
    bm = bmesh.new()
    for r, z in ((0.42, 0.03), (0.60, 0.0), (0.78, 0.0), (0.92, 0.0)):
        row = []
        for i in range(n):
            a = TAU * i / n
            lift = (abs(math.cos(a)) ** 2.4) * 0.40 * max(0, (r - 0.45) / 0.47) ** 1.7
            row.append(bm.verts.new((r * math.cos(a) * (1 - lift * 0.25), r * 0.95 * math.sin(a), z + lift)))
        rings.append(row)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    me = bpy.data.meshes.new('brim')
    bm.to_mesh(me)
    bm.free()
    o = kit_add(me, m, g)
    t = o.modifiers.new('t', 'SOLIDIFY')
    t.thickness, t.offset = 0.055, 0
    subsurf(o, 2)
    lathe([(0.50, 0.0), (0.49, 0.18), (0.45, 0.36), (0.36, 0.46), (0.22, 0.42), (0, 0.36)], m, parent=g, scale=(1, 0.95, 1))
    lathe([(0.507, 0.03), (0.515, 0.04), (0.507, 0.12), (0.498, 0.13)], mat(band, rough=0.45), smooth_profile=False, parent=g, scale=(1, 0.95, 1))


def kit_add(me, m, parent):
    import kit
    return kit._add(me, 'mesh', m, parent=parent)


def specs(head, colour='#17131f', lens=None, r=0.225):
    for s in (-1, 1):
        e = group('lens', parent=head, rot=(0, 0, s * 0.33))
        ring(mat(colour, rough=0.25, coat=0.6), r, 0.034, parent=e, loc=(0, -0.63, 0.05), rot=(PI / 2, 0, 0))
        if lens:
            rod(mat(lens, rough=0.08, coat=1), r, 0.03, parent=e, loc=(0, -0.63, 0.05), rot=(PI / 2, 0, 0))
        tube(mat(colour, rough=0.25), [(s * r, -0.63, 0.08), (s * 0.40, -0.42, 0.10), (s * 0.42, 0.0, 0.08)], 0.026, parent=e)
    tube(mat(colour, rough=0.25), [(-0.055, -0.665, 0.07), (0, -0.675, 0.10), (0.055, -0.665, 0.07)], 0.028, parent=head)


def shades(head, colour='#17131f', wide=1.0):
    m = mat(colour, rough=0.08, coat=1.0)
    for s in (-1, 1):
        e = group('lens', parent=head, rot=(0, 0, s * 0.36))
        o = [(-0.22, 0.13), (0.22, 0.13), (0.215, -0.02), (0.13, -0.16), (-0.10, -0.16), (-0.20, -0.05)]
        slab(m, [(s * x * wide, y) for x, y in o], 0.055, 0.025, parent=e, loc=(0, -0.625, 0.06))
        tube(m, [(s * 0.2, -0.62, 0.14), (s * 0.40, -0.40, 0.14), (s * 0.42, 0.0, 0.12)], 0.028, parent=e)
    box(m, (0.16, 0.05, 0.05), 0.02, parent=head, loc=(0, -0.64, 0.17))


def star(material, r=0.2, depth=0.08, inner=0.46, **kw):
    pts = [((r if i % 2 == 0 else r * inner) * math.sin(PI * i / 5), (r if i % 2 == 0 else r * inner) * math.cos(PI * i / 5)) for i in range(10)]
    return slab(material, pts, depth, depth * 0.3, **kw)


def star_shades(head):
    for s in (-1, 1):
        e = group('lens', parent=head, rot=(0, 0, s * 0.36))
        star(mat('#ffd23f', rough=0.15, coat=1), 0.31, 0.06, 0.56, parent=e, loc=(0, -0.625, 0.05), rot=(0, s * 0.12, 0))
        star(mat('#2b1b4d', rough=0.08, coat=1), 0.21, 0.08, 0.56, parent=e, loc=(0, -0.635, 0.05), rot=(0, s * 0.12, 0))
    box(mat('#ffd23f', rough=0.15), (0.2, 0.05, 0.05), 0.02, parent=head, loc=(0, -0.62, 0.07))


def flower(parent, loc, size=1.0, petals='#ffffff', eye='#ffc52e', rot=(0, 0, 0)):
    g = group('flower', loc=loc, rot=rot, scale=size, parent=parent)
    for i in range(6):
        a = TAU * i / 6
        ball(vinyl(petals), 0.12, parent=g, loc=(0.16 * math.cos(a), 0, 0.16 * math.sin(a)), scale=(1, 0.45, 1))
    ball(vinyl(eye), 0.1, parent=g, loc=(0, -0.05, 0), scale=(1, 0.7, 1))


def party_hat(head):
    g = group('party', loc=(0.02, 0, 0.44), rot=(0, 0.16, 0), parent=head)
    lathe([(0.36, 0.0), (0.02, 0.80), (0, 0.80)], mat('#ffd23f', rough=0.4), smooth_profile=False, parent=g)
    for i in range(9):
        z = 0.09 + 0.075 * i
        a = i * 2.4
        r = 0.36 * (1 - z / 0.83)
        ball(mat(('#ff4d8d', '#27c2b8', '#ffffff')[i % 3], rough=0.4), 0.05, parent=g, loc=(r * math.cos(a), r * math.sin(a), z))
    ball(cloth('#ff4d8d'), 0.13, parent=g, loc=(0, 0, 0.84))


def moustache(head, colour='#3b2416'):
    for s in (-1, 1):
        tube(cloth(colour), [(0, -0.62, -0.13), (s * 0.12, -0.635, -0.16), (s * 0.25, -0.58, -0.12), (s * 0.32, -0.53, -0.02)], 0.075, taper=[1, 1.1, 0.65, 0.2], parent=head)


def paper_hat(head):
    m = mat('#fffaf0', rough=0.8, coat=0)
    g = group('boat', loc=(0, 0, 0.40), rot=(0, -0.08, 0.12), parent=head)
    slab(m, [(-0.72, 0.0), (0.72, 0.0), (0.0, 0.66)], 0.50, 0.01, parent=g, scale=(0.72, 1, 1))
    slab(m, [(-0.78, -0.08), (0.78, -0.08), (0.60, 0.17), (-0.60, 0.17)], 0.62, 0.01, parent=g, scale=(0.92, 1, 1))


def saucepan(head):
    g = group('pan', loc=(0, 0.02, 0.24), rot=(-0.06, 0.13, 0.5), parent=head)
    lathe([(0.59, 0), (0.61, 0.0), (0.61, 0.50), (0.57, 0.55), (0, 0.56)], steel('#dfe5ec'), smooth_profile=False, parent=g)
    ring(steel('#dfe5ec'), 0.60, 0.03, parent=g)
    rod(mat('#2a2036', rough=0.4), 0.055, 0.62, parent=g, loc=(0.90, 0, 0.34), rot=(0, PI / 2 - 0.12, 0), round=0.05)


def crown(head, up=0.40, size=1.0, colour='#ffc52e'):
    g = group('crown', loc=(0, 0.02, up), rot=(0.0, -0.12, 0), scale=size, parent=head)
    n, bm = 60, bmesh.new()
    lo, hi = [], []
    for i in range(n):
        a = TAU * i / n
        z = 0.24 + 0.22 * abs(((i / n * 6) % 1) - 0.5) * 2
        lo.append(bm.verts.new((0.44 * math.cos(a), 0.44 * math.sin(a), 0)))
        hi.append(bm.verts.new((0.50 * math.cos(a), 0.50 * math.sin(a), z)))
    for i in range(n):
        bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
    me = bpy.data.meshes.new('crown')
    bm.to_mesh(me)
    bm.free()
    o = kit_add(me, brass(colour), g)
    t = o.modifiers.new('t', 'SOLIDIFY')
    t.thickness = 0.05
    for i in range(6):
        a = TAU * i / 6
        ball(mat(('#e5344a', '#2f7bff', '#27c25a')[i % 3], rough=0.1, coat=1), 0.055, parent=g, loc=(0.49 * math.cos(a), 0.49 * math.sin(a), 0.12))
        ball(brass(colour), 0.05, parent=g, loc=(0.505 * math.cos(a), 0.505 * math.sin(a), 0.48))


def gele(head, colour='#ff5fa2', trim='#ffd23f'):
    """A headwrap, fanned at the top."""
    g = group('gele', loc=(0, 0.05, 0.24), rot=(-0.14, 0.10, 0), scale=0.90, parent=head)
    m = mat(colour, rough=0.42, coat=0.3)
    for i, (z, r, t) in enumerate(((0.0, 0.60, 0.13), (0.13, 0.62, 0.13), (0.26, 0.60, 0.13))):
        ring(m if i % 2 == 0 else mat(trim, rough=0.42, coat=0.3), r, t, parent=g, loc=(0, 0, z), rot=(0.10 * (i - 1), 0.12 * (-1) ** i, 0))
    ball(m, 0.58, parent=g, loc=(0, 0.02, 0.22), scale=(1, 1, 0.75))
    for i in range(7):
        a = -1.05 + 0.35 * i
        ball(m if i % 2 == 0 else mat(trim, rough=0.42, coat=0.3), 0.34, parent=g, loc=(0.52 * math.sin(a), 0.03, 0.44 + 0.36 * math.cos(a)), scale=(0.44, 0.36, 1.12), rot=(0, a, 0))


def fila(head, colour='#1f9e6e', trim='#ffd23f'):
    """A soft cap with the top folded over to one side."""
    g = group('fila', loc=(0, 0.02, 0.24), rot=(-0.04, 0.10, 0), parent=head)
    m = cloth(colour)
    lathe([(0.575, 0.0), (0.585, 0.12), (0.565, 0.34), (0.52, 0.48), (0.40, 0.56), (0, 0.58)], m, parent=g)
    lathe([(0.59, 0.0), (0.603, 0.02), (0.603, 0.13), (0.588, 0.15)], cloth(trim), smooth_profile=False, parent=g)
    ball(m, 0.36, parent=g, loc=(0.36, 0.0, 0.46), scale=(1.0, 1.0, 0.72), rot=(0, 0.75, 0))


def deerstalker(head):
    m, d = cloth('#a9763f'), cloth('#7d5227')
    g = group('deer', loc=(0, 0.0, 0.14), rot=(-0.02, 0.05, 0), parent=head)
    ball(m, 0.63, above=0.12, parent=g, scale=(1, 1, 0.92))
    for s in (-1, 1):
        out = [(0.40 * math.cos(a), 0.36 * math.sin(a)) for a in [PI * i / 18 for i in range(19)]]
        slab(d, out, 0.07, 0.03, parent=g, loc=(0, s * 0.50, 0.12), rot=(-PI / 2 + s * 0.22, 0, 0) if s < 0 else (PI / 2 - s * 0.22, 0, 0))
        ball(d, 0.26, parent=g, loc=(s * 0.55, 0, 0.30), scale=(0.35, 0.95, 1.05), rot=(0, -s * 0.38, 0))
    bow(g, '#7d5227', (0, -0.02, 0.62), 0.62)


def helmet(head, colour='#5f7a45'):
    g = group('helmet', loc=(0, 0.02, 0.14), rot=(-0.04, 0.05, 0), parent=head)
    m = mat(colour, rough=0.6, coat=0.1)
    lathe([(0.70, 0.02), (0.72, 0.05), (0.665, 0.16), (0.635, 0.30), (0.54, 0.48), (0.36, 0.60), (0, 0.64)], m, parent=g)
    ring(cloth('#46592f'), 0.655, 0.03, parent=g, loc=(0, 0, 0.22))
    star(mat('#ffffff', rough=0.5), 0.13, 0.04, parent=g, loc=(0, -0.635, 0.37), rot=(-0.42, 0, 0))


def hood(head, colour='#2a2036'):
    m = cloth(colour)
    o = ball(m, 0.68, parent=head, loc=(0, 0.09, 0.03), scale=(1, 1, 1.02))
    lathe([(0.45, -0.1), (0.30, 0.22), (0.08, 0.42), (0, 0.44)], m, parent=head, loc=(0, 0.16, 0.50), rot=(-0.55, 0, 0))


def jester_hat(head, a='#8a3ffc', b='#ffd23f'):
    ring(cloth(b), 0.55, 0.075, parent=head, loc=(0, 0, 0.28))
    ball(cloth(a), 0.61, above=0.46, parent=head, scale=(1, 1, 1.0))
    for i, (x, y, c) in enumerate(((-1, 0, a), (1, 0, b), (0, 0.25, '#e5344a'))):
        pts = [(x * 0.12, y * 0.2, 0.50), (x * 0.42, y, 0.82), (x * 0.86, y * 1.6, 0.74), (x * 1.0, y * 2, 0.40)] if x else [(0, 0.05, 0.50), (0.02, 0.05, 0.86), (0.05, 0.02, 1.02)]
        tube(cloth(c), pts, 0.24, taper=[1.2, 1, 0.6, 0.22] if x else [1.1, 0.6, 0.18], parent=head)
        e = pts[-1]
        ball(brass(), 0.09, parent=head, loc=(e[0], e[1], e[2] - (0.08 if x else -0.08)))


def witch_hat(head):
    g = group('witch', loc=(0, 0.02, 0.35), rot=(-0.02, -0.08, 0), parent=head)
    m = cloth('#3a2560')
    lathe([(0.40, 0.03), (0.70, -0.02), (0.96, 0.03), (0.97, 0.06), (0.70, 0.03), (0.44, 0.08)], m, parent=g)
    lathe([(0.52, 0.0), (0.44, 0.24), (0.30, 0.55)], m, parent=g)
    tube(m, [(0, 0, 0.40), (0.02, 0, 0.78), (0.18, 0, 1.02), (0.40, 0, 1.02)], 0.32, taper=[1.1, 0.62, 0.36, 0.08], parent=g)
    lathe([(0.525, 0.03), (0.53, 0.04), (0.485, 0.17), (0.475, 0.18)], mat('#27c25a', rough=0.4), smooth_profile=False, parent=g)
    slab(brass(), [(-0.12, -0.09), (0.12, -0.09), (0.12, 0.09), (-0.12, 0.09)], 0.04, 0.015, parent=g, loc=(0, -0.53, 0.10), holes=[[(-0.07, -0.045), (0.07, -0.045), (0.07, 0.045), (-0.07, 0.045)]])


def mirror_band(head):
    ring(steel('#e8edf3'), 0.575, 0.035, parent=head, loc=(0, 0, 0.30), rot=(0.1, 0, 0))
    rod(steel('#f3f7fb'), 0.20, 0.05, parent=head, loc=(0.16, -0.54, 0.50), rot=(PI / 2 - 0.75, 0, 0.2))
    ring(mat('#27b6a8', rough=0.3), 0.20, 0.03, parent=head, loc=(0.16, -0.56, 0.51), rot=(PI / 2 - 0.75, 0, 0.2))


def headphones(head, colour='#17131f', cup='#ff5b3a', aerial=False):
    ring(mat(colour, rough=0.3, coat=0.5), 0.64, 0.05, PI, parent=head, rot=(PI / 2, 0, 0), loc=(0, 0, 0.06))
    for s in (-1, 1):
        rod(mat(colour, rough=0.3, coat=0.5), 0.20, 0.14, parent=head, loc=(s * 0.62, 0, 0.02), rot=(0, PI / 2, 0), round=0.05)
        rod(mat(cup, rough=0.3, coat=0.5), 0.15, 0.09, parent=head, loc=(s * 0.71, 0, 0.02), rot=(0, PI / 2, 0), round=0.035)
    if aerial:
        tube(steel(), [(0.68, 0, 0.15), (0.78, 0, 0.52), (0.84, 0, 0.86)], 0.022, parent=head)
        ball(mat('#ff3b3b', glow=6), 0.075, parent=head, loc=(0.845, 0, 0.90))


def bandit(head, colour='#17131f'):
    """A band across the eyes with holes to see through."""
    m = cloth(colour)
    lathe([(0.598, -0.13), (0.615, -0.13), (0.632, 0.04), (0.605, 0.22), (0.585, 0.22)], m, smooth_profile=False, parent=head)
    for s in (-1, 1):
        tube(m, [(0.05, 0.60, 0.05), (s * 0.12 + 0.1, 0.78, 0.02), (s * 0.2 + 0.2, 0.86, -0.14)], 0.05, parent=head)


def scarf(g, colour):
    ring(cloth(colour), 0.36, 0.125, parent=g, loc=(0, 0, NECK + 0.0))


# ── Things to hold ──────────────────────────────────────────────────────────

def magnifier(h):
    ring(brass(), 0.25, 0.045, parent=h, loc=(0, -0.10, 0.60), rot=(PI / 2, 0, 0))
    rod(mat('#bfeaff', rough=0.04, coat=1, glow=0.35), 0.24, 0.03, parent=h, loc=(0, -0.10, 0.60), rot=(PI / 2, 0, 0))
    rod(mat('#6b3d1c', rough=0.4), 0.05, 0.40, parent=h, loc=(0, -0.10, 0.15), round=0.04)


def shield(h, colour='#2f7bff', mark=True):
    out = [(-0.42, 0.40), (0, 0.50), (0.42, 0.40), (0.40, -0.05), (0.25, -0.38), (0, -0.58), (-0.25, -0.38), (-0.40, -0.05)]
    slab(brass(), out, 0.10, 0.04, parent=h, loc=(0, -0.16, 0.10))
    slab(mat(colour, rough=0.3, coat=0.5), [(x * 0.82, y * 0.82) for x, y in out], 0.16, 0.05, parent=h, loc=(0, -0.17, 0.10))
    if mark:
        star(mat('#ffffff', rough=0.4), 0.19, 0.06, parent=h, loc=(0, -0.27, 0.12))


def knife(h, size=1.0, tilt=0.0, blade='#dfe6ee', grip='#17131f'):
    k = group('knife', parent=h, loc=(0, -0.05, 0.05), rot=(0, tilt, 0), scale=size)
    slab(steel(blade), [(-0.065, 0.12), (0.075, 0.12), (0.075, 0.52), (0.035, 0.68), (-0.065, 0.78)], 0.035, 0.012, parent=k)
    box(brass(), (0.22, 0.09, 0.05), 0.02, parent=k, loc=(0, 0, 0.12))
    rod(mat(grip, rough=0.4), 0.052, 0.30, parent=k, loc=(0, 0, -0.04), round=0.04)


def pistol(h, flip=1):
    g = group('pistol', parent=h, loc=(0, -0.10, 0.10))
    m = mat('#3a3f4c', rough=0.35, metal=0.6)
    box(m, (0.62, 0.11, 0.14), 0.035, parent=g, loc=(flip * 0.20, 0, 0.16))
    box(mat('#8a4f24', rough=0.45), (0.13, 0.10, 0.30), 0.04, parent=g, loc=(0, 0, 0), rot=(0, -flip * 0.25, 0))
    rod(mat('#ff7a1a', rough=0.4), 0.055, 0.07, parent=g, loc=(flip * 0.53, 0, 0.17), rot=(0, PI / 2, 0))
    ring(m, 0.07, 0.018, parent=g, loc=(flip * 0.13, 0, 0.05), rot=(PI / 2, 0, 0))


def gavel(h):
    w = mat('#8a4f24', rough=0.35, coat=0.4)
    rod(w, 0.045, 0.62, parent=h, loc=(0, -0.05, 0.22), round=0.03)
    rod(w, 0.14, 0.42, parent=h, loc=(0, -0.05, 0.56), rot=(0, PI / 2, 0), round=0.03)
    for s in (-1, 1):
        rod(brass(), 0.146, 0.04, parent=h, loc=(s * 0.13, -0.05, 0.56), rot=(0, PI / 2, 0))


def crystal(loc, parent):
    g = group('crystal', loc=loc, parent=parent)
    lathe([(0.26, 0), (0.27, 0.05), (0.17, 0.10), (0.19, 0.16), (0, 0.17)], brass(), parent=g)
    ball(mat('#b48bff', rough=0.04, coat=1, glow=0.7), 0.30, parent=g, loc=(0, 0, 0.42))
    ball(mat('#ffffff', glow=1.6), 0.05, parent=g, loc=(-0.10, -0.25, 0.54), scale=(1, 0.5, 1.4))


def binoculars(head):
    m = mat('#2a2f3a', rough=0.4, coat=0.3)
    for s in (-1, 1):
        rod(m, 0.17, 0.42, r2=0.13, parent=head, loc=(s * 0.19, -0.74, 0.04), rot=(-PI / 2, 0, 0), round=0.03)
        rod(mat('#8fe3ff', rough=0.05, coat=1, glow=0.35), 0.135, 0.03, parent=head, loc=(s * 0.19, -0.955, 0.04), rot=(PI / 2, 0, 0))
        ring(mat('#ffb020', rough=0.3), 0.165, 0.022, parent=head, loc=(s * 0.19, -0.945, 0.04), rot=(PI / 2, 0, 0))
    box(m, (0.2, 0.2, 0.1), 0.03, parent=head, loc=(0, -0.72, 0.06))


def frame(h, size=0.42):
    g = group('frame', parent=h, loc=(0.0, -0.10, 0.28), rot=(0, 0.10, 0))
    b = brass()
    for s in (-1, 1):
        box(b, (0.10, 0.10, size * 2 + 0.1), 0.035, parent=g, loc=(s * size * 0.82, 0, 0))
        box(b, (size * 1.64 + 0.1, 0.10, 0.10), 0.035, parent=g, loc=(0, 0, s * size))
    box(cloth('#fbe9c6'), (size * 1.62, 0.03, size * 1.96), 0.01, parent=g, loc=(0, 0.02, 0))
    lathe([(0.17, -0.30), (0.10, -0.02), (0, 0)], mat('#e5344a', rough=0.5), parent=g, scale=(1, 0.2, 1), loc=(0, -0.01, 0.0))
    ball(mat('#e5344a', rough=0.5), 0.14, parent=g, loc=(0, -0.015, 0.10), scale=(1, 0.2, 1))


def flute(h, drink='#ffd76a'):
    g = group('glass', parent=h, loc=(0, -0.08, 0.02))
    c = mat('#eaf6ff', rough=0.03, coat=1, clear=0.92)
    lathe([(0.13, 0), (0.12, 0.02), (0.02, 0.04), (0.018, 0.26), (0.10, 0.36), (0.12, 0.52), (0.10, 0.70)], c, parent=g)
    lathe([(0, 0.32), (0.085, 0.38), (0.105, 0.52), (0.10, 0.60), (0, 0.60)], mat(drink, rough=0.1, coat=1, glow=0.25), parent=g)


def axe(h):
    rod(mat('#8a4f24', rough=0.45), 0.05, 1.25, parent=h, loc=(0, -0.06, 0.25), round=0.03)
    slab(steel(), [(0.0, 0.17), (0.20, 0.20), (0.46, 0.34), (0.52, 0.0), (0.46, -0.34), (0.20, -0.18), (0.0, -0.15)], 0.08, 0.02, parent=h, loc=(0.02, -0.06, 0.70))


def wand(h):
    rod(mat('#5a3617', rough=0.5), 0.032, 0.62, parent=h, loc=(0.03, -0.06, 0.24), rot=(0, 0.2, 0))
    star(mat('#c4ff4d', rough=0.3, glow=1.6), 0.16, 0.08, parent=h, loc=(0.10, -0.06, 0.62))


def torch(h):
    rod(mat('#8a4f24', rough=0.6), 0.055, 0.50, r2=0.075, parent=h, loc=(0, -0.06, 0.12))
    lathe([(0, 0), (0.12, 0.05), (0.15, 0.16), (0.09, 0.32), (0.02, 0.46), (0, 0.47)], mat('#ff8a1f', glow=3.2), parent=h, loc=(0, -0.06, 0.36))
    lathe([(0, 0), (0.07, 0.04), (0.08, 0.12), (0.02, 0.26), (0, 0.27)], mat('#ffe27a', glow=5), parent=h, loc=(0, -0.16, 0.38))


def marotte(h):
    rod(mat('#ffd23f', rough=0.4), 0.035, 0.62, parent=h, loc=(0, -0.06, 0.12))
    g, hd, _, _ = pawn('#fff3dc', look=(-0.6, 0), lid=0.2, hands=False, parent=h, loc=(0, -0.06, 0.22), scale=0.36)
    jester_hat(hd, '#e5344a', '#27c2b8')


def medkit(loc, parent):
    g = group('kit', loc=loc, parent=parent)
    box(mat('#fffaf0', rough=0.35), (0.62, 0.30, 0.42), 0.08, parent=g, loc=(0, 0, 0.23))
    r = mat('#e5344a', rough=0.35)
    box(r, (0.26, 0.05, 0.085), 0.015, parent=g, loc=(0, -0.145, 0.24))
    box(r, (0.085, 0.05, 0.26), 0.015, parent=g, loc=(0, -0.145, 0.24))
    ring(mat('#2a2036', rough=0.4), 0.12, 0.028, PI, parent=g, loc=(0, 0, 0.43), rot=(PI / 2, 0, 0))


def tile(text, colour='#fff3dc', ink='#2b1b4d', size=0.46, **kw):
    g = group('tile', **kw)
    box(mat(colour, rough=0.4, coat=0.3), (size, size * 0.42, size), size * 0.13, parent=g)
    words(mat(ink, rough=0.5), text, FONT, size * 0.62, 0.02, 0.004, parent=g, loc=(0, -size * 0.215, -size * 0.02))
    return g


def disguise(head):
    """Glasses, nose and moustache in one piece. Fools nobody."""
    specs(head, INK, r=0.235)
    ball(vinyl('#ffb08a'), 0.13, parent=head, loc=(0, -0.70, -0.06), scale=(0.9, 1.0, 1.15))
    moustache(head, INK)
    for s in (-1, 1):
        tube(cloth(INK), [(s * 0.08, -0.64, 0.32), (s * 0.24, -0.60, 0.40), (s * 0.38, -0.49, 0.33)], 0.062, taper=[0.7, 1.1, 0.5], parent=head)


def trench(g, colour='#c99a5b'):
    m = cloth(colour)
    lathe([(0.775, 0.02), (0.79, 0.12), (0.74, 0.24), (0.60, 0.36), (0.50, 0.55), (0.43, 0.75), (0.41, 0.92), (0.36, 0.95)], m, parent=g)
    for s in (-1, 1):
        slab(m, [(0, 0), (s * 0.34, 0.12), (s * 0.44, 0.34), (s * 0.20, 0.30)], 0.06, 0.025, parent=g, loc=(s * 0.03, -0.44, 0.74), rot=(0.10, 0, s * 0.45))
    lathe([(0.545, 0.42), (0.56, 0.43), (0.525, 0.51), (0.51, 0.52)], mat('#6b4423', rough=0.5), smooth_profile=False, parent=g)
    slab(brass(), [(-0.07, -0.06), (0.07, -0.06), (0.07, 0.06), (-0.07, 0.06)], 0.04, 0.012, parent=g, loc=(0, -0.56, 0.47), rot=(-0.3, 0, 0))


def radio(loc, parent, colour='#ff7a3a', scale=1.0, rot=(0, 0, 0)):
    g = group('radio', loc=loc, parent=parent, scale=scale, rot=rot)
    box(mat(colour, rough=0.35, coat=0.4), (1.15, 0.44, 0.74), 0.14, parent=g, loc=(0, 0, 0.42))
    box(mat('#fff3dc', rough=0.4), (1.0, 0.06, 0.58), 0.06, parent=g, loc=(0, -0.21, 0.42))
    rod(mat('#2a2036', rough=0.6), 0.20, 0.04, parent=g, loc=(-0.25, -0.245, 0.42), rot=(PI / 2, 0, 0))
    for r in (0.07, 0.13):
        ring(mat('#6d6480', rough=0.6), r, 0.012, parent=g, loc=(-0.25, -0.27, 0.42), rot=(PI / 2, 0, 0))
    box(mat('#7df0ff', rough=0.2, glow=0.9), (0.38, 0.03, 0.15), 0.02, parent=g, loc=(0.24, -0.245, 0.56))
    box(mat('#ff2f3f', rough=0.2, glow=2), (0.018, 0.04, 0.15), 0.004, parent=g, loc=(0.31, -0.25, 0.56))
    for x in (0.12, 0.36):
        rod(brass(), 0.075, 0.08, parent=g, loc=(x, -0.26, 0.31), rot=(PI / 2, 0, 0))
    tube(steel(), [(0.45, 0.05, 0.78), (0.62, 0.05, 1.20), (0.76, 0.05, 1.56)], 0.02, parent=g)
    ball(steel(), 0.045, parent=g, loc=(0.77, 0.05, 1.58))


# ── The station's robots ────────────────────────────────────────────────────

SUITS = ['#e5484d', '#3f7ff2', '#f2c230', '#9d5cf0', '#f07a24', '#2cc8dc', '#f072b4', '#2fae5b', '#dfe6ee', '#96694a', '#a8d62c', '#66788c']
DARK = ['#8f2328', '#1f429a', '#9a7408', '#572a9c', '#93430b', '#0f6d7c', '#94346b', '#13602f', '#7f8c9a', '#523522', '#5b7a0c', '#333f4d']


def robot(suit=0, face=None, glow='#a8f8ff', hands=True, visor='#0b1420', dead=False, **kw):
    """The same people who walk the station, in the round."""
    g = group('robot', **kw)
    m, d, k = vinyl(SUITS[suit]), vinyl(DARK[suit]), mat('#28333f', rough=0.45, coat=0.2)
    for s in (-1, 1):
        rod(d, 0.15, 0.34, parent=g, loc=(s * 0.20, 0, 0.30), round=0.05)
        box(k, (0.36, 0.46, 0.22), 0.10, parent=g, loc=(s * 0.21, -0.05, 0.12))
    box(m, (0.88, 0.62, 0.72), 0.24, parent=g, loc=(0, 0, 0.74))
    tape = mat('#fff6cf', rough=0.5, glow=0.12)
    box(tape, (0.895, 0.635, 0.085), 0.04, parent=g, loc=(0, 0, 0.60))
    for s in (-1, 1):
        box(tape, (0.085, 0.05, 0.42), 0.02, parent=g, loc=(s * 0.23, -0.30, 0.82))
    head = group('head', loc=(0, 0, 1.52), parent=g)
    box(m, (1.22, 1.0, 0.98), 0.42, parent=head)
    box(k, (0.94, 0.30, 0.68), 0.14, parent=head, loc=(0, -0.42, -0.02))
    box(mat(visor, rough=0.06, coat=1.0), (0.84, 0.16, 0.58), 0.075, parent=head, loc=(0, -0.53, -0.02))
    for s in (-1, 1):
        rod(k, 0.20, 0.16, parent=head, loc=(s * 0.64, 0, 0), rot=(0, PI / 2, 0), round=0.06)
    tube(steel(), [(-0.42, 0, 0.42), (-0.48, 0, 0.62), (-0.50, 0, 0.80)], 0.028, parent=head)
    ball(mat(SUITS[suit], rough=0.3, glow=0.4), 0.085, parent=head, loc=(-0.50, 0, 0.84))
    e = group('face', loc=(0, -0.615, -0.02), parent=head)
    lit = mat('#ff5c5c' if dead else glow, rough=0.4, glow=2.6)
    f = 'x' if dead else (suit % 6 if face is None else face)
    for s in (-1, 1):
        x = s * 0.18
        if f == 0:
            box(lit, (0.115, 0.03, 0.28), 0.014, parent=e, loc=(x, 0, 0))
        elif f == 1:
            rod(lit, 0.10, 0.03, parent=e, loc=(x, 0, 0), rot=(PI / 2, 0, 0))
        elif f == 2 and s == 1:
            box(lit, (0.56, 0.03, 0.13), 0.014, parent=e)
        elif f == 3:
            tube(lit, [(x - 0.11, 0, -0.04), (x, 0, 0.09), (x + 0.11, 0, -0.04)], 0.04, parent=e)
        elif f == 4:
            tube(lit, [(x + s * 0.10, 0, 0.09), (x - s * 0.06, 0, -0.06)], 0.042, parent=e)
        elif f == 5:
            box(lit, (0.19, 0.03, 0.19), 0.014, parent=e, loc=(x, 0, 0))
        elif f == 'x':
            for t in (-1, 1):
                tube(lit, [(x - 0.08, 0, t * 0.08), (x + 0.08, 0, -t * 0.08)], 0.032, parent=e)
    left = right = None
    if hands:
        for s in (-1, 1):
            ball(m, 0.17, parent=g, loc=(s * 0.52, -0.02, 0.76), scale=(0.85, 1, 1.45), rot=(0, s * -0.35, 0))
            h = group('hand', loc=(s * 0.64, -0.12, 0.50), parent=g)
            ball(k, 0.145, parent=h)
            if s < 0:
                left = h
            else:
                right = h
    return g, head, left, right
