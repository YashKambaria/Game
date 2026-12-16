import { create } from 'zustand'
import { profileKey, sandbox } from '../game/core/mode'
import { pose } from '../game/world/navigation/pose'
import {
  vaults,
  explore,
  restoredStages,
  type Stages,
  type Vault,
} from '../game/world/basin/vaults'
import type { Motion } from '../game/player/form'
import { award, useGame, journal } from './game'

const key = profileKey('wildmorph.vaults.v1')
function read() {
  let raw = null
  try {
    raw = localStorage.getItem(key)
  } catch {
    /* Storage disabled. */
  }
  return restoredStages(raw, journal.receipts, sandbox)
}
export const useVault = create<{ stages: Stages; active?: Vault; text: string }>(() => ({
  stages: read(),
  text: '',
}))
export const liveVaults = new Set<Vault>()
export function visitVault(pos: { x: number; y: number; z: number }, m: Motion, use: boolean) {
  const state = useVault.getState()
  const game = useGame.getState()
  const active = vaults.find(
    (v) => Math.abs(pos.x - v.x) < 23 && Math.abs(pos.z - v.z) < 28 && liveVaults.has(v),
  )
  if (!active || (!sandbox && (pose.relocated || game.unlockAll))) {
    if (state.active) useVault.setState({ active: undefined, text: '' })
    return
  }
  const stage = state.stages[active.id] ?? 'start'
  const { next, text } = explore(active, stage, {
    ...pos,
    grounded: m.grounded,
    crouch: m.crouch,
    scent: m.scent,
    form: game.form,
    use,
  })
  if (stage !== next) {
    const stages = { ...state.stages, [active.id]: next }
    if (next === 'complete' && !sandbox)
      award([{ kind: 'challenge', id: active.id, amount: active.xp }], active.name)
    useVault.setState({ stages })
    try {
      localStorage.setItem(key, JSON.stringify(stages))
    } catch {
      /* Keep in-memory progress. */
    }
  }
  if (active !== state.active || text !== state.text) useVault.setState({ active, text })
}
