"""Offline Blender asset library for streamed Aetheria. Z up, local metres."""

import bpy
from math import cos, sin, pi, tau
from pathlib import Path
from mathutils import Vector as V
from PIL import Image
from model import Model, R, radial, tone, tex, atlas, tmp


# Bend each spray once. Proxy crowns use two-sided cutouts with the same palette.
def fan(m, p, a, length, width, rise, col, fern=False, proxy=False):
    prev = []
    for j, t in enumerate([0, 1] if proxy else [0, 0.48, 1]):
        v = p + radial(a, length * t, rise * t + sin(t * pi) * length * 0.16)
        row = [
            m.point(
                v + radial(a + pi / 2, width * s, 0.17 * width * s * sin(3 * a)),
                tone(col, 0.72 + 0.55 * t),
                0.5 + 0.5 * s,
                1 - t,
                3 if fern else 2,
            )
            for s in (1, -1)
        ]
        if j:
            m.bridge(prev, row)
        prev = row


for name, palette in [
    ("Banyan", ["366235", "7eb64b", "b1d54b"]),
    ("Cypress", ["903922", "d5561e", "ffae3a"]),
    ("Juniper", ["224f43", "39775d", "8aa850"]),
    ("Fir", ["204841", "366245", "5a9b61"]),
    ("Elm", ["336442", "72a438", "b2cd4a"]),
]:
    narrow = name in ("Juniper", "Fir")
    wet = name == "Cypress"
    rain = name == "Banyan"
    for lod in range(3):
        m = Model()
        r = 0.235 if narrow else 0.405
        high = lod == 0
        trunk = [
            (0, 0, -0.9),
            (0, 0, 0.08),
            (0.04, 0, 1.12),
            (-0.13, 0.03, 3.2),
            (0.14, 0.05, 5.2),
            (0, 0, 6.97),
        ]
        if high:
            m.limb(
                trunk,
                [r * 1.55, r * 1.31, r, r * 0.77, r * 0.54, 0.045],
                "997859" if rain else "83604a",
                9,
            )
            for j in range(8 if wet or rain else 4):
                a = j * 2.4
                d = R(1.35, 2.45) if rain else R(0.86, 1.56) if wet else r * 3
                h = R(1.14, 1.95) if wet or rain else 0.82
                m.limb(
                    [
                        (0, 0, h),
                        radial(a, r, h * 0.49),
                        radial(a + 0.17, d * 0.61, 0.36 if wet else 0.085),
                        radial(a, d, -0.19),
                        radial(a, d * 1.08, -0.97),
                    ],
                    [0.16, 0.21, 0.153, 0.079, 0.035],
                    "82734c",
                    5,
                )
                if wet:
                    v = radial(a, d * 0.91)
                    m.limb(
                        [v + V((0, 0, -0.64)), v, v + V((0.05, 0, R(0.23, 0.61)))],
                        [0.14, 0.12, 0.026],
                        "94734e",
                        4,
                    )
        else:
            m.limb([(0, 0, -0.71), (0, 0, 6.63)], [r * 1.27, 0.055], "836045", 4)
        count = ([32, 19, 11] if narrow else [12, 10, 7])[lod]
        for i in range(count):
            t = i / count
            a = i * 2.4
            if narrow:
                lee = 0.47 * t if name == "Juniper" else 0
                p = V((lee, 0, 2.27 + 4.8 * t))
                length = R(0.87, 1.12) * (1.88 - 1.43 * t)
                if high:
                    m.limb(
                        [p, p + radial(a, length * 0.82, -0.23)], [0.06, 0.008], sides=3
                    )
                for k in range([4, 2, 1][lod]):
                    fan(
                        m,
                        p,
                        a + 0.35 * (k - 1),
                        length,
                        length * (0.51 + lod * 0.37),
                        -0.49 + 0.28 * t + 0.14 * k,
                        palette[int(2.9 * t)],
                        True,
                        not high,
                    )
            else:
                d = R(1.78, 2.42) * (1 - t**3)
                p = radial(a, d, 4.19 + t * 3 + R(-0.27, 0.32))
                if high:
                    m.limb(
                        [
                            (0, 0, 2.35 + t * 2.6),
                            radial(a - 0.23, d * 0.56, p.z - 0.86),
                            p,
                        ],
                        [0.184, 0.12, 0.028],
                        sides=5,
                    )
                    if rain and i % 2 == 0:
                        m.limb(
                            [
                                p,
                                p + V((0.12, 0.05, -1.22)),
                                p + V((0.08, 0.02, -R(2, 3.2))),
                            ],
                            [0.049, 0.026, 0.007],
                            "627239",
                            3,
                        )
                for k in range([16, 5, 3][lod]):
                    v = a + 2.4 * k
                    fan(
                        m,
                        p,
                        v,
                        R(1.34, 2.12),
                        0.81 + lod * 0.39,
                        R(-1.35, 0.58) if wet else R(-0.98, 1.06),
                        palette[min(2, int(t * 2 + R(0, 1)))],
                        False,
                        not high,
                    )
        m.finish(name + str(lod))

