import * as T from 'three'
import type { RapierContext, RapierRigidBody } from '@react-three/rapier'
import { ease } from '../../utils/math'
import type { GameInput } from '../core/input'

export function chaseCamera(
  { world, rapier }: Pick<RapierContext, 'world' | 'rapier'>,
  input: GameInput,
) {
  const probe = new rapier.Ball(0.205)
  const anchor = new T.Vector3(),
    direction = new T.Vector3(),
    rotation = new T.Quaternion(),
    adjusted = new T.Vector3()
  let shoulder = 0,
    air = 0
  let initialized = false,
    distance = input.zoom,
    pitch = input.pitch,
    yaw = input.yaw
  return {
    get yaw() {
      return yaw
    },
    update(
      camera: T.Camera,
      body: RapierRigidBody,
      feet: T.Vector3,
      offset: [number, number, number],
      dt: number,
      zoomScale = 1,
      flying = false,
      speed = 0,
      vertical = 0,
      reduced = false,
    ) {
      air += (Number(flying) - air) * ease(4, dt)
      if (camera instanceof T.PerspectiveCamera) {
        const target = input.assist
          ? reduced
            ? 52
            : 54 + Math.min(14, speed * 0.22)
          : input.focus
            ? reduced
              ? 46
              : 36
            : 52 + (reduced ? 0 : air * Math.min(5, speed * 0.22))
        if (Math.abs(target - camera.fov) > 0.002) {
          camera.fov += (target - camera.fov) * ease(4, dt)
          camera.updateProjectionMatrix()
        }
      }
      if (!initialized) {
        yaw = input.yaw
        pitch = input.pitch
      }
      yaw += (input.yaw - yaw) * ease(24, dt)
      const lift =
        T.MathUtils.smoothstep(1.1 - offset[1], 0, 0.6) * 0.14 +
        air * (0.235 - T.MathUtils.clamp(vertical * 0.012, -0.25, 0.45))
      pitch +=
        (T.MathUtils.clamp(input.pitch + lift, input.focus ? -1.26 : -0.52, 1.13) - pitch) *
        ease(24, dt)
      const y = feet.y + offset[1] + air * 0.21
      anchor.x = feet.x + offset[0] * Math.cos(yaw) + offset[2] * Math.sin(yaw)
      anchor.z = feet.z - offset[0] * Math.sin(yaw) + offset[2] * Math.cos(yaw)
      anchor.y = initialized ? T.MathUtils.lerp(anchor.y, y, ease(15, dt)) : y
      initialized = true
      direction.set(
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch),
      )
      // A swept sphere protects the near plane as well as the camera center.
      // Constrain immediately on the way in, ease back out when the orbit clears.
      const zoom = Math.max(
        1.85 + air * 2.1,
        (input.zoom * zoomScale + air * 1.62) * (input.assist ? 1.12 : 1),
      )
      // Keep the sweep inside a small body's clearance when hugging a ledge.
      probe.radius = T.MathUtils.lerp(0.09, 0.205, T.MathUtils.smoothstep(offset[1], 0.55, 1.1))
      const reach = Math.max(zoom, distance)
      const sweep = (ray: T.Vector3) =>
        world.castShape(
          anchor,
          rotation,
          ray,
          probe,
          0,
          reach,
          true,
          undefined,
          0x00010001,
          undefined,
          body,
        )
      let hit = sweep(direction)
      // Against a protruding ledge, look past the shoulder on its open side.
      // Sweep the alternate path too, and never accept a shorter sight line.
      const side = hit ? hit.normal1.x * Math.cos(yaw) - hit.normal1.z * Math.sin(yaw) : 0
      const avoid =
        hit && hit.time_of_impact < 1.45 && Math.abs(side) > 0.24 ? Math.sign(side) * 0.42 : 0
      shoulder += (avoid - shoulder) * ease(avoid ? 18 : 8, dt)
      if (Math.abs(shoulder) > 0.002) {
        adjusted.copy(direction)
        adjusted.x += Math.cos(yaw) * shoulder
        adjusted.z -= Math.sin(yaw) * shoulder
        adjusted.normalize()
        const alternate = sweep(adjusted)
        if (!alternate || (hit && alternate.time_of_impact > hit.time_of_impact)) {
          direction.copy(adjusted)
          hit = alternate
        }
      }
      const limit = hit ? Math.max(0.06, hit.time_of_impact - 0.035) : reach
      distance = Math.min(limit, T.MathUtils.lerp(distance, Math.min(limit, zoom), ease(9, dt)))
      camera.position.copy(anchor).addScaledVector(direction, distance)
      camera.lookAt(anchor)
      return distance
    },
  }
}
