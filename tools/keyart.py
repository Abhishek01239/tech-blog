"""Renders the key art for Nexivo's games with Blender (Cycles).

    uv venv v --python 3.13 && uv pip install --python v/bin/python bpy pillow
    v/bin/python tools/keyart.py OUT [--draft] [game[:wide|:tall] ...]

One small set per game, each with its own materials, light and lens, like a
photographed still. Everything is modelled in this file; no outside models,
textures or pictures are used. NUMERALS may point to a .ttf for Math Sprint.
"""
import math, os, random, sys
import bpy
from mathutils import Vector
from PIL import Image, ImageChops, ImageFilter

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


# ---------------------------------------------------------------- the sets. Each builds a scene; tall is True for the portrait frame.
def neon_snake(tall):
    """A bent-glass sign on an old brick wall."""
    w = bpy.data.materials.new('brick'); w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; b = n['Principled BSDF'].inputs
    tc, br, nz, mx, bp = [n.new(f'ShaderNode{k}') for k in ('TexCoord', 'TexBrick', 'TexNoise', 'MixRGB', 'Bump')]
    br.inputs['Color1'].default_value, br.inputs['Color2'].default_value, br.inputs['Mortar'].default_value = lin('#5a3a30'), lin('#3c2722'), lin('#1f1a19'); br.inputs['Scale'].default_value = 1; br.inputs['Brick Width'].default_value, br.inputs['Row Height'].default_value, br.inputs['Mortar Size'].default_value = .62, .21, .016
    nz.inputs['Scale'].default_value = 6; nz.inputs['Detail'].default_value = 10; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .75
    l.new(tc.outputs['Object'], br.inputs['Vector']); l.new(tc.outputs['Object'], nz.inputs['Vector']); l.new(br.outputs[0], mx.inputs[1]); l.new(nz.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], b['Base Color']); b['Roughness'].default_value = .72
    ad = n.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .35; l.new(nz.outputs[0], ad.inputs[0]); inv = n.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; l.new(br.outputs[1], inv.inputs[1]); l.new(inv.outputs[0], ad.inputs[2]); l.new(ad.outputs[0], bp.inputs['Height']); bp.inputs['Distance'].default_value = .05; l.new(bp.outputs[0], b['Normal'])
    me = bpy.data.meshes.new('wall'); me.from_pydata([(-12, -8, 0), (12, -8, 0), (12, 8, 0), (-12, 8, 0)], [], [(0, 1, 2, 3)]); done(obj(me), w, (0, 0, 0), (FLAT, 0, 0))
    def path(corners, r=.34, k=9):
        out = [corners[0]]
        for a, c, d in zip(corners, corners[1:], corners[2:]):
            u, v = [(Vector(p) - Vector(c)).normalized() for p in (a, d)]
            for j in range(k + 1): t = j / k; p = Vector(c) + u * r * (1 - t) ** 2 + v * r * t ** 2; out.append(tuple(p))
        return out + [corners[-1]]
    P = lambda pts, y=-.3: [(x, y, z) for x, z in pts]  # noqa: E731
    green, red, black = mat('#63ff9c', emit=9), mat('#ff3b30', emit=11), mat('#0c0c0d', .5)
    tube(green, P(path([(-3.1, -1.5), (-3.1, .1), (-1.9, .1), (-1.9, -1.5), (-.7, -1.5), (-.7, 1.2), (.7, 1.2), (.7, -.2), (2.1, -.2)])), .062, smooth=False)
    tube(green, P(path([(-2.86, -1.5), (-2.86, -.14), (-2.14, -.14), (-2.14, -1.74), (-.46, -1.74), (-.46, .96), (.46, .96), (.46, -.44), (2.1, -.44)], .2)), .062, smooth=False)
    tube(green, P([(-3.1, -1.5), (-2.98, -1.95), (-2.86, -1.5)]), .062, smooth=False)
    tube(green, P(path([(2.1, -.2), (2.1, .1), (3.0, .1), (3.0, -.74), (2.1, -.74), (2.1, -.44)], .2)), .062, smooth=False)
    tube(red, P([(3.12, -.32), (3.42, -.32), (3.6, -.18)]), .04, smooth=False); tube(red, P([(3.42, -.32), (3.6, -.46)]), .04, smooth=False)
    torus(mat('#fff1d0', emit=10), .085, .035, (2.68, -.3, -.12), (FLAT, 0, 0))
    torus(red, .3, .06, (2.55 if not tall else 1.6, -.3, 1.25 if not tall else 1.75), (FLAT, 0, 0)); tube(green, P([(2.55 if not tall else 1.6, 1.58 if not tall else 2.08), (2.72 if not tall else 1.77, 1.86 if not tall else 2.36)]), .04, smooth=False)
    for x, z in ((-3.1, -.6), (-1.9, -.8), (-.7, .2), (.7, .4), (-1.2, -1.5), (-2.98, -1.9), (2.55, .1), (2.6, -.74), (0, 1.2), (1.5, -.2)): cyl(mat('#8a8f92', .3, .9), .03, .3, (x, -.15, z), (FLAT, 0, 0), b=0); torus(mat('#8a8f92', .3, .9), .075, .016, (x, -.3, z), (0, FLAT, 0))
    box(black, (1.1, .28, .34), (-.1, -.14, -2.45), r=.03); tube(black, [(-.4, -.1, -2.3), (-.8, -.1, -2.1), (-1.2, -.12, -2.2), (-1.7, -.2, -1.78)], .022); tube(black, [(.4, -.1, -2.4), (1.6, -.08, -2.6), (2.4, -.08, -1.8), (2.6, -.2, -.76)], .022); tube(black, [(.4, -.1, -2.5), (3, -.06, -2.9), (6, -.06, -2.7), (9, -.06, -2.8)], .03)
    sky('#0b1016', power=.35); lamp('AREA', '#9fb6d8', 90, (-6, -5, 5), size=3)
    cam((-.4, -7.6, -.7), (1.45, 0, .4), 40) if tall else cam((-2.6, -8.3, -1.1), (.2, 0, -.1), 36, 4, (1, -.3, 0))


