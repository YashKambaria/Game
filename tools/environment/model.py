"""WildMorph Greenward. Run from the repository root in an isolated bpy process."""

import sys, random, tempfile
from pathlib import Path
from math import sin, cos, pi, tau
import bpy
from mathutils import Vector as V, Matrix

sys.path.insert(0, str(Path(__file__).resolve().parent))
from atlas import paint

bpy.ops.wm.read_factory_settings(use_empty=True)
tmp = tempfile.TemporaryDirectory()
atlas = Path(tmp.name) / "Greenward.png"
paint(atlas)
random.seed(744)
R = random.uniform
Z = V((0, 0, 1))


def radial(a, r, h=0):
    return V((r * cos(a), r * sin(a), h))


def tone(h, f=1):
    return tuple(min(1, (int(h[i : i + 2], 16) / 255) ** 2.2 * f) for i in (0, 2, 4))


mat = bpy.data.materials.new("Greenward")
mat.use_nodes = True
nt = mat.node_tree
bs = nt.nodes.get("Principled BSDF")
bs.inputs["Roughness"].default_value = 0.91
tex = nt.nodes.new("ShaderNodeTexImage")
tex.image = bpy.data.images.load(str(atlas))
nt.links.new(tex.outputs["Color"], bs.inputs["Base Color"])
mask = nt.nodes.new("ShaderNodeMath")
mask.operation = "GREATER_THAN"
mask.inputs[1].default_value = 0.38
nt.links.new(tex.outputs["Alpha"], mask.inputs[0])
nt.links.new(mask.outputs[0], bs.inputs["Alpha"])
mat.blend_method = "CLIP"
mat.alpha_threshold = 0.38
kit = []


class Model:
    def __init__(self):
        self.xyz, self.faces, self.uv, self.tint = [], [], [], []

    def point(self, p, c, u, v, q=0):
        self.xyz.append(tuple(p))
        self.uv.append(
            ((q % 2 + 0.012 + 0.976 * u) * 0.5, 1 - (q // 2 + 0.012 + 0.976 * v) * 0.5)
        )
        self.tint.append((*c, 1))
        return len(self.xyz) - 1

    def bridge(self, a, b):
        for i in range(1, len(b)):
            self.faces.append((a[i - 1], a[i], b[i], b[i - 1]))

    def finish(self, name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.xyz, [], self.faces)
        mesh.materials.append(mat)
        mesh.update()
        layer = mesh.uv_layers.new()
        for loop in mesh.loops:
            layer.data[loop.index].uv = self.uv[loop.vertex_index]
        colors = mesh.color_attributes.new(
            name="Pigment", type="FLOAT_COLOR", domain="POINT"
        )
        for i, c in enumerate(self.tint):
            colors.data[i].color = c
        for face in mesh.polygons:
            face.use_smooth = True
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        kit.append(obj)

    def limb(self, points, widths, col="986c49", sides=7, flute=0.09):
        # Parallel transport keeps the bark running along bent branches.
        points = list(map(V, points))
        axis = V((1, 0, 0))
        prev = []
        for j, p in enumerate(points):
            t = j / (len(points) - 1)
            tangent = (
                points[min(j + 1, len(points) - 1)] - points[max(0, j - 1)]
            ).normalized()
            if abs(axis.dot(tangent)) > 0.96:
                axis = V((0, 1, 0))
            side = tangent.cross(axis).normalized()
            axis = side.cross(tangent).normalized()
            ring = []
            for i in range(sides + 1):
                a = tau * i / sides
                bulge = sin(5 * a + t * 3) + 0.48 * cos(3 * a - t * 6)
                w = widths[j] * (1 + bulge * flute)
                c = tone(col, (0.99 + 0.15 * bulge) * (0.74 + 0.45 * t))
                ring.append(
                    self.point(p + w * (axis * cos(a) + side * sin(a)), c, i / sides, t)
                )
            if j:
                self.bridge(prev, ring)
            else:
                self.faces.append(tuple(reversed(ring[:-1])))
            prev = ring
        self.faces.append(tuple(ring[:-1]))

    def frond(self, p, a, length, width, rise, sag, color, q=2):
        prev = []
        for j in range(4):
            t = j / 3
            center = p + radial(a, length * t, t * rise + 4 * t * (1 - t) * sag)
            row = [
                self.point(
                    center + radial(a + pi / 2, s * width, -abs(s) * width * 0.26),
                    tone(color, 0.58 + 0.65 * t),
                    0.5 + s * 0.5,
                    1 - t,
                    q,
                )
                for s in (1, 0, -1)
            ]
            if j:
                self.bridge(prev, row)
            prev = row

    def ivy(self, p, h):
        line = [p + V((0.08 * sin(i * 1.6), -0.03, i * -h / 8)) for i in range(9)]
        self.limb(line, [0.025 - i * 0.002 for i in range(9)], "655432", 4)
        for i, v in enumerate(line):
            self.frond(
                v,
                pi * (i % 2) - 0.26,
                0.16,
                0.135,
                -0.32,
                0.015,
                "9cbd43" if i % 3 else "669537",
            )

    def rock(self, p, scale, col="a9a299", moss=True):
        # Stratified, fractured outline with a sheared shoulder and lichen cap.
        n = 11
        radii = [R(0.76, 1.18) for i in range(n)]
        prev = []
        for j, (h, r) in enumerate(
            [
                (-1, 0.69),
                (-0.36, 1),
                (0.16, 0.96),
                (0.26, 0.89),
                (0.67, 0.84),
                (0.89, 0.56),
                (1, 0.12),
            ]
        ):
            ring = []
            for i in range(n + 1):
                a = i * tau / n
                d = r * radii[i % n] * (1 + 0.07 * sin(a * 4 + j))
                v = radial(a, d, h + 0.115 * sin(a * 3 + j * 0.42) * r)
                v.x += 0.21 * h
                color = "91a243" if moss and j > 3 + int(cos(a * 3) > 0) else col
                ring.append(
                    self.point(
                        p + V(tuple(k * l for k, l in zip(v, scale))),
                        tone(color, [0.4, 0.74, 0.8, 0.55, 0.97, 1.1, 1][j]),
                        i / n,
                        j / 6,
                        1,
                    )
                )
            if j:
                self.bridge(prev, ring)
            else:
                self.faces.append(tuple(reversed(ring[:-1])))
            prev = ring
        self.faces.append(tuple(ring[:-1]))
