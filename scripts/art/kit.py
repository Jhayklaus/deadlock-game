"""Shapes, materials and lights shared by every render.

Everything is built from code, so a character can be changed and the whole cast
rendered again. Runs on Blender's Python module: `pip install bpy`.
"""
import math
import bpy
import bmesh
from mathutils import Vector

TAU = math.tau


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def rgb(h):
    """'#rrggbb' as the linear colour Blender wants."""
    h = h.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1)


_mats = {}


def mat(colour, rough=0.38, coat=0.35, metal=0.0, glow=0.0, clear=0.0, sss=0.0):
    key = (colour, rough, coat, metal, glow, clear, sss)
    m = _mats.get(key)
    try:
        if m and m.name:
            return m
    except ReferenceError:
        pass
    m = bpy.data.materials.new(str(key))
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = rgb(colour)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat
    p.inputs['Coat Roughness'].default_value = 0.12
    if sss:
        p.inputs['Subsurface Weight'].default_value = sss
        p.inputs['Subsurface Radius'].default_value = (0.2, 0.12, 0.08)
    if clear:
        p.inputs['Transmission Weight'].default_value = clear
        p.inputs['IOR'].default_value = 1.3
    if glow:
        p.inputs['Emission Color'].default_value = rgb(colour)
        p.inputs['Emission Strength'].default_value = glow
    _mats[key] = m
    return m


VINYL = dict(rough=0.34, coat=0.5, sss=0.06)
CLOTH = dict(rough=0.85, coat=0.0)
BRASS = dict(rough=0.22, coat=0.2, metal=1.0)
STEEL = dict(rough=0.28, coat=0.0, metal=1.0)


def _add(mesh, name, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler, o.scale = loc, rot, scale
    if parent:
        o.parent = parent
    if material:
        o.data.materials.append(material)
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    return o


def group(name='group', loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, parent=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    if parent:
        o.parent = parent
    return o


def subsurf(o, n=2):
    m = o.modifiers.new('s', 'SUBSURF')
    m.levels = m.render_levels = n
    return o


def bevel(o, w=0.03, seg=4):
    m = o.modifiers.new('b', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit = w, seg, 'ANGLE', math.radians(35)
    m.harden_normals = False
    return o


def lathe(profile, material, steps=96, smooth_profile=True, **kw):
    """Spins [(radius, height), …] round the upright axis."""
    pts = catmull(profile) if smooth_profile else profile
    bm = bmesh.new()
    rings = []
    for r, z in pts:
        if r < 1e-5:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(TAU * i / steps), r * math.sin(TAU * i / steps), z)) for i in range(steps)])
    for a, b in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                bm.faces.new((a[0], b[i], b[j]))
            elif len(b) == 1:
                bm.faces.new((a[i], a[j], b[0]))
            else:
                bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('lathe')
    bm.to_mesh(me)
    bm.free()
    return _add(me, 'lathe', material, **kw)


def catmull(p, n=8):
    out = []
    for i in range(len(p) - 1):
        a, b, c, d = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, len(p) - 1)]
        for k in range(n):
            t = k / n
            out.append(tuple(max(0, v) if q == 0 else v for q, v in enumerate(
                0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t
                       + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3) for q in (0, 1))))
    out.append(tuple(p[-1]))
    return out


