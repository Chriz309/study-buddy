"""Renders the study desk behind the Study Buddy window (assets/scene/*.webp), once per time of day.

One 3D scene (a wooden desk, a lamp, books and a mug in front of rolling hills with a dam), four lights.
The buddy is not in the picture: the window draws the real sprite on the desk (src/settings/scene.js).

  pip install bpy pillow numpy
  python scripts/render_scene.py <out dir> [dawn day dusk night] [--w 1920] [--spp 160]
"""
import math, os, random, sys
import bpy, numpy as np
from mathutils import Vector

ARGS = sys.argv[1:]
def opt(name, d):
    return type(d)(ARGS[ARGS.index(name) + 1]) if name in ARGS else d
OUT = ARGS[0]
W, SPP = opt('--w', 1920), opt('--spp', 160)
LIGHTS = [a for a in ARGS[1:] if a in ('dawn', 'day', 'dusk', 'night')] or ['dawn', 'day', 'dusk', 'night']
random.seed(7); rng = np.random.default_rng(7)


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c] + [1]


# ---------- small node helpers ----------
def mat(name, color='#808080', rough=.5, metal=0., emit=None, strength=0., coat=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(color); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = srgb(emit); b.inputs['Emission Strength'].default_value = strength
    return m


def add(obj, m, bevel=0., smooth=True):
    obj.data.materials.append(m)
    if bevel:
        b = obj.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; b.limit_method = 'ANGLE'
    if smooth:
        for p in obj.data.polygons: p.use_smooth = True
        if bevel: obj.modifiers.new('wn', 'WEIGHTED_NORMAL')
    return obj


def box(x, y, z, sx, sy, sz, m, rot=0., bevel=.002):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + sz / 2), rotation=(0, 0, rot)); o = bpy.context.object
    o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return add(o, m, bevel)


def lathe(profile, m, loc=(0, 0, 0), rot=(0, 0, 0), n=72):
    """profile: [(radius, z)] turned around z"""
    v, f = [], []
    for r, z in profile:
        for i in range(n):
            a = 2 * math.pi * i / n; v.append((r * math.cos(a), r * math.sin(a), z))
    for j in range(len(profile) - 1):
        for i in range(n): f.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    me = bpy.data.meshes.new('l'); me.from_pydata(v, [], f); me.update()
    o = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = rot
    return add(o, m)


def tube(points, r, m):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6
    s = c.splines.new('POLY'); s.points.add(len(points) - 1)
    for p, q in zip(s.points, points): p.co = (*q, 1)
    o = bpy.data.objects.new('t', c); bpy.context.collection.objects.link(o); o.data.materials.append(m); return o


