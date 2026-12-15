from math import sin, cos, pi
from rig import Rig, sides

cinnamon = "c4814c"
cream = "ffe7bc"
honey = "e8ae72"
dark = "462e32"


def build():
    r = Rig("rabbit")
    r.joint("Body", (0, 0.21, 0), None)
    r.joint("Head", (0, 0.264, -0.136))
    r.joint("Nose", (0, 0.306, -0.336), "Head")
    r.joint("Tail", (0, 0.18, 0.21))
    r.loft(
        "Body",
        [
            (0, 0.235, -0.205, 0.051, 0.074),
            (0, 0.23, -0.14, 0.119, 0.128),
            (0, 0.203, -0.034, 0.14, 0.139),
            (0, 0.206, 0.092, 0.17, 0.164),
            (0, 0.188, 0.17, 0.14, 0.133),
            (0, 0.17, 0.227, 0.068, 0.068),
        ],
        lambda j, i: cream if i in (8, 9, 10, 11, 12) else honey if i in (7, 13) else cinnamon,
        2,
        14,
    )
    r.oval("Tail", (0, 0.194, 0.248), (0.075, 0.067, 0.074), "fff5d9")
    r.oval("Body", (0, 0.218, -0.13), (0.112, 0.119, 0.092), cream)
    r.loft(
        "Head",
        [
            (0, 0.223, -0.227, 0.049, 0.057),
            (0, 0.253, -0.221, 0.111, 0.093),
            (0, 0.303, -0.215, 0.143, 0.125),
            (0, 0.367, -0.204, 0.14, 0.124),
            (0, 0.423, -0.198, 0.11, 0.098),
            (0, 0.458, -0.187, 0.069, 0.06),
            (0, 0.468, -0.18, 0.025, 0.025),
        ],
        lambda j, i: cream if j < 3 else honey if j == 3 else cinnamon,
        n=16,
    )
    for s, k in sides:
        ear = "Ear" + k
        r.joint(ear, (s * 0.058, 0.412, -0.172), "Head")
        for inside in (False, True):
            r.loft(
                ear,
                [
                    (
                        s * x,
                        y,
                        z - (d * 0.85 if inside else 0),
                        w * (0.63 if inside else 1),
                        d * (0.27 if inside else 1),
                    )
                    for x, y, z, w, d in [
                        (0.058, 0.409, -0.171, 0.024, 0.023),
                        (0.068, 0.482, -0.158, 0.043, 0.032),
                        (0.088, 0.593, -0.132, 0.052, 0.035),
                        (0.096, 0.671, -0.123, 0.037, 0.026),
                        (0.1, 0.716, -0.121, 0.012, 0.01),
                    ]
                ],
                lambda j, i: (
                    ("f49b89" if j < 4 else "d47b70") if inside else dark if j == 4 else cinnamon
                ),
            )
        r.oval("Head", (s * 0.105, 0.343, -0.293), (0.034, 0.044, 0.032), "713e31")
        r.oval("Head", (s * 0.108, 0.344, -0.296), (0.031, 0.04, 0.033), "291c28")
        r.oval("Head", (s * 0.113, 0.358, -0.321), (0.011, 0.011, 0.009), "ffffff", 8)
        r.oval("Head", (s * 0.087, 0.396, -0.285), (0.027, 0.01, 0.013), cream)
        r.oval("Nose", (s * 0.035, 0.295, -0.318), (0.049, 0.035, 0.037), "fff3d3")
        r.taper("Nose", (0, 0.286, -0.354), (s * 0.02, 0.281, -0.351), 0.0028, 0.0019, dark)
        for j in range(2):
            r.taper(
                "Nose",
                (s * 0.045, 0.303 - j * 0.012, -0.35),
                (s * 0.164, 0.32 - j * 0.036, -0.351),
                0.0018,
                0.0006,
                "f9d9ba",
                5,
            )
        for hind in (False, True):
            leg = ("Haunch" if hind else "Fore") + k
            foot = "Paw" + leg
            x = s * (0.122 if hind else 0.072)
            z = 0.105 if hind else -0.131
            r.joint(leg, (x, 0.22, z))
            r.joint(foot, (x, 0.054, z), leg)
            if hind:
                r.oval(leg, (x, 0.143, 0.087), (0.092, 0.126, 0.122), cinnamon)
                r.oval(leg, (x, 0.118, 0.071), (0.094, 0.082, 0.1), honey)
            else:
                r.taper(leg, (x, 0.226, z), (x, 0.039, z - 0.011), 0.043, 0.032, honey)
            r.oval(
                foot,
                (x, 0.039, z - (0.055 if hind else 0.022)),
                (0.064 if hind else 0.044, 0.04, 0.122 if hind else 0.064),
                cream,
            )
            for i in (-1, 1):
                r.oval(
                    foot,
                    (x + i * 0.016, 0.03, z - (0.156 if hind else 0.069)),
                    (0.016, 0.018, 0.021),
                    "fff4dc",
                    8,
                )
    r.oval("Nose", (0, 0.314, -0.355), (0.019, 0.013, 0.012), "884044", 8)
    r.export(
        dict(
            Idle=72,
            EarTwitch=36,
            LookAround=96,
            Hop=26,
            FastHop=14,
            HighJump=23,
            Fall=18,
            Land=10,
            Crouch=52,
            Sniff=36,
            Sit=78,
            Kick=15,
        ),
        pose,
    )


