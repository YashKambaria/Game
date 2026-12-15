import { profileKey, sandbox } from '../core/mode.ts'
import { forms, locked, type Identity } from './engine.ts'
import type { Species } from '../creatures/registry.ts'

export const wheelKey = profileKey('primal.collection.v1')
export const slotCount = 8
export type Slots = (Species | null)[]
export interface Preferences {
  slots: Slots
  portrait: Species
  hints: boolean
}

export function preferences(raw?: string | null): Preferences {
  const fallback: Preferences = {
    slots: ['human', null, 'rabbit', null, 'wolf', null, 'eagle', null],
    portrait: 'human',
    hints: true,
  }
  try {
    const data = JSON.parse(raw ?? 'null')
    if (data?.version !== 1 || !Array.isArray(data.slots) || data.slots.length !== slotCount)
      return fallback
    const seen = new Set<Species>()
    for (const id of data.slots) {
      if (id === null) continue
      if (!forms.includes(id) || seen.has(id)) return fallback
      seen.add(id)
    }
    return {
      slots: data.slots,
      portrait: forms.includes(data.portrait) ? data.portrait : fallback.portrait,
      hints: data.hints !== false,
    }
  } catch {
    return fallback
  }
}

// Slots are references only. Preview and borrowed forms never count as earned.
export function assign(slots: Slots, index: number, id: Species, player: Identity) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= slotCount ||
    locked({ ...player, unlockAll: sandbox }, id)
  )
    return slots
  const next = slots.slice()
  const old = slots.indexOf(id)
  if (old >= 0) next[old] = slots[index]
  next[index] = old === index ? null : id
  return next
}

export function direction(x: number, y: number) {
  if (Math.hypot(x, y) < 24) return -1
  return (Math.round((Math.atan2(x, -y) * slotCount) / (2 * Math.PI)) + slotCount) % slotCount
}
