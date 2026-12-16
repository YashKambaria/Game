"""Run in an isolated Blender Python process. Dimensions in game metres."""

from math import pi, sin, cos, atan2, hypot
from pathlib import Path
from random import Random
import bpy, bmesh
from mathutils import Vector, Euler

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = Random(776)
wood = "94532c"
oak = "b77c44"
trim = "522f24"
iron = "334452"
gold = "efb652"
lime = "f3ce94"
sage = "318583"
red = "bd4c2c"
stone = "8c8172"
mat = bpy.data.materials.new("Sedge • limewash, bronze and cedar")
mat.use_nodes = True
tree = mat.node_tree
tint = tree.nodes.new("ShaderNodeVertexColor")
tint.layer_name = "Tint"
tree.links.new(tint.outputs[0], tree.nodes.get("Principled BSDF").inputs["Base Color"])
verts = []
faces = []
colors = []


def poly(points, indices, c):
    offset = len(verts)
    verts.extend((x, -z, y) for x, y, z in points)
    faces.extend(tuple(offset + i for i in f) for f in indices)
    v = rng.uniform(0.85, 1.1)
    colors.extend(
        [
            tuple(min(1, (int(c[i : i + 2], 16) / 255) ** 2.2 * v) for i in (0, 2, 4))
            + (1,)
        ]
        * len(points)
    )


def box(x, y, z, w, h, d, c, angle=0, tilt=0, yaw=0):
    rot = Euler((tilt, yaw, angle)).to_matrix()
    poly(
        [
            Vector((x, y, z)) + rot @ Vector((a * w / 2, b * h / 2, e * d / 2))
            for e in (-1, 1)
            for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        ],
        [
            (3, 2, 1, 0),
            (4, 5, 6, 7),
            (0, 1, 5, 4),
            (2, 3, 7, 6),
            (1, 2, 6, 5),
            (3, 0, 4, 7),
        ],
        c,
    )


def beam(x, y, u, v, z, r, c):
    box((x + u) / 2, (y + v) / 2, z, hypot(x - u, y - v), r, r, c, atan2(v - y, u - x))


def barrel(x, y, z, r=0.4, h=1):
    for i in range(12):
        a = i * pi / 6
        box(x + r * sin(a), y + h * 0.5, z + r * cos(a), r * 0.53, h, 0.055, oak, yaw=a)
        for k in (0.14, 0.84):
            box(
                x + (r + 0.03) * sin(a),
                y + h * k,
                z + (r + 0.03) * cos(a),
                r * 0.56,
                0.072,
                0.032,
                iron,
                yaw=a,
            )
    box(x, y + h - 0.04, z, 1.55 * r, 0.04, 1.55 * r, trim)


def crate(x, y, z, s):
    box(x, y + s / 2, z, s, s, s, wood)
    for i in [-1, 1]:
        box(x + i * 0.45 * s, y + s / 2, z + s * 0.51, 0.08, s, 0.065, oak)
        box(x, y + s / 2 + i * 0.44 * s, z + s * 0.52, s, 0.09, 0.07, oak)
    beam(
        x - 0.42 * s, y + 0.09 * s, x + 0.42 * s, y + 0.91 * s, z + 0.54 * s, 0.075, oak
    )


def finish(name, bevel=0.012):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    attr = mesh.color_attributes.new(name="Tint", type="FLOAT_COLOR", domain="POINT")
    for a, b in zip(attr.data, colors):
        a.color = b
    if bevel:
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            segments=1,
            affect="EDGES",
            clamp_overlap=True,
        )
        bm.to_mesh(mesh)
        bm.free()
    mesh.materials.append(mat)
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    verts.clear()
    faces.clear()
    colors.clear()


# Open wheel with twin iron-bound rims, axle and offset buckets.
for i in range(24):
    a = i * pi / 12
    for s in [-1, 1]:
        for r, c in [(2.29, wood), (2.39, iron), (1.97, oak)]:
            box(r * cos(a), r * sin(a), s * 0.49, 0.14, r * 0.267, 0.13, c, a)
        if i % 3 == 0:
            box(1.16 * cos(a), 1.16 * sin(a), s * 0.49, 2.31, 0.17, 0.16, wood, a)
        box(2.28 * cos(a), 2.28 * sin(a), s * 0.57, 0.11, 0.11, 0.06, gold, a)
    box(2.4 * cos(a), 2.4 * sin(a), 0, 0.52, 0.105, 1.28, oak, a + 0.22)
