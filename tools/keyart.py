"""Models and renders the character art for Nexivo's games with Blender (Cycles).

    uv venv v --python 3.13 && uv pip install --python v/bin/python bpy pillow
    v/bin/python tools/keyart.py OUT [--draft] [game[:square|:wide] ...]
    v/bin/python tools/keyart_export.py OUT

Every game has a glossy toy character with a face on its own bright backdrop.
Everything is modelled in this file; no outside models, textures or pictures are
used. NUMERALS must point to a bold .ttf font for the Math Sprint numbers.
"""
import math, os, random, sys
import bpy
from mathutils import Vector

T = math.tau
# ---------------------------------------------------------------- helpers
def lin(h, a=1):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c], a)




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


def mat(color, rough=.5, metal=0, emit=0, glass=0, coat=0, bump=0, grain=8, vary=0, stretch=(1, 1, 1), alpha=1):
    """A surface. bump and vary add a noise texture to its relief and its colour, so nothing looks moulded."""
    key = repr((color, rough, metal, emit, glass, coat, bump, grain, vary, stretch, alpha))[:62]
    if key in bpy.data.materials: return bpy.data.materials[key]
    m = bpy.data.materials.new(key); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; p = n['Principled BSDF']; b = p.inputs
    b['Base Color'].default_value = lin(color); b['Roughness'].default_value = rough; b['Metallic'].default_value = metal; b['Coat Weight'].default_value = coat; b['Transmission Weight'].default_value = glass; b['Alpha'].default_value = alpha
    if emit: b['Emission Color'].default_value = lin(color); b['Emission Strength'].default_value = emit
    if bump or vary:
        tc, mp, nz = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeMapping'), n.new('ShaderNodeTexNoise'); mp.inputs['Scale'].default_value = stretch; nz.inputs['Scale'].default_value = grain; nz.inputs['Detail'].default_value = 9; nz.inputs['Roughness'].default_value = .62
        l.new(tc.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], nz.inputs['Vector'])
        if bump: bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = min(1, bump); bp.inputs['Distance'].default_value = .05; l.new(nz.outputs[0], bp.inputs['Height']); l.new(bp.outputs[0], b['Normal'])
        if vary:
            r = n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; c = lin(color); e[0].position, e[1].position = .3, .7
            e[0].color = (*[x * (1 - vary) for x in c[:3]], 1); e[1].color = (*[min(1, x * (1 + vary * .6)) for x in c[:3]], 1); l.new(nz.outputs[0], r.inputs[0]); l.new(r.outputs[0], b['Base Color'])
    return m


def plate(m, outlines, depth, loc=(0, 0, 0), rot=(0, 0, 0), r=.01, scale=1, parent=None):
    """A flat sheet cut from outlines; outlines inside others become holes."""
    c = bpy.data.curves.new('p', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = depth / 2; c.bevel_depth = r; c.bevel_resolution = 2
    for pts in outlines:
        s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
        for q, p in zip(s.points, pts): q.co = (p[0], p[1], 0, 1)
    return done(obj(c), m, loc, rot, scale, smooth=False, parent=parent)


def circle(r, x=0, y=0, k=72): return [(x + r * math.cos(i / k * T), y + r * math.sin(i / k * T)) for i in range(k)]


def spline(pts, k=10):
    """Closed smooth outline through the points."""
    out, n = [], len(pts)
    for i in range(n):
        a, b, c, d = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        for j in range(k):
            t = j / k; out.append(tuple(.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3) for q in (0, 1)))
    return out


def words(m, s, size, depth, loc, rot, r=.02):
    c = bpy.data.curves.new('w', 'FONT'); c.body = s; c.size = size; c.extrude = depth / 2; c.bevel_depth = r; c.bevel_resolution = 3; c.align_x = c.align_y = 'CENTER'
    f = os.environ.get('NUMERALS'); c.font = bpy.data.fonts.load(f) if f else c.font; o = done(obj(c), m, loc, rot, smooth=False); bpy.context.view_layer.update()
    if rot[0]: o.location.z -= min((o.matrix_world @ Vector(k)).z for k in o.bound_box)  # stand it on the ground
    return o


