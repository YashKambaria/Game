from math import sin, cos, pi
from rig import Rig, sides

umber = "5b3429"
warm = "9c5831"
ochre = "d38839"
dark = "302639"
gold = "f9ae28"
white = "fff6db"


def build():
    r = Rig("eagle")
    r.joint("Body", (0, 0.414, 0), None)
    r.joint("Head", (0, 0.602, -0.159))
    r.joint("Fan", (0, 0.366, 0.223))
    r.loft(
        "Body",
        [
            (0, 0.237, 0.091, 0.067, 0.079),
            (0, 0.284, 0.058, 0.147, 0.203),
            (0, 0.399, 0.025, 0.184, 0.278),
            (0, 0.523, -0.019, 0.181, 0.273),
            (0, 0.616, -0.122, 0.129, 0.168),
            (0, 0.68, -0.15, 0.096, 0.1),
        ],
        lambda j, i: umber if i < 6 else warm,
    )
    for j in range(-4, 5):
        r.loft(
            "Fan",
            [
                (j * 0.015, 0.384, 0.166, 0.036, 0.045),
                (j * 0.031, 0.31, 0.368, 0.052, 0.029),
                (j * 0.047, 0.22, 0.688 - 0.014 * abs(j), 0.041, 0.019),
                (j * 0.047, 0.216, 0.721 - 0.014 * abs(j), 0.022, 0.01),
            ],
            lambda k, i: dark if k > 2 else "e5cfab" if k == 2 else umber,
            2,
            8,
        )
    r.loft(
        "Head",
        [
            (0, 0.51, -0.194, 0.138, 0.128),
            (0, 0.612, -0.179, 0.164, 0.173),
            (0, 0.74, -0.206, 0.153, 0.164),
            (0, 0.824, -0.204, 0.123, 0.113),
            (0, 0.865, -0.178, 0.065, 0.058),
        ],
        lambda j, i: "ecce95" if j == 1 else white,
        n=16,
    )
    for i in range(14):
        a = i * pi / 7
        r.taper(
            "Head",
            (0.112 * cos(a), 0.636, -0.173 + 0.14 * sin(a)),
            (0.158 * cos(a), 0.475 + 0.06 * cos(3 * a), -0.155 + 0.156 * sin(a)),
            0.056,
            0.004,
            white,
        )
    r.loft(
        "Head",
        [
            (0, 0.651, -0.465, 0.014, 0.036),
            (0, 0.69, -0.44, 0.043, 0.061),
            (0, 0.714, -0.38, 0.078, 0.068),
            (0, 0.694, -0.315, 0.084, 0.068),
        ],
        lambda j, i: gold if i < 6 else "af581d",
        2,
    )
    r.taper("Head", (0, 0.696, -0.447), (0, 0.595, -0.445), 0.032, 0.004, gold)
    r.oval("Head", (0, 0.657, -0.367), (0.058, 0.029, 0.067), ochre)
    for s, k in sides:
        r.oval("Head", (s * 0.103, 0.742, -0.319), (0.044, 0.039, 0.034), dark)
        r.oval("Head", (s * 0.105, 0.742, -0.335), (0.031, 0.029, 0.026), gold)
        r.oval("Head", (s * 0.108, 0.746, -0.351), (0.019, 0.023, 0.017), "171423")
        r.oval("Head", (s * 0.11, 0.756, -0.365), (0.006, 0.006, 0.007), white, 8)
        r.taper("Head", (s * 0.042, 0.757, -0.365), (s * 0.16, 0.799, -0.256), 0.025, 0.022, white)
        r.oval("Head", (s * 0.058, 0.736, -0.397), (0.01, 0.007, 0.014), umber, 8)
        leg = "Leg" + k
        r.joint(leg, (s * 0.093, 0.314, 0))
        r.oval(leg, (s * 0.093, 0.245, -0.004), (0.076, 0.127, 0.096), umber)
        r.taper(leg, (s * 0.093, 0.194, 0), (s * 0.093, 0.051, -0.017), 0.029, 0.027, gold)
        for j in (-1, 0, 1, 2):
            x = s * 0.093 + (j * 0.042 if j != 2 else 0)
            z = -0.135 + 0.02 * abs(j) if j != 2 else 0.069
            r.taper(leg, (s * 0.093, 0.053, -0.012), (x, 0.033, z), 0.019, 0.014, gold)
            r.taper(leg, (x, 0.037, z), (x, 0.009, z * 1.2), 0.016, 0.004, dark)
        wing, elbow, tip = "Wing" + k, "Elbow" + k, "Tip" + k
        r.joint("Shoulder" + k, (s * 0.142, 0.538, -0.153))
        r.joint(wing, (s * 0.142, 0.538, -0.153), "Shoulder" + k)
        r.joint(elbow, (s * 0.44, 0.56, -0.126), wing)
        r.joint(tip, (s * 0.716, 0.55, -0.142), elbow)

        def winglet(bone, rows, color):
            sections = [(s * x, y, z, h, w) for x, y, z, h, w in rows]
            r.loft(bone, sections[::s], color, 0, 8)

        winglet(
            wing,
            [
                (0.078, 0.52, -0.112, 0.102, 0.134),
                (0.252, 0.556, -0.087, 0.081, 0.155),
                (0.487, 0.56, -0.074, 0.057, 0.111),
            ],
            warm,
        )
        winglet(
            elbow,
            [
                (0.39, 0.56, -0.096, 0.061, 0.127),
                (0.58, 0.551, -0.084, 0.058, 0.143),
                (0.768, 0.55, -0.112, 0.046, 0.082),
            ],
            umber,
        )
        # Overlapping secondary feathers and shorter coverts mask each wing joint.
        for i in range(10):
            x = 0.173 + 0.058 * i
            bone = wing if i < 5 else elbow
            for layer in range(2):
                y = 0.528 + 0.055 * layer + 0.008 * sin(i * 0.7)
                z = 0.297 - 0.134 * layer - 0.033 * cos(i * 0.76)
                r.loft(
                    bone,
                    [
                        (s * x, y, -0.128, 0.034, 0.023),
                        (s * (x + 0.022), y, 0.026, 0.065, 0.029),
                        (s * (x + 0.061), y - 0.021, z - 0.038, 0.052, 0.018),
                        (s * (x + 0.06), y - 0.048, z, 0.02, 0.01),
                    ],
                    [dark, "463242", "392a34"][i % 3] if not layer else [warm, ochre, umber][i % 3],
                    2,
                    8,
                )
        for i in range(8):
            z = -0.182 + i * 0.049
            end = 1.241 - 0.013 * (i - 2) ** 2
            winglet(
                tip,
                [
                    (0.666, 0.552, -0.139 + i * 0.032, 0.03, 0.05),
                    (0.81, 0.547, z, 0.039, 0.06),
                    (end - 0.126, 0.537, z * 1.46, 0.022, 0.051),
                    (end, 0.56, z * 1.71, 0.009, 0.012),
                ],
                [dark, "463343", "30222c"][i % 3],
            )
    r.export(
        dict(
            Idle=81,
            LookAround=88,
            Walk=23,
            Stretch=72,
            Takeoff=36,
            Flap=24,
            Glide=72,
            BankLeft=51,
            BankRight=51,
            Dive=44,
            Land=34,
            Perch=75,
            Talon=18,
        ),
        pose,
    )


