import { exert, recover, impact, type Vitals } from '../resources/model.ts'
import { STEP as dt } from '../../config/game.ts'
import { ease } from '../../utils/math.ts'
import { skin } from '../transformations/clearance.ts'
import {
  notify,
  newMotion,
  type Movement,
  type MovementInput,
  type Physics,
  type Surface,
} from './form.ts'
import { bindings, costs, lower, sprint } from './tuning.ts'
import { timers, wolfAbilities } from './abilities.ts'
import { airborne, createFlight } from './flight.ts'
import type { CreatureDefinition } from '../creatures/registry'

type Profile = {
  acceleration: number
  decay: number
  steerAir: number
  gravity: number
  turn: number
  drain: number
  launch: (vx: number, vz: number, facing: number) => [number, number]
}
const humanoid: Profile = {
  acceleration: 13,
  decay: 19,
  steerAir: 4.5,
  gravity: 21.5,
  turn: 17,
  drain: costs.human,
  launch: (vx, vz) => [vx, vz],
}
const hopping: Profile = {
  acceleration: 24,
  decay: 30,
  steerAir: 7.5,
  gravity: 22,
  turn: 26,
  drain: costs.rabbit,
  launch: (vx, vz) => [vx * 1.04, vz * 1.04],
}
const quadruped: Profile = {
  acceleration: 7,
  decay: 10,
  steerAir: 0.95,
  gravity: 22,
  turn: 10,
  drain: costs.wolf,
  launch(vx, vz, facing) {
    const thrust = Math.max(0, 5 - Math.hypot(vx, vz))
    return [vx - Math.sin(facing) * thrust, vz - Math.cos(facing) * thrust]
  },
}
export const profiles: Record<CreatureDefinition['category'], Profile> = {
  humanoid,
  hopping,
  quadruped,
  flying: { ...humanoid, drain: 0, acceleration: 8, turn: 12 },
}

// One motor owns velocity, grounding and the Rapier controller for the full session.
// Strategies share contact resolution but own their gait, launch and steering laws.
export function createMovement(physics: Physics, surface: Surface, resources: Vitals): Movement {
  const { world } = physics
  const controller = world.createCharacterController(skin)
  controller.setMaxSlopeClimbAngle(Math.PI * 0.26)
  controller.setMinSlopeSlideAngle(Math.PI * 0.29)
  controller.enableSnapToGround(0.26)
  const m = newMotion()
  const flight = createFlight(physics, surface, m, resources)
  let vx = 0,
    vz = 0,
    coyote = 0
  function stop() {
    vx = vz = coyote = 0
    m.speed = m.vertical = m.landing = m.actionTime = m.idle = 0
    m.crouch = false
  }
  function activate() {
    stop()
    m.vision = false
    m.impactTime = m.scent = m.airTime = m.bank = m.altitude = m.noticeTime = 0
    m.flight = 'grounded'
  }
  function groundIntent(form: CreatureDefinition, input: MovementInput, yaw: number) {
    const mode = profiles[form.category],
      keys = input.keys
    const held = (k: string) => Number(keys.has(k))
    const x = held('KeyD') - held('KeyA'),
      z = held('KeyS') - held('KeyW')
    const moving = !!(x || z)
    const rabbit = form.category === 'hopping',
      wolf = form.category === 'quadruped'
    if (wolf) wolfAbilities(m, input, resources)
    if (moving || input.jumpBuffer) m.actionTime = 0
    m.crouch = rabbit && lower(keys) && m.grounded
    const sprinting =
      moving &&
      !m.crouch &&
      form.ground.sprint &&
      sprint(keys) &&
      (!mode.drain || (!resources.exhausted && resources.stamina > 0))
    const drain = (sprinting ? mode.drain : 0) + (m.vision ? costs.vision : 0)
    if (drain > 0) {
      exert(resources, drain * dt)
      if (resources.exhausted) m.vision = false
    } else if (m.grounded) recover(resources, dt, form.id === 'eagle')
    const speed =
      (m.crouch ? 1.1 : sprinting ? form.sprint : form.speed) / Math.max(1, Math.hypot(x, z))
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw)
    const accel = ease(
      m.grounded
        ? moving
          ? mode.acceleration
          : mode.decay
        : wolf && !moving
          ? 0.22
          : mode.steerAir,
      dt,
    )
    vx += ((x * cos + z * sin) * speed - vx) * accel
    vz += ((z * cos - x * sin) * speed - vz) * accel
    if (Math.hypot(vx, vz) < 0.025) vx = vz = 0
    if (moving && !m.drive)
      m.facing = wolf && Math.hypot(vx, vz) > 0.2 ? Math.atan2(-vx, -vz) : yaw + Math.atan2(-x, -z)
    coyote = m.grounded ? 0.095 : coyote - dt
    if (form.jump.enabled && form.ground.jump && input.jumpBuffer > 0 && coyote > 0) {
      input.jumpBuffer = coyote = 0
      m.grounded = m.crouch = false
      m.vertical = form.jump.velocity
      m.landing = 0
      const impulse = mode.launch(vx, vz, m.facing)
      vx = impulse[0]
      vz = impulse[1]
    }
    input.jumpBuffer = Math.max(0, input.jumpBuffer - dt)
    m.vertical = m.grounded ? -0.48 : Math.max(-31, m.vertical - mode.gravity * dt)
  }
  return {
    motion: m,
    stop,
    activate,
    dispose: () => world.removeCharacterController(controller),
    step(form, body, collider, input, yaw) {
      timers(m, dt)
      if (form.category === 'flying') {
        m.impactTime = Math.max(0, m.impactTime - dt)
        if (m.grounded && !m.landing && input.pressed.has(bindings.stretch)) {
          m.action = 'stretch'
          m.actionTime = 2.4
        }
        if (
          m.grounded &&
          input.jumpBuffer > 0 &&
          !m.landing &&
          flight.launch(body, collider, input)
        ) {
          vx = vz = coyote = 0
        }
        if (airborne(m)) {
          flight.step(body, collider, input)
          input.pressed.clear()
          return
        }
        if (!m.landing && (m.flight === 'landing' || m.speed > 0.1)) m.flight = 'grounded'
      }
      groundIntent(form, input, yaw)
      input.pressed.clear()
      const pos = body.translation()
      // Bursts use the same swept collider and ground snap as normal locomotion.
      const dx = m.drive ? -Math.sin(m.facing) * m.drive : vx
      const dz = m.drive ? -Math.cos(m.facing) * m.drive : vz
      controller.computeColliderMovement(collider, { x: dx * dt, y: m.vertical * dt, z: dz * dt })
      const delta = controller.computedMovement()
      const grounded = controller.computedGrounded() && m.vertical <= 0
      if (grounded && !m.grounded) {
        const damage = impact(resources, -m.vertical)
        if (damage) notify(m, 'Hard landing · −' + Math.ceil(damage) + ' health')
      }
      if (grounded && !m.grounded && m.vertical < -3)
        m.landing = form.category === 'humanoid' ? 0.12 : 0.17
      if (grounded || (m.vertical > 0 && delta.y < 0.001)) m.vertical = 0
      m.grounded = grounded
      if (grounded && !dx && !dz) delta.x = delta.z = 0
      m.speed = Math.hypot(delta.x, delta.z) / dt
      m.idle = grounded && m.speed < 0.08 ? m.idle + dt : 0
      body.setNextKinematicTranslation({
        x: pos.x + delta.x,
        y: pos.y + delta.y,
        z: pos.z + delta.z,
      })
    },
  }
}