def pose(name, t):
    p = 2 * pi * t
    a = sin(t * pi) ** 2
    hop = name in ("Hop", "FastHop", "HighJump")
    flight = max(0, sin(pi * (t - 0.14) / 0.68)) ** 1.35 if hop else 0
    power = {"Hop": 0.121, "FastHop": 0.167, "HighJump": 0.44}.get(name, 0)
    compress = (
        0.036 * (1 - flight) ** 3
        if hop
        else 0.04 * a
        if name == "Land"
        else 0.037
        if name == "Crouch"
        else 0
    )
    sit = name == "Sit"
    tilt = 0.36 * sin(p) * flight if hop else 0.42 if sit else -0.19 if name == "Fall" else 0
    sniff = sin(5 * p) * a if name == "Sniff" else 0.15 * sin(3 * p)
    scan = a * sin(p) if name == "LookAround" else 0
    y = flight * power - compress + 0.004 * sin(p) + (0.046 if sit else 0)
    off = {"Body": (0, y, 0), "Nose": (0, 0.005 * sniff, -0.004 * sniff)}
    rot = {
        "Body": (tilt, 0, 0),
        "Head": (-tilt * 0.66 + 0.036 * sin(p) - 0.15 * sniff, 0.98 * scan, 0.17 * scan),
        "Tail": (-0.13 * sin(2 * p) + flight * 0.48, 0, 0),
    }
    for s, k in sides:
        twitch = 0.7 * sin(3 * p) * a if name == "EarTwitch" and s > 0 else 0.03 * sin(p + s)
        rot["Ear" + k] = (
            0.12 + flight * 0.93 + compress * 10 + 0.35 * twitch,
            s * 0.2,
            -s * (0.23 + 0.13 * scan + twitch),
        )
        for hind in (True, False):
            leg = ("Haunch" if hind else "Fore") + k
            spread = (0.85 if hind else -0.67) * sin(p) * flight
            if name == "Fall":
                spread = 0.53 if hind else -0.36
            if sit and not hind:
                spread = -1.04
            rot[leg] = (spread - tilt, 0, 0)
            rot["Paw" + leg] = (-spread * (0.62 if flight else 1), 0, 0)
            # Compress the flank over planted feet instead of sinking the haunch.
            off[leg] = (0, compress - 0.004 * sin(p), 0)
    if name == "Kick":
        off["Body"] = (0, 0.075 * a, 0)
        rot["Body"] = (0.46 * a, 0, 0)
        rot["Head"] = (-0.38 * a, 0, 0)
        for s, k in sides:
            rot["Haunch" + k] = (0.67 * a, 0, 0)
            rot["PawHaunch" + k] = (-0.6 * a, 0, 0)
            rot["Fore" + k] = (0.28 * a, 0, 0)
    return off, rot