def pose(name, t):
    p = 2 * pi * t
    ease = t * t * (3 - 2 * t)
    spread = {
        "Stretch": sin(pi * t) ** 2,
        "Takeoff": min(1, ease * 2),
        "Land": min(1, (1 - ease) * 2),
        "Idle": 0,
        "Walk": 0,
        "LookAround": 0,
        "Perch": 0,
    }.get(name, 1)
    flight = 0 if name == "Stretch" else spread
    bank = {"BankLeft": -0.49, "BankRight": 0.49}.get(name, 0)
    dive = name == "Dive"
    walk = name == "Walk"
    flap = name in ("Takeoff", "Flap", "Land")
    wave = p * (2 if name != "Flap" else 1)
    dy = flight * (0.55 - 0.045 * sin(wave) if flap else 0.55 + 0.025 * sin(p))
    dy += 0.002 * sin(p) - 0.006 - 0.011 * (name == "Perch") + 0.006 * walk * sin(p * 2)
    off = {"Body": (0, dy, 0)}
    rot = {
        "Body": (-0.585 * flight - 0.55 * dive, 0.01 * sin(p), bank + 0.058 * walk * cos(p)),
        "Head": (
            0.57 * flight + 0.48 * dive + 0.04 * cos(p),
            0.97 * sin(p) * sin(pi * t) ** 2 if name == "LookAround" else 0.086 * sin(p),
            -0.36 * bank,
        ),
        "Fan": (0.27 * flight + 0.065 * sin(p), 0, 0),
    }
    for s, k in sides:
        lift = 0.76 * sin(wave) if flap else 0.14 + 0.06 * sin(p)
        rot["Shoulder" + k] = (0.23 * (1 - spread), 0, 0)
        rot["Wing" + k] = (
            1.48 * (1 - spread) + 0.51 * flight,
            -s * (1.49 * (1 - spread) + 0.49 * dive),
            s * spread * lift,
        )
        rot["Elbow" + k] = (
            -0.076 * spread,
            s * 0.077 * spread,
            s * spread * (0.32 * sin(wave - 0.85) if flap else 0.11),
        )
        rot["Tip" + k] = (
            0.11 * spread,
            -s * (0.085 + 0.47 * dive),
            s * spread * (0.43 * sin(wave - 1.34) if flap else -0.19),
        )
        rot["Leg" + k] = (-0.98 * flight + s * 0.41 * cos(p) * walk + 0.61 * (name == "Perch"), 0, 0)
        # Counter-rotate the toes during stance and lift through the swing.
        toe = 0.41 * s * cos(p) * walk + 0.61 * (name == "Perch")
        off["Leg" + k] = (
            0,
            0.074 * max(0, s * sin(p)) * walk + max(0, -0.15 * sin(toe) - 0.27 * (1 - cos(toe))),
            0,
        )
    if name == "Talon":
        strike = sin(pi * t) ** 2
        off["Body"] = (0, 0.075 * strike, 0)
        rot["Body"] = (-0.21 * strike, 0, 0)
        for s, k in sides:
            rot["Leg" + k] = (1.34 * strike, 0, 0)
            rot["Wing" + k] = (0.51, 0, s * (0.18 + sin(p) * 0.48))
    return off, rot, {"Wing" + k: (0.65 + 0.35 * spread, 0.59 + 0.41 * spread, 1) for _, k in sides}
