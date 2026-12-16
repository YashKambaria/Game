import { contacts } from '../game/quests/village'
import { guidance } from '../game/quests/guidance'
import { ground } from '../game/world/terrain'
import { enabled, houses } from '../game/world/basin/settlement'
import { sandbox } from '../game/core/mode.ts'
import { create } from 'zustand'
import {
  advance,
  current,
  within,
  optionAt,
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
  return guidance(quest, log)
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
    const ordered = quests
      .slice()
      .sort((a, b) => Number(b.id === log.tracked) - Number(a.id === log.tracked))
    zones = ordered.flatMap((q) => (log.active[q.id] ? current(q, log.active[q.id]) : []))
  }
  return zones
}
export function siteAction(object?: string) {
  if (!object || previewing()) return
  if ((object === 'bearing' || object === 'install') && enabled(houses[0], 'mill')) {
    useQuests.setState({
      notice: {
        messages: ['The axle is turning. Stop the wheel with the lever beside the entrance.'],
        dialogue: '',
      },
    })
    return
  }
  dispatch({ kind: 'interact', object, point: [pose.x, pose.z] })
}
export function checkPack(unsafe: boolean) {
  const { log } = useQuests.getState()
  if (unsafe && log.active.echoes?.includes('snare')) dispatch({ kind: 'danger' })
}
let strideX = Infinity
let previous: Log | undefined
let lastX = Infinity,
  lastZ = Infinity,
  lastAbility = ''
export function observe(grounded: boolean, ability: string) {
  const { log, prompt } = useQuests.getState()
  if (ability && lastAbility !== ability)
    dispatch({ kind: 'ability', ability, point: [pose.x, pose.z] })
  lastAbility = ability
  const from = strideX
  strideX = pose.x
  if (!grounded && !pose.flying && !previewing() && log.active.crossing && pose.x - from < 1.5) {
    for (const o of pending(log))
      if (o.kind === 'vault' && from < o.point[0] && pose.x >= o.point[0])
        dispatch({ kind: 'vault', point: [pose.x, pose.z], height: pose.y })
  }
  if (!grounded || previewing()) {
    previous = undefined
    if (prompt) useQuests.setState({ prompt: undefined })
    return
  }
  const { x, z } = pose
  if (
    log === previous &&
    !zones.some((o) => o.kind === 'interact' && o.npc) &&
    (x - lastX) ** 2 + (z - lastZ) ** 2 < 0.01
  )
    return
  previous = log
  lastX = x
  lastZ = z
  const goals = pending(log)
  if (!goals.length) return
  const point = [x, z] as const
  if (goals.some((o) => (o.kind === 'reach' || o.kind === 'checkpoint') && within(o, point)))
    dispatch({ kind: 'position', point })
  let next: Interaction | undefined
  for (const o of pending(useQuests.getState().log)) {
    if (o.kind !== 'interact' || o.site || !within(o, point)) continue
    if (o.npc && !contacts.get(o.npc)?.live) continue
    const floor =
      o.id === 'patch' ? 10 : ['bearing', 'install'].includes(o.id) ? houses[0].y : ground(x, z)
    if (Math.abs(pose.y - floor) > 2.1) continue
    const option = optionAt(o, point)
    if (o.options && !option) continue
    next = option ? { ...o, object: option.object, text: option.text } : o
    break
  }
  if (next?.object !== useQuests.getState().prompt?.object) useQuests.setState({ prompt: next })
}
export function interact() {
  const { prompt } = useQuests.getState()
  if (prompt?.npc && (!contacts.get(prompt.npc)?.live || !within(prompt, [pose.x, pose.z]))) return
  if (prompt?.object === 'bearing' || prompt?.object === 'install') return siteAction(prompt.object)
  if (prompt) dispatch({ kind: 'interact', object: prompt.object, point: [pose.x, pose.z] })
}
