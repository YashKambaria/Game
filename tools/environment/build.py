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


def tree(kind):
    m = Model()
    fir = kind == 2
    r = 0.24 if fir else 0.47
    bark = ["977652", "b6956c", "745342"][kind]

    def spine(t):
        if kind == 1:
            return V((0.18 * sin(8 * t) + 0.85 * t * t, -0.45 * t * t, 6.55 * t))
        return V(
            (r * sin(6 * t) * 0.28, r * sin(9 * t) * 0.2, t * (7.2 if fir else 6.7))
        )

    m.limb(
        [spine(j / 14) for j in range(-2, 15)],
        [r * (0.94 - j * 0.057 + max(0, 2 - j) * 0.115) for j in range(-2, 15)],
        bark,
        18,
        0.15,
    )
    for i in range(10):
        a = i * 2.4
        h = R(0.43, 1.22)
        path = [
            radial(
                a + 0.21 * sin(t * 6 + i),
                r * (0.24 + 3.04 * t),
                h * (1 - t) ** 3 - 0.84 * t**4,
            )
            for t in [0, 0.25, 0.48, 0.67, 0.85, 1]
        ]
        path[0] = spine(h / (7.2 if fir else 6.7))
        m.limb(path, [r * f for f in [0.21, 0.48, 0.4, 0.28, 0.16, 0.02]], bark, 7)
        if i % 2:
            m.rock(path[2], (0.18, 0.18, 0.104), "77813d")
    if fir:
        for j in range(8):
            m.frond(spine(0.933), j * 2.4, 0.32, 0.17, 0.64, 0.13, "9ec44d", 3)
        for i in range(51):
            t = i / 54
            a = i * 2.4
            p = spine(0.36 + t * 0.64)
            d = (1.72 - 1.34 * t) * R(0.78, 1.09)
            m.limb(
                [p, p + radial(a, d * 0.52, -0.26), p + radial(a, d, -0.34)],
                [0.076, 0.042, 0.009],
                bark,
                5,
            )
            for j in range(6):
                m.frond(
                    p + radial(a, j * d * 0.14, -j * 0.051),
                    a + (-1) ** j * 0.52,
                    d * 0.56,
                    d * 0.29,
                    -0.46 + 0.31 * t,
                    0.08,
                    "49865a" if i % 3 else "72a95c",
                    3,
                )
    else:
        palette = [["54833b", "89ac3c", "c2d759"], ["9c4923", "da7327", "ffbd41"]][kind]
        for i in range(13):
            t = i / 13
            a = i * 2.4
            d = (2.89 - t**3 * 2.4) * R(0.79, 1.07)
            p = spine(0.33 + t * 0.54)
            end = radial(a, d, 4.18 + 2.9 * t + R(-0.28, 0.23))
            if kind == 1:
                end.x += 0.43
                end.y *= 0.82
                end.z = 4.9 + 1.94 * t + 0.54 * sin(a)
            path = [
                p.lerp(end, s) + radial(a + 1.57, 0.34 * sin(5 * s), 0.23 * sin(6 * s))
                for s in (0, 0.22, 0.41, 0.61, 0.79, 1)
            ]
            m.limb(path, [0.236, 0.202, 0.166, 0.134, 0.088, 0.032], bark, 8)
            for j in range(4):
                b = a + j * 2.4
                tip = end + radial(b, R(0.48, 1.08), R(-0.38, 0.8))
                m.limb(
                    [path[3], path[4].lerp(tip, 0.62), tip],
                    [0.088, 0.054, 0.008],
                    bark,
                    5,
                )
                for k in range(9):
                    m.frond(
                        tip,
                        b + k * 2.4,
                        R(0.61, 1.2),
                        R(0.39, 0.77),
                        R(-1.22, 0.19) if kind == 1 else R(-0.78, 0.77),
                        R(0.04, 0.31),
                        palette[min(2, int(t * 2 + R(0, 1)))],
                    )
            if i in [1, 4, 5]:
                m.ivy(path[4], R(0.86, 1.86))
    m.finish(["Elder", "Copper", "Cedar"][kind])


for i in range(3):
    tree(i)
for name in ["Fern", "Hazel", "Fireweed"]:
    m = Model()
    for i in range(15 if name == "Fern" else 26):
        a = i * 2.4
        t = R(0.35, 1)
        if name == "Fern":
            m.frond(
                V((0, 0, -0.04)),
                a,
                t * 0.89,
                0.19,
                t * 0.23,
                0.29,
                "98cb50" if i % 2 else "629a41",
                3,
            )
        elif name == "Hazel":
            tip = radial(a, t * 0.56, 0.9 - t * 0.53)
            m.limb([V((0, 0, -0.07)), tip], [0.028, 0.008], sides=4)
            m.frond(
                tip, a, 0.38, 0.32, R(0.04, 0.47), 0.14, "86b73d" if i % 3 else "457839"
            )
        else:
            m.frond(V((0, 0, 0)), a, 0.29, 0.095, t * 0.31, 0.09, "779548", 3)
            if i % 12 == 0:
                p = radial(a, 0.15, t * 0.44 + 0.27)
                m.limb([V((0, 0, 0)), p], [0.014, 0.005], "699440", 4)
                for j in range(5):
                    m.rock(
                        p + radial(j * 2.4, 0.047, -j * 0.034),
                        (0.045, 0.045, 0.069),
                        "de79fa" if j % 2 else "ffbfdc",
                        False,
                    )
    m.finish(name)