def ball(material, r=1.0, above=None, **kw):
    """`above` keeps only the cap over that height, from -1 to 1, as a shell."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=48, radius=r)
    if above is not None:
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < above * r - 1e-6], context='VERTS')
    me = bpy.data.meshes.new('ball')
    bm.to_mesh(me)
    bm.free()
    o = _add(me, 'ball', material, **kw)
    if above is not None:
        m = o.modifiers.new('t', 'SOLIDIFY')
        m.thickness, m.offset = r * 0.09, 1
    return o


def box(material, size=(1, 1, 1), round=0.06, **kw):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    me = bpy.data.meshes.new('box')
    bm.to_mesh(me)
    bm.free()
    return bevel(_add(me, 'box', material, **kw), min(round, min(size) * 0.49), 6)


def rod(material, r=0.05, h=1.0, r2=None, round=0.0, steps=48, **kw):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=steps, radius1=r, radius2=r if r2 is None else r2, depth=h)
    me = bpy.data.meshes.new('rod')
    bm.to_mesh(me)
    bm.free()
    o = _add(me, 'rod', material, **kw)
    return bevel(o, round or min(r, h) * 0.12, 4)


def ring(material, R=1.0, r=0.1, arc=TAU, **kw):
    """A torus, or part of one with rounded ends."""
    n, m = 96, 24
    full = arc >= TAU - 1e-6
    bm = bmesh.new()
    rows = []
    for i in range(n if full else n + 1):
        a = arc * i / n
        rows.append([bm.verts.new(((R + r * math.cos(TAU * j / m)) * math.cos(a), (R + r * math.cos(TAU * j / m)) * math.sin(a), r * math.sin(TAU * j / m))) for j in range(m)])
    for i in range(n):
        a, b = rows[i], rows[(i + 1) % len(rows)]
        for j in range(m):
            bm.faces.new((a[j], b[j], b[(j + 1) % m], a[(j + 1) % m]))
    me = bpy.data.meshes.new('ring')
    bm.to_mesh(me)
    bm.free()
    o = _add(me, 'ring', material, **kw)
    if not full:
        for a in (0, arc):
            ball(material, r, parent=o, loc=(R * math.cos(a), R * math.sin(a), 0))
    return o


def tube(material, pts, r=0.05, cyclic=False, taper=None, **kw):
    """A bent wire through some points."""
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = '3D', r, 8, 16
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(pts) - 1)
    for i, (bp, p) in enumerate(zip(sp.bezier_points, pts)):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
        bp.radius = taper[i] if taper else 1
    sp.use_cyclic_u = cyclic
    o = bpy.data.objects.new('tube', cu)
    bpy.context.scene.collection.objects.link(o)
    for k, v in (('loc', 'location'), ('rot', 'rotation_euler'), ('scale', 'scale')):
        if k in kw:
            setattr(o, v, kw[k])
    if kw.get('parent'):
        o.parent = kw['parent']
    cu.materials.append(material)
    return o


def slab(material, outline, depth=0.1, round=0.02, holes=(), **kw):
    """A flat shape with some thickness. Drawn in x and z, facing the camera."""
    cu = bpy.data.curves.new('slab', 'CURVE')
    cu.dimensions, cu.fill_mode, cu.extrude, cu.bevel_depth, cu.bevel_resolution = '2D', 'BOTH', max(0.001, depth / 2 - round), round, 4
    for pts in (outline, *holes):
        sp = cu.splines.new('POLY')
        sp.points.add(len(pts) - 1)
        for q, p in zip(sp.points, pts):
            q.co = (p[0], p[1], 0, 1)
        sp.use_cyclic_u = True
    o = bpy.data.objects.new('slab', cu)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.scale = kw.get('loc', (0, 0, 0)), kw.get('scale', (1, 1, 1))
    r = kw.get('rot', (0, 0, 0))
    o.rotation_euler = (r[0] + math.pi / 2, r[1], r[2])
    if kw.get('parent'):
        o.parent = kw['parent']
    cu.materials.append(material)
    return o


def words(material, text, font, size=1.0, depth=0.2, round=0.03, align='CENTER', spacing=1.0, **kw):
    cu = bpy.data.curves.new('words', 'FONT')
    cu.body, cu.size, cu.extrude, cu.bevel_depth, cu.bevel_resolution = text, size, depth / 2, round, 5
    cu.font = bpy.data.fonts.load(font, check_existing=True)
    cu.align_x, cu.align_y, cu.space_character = align, 'CENTER', spacing
    o = bpy.data.objects.new('words', cu)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.scale = kw.get('loc', (0, 0, 0)), kw.get('scale', (1, 1, 1))
    r = kw.get('rot', (0, 0, 0))
    o.rotation_euler = (r[0] + math.pi / 2, r[1], r[2])
    if kw.get('parent'):
        o.parent = kw['parent']
    for m in (material if isinstance(material, (list, tuple)) else [material]):
        cu.materials.append(m)
    return o


# ── Light, camera, picture ──────────────────────────────────────────────────

def light(kind, loc, target, power, size=1.0, colour='#ffffff', spread=None):
    d = bpy.data.lights.new('l', kind)
    d.energy, d.color = power, rgb(colour)[:3]
    if kind == 'AREA':
        d.shape, d.size = 'DISK', size
        if spread:
            d.spread = math.radians(spread)
    else:
        d.shadow_soft_size = size
        if kind == 'SPOT':
            d.spot_size, d.spot_blend = math.radians(spread or 45), 0.4
    o = bpy.data.objects.new('l', d)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


def studio(rim='#ffffff', key=900, fill=260, rim_power=900, at=(0, 0, 1.2), world=0.35):
    """A big soft key from the left, a fill, and a coloured light from behind."""
    light('AREA', (-4.2, -4.6, 6.2), at, key, 3.4, '#fff3e4')
    light('AREA', (5.2, -4.2, 2.6), at, fill, 4.5, '#dfe8ff')
    light('AREA', (3.4, 4.4, 4.2), at, rim_power, 2.6, rim)
    light('AREA', (-4.4, 3.8, 2.6), at, rim_power * 0.6, 2.2, rim)
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.85, 1, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = world
    bpy.context.scene.world = w


def floor():
    """Nothing but the shadow that falls on it."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30)
    me = bpy.data.meshes.new('floor')
    bm.to_mesh(me)
    bm.free()
    o = _add(me, 'floor', mat('#808080', rough=1, coat=0), smooth=False)
    o.is_shadow_catcher = True
    return o


def camera(loc, target, lens=70, ortho=None):
    c = bpy.data.cameras.new('c')
    c.lens = lens
    if ortho:
        c.type, c.ortho_scale = 'ORTHO', ortho
    o = bpy.data.objects.new('c', c)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = o
    return o


def shoot(path, w=512, h=512, samples=64, exposure=0.0):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device, s.cycles.samples, s.cycles.use_denoising = 'CPU', samples, True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling, s.cycles.adaptive_threshold = True, 0.02
    s.cycles.max_bounces, s.cycles.transparent_max_bounces = 6, 8
    s.render.film_transparent = True
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.render.image_settings.file_format, s.render.image_settings.color_mode = 'PNG', 'RGBA'
    # Keeps a red toy red. Filmic curves wash the colour out of the highlights.
    s.view_settings.view_transform = 'Khronos PBR Neutral'
    s.view_settings.exposure = exposure
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
