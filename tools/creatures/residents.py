"""Independent costumes on the original human skeleton, in game metres."""

import json
from subprocess import check_output
from pathlib import Path
from math import sin, cos, pi
from rig import Rig, sides
from humanoid import pose

parts = json.loads(
    check_output(
        [
            "node",
            "--experimental-strip-types",
            str(Path(__file__).with_name("human.ts")),
        ]
    )
)
cream = "ffe3b4"
leather = "743923"
brass = "f9b543"
black = "291e27"
# costume, complexion, hair, jacket, sleeves, trousers, shoulder and jaw factors
styles = [
    ("villager", "f5b482", "a33719", "234075", "ffe7c2", "9d5836", 0.87, 0.83),
    ("worker", "a45a36", "321c1b", "80402b", "e09738", "495355", 1.14, 1.08),
    ("merchant", "e7a16b", "ddd0b7", "a92032", "fff2ca", "554032", 1.06, 0.95),
    ("explorer", "bd774d", "432a24", "245677", "eb6935", "776246", 0.96, 0.91),
    ("ranger", "7c422e", "211923", "315541", "9baf70", "36404a", 1.04, 1.04),
    ("researcher", "f1bc92", "38212a", "e2ede5", "ceddd5", "2e3652", 0.9, 0.93),
]


def movement(clip, t):
    offsets, rot = pose(clip, t)
    wave = sin(t * 2 * pi)
    if clip == "Sit":
        offsets["Body"] = (0, -0.301, 0)
        for s, k in sides:
            rot["Thigh" + k] = (1.52, 0, s * 0.13)
            rot["Shin" + k] = (-1.59, 0, 0)
            rot["Boot" + k] = (0.07, 0, 0)
            rot["Arm" + k] = (0.24, 0, s * 0.09)
            rot["Elbow" + k] = (1, 0, 0)
        rot["Chest"] = (-0.12 + 0.025 * wave, 0, 0)
        rot["Head"] = (0.07, 0.32 * wave, 0)
    if clip == "Work":
        rot["Chest"] = (-0.19 + 0.05 * wave, 0.09 * wave, 0)
        rot["Head"] = (-0.19, 0.08 * wave, 0)
        for s, k in sides:
            rot["Arm" + k] = (0.53 + s * 0.23 * wave, -s * 0.2, s * 0.1)
            rot["Elbow" + k] = (0.74 - s * 0.28 * wave, 0, 0)
    return offsets, rot


