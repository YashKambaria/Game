"""Paint a shared orchard of cutouts, fissured bark and lichen sandstone."""

import random
from math import cos, sin
from PIL import Image, ImageDraw
import numpy as np

rng = np.random.default_rng(63)
random.seed(38)
R = random.uniform
N = 768


def noise(w, h):
    field = Image.fromarray(rng.normal(0, 1, (h, w)).astype("float32"))
    return np.asarray(field.resize((N, N), Image.Resampling.BICUBIC))


def paint(path):
    atlas = Image.new("RGBA", (2 * N, 2 * N))
    y, x = np.indices((N, N))
    grit = noise(480, 480)
    bend = noise(8, 4) * 11 + noise(27, 12) * 4 + noise(90, 36)

    def warp(f):
        return f[y, (x + bend).astype(int) % N]

    grain = warp(noise(86, 7) * 0.68 + noise(180, 22) * 0.35 + noise(350, 32) * 0.24)
    bark = (
        180
        + grain * 36
        + grit * 10
        - 72 * np.clip((-grain - 0.5) * 2, 0, 1)
        + noise(9, 11) * 15
    )
    stone = (
        181 + noise(7, 9) * 18 + noise(37, 34) * 15 + noise(110, 100) * 11 + grit * 16
    )
    stone -= 50 * np.exp(-abs(noise(6, 8) + noise(46, 52) * 0.08 + grit * 0.025) * 42)
    for i, f in enumerate([bark, stone]):
        moss = np.clip(
            (noise(10, 9) + noise(60, 70) * 0.4 + grit * 0.25 - 1.05) * 2, 0, 1
        )
        c = f[:, :, None] * (1 - moss[:, :, None] * np.array([0.29, 0.15, 0.59]))
        atlas.paste(Image.fromarray(np.clip(c, 0, 255).astype("uint8")), (N * i, 0))

    def spray(side, fern):
        im = Image.new("RGBA", (N, N))
        d = ImageDraw.Draw(im)

        def leaf(p, a, l, w):
            def at(t, b):
                return (
                    p[0] + l * t * cos(a) - w * b * sin(a),
                    p[1] + l * t * sin(a) + w * b * cos(a),
                )

            g = int(R(175, 250))
            for s in (-1, 1):
                c = g if s > 0 else int(g * 0.74)
                d.polygon(
                    [p, at(0.25, s * 0.86), at(0.59, s), at(0.85, s * 0.46), at(1, 0)],
                    (c, c, c),
                )
                for j in range(1, 5):
                    d.line(
                        [at(j * 0.15, 0), at(j * 0.15 + 0.2, s * 0.61)], (g, g, g), 2
                    )
            d.line([p, at(0.93, 0)], (255, 255, 218), 3)

        d.line([(384, 750), (384, 60)], (150, 154, 99), 9)
        for s in (-1, 1):
            for j in range(24 if fern else 8):
                t = j / (24 if fern else 8)
                p = (384, 666 - t * 572 + R(-8, 8))
                length = (0.87 - t * 0.55) * 344
                a = -1.57 + s * (1.29 - t * 0.73 + R(-0.1, 0.1))
                if fern:
                    leaf(p, a, length, 24 * (1 - 0.6 * t))
                    continue
                d.line(
                    [p, (384 + length * cos(a), p[1] + length * sin(a))],
                    (162, 148, 109),
                    6,
                )
                for i in range(9):
                    k = 0.1 + i * 0.108
                    q = (384 + k * length * cos(a), p[1] + k * length * sin(a))
                    leaf(
                        q,
                        a + (-1) ** i * R(0.28, 1.48),
                        R(71, 123) * (1 - 0.48 * t),
                        R(22, 47) * (1 - 0.4 * t),
                    )
        atlas.paste(im, (side * N, N))

    spray(0, False)
    spray(1, True)
    atlas.save(path)
