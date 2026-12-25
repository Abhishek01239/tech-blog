"""Renders Nexivo's original 3D game artwork with Blender (Cycles).

    uv venv v --python 3.13 && uv pip install --python v/bin/python bpy pillow
    v/bin/python tools/art.py OUT [--draft] [name ...]

Names are <game>:wide, <game>:tall, <game>:cut or portal. Everything is modelled
in this file, so no outside models, textures or images are used.
"""
import math, os, random, sys
import bpy
from mathutils import Vector
from PIL import Image, ImageChops, ImageFilter

T = math.tau
VIOLET, CYAN, PINK, LIME, GOLD, CORAL, ORANGE, WHITE, INK = '#8b5cf6', '#06d6f0', '#ff4d8d', '#a8ff3e', '#ffc23d', '#ff5566', '#ff7a1a', '#f4f2ff', '#12152a'


# ---------------------------------------------------------------- helpers
def lin(h, a=1):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c], a)


def mat(color, rough=.28, metal=0, emit=0, glass=0, coat=.6):
    key = f'{color}{rough}{metal}{emit}{glass}{coat}'
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    m = bpy.data.materials.new(key); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = lin(color); b['Roughness'].default_value = rough; b['Metallic'].default_value = metal
    b['Coat Weight'].default_value = coat; b['Coat Roughness'].default_value = .08
    b['Transmission Weight'].default_value = glass
    if emit:
        b['Emission Color'].default_value = lin(color); b['Emission Strength'].default_value = emit
    return m


def done(o, m, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, parent=None):
    o.location, o.rotation_euler, o.scale = loc, rot, (scale,) * 3 if isinstance(scale, (int, float)) else scale
    if m:
        o.data.materials.append(m)
    if smooth and o.type == 'MESH':
        o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    o.parent = parent
    return o


def obj(data, name='o'):
    o = bpy.data.objects.new(name, data); bpy.context.collection.objects.link(o); return o


def group(loc=(0, 0, 0), rot=(0, 0, 0), scale=1, parent=None):
    o = obj(None, 'g'); o.location, o.rotation_euler, o.scale, o.parent = loc, rot, (scale,) * 3, parent; return o


def bevel(o, w, seg=5):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = .5
    o.modifiers.new('n', 'WEIGHTED_NORMAL'); return o


