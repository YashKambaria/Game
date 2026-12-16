"""Three original ensembles. Run with bpy 4.5 from the project root."""

from timber import (
    bpy,
    Path,
    pi,
    sin,
    cos,
    atan2,
    hypot,
    wood,
    oak,
    trim,
    iron,
    gold,
    lime,
    sage,
    red,
    stone,
    box,
    beam,
    barrel,
    crate,
    finish,
    rng,
    poly,
    mat,
)
from timber import colors

mat.name = "Wayfarers • mineral and timber"
linen = "fff1cf"
ink = "243441"
jade = "217267"
clay = "b74426"
slate = "425475"
ash = "d7bf93"
sand = "ba9564"
moss = "5c802b"
ivory = "edd6ac"
pair = (-1, 1)
pick = rng.choice
rnd = rng.uniform


def prism(ring, z, d, c):
    # Counter-clockwise outline in elevation.
    n = len(ring)
    poly(
        [(x, y, z + s * d / 2) for s in pair for x, y in ring],
        [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
        + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)],
        c,
    )


def turned(x, y, z, profile, c, n=12):
    for (h, r), (k, t) in zip(profile, profile[1:]):
        poly(
            [
                (x + u * cos(i * 2 * pi / n), y + v, z + u * sin(i * 2 * pi / n))
                for v, u in [(h, r), (k, t)]
                for i in range(n)
            ],
            [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
            + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)],
            c,
        )


def pot(x, y, z, r, c):
    turned(
        x,
        y,
        z,
        [(0, r * 0.66), (0.85 * r, r), (1.42 * r, 0.55 * r), (1.6 * r, 0.7 * r)],
        c,
        9,
    )
    turned(x, y, z, [(1.6 * r, 0.52 * r), (1.64 * r, 0.52 * r)], trim, 9)


def vines(x, y, z, width, length):
    for i in range(int(width * 6)):
        a = x + i * 0.17
        for j in range(int(length * rnd(0.25, 1) * 8)):
            a += rnd(-0.065, 0.065)
            b = y - 0.116 * j
            r = rnd(0.083, 0.175)
            u = z + rnd(0.01, 0.14)
            # folded heart-shaped leaves
            poly(
                [
                    (a, b - r, u + 0.06),
                    (a + r, b, u),
                    (a + r * 0.54, b + r * 0.67, u),
                    (a, b + r * 0.38, u + 0.02),
                    (a - r * 0.7, b + r * 0.66, u),
                    (a - r, b, u),
                    (a, b, u + 0.08),
                ],
                [(k, (k + 1) % 6, 6) for k in range(6)],
                pick(["324c22", "526627", "729035", "99a845", moss]),
            )


def lantern(x, y, z):
    box(x, y + 0.35, z - 0.2, 0.08, 0.08, 0.61, trim)
    turned(x, y, z, [(-0.3, 0.12), (-0.21, 0.19), (0.18, 0.19), (0.33, 0.04)], iron, 6)
    turned(x, y, z, [(-0.19, 0.2), (0.15, 0.2)], "ffb839", 6)
    for i in range(6):
        box(
            x + 0.19 * cos(i * pi / 3),
            y,
            z + 0.19 * sin(i * pi / 3),
            0.03,
            0.4,
            0.03,
            trim,
        )


def bench(x, z):
    for i in pair:
        box(x + i * 0.72, 0.22, z, 0.13, 0.44, 0.48, trim)
    for j in range(3):
        box(x, 0.42, z + (j - 1) * 0.17, 1.9, 0.09, 0.16, oak)


def path(name, length, w, c):
    for i in range(length * 2):
        for j in range(w):
            x = (j - (w - 1) / 2 + (i % 2 - 0.5) * 0.55) * 0.67
            box(x, 0.003, i * 0.5, 0.647, 0.057, 0.48, pick(c), yaw=rnd(-0.03, 0.03))
    finish(name, 0)


path("Pavers", 5, 5, ["ac9282", "ae8f73", "bea482", "c9ac87"])
path("Pilgrim", 6, 4, ["8f826b", "afa58a", "9f987d", "978c79"])


# Window boxes with hanging flowers and painted shutters.
def planter(x, z):
    box(x, 1, z, 1.57, 0.32, 0.39, wood)
    box(x, 1.162, z, 1.64, 0.066, 0.433, oak)
    for k in pair:
        box(x + 0.62 * k, 1, z, 0.067, 0.338, 0.415, iron)
        box(x + 1 * k, 1.91, z - 0.243, 0.47, 1.51, 0.09, jade)
        for y in [1.32, 2.45]:
            box(x + 1 * k, y, z - 0.175, 0.48, 0.1, 0.067, oak)
    for j in range(15):
        a = x + rnd(-0.68, 0.68)
        b = rnd(1.17, 1.36)
        box(
            a,
            b,
            z + 0.083,
            0.18,
            0.23,
            0.16,
            pick(["419045", "648c2a", "2d6224"]),
            rnd(-0.81, 0.81),
        )
        turned(
            a,
            b + 0.076,
            z + 0.136,
            [(0, 0.049), (0.071, 0.103), (0.13, 0.061)],
            pick(["ff9237", "e5483e", "ffe665", linen]),
            6,
        )


