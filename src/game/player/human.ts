import { STEP } from '../../config/game'
import { ease } from '../../utils/math'
import { adventurer } from './adventurer'
import type { Form, Motion } from './form'

export const human: Form = {
  id: 'human',
  collider: { shape: 'capsule', args: [0.61, 0.32] },
  centerHeight: 0.93,
  focusHeight: 1.72,
  createModel: adventurer,
  createMovement(world) {
    const controller = world.createCharacterController(0.014)
    controller.setMaxSlopeClimbAngle(Math.PI * 0.26)
    controller.setMinSlopeSlideAngle(Math.PI * 0.29)
    controller.enableSnapToGround(0.26)
    const motion: Motion = { speed: 0, grounded: false, vertical: 0, landing: 0, facing: 0 }
    let vx = 0,
      vz = 0,
      coyote = 0
    return {
      motion,
      dispose: () => world.removeCharacterController(controller),
      step(body, collider, input, yaw) {
        const held = (key: string) => Number(input.keys.has(key))
        const x = held('KeyD') - held('KeyA'),
          z = held('KeyS') - held('KeyW')
        const speed =
          (held('ShiftLeft') || held('ShiftRight') ? 6.8 : 3.15) / Math.max(1, Math.hypot(x, z))
        const sin = Math.sin(yaw),
          cos = Math.cos(yaw)
        const accel = ease(motion.grounded ? (x || z ? 13 : 19) : 4.5, STEP)
        vx += ((x * cos + z * sin) * speed - vx) * accel
        vz += ((z * cos - x * sin) * speed - vz) * accel
        if (Math.hypot(vx, vz) < 0.025) vx = vz = 0
        if (x || z) motion.facing = yaw + Math.atan2(-x, -z)
        motion.landing = Math.max(0, motion.landing - STEP * 4.8)
        coyote = motion.grounded ? 0.095 : coyote - STEP
        if (input.jumpBuffer > 0 && coyote > 0) {
          input.jumpBuffer = coyote = 0
          motion.grounded = false
          motion.vertical = 7.65
          motion.landing = 0
        }
        input.jumpBuffer = Math.max(0, input.jumpBuffer - STEP)
        motion.vertical = motion.grounded ? -0.48 : Math.max(-31, motion.vertical - 21.5 * STEP)
        const pos = body.translation()
        controller.computeColliderMovement(collider, {
          x: vx * STEP,
          y: motion.vertical * STEP,
          z: vz * STEP,
        })
        const delta = controller.computedMovement()
        const grounded = controller.computedGrounded() && motion.vertical <= 0
        if (grounded && !motion.grounded && motion.vertical < -3) motion.landing = 1
        if (grounded || (motion.vertical > 0 && delta.y < 0.001)) motion.vertical = 0
        motion.grounded = grounded
        if (grounded && !vx && !vz) delta.x = delta.z = 0
        motion.speed = Math.hypot(delta.x, delta.z) / STEP
        body.setNextKinematicTranslation({ x: pos.x + delta.x, y: pos.y + delta.y, z: pos.z + delta.z })
      },
    }
  },
}