# ---------- the desk ----------
def wood():
    m = mat('wood', rough=.56, coat=.03); nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.6, 26, 26)
    n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 2.2; n1.inputs['Detail'].default_value = 9; n1.inputs['Distortion'].default_value = .5
    mp2 = N.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value = (5, 170, 170)
    n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 2.5; n2.inputs['Detail'].default_value = 5
    r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    e[0].position = .28; e[0].color = srgb('#8a5c38'); e[1].position = .74; e[1].color = srgb('#c8935c'); x = e.new(.5); x.color = srgb('#ab7646')
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = .35
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .09; bp.inputs['Distance'].default_value = .002
    L.new(tc.outputs['Object'], mp.inputs[0]); L.new(tc.outputs['Object'], mp2.inputs[0]); L.new(mp.outputs[0], n1.inputs[0]); L.new(mp2.outputs[0], n2.inputs[0])
    L.new(n1.outputs[0], r.inputs[0]); L.new(r.outputs[0], mx.inputs['A']); L.new(n2.outputs[0], mx.inputs['B']); L.new(mx.outputs['Result'], b.inputs['Base Color'])
    L.new(n2.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m


def book(x, y, z, w, d, h, color, rot):
    """a closed book lying flat, spine towards us"""
    cover = mat('cover', color, .55); paper = mat('paper', '#efe6d2', .9); t = .0028
    R = lambda px, py: (x + px * math.cos(rot) - py * math.sin(rot), y + px * math.sin(rot) + py * math.cos(rot))
    box(*R(0, 0), z, w, d, t, cover, rot, .001); box(*R(0, 0), z + h - t, w, d, t, cover, rot, .001)
    box(*R(0, -d / 2 + t / 2), z, w, t * 1.6, h, cover, rot, .0016); box(*R(0, .002), z + t, w - .008, d - .01, h - 2 * t, paper, rot, .0004)
    band = mat('band', '#e6c27a', .35, .7)
    for k in (-.38, .38): box(*R(k * w, -d / 2 - t * .32), z + .0005, .0035, .0006, h - .001, band, rot, 0)
    return z + h


def desk():
    box(0, -.35, -.05, 4.2, 1.72, .05, wood(), 0, .006)
    # books
    z = 0
    for w, d, h, c, r, dx in [(.205, .145, .026, '#1f4a5c', .07, 0), (.19, .135, .021, '#b5472f', -.06, .006), (.175, .125, .029, '#e3b04b', .1, -.004), (.15, .11, .017, '#31584a', -.14, .004)]:
        z = book(.335 + dx, .1, z, w, d, h, c, r)
    # mug with pencils
    mug = mat('mug', '#e9e4da', .25, coat=.5); mx, my = .2, .235
    lathe([(0, 0), (.027, 0), (.03, .003), (.031, .08), (.0305, .082), (.0285, .08), (.0275, .006), (0, .006)], mug, (mx, my, 0))
    for i, (a, t, c) in enumerate([(.3, .2, '#e0a030'), (1.7, .22, '#c8432f'), (2.9, .17, '#2f6f8f'), (4.4, .24, '#3b7a57')]):
        dx, dy = math.cos(a), math.sin(a); L = .125 + .012 * (i % 3)
        p0 = Vector((mx - dx * .012, my - dy * .012, .01)); p1 = Vector((mx + dx * .022, my + dy * .018, L)); u = (p1 - p0).normalized()
        tube([p0, p1], .0034, mat('pc', c, .4)); tube([p1, p1 + u * .007], .0025, mat('pw', '#e9cfa4', .7))
    # lamp: behind the books, shade over them
    metal = mat('lampmetal', '#1d2b33', .3, .35, coat=.4); brass = mat('brass', '#c79a4b', .25, 1)
    bx, by = .47, .25
    lathe([(0, 0), (.062, 0), (.064, .004), (.06, .012), (.012, .018), (0, .018)], metal, (bx, by, 0))
    elbow = (bx + .035, by + .03, .165); head = (bx - .11, by - .075, .252)
    tube([(bx, by, .015), elbow], .0048, metal); tube([elbow, head], .0048, metal)
    for p in (elbow, head):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.0095, location=p); add(bpy.context.object, brass)
    tilt = (math.radians(-17), math.radians(34), 0)
    shade_in = mat('shadein', '#f4ead2', .6)
    lathe([(.014, .03), (.02, .026), (.032, .006), (.062, -.052), (.064, -.055)], metal, head, tilt); lathe([(.012, .026), (.03, .004), (.061, -.054)], shade_in, head, tilt)
    bulb = mat('bulb', '#fff2d8', .4, emit='#ffc37a', strength=0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.016, location=(head[0] - .006, head[1], head[2] - .024)); add(bpy.context.object, bulb).visible_glossy = False   # no white spot on the desk
    ld = bpy.data.lights.new('lamp', 'SPOT'); ld.color = (1, .62, .3); ld.spot_size = math.radians(140); ld.spot_blend = .75; ld.shadow_soft_size = .022
    lo = bpy.data.objects.new('lamp', ld); bpy.context.collection.objects.link(lo); lo.visible_glossy = False; lo.location = (head[0] - .026, head[1] - .012, head[2] - .04)
    lo.rotation_euler = (math.radians(-24), math.radians(38), 0)
    return bulb, ld


