import json
import subprocess
from pathlib import Path
from math import pi, sin, cos, sqrt, atan2, acos
from rig import Rig, sides


def build():
    rig = Rig("human")
    rig.joint("Body", (0, 0.834, 0), None)
    recipe = Path(__file__).with_name("human.ts")
    for part in json.loads(subprocess.check_output(["node", "--experimental-strip-types", str(recipe)])):
        key = part["bone"]
        at = part["at"]
        rig.joint(key, at, part["parent"])
        if key.startswith("Shin"):
            rig.joint("Boot" + key[-1], (at[0], 0.10, 0), key)
        pts = part["points"]
        for j in range(0, len(pts), 9):
            bone = "Boot" + key[-1] if key.startswith("Shin") and j >= len(pts) - 92 * 9 else key
            rig.face(
                [rig.vertex([at[k] + pts[i + k] for k in range(3)], bone) for i in range(j, j + 9, 3)],
                part["colors"][j : j + 3],
            )
    rig.export(
        dict(
            Idle=90,
            Walk=16,
            Run=16,
            Sprint=14,
            Jump=12,
            Fall=24,
            Land=9,
            Turn=22,
            Crouch=60,
            Interact=37,
            Strike=21,
        ),
        pose,
    )


def pose(name, t):
    p = 2 * pi * t
    breath = sin(p)
    action = sin(t * pi) ** 2
    run = {"Walk": 0, "Run": 0.55, "Sprint": 1}.get(name, 0)
    stride = {"Walk": 1.68, "Run": 2.56, "Sprint": 6.8 * 14 / 30}.get(name, 0)
    turn = action if name == "Turn" else 0
    reach = action if name == "Interact" else 0
    crouch = 1 if name == "Crouch" else 0.64 * action if name == "Land" else 0
    leap = sin(t * pi * 0.68) if name == "Jump" else 0
    air = 0.86 + 0.06 * breath if name == "Fall" else leap
    sway = cos(p) * min(1, stride)
    height = 0.726 - 0.265 * crouch - 0.071 * reach + 0.004 * breath
    duty = 0.5 - 0.265 * run
    if stride:
        height = 0.71 - 0.101 * cos(p) ** 2 + 0.044 * run
        contact = t % 0.5
        if contact <= duty:
            reach_z = stride * (contact - duty / 2)
            height = min(height, sqrt(0.733**2 - reach_z**2))
    offsets = {"Body": (0, height - 0.734, 0.115 * crouch)}
    rotations = {
        "Chest": (
            -0.025 - 0.26 * run - 0.41 * crouch - 0.37 * reach,
            0.14 * sway + 0.56 * turn,
            0.025 * sway,
        ),
        "Head": (
            0.02 * breath + 0.12 * run + 0.25 * crouch - 0.19 * reach,
            0.33 * turn + 0.069 * breath,
            -0.03 * sway,
        ),
    }
    for j in range(2):
        rotations["Ribbon" + str(j)] = (
            0.47 + j * 0.2 - 0.46 * run + 0.095 * sin(p + j),
            0.93 - j * 0.32 + 0.11 * cos(p + j),
            0.19,
        )
    for s, k in sides:
        f = (t + (s + 1) * 0.25) % 1
        swing = max(0, (f - duty) / (1 - duty))
        z = stride * (f - duty / 2 if f <= duty else duty * 0.5 * cos(swing * pi))
        lift = (0.123 + 0.22 * run) * sin(pi * swing) ** 2 if stride else 0
        lift += turn * 0.08 * max(0, s * sin(p))
        y = height - lift
        z -= 0.115 * crouch
        dist = min(0.7339, sqrt(y * y + z * z))
        a = atan2(-z, y) + acos((dist * dist + 0.365**2 - 0.369**2) / (2 * 0.365 * dist))
        b = acos((0.365**2 + 0.369**2 - dist**2) / (2 * 0.365 * 0.369)) - pi
        rotations["Thigh" + k] = (a + air * (0.39 + s * 0.45), 0, 0)
        rotations["Shin" + k] = (b - air * 0.84, 0, 0)
        rotations["Boot" + k] = (-a - b - 0.31 * air - 0.09 * lift, 0, 0)
        rotations["Arm" + k] = (
            -0.12
            + s * sway * (0.54 + 0.32 * run)
            - 0.34 * run
            - 0.46 * s * leap
            + (0.97 if s == 1 else -0.22) * reach,
            0,
            s * (0.12 + 0.033 * breath + 0.85 * air + 0.24 * crouch),
        )
        rotations["Elbow" + k] = (
            0.22 + 0.29 * min(1, stride) + 0.7 * run + 0.43 * crouch + 0.52 * reach,
            0,
            0,
        )
    if name == "Strike":
        wind = sin(2 * pi * t) * action
        rotations["Chest"] = (-0.025 - 0.27 * action, 0.64 * wind, 0)
        rotations["ArmR"] = (-0.12 + 1.55 * action - 0.74 * wind, 0, 0.12 + 0.28 * action)
        rotations["ElbowR"] = (0.22 + 0.77 * max(0, wind), 0, 0)
        rotations["ArmL"] = (-0.12 + 0.4 * action, 0, -0.12)
        rotations["ElbowL"] = (0.22 + action, 0, 0)
    return offsets, rotations