def box(m, size, loc=(0, 0, 0), rot=(0, 0, 0), r=.08, parent=None):
    x, y, z = [s / 2 for s in size]
    v = [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    me = bpy.data.meshes.new('box'); me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    return done(bevel(obj(me), min(r, min(size) * .49)), m, loc, rot, parent=parent)


def prism(m, pts, depth, loc=(0, 0, 0), rot=(0, 0, 0), r=.04, scale=1, parent=None):
    """Extrudes a 2D outline (counter-clockwise) along Z, centred."""
    n = len(pts); v = [(x, y, -depth / 2) for x, y in pts] + [(x, y, depth / 2) for x, y in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    me = bpy.data.meshes.new('prism'); me.from_pydata(v, [], f)
    o = obj(me); return done(bevel(o, r, 4) if r else o, m, loc, rot, scale, parent=parent)


def ball(m, r, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32); return done(bpy.context.object, m, loc, rot, [r * s for s in scale], parent=parent)


def cyl(m, r, h, loc=(0, 0, 0), rot=(0, 0, 0), b=.03, r2=None, parent=None):
    bpy.ops.mesh.primitive_cone_add(vertices=72, radius1=r, radius2=r if r2 is None else r2, depth=h)
    o = bpy.context.object; return done(bevel(o, b, 4) if b else o, m, loc, rot, parent=parent)


def torus(m, R, r, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), parent=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=96, minor_segments=20); return done(bpy.context.object, m, loc, rot, scale, parent=parent)


def tube(m, pts, r, closed=False, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True, radii=None, parent=None):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 8; c.use_fill_caps = True; c.resolution_u = 16
    s = c.splines.new('NURBS' if smooth else 'POLY'); s.points.add(len(pts) - 1)
    for i, (q, p) in enumerate(zip(s.points, pts)):
        q.co = (*p, 1); q.radius = radii[i] if radii else 1
    s.use_cyclic_u = closed
    if smooth:
        s.order_u = 4; s.use_endpoint_u = not closed
    return done(obj(c), m, loc, rot, parent=parent)


def squircle(a, b, n=4.2, k=96):
    f = lambda t, s: math.copysign(abs(t) ** (2 / n), t) * s  # noqa: E731
    return [(f(math.cos(i / k * T), a), f(math.sin(i / k * T), b)) for i in range(k)]


def star(R, r, n=5):
    return [((R if i % 2 == 0 else r) * math.sin(i * math.pi / n), (R if i % 2 == 0 else r) * math.cos(i * math.pi / n)) for i in range(2 * n)][::-1]


def crystal(m, loc, s=1, rot=(0, 0, 0), parent=None):
    a = [(math.cos(i / 6 * T) * .3, math.sin(i / 6 * T) * .3) for i in range(6)]
    v = [(x, y, .22) for x, y in a] + [(0, 0, .62), (0, 0, -.55)]
    f = [(i, (i + 1) % 6, 6) for i in range(6)] + [((i + 1) % 6, i, 7) for i in range(6)]
    me = bpy.data.meshes.new('c'); me.from_pydata(v, [], f); return done(bevel(obj(me), .015, 2), m, loc, rot, s, smooth=False, parent=parent)


# ---------------------------------------------------------------- games: (accent one, accent two, hero(), set())
def snake():
    g = group(); green, dark = mat('#3ddc4a', .22), mat('#0c7a3e', .3)
    pts = [(-1.75, .55, .3), (-1.5, .95, .3), (-.9, 1.0, .3), (-.45, .4, .3), (-.75, -.3, .3), (-1.1, -.95, .3), (-.45, -1.35, .3), (.35, -1.1, .32), (.55, -.35, .36), (.45, .35, .7), (.5, .5, 1.3), (.62, .1, 1.72)]
    tube(green, pts, .34, radii=[.25, .6, .9, 1, 1, 1, 1, 1, 1, .98, .95, .95], parent=g)
    h = group((.68, -.2, 1.86), (.12, 0, .22), parent=g)
    ball(green, .52, scale=(1, 1.16, .84), parent=h)
    for s in (-1, 1):
        ball(mat(WHITE, .1), .2, (s * .27, -.26, .32), parent=h); ball(mat('#0a0a18', .05), .115, (s * .29, -.4, .36), parent=h); ball(mat(WHITE, .1, emit=3), .035, (s * .25, -.49, .43), parent=h)
        ball(dark, .035, (s * .12, -.59, .06), parent=h)
    tube(mat(PINK, .3, emit=.6), [(0, -.5, -.1), (0, -.75, -.12), (0, -.9, -.06)], .035, parent=h)
    for s in (-1, 1): tube(mat(PINK, .3, emit=.6), [(0, -.88, -.07), (s * .06, -.98, -.03), (s * .11, -1.05, .02)], .03, parent=h)
    for x, y, z, r in ((-1.1, 1.02, .58, .12), (-.45, .45, .62, .13), (-.8, -.35, .62, .13), (-.75, -1.25, .6, .13), (.1, -1.2, .63, .13), (.56, -.5, .66, .12)): ball(mat(LIME, .3, emit=.5), r, (x, y, z), scale=(1, 1, .35), parent=g)
    return g


def snake_set():
    for i in range(8):
        for j in range(8): box(mat('#1b2f3c' if (i + j) % 2 else '#142332', .25), (.52, .52, .1), (-1.89 + i * .54, -1.89 + j * .54, .02), r=.04)
    for p in ((1.45, -1.35, .38), (1.5, 1.3, .38)):
        ball(mat(CORAL, .15, emit=.7), .3, p); tube(mat('#3ddc4a'), [(p[0], p[1], p[2] + .25), (p[0] + .03, p[1], p[2] + .42), (p[0] + .14, p[1], p[2] + .52)], .03)
    ball(mat(GOLD, .2, emit=2.5), .16, (-1.7, -1.5, .3)); torus(mat(GOLD, .2, emit=4), .32, .02, (-1.7, -1.5, .3), (1.1, .2, 0))


def cube(c, x, y, z, parent=None, s=.8):
    box(mat(c, .2, emit=.12), (s * .97,) * 3, (x * s, y * s, z * s), r=.11, parent=parent); box(mat(c, .15, emit=.9), (s * .5, s * .5, .03), (x * s, y * s, z * s + s * .49), r=.012, parent=parent)


def blocks():
    g = group()
    for c, cells in ((VIOLET, ((-1, 0, .5), (0, 0, .5), (0, 0, 1.5))), (CYAN, ((1, 0, .5), (1, -1, .5), (1, 0, 1.5))), (PINK, ((-1, -1, .5), (0, -1, .5)))):
        for x, y, z in cells: cube(c, x, y, z, g)
    k = group((.1, -.1, 2.75), (.28, -.32, .35), parent=g)
    for x, y, z in ((-1, 0, 0), (0, 0, 0), (0, 0, 1), (1, 0, 0)): cube(GOLD, x, y, z, k, .74)
    return g


def blocks_set():
    for i in range(5):
        for j in range(5): box(mat('#20264a', .3), (.76, .76, .08), (-1.6 + i * .8, -1.6 + j * .8, .02), r=.05)
    for c, x, y in ((LIME, -2, -1), (LIME, -2, 0), (CORAL, 2, 1), (CORAL, 1, 1), (LIME, -2, 1), (CYAN, 2, -2), (VIOLET, -1, 2), (VIOLET, 0, 2)): cube(c, x, y, .5)


def ship():
    g = group((.25, .1, 1.75), (-.34, .42, -.95)); hull, blue, dark = mat('#eceaff', .22, .1), mat(CYAN, .2, emit=.25), mat('#262b52', .3, .4)
    ball(hull, 1, (0, 0, 0), (.5, 1.65, .4), parent=g); ball(dark, 1, (0, .2, -.08), (.6, 1.1, .34), parent=g)
    ball(mat('#10e0ff', .03, emit=.55), 1, (0, -.45, .23), (.28, .62, .27), parent=g)
    for s in (-1, 1):
        prism(hull, [(s * x, y) for x, y in ((.3, -.35), (1.75, .85), (1.8, 1.2), (.35, .95))][::s], .13, r=.06, parent=g)
        prism(mat(PINK, .2, emit=1.2), [(s * x, y) for x, y in ((1.15, .36), (1.75, .85), (1.8, 1.2), (1.35, 1.12))][::s], .16, r=.05, parent=g)
        cyl(dark, .17, 1.2, (s * .95, .5, 0), (math.pi / 2, 0, 0), parent=g); cyl(mat(CYAN, .2, emit=9), .05, .16, (s * .95, -.16, 0), (math.pi / 2, 0, 0), parent=g)
        prism(blue, [(.45, .2), (1.5, .25), (1.85, 1.05), (1.4, 1.0)], .1, (s * .34, 0, .05), (math.pi / 2, 0, math.pi / 2 + s * .02), r=.03, parent=g)
        cyl(dark, .24, .5, (s * .3, 1.35, 0), (math.pi / 2, 0, 0), parent=g); cyl(mat('#ff9a3d', .3, emit=14), .17, .06, (s * .3, 1.62, 0), (math.pi / 2, 0, 0), parent=g)
        cyl(mat('#ff6a2b', .4, emit=6), .15, .9, (s * .3, 2.05, 0), (-math.pi / 2, 0, 0), r2=.01, b=0, parent=g)
    return g


def invader(loc, c, s=1, rot=(0, 0, 0)):
    g = group(loc, rot, s); m = mat(c, .22, emit=.25)
    ball(m, .5, scale=(1, .8, .8), parent=g); ball(mat(WHITE, .1), .24, (0, -.32, .06), parent=g); ball(mat('#0a0a18', .05), .13, (0, -.5, .06), parent=g)
    for i in (-1, 1):
        cyl(m, .13, .6, (i * .42, 0, .4), (0, i * .6, 0), r2=.02, b=.01, parent=g); cyl(m, .12, .45, (i * .3, 0, -.45), (math.pi, -i * .4, 0), r2=.02, b=.01, parent=g)


def ship_set():
    for x, y, r in ((-1.2, .9, .5), (1.1, -1.2, .35), (1.3, 1.1, .6), (-1.4, -1.1, .3)): torus(mat('#363f73', .5), r, .06, (x, y, .03), scale=(1, 1, .6))
    invader((-3.0, -.9, 3.2), GOLD, .95, (0, .2, .5)); invader((-2.6, -2.2, 1.55), CYAN, .75, (0, -.2, .4)); invader((1.5, 2.2, 3.1), CORAL, .75, (0, .1, .2))
    ball(mat('#6d3bd8', .5), 1.5, (3.4, 6, 3.4)); torus(mat(PINK, .4, emit=1.2), 2.3, .07, (3.4, 6, 3.4), (1.2, .3, 0))
    for d in (0, .9):
        for y in (-.75, .75): tube(mat(LIME, .3, emit=7), [(-1.55 - d, -1.0 - d * .7 + y * .8, 2.25 + d * .42 + y * .5), (-2.0 - d, -1.32 - d * .7 + y * .8, 2.45 + d * .42 + y * .5)], .05, smooth=False)


def card(parent, loc, rot, sym, c, back=False, s=1):
    g = group(loc, rot, s, parent); face = [(x, y) for x, y in squircle(.72, .98, 7)]
    prism(mat('#5a35d6' if back else '#f7f5ff', .25), face, .1, r=.03, parent=g)
    if back:
        tube(mat(CYAN, .2, emit=2.2), [(x * .82, y * .86, .06) for x, y in face], .018, True, parent=g); prism(mat(CYAN, .2, emit=1.5), [(-.18, -.28), (.32, 0), (-.18, .28)], .06, (0, 0, .07), r=.02, parent=g)
        return
    m = mat(c, .2, emit=.35)
    if sym == 'star': prism(m, star(.5, .23), .14, (0, 0, .1), r=.04, parent=g)
    if sym == 'bolt': prism(m, [(.12, .55), (-.33, -.08), (-.04, -.08), (-.14, -.55), (.33, .1), (.04, .1)], .14, (0, 0, .1), r=.03, parent=g)
    if sym == 'heart':
        prism(m, [(.032 * 16 * math.sin(i / 48 * T) ** 3 * .95, .032 * (13 * math.cos(i / 48 * T) - 5 * math.cos(2 * i / 48 * T) - 2 * math.cos(3 * i / 48 * T) - math.cos(4 * i / 48 * T))) for i in range(48)][::-1], .14, (0, .03, .1), r=.04, parent=g)


def cards():
    g = group((0, 0, 1.55)); r = math.pi / 2
    card(g, (-.95, .1, 0), (r - .12, .2, -.1), 'star', GOLD, s=1.12); card(g, (.8, -.25, .1), (r - .12, -.16, .45), 'star', GOLD, s=1.12)
    card(g, (.0, .8, .75), (r - .2, .06, .15), '', '', True, .95); return g


def cards_set():
    r = math.pi / 2
    for i in range(5):
        for j in range(4): box(mat('#2a1f5c', .3), (.72, .95, .06), (-1.6 + i * .8, -1.58 + j * 1.05, .02), r=.05)
    card(None, (-2.35, 1.2, 1.9), (r, -.35, -.25), 'heart', PINK, s=.8); card(None, (2.25, 1.3, 2.5), (r, .4, .3), 'bolt', CYAN, s=.8)
    card(None, (-1.2, -1.6, .1), (0, 0, .2), '', '', True, .5); card(None, (1.5, -1.6, .1), (0, 0, -.3), '', '', True, .5)


def car():
    g = group((0, 0, .1)); body, dark, glass = mat('#ff6a1f', .16, .25), mat('#14172c', .35, .3), mat('#0b1030', .04, .2)
    side = [(-2.05, .34), (-2.1, .55), (-1.75, .74), (-.8, .86), (1.2, .94), (1.98, .98), (2.08, .8), (2.02, .34)]
    prism(body, side[::-1], 1.72, rot=(math.pi / 2, 0, 0), r=.13, parent=g)
    prism(glass, [(-.95, .82), (-.2, 1.34), (.72, 1.36), (1.5, .9)][::-1], 1.32, rot=(math.pi / 2, 0, 0), r=.13, parent=g)
    prism(body, [(-.12, 1.3), (-.02, 1.42), (.62, 1.43), (.78, 1.3)][::-1], 1.12, rot=(math.pi / 2, 0, 0), r=.05, parent=g)
    box(dark, (4.05, 1.62, .2), (0, 0, .32), r=.08, parent=g)
    for s in (-1, 1):
        for x in (-1.28, 1.28):
            cyl(mat('#0a0b16', .6), .43, .34, (x, s * .8, .42), (math.pi / 2, 0, 0), b=.07, parent=g); torus(mat(CYAN, .2, emit=7), .27, .028, (x, s * .975, .42), (math.pi / 2, 0, 0), parent=g)
            for k in range(5): box(mat('#c9cff0', .2, .8), (.05, .04, .23), (x + .12 * math.sin(k / 5 * T), s * .965, .42 + .12 * math.cos(k / 5 * T)), (0, k / 5 * T, 0), r=.01, parent=g)
        box(mat(CYAN, .2, emit=5), (2.9, .03, .035), (0, s * .87, .6), r=.01, parent=g); box(mat('#fff3d6', .1, emit=14), (.05, .42, .075), (-1.96, s * .52, .62), (0, .3, 0), r=.02, parent=g)
        box(dark, (.08, .06, .34), (1.7, s * .55, 1.08), r=.02, parent=g)
    box(dark, (.05, 1.0, .16), (-2.06, 0, .47), r=.02, parent=g); box(mat(PINK, .2, emit=9), (.05, 1.5, .06), (2.05, 0, .78), r=.02, parent=g); box(body, (.5, 1.7, .07), (1.78, 0, 1.27), (0, -.12, 0), r=.03, parent=g)
    for s in (-.3, .3): box(mat(WHITE, .3), (1.05, .17, .02), (-1.3, s, .81), (0, -.115, 0), r=.008, parent=g)
    return g


def car_set():
    box(mat('#1a1d33', .35), (4.7, 2.7, .1), (0, 0, .03), r=.03)
    for s in (-1, 1):
        box(mat(CYAN, .2, emit=6), (4.7, .07, .07), (0, s * 1.4, .1), r=.02)
        for x in (-1.7, 0, 1.7): cyl(mat('#23284a'), .05, .7, (x, s * 1.95, .4), b=.01); ball(mat(PINK, .2, emit=6), .12, (x, s * 1.95, .8))
    ball(mat('#ff8a2b', .5, emit=1.6), 1.7, (3.6, 6.5, 3.0))
    for i, (y, z) in enumerate(((-1.1, 1.2), (.9, 1.75), (-.9, .5), (1.15, .8), (.1, 2.1))): tube(mat([CYAN, PINK, VIOLET][i % 3], .3, emit=6), [(2.6, y, z), (4.4 + i * .3, y, z)], .025, smooth=False)


def lantern():
    g = group((0, 0, -.12)); brass, dark = mat('#ffb02e', .2, .75), mat('#1a1530', .1)
    cyl(brass, .74, .22, (0, 0, .5), b=.07, parent=g); cyl(mat('#ffcf5e', .25, emit=2.0), .6, 1.15, (0, 0, 1.1), b=.12, parent=g); cyl(brass, .76, .2, (0, 0, 1.72), b=.07, parent=g); cyl(brass, .6, .42, (0, 0, 2.0), b=.05, r2=.2, parent=g)
    torus(brass, .36, .055, (0, 0, 2.42), (math.pi / 2, 0, .5), parent=g)
    for i in range(4):
        a = i / 4 * T - .315; tube(brass, [(.64 * math.cos(a), .64 * math.sin(a), .55), (.68 * math.cos(a), .68 * math.sin(a), 1.7)], .045, smooth=False, parent=g)
    f = group((0, 0, 1.15), (0, 0, .47), parent=g)
    for s in (-1, 1):
        ball(dark, .115, (s * .21, -.6, .08), (1, .5, 1.45), parent=f); ball(mat(WHITE, .1, emit=3), .035, (s * .21 - .03, -.655, .15), parent=f); ball(mat(PINK, .4, emit=.4), .07, (s * .38, -.52, -.14), (1.3, .4, .7), rot=(0, 0, s * .6), parent=f)
        ball(brass, .2, (s * .32, -.12, -.93), (1, 1.35, .6), parent=f)
    tube(dark, [(-.09, -.625, -.1), (0, -.64, -.17), (.09, -.625, -.1)], .022, parent=f); return g


def lantern_set():
    a, b = mat('#1f6b67', .5), mat('#2b8a7d', .45)
    for i, (x, y, z) in enumerate(((-2, 2, 1.2), (-1.2, 2, 1.7), (-.4, 2, 1.3), (.4, 2, 1.8), (1.2, 2, 1.4), (2, 2, 1.9), (2, 1.2, 1.3), (2, .4, 1.6), (-2, 1.2, 1.6), (-2, .4, 1.0), (-2, -.4, 1.3), (-2, -2, .7), (2, -1.6, .6), (-1.2, -2, .5))): box(a if i % 2 else b, (.77, .77, z), (x, y, z / 2 + .02), r=.12)
    for x, y, s in ((-1.05, -.9, .85), (1.35, -.75, 1), (1.05, .95, .7)): crystal(mat('#35e6ff', .05, emit=1.8, coat=1), (x, y, .65 * s + .1), s, (.1, .12, .3))


def discs(cells, four, parent):
    for (x, z), c in cells.items(): cyl(mat(c, .2, emit=1.0 if (x, z) in four else .12), .3, .16, (x * .74 - 1.48, 0, z * .74 + .52), (math.pi / 2, 0, 0), b=.04, parent=parent); torus(mat(c, .2, emit=2.4 if (x, z) in four else .2), .18, .02, (x * .74 - 1.48, -.085, z * .74 + .52), (math.pi / 2, 0, 0), parent=parent)


def duel():
    g = group((0, 0, .05), (0, 0, .22)); blue = mat('#3b4ff0', .2, emit=.06)
    b = prism(blue, [(x, y) for x, y in squircle(2.0, 1.62, 9)], .34, (0, 0, 1.63), (math.pi / 2, 0, 0), r=.05, parent=g)
    import bmesh
    me = bpy.data.meshes.new('cut'); bm = bmesh.new()
    for x in range(5):
        for z in range(4): bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=.29, radius2=.29, depth=2, matrix=__import__('mathutils').Matrix.Translation((x * .74 - 1.48, z * .74 - 1.11, 0)))
    bm.to_mesh(me); c = obj(me); c.parent = b; c.hide_render = True
    k = b.modifiers.new('x', 'BOOLEAN'); k.object = c; k.operation = 'DIFFERENCE'; k.solver = 'EXACT'; b.modifiers.move(len(b.modifiers) - 1, 0)
    A, B = LIME, CORAL
    discs({(0, 0): A, (1, 0): B, (2, 0): B, (3, 0): A, (4, 0): B, (1, 1): A, (2, 1): A, (3, 1): B, (0, 1): B, (2, 2): A, (3, 2): B, (3, 3): A, (1, 2): B}, {(0, 0), (1, 1), (2, 2), (3, 3)}, g)
    for s in (-1, 1): box(mat('#2734b8', .25), (.3, 1.1, .3), (s * 1.75, 0, .1), r=.1, parent=g)
    cyl(mat(CORAL, .2, emit=.3), .32, .17, (1.48, 0, 3.85), (math.pi / 2, .2, 0), b=.04, parent=g); return g