# ---------- the view ----------
def noise2(x, y, seed):
    r = np.random.default_rng(seed); p = r.uniform(0, 1, (256, 256)); xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); xf, yf = x - xi, y - yi
    s = lambda t: t * t * t * (t * (t * 6 - 15) + 10); u, v = s(xf), s(yf); g = lambda a, b: p[a % 256, b % 256]
    return (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) + (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v


def ground(x, y):
    """height of the land, in metres; the desk looks along +y from a hill"""
    d = np.maximum(y, 1)
    h = sum(a * (noise2(x / s + 9, y / s + 5, k) - .5) for k, (s, a) in enumerate([(900, 150), (380, 62), (150, 20), (60, 5), (22, 1.3)]))
    far = np.clip((d - 900) / 2600, 0, 1); ridge = 1 - np.abs(noise2(x / 1100 + 3, y / 1000 + 8, 40) * 2 - 1)
    return -62 + h * (.45 + .6 * far) + far ** 1.3 * (70 + 190 * ridge ** 2) + 30 * np.exp(-d / 90)


WATER = -74
def land(haze):
    ys = np.concatenate([np.linspace(6, 400, 150, endpoint=False), np.geomspace(400, 6500, 330)]); nx = 460; v = []
    for y in ys:
        half = 60 + y * .78; xs = np.linspace(-half, half, nx); v.append(np.stack([xs, np.full(nx, y), ground(xs, np.full(nx, y))], 1))
    v = np.concatenate(v); ny = len(ys); i = np.arange(nx * ny).reshape(ny, nx)
    f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new('land'); me.from_pydata(v.tolist(), [], f.tolist()); me.update(); o = bpy.data.objects.new('land', me); bpy.context.collection.objects.link(o)
    g = hazy('grass', haze, [('#3f5a2c', .32), ('#6f7d3a', .5), ('#a8964f', .68)], 1 / 130.); add(o, g)
    w = hazy('water', haze, None, 0, water=True); bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 3200, WATER)); bpy.context.object.scale = (9000, 6400, 1); add(bpy.context.object, w)
    # trees: soft clumps, thicker in the valleys
    leaf = [hazy('leaf%d' % k, haze, [(c, .4), (c2, .62)], 1 / 4.) for k, (c, c2) in enumerate([('#22391d', '#3e5a2a'), ('#2c4420', '#56692f')])]
    base = []
    for k in range(4):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1, location=(0, -900, 0)); t = bpy.context.object; co = np.array([q.co for q in t.data.vertices])
        b = 1 + .45 * (noise2(co[:, 0] * 2.1 + 20 * k + 9, co[:, 1] * 2.1 + co[:, 2] * 1.7 + 9, 60 + k) - .5); co *= b[:, None]; co[:, 2] *= .82
        for q, c in zip(t.data.vertices, co): q.co = c
        add(t, leaf[k % 2]); base.append(t.data)
    n = 0
    while n < 5200:
        y = 70 * math.exp(rng.uniform(0, 3.9)); x = rng.uniform(-1, 1) * (40 + y * .7); z = float(ground(np.array([x]), np.array([y]))[0])
        if z < WATER + 1.5: continue
        if noise2(np.array([x / 90 + 4]), np.array([y / 120 + 2]), 77)[0] < .46 + .1 * rng.uniform(): continue
        o = bpy.data.objects.new('tree', base[n % 4]); s = rng.uniform(2.2, 5.2); o.location = (x, y, z + s * .5); o.scale = (s * rng.uniform(.9, 1.3), s, s * rng.uniform(.8, 1.25)); o.rotation_euler[2] = rng.uniform(0, 6.28)
        bpy.context.collection.objects.link(o); n += 1


