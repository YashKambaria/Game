import { STEP } from '../../config/game'
import { ease } from '../../utils/math'
import { skin } from '../transformations/clearance'
import type { GroundController, Motion } from './form'

export const groundController: GroundController = {
  animate(form, animator, motion, dt) {
    const { grounded, speed, vertical, landing } = motion
    const key =
      !grounded && form.clips.fall
        ? vertical > 0 && form.clips.jump
          ? 'jump'
          : 'fall'
        : landing > 0.42 && form.clips.land
          ? 'land'
          : (form.ground.gaits.find(([threshold]) => speed > threshold)?.[1] ?? 'idle')
    animator.play(key, {
      fade: key === 'land' ? 0.055 : 0.125,
      force: true,
      next: null,
      sync: !!form.stride[key] && !!form.stride[animator.state],
    })
    animator.matchSpeed(speed)
    animator.update(dt)
  },
  createMovement(world) {
    const controller = world.createCharacterController(skin)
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
      stop() {
        vx = vz = coyote = 0
        motion.speed = motion.vertical = motion.landing = 0
      },
      step(form, body, collider, input, yaw) {
        const held = (key: string) => Number(input.keys.has(key))
        const x = held('KeyD') - held('KeyA'),
          z = held('KeyS') - held('KeyW')
        const speed =
          (form.ground.sprint && (held('ShiftLeft') || held('ShiftRight'))
            ? form.sprint
            : form.speed) / Math.max(1, Math.hypot(x, z))
        const sin = Math.sin(yaw),
          cos = Math.cos(yaw)
        const accel = ease(motion.grounded ? (x || z ? 13 : 19) : 4.5, STEP)
        vx += ((x * cos + z * sin) * speed - vx) * accel
        vz += ((z * cos - x * sin) * speed - vz) * accel
        if (Math.hypot(vx, vz) < 0.025) vx = vz = 0
        if (x || z) motion.facing = yaw + Math.atan2(-x, -z)
        motion.landing = Math.max(0, motion.landing - STEP * 4.8)
        coyote = motion.grounded ? 0.095 : coyote - STEP
        if (form.jump.enabled && form.ground.jump && input.jumpBuffer > 0 && coyote > 0) {
          input.jumpBuffer = coyote = 0
          motion.grounded = false
          motion.vertical = form.jump.velocity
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
        body.setNextKinematicTranslation({
          x: pos.x + delta.x,
          y: pos.y + delta.y,
          z: pos.z + delta.z,
        })
      },
    }
  },
}
