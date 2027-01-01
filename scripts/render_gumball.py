"""Renders the gumball machine of the Buddies page (assets/scene/gumball.webp, transparent background).

  python scripts/render_gumball.py <out dir> [--h 720] [--spp 128]
"""
import math, os, random, sys
import bpy
from mathutils import Vector

A = sys.argv[1:]; OUT = A[0]
opt = lambda n, d: int(A[A.index(n) + 1]) if n in A else d
H, SPP = opt('--h', 720), opt('--spp', 128)
random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
lin = lambda h: [(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))] + [1]


def mat(color, rough=.3, metal=0., coat=0., trans=0., ior=1.45):
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    for k, v in (('Base Color', lin(color)), ('Roughness', rough), ('Metallic', metal), ('Coat Weight', coat), ('Transmission Weight', trans), ('IOR', ior)): b.inputs[k].default_value = v
    return m


def lathe(profile, m, loc=(0, 0, 0), rot=(0, 0, 0), n=96):
    v = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for r, z in profile for i in range(n)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(profile) - 1) for i in range(n)]
    me = bpy.data.meshes.new('l'); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(o)
    o.location = loc; o.rotation_euler = rot; o.data.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = math.radians(38); return o


def ball(r, loc, m):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=40, ring_count=24); o = bpy.context.object; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o


red, gold, dark = mat('#b3241f', .25, 0, .8), mat('#d9a548', .2, 1), mat('#2a1512', .6)
# foot, body, collar and lid
lathe([(0, 0), (.62, 0), (.64, .03), (.62, .1), (.5, .16), (.46, .2), (.5, .66), (.56, .74), (.56, .8), (0, .8)], red)
lathe([(.5, .8), (.585, .8), (.6, .825), (.585, .85), (.5, .85)], gold)
lathe([(.25, 2.0), (.3, 1.995), (.31, 2.02), (.28, 2.07), (.16, 2.13), (0, 2.15)], red); ball(.055, (0, 0, 2.18), gold)
# glass globe (two walls)
R, cz = .74, 1.42; a0, a1 = math.radians(-49), math.radians(58)
arc = [(R * math.cos(a0 + (a1 - a0) * i / 48), cz + R * math.sin(a0 + (a1 - a0) * i / 48)) for i in range(49)]
lathe(arc + [(r * .975, cz + (z - cz) * .975) for r, z in reversed(arc)] + [arc[0]], mat('#ffffff', .0, 0, 0, 1, 1.18))
# gumballs: dropped into the globe, pushed apart until they rest
cols = [mat(c, .18, 0, .9) for c in ('#e8475f', '#f5b82e', '#2f9fe0', '#35b27a', '#8f5fd6', '#f08a33', '#f4f0e6')]
r = .115; P = [Vector((random.uniform(-.4, .4), random.uniform(-.4, .4), random.uniform(1.0, 2.2))) for _ in range(74)]; C = Vector((0, 0, cz)); IN = R * .965 - r
for step in range(900):
    for p in P: p.z -= .006
    for i in range(len(P)):
        for j in range(i):
            d = P[i] - P[j]; L = d.length
            if L < 2 * r: d = (d / L if L > 1e-5 else Vector((0, 0, 1))) * (2 * r - L) / 2; P[i] += d; P[j] -= d
    for p in P:
        p.z = max(p.z, .86 + r); d = p - C
        if d.length > IN: p.xyz = C + d.normalized() * IN
for i, p in enumerate(P): ball(r, p, cols[i % len(cols)])
# the crank plate, its handle and the chute
front = -.505
lathe([(0, 0), (.15, 0), (.155, .012), (.14, .03), (0, .035)], gold, (0, front + .035, .52), (math.radians(90), 0, 0))
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, front - .075, .52), rotation=(0, math.radians(28), 0)); o = bpy.context.object; o.scale = (.24, .045, .055); o.data.materials.append(gold); b = o.modifiers.new('b', 'BEVEL'); b.width = .02; b.segments = 5
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, front + .0, .27)); o = bpy.context.object; o.scale = (.27, .12, .15); o.data.materials.append(gold); b = o.modifiers.new('b', 'BEVEL'); b.width = .035; b.segments = 5
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, front - .055, .265)); o = bpy.context.object; o.scale = (.2, .03, .095); o.data.materials.append(dark); b = o.modifiers.new('b', 'BEVEL'); b.width = .02; b.segments = 4

w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .68, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
def area(loc, size, energy, color):
    d = bpy.data.lights.new('a', 'AREA'); d.size = size; d.energy = energy; d.color = color; o = bpy.data.objects.new('a', d); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(loc) - Vector((0, 0, 1.1))).to_track_quat('Z', 'Y').to_euler()
area((2.6, -2.2, 3.2), 1.3, 210, (1, .84, .62)); area((-3, -2.4, 2.2), 2, 90, (.72, .84, 1)); area((0, 3, 2.6), 1.6, 120, (1, .9, .8))
cd = bpy.data.cameras.new('c'); cd.lens = 85; co = bpy.data.objects.new('c', cd); bpy.context.collection.objects.link(co); co.location = (0, -7.6, 1.75); co.rotation_euler = (Vector((0, -7.6, 1.75)) - Vector((0, 0, 1.1))).to_track_quat('Z', 'Y').to_euler(); cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 27; sc.camera = co
q = sc.render; q.engine = 'CYCLES'; q.film_transparent = True; sc.cycles.film_transparent_glass = True; q.resolution_x = H * 3 // 4; q.resolution_y = H; q.resolution_percentage = 100
sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 10; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = -.25
q.image_settings.file_format = 'PNG'; q.image_settings.color_mode = 'RGBA'; os.makedirs(OUT, exist_ok=True); q.filepath = os.path.join(OUT, 'gumball.png'); bpy.ops.render.render(write_still=True)
from PIL import Image
im = Image.open(q.filepath); im = im.crop(im.getbbox()); im.save(os.path.join(OUT, 'gumball.webp'), quality=88, method=6); print('rendered gumball', im.size)
