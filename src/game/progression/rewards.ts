import { readLog, type Log } from '../quests/engine.ts'
import { archivedQuests, quests } from '../quests/catalog.ts'
import { species, type Species } from '../creatures/registry.ts'

export const progression = { base: 100, landmark: 50, region: 150, wildlife: 25 }

export type Reward =
  | { kind: 'wildlife'; id: Exclude<Species, 'human'> }
  | { kind: 'landmark' | 'region'; id: string }
  | { kind: 'quest' | 'combat' | 'trial' | 'challenge'; id: string; amount: number }

type Receipt = { amount: number; at: number }
export type Journal = {
  observations?: Partial<Record<Species, string[]>>
  quests?: Log
  archivedQuests?: Log
  receipts: Record<string, Receipt>
  trials: Species[]
  unlocked: Species[]
}

export const requiredXP = (level: number) => progression.base * level

export function standing(journal: Journal) {
  const total = Object.values(journal.receipts).reduce((sum, item) => sum + item.amount, 0)
  let level = 1
  let xp = total
  while (xp >= requiredXP(level)) {
    xp -= requiredXP(level)
    level++
  }
  return { total, level, xp, trials: journal.trials, unlocked: journal.unlocked }
}

// IDs describe a unique event within a source. A retry must use the same ID.
export function grant(journal: Journal, reward: Reward, at = Date.now()) {
  const key = reward.kind + ':' + reward.id
  const amount = 'amount' in reward ? reward.amount : progression[reward.kind]
  if (
    !reward.id.trim() ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    !Number.isFinite(at) ||
    at <= 0 ||
    Object.hasOwn(journal.receipts, key)
  )
    return 0
  journal.receipts[key] = { amount, at }
  return amount
}

export function restore(raw: string | null): Journal {
  const empty: Journal = { receipts: {}, trials: [], unlocked: ['human'] }
  if (!raw) return empty
  try {
    const data = JSON.parse(raw)
    for (const [key, value] of Object.entries(data?.receipts ?? {})) {
      if (!/^(landmark|region|challenge|combat|quest|trial|wildlife):.+$/.test(key)) continue
      const item = value as Receipt
      if (
        Number.isSafeInteger(item?.amount) &&
        item.amount > 0 &&
        Number.isFinite(item.at) &&
        item.at > 0
      )
        empty.receipts[key] = { at: item.at, amount: item.amount }
    }
    if (data?.quests || data?.archivedQuests) {
      const context = {
        level: standing(empty).level,
        form: 'human' as const,
        has: (key: string) => Object.hasOwn(empty.receipts, key),
      }
      empty.quests = readLog(quests, data.quests, context)
      // Park unfinished adventures separately so they cannot trigger prompts or rewards.
      const parked = readLog(archivedQuests, data.archivedQuests ?? data.quests, context)
      if (Object.keys(parked.active).length) empty.archivedQuests = parked
    }
    for (const id of Object.keys(species) as Species[]) {
      if (id === 'human') continue
      const notes = data.observations?.[id]
      if (empty.receipts['wildlife:' + id] && Array.isArray(notes)) {
        empty.observations ??= {}
        empty.observations[id] = notes
          .filter((s) => typeof s === 'string' && /^[a-z]{1,20}$/.test(s))
          .slice(0, 32)
      }
      if (Array.isArray(data?.trials) && data.trials.includes(id)) empty.trials.push(id)
      if (Array.isArray(data?.unlocked) && data.unlocked.includes(id)) empty.unlocked.push(id)
    }
  } catch {
    // A damaged record can still recover known landmarks from the legacy key.
  }
  return empty
}