def hazy(name, haze, ramp, scale, water=False):
    """a surface that fades into the colour of the air with distance"""
    m = mat(name, '#1b3346' if water else '#55663a', .06 if water else .95); nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']
    b.inputs['Specular IOR Level'].default_value = .5 if water else .1
    geo = N.new('ShaderNodeNewGeometry')
    if ramp:
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 8; r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
        e[0].color = srgb(ramp[0][0]); e[0].position = ramp[0][1]; e[1].color = srgb(ramp[-1][0]); e[1].position = ramp[-1][1]
        for c, p in ramp[1:-1]: q = e.new(p); q.color = srgb(c)
        L.new(geo.outputs['Position'], n.inputs[0]); L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
    else:
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = .09; n.inputs['Detail'].default_value = 3; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .12; bp.inputs['Distance'].default_value = .5
        L.new(geo.outputs['Position'], n.inputs[0]); L.new(n.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    cam = N.new('ShaderNodeCameraData'); ex = N.new('ShaderNodeMath'); ex.operation = 'MULTIPLY'; ex.inputs[1].default_value = -1 / haze['dist']
    p = N.new('ShaderNodeMath'); p.operation = 'EXPONENT'; inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; top = N.new('ShaderNodeMath'); top.operation = 'MULTIPLY'; top.inputs[1].default_value = haze['max']
    em = N.new('ShaderNodeEmission'); em.inputs[0].default_value = srgb(haze['color']); em.inputs[1].default_value = haze['strength']; mx = N.new('ShaderNodeMixShader')
    L.new(cam.outputs['View Distance'], ex.inputs[0]); L.new(ex.outputs[0], p.inputs[0]); L.new(p.outputs[0], inv.inputs[1]); L.new(inv.outputs[0], top.inputs[0]); L.new(top.outputs[0], mx.inputs[0])
    L.new(b.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N['Material Output'].inputs[0]); return m


def town():
    """the lights of a town across the dam"""
    cols = [mat('tl%d' % i, '#000000', emit=c, strength=s) for i, (c, s) in enumerate([('#ffb35c', 420), ('#ffd9a0', 360), ('#ff9a48', 420), ('#dfe9ff', 260)])]
    base = []
    for m in cols:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1, location=(0, -900, 0)); add(bpy.context.object, m, smooth=False); base.append(bpy.context.object.data)
    n = 0
    while n < 620:
        c = [(-520, 1500, 300, 260), (380, 1900, 420, 300), (-60, 2700, 900, 420), (900, 1500, 260, 200)][int(rng.choice(4, p=[.36, .3, .24, .1]))]
        x, y = rng.normal(c[0], c[2]), rng.normal(c[1], c[3]); z = float(ground(np.array([x]), np.array([y]))[0])
        if y < 600 or z < WATER + 2 or z > 60: continue
        o = bpy.data.objects.new('tl', base[int(rng.choice(4, p=[.45, .3, .15, .1]))]); s = .55 * y / 1500 * rng.uniform(.6, 1.35); o.scale = (s, s, s); o.location = (x, y, z + 7); bpy.context.collection.objects.link(o); n += 1


# ---------- light ----------
LOOK = {
    'dawn':  dict(haze=dict(color='#e9b7a6', strength=.62, dist=1900, max=.93), sky=[(0, '#f6b48f'), (.045, '#f3b9a0'), (.13, '#dcb0b8'), (.3, '#9fa3c8'), (.6, '#6d86b8')], sky_s=.8, sun=(4.5, 24, (1, .6, .4), 2.3), lamp=6, bulb=14, exp=.55),
    'day':   dict(haze=dict(color='#b9dcf7', strength=1.15, dist=4200, max=.86), sky=[(0, '#eaf5fc'), (.05, '#cfe8fb'), (.14, '#98ccf6'), (.32, '#5ba7ee'), (.7, '#2f80d8')], sky_s=1.55, sun=(36, -112, (1, .9, .72), 7), lamp=0, bulb=0, exp=-.3),
    'dusk':  dict(haze=dict(color='#c4705f', strength=.42, dist=2100, max=.9), sky=[(0, '#ffb45e'), (.035, '#f99a55'), (.1, '#d9735d'), (.22, '#86506f'), (.42, '#3f3a68'), (.8, '#22264e')], sky_s=.72, sun=(3.4, 4.5, (1, .5, .22), 2.4), lamp=12, bulb=28, exp=-.15),
    'night': dict(haze=dict(color='#26304f', strength=.2, dist=2100, max=.94), sky=[(0, '#4d3f58'), (.03, '#37385d'), (.1, '#1d2749'), (.25, '#101a38'), (.6, '#080e22')], sky_s=.34, sun=(38, 140, (.55, .68, 1), .16), lamp=17, bulb=36, exp=.15),
}