def lamp(kind, color, power, loc, at=(0, 0, 0), size=1.0, spot=None):
    d = bpy.data.lights.new('l', kind); d.color = lin(color)[:3]; d.energy = power; o = obj(d); o.location = loc; o.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if kind == 'AREA': d.size = size
    elif kind == 'SUN': d.angle = size
    else: d.shadow_soft_size = size
    if spot: d.spot_size, d.spot_blend = math.radians(spot), .4
    return o


def sky(low, high=None, power=1.0, mid=None):
    """Background: one colour, or a gradient from the horizon up."""
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; bg = n['Background']; bg.inputs[0].default_value = lin(low); bg.inputs[1].default_value = power
    if high:
        tc, sp, r = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[0].color = 0, lin(low); e[1].position, e[1].color = .5, lin(high)
        if mid: k = e.new(mid[0]); k.color = lin(mid[1])
        l.new(tc.outputs['Generated'], sp.inputs[0]); l.new(sp.outputs['Z'], r.inputs[0]); l.new(r.outputs[0], bg.inputs[0])


def cam(loc, at, lens, fstop=None, focus=None, roll=0):
    c = bpy.data.cameras.new('c'); o = obj(c); o.location = loc; d = Vector(at) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); o.rotation_euler.rotate_axis('Z', roll); c.lens = lens; c.sensor_width = 36
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = (Vector(focus or at) - Vector(loc)).length
    bpy.context.scene.camera = o


FLAT = math.pi / 2


# ---------------------------------------------------------------- characters
FR = (FLAT, 0, 0)
def pl(c, **k): return mat(c, k.pop('rough', .28), coat=k.pop('coat', .6), **k)
def back(c):
    """A seamless coloured backdrop."""
    w = mat(c, 1, emit=.42); box(w, (60, .2, 60), (0, 5, 0), r=0); sky('#ffffff', power=.62)
    lamp('AREA', '#ffffff', 560, (-4, -7, 6), (0, 0, 0), size=4); lamp('AREA', '#ffffff', 260, (5, -6, 1), (0, 0, 0), size=5); lamp('AREA', '#ffffff', 240, (0, 3.2, 6), (0, 0, 0), size=3)
def rays(c, n=14, at=(0, 0)):
    for i in range(n):
        a = i / n * T; w = T / n / 4; L = 14; prism(mat(c, 1, emit=.42), [(0, 0), (L * math.cos(a - w), L * math.sin(a - w)), (L * math.cos(a + w), L * math.sin(a + w))], .02, (at[0], 4.86, at[1]), FR, r=0)
def face(p, loc=(0, 0, 0), s=1, look=(0, 0), mood='smile', brow=0, gap=.36, rot=(0, 0, 0)):
    g = group(loc, rot, s, p); wh, bk = mat('#ffffff', .15, coat=1), mat('#1b1530', .12, coat=1)
    for k in (-1, 1):
        ball(wh, .3, (k * gap, 0, 0), (.9, .45, 1.12), parent=g); ball(bk, .17, (k * gap + look[0] * .09, -.1, look[1] * .1), (.95, .55, 1.12), parent=g); ball(mat('#ffffff', emit=1.2), .05, (k * gap + look[0] * .09 - .05, -.19, look[1] * .1 + .08), parent=g)
        if brow: tube(bk, [(k * gap - k * .24, -.08, .42 - .12 * brow), (k * gap, -.12, .46), (k * gap + k * .24, -.08, .48 + .05 * brow)], .045, parent=g)
    if mood == 'smile': tube(bk, [(-.22, -.02, -.42), (-.12, -.06, -.56), (.12, -.06, -.56), (.22, -.02, -.42)], .045, parent=g)
    elif mood == 'open':
        h = [(.3 * math.cos(a), .36 * math.sin(a)) for a in [math.pi + i / 24 * math.pi for i in range(25)]]; prism(mat('#5b1030', .5), h, .1, (0, -.02, -.4), FR, r=.03, parent=g); ball(mat('#ff6f8b', .4), .15, (0, -.05, -.62), (1.1, .4, .6), parent=g)
    elif mood == 'grit': box(wh, (.5, .08, .17), (0, -.02, -.52), r=.05, parent=g); [box(bk, (.018, .09, .17), (x, -.03, -.52), r=0, parent=g) for x in (-.12, 0, .12)]
    return g
