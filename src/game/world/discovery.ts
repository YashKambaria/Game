import { create } from 'zustand'
import { locations as valley } from './region'
import { sites } from './basin/routes'
export const locations = [...valley, ...sites]
type Location = (typeof locations)[number]

const key = 'primal.emerald.discoveries.v1'
function load(): Record<string, number> {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? '{}')
    return Object.fromEntries(
      locations.filter((p) => typeof data?.[p.id] === 'number').map((p) => [p.id, data[p.id]]),
    )
  } catch {
    return {}
  }
}
export const useDiscovery = create<{ seen: Record<string, number>; latest?: Location }>(() => ({
  seen: load(),
}))
export function visit(x: number, z: number) {
  const { seen } = useDiscovery.getState()
  for (const site of locations) {
    if (seen[site.id] || (x - site.x) ** 2 + (z - site.z) ** 2 > site.r ** 2) continue
    const next = { ...seen, [site.id]: Date.now() }
    useDiscovery.setState({ seen: next, latest: site })
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* Session-only in restricted browsers. */
    }
    break
  }
}
