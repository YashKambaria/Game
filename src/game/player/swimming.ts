import { STEP as dt } from '../../config/game.ts'
import { clamp, ease } from '../../utils/math.ts'
import type { CreatureDefinition } from '../creatures/registry.ts'
import { wolfUnits, exert, recover, type Vitals } from '../resources/model.ts'
import type { Motion, MovementInput } from './form.ts'
import { lower, sprint } from './tuning.ts'

export const afloat = (m: Motion) => m.water !== 'dry' && m.water !== 'wading'

// Draft is the resting depth of the soles below the surface. A small hysteresis
// band keeps sloping shores and the buoyancy spring from toggling ground snap.
export function inWater(m: Motion, depth: number, draft: number) {
  return depth > draft * (afloat(m) ? 0.8 : 0.96)
}

export function paddle(
  m: Motion,
  form: CreatureDefinition,
  input: MovementInput,
  yaw: number,
  depth: number,
  flow: { x: number; y: number; z: number },
  resources: Vitals,
) {
  const { keys } = input
  const { draft, speed, stamina, diveSpeed } = form.swimming
  const x = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
  const z = Number(keys.has('KeyS')) - Number(keys.has('KeyW'))
  const length = Math.hypot(x, z)
  const rising = keys.has('Space')
  const dive = !rising && lower(keys) && !resources.exhausted
  const fast = length && sprint(keys) && !resources.exhausted
  m.paddling = !!length
  m.water = depth > draft + 0.09 ? 'submerged' : length ? 'swimming' : 'floating'
  m.grounded = m.crouch = m.vision = false
  m.idle = m.actionTime = m.landing = input.jumpBuffer = 0
  if (length) m.facing = yaw + Math.atan2(-x, -z)
  if ((length || dive) && !resources.exhausted) {
    const drain = form.id === 'wolf' ? wolfUnits(stamina) : stamina
    exert(resources, drain * (fast ? 2 : 1) * dt)
  } else recover(resources, dt, form.id)

  // Exhaustion leaves a slow survival stroke. Passive buoyancy always works.
  const thrust = length ? speed * (resources.exhausted ? 0.48 : fast ? 1.4 : 1) : 0
  const lift = clamp((depth - draft) * 4, -1, rising ? 3.8 : 2)
  const target = (dive ? -diveSpeed : lift) + flow.y
  m.vertical += (target - m.vertical) * ease(12, dt)
  return {
    x: flow.x - Math.sin(m.facing) * thrust,
    z: flow.z - Math.cos(m.facing) * thrust,
  }
}
