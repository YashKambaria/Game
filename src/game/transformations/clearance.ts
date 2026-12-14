import type { RapierContext, RapierCollider, RapierRigidBody } from '@react-three/rapier'
import type { CreatureDefinition } from '../creatures/registry'

export const skin = 0.014
const down = { x: 0, y: -1, z: 0 }
const upright = { x: 0, y: 0, z: 0, w: 1 }
type Physics = Pick<RapierContext, 'rapier' | 'world'>

export function shapeFor({ rapier }: Physics, def: CreatureDefinition) {
  const c = def.collider
  return c.shape === 'capsule'
    ? new rapier.Capsule(...c.args)
    : c.shape === 'box'
      ? new rapier.Cuboid(...c.args)
      : new rapier.Ball(...c.args)
}

// The body origin stays at sole level plus controller skin, independent of form.
// Sweep only within a small vertical tolerance. Never search sideways or above a wall.
export function placement(
  physics: Physics,
  body: RapierRigidBody,
  def: CreatureDefinition,
  foot = body.translation(),
) {
  const { world } = physics
  const shape = shapeFor(physics, def)

  if (!Number.isFinite(foot.x + foot.y + foot.z)) return null
  const center = { x: foot.x, y: foot.y + def.centerHeight, z: foot.z }
  for (const lift of [0.14, 0.035, 0.006]) {
    center.y = foot.y + def.centerHeight + lift
    const hit = world.castShape(
      center,
      upright,
      down,
      shape,
      skin,
      lift + 0.14,
      true,
      undefined,
      undefined,
      undefined,
      body,
    )
    if (!hit || hit.time_of_impact <= 0 || hit.normal1.y < 0.68) continue
    center.y -= hit.time_of_impact
    if (world.intersectionWithShape(center, upright, shape, undefined, undefined, undefined, body))
      continue
    return { shape, y: center.y - def.centerHeight, height: def.centerHeight }
  }
  return null
}

export function installShape(
  body: RapierRigidBody,
  collider: RapierCollider,
  plan: NonNullable<ReturnType<typeof placement>>,
  prepare: () => void,
) {
  const before = body.translation()
  const shape = collider.shape
  const offset = collider.translationWrtParent()!
  try {
    collider.setShape(plan.shape)
    collider.setTranslationWrtParent({ x: 0, y: plan.height, z: 0 })
    body.setNextKinematicTranslation({ ...before, y: plan.y })
    prepare()
  } catch (error) {
    collider.setShape(shape)
    collider.setTranslationWrtParent(offset)
    body.setNextKinematicTranslation(before)
    throw error
  }
}
