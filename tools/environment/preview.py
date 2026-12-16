"""Render the shipped meshes, including vertex pigments, in Cycles."""

import bpy, math
from mathutils import Vector
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
for pack in ("woods", "sanctum"):
    bpy.ops.import_scene.gltf(
        filepath=str(Path("public/environment", pack + ".glb").resolve())
    )
s = bpy.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = 5
s.cycles.use_denoising = True
s.cycles.transparent_max_bounces = 16
s.render.resolution_x = 1500
s.render.resolution_y = 860
s.render.image_settings.file_format = "JPEG"
s.render.image_settings.quality = 94
s.world = bpy.data.worlds.new("Dusk")
s.world.color = (0.46, 0.54, 0.67)
s.view_settings.view_transform = "AgX"


def aim(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


bpy.ops.object.camera_add(location=(4, -32, 12))
cam = s.camera = bpy.context.object
cam.data.type = "ORTHO"
for p, power, color in [
    ((-4, -6, 9), 4, (1, 0.88, 0.67)),
    ((2, 4, 5), 5, (1, 0.85, 0.54)),
]:
    bpy.ops.object.light_add(type="SUN", location=p)
    l = bpy.context.object
    aim(l, (0, 0, 0))
    l.data.energy = power
    l.data.angle = 0.19
    l.data.color = color
bpy.ops.mesh.primitive_plane_add(size=200)
floor = bpy.context.object
floor.data.materials.append(bpy.data.materials.new("Slate"))
floor.active_material.diffuse_color = (0.036, 0.052, 0.062, 1)


def plate(name, width, target, items):
    for o in s.objects:
        if o.type == "MESH" and o != floor:
            o.hide_render = True
    for key, x, y, z, scale in items:
        o = s.objects[key]
        o.hide_render = False
        o.scale = (scale,) * 3
        o.location = (x, y, z)
    cam.data.ortho_scale = width
    aim(cam, target)
    s.render.filepath = str(Path("docs/greenward", name + ".jpg").resolve())
    bpy.ops.render.render(write_still=True)


plate(
    "woodland",
    22,
    (0, 0, 3.65),
    [
        ("Elder", -6, 1, 0, 1),
        ("Cedar", 0, 2, 0, 1.17),
        ("Copper", 5, 1, 0, 1),
        ("Windfall", -3, -3, 0.45, 1),
        ("Fern", -5, -4, 0, 1.5),
        ("Hazel", 2, -3, 0, 1.5),
        ("Fireweed", 4, -3, 0, 1.75),
    ],
)
plate(
    "gateway",
    17,
    (0, 0, 3.36),
    [
        ("MoonGate", 0, 1, 0, 1),
        ("Column", -4, -1, 2.3, 1),
        ("Relic", 4, -1, 1.3, 1),
        ("Tor", -5, -2, 0.43, 1.05),
        ("Scarp", 5.5, 1, 1.3, 1.9),
        ("NurseLog", -2, -3, 0.42, 1),
        ("Fern", 3, -2, 0, 1.3),
    ],
)

plate(
    "tower",
    26,
    (0, 0, 5),
    [
        ("Watchtower", -4, 1, -2, 1),
        ("MoonGate", 3, 0, 0, 1),
        ("Column", 7, 1, 2.3, 1),
        ("Scarp", -7, 1, 1.3, 2),
    ],
)