box(0, 0, 0.52, 0.51, 0.51, 2.5, trim)
for a in [0, pi / 4]:
    box(0, 0, -0.77, 0.63, 0.63, 0.16, iron, a)
finish("RaceWheel")
for i in range(10):
    box(-0.855 + 0.19 * i, 1.29, 0, 0.187, 2.58, 0.12, sage)
for h in [0.18, 2.35, 1.05]:
    box(0, h, 0, 1.95, 0.155, 0.17, wood)
    for x in [-0.82, 0.82]:
        box(x, h, 0.093, 0.066, 0.066, 0.05, gold)
beam(-0.78, 1.18, 0.78, 2.29, 0.11, 0.11, oak)
box(-0.61, 1.07, 0.14, 0.12, 0.31, 0.14, gold)
finish("Slider")
box(0, 0.35, 0, 1.38, 0.70, 0.84, wood)
for sign in (-1, 1):
    box(0.64 * sign, 0.816, 0, 0.10, 0.232, 0.84, wood)
    box(0, 0.816, 0.38 * sign, 1.32, 0.232, 0.08, wood)
box(0.14, 0.74, 0, 0.73, 0.07, 0.37, "e3c68d", yaw=0.15)
for i in range(8):
    a = i * pi / 4
    box(-0.28 + 0.155 * sin(a), 0.803, 0.155 * cos(a), 0.15, 0.089, 0.097, gold, yaw=a)
for x in [-0.51, 0.51]:
    box(x, 0.46, 0, 0.107, 0.94, 0.89, iron)
box(0, 0.79, 0.44, 0.21, 0.24, 0.08, gold)
finish("Coffer")
for j in range(8):
    a = (j + 0.5) * pi / 8
    box(0, 0.24 * sin(a), 0.42 + 0.42 * cos(a), 1.45, 0.08, 0.182, oak, pi / 2 - a)
    for x in [-0.51, 0.51]:
        box(
            x,
            0.24 * sin(a) + 0.034,
            0.42 + 0.42 * cos(a),
            0.105,
            0.086,
            0.18,
            iron,
            pi / 2 - a,
        )
finish("Cover")
box(0, 0.49, 0, 0.09, 1, 0.09, iron)
box(0, 0.98, 0, 0.45, 0.15, 0.15, red)
finish("Handle")

