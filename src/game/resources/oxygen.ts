import type { Breathing } from '../creatures/registry.ts'
import type { Surface } from '../player/form.ts'
import type { Position } from './forage.ts'
import type { Vitals } from './model.ts'
import { maximum } from './config.ts'

const recovery = 20
const drowning = 5

export function breathe(
  v: Vitals,
  profile: Breathing,
  airway: Position,
  surface: Pick<Surface, 'water' | 'ground'>,
  dt: number,
) {
  const { x, y, z } = airway
  const level = surface.water(x, z)
  // Basin water planes extend under dry banks. Only the exposed column counts.
  const submerged = y < level && surface.ground(x, z) < level
  if (profile.medium === 'both' || profile.medium === (submerged ? 'water' : 'air')) {
    const restored = v.oxygen + recovery * dt
    v.oxygen = restored >= maximum.oxygen - 1e-9 ? maximum.oxygen : restored
    return submerged
  }
  // Only charge damage for the fraction of the step after the last breath.
  const rate = maximum.oxygen / profile.seconds
  const remaining = v.oxygen / rate - dt
  v.oxygen = remaining > 1e-9 ? remaining * rate : 0
  const depletedSeconds = Math.max(0, -remaining)
  if (depletedSeconds > 1e-9) {
    const hp = v.hp - drowning * depletedSeconds
    v.hp = hp > 1e-9 ? hp : 0
  }
  return submerged
}