def limb(p, m, pts, r=.09, end=.17, em=None): tube(m, pts, r, parent=p); ball(em or m, end, pts[-1], (1.25, 1, .85), parent=p)

def neon_snake():
    back('#ffc21f'); rays('#ffd04f', at=(.9, .7)); gr, dk = pl('#23c552'), pl('#0f9a43')
    P = [(-9, 1, -1.6), (-7, 1, -.7), (-5.2, .9, -1.5), (-3.6, .9, -.9), (-2.7, .8, -1.7), (-1.5, .6, -1.6), (-1.3, .5, -.6), (-1.9, .4, .4), (-1.0, .2, 1.1), (-.3, 0, .55)]; tube(gr, P, .52)
    for x, z in ((-2.45, -1.62), (-1.36, -1.2), (-1.55, -.15), (-1.55, .85)): ball(dk, .2, (x, .1, z), (1, .5, 1))
    h = group((.05, -.35, .35), (0, 0, .28), 1.18); ball(gr, .98, (0, 0, 0), (1.12, .95, .92), parent=h); face(h, (.08, -.82, .3), 1.05, (1, .2), None); prism(mat('#7a1030', .5), [(.52 * math.cos(a), .5 * math.sin(a)) for a in [math.pi + i / 24 * math.pi for i in range(25)]], .2, (.12, -.82, -.18), FR, r=.05, parent=h); ball(mat('#ff6f8b', .4), .26, (.12, -.92, -.46), (1.2, .5, .6), parent=h)
    a = group((1.72, -.6, -1.15), (0, .2, 0), .62); [ball(pl('#f0263c'), .85, (x, 0, 0), (.85, .95, 1), parent=a) for x in (-.27, .27)]; tube(pl('#6b3a1a'), [(0, 0, .7), (.04, 0, 1.0), (.18, 0, 1.25)], .07, parent=a); ball(gr, .3, (.42, 0, 1.12), (1.3, .3, .6), (0, -.4, 0), parent=a); face(a, (0, -.86, .1), .72, (-1, .3), 'open')
    cam((0, -9.5, .3), (-.1, 0, -.1), 60)

def block_puzzle():
    back('#ff5fa2'); rays('#ff78b2'); c = [pl(x) for x in ('#ffc400', '#19b8ff', '#7a4bff', '#21c96a', '#ff4b3e')]
    def blk(m, cells, x, z, y=0, f=None, r=0, **k):
        g = group((x, y, z), (0, r, 0), 1); [box(m, (1.02, 1.0, 1.02), (a * 1.0, 0, b * 1.0), r=.16, parent=g) for a, b in cells]
        if f: face(g, (f[0], -.56, f[1] + .1), .74, **k)
    blk(c[1], [(0, 0), (1, 0), (2, 0), (2, 1)], -2.05, -1.75, f=(.5, .05), look=(.4, 1), mood='open'); blk(c[3], [(0, 0), (1, 0)], 1.0, -1.75, f=(.5, .05), look=(-.6, 1)); blk(c[2], [(0, 0), (0, 1), (-1, 1)], 2.0, -.72, f=(-.5, 1.05), look=(-1, .4), mood='grit', brow=1)
    blk(c[0], [(-1, 0), (0, 0), (1, 0), (0, -1)], -.95, 1.0, y=-.3, f=(0, .05), r=.2, look=(.3, -1), mood='open')
    cam((.6, -10.5, .5), (0, 0, -.1), 62)