for name, w, d, h, rise, roof in [
    ("Mill", 4, 4, 4.6, 2.63, "297479"),
    ("Joinery", 4.4, 3.5, 3.46, 1.74, "ac492d"),
    ("Lodge", 3.5, 3.5, 3.85, 3.24, "3e556e"),
]:
    # Continuous deck, raised masonry footings, apron and entry ramp.
    box(0, -0.2, 0, w * 2, 0.4, d * 2, oak)
    for j in range(int(d * 5)):
        box(0, 0.003, -d + 0.2 + j * 0.4, w * 2, 0.006, 0.394, oak)
    for x in [-w + 0.22, 0, w - 0.22]:
        for z in [-d + 0.22, 0, d - 0.22]:
            box(x, -2.86, z, 0.48, 5.6, 0.48, trim)
            box(x, -0.53, z, 0.65, 0.31, 0.68, stone)
    box(0, -0.13, d + 0.68, 4, 0.26, 1.36, wood)
    box(0, -0.64, d + 2.75, 2.62, 0.22, 3.05, oak, tilt=0.36)
    for x in [-1.82, 1.82]:
        box(x, 1.47, d + 1.22, 0.18, 2.94, 0.18, trim)
        box(x, 0.22, d + 1.22, 0.32, 0.44, 0.32, stone)
        beam(x, 2.28, x * 0.67, 2.94, d + 1.22, 0.145, oak)
    for i in range(14):
        box((i - 6.5) * 0.31, 3.03, d + 0.69, 0.32, 0.15, 1.96, roof, tilt=0.24)
    for z in [-d, d]:
        for s in [-1, 1]:
            box(
                s * (w + 1) / 2,
                1.32,
                z,
                w - 1,
                2.64,
                0.19,
                lime if name != "Joinery" else wood,
            )
            for j in range(4):
                box(s * (1 + j * (w - 1) / 3), h / 2, z, 0.16, h, 0.26, trim)
            beam(s * 1.1, 0.37, s * (w - 0.12), 2.43, z + 0.145, 0.14, wood)
            beam(0, h + rise, s * (w + 0.45), h - 0.33, z + 0.15, 0.22, trim)
        if z < 0:
            box(0, 1.32, z, 2, 2.64, 0.2, lime)
        box(0, (h + 2.64) / 2, z, 2 * w, h - 2.64, 0.19, lime)
        for y in [2.68, h, 0.17]:
            if z == d and y < 1:
                continue
            box(0, y, z, 2 * w + 0.22, 0.2, 0.33, trim)
        for j in range(-14, 15):
            a = rise * (1 - abs(j) / 15)
            box(j * w / 15, h + a * 0.5, z, w / 15 + 0.005, a, 0.2, oak)
        for s in [-1, 1]:
            beam(0, h + 0.2, s * w * 0.52, h + rise * 0.46, z + 0.16, 0.14, trim)
            box(s * 0.29, h + 0.75, z + 0.23, 0.86, 0.15, 0.2, gold, s * pi / 4)
            box(s * 0.29, h + 1.33, z + 0.23, 0.86, 0.15, 0.2, gold, -s * pi / 4)
    box(0, 2.78, d + 0.23, 4.48, 0.1, 0.11, iron)
    for s in [-1, 1]:
        x = s * w
        # Recessed open windows with sills, muntins and shutters.
        for y, height in [(0.54, 1.08), ((h + 2.45) / 2, h - 2.45)]:
            box(x, y, 0, 0.19, height, 2 * d, lime)
        for i in (-1, 0, 1):
            box(x, 1.75, i * (d - 0.48), 0.23, 1.4, 1, wood)
            box(x, h / 2, i * (d - 0.08), 0.29, h, 0.21, trim)
        for y in [1.1, 2.45, h]:
            box(x, y, 0, 0.36, 0.15, d * 2, trim)
        for j in [-1, 1]:
            for i in [-1, 0, 1]:
                box(x, 1.77, j * d * 0.5 + i * 0.49, 0.099, 1.34, 0.086, oak)
            box(x, 1.83, j * d * 0.5, 0.11, 0.082, 2.42, wood)
        slope = atan2(rise, w)
        for j in range(11):
            t = (j + 0.5) * 1.14 / 11
            for k in range(10):
                box(
                    s * w * t,
                    h + rise * (1 - t),
                    (k - 4.5) * (d + 0.53) / 5,
                    hypot(w, rise) * 0.115,
                    0.15,
                    (d + 0.53) / 5 + 0.014,
                    roof,
                    -s * slope,
                )
        box(0, h + rise, 0, 0.28, 0.26, 2 * d + 1.28, trim)
        for z in [-d * 0.68, 0, d * 0.68]:
            beam(0, h + rise - 0.18, s * w, h - 0.13, z, 0.2, wood)
    # Furnishings and field notes on a trestle table.
    box(0, 0.91, -d + 1, 3, 0.14, 1.1, wood)
    for x in [-1.22, 1.22]:
        for z in [-1, 1]:
            box(x, 0.43, -d + 1 + z * 0.39, 0.122, 0.86, 0.13, trim)
    for j in range(6):
        box(
            0.8,
            1.02 + 0.084 * j,
            -d + 0.85,
            0.52,
            0.08,
            0.4,
            [sage, red, oak][j % 3],
            yaw=j * 0.2,
        )
    for s in [-1, 1]:
        box(s * 0.19, 1.035, -d + 1.16, 0.37, 0.065, 0.54, "ffdf96", s * 0.11)
    for i in range(5):
        box(-0.2, 1.09, -d + 1 + i * 0.075, 0.23, 0.009, 0.014, trim)
    for i in range(3):
        barrel(-w + 0.72, 0.01, -d + 1 + i * 1.18)
    for i in range(3):
        crate(w - 0.75, 0.01, -d + 1 + i * 1.06, 0.88)
    if name == "Mill":
        box(-2.2, 2.4, 0, 0.38, 4.8, 0.38, wood)
        for j in range(5):
            box(-2.2, 3.1 + 0.22 * j, 0, 1.9 - j * 0.18, 0.23, 1.9 - j * 0.18, oak)
        for j in range(12):
            a = j * pi / 6
            box(
                -2.2 + 0.96 * sin(a),
                1.06,
                0.96 * cos(a),
                0.55,
                0.34,
                0.67,
                stone,
                yaw=a,
            )
        box(2.14, 0.52, d - 1, 0.92, 1, 0.82, trim)
        box(2.14, 1.013, d - 1, 1.01, 0.08, 0.94, gold)
        for j in range(4):
            box(
                -2,
                h + rise + 0.48 + j * 0.18,
                -1,
                1.69 - j * 0.41,
                0.21,
                1.64 - j * 0.4,
                roof,
            )
        box(-2, h + rise - 0.63, -1, 1.19, 2.15, 1.2, wood)
    if name == "Joinery":
        box(-w + 0.9, 0.87, 0.82, 1.34, 0.18, 2.86, oak)
        for z in [0, 1.77]:
            box(-w + 0.9, 0.45, z, 1, 0.9, 0.19, trim)
        for i in range(6):
            box(-w + 0.8, 1.05 + i * 0.124, 0.62, 0.22, 0.12, 2.51, wood, yaw=0.09 * i)
        # Covered storage bay on piles beside the bench wall.
        box(w + 1.43, -0.13, 0.86, 2.86, 0.26, 5.5, wood)
        for z in [-1.62, 0.8, 3.3]:
            for r in [0.26, 2.61]:
                box(w + r, 0.41, z, 0.2, 4.73, 0.22, trim)
                box(w + r, -0.62, z, 0.46, 1.46, 0.42, stone)
            beam(w, 3.26, w + 2.84, 2.72, z, 0.21, oak)
        for j in range(14):
            box(w + 1.48, 3.14, -1.91 + j * 0.44, 3.41, 0.16, 0.46, roof, -0.19)
        for i in range(2):
            crate(w + 0.86, 0.86 * i, d - 0.72, 0.85)
        barrel(w + 1.99, 0, d - 0.91)
        for j in range(6):
            box(w + 1.4, 0.12 + j * 0.224, 0.15, 2.1, 0.2, 0.61, oak, yaw=0.04 * sin(j))
    if name == "Lodge":
        # Ferry keeper's lookout, on corbels above the entry.
        box(0, 3.49, d + 0.52, 4.96, 0.2, 1.28, wood)
        for i in range(13):
            box((i - 6) * 0.385, 3.99, d + 1.09, 0.094, 0.94, 0.106, trim)
        box(0, 4.43, d + 1.09, 4.97, 0.11, 0.18, oak)
        for s in [-1, 1]:
            box(s * 1.07, 4.16, d + 0.21, 1.17, 1.27, 0.19, sage)
            for i in range(5):
                box(s * 1.07, 3.69 + i * 0.23, d + 0.33, 1.23, 0.088, 0.12, oak)
            box(s * 2.08, 3.08, d + 0.58, 0.22, 1.22, 0.18, wood, tilt=0.86)
            box(s * 1.14, 5.58, d + 0.55, 2.56, 0.14, 1.64, roof, -s * 0.37)
        box(-w + 0.98, 0.27, 1.42, 1.6, 0.54, 2.49, wood)
        box(-w + 0.98, 0.65, 1.42, 1.56, 0.23, 2.4, red)
        box(-w + 0.98, 0.85, 0.59, 1.31, 0.21, 0.59, lime)
        for j in range(16):
            box(w - 0.84, 0.28 + 0.44 * j, 0, 1.1, 0.43, 1, stone)
        box(w - 0.84, 0.41, 0.62, 1.7, 0.78, 0.43, trim)
        for j in [-1, 1]:
            box(w - 0.84 + 0.69 * j, 0.46, 0.69, 0.36, 0.9, 0.54, stone)
        box(w - 0.84, 0.94, 0.44, 1.99, 0.28, 1, stone)
        box(w - 0.84, 7.37, 0, 1.36, 0.34, 1.24, trim)
    # Recessed lantern bays, battered shutters, stone skirts and projecting signs.
    for s in (-1, 1):
        u = s * (w + 1) / 2
        box(u, 1.56, d + 0.25, 1.4, 1.48, 0.18, trim)
        for j in range(3):
            for k in range(3):
                box(
                    u + (j - 1) * 0.37,
                    1.56 + (k - 1) * 0.39,
                    d + 0.353,
                    0.316,
                    0.338,
                    0.05,
                    "eab067" if name == "Lodge" else "608788",
                )
        for j in [-1, 1]:
            box(u, 1.56 + 0.71 * j, d + 0.36, 1.62, 0.131, 0.47, oak)
            for k in range(3):
                box(u + j * (0.75 + k * 0.12), 1.56, d + 0.235, 0.113, 1.28, 0.09, roof)
            for k in [-1, 1]:
                box(u + j * 0.86, 1.56 + k * 0.42, d + 0.3, 0.4, 0.06, 0.1, iron)
        for i in range(5):
            box(
                s * (1.3 + (w - 1) * i / 5),
                0.21,
                d + 0.15,
                (w - 1) * 0.196,
                0.35,
                0.23,
                stone,
            )
        for i in range(8):
            x = s * (i + 0.4) * w / 8
            box(
                x, h + rise * (1 - abs(x) / w) - 0.22, d + 0.26, 0.119, 0.33, 0.43, wood
            )
        # Braced piles and covered outdoor stock.
        beam(s * w, -2.96, 0, -0.3, -d + 0.1, 0.25, wood)
        if name != "Mill":
            box(s * (w - 0.22), -0.61, 0, 0.66, 1.2, d * 2, stone)
        for j in range(4):
            box(
                s * 1.83,
                1.98 + j * 0.081,
                d + 1.36,
                0.16,
                0.073,
                0.17,
                gold if j in (1, 2) else trim,
            )
    for j in range(14):
        box((j - 6.5) * 0.31, 2.72, d + 1.62, 0.3, 0.18 if j % 2 else 0.24, 0.092, roof)
    # Carved crest over a worn back wall, stocked shelves and a hanging lamp.
    for sign in [-1, 1]:
        beam(0, h - 0.13, sign * (w - 0.5), 2.76, -d + 0.16, 0.11, wood)
        box(sign * 2.26, 1.2, -d + 0.31, 1.42, 0.095, 0.52, trim)
        for i in range(5):
            box(
                sign * 2.26 - 0.5 + i * 0.214,
                1.46,
                -d + 0.31,
                0.17,
                0.39 + i * 0.028,
                0.26,
                [red, sage, oak][i % 3],
            )
    for i in range(11):
        box((i - 5) * 0.29, 1.88, -d + 0.17, 0.28, 0.72, 0.15, wood)
    for j in range(4):
        a = pi / 4 + j * pi / 2
        box(0.31 * cos(a), 1.88 + 0.31 * sin(a), -d + 0.28, 0.092, 0.62, 0.13, gold, a)
    box(0.84, h - 0.38, 0, 0.049, 0.79, 0.049, iron)
    box(0.84, h - 1, 0, 0.36, 0.5, 0.36, "ffbb47")
    for j in [-1, 1]:
        box(0.84, h - 1 + j * 0.27, 0, 0.44, 0.06, 0.44, iron)
    if name == "Mill":
        for s in [-1, 1]:
            for j in range(4):
                box(s * 2.51, h - 0.9 + j * 0.18, -d - 0.14, 1.66, 0.12, 0.24, wood)
        for j in range(8):
            a = j * pi / 4
            box(0, 3.61, -d - 0.26, 2.12, 0.108, 0.1, roof, a)
            box(
                1.02 * cos(a), 3.61 + 1.02 * sin(a), -d - 0.32, 0.21, 0.81, 0.1, gold, a
            )
    finish(name, 0)
for j in range(12):
    a = j * pi / 6
    box(0.72 * sin(a), 0, 0.72 * cos(a), 0.43, 0.29, 0.48, stone, yaw=a)
    box(
        0.96 * sin(a),
        0,
        0.96 * cos(a),
        0.092,
        0.11,
        0.042,
        gold if j % 3 == 0 else trim,
        yaw=a,
    )
box(0, 0, 0, 1.21, 0.29, 1.21, stone)
finish("Runner")
# Plank overlay and iron straps on the existing river span.
for i in range(80):
    box(0, 0.018, (i - 39.5) * 0.4, 4.88, 0.04, 0.392, oak)
    if i % 10 == 0:
        for s in [-1, 1]:
            box(2.44 * s, 1, (i - 40) * 0.4, 0.39, 0.17, 0.39, iron)
finish("Boardwalk", 0)
bpy.ops.export_scene.gltf(
    filepath=str(Path("public/environment/sedge.glb").resolve()),
    export_format="GLB",
    export_vertex_color="ACTIVE",
    export_yup=True,
    export_animations=False,
)