def resident(i, name, skin, hair, coat, sleeve, pants, width, jaw):
    rig = Rig(name)
    rig.joint("Body", (0, 0.834, 0), None)
    for part in parts:
        bone = part["bone"]
        x, y, z = part["at"]
        if bone.startswith(("Arm", "Elbow")):
            x *= width
        rig.joint(bone, (x, y, z), part["parent"])
        if bone.startswith("Shin"):
            rig.joint("Boot" + bone[-1], (x, 0.1, 0), bone)
    tip, oval = rig.taper, rig.oval

    def loft(b, x, z, rows, c, n=12):
        rig.loft(b, [(x, y, z, w, d) for y, w, d in rows], c, n=n)

    def band(b, x, y, z, w, h, d, c, n=12):
        loft(b, x, z, [(y - h / 2, w, d), (y + h / 2, w, d)], c, n)

    head = "Head"
    chest = "Chest"
    loft(
        head,
        0,
        -0.014,
        [
            (1.369, 0.077 * jaw, 0.106),
            (1.424, 0.154 * jaw, 0.168),
            (1.514, 0.175, 0.184),
            (1.625, 0.178, 0.173),
            (1.707, 0.141, 0.136),
            (1.748, 0.06, 0.071),
        ],
        skin,
        14,
    )
    oval(head, (0, 1.506, -0.197), (0.028, 0.039, 0.03), skin, 8)
    tip(head, (-0.041, 1.45, -0.188), (0.041, 1.45, -0.188), 0.006, 0.007, "90453b")
    for s, k in sides:
        oval(head, (s * 0.169, 1.509, 0.002), (0.032, 0.051, 0.028), skin, 8)
        x = s * (0.072 + 0.003 * (i % 3))
        oval(head, (x, 1.547, -0.181), (0.033, 0.019, 0.014), cream, 8)
        oval(head, (x, 1.548, -0.194), (0.015, 0.018, 0.008), black, 8)
        tip(
            head,
            (x - 0.039 * s, 1.586, -0.197),
            (x + 0.041 * s, 1.596 + i * 0.002, -0.159),
            0.011,
            0.009,
            hair,
        )
        if i in (0, 2):
            oval(head, (s * 0.179, 1.46, -0.018), (0.014, 0.029, 0.014), brass, 7)
        if i == 5:
            for j in range(12):
                pt = lambda a: (x + 0.062 * cos(a), 1.547 + 0.05 * sin(a), -0.21)
                tip(head, pt(j * pi / 6), pt((j + 1) * pi / 6), 0.006, 0.006, black, 5)
            tip(
                head,
                (x * 1.83, 1.555, -0.21),
                (s * 0.19, 1.57, 0.016),
                0.006,
                0.006,
                black,
            )
            tip(head, (0, 1.55, -0.212), (x * 0.29, 1.55, -0.212), 0.006, 0.006, black)
    oval(head, (0, 1.657, 0.033), (0.203, 0.137, 0.193), hair)
    for j in range(11):
        a = (j - 5) * 0.39
        y = 1.64 - 0.052 * abs(a) + 0.02 * sin(j * 4)
        oval(
            head,
            (0.153 * sin(a), y, 0.138 * cos(a)),
            (0.076, 0.111 if i in (0, 5) else 0.068, 0.065),
            hair,
            8,
        )
    if i in (0, 3, 5):
        for j in range(6):
            tip(
                head,
                (-0.15 + 0.045 * j, 1.72, -0.08),
                (-0.066 + 0.044 * j, 1.599 + 0.013 * j, -0.184 + 0.014 * j),
                0.059,
                0.028,
                hair,
            )
        if i == 0:
            oval(head, (0, 1.783, 0.099), (0.106, 0.104, 0.128), hair)
            band(head, 0, 1.74, 0.099, 0.111, 0.031, 0.122, brass)
        if i == 3:
            for j in range(6):
                oval(
                    head,
                    (0, 1.648 - j * 0.048, 0.195 + j * 0.012),
                    (0.066 - j * 0.005, 0.067, 0.06),
                    hair,
                    8,
                )
            band(head, 0, 1.667, 0, 0.205, 0.062, 0.223, sleeve)
        if i == 5:
            oval(head, (0, 1.597, 0.218), (0.11, 0.122, 0.081), hair)
    if i in (1, 2, 4):
        if i != 4:
            for s, k in sides:
                tip(
                    head,
                    (0, 1.481, -0.201),
                    (s * 0.103, 1.439, -0.167),
                    0.019,
                    0.029,
                    hair,
                )
                tip(
                    head,
                    (s * 0.15, 1.49, -0.078),
                    (s * 0.079, 1.37, -0.146),
                    0.036,
                    0.059,
                    hair,
                )
            oval(
                head, (0, 1.385, -0.132), (0.125, 0.07 if i == 1 else 0.11, 0.069), hair
            )
        r = [0, 0.214, 0.257, 0, 0.33][i]
        c = coat if i != 4 else "a68145"
        loft(
            head,
            0,
            0,
            [
                (1.64, r, 0.99 * r),
                (1.67, r, r),
                (1.69, 0.204, 0.21),
                (1.81, 0.171, 0.182),
                (1.839, 0.131, 0.144),
            ],
            c,
        )
        band(head, 0, 1.706, 0, 0.201, 0.041, 0.214, brass if i == 2 else leather)
        if i == 2:
            tip(head, (-0.16, 1.71, 0), (-0.29, 1.966, 0.095), 0.055, 0.018, cream)
    loft(
        chest,
        0,
        0,
        [
            (0.72, 0.231 * width, 0.162),
            (0.941, 0.194 * width, 0.14),
            (1.159, 0.243 * width, 0.166),
            (1.248, 0.256 * width, 0.143),
            (1.311, 0.17 * width, 0.099),
        ],
        coat,
    )
    band(chest, 0, 1.334, 0, 0.085, 0.156, 0.083, skin)
    band(chest, 0, 0.94, 0, 0.211 * width, 0.066, 0.157, leather)
    band(chest, 0, 0.94, -0.157, 0.051, 0.057, 0.019, brass, 6)
    if i in (0, 2, 5):
        loft(
            chest,
            0,
            0,
            [(0.662, 0.257 * width, 0.187), (0.919, 0.211 * width, 0.156)],
            coat,
        )
        band(chest, 0, 0.68, 0, 0.259 * width, 0.026, 0.19, brass if i != 5 else sleeve)
        for s, k in sides:
            tip(
                chest,
                (s * 0.146, 1.31, -0.054),
                (0, 1.138, -0.17),
                0.042,
                0.016,
                sleeve if i != 5 else "348595",
            )
        for j in range(5):
            oval(
                chest,
                (0.025, 0.997 + 0.046 * j, -0.16),
                (0.012, 0.012, 0.015),
                brass,
                6,
            )
    if i == 1:
        for s, k in sides:
            tip(
                chest,
                (s * 0.166, 1.3, -0.079),
                (s * 0.094, 1.1, -0.17),
                0.029,
                0.021,
                leather,
            )
        band(chest, 0, 0.878, -0.16, 0.149, 0.337, 0.03, "b36934")
        band(chest, 0, 0.99, -0.194, 0.106, 0.096, 0.01, leather)
    if i == 5:
        band(chest, -0.12, 1.093, -0.153, 0.052, 0.114, 0.013, "297390", 6)
        band(chest, -0.12, 1.107, -0.168, 0.043, 0.036, 0.008, cream, 6)
    if i in (3, 4):
        band(chest, 0, 1.299, 0, 0.179, 0.091, 0.151, sleeve)
        for s, k in sides:
            tip(
                chest,
                (s * 0.17, 1.29, -0.088),
                (s * 0.111, 0.94, -0.135),
                0.038,
                0.025,
                leather,
            )
            band(chest, s * 0.197, 0.933, -0.052, 0.061, 0.13, 0.08, "a0602f", 6)
        if i == 3:
            loft(
                chest,
                0,
                0.212,
                [
                    (0.88, 0.15, 0.085),
                    (0.95, 0.21, 0.126),
                    (1.23, 0.22, 0.118),
                    (1.34, 0.18, 0.075),
                ],
                leather,
                n=8,
            )
            tip(
                chest,
                (-0.26, 1.334, 0.217),
                (0.26, 1.334, 0.217),
                0.088,
                0.088,
                "9da568",
            )
        else:
            for s, k in sides:
                band(chest, s * 0.049, 1.135, -0.192, 0.044, 0.154, 0.048, black)
    for s, k in sides:
        x = s * 0.256 * width
        a, e = "Arm" + k, "Elbow" + k
        loft(
            a,
            x,
            0,
            [
                (0.966, 0.07, 0.069),
                (1.133, 0.087, 0.09),
                (1.236, 0.097, 0.097),
                (1.29, 0.067, 0.071),
            ],
            sleeve,
        )
        band(a, x, 1, 0, 0.088, 0.064, 0.086, cream if i in (0, 1, 3) else coat)
        tip(
            e,
            (x, 0.69, 0),
            (x, 0.995, 0),
            0.05,
            0.072,
            skin if i in (0, 1, 3) else sleeve,
        )
        band(e, x, 0.745, 0, 0.064, 0.051, 0.063, leather)
        oval(e, (x, 0.654, -0.014), (0.06, 0.092, 0.065), skin, 8)
        oval(e, (x - s * 0.048, 0.667, -0.042), (0.026, 0.049, 0.03), skin, 7)
        x = s * 0.121
        tip("Thigh" + k, (x, 0.436, 0), (x, 0.87, 0), 0.089, 0.116, pants)
        tip("Shin" + k, (x, 0.093, 0), (x, 0.51, 0), 0.065, 0.088, pants)
        h = 0.232 if i in (0, 1) else 0.39
        band("Shin" + k, x, h / 2 + 0.05, 0, 0.084, h - 0.08, 0.087, leather)
        band("Shin" + k, x, h, 0, 0.097, 0.059, 0.099, cream if i == 1 else black)
        oval("Boot" + k, (x, 0.077, -0.051), (0.094, 0.084, 0.16), leather)
        band("Boot" + k, x, 0.021, -0.051, 0.094, 0.04, 0.166, black)
    rig.export(dict(Idle=72, Walk=28, Sit=98, Work=46), movement)


for i, style in enumerate(styles):
    resident(i, *style)