def duel_set():
    for i, (x, y, c) in enumerate(((-1.6, -1.5, LIME), (-1.45, -1.55, LIME), (1.5, -1.6, CORAL), (1.6, -1.5, CORAL), (1.52, -1.55, CORAL))): cyl(mat(c, .2, emit=.15), .36, .17, (x, y, .13 + .18 * (i if i < 2 else i - 2)), b=.04)
    ball(mat(LIME, .2, emit=3), .13, (-2.3, .5, 2.6)); ball(mat(CORAL, .2, emit=3), .16, (2.4, .4, 2.4))


def basketball(m, r, loc, rot, parent=None):
    g = group(loc, rot, r, parent); ball(m, 1, parent=g); k = mat('#1c0f12', .6)
    for q in ((0, 0, 0), (math.pi / 2, 0, 0), (0, math.pi / 2, 0)): torus(k, 1.0, .022, rot=q, parent=g)
    for s in (-1, 1): torus(k, .8, .022, (0, 0, s * .6), parent=g)
    return g


def hoop():
    g = group((0, 0, .1)); rim = mat('#ff5a1f', .2, emit=2.2)
    b = [(x, y) for x, y in squircle(1.5, 1.0, 8)]
    prism(mat('#26408a', .12, .1), b, .12, (0, .95, 2.75), (math.pi / 2, 0, 0), r=.03, parent=g); tube(mat(LIME, .2, emit=5), [(x, .88, y + 2.75) for x, y in b], .035, True, parent=g)
    tube(mat(WHITE, .2, emit=2.5), [(x * .33, .87, y * .34 + 2.55) for x, y in b], .03, True, parent=g)
    torus(rim, .62, .055, (0, .16, 2.1), parent=g); box(rim, (.3, .22, .1), (0, .82, 2.1), r=.03, parent=g)
    n = mat('#e9ecff', .5)
    for i in range(12):
        for d in (-1, 1):
            tube(n, [(math.cos(i / 12 * T + d * h * .28) * (.6 - .22 * min(1, h * .8)), .16 + math.sin(i / 12 * T + d * h * .28) * (.6 - .22 * min(1, h * .8)), 2.08 - h * .42) for h in (0, .66, 1.33, 2)], .016, parent=g)
    basketball(mat('#ff7a1a', .42, emit=.12, coat=.2), .62, (.75, -.75, 3.0), (.5, .3, .4), g); return g