def block_puzzle(tall):
    """Painted wooden blocks in afternoon sun."""
    wall = mat('#cdb596', .9, bump=.25, grain=3, vary=.08); box(wall, (30, .2, 20), (0, 2.2, 6), r=0); box(mat('#b99c78', .8, bump=.2, grain=5, vary=.1), (30, 20, .2), (0, -7.7, -.1), r=0)
    paint = lambda c: mat(c, .55, bump=.22, grain=7, vary=.13, stretch=(1, 1, 7))  # noqa: E731
    red, ochre, green, cream, navy = [paint(c) for c in ('#a8321f', '#d9952b', '#24574a', '#eadfc6', '#1f3348')]
    def piece(m, cells, x=0, y=0, z=0, rot=(0, 0, 0)):
        g = group((x, y, z), rot)
        for i, j in cells: box(m, (.985, .96, .985), (i + .5, 0, j + .5), r=.035, parent=g)
        return g
    piece(red, ((0, 0), (1, 0), (0, 1), (0, 2)), -4); piece(cream, ((0, 0), (1, 0), (2, 0), (2, 1)), -2); piece(navy, ((0, 0), (0, 1), (1, 1), (1, 2)), -3, 0, 1); piece(ochre, ((0, 0), (1, 0), (1, 1), (0, 1)), 1.0); piece(green, ((0, 0), (0, 1), (0, 2), (0, 3)), 3)
    piece(ochre, ((0, 0),), -4, 0, 3)
    piece(cream, ((0, 0), (0, 1)), 2, 0, 2); piece(navy, ((0, 0),), 1, 0, 2)
    k = piece(red, ((0, 0), (0, 1), (0, 2), (1, 1)), -.95, -.05, 2.35, (0, .16, 0)); k.location = (-1.05, -.1, 2.15)
    piece(ochre, ((0, 0), (1, 0), (2, 0), (1, 1)), 4.6, -2.0, 0, (0, 0, .5)); piece(navy, ((0, 0), (1, 0)), -6.6, -1.6, 0, (0, 0, -.3))
    sky('#a9c0d6', power=.4); lamp('SUN', '#ffdcae', 5.5, (-7, -7, 7.5), (0, 0, 1), size=.012)
    cam((1.2, -13, 2.6), (-.3, 0, 2.5), 46) if tall else cam((2.6, -12, 2.5), (.35, 0, 2.15), 40)


