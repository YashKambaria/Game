import { restoreHunt } from './hunt.ts'
import { woundKey } from '../combat/model.ts'
import { camps, type Supplies } from './forage.ts'
import { maximum, costs } from './config.ts'
import { fullVitals, type Vitals } from './model.ts'

export const resourceKey = 'primal.resources.v1'
// Earlier builds persisted progression only. Never infer resources from XP or a borrowed rig.
export function restoreResources(raw: string | null) {
  const resources = fullVitals()
  const fresh = { resources, energy: maximum.energy }
  if (!raw) return fresh
  try {
    const data = JSON.parse(raw)
    if (data?.version !== 1) return fresh
    const read = (name: string, max: number, fallback = max) =>
      Number.isFinite(data[name]) ? Math.max(0, Math.min(max, data[name])) : fallback
    for (const key of ['hp', 'stamina', 'satiety', 'hydration'] as const)
      resources[key] = read(key, maximum[key])
    resources.heat = read('heat', 1, 0)
    resources.cold = read('cold', 1, 0)
    resources.exhausted =
      resources.stamina === 0 ||
      (data.exhausted === true && resources.stamina < maximum.stamina * costs.resumeFraction)
    resources.delay = read(
      'delay',
      Math.max(costs.abilityDelay, costs.delay, costs.exhaustionDelay),
      0,
    )
    return { resources, energy: read('energy', maximum.energy) }
  } catch {
    return fresh
  }
}
export function restoreSupplies(
  raw: string | null,
  now = Date.now(),
  legacy?: string | null,
): Supplies {
  const state: Supplies = {
    hunt: restoreHunt(undefined, now, legacy),
    checkpoint: 'clearing',
    until: {},
  }
  if (!raw) return state
  try {
    const data = JSON.parse(raw)
    if (data?.version !== 1) return state
    state.hunt = restoreHunt(data.hunt, now, legacy)
    if (camps.some((c) => c.id === data.checkpoint)) state.checkpoint = data.checkpoint
    for (const [id, end] of Object.entries(data.until ?? {})) {
      if (
        /^(camp|wild|valley)\//.test(id) &&
        typeof end === 'number' &&
        Number.isFinite(end) &&
        end > now
      )
        state.until[id] = end
    }
  } catch {
    /* Missing or unreadable supplies start empty. */
  }
  return state
}
export function loadResources() {
  try {
    const raw = localStorage.getItem(resourceKey)
    return {
      ...restoreResources(raw),
      supplies: restoreSupplies(raw, Date.now(), localStorage.getItem(woundKey)),
    }
  } catch {
    return { ...restoreResources(null), supplies: restoreSupplies(null) }
  }
}
export function saveResources({
  resources,
  energy,
  supplies,
}: {
  resources: Vitals
  energy: number
  supplies?: Supplies
}) {
  try {
    const now = Date.now()
    if (supplies)
      for (const [id, end] of Object.entries(supplies.until))
        if (end <= now) delete supplies.until[id]
    localStorage.setItem(
      resourceKey,
      JSON.stringify({ version: 1, ...resources, energy, ...supplies }),
    )
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
}