for name in ["Tor", "Scarp"]:
    m = Model()
    m.rock(V((0, 0, 0)), (0.91, 0.88, 1))
    for i in range(5):
        m.rock(
            radial(i * 2.4, 0.61, -0.14),
            (0.39, 0.43, R(0.4, 0.88) if name == "Scarp" else R(0.23, 0.44)),
        )
    m.finish(name)
for name in ["Windfall", "NurseLog"]:
    m = Model()
    m.limb(
        [(i * 0.5, 0.04 * sin(i), 0.058 * cos(i)) for i in range(9)],
        [0.49 - i * 0.011 for i in range(9)],
        "855639",
        16,
        0.11,
    )
    m.limb([(3.98, 0, 0), (4.15, 0, 0)], [0.346, 0.341], "eabe82", 14)
    m.limb([(0, 0, 0), (0.32, 0.43, 0.42), (0.58, 0.56, 0.83)], [0.19, 0.15, 0.07])
    for i in range(20):
        p = V((R(0.1, 3.91), R(-0.24, 0.24), 0.384))
        m.rock(p, (0.31, 0.22, 0.112), "859438")
        if i % 5 == 0:
            m.frond(p, i, 0.58, 0.16, 0.12, 0.2, "a5bc41", 3)
    if name == "Windfall":
        for i in range(8):
            m.limb(
                [(0, 0, 0), radial(i, 0.42, 0.29), radial(i, 0.67, 0.61)],
                [0.126, 0.09, 0.03],
            )
    m.finish(name)


# Dressed masonry with recessed faces, clipped corners, chipped bevels and
# tapering voussoirs. Local X/Z is the elevation facing the trail.
def ashlar(m, p, w, d, h, color="b4ae9d", angle=0, taper=0):
    rotation = Matrix.Rotation(angle, 3, "Y")
    cut = R(0.08, 0.19)
    corners = [
        (-1 + cut, -1),
        (1 - cut, -1),
        (1, -1 + cut),
        (1, 1 - cut),
        (1 - cut, 1),
        (-1 + cut, 1),
        (-1, 1 - cut),
        (-1, -1 + cut),
    ]
    for j, (t, k) in enumerate([(-1, 0.86), (-0.85, 1), (0.82, 1), (1, 0.9)]):
        ring = []
        for i, (x, y) in enumerate(corners + [corners[0]]):
            v = (
                V(
                    (
                        x * w * k * (1 + t * taper),
                        y * d * k,
                        h * (t + 0.044 * sin(i % 8 * 5 + j)),
                    )
                )
                * 0.5
            )
            ring.append(
                m.point(
                    V(p) + rotation @ v,
                    tone(color, [0.49, 0.81, 1, 1.1][j]),
                    i / 8,
                    (t + 1) / 2,
                    1,
                )
            )
        if j:
            m.bridge(prev, ring)
        else:
            m.faces.append(tuple(reversed(ring[:-1])))
        prev = ring
    m.faces.append(tuple(ring[:-1]))


def growth(m, p, w):
    for j in range(7):
        v = V(p) + V((R(-w, w), R(-0.29, 0.3), 0))
        m.rock(v, (0.26, 0.24, 0.085), "87963f")
        if j % 2:
            m.frond(v, j, 0.37, 0.15, 0.14, 0.09, "b3c64e", 3)


m = Model()
dark = "52616a"
gold = "e7ad51"
jade = "69ffe8"
for side in [-1, 1]:
    x = side * 2.33
    for y, w, h in [
        (-0.72, 1.63, 2.48),
        (0.53, 1.87, 0.34),
        (0.79, 1.44, 0.18),
        (3.6, 1.36, 0.22),
        (3.78, 1.69, 0.25),
        (4, 1.51, 0.2),
    ]:
        ashlar(m, (x, 0, y), w, w, h, "93998b")
    for j in range(5):
        ashlar(
            m,
            (x, 0, 1.14 + j * 0.53),
            1.24,
            1.27,
            0.535,
            "999987" if j % 2 else "a5aa96",
        )
    for sign in [-1, 1]:
        ashlar(m, (x, sign * 0.629, 2.18), 0.74, 0.16, 2.51, dark)
        for s in [-1, 1]:
            ashlar(m, (x + s * 0.44, sign * 0.652, 2.18), 0.118, 0.14, 2.55, "d6cbb1")
            for k in range(4):
                ashlar(
                    m,
                    (x + s * 0.44, sign * 0.717, 1.2 + 0.64 * k),
                    0.17,
                    0.08,
                    0.17,
                    gold,
                    pi / 4,
                )
        for k in range(3):
            for size, col, depth in [
                (0.45, gold, 0.735),
                (0.34, dark, 0.759),
                (0.23, jade, 0.78),
            ]:
                ashlar(
                    m,
                    (x, sign * depth, 1.61 + 0.59 * k),
                    size,
                    0.061,
                    size,
                    col,
                    pi / 4,
                )
    growth(m, (x, -0.61, 3.93), 0.49)
    m.ivy(V((x + side * 0.57, -0.8, 3.99)), 1.77)