def space_defender():
    back('#3a2bd6'); random.seed(4)
    for _ in range(60): ball(mat('#ffffff', emit=2), random.uniform(.02, .055), (random.uniform(-9, 9), 4.5, random.uniform(-4, 4)))
    ball(pl('#ff7ad1'), 1.9, (3.0, 4, 2.6)); g = group((-.55, 0, -.35), (.1, .55, .1), 1.0); wh, rd = pl('#ffffff'), pl('#ff3b46')
    ball(wh, 1, (0, 0, 0), (.82, .82, 1.6), parent=g); ball(rd, .84, (0, 0, .98), (.74, .74, .92), parent=g); torus(pl('#ffc400'), .62, .11, (0, 0, .62), parent=g)
    for s in (-1, 1): prism(rd, [(s * x, y) for x, y in ((.45, .2), (1.35, -.9), (1.3, -1.5), (.4, -1.0))][::-s], .24, (0, 0, 0), FR, r=.1, parent=g)
    cyl(pl('#5a5f7a'), .45, .3, (0, 0, -1.55), parent=g); face(g, (0, -.8, -.12), 1.0, (.8, .8), 'open', 1)
    ball(mat('#ffd12e', emit=1.6), .45, (0, 0, -2.0), (.9, .9, 1.5), parent=g); ball(mat('#ff7a1a', emit=1.2), .56, (0, .2, -2.0), (1, 1, 1.9), parent=g)
    for x, z, k, c in ((1.75, 1.05, .8, '#59e04b'), (2.0, -1.2, .58, '#ff9d1e')):
        a = group((x, -.1, z), (0, .12, 0), k); m = pl(c); ball(m, .85, (0, 0, 0), (1.05, .9, .9), parent=a); ball(mat('#ffffff', .15, coat=1), .4, (0, -.62, .12), (1, .6, 1.05), parent=a); ball(mat('#1b1530', .1, coat=1), .22, (-.09, -.84, .06), (1, .5, 1.1), parent=a); box(mat('#ffffff', .2), (.5, .1, .15), (0, -.76, -.43), r=.04, parent=a)
        for s in (-1, 1): tube(m, [(s * .4, 0, .6), (s * .55, 0, 1.0), (s * .72, 0, 1.12)], .07, parent=a); ball(m, .15, (s * .72, 0, 1.15), parent=a); ball(m, .24, (s * .55, -.1, -.72), (1, 1, .8), parent=a)
    cam((0, -9.5, 0), (.15, 0, -.1), 58)

def memory_match():
    back('#12b9b0'); rays('#2cc8bf')
    def card(x, y, z, r, c, **k):
        g = group((x, y, z), (0, r, k.pop('turn', 0)), 1); prism(pl('#ffffff'), squircle(1.0, 1.35, 7), .16, (0, 0, 0), FR, r=.05, parent=g); return g
    b = card(-1.75, 1.2, .75, -.28, 0); prism(pl('#6a3dff'), squircle(.84, 1.19, 7), .12, (0, -.06, 0), FR, r=.03, parent=b); [ball(pl('#a68bff'), .15, (x, -.14, z), (1, .4, 1), parent=b) for x in (-.45, 0, .45) for z in (-.8, -.4, 0, .4, .8)]
    b = card(1.8, 1.2, .85, .3, 0); prism(pl('#ff5fa2'), squircle(.84, 1.19, 7), .12, (0, -.06, 0), FR, r=.03, parent=b); [ball(pl('#ffa7cc'), .15, (x, -.14, z), (1, .4, 1), parent=b) for x in (-.45, 0, .45) for z in (-.8, -.4, 0, .4, .8)]
    for x, r, l in ((-1.08, .14, 1), (1.08, -.14, -1)):
        g = card(x, -.2, -.45, r, 0); prism(pl('#ffc400'), [(p * 1.0, q * 1.0) for p, q in spline(star(.92, .56), 6)], .34, (0, -.2, .05), FR, r=.1, parent=g); face(g, (0, -.42, .08), .72, (l, .1), 'open'); limb(g, pl('#ffc400'), [(-l * .9, -.1, .1), (-l * 1.15, -.25, .4), (-l * 1.05, -.35, .8)] if 0 else [(-l * .8, -.3, -.3), (-l * 1.15, -.4, -.1), (-l * 1.3, -.4, .35)], .07, .15)
    cam((0, -10, .2), (0, 0, .05), 63)