def world(look, night):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links; bg = N['Background']
    tc = N.new('ShaderNodeTexCoord'); sx = N.new('ShaderNodeSeparateXYZ'); r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; r.color_ramp.interpolation = 'EASE'; s = look['sky']
    e[0].position = s[0][0]; e[0].color = srgb(s[0][1]); e[1].position = s[-1][0]; e[1].color = srgb(s[-1][1])
    for p, c in s[1:-1]: q = e.new(p); q.color = srgb(c)
    L.new(tc.outputs['Generated'], sx.inputs[0]); L.new(sx.outputs['Z'], r.inputs[0]); col = r.outputs[0]
    # a wide glow around the sun
    el, az, sc, _ = look['sun']; d = Vector((math.sin(math.radians(az)) * math.cos(math.radians(el)), math.cos(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(el))))
    if el < 10:
        dt = N.new('ShaderNodeVectorMath'); dt.operation = 'DOT_PRODUCT'; dt.inputs[1].default_value = d; L.new(tc.outputs['Generated'], dt.inputs[0])
        for power, gain in ((14, .5), (160, .9), (2600, 5)):
            mx = N.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; mx.inputs[1].default_value = 0; L.new(dt.outputs['Value'], mx.inputs[0])
            pw = N.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = power; L.new(mx.outputs[0], pw.inputs[0])
            sl = N.new('ShaderNodeVectorMath'); sl.operation = 'SCALE'; sl.inputs[0].default_value = [c * gain for c in sc]; L.new(pw.outputs[0], sl.inputs['Scale'])
            ad = N.new('ShaderNodeVectorMath'); ad.operation = 'ADD'; L.new(col, ad.inputs[0]); L.new(sl.outputs[0], ad.inputs[1]); col = ad.outputs[0]
    # thin high cloud, lit by the sky
    if not night:
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.1, 1.1, 7.5); mp.inputs['Rotation'].default_value = (0, .06, .3); nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 2.1; nz.inputs['Detail'].default_value = 9; nz.inputs['Roughness'].default_value = .55; nz.inputs['Distortion'].default_value = .35
        cr = N.new('ShaderNodeMapRange'); cr.inputs['From Min'].default_value = .52; cr.inputs['From Max'].default_value = .8; cr.inputs['To Max'].default_value = .5 if look['sun'][0] > 10 else .42; cr.interpolation_type = 'SMOOTHSTEP'
        cx = N.new('ShaderNodeMix'); cx.data_type = 'RGBA'; cx.inputs['B'].default_value = (1, 1, 1, 1) if look['sun'][0] > 10 else [*[min(1, c * 1.05) for c in sc], 1]
        L.new(tc.outputs['Generated'], mp.inputs[0]); L.new(mp.outputs[0], nz.inputs[0]); L.new(nz.outputs[0], cr.inputs[0]); L.new(cr.outputs[0], cx.inputs['Factor']); L.new(col, cx.inputs['A']); col = cx.outputs['Result']
    L.new(col, bg.inputs[0]); bg.inputs[1].default_value = look['sky_s']