def hoop_set():
    box(mat('#23284a', .3, .5), (.22, .22, 3), (0, 1.35, 1.5), r=.05)
    torus(mat(LIME, .2, emit=4), 1.35, .025, (0, -.4, .06)); box(mat(LIME, .2, emit=4), (4.2, .05, .03), (0, .8, .06), r=.01)
    for i in range(9): ball(mat(['#ffd23d', '#ff9a2b', '#ff6a2b'][i // 3], .3, emit=5 - i * .4), .15 - i * .012, (1.0 + i * .24, -1.05 - i * .16, 2.95 - i * i * .035))


def maths():
    g = group((0, 0, 1.6))
    a = group((-1.0, 0, .62), (.1, .15, .3), parent=g); m = mat(CYAN, .18, emit=.2)
    box(m, (1.35, .42, .42), r=.15, parent=a); box(m, (.42, .42, 1.35), r=.15, parent=a)
    a = group((.95, -.1, .85), (.1, -.2, .35), parent=g); m = mat(PINK, .18, emit=.2)
    for q in (1, -1): box(m, (1.45, .42, .42), rot=(0, q * math.pi / 4, 0), r=.15, parent=a)
    a = group((-.85, -.35, -.8), (.1, .1, .3), parent=g); m = mat(GOLD, .18, emit=.2)
    box(m, (1.3, .4, .36), r=.14, parent=a); ball(m, .24, (0, 0, .46), parent=a); ball(m, .24, (0, 0, -.46), parent=a)
    a = group((.95, -.45, -.65), (.1, -.12, .3), parent=g); m = mat(LIME, .18, emit=.2)
    for z in (-.28, .28): box(m, (1.2, .4, .34), (0, 0, z), r=.13, parent=a)
    return g


def maths_set():
    for i in range(6): box(mat('#17384f', .3), (4.2, .04, .03), (0, -1.75 + i * .7, .05), r=.01); box(mat('#17384f', .3), (.04, 4.2, .03), (-1.75 + i * .7, 0, .05), r=.01)
    g = group((-.1, 2.3, 3.0), (.15, 0, .3), 1.1); r = math.pi / 2
    cyl(mat('#eceaff', .2, .2), .95, .3, rot=(r, 0, 0), b=.09, parent=g); cyl(mat('#1a2148', .25), .78, .34, rot=(r, 0, 0), parent=g); torus(mat(CYAN, .2, emit=5), .78, .03, (0, -.17, 0), (r, 0, 0), parent=g)
    box(mat(PINK, .2, emit=6), (.07, .04, .6), (.13, -.2, .22), (0, .5, 0), r=.02, parent=g); box(mat(WHITE, .2, emit=3), (.07, .04, .4), (-.12, -.2, .1), (0, -.9, 0), r=.02, parent=g); cyl(mat('#eceaff', .2, .2), .14, .3, (0, 0, 1.08), parent=g)


def mandala():
    g = group((0, 0, 1.75), (math.pi / 2 - .32, 0, .3))
    leaf = lambda w, l: [(w * math.sin(i / 14 * math.pi) ** 1.3, l * i / 14) for i in range(15)] + [(-w * math.sin(i / 14 * math.pi) ** 1.3, l * i / 14) for i in range(13, 0, -1)]  # noqa: E731
    for n, w, l, r0, z, c, e, tilt in ((12, .3, 1.0, .8, -.12, '#7a3bf0', .25, .16), (12, .23, .85, .62, .04, PINK, .3, .3), (12, .16, .6, .42, .2, '#ffb02e', .45, .42), (8, .12, .4, .22, .34, CYAN, .8, .6)):
        for i in range(n):
            a = group((0, 0, z), (0, 0, (i + (.5 if n == 12 and c == PINK else 0)) / n * T), parent=g); p = group((0, r0, 0), (tilt, 0, 0), parent=a)
            prism(mat(c, .18, emit=e), leaf(w, l), .07, r=.025, parent=p); tube(mat(WHITE if c != CYAN else CYAN, .2, emit=2.2), [(0, l * .2, .045), (0, l * .75, .045)], .014, smooth=False, parent=p)
    ball(mat('#fff0b8', .2, emit=2.4), .24, (0, 0, .42), (1, 1, .7), parent=g)
    for i in range(24): ball(mat(CYAN if i % 2 else PINK, .2, emit=3), .045, (1.92 * math.cos(i / 24 * T), 1.92 * math.sin(i / 24 * T), .0), parent=g)
    return g


def mandala_set():
    for i, c in enumerate((PINK, CYAN, GOLD, LIME)): cyl(mat('#241a4a', .3), .3, .22, (-1.65 + i * .62, -1.75 + (i % 2) * .12, .14), b=.05); cyl(mat(c, .1, emit=1.3), .24, .05, (-1.65 + i * .62, -1.75 + (i % 2) * .12, .26), b=.01)
    g = group((1.75, -1.0, .95), (.3, .5, .2)); cyl(mat('#f4f2ff', .2), .1, 1.6, (0, 0, .4), parent=g); cyl(mat(GOLD, .2, .8), .115, .25, (0, 0, -.45), parent=g); cyl(mat(PINK, .4, emit=1.5), .1, .45, (0, 0, -.78), (math.pi, 0, 0), r2=.01, b=0, parent=g)


GAMES = {  # accents light the scene and match the category colours
    'neon-snake': (VIOLET, '#22e07a', snake, snake_set), 'block-puzzle': ('#2f7bff', CYAN, blocks, blocks_set), 'space-defender': ('#ff2f6d', VIOLET, ship, ship_set),
    'memory-match': ('#4d6bff', PINK, cards, cards_set), 'neon-racer': (ORANGE, '#1f8bff', car, car_set), 'lantern-maze': ('#12c9a4', '#ffa62b', lantern, lantern_set),
    'four-line-duel': ('#3b6bff', '#ff7a5c', duel, duel_set), 'hoop-shot': ('#17c46b', '#27d3ff', hoop, hoop_set), 'math-sprint': (CYAN, '#5b6cff', maths, maths_set), 'mandala-studio': (PINK, '#a55cff', mandala, mandala_set)}
CAMERA = {  # target height, distance, camera azimuth (degrees), elevation
    'neon-racer': (.75, 9.6, -128, 20), 'space-defender': (1.45, 9.8, -62, 14), 'four-line-duel': (1.95, 11.2, -72, 12), 'hoop-shot': (2.0, 9.6, -66, 8), 'mandala-studio': (1.65, 10.2, -68, 14), 'math-sprint': (1.75, 9.6, -66, 12),
    'memory-match': (1.6, 9.9, -68, 15), 'lantern-maze': (1.2, 9.2, -62, 23), 'block-puzzle': (1.65, 10.6, -58, 25), 'neon-snake': (.95, 9.4, -66, 28)}


# ---------------------------------------------------------------- stage
def light(loc, color, power, size, at=(0, 0, 1)):
    d = bpy.data.lights.new('l', 'AREA'); d.energy, d.size, d.color = power, size, lin(color)[:3]
    o = obj(d); o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


def world(c1, c2, cut):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; out = n['World Output']; base = n['Background']
    base.inputs[0].default_value = lin('#2a3060'); base.inputs[1].default_value = .55
    if cut: return
    tc, mp, ln = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeMapping'), n.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'
    mp.inputs['Location'].default_value = (-.62, -.74, 0); mp.inputs['Scale'].default_value = (1.0, 1.1, 0)
    r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[0].color = 0, lin(c1); e[1].position, e[1].color = 1, lin('#0b0d1c')
    k = e.new(.36); k.color = [a * .4 + b * .06 for a, b in zip(lin(c1), lin(VIOLET))]; k = e.new(.7); k.color = [a * .09 + b for a, b in zip(lin(c1), lin('#101530'))]
    bg, mix, lp = n.new('ShaderNodeBackground'), n.new('ShaderNodeMixShader'), n.new('ShaderNodeLightPath'); bg.inputs[1].default_value = .85
    l.new(tc.outputs['Window'], mp.inputs[0]); l.new(mp.outputs[0], ln.inputs[0]); l.new(ln.outputs['Value'], r.inputs[0]); l.new(r.outputs[0], bg.inputs[0])
    l.new(lp.outputs['Is Camera Ray'], mix.inputs[0]); l.new(base.outputs[0], mix.inputs[1]); l.new(bg.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], out.inputs[0])


def platform(c1, c2):
    top = squircle(2.75, 2.75, 5)
    prism(mat('#1a2040', .22, .2), top, .42, (0, 0, -.24), r=.1); prism(mat('#0f1328', .3, .3), squircle(2.35, 2.35, 5), .3, (0, 0, -.62), r=.08)
    tube(mat(c1, .2, emit=3.2), [(x * 1.005, y * 1.005, -.2) for x, y in top], .035, True); tube(mat(c2, .2, emit=3.2), [(x * .855, y * .855, -.62) for x, y in top], .03, True)


def camera(name, tall, cut):
    z, dist, az, el = CAMERA[name]; az, el = math.radians(az), math.radians(el)
    if cut: dist = 14
    at = Vector((0, 0, z)); d = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el))) * dist * (1.0 if tall else 1)
    c = bpy.data.cameras.new('c'); o = obj(c); o.location = at + d; o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); c.lens = 46 if not cut else 60
    c.sensor_fit = 'VERTICAL' if not tall else 'HORIZONTAL'; c.sensor_height = 24; c.sensor_width = 24 if tall else 36
    if tall: c.lens = 40
    c.shift_y = -.07 if tall else -.05 if not cut else 0
    if not cut: c.dof.use_dof = True; c.dof.focus_distance = dist - .8; c.dof.aperture_fstop = 1.1
    bpy.context.scene.camera = o