# Orchard market. Individual tapered fish-scale tiles, hip caps and verge timbers.
def tiles(w, d, h, rise, palette):
    slope = atan2(rise, w)
    rows = round(hypot(w, rise) / 0.38)
    length = hypot(w, rise) / rows
    cols = round(2 * d / 0.48)
    width = 2 * d / cols
    for s in pair:
        box(s * w / 2, h + rise / 2, 0, hypot(w, rise), 0.16, d * 2, trim, -s * slope)
        for i in range(rows):
            for j in range(cols):
                a = i * length
                z = -d + (j + 0.5 + (i % 2) * 0.24) * width
                m = width * 0.491
                ring = [
                    (-0.05, -m),
                    (0.85 * length, -m),
                    (1.12 * length, -0.71 * m),
                    (1.22 * length, 0),
                    (1.12 * length, 0.71 * m),
                    (0.85 * length, m),
                    (-0.05, m),
                ]
                points = []
                for offset in [0, 0.056]:
                    for u, v in ring:
                        k = 0.10 + u * 0.17 + offset
                        points.append(
                            (
                                s * ((a + u) * cos(slope) + k * sin(slope)),
                                h + rise - (a + u) * sin(slope) + k * cos(slope),
                                z + s * v,
                            )
                        )
                poly(
                    points,
                    [tuple(range(7)), tuple(range(13, 6, -1))]
                    + [((k + 1) % 7, k, k + 7, (k + 1) % 7 + 7) for k in range(7)],
                    pick(palette),
                )
        for z in [-d, d]:
            beam(0, h + rise + 0.05, s * w, h, z, 0.21, oak)
    for j in range(cols):
        box(
            0,
            h + rise + 0.16,
            -d + (j + 0.5) * width,
            0.36,
            0.32,
            width * 0.98,
            palette[0],
            pi / 4,
        )


def table(x, z, w, c=wood):
    for s in pair:
        for k in pair:
            box(x + s * (w / 2 - 0.14), 0.45, z + k * 0.33, 0.112, 0.9, 0.112, trim)
    box(x, 0.9, z, w, 0.11, 0.92, c)
    box(x, 0.76, z, w - 0.15, 0.14, 0.8, c)


def stocks(x, z, c, books=False):
    for s in pair:
        box(x + s * 1.38, 1.18, z, 0.14, 2.36, 0.5, c)
    for i in range(4):
        y = 0.23 + 0.61 * i
        box(x, y, z, 2.77, 0.095, 0.48, c)
        if books or i == 1:
            for j in range(18):
                h = rnd(0.27, 0.47)
                a = x - 1.19 + 0.138 * j
                box(
                    a,
                    y + 0.05 + h / 2,
                    z,
                    0.122,
                    h,
                    0.32,
                    pick([slate, jade, clay, wood, linen]),
                )
                box(a, y + 0.13, z + 0.165, 0.12, 0.019, 0.018, gold)
        else:
            for j in range(6):
                pot(
                    x - 1.08 + 0.43 * j,
                    y + 0.05,
                    z,
                    0.191,
                    pick([jade, clay, oak, linen]),
                )


def lattice(x, y, z):
    for s in pair:
        box(x + s * 0.69, y, z, 0.117, 1.58, 0.21, trim)
        box(x, y + s * 0.77, z, 1.63, 0.12, 0.29, wood)
        for i in range(-3, 4):
            u = 0.645 - abs(i) * 0.187
            beam(
                x - u + i * 0.187,
                y - s * u + i * -0.187 * s,
                x + u + i * 0.187,
                y + s * u + i * -0.187 * s,
                z,
                0.041,
                oak,
            )
    box(x, y + 0.85, z, 1.74, 0.14, 0.34, oak)


