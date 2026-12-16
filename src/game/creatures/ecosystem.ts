import type { Species } from './registry.ts'
import type { Agent, Kind, Position } from './wildlifeAI.ts'
import { opportunities } from '../world/region.ts'
import { wood } from '../world/basin/routes.ts'

// Each row describes the observer's role in the encounter.
type Role = 'neutral' | 'friendly' | 'cautious' | 'territorial' | 'predator' | 'prey'
export const relations: Record<Kind, Record<Species, Role>> = {
  rabbit: { human: 'cautious', rabbit: 'friendly', wolf: 'prey', eagle: 'prey' },
  wolf: { human: 'cautious', rabbit: 'predator', wolf: 'territorial', eagle: 'neutral' },
  eagle: { human: 'neutral', rabbit: 'predator', wolf: 'cautious', eagle: 'territorial' },
}
const activity = { rabbit: [0.46, 1], wolf: [1, 0.82], eagle: [0.16, 1] }
export function activityAt(kind: Kind, day: number) {
  const [night, light] = activity[kind]
  return night + (light - night) * day
}
export type Sense = {
  role: Role
  target: Position
  id: string
  source: 'sight' | 'scent' | 'near'
  kind: Species
}
export type Sight = (from: Position, to: Position) => boolean
const gap = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const cell = (x: number, z: number) => Math.floor(x / 12) + ',' + Math.floor(z / 12)
export function spatial<T>(items: Iterable<T>, position: (item: T) => Position) {
  const grid = new Map<string, T[]>()
  for (const item of items) {
    const { x, z } = position(item),
      key = cell(x, z)
    if (!grid.has(key)) grid.set(key, [])
    grid.get(key)!.push(item)
  }
  return function near(p: Position, r: number) {
    const list: T[] = []
    for (let i = Math.floor((p.x - r) / 12); i <= Math.floor((p.x + r) / 12); i++)
      for (let j = Math.floor((p.z - r) / 12); j <= Math.floor((p.z + r) / 12); j++) {
        const bucket = grid.get(i + ',' + j)
        if (bucket) for (const item of bucket) if (gap(position(item), p) <= r) list.push(item)
      }
    return list
  }
}
export function sense(
  self: Agent,
  neighbors: Agent[],
  player: Position,
  form: Species,
  los: Sight,
  day: number,
) {
  const { n, a } = self
  let best: Sense | undefined,
    priority = -Infinity
  function consider(p: Position, kind: Species, id: string, friend = false) {
    const d = gap(a, p)
    let role = relations[n.kind][kind]
    if (friend) role = 'friendly'
    if (role === 'neutral' || (role === 'friendly' && (id === 'player' || id > n.id || d < 3)))
      return
    if (n.kind === 'rabbit' && kind === 'eagle' && (p.y - a.y > 9 || d > 10)) return
    const range =
      (n.kind === 'eagle' ? 23 : n.kind === 'wolf' ? 12 : 10) *
      (0.6 + 0.4 * activityAt(n.kind, day))
    const scent = n.kind === 'wolf' && d < 8 && Math.abs(a.y - p.y) < 3
    if (d > range && !scent) return
    const score =
      { prey: 6, territorial: 5, predator: 4, cautious: 3, friendly: 1 }[role] * 30 -
      d +
      (id === a.target ? 1.5 : 0) +
      (kind === 'wolf' && n.kind === 'rabbit' ? 12 : 0)
    if (score <= priority) return
    const source =
      d < (n.kind === 'rabbit' && kind === 'wolf' ? 4 : 1.4)
        ? 'near'
        : d <= range && los(a, p)
          ? 'sight'
          : scent
            ? 'scent'
            : null
    if (!source) return
    priority = score
    best = { role, target: { x: p.x, y: p.y, z: p.z }, id, kind, source }
  }
  consider(player, form, 'player')
  for (const other of neighbors) {
    if (other === self) continue
    const samePack = n.kind === 'wolf' && other.n.kind === 'wolf' && gap(n, other.n) < 15
    consider(other.a, other.n.kind, other.n.id, samePack)
  }
  return best
}
export function shelter(
  p: Position,
  threat: Position,
  plants: Position[],
  height: (x: number, z: number) => number,
) {
  const { x, z } = opportunities.burrow
  const candidates = [...plants, { x, y: height(x, z + 1.8), z: z + 1.8 }]
  // In streamed woodland, prefer the dense side of the forest mask.
  for (let i = 0; i < 8; i++) {
    const x = p.x + 4 * Math.sin((i * Math.PI) / 4),
      z = p.z + 4 * Math.cos((i * Math.PI) / 4)
    if (Math.max(Math.abs(x), Math.abs(z)) > 68 && wood(x, z) > 0.55)
      candidates.push({ x, z, y: height(x, z) })
  }
  return candidates
    .filter((q) => gap(p, q) < 8 && gap(q, threat) > gap(p, threat) + 0.6)
    .sort((a, b) => gap(p, a) - gap(p, b))[0]
}
