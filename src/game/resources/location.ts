import { species, type Species } from '../creatures/registry.ts'
import { outside } from '../world/plan/frontiers.ts'

export interface SavedLocation {
  version: 1
  form: Species
  x: number
  y: number
  z: number
  facing: number
  yaw: number
  pitch: number
  flying: boolean
}

// Missing location is a legacy save. A null location explicitly requests camp.
export function readLocation(raw: string | null): SavedLocation | null {
  if (!raw) return null
  try {
    const data = JSON.parse(raw)
    const p = data?.location
    if (
      data?.version !== 1 ||
      p?.version !== 1 ||
      typeof p.form !== 'string' ||
      !Object.hasOwn(species, p.form) ||
      typeof p.flying !== 'boolean' ||
      (p.flying && p.form !== 'eagle')
    )
      return null
    if (
      ![p.x, p.y, p.z, p.facing, p.yaw, p.pitch].every(Number.isFinite) ||
      outside(p.x, p.z) > 0 ||
      Math.abs(p.pitch) > Math.PI / 2 ||
      Math.abs(p.yaw) > 1e6 ||
      Math.abs(p.facing) > 1e6
    )
      return null
    return p
  } catch {
    return null
  }
}