def shop(name, w, d, h, rise, palette):
    for s in pair:
        z = s * d
        for k in pair:
            x = k * (w + 1) / 2
            for y, b in [(0.55, 1.1), ((h + 2.61) / 2, h - 2.61)]:
                box(x, y, z, w - 1, b, 0.2, lime)
            for j in pair:
                box(
                    x + j * ((w - 1) / 4 + 0.35),
                    1.86,
                    z,
                    (w - 2.4) / 2,
                    1.53,
                    0.2,
                    lime,
                )
            lattice(x, 1.86, z)
            for a in [k * w, k * 1.03]:
                box(a, h * 0.5, z, 0.22, h, 0.32, trim)
            for j in range(3):
                for i in range(4):
                    box(
                        x + (i - 1.5) * (w - 1) / 4,
                        0.12 + 0.24 * j,
                        z,
                        (w - 1) / 4 - 0.016,
                        0.226,
                        0.29,
                        pick([stone, sand, ash]),
                    )
            beam(k * 1.04, 2.82, k * w, h, z, 0.175, trim)
        if s < 0:
            box(0, 1.35, z, 2, 2.7, 0.21, lime)
        box(0, (h + 2.7) / 2, z, 2, h - 2.7, 0.22, lime)
        prism([(-w, h), (w, h), (0, h + rise)], z, 0.22, linen)
        for y in [h, 2.73]:
            box(0, y, z, w * 2 + 0.27, 0.2, 0.36, trim)
        for j in range(-3, 4):
            a = rise * (1 - abs(j) / 4)
            box(j * w / 4, h + a / 2, z, 0.13, a, 0.295, wood)
        for k in pair:
            beam(0, h + 0.12, k * w * 0.55, h + 0.45 * rise, z, 0.16, wood)
            beam(0, h + rise, k * w, h, z, 0.2, trim)
        # side returns and brick quoins
        x = s * w
        box(x, h / 2, 0, 0.19, h, 2 * d, lime if name != "Pottery" else sand)
        for j in range(5):
            box(x, h * 0.5, (j - 2) * d / 2, 0.24, h, 0.16, trim)
        for y in [0.38, 1, 2.7, h]:
            box(x, y, 0, 0.27, 0.166, d * 2, wood)
        for k in pair:
            for j in range(8):
                box(
                    x,
                    0.18 + j * 0.35,
                    k * d,
                    0.55 if j % 2 else 0.37,
                    0.33,
                    0.42 if j % 2 else 0.65,
                    pick([clay, wood, "c7754e"]),
                )
        lantern(s * 1.28, 2.29, d + 0.49)
    for k in pair:
        planter(k * (w + 1) / 2, d + 0.289)
    # Twin sunburst braces with an enamel centre over the shop entrance.
    for k in pair:
        beam(0, h + 0.13, k * w * 0.43, h + 0.49 * rise, d + 0.17, 0.12, oak)
        beam(0, h + rise - 0.17, k * w * 0.43, h + 0.49 * rise, d + 0.17, 0.12, oak)
    box(0, h + 0.43 * rise, d + 0.27, 0.64, 0.64, 0.13, wood, pi / 4)
    box(0, h + 0.43 * rise, d + 0.36, 0.46, 0.46, 0.091, gold, pi / 4)
    box(0, h + 0.43 * rise, d + 0.44, 0.286, 0.286, 0.1, jade, pi / 4)
    tiles(w + 0.46, d + 0.56, h - 0.39, rise + 0.39, palette)
    for j in range(int(5 * d)):
        box(0, 0.03, (j + 0.5) * 0.4 - d, 2 * w, 0.07, 0.393, oak)
    for i in range(15):
        box(
            -w * 0.58,
            h - 0.94 + i * 0.217,
            -1,
            0.86,
            0.211,
            0.8,
            pick(["9c4934", "ac5631", "983c24"]),
        )
    for k in [2.18, 2.45]:
        box(-w * 0.58, h + k, -1, 1.07, 0.19, 1, ash)
    if name == "Hearth":
        # quilt and carved headboard
        for x in [-w + 0.98, w - 0.98]:
            box(x, 0.36, -1.28, 1.51, 0.65, 2.51, trim)
            box(x, 0.71, -1.28, 1.48, 0.24, 2.46, linen)
            box(x, 0.855, -0.95, 1.52, 0.11, 1.91, slate)
            for j in range(5):
                box(x, 0.92, -0.19 - 0.13 * j, 1.53, 0.03, 0.045, gold)
            box(x, 0.9, -2.23, 1.09, 0.195, 0.49, ivory)
        table(0, -d + 0.67, 2.2)
        pot(0, 0.96, -d + 0.66, 0.29, jade)
        bench(0, -d + 1.48)
    elif name == "Pottery":
        stocks(0, -d + 0.41, trim)
        table(-1.86, 0.26, 2.4)
        for j in range(4):
            pot(-2.63 + 0.51 * j, 0.96, 0.28, 0.226, pick([jade, clay]))
        for z in [-1.8, -0.42, 1]:
            turned(2, 0, z, [(0, 0.5), (0.18, 0.52), (0.66, 0.21), (0.76, 0.56)], wood)
            pot(2, 0.76, z, 0.31, clay)
        for i in range(12):
            x = (i - 5.5) * 0.51
            box(
                x,
                2.97,
                d + 0.81,
                0.512,
                0.09,
                1.97,
                linen if i % 2 else slate,
                tilt=0.31,
            )
            box(x, 2.56, d + 1.73, 0.51, 0.28, 0.09, linen if i % 2 else slate)
        for s in pair:
            box(3 * s, 1.31, d + 1.68, 0.12, 2.62, 0.12, wood)
    else:
        stocks(-1.69, -d + 0.4, wood, True)
        table(1.71, -1.52, 3.17)
        bench(1.7, -0.57)
        for i in range(3):
            box(1.1 + i * 0.41, 0.98, -1.59, 0.38, 0.04, 0.51, linen, yaw=0.13 * i)
        barrel(-2.7, 0, 0.32)
        crate(-2, 0.06, 1.3, 0.93)
        # clock turret with open belfry and four-sided tiled crown
        box(0, 6.28, 1.54, 3.32, 4.55, 3.29, ivory)
        for y in [6.11, 8.39, 9.78]:
            box(0, y, 1.54, 3.72, 0.24, 3.72, wood)
        for s in pair:
            for k in pair:
                box(s * 1.6, 7.5, 1.54 + k * 1.6, 0.23, 4.7, 0.22, trim)
        turned(
            0, 8.57, 1.54, [(0, 0.63), (0.23, 0.45), (0.92, 0.24), (1.18, 0.1)], gold
        )
        for i in range(32):
            a = i * pi / 16
            box(1.03 * cos(a), 7.27 + 1.03 * sin(a), 3.25, 0.11, 0.23, 0.15, wood, a)
        for i in range(12):
            a = i * pi / 6
            box(0.811 * cos(a), 7.27 + 0.811 * sin(a), 3.26, 0.21, 0.061, 0.13, iron, a)
        beam(-0.31, 7.78, 0, 7.27, 3.36, 0.1, iron)
        beam(0, 7.27, 0.65, 7.53, 3.36, 0.075, iron)
        for i in range(9):
            u = 2.17 - 0.23 * i
            box(0, 9.99 + 0.23 * i, 1.54, u * 2, 0.26, u * 2, pick(palette))
        turned(0, 11.87, 1.54, [(0, 0.28), (0.51, 0.14), (1.02, 0.012)], gold)
    finish(name, 0)


