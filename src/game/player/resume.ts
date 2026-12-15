import type { RapierRigidBody } from '@react-three/rapier'
import type { Port } from '../../stores/trials'
import type { Identity } from '../transformations/engine'
import { locked } from '../transformations/engine'
import { species } from '../creatures/registry'
import { camps } from '../resources/forage'
import type { SavedLocation } from '../resources/location'
import { shapeFor } from '../transformations/clearance'
import type { Motion, Physics, PlaySurface } from './form'
import { flight } from './tuning'
import { STEP } from '../../config/game'

function openAir(physics: Physics, body: RapierRigidBody, surface: PlaySurface, p: SavedLocation) {
  const { x, y, z, facing } = p
  if (y < Math.max(surface.ground(x, z), surface.water(x, z)) + 1) return false
  const center = { x, y: y + species.eagle.centerHeight, z }
  const shape = shapeFor(physics, species.eagle)
  const rotation = { x: 0, y: 0, z: 0, w: 1 }
  // Check the body and a short forward glide before taking control.
  return (
    !physics.world.intersectionWithShape(
      center,
      rotation,
      shape,
      undefined,
      0x00010001,
      undefined,
      body,
    ) &&
    !physics.world.castShape(
      center,
      rotation,
      { x: -Math.sin(facing), y: -0.12, z: -Math.cos(facing) },
      shape,
      0.05,
      2,
      true,
      undefined,
      0x00010001,
      undefined,
      body,
    )
  )
}

// Called before physics. canStep directs the existing streamer to the destination
// and waits for the full footprint to have stepped with live colliders.
export function prepareResume(
  physics: Physics,
  surface: PlaySurface,
  player: Identity,
  saved: SavedLocation | null,
  checkpoint: string,
  port: Port,
  motion: Motion,
  input: { yaw: number; pitch: number },
) {
  let target = saved && !locked(player, saved.form) ? saved : null
  let camp = camps.find((c) => c.id === checkpoint) ?? camps[0]
  let wait = 0
  return (body: RapierRigidBody) => {
    const { x, z } = target ?? camp.spawn
    // Allow resident static colliders to enter Rapier's query pipeline too.
    wait += STEP
    if (wait <= STEP || (wait < 10 && surface.canStep && !surface.canStep(x, z))) return false
    if (target) {
      const p = target
      if (
        wait < 10 &&
        p.y >= surface.ground(x, z) - 0.2 &&
        p.y <= (surface.flight?.ceiling ?? flight.ceiling) &&
        !surface.restrict?.(p, p.form) &&
        (!p.flying || openAir(physics, body, surface, p)) &&
        port.move(p.form, p, p.facing, p.flying)
      ) {
        input.yaw = p.yaw
        input.pitch = p.pitch
        motion.grounded = !p.flying
        if (p.flying) {
          motion.flight = 'flapping'
          motion.altitude = p.y - surface.ground(x, z)
        }
        return true
      }
      target = null
      wait = 0
      return false
    }
    if (
      wait < 10 &&
      port.move('human', { x, z, y: surface.ground(x, z) + 0.025 }, 0, camp === camps[0])
    ) {
      motion.grounded = true
      return true
    }
    camp = camps[0]
    wait = 0
    return false
  }
}