def portal():
    a, b = 2.6, 2.15; f = lambda k, y=0: [(x * k, y, z * (1 + (k - 1) * a / b)) for x, z in squircle(a, b, 4)]  # noqa: E731
    tube(mat('#171c38', .2, .55), f(1), .3, True); tube(mat('#2a3166', .22, .6), f(1.085, .1), .16, True)
    tube(mat(CYAN, .2, emit=2.6), f(.915, -.16), .045, True); tube(mat(VIOLET, .2, emit=3.4), f(1.0, -.3), .05, True); tube(mat(PINK, .2, emit=2.6), f(1.1, -.06), .03, True)
    for i in range(16):
        x, z = squircle(a, b, 4, 16)[i]; box(mat('#3b4488', .2, .7), (.34, .2, .2), (x * 1.03, -.2, z * 1.03), (0, -math.atan2(z, x) + math.pi / 2, 0), r=.05)


# ---------------------------------------------------------------- render
def bloom(im, amount=.55):
    """Soft neon glow, added after rendering."""
    s = im.convert('RGB'); hot = s.point(lambda v: max(0, v - 150) * 2.2); out = s
    for r, k in ((s.width / 160, .5), (s.width / 45, .45), (s.width / 14, .35)): out = ImageChops.screen(out, hot.filter(ImageFilter.GaussianBlur(r)).point(lambda v, k=k: v * k * amount * 1.6))
    return out


