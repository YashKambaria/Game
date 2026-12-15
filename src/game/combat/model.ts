import type { Species } from '../creatures/registry.ts'
import type { Kind, Position } from '../creatures/wildlifeAI.ts'
import { exert, price, type Vitals } from '../resources/model.ts'
import { camps } from '../resources/forage.ts'
import { courses, ring } from '../trials/course.ts'

export interface Move {
  name: string
  clip: string
  damage: number
  reach: number
  cost: number
  duration: number
  cooldown: number
  window: [number, number]
  arc: number
  drive?: number
}
export const attacks: Record<Species | 'lunge' | 'dive', Move> = {
  human: {
    name: 'Strike',
    clip: 'strike',
    damage: 16,
    reach: 1.8,
    cost: 8,
    duration: 0.7,
    cooldown: 0.85,
    window: [0.42, 0.62],
    arc: 0.35,
  },
  rabbit: {
    name: 'Kick',
    clip: 'kick',
    damage: 6,
    reach: 1.25,
    cost: 4,
    duration: 0.5,
    cooldown: 0.7,
    window: [0.4, 0.6],
    arc: 0.2,
  },
  wolf: {
    name: 'Bite',
    clip: 'attack',
    damage: 24,
    reach: 2,
    cost: 10,
    duration: 0.6,
    cooldown: 0.9,
    window: [0.4, 0.63],
    arc: 0.45,
  },
  lunge: {
    name: 'Lunge',
    clip: 'attack',
    damage: 32,
    reach: 2,
    cost: 18,
    duration: 0.72,
    cooldown: 1.6,
    window: [0.38, 0.68],
    arc: 0.55,
    drive: 6,
  },
  eagle: {
    name: 'Talons',
    clip: 'talon',
    damage: 18,
    reach: 1.85,
    cost: 8,
    duration: 0.6,
    cooldown: 0.95,
    window: [0.38, 0.65],
    arc: 0.2,
  },
  dive: {
    name: 'Dive strike',
    clip: 'talon',
    damage: 36,
    reach: 2.6,
    cost: 15,
    duration: 0.52,
    cooldown: 1.6,
    window: [0.28, 0.71],
    arc: 0.1,
  },
}
export const defense = {
  human: { speed: 7, time: 0.25, cost: 10, cooldown: 1.2 },
  rabbit: { speed: 11, time: 0.29, cost: 7, cooldown: 0.95 },
}
export const health = { rabbit: 26, wolf: 76, eagle: 52 }
export const resistance = { human: 0.1, rabbit: 0, wolf: 0.22, eagle: 0.08 }
export const rules = {
  immunity: 0.55,
  reaction: 0.18,
  warning: 0.48,
  recovery: 2.6,
  retreat: 1.2,
  resetMs: 120000,
}
export function sanctuary(p: Position) {
  const near = (x: number, z: number, r: number) => Math.hypot(x - p.x, z - p.z) < r
  return (
    camps.some((c) => near(c.x, c.z, 6) || near(c.spawn.x, c.spawn.z, 4)) ||
    near(...ring, 6) ||
    courses.some(
      (c) =>
        near(...c.start, 2.1) || c.steps.some((g) => near(...g.point, Math.min(1.25, g.radius))),
    )
  )
}
export type Clear = (a: Position, b: Position) => boolean
export function connects(move: Move, from: Position, yaw: number, to: Position, clear: Clear) {
  const x = to.x - from.x,
    z = to.z - from.z,
    y = to.y - from.y
  const flat = Math.hypot(x, z)
  if (Math.hypot(flat, y) > move.reach) return false
  if (flat > 0.32 && -x * Math.sin(yaw) - z * Math.cos(yaw) < move.arc * flat) return false
  return clear(from, to)
}

export function fighter() {
  return {
    cooldown: 0,
    immune: 0,
    reaction: 0,
    elapsed: 0,
    hit: false,
    move: undefined as Move | undefined,
  }
}
export type Fighter = ReturnType<typeof fighter>
export function begin(f: Fighter, move: Move, v?: Vitals) {
  if (f.cooldown > 0 || f.move || f.reaction > 0) return false
  if (v) {
    if (v.exhausted || v.stamina < price(v, move.cost)) return false
    exert(v, move.cost)
  }
  f.elapsed = 0
  f.hit = false
  f.move = move
  f.cooldown = move.cooldown
  return true
}
export function advance(f: Fighter, dt: number) {
  f.cooldown = Math.max(0, f.cooldown - dt)
  f.immune = Math.max(0, f.immune - dt)
  f.reaction = Math.max(0, f.reaction - dt)
  f.elapsed += dt
  if (f.move && f.elapsed >= f.move.duration) f.move = undefined
}
export function impact(attacker: Fighter, defender: Fighter, form: Species) {
  const move = attacker.move
  if (!move || attacker.hit || defender.immune > 0) return 0
  const t = attacker.elapsed / move.duration
  if (t < move.window[0] || t > move.window[1]) return 0
  attacker.hit = true
  defender.immune = rules.immunity
  defender.reaction = rules.reaction
  defender.move = undefined
  return Math.round(move.damage * (1 - resistance[form]))
}

export type Wound = { hp: number; until: number }
export const woundKey = 'primal.wildlife.hp.v1'
export function wounds(raw: string | null, now: number) {
  const valid = new Map<string, Wound>()
  try {
    const data = JSON.parse(raw ?? 'null')
    if (data?.version === 1)
      for (const [id, w] of Object.entries<Wound>(data.entries)) {
        if (
          /^-?\d+,-?\d+\/(home|pair)?\d+$/.test(id) &&
          Number.isFinite(w?.hp) &&
          w.hp >= 0 &&
          Number.isFinite(w.until) &&
          w.until > now &&
          w.until <= now + rules.resetMs
        )
          valid.set(id, w)
      }
  } catch {
    /* Ignore broken local records. */
  }
  return valid
}

export function wildFighter(kind: Kind, hp = health[kind]) {
  return { ...fighter(), hp, warning: 0, retreat: 0, provoked: 0 }
}
export type Wild = ReturnType<typeof wildFighter>
export function engage(w: Wild, kind: Kind, threat: boolean, dt: number) {
  advance(w, dt)
  w.provoked = Math.max(0, w.provoked - dt)
  w.retreat = Math.max(0, w.retreat - dt)
  if (!threat || !w.hp || w.reaction) {
    if (w.warning || w.move) w.retreat = rules.retreat
    w.warning = 0
    w.move = undefined
    return
  }
  if (w.cooldown || w.retreat || w.move) return
  if (!w.warning) w.warning = rules.warning
  else if ((w.warning = Math.max(0, w.warning - dt)) === 0) {
    begin(w, attacks[kind])
    w.cooldown += rules.recovery
    w.retreat = w.cooldown + rules.retreat
  }
}