def neon_racer():
    back('#ff7a1a'); rays('#ff9440', at=(0, -.6)); box(mat('#3b3f55', .7), (40, 12, .2), (0, 1, -1.62), r=0); [box(mat('#ffffff', .5), (1.3, .25, .03), (x, -2.2, -1.5), (0, 0, .0), r=0) for x in (-7.2, -4.4, -1.6, 1.2, 4, 6.8)]
    g = group((.1, 0, -.95), (0, -.12, .5), 1.12); b, d, w = pl('#1497ff'), mat('#22253a', .5), pl('#ffffff')
    box(b, (2.5, 3.6, .95), (0, 0, .15), r=.42, parent=g); box(b, (2.1, 1.9, .95), (0, .35, .95), r=.42, parent=g); box(mat('#143a66', .05, coat=1), (1.8, .3, .66), (0, -.56, .98), (-.3, 0, 0), r=.13, parent=g); box(mat('#143a66', .05, coat=1), (2.16, 1.1, .5), (0, .4, 1.0), r=.12, parent=g)
    [box(w, (.3, 3.64, .06), (x, 0, .62), r=.02, parent=g) for x in (-.28, .28)]
    for s in (-1, 1):
        for y in (-1.12, 1.15): cyl(d, .56, .5, (s * 1.2, y, -.18), (0, FLAT, 0), b=.12, parent=g); cyl(pl('#ffc400'), .28, .54, (s * 1.2, y, -.18), (0, FLAT, 0), b=.05, parent=g)
    face(g, (0, -1.86, .4), 1.25, (.7, .1), 'grit', gap=.56); box(pl('#ffc400'), (2.5, .5, .14), (0, 1.75, 1.25), r=.06, parent=g); [box(b, (.16, .3, .6), (s * .8, 1.65, .85), r=.05, parent=g) for s in (-1, 1)]
    for x, y, z, r in ((-3.4, 2.6, -1.0, .8), (-2.7, 2.4, -1.2, .6), (3.5, 3, -1.1, .7), (4.6, 3, -.9, 1), (-5.2, 3, -.9, 1.1), (6.2, 3, -1.1, .8)): ball(mat('#ffffff', .9), r, (x, y, z))
    cam((-.5, -10, 1.6), (.15, 0, -.15), 60)

def lantern_maze():
    back('#5a2bd0'); st = [mat(c, .7, bump=.3, grain=5) for c in ('#8a5cff', '#7747f0', '#9d74ff')]; random.seed(2)
    for i, h in enumerate((4, 3, 4, 3, 2, 1, 1, 1, 2, 3, 4, 3, 4)):
        for j in range(h): box(st[(i + j) % 3], (1.02, 1, 1.02), (-6.18 + i * 1.03, 1.6, -1.7 + j * 1.03), r=.12)
    box(mat('#4420a8', .9), (30, 8, .3), (0, 0, -2.36), r=0); g = group((0, -.4, -.35), (0, .1, 0), 1.08); m = pl('#ff9d1e'); gl = mat('#ffe27a', .3, emit=1.15)
    ball(gl, .95, (0, 0, 0), (1, 1, 1.02), parent=g); cyl(m, .95, .3, (0, 0, -.95), b=.1, parent=g); cyl(m, .98, .5, (0, 0, 1.02), b=.08, r2=.42, parent=g); ball(m, .22, (0, 0, 1.36), parent=g); torus(m, .42, .09, (0, 0, 1.68), FR, parent=g); face(g, (0, -.93, .1), 1.08, (.6, .3), 'open')
    for s in (-1, 1): tube(m, [(s * .82, -.42, -.8), (s * 1.0, -.5, 0), (s * .82, -.42, .8)], .07, parent=g); limb(g, m, [(s * .4, 0, -1.05), (s * .45, -.1, -1.4), (s * .5, -.3, -1.68)], .1, .24, pl('#e0263c'))
    limb(g, m, [(1.0, -.1, -.1), (1.5, -.3, .1), (1.7, -.4, .7)], .09, .2); limb(g, m, [(-1.0, -.1, -.1), (-1.45, -.3, -.3), (-1.5, -.4, -.75)], .09, .2)
    lamp('POINT', '#ffc04d', 260, (0, -1.4, .5), size=.6)
    for x, z in ((-2.1, .4), (2.35, -.6)): prism(pl('#35e6ff', emit=.5), [(0, -.42), (.3, 0), (0, .42), (-.3, 0)], .3, (x, -.6, z), FR, r=.08)
    cam((0, -9.5, .5), (0, 0, -.05), 58)