def space_defender(tall):
    """One small ship, a fleet, and a very large planet."""
    m = bpy.data.materials.new('giant'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF'].inputs
    tc, mp, wv, r, nz = [n.new(f'ShaderNode{k}') for k in ('TexCoord', 'Mapping', 'TexWave', 'ValToRGB', 'TexNoise')]
    wv.bands_direction = 'Z'; wv.inputs['Scale'].default_value = .62; wv.inputs['Distortion'].default_value = 5; wv.inputs['Detail'].default_value = 7; wv.inputs['Detail Scale'].default_value = .9; mp.inputs['Scale'].default_value = (.35, .35, 2.4)
    e = r.color_ramp.elements; e[0].position, e[0].color = 0, lin('#8c3b1e'); e[1].position, e[1].color = 1, lin('#f0c594')
    for p, c in ((.3, '#c56a37'), (.55, '#e3a06a'), (.75, '#b45a30')): k = e.new(p); k.color = lin(c)
    l.new(tc.outputs['Generated'], mp.inputs[0]); mp.inputs['Scale'].default_value = (.8, .8, 5); l.new(mp.outputs[0], wv.inputs[0]); l.new(wv.outputs[0], r.inputs[0]); l.new(r.outputs[0], b['Base Color']); b['Roughness'].default_value = 1; b['Specular IOR Level'].default_value = 0
    bpy.ops.mesh.primitive_uv_sphere_add(segments=160, ring_count=100); done(bpy.context.object, m, (34 if not tall else 12, 150, 12 if not tall else 26), (.3, .25, 0), 62)
    hull, dark, hot = mat('#c9ccd0', .42, .5, bump=.1, grain=20, vary=.25), mat('#24272c', .5, .5, bump=.1, grain=20), mat('#8fd8ff', emit=30)
    g = group((-3.3 if not tall else -.5, 4, .25 if not tall else -3.0), (.2, .32, -.5), .62)
    prism(hull, [(-.34, -2.2), (.34, -2.2), (.5, .2), (.12, 3.4), (-.12, 3.4), (-.5, .2)], .5, parent=g, r=.09); prism(dark, [(-.2, -.4), (.2, -.4), (.13, 1.5), (-.13, 1.5)], .3, (0, 0, .24), parent=g, r=.1)
    for s in (-1, 1):
        prism(hull, [(s * x, y) for x, y in ((.4, -1.7), (2.9, -2.5), (3.0, -1.8), (.45, 1.0))][::s], .12, (0, 0, -.05), parent=g, r=.03); cyl(dark, .3, 1.9, (s * .82, -1.5, 0), (FLAT, 0, 0), parent=g); cyl(hot, .22, .06, (s * .82, -2.5, 0), (FLAT, 0, 0), b=0, parent=g)
        box(dark, (.09, 2.0, .16), (s * 2.95, -1.5, 0), r=.03, parent=g); prism(dark, [(0, 0), (.9, 0), (.35, .75), (.05, .75)][::1], .08, (s * .55, -1.2, .2), (FLAT, 0, FLAT), parent=g, r=.02)
        cyl(mat('#e8f8ff', emit=22), .13, 1.3, (s * .82, -3.1, 0), (FLAT, 0, 0), b=0, r2=.005, parent=g); cyl(mat('#4fb4ff', emit=5, alpha=.35), .2, 2.6, (s * .82, -3.75, 0), (FLAT, 0, 0), b=0, r2=.005, parent=g)
    foe = mat('#0d0c0e', .6)
    for i in range(5):
        for j in range(3):
            x, z = (7 + i * 3.7 + j * 1.0, 3.2 + j * 2.9 + i * .5) if not tall else (-1.2 + i * 2.3 + j * .6, 8 + j * 2.6 + i * .3); f = group((x, 46, z), (.25, .1, 0), .62)
            prism(foe, [(-.5, -.5), (.5, -.5), (1.5, .1), (1.9, 1.1), (1.2, .5), (.4, .7), (-.4, .7), (-1.2, .5), (-1.9, 1.1), (-1.5, .1)], .4, (0, 0, 0), (FLAT, 0, 0), r=.05, parent=f); ball(mat('#ff4a2a', emit=16), .13, (0, -.3, .05), parent=f)
    random.seed(3)
    for _ in range(420): p = Vector((random.uniform(-260, 260), 400, random.uniform(-170, 170))); ball2(p, random.choice((.22, .3, .42)))
    sky('#05070b', power=.4); lamp('SUN', '#ffe7c8', 5.2, (-30, -4, 12), (0, 6, 0), size=.01); lamp('AREA', '#c4662e', 900, (8, 14, 4), (-3, 4, -1), size=8)
    cam((0, -9, 0), (0, 4, .3), 30) if tall else cam((0, -9, 0), (0, 4, .2), 34)


def ball2(p, r):
    me = bpy.data.meshes.new('s'); a = [(1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1)]; me.from_pydata([[q * r for q in v] for v in a], [], [(0, 2, 1, 3)]); done(obj(me), mat('#f4ead8', emit=3), p, smooth=False)


def memory_match(tall):
    """Cards on a felt table by a window."""
    box(mat('#1d4636', 1, bump=.5, grain=90, vary=.12), (30, 30, .2), (0, 0, -.1), r=0)
    paper, back, ink = mat('#efe6d2', .6), mat('#8e2a22', .55), mat('#1a1c20', .6)
    rr = lambda w, h, r: [(sx * (w / 2 - r) + r * math.cos(a), sy * (h / 2 - r) + r * math.sin(a)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in [(a0 + i / 6) * FLAT for i in range(7)]]  # noqa: E731
    moon = [(math.cos(a) * .5, math.sin(a) * .5) for a in [(.9 + i / 24 * 4.5) for i in range(25)]]; moon += [(.19 + math.cos(a) * .4, .02 + math.sin(a) * .4) for a in [(5.15 - i / 24 * 4.0) for i in range(25)]]
    leaf = spline([(0, .62), (.27, .25), (.22, -.15), (0, -.42), (-.22, -.15), (-.27, .25)])
    def card(x, y, face=None, rot=0, lift=None):
        g = group((x, y, .03), (0, 0, rot)); 
        if lift: g.location.z, g.rotation_euler = lift
        plate(paper, [rr(1.5, 2.1, .13)], .03, parent=g, r=.004)
        if face is None or lift:
            z = .019 if not lift else -.019; plate(back, [rr(1.32, 1.92, .07)], .004, (0, 0, z), parent=g, r=0)
            for i in range(-3, 4):
                for j in range(-5, 6):
                    if (i + j) % 2 == 0: plate(paper, [[(.0, .085), (-.085, 0), (0, -.085), (.085, 0)]], .002, (i * .17, j * .165, z + (.003 if z > 0 else -.003)), parent=g, r=0)
        if face: plate(mat(*face[1:]), [face[0]], .004, (0, 0, .02), scale=.98, parent=g, r=0)
        return g
    M, L = (moon, '#1f3a5f', .5), (leaf, '#c23a22', .5); random.seed(5)
    for i in range(-4, 5):
        for j in range(-3, 4):
            f = M if (i, j) in ((0, 0), (2, 1)) else None
            if (i, j) == (1, -1): continue
            card(i * 1.78, j * 2.4, f, random.uniform(-.035, .035))
    card(1.78, -2.4, L, lift=(.72, (0, -.95, .05)))
    for x in (-2.6, -.2, 2.2): box(ink, (.16, .16, 14), (-7 + x * .2, -5.5 + x * 1.5, 8), (0, 0, 0), r=0)
    sky('#6d86a8', power=.22); lamp('SUN', '#ffd9a0', 6, (-7, -4.2, 5.2), (0, 0, 0), size=.02)
    cam((-.6, -5.5, 9.2), (.75, -.1, 0), 42, 5, (.8, -.6, .3)) if tall else cam((-1.8, -7.4, 6.6), (.55, .15, 0), 38, 4, (.6, -.6, .3))


def neon_racer(tall):
    """Tail lights on a wet road at the end of dusk."""
    road = mat('#17181b', .16, bump=.16, grain=2.2, coat=.4); box(road, (13, 400, .2), (0, 180, -.1), r=0); box(mat('#0c0f0e', .95, bump=1, grain=2), (400, 400, .1), (0, 180, -.16), r=0)
    line = mat('#e6dfce', .35)
    for i in range(26): box(line, (.15, 3, .012), (-1.9, i * 8 - 4, .004), r=0); box(line, (.15, 3, .012), (1.9, i * 8 - 4, .004), r=0)
    for s in (-1, 1):
        box(line, (.16, 400, .012), (s * 5.7, 180, .004), r=0); box(mat('#8b9096', .3, .9), (.07, 400, .34), (s * 6.5, 180, .72), r=.02)
        for i in range(40): box(mat('#54585d', .5, .7), (.09, .12, .8), (s * 6.56, i * 5 - 5, .4), r=.01)
        for i in range(14):
            y = 10 + i * 19; cyl(mat('#1b1d20', .6), .08, 9, (s * 8.2, y, 4.5), b=0); box(mat('#1b1d20', .6), (2.2, .1, .09), (s * 7.2, y, 9), r=.01); box(mat('#ffc37a', emit=26), (.9, .28, .06), (s * 6.5, y, 8.93), r=.01)
    paint, glass, trim, red = mat('#7d1912', .2, .35, coat=1), mat('#050608', .05, coat=1), mat('#0b0c0e', .4), mat('#ff2316', emit=17)
    g = group((1.0, 1.5, 0) if not tall else (.1, 2, 0), (0, 0, -.06))
    def shell(m, prof, w, r=.1, z=0, taper=1): # side profile (y, z) across the width, narrower at the top when tapered
        n = len(prof); top = max(p[1] for p in prof); low = min(p[1] for p in prof); k = [1 - (1 - taper) * (p[1] - low) / (top - low) for p in prof]; v = [(-w / 2 * q, y, zz + z) for (y, zz), q in zip(prof, k)] + [(w / 2 * q, y, zz + z) for (y, zz), q in zip(prof, k)]
        me = bpy.data.meshes.new('shell'); me.from_pydata(v, [], [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]); me.update(); o = obj(me); bpy.context.view_layer.objects.active = o; return done(bevel(o, r, 5), m, parent=g)
    shell(paint, [(-2.16, .24), (-2.28, .56), (-2.2, .93), (-1.2, 1.0), (1.0, .88), (2.2, .62), (2.3, .26)], 2.05, .11, taper=.93); shell(glass, [(-1.75, .94), (-.75, 1.36), (.15, 1.38), (1.15, .88)], 1.72, .1, taper=.74); shell(paint, [(-.95, 1.31), (-.7, 1.4), (.1, 1.415), (.3, 1.33)], 1.36, .04, taper=.92)
    box(trim, (1.96, .2, .24), (0, -2.24, .4), r=.05, parent=g); box(trim, (1.84, .06, .22), (0, -2.27, .78), r=.03, parent=g); box(red, (1.7, .05, .035), (0, -2.31, .8), r=.012, parent=g)
    for s in (-1, 1):
        box(red, (.36, .05, .11), (s * .7, -2.31, .8), r=.03, parent=g); cyl(trim, .34, .28, (s * .82, -1.35, .34), (0, FLAT, 0), parent=g, b=.06); cyl(trim, .34, .28, (s * .82, 1.4, .34), (0, FLAT, 0), parent=g, b=.06); cyl(mat('#9a9da1', .25, 1), .06, .1, (s * .55, -2.35, .36), (FLAT, 0, 0), parent=g); box(paint, (.2, .12, .12), (s * 1.02, .55, 1.0), r=.05, parent=g)
    box(paint, (1.72, .3, .04), (0, -2.12, 1.2), (.12, 0, 0), r=.015, parent=g); [box(trim, (.05, .16, .24), (s * .6, -2.08, 1.08), r=.01, parent=g) for s in (-1, 1)]; box(mat('#e9e3d4', .5), (.46, .02, .12), (0, -2.355, .56), r=.005, parent=g)
    for x, y in ((-3.8, 34), (-3.6, 62), (3.7, 52), (-.2, 95)):
        for s in (-.65, .65): ball(red, .1, (x + s, y, .75), scale=(1.8, .5, .7)) if x > -1 else ball(mat('#ffeccc', emit=60), .11, (x + s, y, .65))
    for i in range(34): box(mat('#0a0d12', 1), (random.uniform(9, 22), 6, random.uniform(5, 26)), (-190 + i * 11.5, 370, 5), r=0)
    sky('#e2733a', '#101b2e', .75, mid=(.12, '#5b4a5c')); lamp('AREA', '#ff9b5c', 900, (-7, 14, 5), (1, 1, .8), size=4); lamp('AREA', '#7f9cc8', 260, (6, -6, 6), (1, 0, .6), size=5)
    cam((-1.3, -7.4, .95), (.35, 2, 1.55), 34) if tall else cam((-2.6, -7.0, .82), (.1, 3, 1.3), 34)


def lantern_maze(tall):
    """A stone maze from above, and one lantern."""
    n = 21; random.seed(11); open_ = {(1, 1)}; st = [(1, 1)]
    while st:
        x, y = st[-1]; o = [(dx, dy) for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2)) if 0 < x + dx < n and 0 < y + dy < n and (x + dx, y + dy) not in open_]
        if not o: st.pop(); continue
        dx, dy = random.choice(o); open_ |= {(x + dx // 2, y + dy // 2), (x + dx, y + dy)}; st.append((x + dx, y + dy))
    c = n // 2; open_ |= {(c, c), (c + 1, c), (c, c + 1), (c - 1, c), (c, c - 1), (c + 1, c + 1)}; stone = [mat(k, .92, bump=.7, grain=5, vary=.3) for k in ('#6f6a62', '#7d776d', '#635f5a')]; moss = mat('#3d4a33', 1, bump=1, grain=12, vary=.4)
    box(mat('#4a4640', .95, bump=.8, grain=4, vary=.35), (90, 90, .2), (0, 0, -.1), r=0)
    for x in range(-8, n + 8):
        for y in range(-8, n + 8):
            u, v = (x % (n - 1), y % (n - 1))
            if (u, v) in open_ or (x - c, y - c) in ((0, 0), (1, 0), (0, 1), (-1, 0), (0, -1), (1, 1)): continue
            h = random.uniform(1.12, 1.3); box(random.choice(stone), (.985, .985, h), (x - c, y - c, h / 2), (0, 0, random.uniform(-.012, .012)), r=.05)
            if random.random() < .12: box(moss, (random.uniform(.3, .8), random.uniform(.3, .8), .05), (x - c + random.uniform(-.1, .1), y - c + random.uniform(-.1, .1), h + .01), r=.02)
    brass, glow = mat('#3a2c1a', .35, .8), mat('#ffb65a', emit=26); g = group((.15, .1, 0), (0, 0, .5), .8)
    cyl(brass, .27, .07, (0, 0, .04), parent=g); cyl(brass, .25, .05, (0, 0, .62), parent=g); cyl(brass, .25, .2, (0, 0, .74), r2=.06, parent=g); torus(brass, .13, .018, (0, 0, .97), (FLAT, 0, 0), parent=g); ball(glow, .1, (0, 0, .3), scale=(1, 1, 1.5), parent=g)
    for i in range(4): cyl(brass, .018, .56, (.2 * math.cos(i / 4 * T), .2 * math.sin(i / 4 * T), .33), b=0, parent=g)
    lamp('POINT', '#ff9d42', 330, (.15, .1, 1.0), size=.05); lamp('POINT', '#ffa54e', 70, (.15, .1, .26), size=.05)
    for x, y in ((5, -2), (-5, 3), (-3, -4), (6, 4)):
        q = min(((a - c, b - c) for a, b in open_), key=lambda p: (p[0] - x) ** 2 + (p[1] - y) ** 2); k = [(math.cos(i / 6 * T) * .13, math.sin(i / 6 * T) * .13) for i in range(6)]
        me = bpy.data.meshes.new('k'); me.from_pydata([(a, b, .22) for a, b in k] + [(0, 0, .52), (0, 0, 0)], [], [(i, (i + 1) % 6, 6) for i in range(6)] + [((i + 1) % 6, i, 7) for i in range(6)]); done(obj(me), mat('#9fe3e0', .1, emit=2.4), (*q, .03), smooth=False); lamp('POINT', '#8fe0e6', 9, (*q, .7), size=.1)
    sky('#273a55', power=.26); lamp('SUN', '#8fb0de', .75, (8, 9, 12), size=.02)
    cam((-1.0, -6.4, 9.6), (.1, .55, 0), 40) if tall else cam((-2.8, -8.2, 8.0), (.8, .55, 0), 36, 6, (0, 0, .5))


def four_line_duel(tall):
    """A steel rack with the sun behind it."""
    frame, red, ivory = mat('#1f3a44', .38, .3, bump=.08, grain=30, vary=.06), mat('#c33a22', .34, coat=.35), mat('#ece0c4', .36, coat=.35); C, R = 7, 6
    holes = [circle(.41, i - 3, j - 2.5, 64) for i in range(C) for j in range(R)]; edge = [(x * 3.72, y * 3.2) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
    for y in (-.19, .19): plate(frame, [edge] + holes, .06, (0, y, 3.4), (FLAT, 0, 0), r=.018)
    for s in (-1, 1): box(frame, (.16, .5, 7.2), (s * 3.78, 0, 3.4), r=.05); box(frame, (.5, 2.6, .22), (s * 3.78, 0, .02), r=.06)
    box(frame, (7.5, .46, .1), (0, 0, .2), r=.03)
    cols = ['RIIR', 'IRR', 'RRIRI', 'IIRR', 'RIR', 'IR', 'I']
    for i, s in enumerate(cols):
        for j, k in enumerate(s): p = (i - 3, 0, j - 2.5 + 3.4); cyl(red if k == 'R' else ivory, .46, .2, p, (FLAT, 0, 0), b=.03); [torus(red if k == 'R' else ivory, .3, .02, (p[0], y, p[2]), (FLAT, 0, 0)) for y in (-.1, .1)]
    cyl(red, .46, .2, (2, 0, 7.75), (FLAT, .3, 0), b=.03); torus(red, .3, .02, (2, -.1, 7.75), (FLAT, 0, 0))
    for m, x, y, r in ((ivory, -2.4, -2.6, 0), (red, -1.7, -3.1, 0), (red, 3.0, -3.3, 0)): cyl(m, .46, .2, (x, y, .02), (0, 0, r), b=.03); torus(m, .3, .02, (x, y, .12))
    cyl(ivory, .46, .2, (-2.0, -2.75, .2), (.12, .2, 0), b=.03)
    box(mat('#c9a47c', .6, bump=.15, grain=3, vary=.12, stretch=(1, 9, 1)), (60, 60, .2), (0, 0, -.2), r=0); sky('#d98d4e', '#e9c79a', .55); lamp('SUN', '#ffd6a0', 5, (3.5, 8, 6.2), (0, 0, 0), size=.015); lamp('AREA', '#c8d6e6', 420, (-4, -9, 6), (0, 0, 3), size=6)
    cam((-1.6, -11.8, 4.2), (.1, 0, 4.0), 40) if tall else cam((-4.4, -9.6, 1.7), (.6, 0, 3.3), 36, 5, (0, 0, 3))


def hoop_shot(tall):
    """Under the net, looking up."""
    rim, net, ball_ = mat('#d2411c', .4, .3), mat('#f2ede2', .8), mat('#c1571f', .7, bump=.9, grain=60, vary=.12); torus(rim, .95, .055, (0, 0, 4))
    for i in range(12): a = i / 12 * T; torus(rim, .05, .013, (.95 * math.cos(a), .95 * math.sin(a), 3.93), (FLAT, 0, a))
    N = 12; ring = [(.95, 3.92), (.86, 3.6), (.74, 3.28), (.62, 2.98), (.56, 2.7), (.6, 2.44)]
    for i in range(N):
        for s in (0, 1): tube(net, [(r * math.cos(a), r * math.sin(a), z) for k, (r, z) in enumerate(ring) for a in [(i + (k % 2) * (.5 if s else -.5)) / N * T]], .019, smooth=False)
    box(mat('#eef0ee', .3), (4.6, .12, 2.9), (0, 1.62, 5.1), r=.03); [box(mat('#2a2f36', .5), s, p, r=.01) for s, p in (((1.5, .02, .08), (0, 1.55, 4.55)), ((1.5, .02, .08), (0, 1.55, 5.5)), ((.08, .02, 1.0), (-.72, 1.55, 5.02)), ((.08, .02, 1.0), (.72, 1.55, 5.02)))]; box(rim, (.42, .72, .1), (0, 1.25, 3.96), r=.03)
    for s in (-1, 1): tube(mat('#5a6068', .4, .8), [(s * .5, 1.7, 4.6), (s * .5, 5.5, 3.2)], .07, smooth=False)
    b = group((-.42, -.5, 5.35), (.5, .5, .2)); ball(ball_, .76, parent=b); seam = mat('#1c1512', .7)
    for r in ((0, 0, 0), (FLAT, 0, 0)): torus(seam, .757, .013, rot=r, parent=b)
    for s in (-1, 1): tube(seam, [tuple(Vector((s * (.36 + .22 * math.cos(2 * a)), .7 * math.cos(a), .7 * math.sin(a))).normalized() * .757) for a in [i / 60 * T for i in range(60)]], .013, True, smooth=False, parent=b)
    sky('#7fb4d6', '#1d5f9c', .95); lamp('SUN', '#fff0d2', 5.5, (-5, -3.2, 4.4), (0, 0, 0), size=.01); lamp('AREA', '#d9c39a', 120, (1, -3, 0), (0, 0, 4), size=5)
    cam((.6, -2.6, .1), (-.02, .1, 4.25), 33) if tall else cam((1.6, -3.4, .7), (.1, .25, 4.1), 30)


def math_sprint(tall):
    """A sum standing on a running track at the end of the day."""
    box(mat('#a63d26', .92, bump=.6, grain=55, vary=.16), (80, 80, .2), (0, 0, -.1), r=0); white = mat('#efe9dc', .7, bump=.2, grain=20)
    g = group((0, 0, 0), (0, 0, -.42))
    for i in range(-9, 10): box(white, (80, .09, .012), (0, i * 1.72, .004), r=0, parent=g)
    for i in range(3): words(white, str(3 + i), 1.1, .008, Vector((math.cos(-.42) * -6.1 - math.sin(-.42) * (.86 - 1.72 * (i - 0) + 0), math.sin(-.42) * -6.1 + math.cos(-.42) * (.86 - 1.72 * i), .01)), (0, 0, -.42 - FLAT), r=0)
    stone, dark = mat('#f1e7d3', .75, bump=.12, grain=9, vary=.05), mat('#17324a', .6, bump=.1, grain=9)
    for ch, x, y, m, z in ((('7', -1.35, 2.7, stone, 2.9), ('×', .15, .6, dark, 1.9), ('8', 1.1, -1.7, stone, 2.9)) if tall else (('7', -2.9, .35, stone, 2.9), ('×', -.75, -.2, dark, 1.9), ('8', 1.7, -.2, stone, 2.9))): words(m, ch, z if ch != '×' else 2.3, .62, (x, y, 1.03 if ch != '×' else .62), (FLAT, 0, .12 if ch == '7' else -.1), r=.03)
    for z in (() if tall else (.5, 1.18)): box(dark, (1.25, .5, .27), (4.35, -.7, z), (0, 0, -.16), r=.03)
    for k in (() if tall else (-.4, .4)): cyl(dark, .045, 1.1, (4.35 + k, -.7 - k * .16, .55), b=0)
    sky('#e7b98c', '#6a8db3', .42); lamp('SUN', '#ffcf94', 5.8, (8.5, 5.0, 4.0), (0, 0, 0), size=.012); lamp('AREA', '#a9c0de', 260, (-6, -9, 7), (0, 0, 1), size=7)
    cam((-1.4, -10.6, 9.4), (-.35, .1, .75), 60) if tall else cam((-3.0, -10.2, 5.8), (.45, -.25, .75), 38)


def mandala_studio(tall):
    """Nine sheets of cut paper."""
    def leaf(R, a, w, h):
        """A pointed petal: starts at radius R, w wide and h long."""
        o = [(w * math.sin(math.pi * t ** .8) * k, R + h * t) for k in (1, -1) for t in ([i / 16 for i in range(17)] if k == 1 else [i / 16 for i in range(15, 0, -1)])]; return [(x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)) for x, y in o]
    P = lambda c: mat(c, .95, bump=.25, grain=120)  # noqa: E731
    box(P('#e9dfcd'), (40, 40, .1), (0, 0, -.62), r=0); z = -.5
    for n, R, w, h, c, slit in ((24, 3.3, .5, 2.7, '#6f1a19', 0), (24, 3.0, .46, 2.35, '#b23a24', .5), (16, 2.2, .62, 2.35, '#d9772f', 0), (16, 1.9, .52, 1.95, '#e9a93f', .5), (12, 1.2, .6, 1.9, '#1f4d4a', 0), (12, .9, .5, 1.6, '#f4e6c6', .5), (8, .3, .5, 1.45, '#b23a24', 0), (8, .2, .38, 1.0, '#f0d08a', .5)):
        for i in range(n):
            a = (i + slit) / n * T; plate(P(c), [leaf(R, a, w, h), leaf(R + h * .34, a, w * .34, h * .44)], .03, (0, 0, z + (i % 2) * .035), r=.003)
        z += .13
    cyl(P('#1f4d4a'), .42, .04, (0, 0, z), b=0); cyl(P('#f7f0e0'), .2, .04, (0, 0, z + .05), b=0)
    sky('#c9d3e0', power=.3); lamp('SUN', '#ffe6bf', 5.2, (-8, 5, 4.6), (0, 0, 0), size=.02)
    cam((.7, -4.2, 11.0), (.75, .1, 0), 40) if tall else cam((2.2, -6.8, 7.4), (1.1, .1, -.1), 40, 5, (.6, -.8, .3))


def shadow_shift(tall, wide=False):
    """A paper theatre: a small puppet, and what its lantern throws on the wall."""
    ink, edge, red = mat('#0f0b10', .9), mat('#e8c58c', .8), mat('#8e1c14', .85); wall = mat('#d99a55', .95, bump=.5, grain=26, vary=.1); box(wall, (40, .1, 24), (0, 3.2, 8), r=0)
    for i in range(-6, 7): box(mat(('#3a2016', '#33190f', '#40251a')[i % 3], .55, bump=.3, grain=4, vary=.25, stretch=(9, .6, 1)), (1.98, 14, .2), (i * 2, -3.2, -.1), r=.012)
    hood = spline([(-.42, 0), (-.44, .55), (-.34, 1.12), (-.36, 1.45), (-.3, 1.78), (-.08, 2.02), (-.24, 2.24), (-.5, 2.2), (-.18, 2.46), (.16, 2.28), (.36, 1.92), (.36, 1.52), (.3, 1.12), (.42, .55), (.44, 0)], 8); face = circle(.17, .15, 1.62, 40)
    x = -1.35 if not tall else -.75; w = group((x, .35, .28), (FLAT, 0, -.12), .82)
    plate(edge, [hood], .05, scale=1.0, parent=w, r=.028); plate(ink, [hood], .124, parent=w, r=.002); plate(edge, [face], .02, (0, 0, .07), parent=w, r=0); [plate(ink, [circle(.03, k, 1.63, 20)], .01, (0, 0, .084), parent=w, r=0) for k in (.1, .23)]
    plate(red, [spline([(-.36, 1.42), (.34, 1.42), (.33, 1.2), (-.3, 1.2), (-.75, 1.02), (-1.25, 1.12), (-1.3, 1.36), (-.8, 1.3)])], .05, (0, 0, .072), parent=w, r=.004); [plate(ink, [[(k - .07, -.3), (k + .07, -.3), (k + .07, .1), (k - .07, .1)]], .08, parent=w, r=.004) for k in (-.18, .18)]
    ghost = spline([(-1.0, -.2), (-1.12, 1.4), (-.92, 2.8), (-.62, 3.85), (.0, 4.75), (.5, 4.0), (.86, 2.9), (1.04, 1.4), (1.0, -.2), (.66, .22), (.34, -.2), (0, .22), (-.34, -.2), (-.66, .22)], 10); sx = 1.55 if not tall else .75; s = 1.18 if not tall else 1.22
    plate(mat('#170d1f', 1), [ghost], .02, (sx, 3.1, .35), (FLAT, 0, 0), scale=s, r=0); plate(mat('#2b1626', 1, alpha=.45), [[(a * 1.035, b * 1.02 - .03) for a, b in ghost]], .01, (sx, 3.13, .35), (FLAT, 0, 0), scale=s, r=0)
    for k in (-.2, .3): ball(mat('#7ff0dc', emit=6), .12 * s, (sx + k * s, 3.02, .35 + 3.1 * s), scale=(.62, .2, 1.25))
    brass, glow = mat('#2a1d12', .4, .8), mat('#ffd08a', emit=16); lx = x - 1.7 if not tall else x - 1.05; g = group((lx, -.75, 0), scale=.95)
    cyl(brass, .32, .09, (0, 0, .05), parent=g); cyl(brass, .3, .06, (0, 0, .85), parent=g); cyl(brass, .3, .26, (0, 0, 1.0), r2=.06, parent=g); torus(brass, .16, .022, (0, 0, 1.27), (FLAT, 0, 0), parent=g); ball(glow, .13, (0, 0, .42), scale=(1, 1, 1.6), parent=g); [cyl(brass, .02, .8, (.25 * math.cos(i / 4 * T + .5), .25 * math.sin(i / 4 * T + .5), .45), b=0, parent=g) for i in range(4)]
    o = lamp('POINT', '#ff9f4a', 400, (lx, -1.3, 1.9), size=.12)
    cut = mat('#1a0f16', .95)  # paper scenery at the edges of the stage
    for m, pts, y in ((cut, [(-14, -1), (-14, 9), (-6.0, 9), (-6.5, 6.6), (-5.7, 5), (-6.3, 3), (-5.5, 1.4), (-5.8, -1)], -1.6), (cut, [(9, -1), (5.2, -1), (5.7, 1.6), (5.0, 3.4), (5.9, 5.4), (5.4, 7.4), (6.1, 9), (9, 9)], -1.6), (cut, [(-9, 6.7), (-4, 6.25), (0, 6.7), (4, 6.2), (9, 6.7), (9, 11), (-9, 11)], -1.4)):
        if not tall: plate(m, [pts], .05, (0, y, 0), (FLAT, 0, 0), r=.004)
    sky('#2a1f38', power=.3); lamp('AREA', '#7a5fd0', 260, (7.5, -4, 6), (4.5, 3, 3), size=4)
    for q in bpy.data.objects:  # the wall shows the shade, not a second shadow of the puppet
        if q.parent == w: q.visible_shadow = False
    if wide: cam((-1.2, -12.4, 2.1), (-1.2, 0, 2.62), 35); bpy.context.scene.camera.data.shift_x = -.14
    elif tall: cam((.0, -10.2, 2.2), (-.15, 0, 2.75), 42)
    else: cam((-.3, -11.6, 2.1), (.05, 0, 2.66), 41)


SETS = {f.__name__.replace('_', '-'): f for f in (neon_snake, block_puzzle, space_defender, memory_match, neon_racer, lantern_maze, four_line_duel, hoop_shot, math_sprint, mandala_studio, shadow_shift)}


# ---------------------------------------------------------------- render
def develop(im, glow=.35):
    """Halation around bright light, a slight falloff and film grain."""
    s = im.convert('RGB'); hot = s.point(lambda v: max(0, v - 205) * 4); out = s
    for r, k in ((s.width / 120, .4), (s.width / 28, .32)): out = ImageChops.screen(out, hot.filter(ImageFilter.GaussianBlur(r)).point(lambda v, k=k: v * k * glow))
    noise = Image.effect_noise(s.size, 9).convert('RGB'); return ImageChops.overlay(out, noise)


def render(job, out, draft):
    bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(7); sc = bpy.context.scene; name, _, kind = job.partition(':'); tall = kind == 'tall'; 
    if kind == 'feature': SETS[name](False, True)
    else: SETS[name](tall)
    W, H = (960, 1280) if tall else (2400, 1200) if kind == 'feature' else (1600, 1000); sc.render.engine = 'CYCLES'; y = sc.cycles; y.samples = 20 if draft else 44; y.use_denoising = True; y.max_bounces = 7; y.sample_clamp_indirect = 5; y.caustics_reflective = y.caustics_refractive = False
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 34 if draft else 100
    f = f'{out}/{name}-{kind}.png'; sc.render.filepath = f; sc.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True); develop(Image.open(f)).save(f)


if __name__ == '__main__':
    args = [a for a in sys.argv[2:] if a != '--draft']; os.makedirs(sys.argv[1], exist_ok=True)
    for j in [j for a in args or SETS for j in ([a] if ':' in a else [f'{a}:wide', f'{a}:tall'] + ([f'{a}:feature'] if a == 'shadow-shift' else []))]: render(j, sys.argv[1], '--draft' in sys.argv)