def stars(im):
    """pin-sharp stars, drawn into the finished night sky (rendered ones go out of focus and look like snow)"""
    a = np.asarray(im).astype(float); h, w, _ = a.shape; k = w / 1920; r = np.random.default_rng(5); yy, xx = np.mgrid[0:h, 0:w]; lum = a.mean(2)
    sky = (a[..., 2] > a[..., 0] * 1.35) & (lum > 5) & (lum < 60)
    for _ in range(620):
        x, y = r.uniform(0, w), h * .27 * r.uniform() ** .85; ix, iy = int(x), int(y); q = int(9 * k) + 2
        if not sky[max(0, iy - q):iy + q, max(0, ix - q):ix + q].all(): continue
        big = r.uniform() ** 7; s = (.55 + 1.15 * big) * k; p = (62 + 180 * big) * (1 - .55 * y / (h * .27)); c = np.array([(.84, .9, 1), (1, 1, 1), (1, .9, .78)][int(r.choice(3, p=[.6, .25, .15]))])
        y0, y1, x0, x1 = max(0, iy - q), iy + q + 1, max(0, ix - q), ix + q + 1; d = (yy[y0:y1, x0:x1] - y) ** 2 + (xx[y0:y1, x0:x1] - x) ** 2
        a[y0:y1, x0:x1] += (p * np.exp(-d / (2 * s * s)))[..., None] * c
    from PIL import Image
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))


def render(which):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; look = LOOK[which]; global rng; rng = np.random.default_rng(7); random.seed(7)
    bulb, lamp = desk(); land(look['haze']); world(look, which == 'night')
    b = bulb.node_tree.nodes['Principled BSDF']; b.inputs['Emission Strength'].default_value = look['bulb']; lamp.energy = look['lamp']
    if which == 'night': town()
    el, az, col, power = look['sun']; sd = bpy.data.lights.new('sun', 'SUN'); sd.energy = power; sd.color = col; sd.angle = math.radians(1.2 if el > 10 else 2.5); so = bpy.data.objects.new('sun', sd); bpy.context.collection.objects.link(so)
    e, a = math.radians(el), math.radians(az); so.rotation_euler = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))).to_track_quat('Z', 'Y').to_euler()
    # a little room light from behind us, so the front of the desk is never black
    fd = bpy.data.lights.new('fill', 'AREA'); fd.size = 2.4; fd.energy = {'dawn': 5, 'day': 9, 'dusk': 4, 'night': 1.1}[which]; fd.color = (1, .9, .78) if which != 'night' else (.6, .7, 1); fo = bpy.data.objects.new('fill', fd); bpy.context.collection.objects.link(fo); fo.location = (-1.2, -2.4, 1.9); fo.rotation_euler = (math.radians(58), 0, math.radians(-26))
    cd = bpy.data.cameras.new('c'); cd.lens = 35; cd.sensor_width = 36; cd.clip_end = 20000; cd.clip_start = .01; cd.dof.use_dof = True; cd.dof.focus_distance = 1.02; cd.dof.aperture_fstop = 5.6
    co = bpy.data.objects.new('c', cd); bpy.context.collection.objects.link(co); co.location = (0, -.86, .135); co.rotation_euler = (math.radians(90 - 5), 0, 0); sc.camera = co
    r = sc.render; r.engine = 'CYCLES'; r.resolution_x = W; r.resolution_y = W * 10 // 16; r.resolution_percentage = 100; c = sc.cycles; c.device = 'CPU'; c.samples = SPP; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.sample_clamp_indirect = 4; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = look['exp']
    png = os.path.join(OUT, which + '.png'); r.filepath = png; r.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)
    from PIL import Image
    im = Image.open(png).convert('RGB')
    if which == 'night': im = stars(im)
    im.save(os.path.join(OUT, which + '.webp'), quality=93, method=6)
    print('rendered', which, os.path.getsize(os.path.join(OUT, which + '.webp')) // 1024, 'KB')


os.makedirs(OUT, exist_ok=True)
for l in LIGHTS: render(l)