def four_line_duel():
    back('#17a3ff'); rays('#38b2ff'); bl = pl('#1c45e0')
    plate(bl, [[(-3.1, -2.2), (3.1, -2.2), (3.1, 1.3), (-3.1, 1.3)]] + [circle(.42, -2.5 + i * 1.0, -1.7 + j * 1.0) for i in range(6) for j in range(3)], .5, (0, 1.6, .2), FR, r=.05)
    for (i, j), c in {(0, 0): 0, (1, 0): 1, (2, 0): 0, (3, 0): 0, (4, 0): 1, (5, 0): 1, (0, 1): 1, (2, 1): 1, (3, 1): 0, (5, 1): 0}.items(): cyl(pl(('#ff3b46', '#ffc400')[c]), .46, .3, (-2.5 + i, 1.75, -1.5 + j), FR)
    for x, c, l, e in ((-1.12, '#ff3b46', 1, 'grit'), (1.12, '#ffc400', -1, 'smile')):
        g = group((x, -.6, -.1 if l > 0 else .05), (0, l * .1, l * .22), 1.04); m = pl(c); cyl(m, 1.08, .55, (0, 0, 0), FR, b=.16, parent=g); torus(m, .84, .07, (0, -.27, 0), FR, parent=g); face(g, (0, -.34, .12), 1.0, (l, 0), e, 1); limb(g, m, [(-l * .95, 0, -.2), (-l * 1.35, -.2, -.45), (-l * 1.15, -.45, -.8)], .1, .22, pl('#ffffff')); limb(g, m, [(-.35, 0, -.95), (-.4, 0, -1.3), (-.45, -.15, -1.6)], .1, .24, pl('#ffffff')); limb(g, m, [(.35, 0, -.95), (.4, 0, -1.3), (.45, -.15, -1.6)], .1, .24, pl('#ffffff'))
    cam((0, -10, .4), (0, 0, -.15), 58)

def hoop_shot():
    back('#19c6e8'); rays('#3dd1ee', at=(-.5, -.3)); w, rd = pl('#ffffff'), pl('#ff3b46'); box(w, (2.7, .16, 1.9), (1.25, 1.8, 1.45), (0, .05, -.25), r=.07); [box(rd, s, (1.2 + p[0], 1.64, 1.2 + p[1]), (0, .05, -.25), r=.02) for s, p in (((1.0, .1, .09), (0, .38)), ((1.0, .1, .09), (0, -.35)), ((.09, .1, .8), (-.46, 0)), ((.09, .1, .8), (.46, 0)))]
    torus(rd, .85, .085, (1.15, .55, .62), (.12, 0, 0)); 
    for i in range(12):
        for d in (-1, 1): tube(w, [(1.15 + .85 * math.cos(i / 12 * T), .55 + .85 * math.sin(i / 12 * T), .6), (1.15 + .66 * math.cos((i + d * .7) / 12 * T), .55 + .66 * math.sin((i + d * .7) / 12 * T), -.05), (1.15 + .5 * math.cos((i + d * 1.4) / 12 * T), .55 + .5 * math.sin((i + d * 1.4) / 12 * T), -.6)], .03)
    g = group((-.95, -.9, -.45), (0, .28, .15), 1.32); m, k = pl('#ff8a1f', bump=.15, grain=60, coat=.2), mat('#3a1c10', .5); ball(m, 1, parent=g); torus(k, 1.0, .028, parent=g); torus(k, 1.0, .028, (0, 0, 0), (0, FLAT, 0), parent=g)
    for s in (-1, 1): torus(k, .8, .028, (s * .6, 0, 0), (0, FLAT, 0), parent=g)
    face(g, (0, -.96, .15), 1.05, (.9, .9), 'open'); limb(g, m, [(.85, -.2, .3), (1.2, -.3, .7), (1.35, -.35, 1.15)], .09, .2, w); limb(g, m, [(-.9, -.2, .2), (-1.2, -.3, .5), (-1.25, -.35, .95)], .09, .2, w)
    for s in (-1, 1): limb(g, m, [(s * .35, 0, -.9), (s * .5 - .15, .1, -1.2), (s * .55 - .3, -.1, -1.45)], .09, .24, rd)
    cam((0, -9.5, -.5), (-.05, 0, .1), 54)

