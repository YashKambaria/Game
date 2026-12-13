"""Offline mesh and rig builder. Recipe coordinates are metres, Y up, facing -Z."""

from math import sin, cos, pi
from pathlib import Path
import bpy
from mathutils import Euler, Vector

OUT = Path(__file__).resolve().parents[2] / "public/models"
sides = [(-1, "L"), (1, "R")]


def xyz(v):
    return (v[0], -v[2], v[1])


def quat(rot):
    q = Euler(rot, "XYZ").to_quaternion()
    return (q.w, q.x, -q.z, q.y)


def linear(c):
    if not isinstance(c, str):
        return c
    return tuple(((int(c[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4))


class Rig:
    def __init__(self, name):
        self.name = name
        self.joints = {}
        self.points = []
        self.faces = []
        self.colors = []
        self.weights = []

    def joint(self, name, at, parent="Body"):
        self.joints[name] = (at, parent)

    def face(self, indices, color):
        self.faces.append(indices)
        self.colors.append(linear(color))

    def vertex(self, p, bone):
        self.points.append(xyz(p))
        self.weights.append(bone)
        return len(self.points) - 1

    def loft(self, bone, rows, color, axis=1, n=12):
        # Rows in ascending axial order: centre and twin sectional radii.
        for j, (x, y, z, w, h) in enumerate(rows):
            ring = []
            for i in range(n):
                a = 2 * pi * i / n
                u, v = w * cos(a), h * sin(a)
                p = ((x, y + u, z + v), (x + u, y, z + v), (x + u, y + v, z))[axis]
                ring.append(self.vertex(p, bone))
            if j:
                for i in range(n):
                    k = (i + 1) % n
                    face = [prev[i], ring[i], ring[k], prev[k]]
                    c = color(j, i) if callable(color) else color
                    self.face(face if axis == 1 else face[::-1], c)
            else:
                self.face(ring if axis == 1 else ring[::-1], color(1, 0) if callable(color) else color)
            prev = ring
        self.face(ring[::-1] if axis == 1 else ring, color(j, 0) if callable(color) else color)

    def oval(self, bone, p, r, c, n=12):
        self.loft(
            bone,
            [
                (p[0], p[1] + y * r[1], p[2], r[0] * w, r[2] * w)
                for y, w in [
                    (-0.98, 0.18),
                    (-0.8, 0.6),
                    (-0.43, 0.91),
                    (0, 1),
                    (0.46, 0.89),
                    (0.81, 0.59),
                    (0.99, 0.13),
                ]
            ],
            c,
            n=n,
        )

    def taper(self, bone, a, b, w, end, c, n=8):
        direction = Vector(b) - Vector(a)
        axis = max(range(3), key=lambda i: abs(direction[i]))
        rows = []
        for t, k in [(0, 0.72), (0.16, 1), (0.77, 1), (1, 0.67)]:
            width = (w * (1 - t) + end * t) * k
            rows.append((*Vector(a).lerp(Vector(b), t), width, width))
        self.loft(bone, rows if direction[axis] > 0 else rows[::-1], c, axis, n)

    def export(self, clips, pose):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene
        scene.render.fps = 30
        arm = bpy.data.armatures.new(self.name)
        obj = bpy.data.objects.new("Rig", arm)
        scene.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.mode_set(mode="EDIT")
        for key, (p, parent) in self.joints.items():
            bone = arm.edit_bones.new(key)
            bone.head = xyz(p)
            bone.tail = bone.head + Vector((0, 0.09, 0))
            if parent:
                bone.parent = arm.edit_bones[parent]
        bpy.ops.object.mode_set(mode="OBJECT")
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points, [], self.faces)
        mesh.update()
        skin = bpy.data.objects.new("Coat", mesh)
        scene.collection.objects.link(skin)
        skin.parent = obj
        mod = skin.modifiers.new("Skin", "ARMATURE")
        mod.object = obj
        colors = mesh.color_attributes.new(name="Pigment", type="BYTE_COLOR", domain="CORNER")
        for poly, color in zip(mesh.polygons, self.colors):
            for i in poly.loop_indices:
                colors.data[i].color = (*color, 1)
        material = bpy.data.materials.new("Matte")
        material.use_nodes = True
        bsdf = material.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Roughness"].default_value = 0.86
        bsdf.inputs["Metallic"].default_value = 0
        mesh.materials.append(material)
        groups = {n: skin.vertex_groups.new(name=n) for n in self.joints}
        for i, weights in enumerate(self.weights):
            if isinstance(weights, str):
                groups[weights].add([i], 1, "REPLACE")
            else:
                for key, value in weights.items():
                    groups[key].add([i], value, "REPLACE")
        obj.animation_data_create()
        for name, frames in clips.items():
            action = bpy.data.actions.new(name)
            action.use_fake_user = True
            obj.animation_data.action = action
            for frame in range(frames + 1):
                sample = pose(name, frame / frames)
                offsets, rotations = sample[:2]
                scales = sample[2] if len(sample) > 2 else {}
                for key, b in obj.pose.bones.items():
                    if key in scales:
                        b.scale = scales[key]
                        b.keyframe_insert("scale", frame=frame + 1)
                    b.location = xyz(offsets.get(key, (0, 0, 0)))
                    b.rotation_mode = "QUATERNION"
                    b.rotation_quaternion = quat(rotations.get(key, (0, 0, 0)))
                    b.keyframe_insert("location", frame=frame + 1)
                    b.keyframe_insert("rotation_quaternion", frame=frame + 1)
        scene.frame_set(1)
        bpy.ops.export_scene.gltf(
            filepath=str(OUT / (self.name + ".glb")),
            export_format="GLB",
            export_vertex_color="ACTIVE",
            export_active_vertex_color_when_no_material=True,
            export_animation_mode="ACTIONS",
            export_anim_slide_to_zero=True,
            export_optimize_animation_size=True,
            export_yup=True,
        )
