import { create } from 'zustand'
import { STEP } from '../config/game'
import { profileKey, sandbox } from '../game/core/mode'
import {
  advance,
  destination,
  expedition,
  phase,
  reached,
  restoreRoute,
  temple,
  type Route,
  type Progress,
} from '../game/adventures/routes'
import { tower } from '../game/world/basin/vaults'
import { pose } from '../game/world/navigation/pose'
import { airborne } from '../game/player/flight'
import type { Motion } from '../game/player/form'
import { encounter, type Encounter } from '../game/trials/encounter'
import { award, journal, useGame } from './game'

const key = (r: Route) => profileKey('wildmorph.adventures.v1.' + r.id)
function load(r: Route) {
  let raw = null
  try {
    raw = localStorage.getItem(key(r))
  } catch {
    /* Private browsing */
  }
  return restoreRoute(r, raw, !!journal.receipts['challenge:' + r.id], sandbox)
}
export const rescue = load(temple),
  search = load(expedition)
export const record = (r: Route) => (r === temple ? rescue : search)
export const useAdventure = create<{ active?: Route; text: string; step: string; tracked?: Route }>(
  () => ({ text: '', step: '' }),
)
export const liveRoutes = new Set<Route>()
export const mechanism = { angle: 0 }
export const threat: { event?: Encounter } = {}
function save(r: Route, p: Progress) {
  try {
    localStorage.setItem(key(r), JSON.stringify(p))
  } catch {
    /* Session progress remains available. */
  }
}
export function visitAdventure(pos: { x: number; y: number; z: number }, m: Motion, use: boolean) {
  const state = useAdventure.getState(),
    game = useGame.getState()
  const local = (r: Route) =>
    liveRoutes.has(r) && Math.abs(pos.x - r.x) < 21 && Math.abs(pos.z - r.z) < 49
  const flight =
    search.step !== 'complete' &&
    reached(expedition, search, 'approach') &&
    pos.z < expedition.z - 15 &&
    pos.z > tower.z - 20 &&
    Math.abs(pos.x - tower.x) < 65
  const r = local(temple) ? temple : local(expedition) || flight ? expedition : undefined
  if (r !== temple) threat.event = undefined
  if (!r || (!sandbox && (pose.relocated || game.unlockAll))) {
    threat.event = undefined
    if (state.active) useAdventure.setState({ active: undefined, step: '', text: '' })
    return
  }
  const p = record(r),
    step = phase(r, p)
  const allowed =
    sandbox ||
    (['wolf', 'rabbit', ...(r === temple ? [] : ['eagle'])] as const).every((id) =>
      game.unlocked.some((form) => form === id),
    )
  let text =
    r === temple
      ? 'Unlock Rabbit and Wolf to help Mira.'
      : 'Unlock Rabbit, Wolf and Eagle to investigate.'
  if (allowed) {
    const previous = Math.floor(p.walk),
      teeth = p.teeth
    if (step === 'wind') mechanism.angle = (mechanism.angle + STEP * 0.35) % 1
    text = advance(
      r,
      p,
      {
        ...pos,
        grounded: m.grounded,
        crouch: m.crouch,
        flying: airborne(m),
        scent: m.scent,
        form: game.form,
        use,
      },
      STEP,
      mechanism.angle,
    )
    if (
      step === 'guard' &&
      game.form === 'wolf' &&
      Math.hypot(pos.x - temple.x, pos.z - temple.z) < 18 &&
      Math.abs(pos.y - temple.y) < 3
    ) {
      threat.event ??= encounter('wolf', () => temple.y, true, {
        id: 'mira-rival',
        x: temple.x,
        z: temple.z + 17,
      })
      if (threat.event.rivalDefeated) {
        p.step = 'rescue'
        threat.event = undefined
      }
    } else threat.event = undefined
    if (teeth !== p.teeth) mechanism.angle = 0.35
    if (phase(r, p) !== step || teeth !== p.teeth || previous !== Math.floor(p.walk)) {
      if (p.step === 'complete' && !sandbox)
        award([{ kind: 'challenge', id: r.id, amount: r.xp }], r.name)
      save(r, p)
    }
  }
  if (p.step === 'complete' && step !== 'complete') {
    useAdventure.setState({ active: r, step: 'complete', text: 'Adventure complete' })
    return
  }
  if (state.active !== r || state.step !== step || state.text !== text)
    useAdventure.setState({ active: r, step, text })
}
export function trackedPoint(r: Route) {
  return destination(r, record(r))
}
