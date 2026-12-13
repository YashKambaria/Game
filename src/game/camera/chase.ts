import * as T from 'three'
import type { RapierContext, RapierRigidBody } from '@react-three/rapier'
import { ease } from '../../utils/math'
import type { GameInput } from '../core/input'

export function chaseCamera({ world, rapier }: RapierContext, input: GameInput) {
  const probe = new rapier.Ball(0.205)
  const anchor = new T.Vector3(),
    direction = new T.Vector3(),
    rotation = new T.Quaternion()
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
    ) {
      yaw += (input.yaw - yaw) * ease(24, dt)
      pitch += (input.pitch - pitch) * ease(24, dt)
      const y = feet.y + offset[1]
      anchor.x = feet.x + offset[0] * Math.cos(yaw) + offset[2] * Math.sin(yaw)
      anchor.z = feet.z - offset[0] * Math.sin(yaw) + offset[2] * Math.cos(yaw)
      anchor.y = initialized ? T.MathUtils.lerp(anchor.y, y, ease(15, dt)) : y
      initialized = true
      direction.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      // A swept sphere protects the near plane as well as the camera center.
      // Constrain immediately on the way in, ease back out when the orbit clears.
      const reach = Math.max(input.zoom, distance)
      const hit = world.castShape(
        anchor,
        rotation,
        direction,
        probe,
        0,
        reach,
        true,
        undefined,
        0x00010001,
        undefined,
        body,
      )
      const limit = hit ? Math.max(0.06, hit.time_of_impact - 0.035) : reach
      distance = Math.min(limit, T.MathUtils.lerp(distance, Math.min(limit, input.zoom), ease(9, dt)))
      camera.position.copy(anchor).addScaledVector(direction, distance)
      camera.lookAt(anchor)
      return distance
    },
  }
}