# Columnar wave-cut chalk, tilted slate and lichen-capped meadow stones.
for name, col in [("Chalk", "ece3cc"), ("Slate", "9da6b1"), ("Lichen", "918d79")]:
    m = Model()
    if name == "Lichen":
        m.rock(V((0, 0, 0)), (0.96, 0.91, 0.98), col)
    else:
        for j in range(3):
            center = radial(j * 2.4, 0.44 if j else 0)
            height = [1, 0.74, 0.45][j]
            r = [0.71, 0.47, 0.41][j]
            radii = [R(0.74, 1.17) for k in range(7)]
            prev = []
            for i, (z, f) in enumerate(
                [(-1, 1.09), (0.14, 1), (0.77, 0.88), (0.94, 0.72), (1, 0.47)]
            ):
                ring = []
                for k in range(8):
                    a = k * tau / 7
                    p = center + radial(
                        a, r * radii[k % 7] * f, z * height + 0.086 * sin(3 * a + j)
                    )
                    p.x += z * (0.12 if name == "Chalk" else 0.29)
                    ring.append(
                        m.point(
                            p,
                            tone(
                                "9aa657" if i == 4 and j else col,
                                [0.48, 0.87, 0.94, 1.14, 1][i],
                            ),
                            k / 7,
                            i / 4,
                            1,
                        )
                    )
                if i:
                    m.bridge(prev, ring)
                else:
                    m.faces.append(tuple(reversed(ring[:-1])))
                prev = ring
            m.faces.append(tuple(ring[:-1]))
    m.finish(name)

m = Model()
for j in range(6):
    a = j * 2.4
    p = radial(a, R(0.06, 0.62), 0.015)
    ring = [
        m.point(
            p + radial(a + t * tau / 14, 0.24, 0.013 * cos(t * 2)),
            tone("a3c94d" if j % 2 else "66a550"),
            t / 14,
            0.28,
            1,
        )
        for t in range(14)
    ]
    c = m.point(p, tone("48703c"), 0.5, 0.5, 1)
    for k in range(13):
        m.faces.append((c, ring[k], ring[k + 1]))
    if j == 0:
        for k in range(9):
            m.faces.append(
                tuple(
                    m.point(p + radial(k * 2.4 + s, d, h), tone("fff3df"), 0.28, 0.5, 1)
                    for s, d, h in [
                        (0, 0, 0),
                        (-0.47, 0.076, 0.037),
                        (0, 0.113, 0.11),
                        (0.47, 0.076, 0.037),
                    ]
                )
            )
m.finish("Lily")
for name in ["Rush", "Marram", "Heather"]:
    m = Model()
    for i in range(19):
        a = i * 2.4
        p = radial(a, R(0, 0.35), -0.12)
        h = R(0.67, 1.41) if name == "Rush" else R(0.35, 0.85)
        prev = []
        for j, t in enumerate([0, 0.6, 1]):
            row = [
                m.point(
                    p
                    + radial(a, t * t * 0.29, t * h)
                    + radial(a + 1.57, s * 0.035 * (1.04 - t)),
                    tone("9bad48" if name == "Rush" else "d4be77", 0.53 + t),
                    0.21 + s * 0.06,
                    t,
                    1,
                )
                for s in [-1, 1]
            ]
            if j:
                m.bridge(prev, row)
            prev = row
        if i % 5 == 0:
            tip = p + radial(a, 0.086, h)
            m.limb([p, tip], [0.015, 0.009], "859c40", 3)
            m.limb(
                [tip, tip + V((0.02, 0, 0.15))],
                [0.045, 0.023],
                {"Rush": "964a21", "Marram": "fff2b3", "Heather": "da8cf7"}[name],
                5,
            )
    m.finish(name)

# Shallow nurse log on the forest floor. Only the solid stem enters physics.
m = Model()
m.limb(
    [(i * 0.6 - 1.8, 0.05 * cos(i), 0.21 + 0.036 * sin(i)) for i in range(7)],
    [0.31, 0.29, 0.274, 0.283, 0.28, 0.23, 0.21],
    "946345",
    9,
)
m.limb(
    [(-0.71, 0, 0.31), (-0.65, 0.17, 0.55), (-0.39, 0.21, 0.68)],
    [0.132, 0.094, 0.045],
    "8a613c",
    5,
)
m.finish("Deadwood")
path = Path(tmp.name) / "biomes.png"
Image.open(atlas).resize((1024, 1024), Image.Resampling.LANCZOS).save(path)
tex.image = bpy.data.images.load(str(path))
bpy.ops.export_scene.gltf(
    filepath=str(Path("public/environment/biomes.glb").resolve()),
    export_format="GLB",
    export_vertex_color="ACTIVE",
    export_yup=True,
    export_animations=False,
)
