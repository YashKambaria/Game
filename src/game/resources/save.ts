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
export function loadResources() {
  try {
    return restoreResources(localStorage.getItem(resourceKey))
  } catch {
    return restoreResources(null)
  }
}
export function saveResources({ resources, energy }: { resources: Vitals; energy: number }) {
  try {
    localStorage.setItem(resourceKey, JSON.stringify({ version: 1, ...resources, energy }))
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
}