shop("Hearth", 3.48, 3, 3.5, 2.91, ["49579f", "46599a", "526fbe", "7085cf"])
shop("Pottery", 3.74, 3.1, 3.51, 1.83, ["a53c27", "bb562b", "d55f2f", "db7335"])
shop("Belfry", 3.93, 3.2, 4.17, 2.52, ["a03722", "b03924", "d44522", "dc5428"])
for s in pair:
    for k in pair:
        box(s * 3.12, 1.57, k * 1.79, 0.162, 3.14, 0.162, trim)
        beam(s * 3.12, 2.06, s * 2.45, 2.94, k * 1.79, 0.12, wood)
    box(0, 2.91, s * 1.81, 6.56, 0.17, 0.17, wood)
    for i in range(15):
        x = (i - 7) * 0.45
        c = linen if i % 2 else jade
        box(x, 3.3, s * 1.09, 0.452, 0.09, 2.41, c, tilt=s * 0.421)
        prism(
            [
                (x - 0.224, 2.83),
                (x - 0.224, 2.61),
                (x, 2.46),
                (x + 0.224, 2.61),
                (x + 0.224, 2.83),
            ],
            2.17 * s,
            0.065,
            c,
        )
    table(1.42 * s, 0.7, 2.76)
    for i in range(3):
        x = (0.58 + i * 0.87) * s
        for k in pair:
            box(x, 1.01, 0.7 + k * 0.4, 0.85, 0.17, 0.07, oak)
        for j in range(12):
            turned(
                x + (j % 4 - 1.5) * 0.19,
                0.96,
                0.7 + (j // 4 - 1) * 0.2,
                [(0, 0.07), (0.095, 0.104), (0.19, 0.056)],
                [clay, "e2a42e", "92b531"][i],
                6,
            )
    barrel(s * 2.35, 0, -1.23)
    crate(s * 1.41, 0, -1.29, 0.81)
finish("Bazaar", 0)
for j in range(4):
    for i in range(14):
        a = (i + j * 0.5) * pi / 7
        box(
            cos(a) * 0.98,
            0.13 + j * 0.25,
            sin(a) * 0.98,
            0.36,
            0.236,
            0.43,
            ash if j == 3 else stone,
            yaw=-a,
        )
for s in pair:
    box(s * 0.96, 1.62, 0, 0.17, 3.24, 0.17, wood)
box(0, 2.29, 0, 2.77, 0.17, 0.17, trim)
box(0, 1.81, 0, 0.04, 1.02, 0.04, sand)
pot(0, 1.1, 0, 0.24, oak)
tiles(1.47, 1.19, 2.8, 0.88, [clay, red, "eb713b"])
finish("Well", 0)

# Cart left with a damaged wheel, and a consignment of glazed earthenware.
for i in range(8):
    box((i - 3.5) * 0.204, 0.64, 0, 0.197, 0.15, 2.57, oak)
for k in pair:
    box(k * 0.72, 0.48, 1.1, 0.127, 0.14, 4.55, wood, tilt=0.17)
    for i in range(3):
        box(k * 0.82, 0.83 + i * 0.19, 0, 0.133, 0.157, 2.51, wood)
    for z in [-1.18, 1.18]:
        box(k * 0.83, 1, z, 0.15, 0.91, 0.14, trim)
    for i in range(16):
        a = i * pi / 8
        box(
            k * 1,
            0.61 + 0.59 * cos(a),
            0.59 * sin(a),
            0.142,
            0.113,
            0.245,
            trim,
            tilt=a,
        )
        if i % 2 == 0:
            box(
                k * 1,
                0.61 + 0.293 * cos(a),
                0.293 * sin(a),
                0.077,
                0.574,
                0.086,
                oak,
                tilt=a,
            )
    box(k * 1, 0.61, 0, 0.31, 0.221, 0.221, iron)
barrel(0, 0.71, -0.73, 0.405, 0.99)
for k in pair:
    pot(0.33 * k, 0.71, 0.366, 0.323, jade)
finish("Wagon", 0.009)
crate(0, 0, 0, 1.14)
crate(0.12, 1.14, 0.1, 0.81)
barrel(1.25, 0, 0.04, 0.523, 1.15)
pot(1.25, 1.15, 0.04, 0.32, jade)
pot(-0.47, 0, 0.86, 0.44, red)
finish("Freight", 0)
# Rainwood trailhead survey kiosk with a relief map and pin markers.
for k in pair:
    box(k * 1.18, 1.43, 0, 0.148, 2.86, 0.174, wood)
    box(k * 1.18, 0.25, 0, 0.34, 0.5, 0.34, iron)
box(0, 1.76, 0, 2.34, 1.64, 0.18, iron)
for k in pair:
    box(0, 1.76, k * 0.104, 2.17, 1.47, 0.045, ivory)
    for j in range(7):
        a = j * 0.84
        box(
            -0.72 + 0.234 * j,
            1.83 + 0.286 * cos(a),
            k * 0.14,
            0.46,
            0.518,
            0.026,
            jade,
            a,
        )
        box(
            -0.72 + 0.234 * j,
            1.83 + 0.286 * cos(a),
            k * 0.162,
            0.12,
            0.12,
            0.03,
            gold,
            pi / 4,
        )
    box(0.81, 1.37, k * 0.153, 0.14, 0.14, 0.05, clay, pi / 4)
box(0, 2.79, 0, 2.94, 0.15, 1.33, wood, tilt=0.13)
finish("TrailMap", 0.008)


# The drowned road: wedge-cut arch stones, paired engaged shafts, broken wall courses.
def arch(x, y, z, r, t, d, n=15):
    for i in range(n):
        a, b = (i + 0.026) * pi / n, (i + 0.974) * pi / n
        k = r + t * (1.32 if i == n // 2 else 1)
        prism(
            [
                (x + u * cos(v), y + u * sin(v))
                for u, v in [(r, a), (k, a), (k, b), (r, b)]
            ],
            z,
            d + (0.24 if i == n // 2 else 0),
            pick([ash, ivory, "c2af89", "af9c79"]),
        )


def pier(x, y, z, h, r):
    turned(
        x,
        y,
        z,
        [
            (0, 1.47 * r),
            (0.3, 1.47 * r),
            (0.47, 1.1 * r),
            (0.57, 1.13 * r),
            (0.66, 0.93 * r),
            (h - 0.61, 0.8 * r),
            (h - 0.5, 1.05 * r),
            (h - 0.31, r),
            (h - 0.14, r * 1.44),
            (h, 1.44 * r),
        ],
        ash,
    )
    for u in [0.64, h - 0.63]:
        turned(x, y + u, z, [(0, r * 1.09), (0.138, r * 1.09)], sand)
    box(x, y + h - 0.1, z, r * 3, 0.2, r * 3, ivory)


def blocks(x, z, w, h, d, broken=False):
    n = round(w / 0.88)
    for j in range(round(h / 0.42)):
        u = -w / 2
        for i in range(n + j % 2):
            a = w / n * (0.5 if j % 2 and (i == 0 or i == n) else 1)
            if not broken or j * 0.42 < h - 0.68 - 0.78 * sin(u * 1.4) - rnd(0, 0.71):
                box(
                    x + u + a / 2,
                    0.205 + j * 0.42,
                    z,
                    a - 0.022,
                    0.4,
                    d + rnd(0, 0.129),
                    pick(
                        [
                            "9d9278",
                            "afa080",
                            "aaa187",
                            "938d77",
                            "a69a82",
                            "8a866d" if j < 3 else ash,
                        ]
                    ),
                )
                # Oxide wash on the lower edges of each stone.
                for idx in [-8, -7, -4, -3]:
                    color = colors[idx]
                    colors[idx] = tuple(f * 0.592 for f in color[:3]) + (1,)
            u += a


def portal(x, z, r, h, t):
    arch(x, h, z, r, t, 1.13)
    for s in pair:
        pier(x + s * (r + t * 0.5), 0, z, h, t * 0.61)
        for j in range(7):
            a = (j + 0.5) * pi / 14
            y = h + (r + t) * sin(a)
            width = (r + t) * (cos(a - pi / 28) - cos(a + pi / 28))
            box(
                x + s * (r + t) * cos(a) * cos(pi / 28),
                (h + r + t + 0.4 + y) / 2,
                z,
                width,
                h + r + t + 0.4 - y,
                0.77,
                pick([stone, sand, "a19076"]),
            )
    box(x, h + r + t + 0.4, z, 2 * (r + t) + 0.48, 0.23, 1.36, ash)


def rubble(x, z, count):
    for i in range(count):
        a = rnd(0, pi * 2)
        r = rnd(0.2, 1.5)
        box(
            x + cos(a) * r,
            (1.6 - r) * 0.28,
            z + sin(a) * r,
            rnd(0.42, 0.9),
            0.38,
            0.49,
            pick([stone, sand, ash]),
            rnd(-0.67, 0.67),
            rnd(-0.45, 0.45),
            a,
        )


portal(0, 3.66, 1.76, 3.82, 0.66)
for s in pair:
    blocks(s * 4.23, 3.66, 3.62, 8.62, 1.12, True)
    blocks(s * 2.87, 3.66, 1.18, 9.66, 1.49, True)
    for y in [0.32, 3.74, 6.65]:
        box(s * 4.23, y, 3.66, 3.8, 0.28, 1.55, ash)
        box(s * 2.87, y, 3.66, 1.63, 0.44, 1.81, ivory)
    pier(4.76 * s, 0, 4.39, 6.55, 0.41)
    vines(s * 4.14 - 1.41, 6.81, 4.78, 2.94, 3.5)
    for j in range(3):
        pier(
            s * 4.86,
            0,
            1.14 - j * 2.61,
            4.79 if s == 1 or j == 2 else 1.8 + j * 0.69,
            0.43,
        )
    for y in [1.01, 3.57, 6.95]:
        for j in range(6):
            x = s * (3.41 + j * 0.43)
            box(x, y, 4.36, 0.269, 0.269, 0.131, sand, pi / 4)
    box(s * 2.86, 5.21, 4.482, 0.84, 2.5, 0.12, "7a7866")
    for y in [4.39, 5.22, 6.04]:
        box(2.86 * s, y, 4.58, 0.457, 0.457, 0.153, ash, pi / 4)
        box(2.86 * s, y, 4.68, 0.24, 0.24, 0.096, jade, pi / 4)
    vines(4.7 * s - 0.5, 4.01, 4.93, 1.12, 2.65)
    rubble(6.47 * s, 4.86, 16)
    blocks(s * 3.94, -4.49, 4.01, 6.3, 0.82, True)
    pier(s * 1.85, 0, -2.92, 4.21, 0.47)
    # votive bowls
    turned(
        s * 2.76,
        0,
        1.11,
        [(0, 0.62), (0.23, 0.62), (0.39, 0.36), (1.14, 0.32), (1.53, 0.64)],
        stone,
    )
    turned(s * 2.76, 1.52, 1.11, [(0, 0.64), (0.13, 0.67)], gold)
arch(0, 4.21, -2.92, 1.55, 0.56, 1.15)
vines(-2.39, 6.76, 4.45, 3.13, 1.95)
turned(
    0, 0, -2.55, [(0, 1.34), (0.23, 1.34), (0.35, 1.1), (1.21, 0.84), (1.37, 1.11)], ash
)
for i in range(24):
    a = i * pi / 12
    box(
        1.17 * cos(a),
        2.62 + 1.17 * sin(a),
        -2.55,
        0.21,
        0.32,
        0.35,
        gold if i % 3 == 0 else jade,
        a,
    )
box(0, 2.62, -2.55, 0.89, 0.89, 0.44, gold, pi / 4)
# Fragmentary second storey and an open oculus.
for s in pair:
    pier(1.83 * s, 6.89, 3.65, 2.63, 0.39)
    for j in range(3):
        box(s * 3.24, 7.15 + j * 0.46, 3.67, 1.43, 0.42, 1.06, ash)
arch(0, 9.52, 3.67, 1.46, 0.739, 1.29)
vines(-1.34, 11.18, 4.37, 1.57, 1.91)
finish("Solarium", 0)

for j in range(31):
    for i in range(21):
        a = (i + j % 2 * 0.5) * 2 * pi / 21
        if (
            (j < 7 and abs(sin(a)) < 0.33 and cos(a) > 0)
            or (j in [14, 15, 16, 17, 24, 25, 26] and abs(sin(2 * a)) < 0.23)
            or (j > 26 and i % 3 == 1)
        ):
            continue
        r = 3.2 if j >= 26 else 2.99
        box(
            r * sin(a),
            0.22 + j * 0.444,
            r * cos(a),
            r * 0.307,
            0.437,
            0.72,
            pick(["968c78", "b4a78b", "a79778", "918974"]),
            yaw=a,
        )
        if j == 25 and i % 2 == 0:
            box(
                3.34 * sin(a),
                11.13,
                3.34 * cos(a),
                0.54,
                0.85,
                0.67,
                ash,
                tilt=0.31,
                yaw=a,
            )
for j in [1, 12, 26]:
    for i in range(24):
        a = i * pi / 12
        box(
            3.07 * sin(a), 0.23 + j * 0.444, 3.07 * cos(a), 0.89, 0.34, 1.01, ash, yaw=a
        )
arch(0, 2.32, 3.26, 0.92, 0.41, 0.56)
vines(-1.42, 11.91, 3.6, 2.76, 4.84)
vines(-1.81, 5.77, 3.56, 1.81, 2.4)
finish("Bastion", 0)
portal(0, 0, 1.97, 2.85, 0.52)
for s in pair:
    blocks(7.22 * s, 0, 9.42, 4.51, 1, True)
    for x in [2.99, 7.18, 11.64]:
        blocks(x * s, 0, 1.19, 5.81, 1.54, True)
        box(x * s, 0.42, 0, 1.67, 0.84, 1.84, stone)
        vines(x * s - 0.55, 3.56, 0.92, 1.24, 2.91)
    rubble(5 * s, 1.08, 16)
    vines(s * 2.61 - 0.83, 5.82, 0.78, 1.68, 2.24)
finish("Curtain", 0)
# longitudinal axis X, deck flush with both abutments
box(0, -0.28, 0, 14, 0.56, 3.86, stone)
for x in [-6.1, 0, 6.1]:
    box(x, -2.87, 0, 1.29, 5.31, 3.75, stone)
    for s in pair:
        for i in range(12):
            box(x, -0.25 - 0.43 * i, 1.88 * s, 1.47, 0.417, 0.62, ash)
for s in pair:
    for a in [-3.05, 3.05]:
        arch(a, -3.37, s * 1.58, 2.39, 0.59, 0.85)
    for j in range(17):
        x = (j - 8) * 0.817
        box(x, 0.28, s * 1.73, 0.8, 0.65, 0.42, stone)
        box(x, 0.65, s * 1.73, 0.813, 0.13, 0.55, ash)
finish("Viaduct", 0)


# Rainwood field station. Transparent panels are separate draw calls.
def cabinet(name, w, d, h, lab):
    for s in pair:
        for z in [-d, 0, d]:
            box(s * w, h / 2, z, 0.18, h, 0.19, ink)
        for y in [0.26, h - 0.25]:
            box(s * w, y, 0, 0.159, 0.48, 2 * d, oak)
        for i in range(13):
            box(s * w, h * 0.5, (i - 6) * d / 6, 0.11, h, 0.077, ink)
        if not lab:
            for i in range(14):
                box(s * w, 0.15 + i * 0.225, 0, 0.17, 0.208, 2 * d, wood)
        for k in pair:
            x = k * (w + 1.13) * 0.5
            for y in [0.16, h - 0.21]:
                box(x, y, s * d, w - 1.12, 0.36, 0.18, iron)
            for j in range(5):
                box(
                    k * (1.13 + (w - 1.13) * j / 4), h * 0.5, s * d, 0.087, h, 0.16, ink
                )
        if s < 0:
            box(0, h * 0.5, -d, 2.29, h, 0.21, oak)
        box(0, h - 0.21, d, 2.26, 0.38, 0.22, ink)
        if s < 0:
            box(0, 1.4, s * d, 2 * w, 0.06, 0.11, iron)
        if s > 0:
            # keep doorway clear of the glazing rail

            for k in pair:
                box(k * (w + 1.13) * 0.5, 1.4, d, w - 1.13, 0.06, 0.11, iron)
        if s < 0:
            for y in [h, h + 0.17]:
                box(0, y, 0, w * 2 + 1.86, 0.16, d * 2 + 2, oak if y == h else iron)
        for j in range(6):
            box(s * (w - 0.28 + j * 0.162), h * 0.5, d + 0.187, 0.079, h, 0.33, oak)
        for j in range(7):
            box(
                s * (1.45 + 0.105 * j), h - 0.21, d + 0.135, 0.057, 0.21, 0.11, "ff9239"
            )
    for j in range(19):
        box((j - 9) * w / 9, h - 0.08, 0, 0.084, 0.164, 2 * d + 1.86, wood)
    box(0, 0.015, 0, w * 2, 0.08, d * 2, "998b7a")
    if lab:
        for s in pair:
            x = 2.54 * s
            table(x, -1.61, 3.2, ivory)
            box(x, 1.36, -1.74, 0.104, 0.78, 0.13, iron)
            box(x, 1.55, -1.73, 1.28, 0.77, 0.095, ink)
            box(x, 1.55, -1.674, 1.17, 0.65, 0.021, "207282")
            for i in range(16):
                box(
                    x + (i - 7.5) * 0.064,
                    1.54 + 0.151 * sin(i * 0.68),
                    -1.655,
                    0.043,
                    0.075,
                    0.012,
                    "a0ffdf",
                )
            box(x, 0.98, -1.41, 0.69, 0.061, 0.26, iron)
            for i in range(4):
                turned(
                    x + 0.88 + i * 0.14,
                    0.96,
                    -1.62,
                    [(0, 0.054), (0.22, 0.054), (0.259, 0.031), (0.31, 0.031)],
                    pick([sage, jade, clay]),
                    8,
                )
            bench(x, 0.68)
            box(3.29 * s, h + 0.55, 0, 2.91, 0.136, 4, ink, tilt=0.12)
            for i in range(6):
                box(
                    3.29 * s + (i - 2.5) * 0.48,
                    h + 0.637,
                    0,
                    0.45,
                    0.065,
                    3.84,
                    "295486",
                    tilt=0.12,
                )
            for a in pair:
                box(3.29 * s, h + 0.42, a * 1.32, 2.46, 0.47, 0.09, iron)
        stocks(0, -d + 0.38, iron, True)
    else:
        stocks(0, -d + 0.38, wood)
        table(1.72, 0.1, 1.9)
        pot(1.8, 0.96, 0.1, 0.27, jade)
        for j in range(2):
            box(-2.46, 0.51 + 1.2 * j, -0.55, 1.42, 0.19, 2.48, iron)
            box(-2.46, 0.71 + 1.2 * j, -0.55, 1.39, 0.24, 2.43, jade)
            box(-2.46, 0.9 + 1.2 * j, -1.42, 1, 0.14, 0.46, linen)
            for s in pair:
                box(-2.46 + s * 0.68, 1, -0.55 + 1.13 * (j * 2 - 1), 0.1, 2, 0.1, ink)
        for j in range(12):
            box(
                0.8,
                h + 0.32 + j * 0.38,
                -1.61,
                0.071,
                0.39,
                0.071,
                red if j % 2 else linen,
            )
        for j in range(4):
            box(0.8, h + 3.37 + j * 0.37, -1.61, 2 - j * 0.38, 0.046, 0.045, iron)
        crate(2.34, 0, 1.54, 0.85)
    finish(name, 0)
    for s in pair:
        for k in pair:
            box(k * (w + 1.13) / 2, h / 2, s * d, w - 1.13, h - 0.53, 0.028, "90d4dd")
        if lab:
            box(s * w, h / 2, 0, 0.028, h - 0.66, d * 2, "9ccfdf")
    finish(name + "Glass", 0)


cabinet("CanopyLab", 5.19, 3.3, 3.51, True)
cabinet("Ranger", 3.64, 3, 3.11, False)
for j in range(20):
    box(0, 0.006, (j + 0.5) * 0.25, 2.87, 0.064, 0.243, oak)
finish("Walkway", 0)
for s in pair:
    for k in pair:
        box(s * 2.67, 5.26, k * 2, 0.32, 10.56, 0.32, wood)
        box(s * 2.67, 0.36, k * 2, 0.58, 0.72, 0.58, stone)
        for j in range(3):
            y = 3.5 * j
            beam(s * 2.67, y + 0.2, -s * 2.67, y + 3.42, k * 2, 0.19, oak)
            box(k * 2.67, y + 1.8, 0, 0.18, 0.18, 5.13, oak, tilt=s * 0.66)
            if k == 1:
                box(0, y + 3.44, 2 * s, 6.36, 0.24, 0.28, trim)
            if s == 1:
                box(2.67 * k, y + 3.44, 0, 0.24, 0.25, 4.64, trim)
    box(s * 1.9, 12.11, 0, 0.16, 3.24, 3.28, oak)
    for k in pair:
        box(s * 1.9, 12.11, k * 1.61, 0.19, 3.24, 0.18, iron)
    if s < 0:
        box(0, 11.07, -1.61, 3.8, 1.12, 0.17, wood)
        for i in range(7):
            box((i - 3) * 0.612, 12.09, -1.61, 0.065, 3.18, 0.068, iron)
    box(s * 1.42, 11.08, 1.61, 1.04, 1.16, 0.18, oak)
    box(s * 0.92, 12.11, 1.61, 0.1, 3.21, 0.11, iron)
    box(s * 3.39, 11.08, -1.28, 0.09, 1.17, 3.65, wood)
    for j in range(5):
        box(s * 3.4, 11.57, (j - 2) * 0.71 - 1.28, 0.13, 0.14, 0.635, oak)
box(0, 10.39, -0.29, 7.16, 0.22, 5.83, oak)
box(0, 13.78, 0, 6.47, 0.24, 5.77, iron)
box(0, 13.62, 0, 6.31, 0.12, 5.62, oak)
for j in range(3):
    s = 1 if j % 2 == 0 else -1
    z = 3.47 if s == 1 else 5.29
    for k in range(20):
        x = (k - 9.5) * 0.356 * s
        y = 3.5 * j + 0.175 * (k + 1)

        if k % 4 == 0:
            for side in pair:
                box(x, y + 0.44, z + side * 0.84, 0.095, 1.12, 0.094, wood)
    for side in pair:
        for y in [-0.129, 1.023]:
            beam(
                -3.56 * s,
                y + j * 3.5,
                3.56 * s,
                y + (j + 1) * 3.5,
                z + side * 0.84,
                0.14,
                wood,
            )
    box(
        4.37 * s,
        (j + 1) * 3.5 - 0.091,
        4.04 if j != 2 else 2.42,
        1.68,
        0.182,
        4.36 if j != 2 else 4.03,
        oak,
    )
    box(
        5.14 * s,
        (j + 1) * 3.5 + 0.5,
        4.04 if j != 2 else 2.42,
        0.11,
        1,
        4.36 if j != 2 else 4.03,
        wood,
    )
    if j:
        box(4.97 * s, (j + 1) * 1.75, 3.92, 0.19, (j + 1) * 3.5, 0.19, wood)
box(4.34, 11.05, 0.473, 1.5, 1.1, 0.113, wood)
for j in range(11):
    box(-3.49 + j * 0.7, 10.97, -3.14, 0.11, 1.21, 0.113, wood)
box(0, 11.53, -3.14, 7.11, 0.132, 0.136, wood)
for j in range(14):
    box(-3.18, 13.6, -2.51 + 0.38 * j, 0.409, 0.16, 0.18, trim)
    box(3.18, 13.6, -2.51 + 0.38 * j, 0.409, 0.16, 0.18, trim)
finish("Lookout", 0)
# A continuous walking plane follows the centreline of each tread.
for j in range(3):
    s = 1 if j % 2 == 0 else -1
    z = 3.47 if s == 1 else 5.29
    box(
        0,
        3.5 * j + 1.75 - 0.059,
        z,
        hypot(7.12, 3.5),
        0.104,
        1.79,
        wood,
        s * atan2(3.5, 7.12),
    )
finish("StairSlope", 0)
for j in range(3):
    s = 1 if j % 2 == 0 else -1
    z = 3.47 if s == 1 else 5.29
    for k in range(20):
        box(
            (k - 9.5) * 0.356 * s,
            3.5 * j + 0.175 * (k + 0.5) - 0.065,
            z,
            0.364,
            0.13,
            1.79,
            oak,
        )
finish("Treads", 0)
bench(0, 0)
finish("Seat", 0.01)
bpy.ops.export_scene.gltf(
    filepath=str(Path("public/environment/civil.glb").resolve()),
    export_format="GLB",
    export_vertex_color="ACTIVE",
    export_yup=True,
    export_animations=False,
)
