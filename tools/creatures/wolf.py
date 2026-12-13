from math import sin, cos, pi, sqrt, atan2, acos
from rig import Rig, sides

ink = "253045"
grey = "526681"
silver = "96aabb"
snow = "e1e6e4"
coal = "182035"
gaits = {"Walk": (1.14, 0.55), "Trot": (1.88, 0.42), "Run": (2.48, 0.32), "Sprint": (3.03, 0.26)}


def build():
    r = Rig("wolf")
    r.joint("Body", (0, 0.7, 0), None)
    r.joint("Neck", (0, 0.75, -0.33))
    r.joint("Head", (0, 0.974, -0.535), "Neck")
    r.joint("Jaw", (0, 0.94, -0.66), "Head")
    r.joint("Tail", (0, 0.783, 0.452))
    r.joint("Brush", (0, 0.545, 0.77), "Tail")

    def coat(j, i):
        return (
            ink
            if i in (2, 3, 4, 5)
            else grey
            if i in (0, 1, 6, 7, 8, 15)
            else silver
            if i in (9, 14)
            else snow
        )

    r.loft(
        "Body",
        [
            (0, 0.691, -0.526, 0.09, 0.143),
            (0, 0.689, -0.425, 0.2, 0.284),
            (0, 0.683, -0.28, 0.221, 0.264),
            (0, 0.69, -0.06, 0.185, 0.215),
            (0, 0.71, 0.155, 0.146, 0.153),
            (0, 0.705, 0.344, 0.195, 0.209),
            (0, 0.71, 0.478, 0.154, 0.154),
            (0, 0.72, 0.535, 0.096, 0.102),
        ],
        coat,
        2,
        16,
    )
    r.loft(
        "Neck",
        [
            (0, 0.463, -0.417, 0.08, 0.087),
            (0, 0.674, -0.412, 0.218, 0.212),
            (0, 0.827, -0.412, 0.246, 0.247),
            (0, 0.976, -0.466, 0.21, 0.211),
            (0, 1.092, -0.542, 0.143, 0.147),
        ],
        lambda j, i: (
            snow
            if i in (10, 11, 12, 13)
            else silver
            if i in (9, 14)
            else grey
            if i in (0, 1, 7, 8, 15)
            else ink
        ),
        n=16,
    )
    r.loft(
        "Head",
        [
            (0, 0.894, -0.624, 0.093, 0.105),
            (0, 0.95, -0.638, 0.19, 0.158),
            (0, 1.047, -0.627, 0.198, 0.18),
            (0, 1.131, -0.601, 0.177, 0.16),
            (0, 1.187, -0.591, 0.104, 0.114),
            (0, 1.208, -0.58, 0.044, 0.067),
        ],
        lambda j, i: snow if j == 1 else silver if j == 2 else grey if j == 3 else ink,
        n=16,
    )
    r.loft(
        "Head",
        [
            (0, 0.966, -0.967, 0.061, 0.048),
            (0, 0.969, -0.89, 0.082, 0.067),
            (0, 1, -0.786, 0.109, 0.088),
            (0, 1, -0.697, 0.14, 0.072),
        ],
        lambda j, i: silver if i < 6 else snow,
        2,
    )
    r.oval("Head", (0, 0.986, -0.964), (0.074, 0.049, 0.052), coal)
    r.oval("Jaw", (0, 0.91, -0.826), (0.084, 0.036, 0.144), ink)
    r.oval("Jaw", (0, 0.89, -0.815), (0.079, 0.043, 0.141), snow)
    r.loft(
        "Tail",
        [
            (0, 0.784, 0.41, 0.07, 0.08),
            (0, 0.732, 0.57, 0.093, 0.112),
            (0, 0.622, 0.688, 0.117, 0.14),
            (0, 0.538, 0.786, 0.119, 0.13),
        ],
        coat,
        2,
        16,
    )
    r.loft(
        "Brush",
        [
            (0, 0.566, 0.724, 0.105, 0.118),
            (0, 0.467, 0.86, 0.122, 0.129),
            (0, 0.398, 1.012, 0.093, 0.091),
            (0, 0.417, 1.183, 0.008, 0.011),
        ],
        lambda j, i: ink if j == 3 else grey if i < 6 else silver,
        2,
    )
    for s, k in sides:
        r.joint("Ear" + k, (s * 0.116, 1.122, -0.58), "Head")
        for outer in (True, False):
            r.loft(
                "Ear" + k,
                [
                    (
                        s * x,
                        y,
                        z - (0 if outer else w * 0.45),
                        w * (1 if outer else 0.59),
                        w * (0.59 if outer else 0.24),
                    )
                    for x, y, z, w in [
                        (0.112, 1.104, -0.578, 0.104),
                        (0.125, 1.18, -0.573, 0.085),
                        (0.156, 1.286, -0.544, 0.051),
                        (0.173, 1.391, -0.515, 0.008),
                    ]
                ],
                ink if outer else "a7746d",
                n=8,
            )
        r.taper("Head", (s * 0.068, 1.067, -0.785), (s * 0.169, 1.079, -0.721), 0.031, 0.037, ink)
        r.oval("Head", (s * 0.114, 1.061, -0.766), (0.032, 0.028, 0.025), "ffb841")
        r.oval("Head", (s * 0.117, 1.06, -0.783), (0.016, 0.021, 0.013), coal)
        r.oval("Head", (s * 0.122, 1.072, -0.792), (0.006, 0.006, 0.005), "ffffff", 8)
        r.taper("Head", (s * 0.072, 1.09, -0.778), (s * 0.162, 1.127, -0.706), 0.013, 0.021, silver)
        for i in range(3):
            r.taper(
                "Head",
                (s * 0.134, 1.047 - i * 0.036, -0.625),
                (s * (0.265 - i * 0.015), 0.996 - i * 0.075, -0.49),
                0.082,
                0.004,
                silver if i < 1 else snow,
            )
            r.taper(
                "Neck",
                (s * 0.141, 0.943 - i * 0.115, -0.37),
                (s * 0.23, 0.855 - i * 0.143, -0.075),
                0.115,
                0.005,
                grey if i < 2 else silver,
            )
        for hind in (False, True):
            leg = ("Rear" if hind else "Front") + k
            x = s * 0.138
            z = 0.343 if hind else -0.339
            a, b, c = (0.292, 0.264, 0.166) if hind else (0.303, 0.307, 0.045)
            r.joint(leg, (x, 0.70, z))
            r.joint("Lower" + leg, (x, 0.70 - a, z), leg)
            r.joint("Heel" + leg, (x, 0.70 - a - b, z), "Lower" + leg)
            r.joint("Paw" + leg, (x, 0.70 - a - b - c, z), "Heel" + leg)
            r.oval(leg, (x, 0.628, z), (0.111, 0.21, 0.137), grey)
            r.taper(leg, (x, 0.605, z), (x, 0.675 - a, z), 0.104, 0.057, silver)
            r.taper(
                "Lower" + leg,
                (x, 0.74 - a, z),
                (x, 0.692 - a - b, z),
                0.069,
                0.039,
                silver if hind else snow,
            )
            r.oval("Lower" + leg, (x, 0.70 - a, z), (0.066, 0.075, 0.071), silver)
            r.taper("Heel" + leg, (x, 0.735 - a - b, z), (x, 0.692 - a - b - c, z), 0.046, 0.034, snow)
            y = 0.70 - a - b - c
            r.oval("Paw" + leg, (x, y - 0.026, z - 0.033), (0.064, 0.055, 0.093), snow)
            for j in (-1, 0, 1):
                r.oval(
                    "Paw" + leg, (x + j * 0.033, y - 0.047, z - 0.096), (0.03, 0.034, 0.043), "c9d4db", 8
                )
    r.export(
        dict(
            Idle=81,
            Walk=26,
            Trot=19,
            Run=16,
            Sprint=13,
            Jump=18,
            Fall=23,
            Land=10,
            Sniff=62,
            Howl=89,
            Sit=84,
            Attack=18,
        ),
        pose,
    )


