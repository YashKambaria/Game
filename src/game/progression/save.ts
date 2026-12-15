import { profileKey, sandbox } from '../core/mode.ts'
import { regionAt } from '../world/plan/registry.ts'
import { valleyRadius, locations as valley } from '../world/region.ts'
import { sites } from '../world/basin/routes.ts'
import { grant, restore, type Journal } from './rewards.ts'

export const locations = [...valley, ...sites]
export const progressKey = profileKey('primal.progression.v1')
export const legacyKey = profileKey('primal.emerald.discoveries.v1')

// The starter clearing is inside the Basin. Discover the wider region on leaving the valley.
export function majorRegion(x: number, z: number) {
  if (Math.max(Math.abs(x), Math.abs(z)) <= valleyRadius) return
  const region = regionAt([x, z])
  return region?.status === 'partial' || region?.status === 'existing' ? region : undefined
}

export function visits(journal: Journal, legacy?: Record<string, number>): Record<string, number> {
  const seen: Record<string, number> = {}
  for (const site of locations) {
    const item = journal.receipts['landmark:' + site.id]
    const at = legacy?.[site.id] ?? item?.at
    if (at && Number.isFinite(at) && at > 0) seen[site.id] = at
    else if (item) seen[site.id] = item.at
  }
  return seen
}

export function migrate(journal: Journal, raw: string | null) {
  if (!raw) return
  let legacy
  try {
    legacy = JSON.parse(raw)
  } catch {
    return
  }
  for (const site of locations) {
    const at = legacy?.[site.id]
    if (!Number.isFinite(at) || at <= 0) continue
    grant(journal, { kind: 'landmark', id: site.id }, at)
    const region = majorRegion(site.x, site.z)
    if (region) grant(journal, { kind: 'region', id: region.id }, at)
  }
}

type StoragePort = Pick<Storage, 'getItem' | 'setItem'>

export function loadJournal(storage?: StoragePort) {
  try {
    storage ??= localStorage
    const raw = storage.getItem(progressKey)
    const journal = restore(raw)
    // After migration the map can also contain visits made with developer overrides.
    if (raw || sandbox) return journal
    migrate(journal, storage.getItem(legacyKey))
    if (Object.keys(journal.receipts).length > 0) persist(journal, storage)
    return journal
  } catch {
    return restore(null)
  }
}

export function persist(journal: Journal, storage?: StoragePort) {
  try {
    storage ??= localStorage
    // Each receipt stores both the discovery and its XP in one atomic write.
    storage.setItem(progressKey, JSON.stringify(journal))
  } catch {
    // Keep the session playable when browser storage is unavailable.
  }
}