def render(job, out, draft):
    bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(7); sc = bpy.context.scene
    name, _, kind = job.partition(':'); cut = kind in ('cut', '')
    if name == 'portal':
        portal(); world('', '', True); c = bpy.data.cameras.new('c'); o = obj(c); o.location = (0, -14, 0); o.rotation_euler = (math.pi / 2, 0, 0); c.lens = 72; sc.camera = o; W, H = 1200, 1020
        light((-5, -6, 5), VIOLET, 1600, 4, (0, 0, 0)); light((5, -6, -4), CYAN, 1300, 4, (0, 0, 0)); light((0, -8, 7), WHITE, 500, 5, (0, 0, 0))
    else:
        c1, c2, hero, dress = GAMES[name]; hero(); world(c1, c2, cut); tall = kind == 'tall'; W, H = (900, 900) if cut else (810, 1080) if tall else (1280, 800)
        if not cut:
            dress(); platform(c1, c2)
            for i in range(46):
                p = (random.uniform(-7, 7), random.uniform(1, 9), random.uniform(-3, 7.5)); ball(mat(random.choice((c1, c2, WHITE)), .3, emit=random.uniform(3, 9)), random.uniform(.015, .06), p)
        camera(name, tall, cut)
        light((-4.5, -6.5, 7.5), '#fff1e2', 780, 4); light((-6, 3.5, 4), c1, 1100, 3); light((6.5, 2.5, 3.5), c2, 1100, 3); light((2, -7, 1.5), '#b9c4ff', 160, 5)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24 if draft else 72; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; sc.cycles.sample_clamp_indirect = 6
    sc.render.film_transparent = cut; sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 32 if draft else 100
    f = f'{out}/{name}-{kind or "cut"}.png'; sc.render.filepath = f; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if cut else 'RGB'
    bpy.ops.render.render(write_still=True)
    im = Image.open(f)
    if not cut: im = bloom(im)
    elif name != 'portal':  # trim the cut-out to a square around the object
        x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox(); k = int(max(x1 - x0, y1 - y0) * .52); x, y = (x0 + x1) // 2, (y0 + y1) // 2; im = im.crop((x - k, y - k, x + k, y + k))
    im.save(f)


if __name__ == '__main__':
    args = [a for a in sys.argv[2:] if a != '--draft']; os.makedirs(sys.argv[1], exist_ok=True)
    for j in args or [f'{g}:{k}' for g in GAMES for k in ('wide', 'tall', 'cut')] + ['portal']: render(j, sys.argv[1], '--draft' in sys.argv)