def pose(name, t):
    p = t * 2 * pi
    a = sin(t * pi) ** 2
    sniff = a if name == "Sniff" else 0
    howl = a if name == "Howl" else 0
    sit = name == "Sit"
    attack = a**3 if name == "Attack" else 0
    jump = a if name == "Jump" else 0
    fall = name == "Fall"
    stride, duty = gaits.get(name, (0, 1))
    gallop = name in ("Run", "Sprint")
    dy = 0.009 * sin(p) - 0.254 * sit - 0.09 * sniff - 0.135 * a * (name == "Land") + 0.36 * jump
    if stride:
        dy = -0.032 - 0.042 * cos(p * (1 if gallop else 2) - pi * duty)
    if name == "Walk":
        dy = -0.028 - 0.024 * cos(p * 2)
    tilt = 0.614 * sit + 0.117 * gallop * sin(p) - 0.17 * sniff + 0.16 * jump - 0.13 * fall
    off = {"Body": (0, dy, -0.19 * attack)}
    rot = {
        "Body": (tilt, 0, 0),
        "Head": (
            0.038 * sin(p) + 0.53 * howl - 0.35 * sniff - 0.13 * sit - 0.16 * attack,
            0.1 * sin(p) * sniff,
            0,
        ),
        "Neck": (0.56 * howl - 1.09 * sniff - 0.19 * sit - 0.3 * attack, 0, 0),
        "Jaw": (-0.22 * howl - 0.44 * attack, 0, 0),
        "Tail": (-0.22 * gallop + 0.09 * sin(p) - 0.89 * sit, 0.21 * sin(p) + 1.05 * sit, 0),
        "Brush": (0.086 * sin(p - 0.85), 0.22 * sin(p - 0.75), 0),
    }
    for s, k in sides:
        rot["Ear" + k] = (0.069 * sin(2 * p + s) + 0.26 * attack, 0, -s * 0.08)
        for hind in (False, True):
            leg = ("Rear" if hind else "Front") + k
            phase = (
                (0.48 * hind + 0.097 * s)
                if gallop
                else ((s > 0) * 0.5 + hind * (0.75 if name == "Walk" else 0.5))
            )
            f = (t + phase) % 1
            swing = max(0, (f - duty) / max(0.01, 1 - duty))
            z = stride * (f - duty * 0.5 if f <= duty else duty * 0.5 * cos(pi * swing))
            lift = (0.135 + 0.085 * gallop) * sin(pi * swing) ** 2
            hip = 0.343 if hind else -0.339
            y = 0.62 + dy - hip * sin(tilt) - lift - 0.36 * jump
            z += hip * (1 - cos(tilt)) + 0.19 * attack
            if sit and hind:
                z -= 0.244
            if fall or jump:
                z += (1 if hind else -1) * (0.21 * fall + 0.35 * jump)
                y -= 0.14 * fall + 0.23 * jump
            # Analytic two-link solve with a separate digitigrade heel and level paw.
            first, second, heel = (0.292, 0.264, 0.166) if hind else (0.303, 0.307, 0.045)
            h = (0.96 if sit else 0.34 + 0.35 * lift - 0.6 * z) if hind else -0.12
            y -= heel * cos(h)
            z += heel * sin(h)
            distance = max(0.1, sqrt(y * y + z * z))
            d = min(first + second - 0.001, distance)
            sign = 1 if hind else -1
            u = atan2(-z, y) + sign * acos((first**2 + d * d - second**2) / (2 * first * d))
            v = sign * (acos((first**2 + second**2 - d * d) / (2 * first * second)) - pi)
            rot[leg] = (u - tilt, 0, 0)
            rot["Lower" + leg] = (v, 0, 0)
            rot["Heel" + leg] = (h - u - v, 0, 0)
            rot["Paw" + leg] = (-h - 0.65 * lift, 0, 0)
    return off, rot
