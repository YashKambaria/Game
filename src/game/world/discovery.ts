import { create } from 'zustand'
import { award, journal } from '../../stores/game'
import { legacyKey, locations, majorRegion, visits, progressKey } from '../progression/save'
import type { Reward } from '../progression/rewards'
import { dispatch, previewing } from '../../stores/quests'

export { locations }
type Location = (typeof locations)[number]
function load() {
  try {
    return visits(journal, JSON.parse(localStorage.getItem(legacyKey) ?? '{}'))
  } catch {
    return visits(journal)
  }
}
export const useDiscovery = create<{ seen: Record<string, number>; latest?: Location }>(() => ({
  seen: load(),
}))

let lastX = Infinity
let lastZ = Infinity
let preview = false
export function visit(x: number, z: number) {
  // Keep the map usable in preview, including after switching off the override while
  // still in a borrowed form. Only a normal visit can claim the permanent reward.
  const testing = previewing()
  if (preview === testing && (x - lastX) ** 2 + (z - lastZ) ** 2 < 0.04) return
  lastX = x
  lastZ = z
  preview = testing
  const { seen } = useDiscovery.getState()
  const site = locations.find(
    (p) =>
      (x - p.x) ** 2 + (z - p.z) ** 2 <= p.r ** 2 &&
      (!seen[p.id] || (!testing && !journal.receipts['landmark:' + p.id])),
  )
  if (!testing) {
    const region = majorRegion(x, z)
    const newRegion = region && !journal.receipts['region:' + region.id] ? region : undefined
    if (site || newRegion) {
      const rewards: Reward[] = []
      if (site) rewards.push({ kind: 'landmark', id: site.id })
      if (newRegion) rewards.push({ kind: 'region', id: newRegion.id })
      const source = [site?.name, newRegion?.name].filter(Boolean).join(' · ')
      if (site) dispatch({ kind: 'discover', landmark: site.id }, rewards, source)
      else award(rewards, source)
    }
  }
  if (!site || seen[site.id]) return
  const next = { ...seen, [site.id]: journal.receipts['landmark:' + site.id]?.at ?? Date.now() }
  useDiscovery.setState({ seen: next, latest: site })
  try {
    if (testing && !localStorage.getItem(progressKey))
      localStorage.setItem(progressKey, JSON.stringify(journal))
    localStorage.setItem(legacyKey, JSON.stringify(next))
  } catch {
    // Visit remains available in memory.
  }
}