def math_sprint():
    back('#2bc45a'); rays('#45cf70'); box(mat('#ff6a3d', .8), (40, 9, .2), (0, 0, -2.0), r=0); [box(mat('#ffffff', .6), (40, .12, .03), (0, y, -1.89), r=0) for y in (-2.6, -.9, .8)]
    for ch, c, x, y, r, l, md in (('3', '#ffc400', -1.35, .2, .14, 1, 'open'), ('7', '#ff4fa0', 1.15, -.5, .16, 1, 'open')):
        m = pl(c); g = group((x, y, .05), (0, r, .1), 1); c0 = bpy.data.curves.new('w', 'FONT'); c0.body = ch; c0.size = 3.5; c0.extrude = .3; c0.bevel_depth = .13; c0.bevel_resolution = 5; c0.align_x = c0.align_y = 'CENTER'; c0.font = bpy.data.fonts.load(os.environ['NUMERALS']); done(obj(c0), m, (0, 0, .2), FR, smooth=False, parent=g)
        face(g, (.08, -.5, 1.02) if ch == '7' else (.12, -.5, .78), .82, (l, .1), md); w = pl('#ffffff'); hx = 0 if ch == '3' else -.35
        limb(g, m, [(hx - .1, 0, -.95), (hx - .5, .1, -1.3), (hx - 1.0, .2, -1.35)], .1, .24, w); limb(g, m, [(hx + .15, 0, -.95), (hx + .55, -.1, -1.3), (hx + .75, -.2, -1.72)], .1, .24, w); limb(g, m, [(.7 if ch == '3' else .35, -.1, .1), (1.15, -.3, -.1), (1.45, -.35, .3)], .09, .19, w)
    for z in (.9, .2, -.5): box(mat('#ffffff', .9), (.9, .08, .09), (-3.1, -.3, z), r=.04)
    cam((0, -10, .3), (.05, 0, -.1), 57)

def mandala_studio():
    back('#a94bff'); rays('#b664ff'); C = [pl(x) for x in ('#ff4fa0', '#ff8a1f', '#ffd21f', '#2fd36b', '#1fb6ff')]
    for k, (R, n, s, m) in enumerate(((2.05, 14, .62, 0), (1.62, 14, .56, 1), (1.22, 12, .48, 2), (.86, 10, .4, 3), (.5, 8, .32, 4))):
        for i in range(n): a = (i + (k % 2) * .5) / n * T; ball(C[m], s, (-.35 + R * math.cos(a), 1.6 - k * .2, .1 + R * math.sin(a)), (1.25, .35, .62), (0, -a, 0))
    ball(pl('#ffffff'), .4, (-.35, .5, .1), (1, .6, 1))
    g = group((1.0, -1.0, -.5), (0, .5, 0), 1.0); y = pl('#ffd21f'); cyl(y, .62, 2.3, (0, 0, .3), b=.08, parent=g); cyl(pl('#c9d0de', metal=.6), .64, .3, (0, 0, 1.55), b=.04, parent=g); cyl(pl('#ff6f8b'), .6, .55, (0, 0, 1.95), b=.16, parent=g); cyl(pl('#ffe0b5'), .22, .7, (0, 0, -1.18), b=0, r2=.62, parent=g); cyl(C[0], .02, .32, (0, 0, -1.6), b=0, r2=.22, parent=g)
    face(g, (0, -.6, .55), .85, (-.9, .1), 'open', rot=(0, 0, 0)); limb(g, y, [(-.6, 0, .1), (-1.0, -.2, .3), (-1.15, -.3, .75)], .08, .18, pl('#ffffff')); limb(g, y, [(.6, 0, .1), (.95, -.2, -.1), (.85, -.35, -.5)], .08, .18, pl('#ffffff'))
    cam((0, -10, .1), (0, 0, .05), 58)