for i in range(17):
    a = pi * (i + 0.5) / 17
    for r, h, d, col in [
        (2.33, 0.79, 1.31, "a0a899"),
        (2.7, 0.19, 1.48, "ded4b1"),
        (2.04, 0.12, 1.47, "d9c69c"),
    ]:
        ashlar(
            m,
            (r * cos(a), 0, 4.1 + r * sin(a)),
            r * pi / 17,
            d,
            h,
            col,
            pi / 2 - a,
            h / (2 * r),
        )
    for s in [-1, 1]:
        ashlar(
            m,
            (2.35 * cos(a), s * 0.67, 4.1 + 2.35 * sin(a)),
            0.21,
            0.095,
            0.21,
            gold if i % 2 else dark,
            pi / 4 - a,
        )
    if i in (2, 4, 5, 11, 14):
        growth(m, (2.73 * cos(a), -0.44, 4.1 + 2.73 * sin(a)), 0.32)
        m.ivy(V((2.72 * cos(a), -0.78, 4.1 + 2.72 * sin(a))), R(0.65, 1.61))
ashlar(m, (0, 0, 6.46), 0.85, 1.86, 1.58, dark, 0, 0.24)
for s in [-1, 1]:
    for size, col, d in [(0.91, gold, 0.94), (0.74, dark, 0.99), (0.48, jade, 1.03)]:
        ashlar(m, (0, s * d, 6.46), size, 0.126, size, col, pi / 4)
m.finish("MoonGate")
for name in ["Column", "Relic"]:
    m = Model()
    for j in range(5):
        ashlar(
            m, (0, 0, -0.36 - 0.671 * j), 1.04, 1.086, 0.67, "949987", 0.018 * sin(j)
        )
    ashlar(m, (0, 0, 0), 1.22, 1.29, 0.23)
    for j in range(3):
        ashlar(
            m,
            ((j - 1) * 0.31, -0.55, -0.49),
            0.21,
            0.08,
            0.21,
            dark if j != 1 else gold,
            pi / 4,
        )
    if name == "Column":
        ashlar(m, (0.18, 0, 0.138), 0.68, 0.85, 0.31, "817f72", 0.18)
    growth(m, (0, -0.27, 0.16), 0.48)
    m.ivy(V((0.32, -0.643, 0.2)), 1.25)
    m.finish(name)

# Ten battered buttresses follow the footprint below the existing landing deck.
m = Model()
for i in range(10):
    a = i * tau / 10
    for j in range(11):
        radius = 2.48 - j * 0.043
        center = radial(a, radius - 0.13, 2.45 + j * 0.97)
        # Rotate each dressed block around the tower axis before batching.
        start = len(m.xyz)
        ashlar(
            m, (0, 0, 0), radius * 0.634, 0.42, 0.98, "818a85" if j % 3 else "a99e88"
        )
        if j in (3, 7, 10):
            ashlar(m, (0, -0.19, 0.32), radius * 0.66, 0.24, 0.2, "d5bd8b")
        if j in (4, 5, 6):
            ashlar(m, (0, -0.2, 0), 0.83, 0.17, 0.97, dark)
            ashlar(m, (0, -0.32, 0), 0.46, 0.11, 0.46, gold, pi / 4)
        rot = Matrix.Rotation(a + pi / 2, 3, "Z")
        for k in range(start, len(m.xyz)):
            m.xyz[k] = tuple(center + rot @ V(m.xyz[k]))
    m.ivy(radial(a, 2.21, 11.91), R(1.1, 3.41))
    m.rock(radial(a, 2.3, 3.6), (0.51, 0.54, R(1.1, 2.42)))
m.finish("Watchtower")
out = Path("public/environment").resolve()
for name, items in [("woods", kit[:10]), ("sanctum", kit[10:])]:
    if name == "sanctum":
        # The stonework only uses the granite and ivy quadrants.
        from PIL import Image

        cut = Image.open(atlas)
        cut.paste((255, 255, 255, 255), (0, 0, 768, 768))
        cut.paste((0, 0, 0, 0), (768, 768, 1536, 1536))
        cut.save(Path(tmp.name) / "Stone.png")
        tex.image = bpy.data.images.load(str(Path(tmp.name) / "Stone.png"))
    bpy.ops.object.select_all(action="DESELECT")
    for obj in items:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(out / (name + ".glb")),
        export_format="GLB",
        use_selection=True,
        export_vertex_color="ACTIVE",
        export_yup=True,
        export_animations=False,
    )
