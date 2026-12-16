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
