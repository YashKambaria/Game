import { sandbox } from '../game/core/mode.ts'
import { create } from 'zustand'
import type { Quality } from '../config/game'
import type { Species } from '../game/creatures/registry'
import { loadResources } from '../game/resources/save'
import type { Vitals } from '../game/resources/model'
import type { Cue, Identity } from '../game/transformations/engine'
import { loadJournal, persist } from '../game/progression/save'
import { grant, standing, type Reward } from '../game/progression/rewards'

export const journal = loadJournal()

interface GameState extends Identity {
  mini: 'off' | 'small' | 'large'
  journalOpen: boolean
  mapOpen: boolean
  paused: boolean
  guide: boolean
  fps: boolean
  sensitivity: number
  quality: Quality
  supplies:import('../game/resources/forage').Supplies
  resume: import('../game/resources/location').SavedLocation | null
  snapshot?: () => import('../game/resources/location').SavedLocation | null | undefined
  resources: Vitals
  xp: number
  total: number
  gain?: { amount: number; from: number; source: string }
  collectionOpen: boolean
  choosing: boolean
  reduced: boolean
  sounds: boolean
  notice?: { event: Cue; id: Species; sequence: number }
  requestForm?: (id: Species) => void
  set: (settings: Partial<Omit<GameState, 'set'>>) => void
}
export const useGame = create<GameState>((set) => ({
  mini: 'small',
  journalOpen: false,
  mapOpen: false,
  paused: false,
  guide: true,
  fps: false,
  sensitivity: 1,
  quality: 'high',
  ...standing(journal),
  ...loadResources(),
  form: 'human',
  discoveredCreatures: [],
  unlockAll: sandbox,
  collectionOpen: false,
  choosing: false,
  reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  sounds: false,
  set,
}))

// Reconcile prior writes from other tabs before accepting an event.
export function award(rewards: Reward[], source: string) {
  if (sandbox) return
  const latest = loadJournal()
  Object.assign(journal.receipts, latest.receipts)
  for (const id of ['rabbit', 'wolf', 'eagle'] as const) {
    const notes = latest.observations?.[id]
    if (!notes) continue
    journal.observations ??= {}
    journal.observations[id] = [...new Set([...notes, ...(journal.observations[id] ?? [])])]
  }
  // A second tab opened before a trial must not discard an earned form.
  journal.trials = [...new Set([...journal.trials, ...latest.trials])]
  journal.unlocked = [...new Set([...journal.unlocked, ...latest.unlocked])]
  const from = useGame.getState().level
  let amount = 0
  for (const reward of rewards) amount += grant(journal, reward)
  persist(journal)
  if (amount) useGame.setState({ ...standing(journal), gain: { amount, from, source } })
  else useGame.setState(standing(journal))
}
