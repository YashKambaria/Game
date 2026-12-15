import { sandbox } from '../game/core/mode.ts'
import { create } from 'zustand'
import {
  advance,
  current,
  within,
  type Event,
  type Log,
  type Objective,
} from '../game/quests/engine'
import { quests } from '../game/quests/catalog'
import { locked } from '../game/transformations/engine'
import type { Reward } from '../game/progression/rewards'
import { pose } from '../game/world/navigation/pose'
import { award, journal, useGame } from './game'

export function previewing() {
  const player = useGame.getState()
  return sandbox || (import.meta.env.DEV && (player.unlockAll || !!locked(player, player.form)))
}
export function context() {
  const { level, form } = useGame.getState()
  return { level, form, has: (key: string) => Object.hasOwn(journal.receipts, key) }
}
export function tracked(log: Log) {
  const quest = quests.find((q) => q.id === log.tracked)
  if (!quest) return
  return { quest, objective: current(quest, log.active[quest.id])[0] }
}

type Interaction = Extract<Objective, { kind: 'interact' }>
type QuestState = {
  log: Log
  prompt?: Interaction
  notice?: { messages: string[]; dialogue: string }
}
export const useQuests = create<QuestState>(() => ({ log: journal.quests ?? { active: {} } }))

export function dispatch(event: Event, rewards: Reward[] = [], source = '') {
  if (previewing()) return
  const { log } = useQuests.getState()
  const result = advance(quests, log, event, context())
  if (result.log !== log) {
    journal.quests = result.log
    for (const q of result.completed) rewards.push({ kind: 'quest', id: q.id, amount: q.xp })
    // Receipt and objective state are committed in one progression save.
    award(rewards, source || result.completed.map((q) => q.title).join(' · '))
    useQuests.setState({
      log: result.log,
      prompt: undefined,
      notice: result.messages.length
        ? { messages: result.messages, dialogue: result.dialogue }
        : undefined,
    })
  } else if (rewards.length) award(rewards, source)
}

// Resolve the small set of live spatial triggers only when a stage changes.
let cached: Log | undefined
let zones: Objective[] = []
function pending(log: Log) {
  if (cached !== log) {
    cached = log
    zones = quests.flatMap((q) => (log.active[q.id] ? current(q, log.active[q.id]) : []))
  }
  return zones
}
let previous: Log | undefined
let lastX = Infinity,
  lastZ = Infinity,
  lastAbility = ''
export function observe(grounded: boolean, ability: string) {
  const { log, prompt } = useQuests.getState()
  if (ability && lastAbility !== ability)
    dispatch({ kind: 'ability', ability, point: [pose.x, pose.z] })
  lastAbility = ability
  if (!grounded || previewing()) {
    previous = undefined
    if (prompt) useQuests.setState({ prompt: undefined })
    return
  }
  const { x, z } = pose
  if (log === previous && (x - lastX) ** 2 + (z - lastZ) ** 2 < 0.01) return
  previous = log
  lastX = x
  lastZ = z
  const goals = pending(log)
  if (!goals.length) return
  const point = [x, z] as const
  if (goals.some((o) => (o.kind === 'reach' || o.kind === 'checkpoint') && within(o, point)))
    dispatch({ kind: 'position', point })
  const next = pending(useQuests.getState().log).find(
    (o): o is Interaction => o.kind === 'interact' && within(o, point),
  )
  if (next !== useQuests.getState().prompt) useQuests.setState({ prompt: next })
}
export function interact() {
  const { prompt } = useQuests.getState()
  if (prompt) dispatch({ kind: 'interact', object: prompt.object, point: [pose.x, pose.z] })
}