def shadow_shift():
    back('#ffa21f'); ball(mat('#ffe08a', .9, emit=.35), 2.6, (.7, 4.6, .55), (1, .05, 1)); box(mat('#b3261e', .7), (40, 9, .3), (0, 0, -2.15), r=0)
    s = mat('#2a1454', .6); o = spline([(-1.05, -2.0), (-1.25, -.4), (-1.0, 1.0), (-.35, 1.95), (.35, 1.95), (1.0, 1.0), (1.25, -.4), (1.05, -2.0), (.7, -1.6), (.35, -2.0), (0, -1.6), (-.35, -2.0), (-.7, -1.6)], 8); g = group((1.0, .8, .1), (0, .06, 0), 1.08); prism(s, o, .5, (0, 0, 0), FR, r=.18, parent=g)
    for k in (-1, 1): ball(mat('#54f7ff', emit=1.6), .27, (k * .42 - .1, -.36, .85), (.85, .4, 1.2), parent=g)
    tube(mat('#54f7ff', emit=1.6), [(-.5, -.36, .25), (-.3, -.38, .05), (.1, -.38, .05), (.35, -.36, .28)], .06, parent=g); limb(g, s, [(-1.1, -.1, .2), (-1.6, -.5, .6), (-1.75, -.7, 1.15)], .17, .3); limb(g, s, [(1.1, -.1, .2), (1.5, -.3, .6), (1.5, -.5, 1.1)], .17, .3)
    h = group((-1.15, -.9, -.85), (0, -.06, .2), .95); cl = pl('#6a3dff'); cyl(cl, .78, 1.6, (0, 0, -.35), b=.08, r2=.42, parent=h); ball(pl('#ffe3c4'), .68, (0, -.1, .7), parent=h); ball(cl, .82, (0, .16, .82), (1, .9, 1), parent=h); tube(cl, [(0, .2, 1.3), (.1, .3, 1.9), (-.4, .3, 2.2), (-.75, .2, 1.95)], .3, radii=[1.6, 1.1, .6, .15], parent=h); face(h, (0, -.72, .72), .78, (.9, .5), 'open')
    r = pl('#ff3b46'); torus(r, .52, .17, (0, -.02, .12), parent=h); tube(r, [(-.4, -.3, .1), (-1.0, -.2, .2), (-1.5, -.1, .0), (-2.0, -.1, .25)], .15, parent=h); limb(h, cl, [(.5, -.2, -.1), (.9, -.45, 0), (1.15, -.5, .4)], .09, .17, pl('#ffe3c4')); [ball(r, .24, (k * .3, -.15, -1.2), (1, 1.3, .7), parent=h) for k in (-1, 1)]
    cam((0, -10, .2), (.12, 0, 0), 57)


SETS = {f.__name__.replace('_', '-'): f for f in (neon_snake, block_puzzle, space_defender, memory_match, neon_racer, lantern_maze, four_line_duel, hoop_shot, math_sprint, mandala_studio, shadow_shift)}
SIZE = {'square': (1200, 1200), 'wide': (1920, 1080)}


def render(name, kind, out, draft):
    bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(7); SETS[name]()
    sc = bpy.context.scene; r = sc.render; r.engine = 'CYCLES'; y = sc.cycles; y.samples = 10 if draft else 36; y.use_denoising = True; y.max_bounces = 5; y.sample_clamp_indirect = 5
    sc.camera.data.sensor_fit = 'VERTICAL'; sc.camera.data.sensor_height = 36  # wide pictures only add room at the sides
    sc.view_settings.view_transform = 'Standard'; r.resolution_x, r.resolution_y = SIZE[kind]; r.resolution_percentage = 25 if draft else 100
    r.filepath = f'{out}/{name}-{kind}.png'; r.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a != '--draft']; os.makedirs(args[0], exist_ok=True)
    for job in args[1:] or SETS:
        name, _, kind = job.partition(':')
        for k in [kind] if kind else SIZE: render(name, k, args[0], '--draft' in sys.argv)
