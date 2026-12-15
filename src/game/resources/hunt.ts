import type { Species } from '../creatures/registry.ts'
import type { Kind, Position } from '../creatures/wildlifeAI.ts'
import type { Vitals } from './model.ts'
import { canEat, nourish } from './forage.ts'
import { rules, wounds, type Wound } from '../combat/model.ts'

export const yields = {
  rabbit: { name: 'Rabbit meat', food: 32, material: null, count: 0, respawn: 90 },
  wolf: { name: 'Wolf meat', food: 48, material: 'fur', count: 1, respawn: 180 },
  eagle: { name: 'Eagle meat', food: 36, material: 'feathers', count: 2, respawn: 150 },
} as const
export type Drop = Position & { kind: Kind; meat: boolean; material: boolean }
export type Hunt = {
  entries: Record<string, Wound & { drop?: Drop }>
  fur: number
  feathers: number
}
export function restoreHunt(
  data: Partial<Hunt> | undefined,
  now: number,
  legacy?: string | null,
): Hunt {
  const count = (n = 0) => (Number.isSafeInteger(n) && n >= 0 ? n : 0)
  const hunt: Hunt = { entries: {}, fur: count(data?.fur), feathers: count(data?.feathers) }
  if (!data) {
    hunt.entries = Object.fromEntries(wounds(legacy ?? null, now))
    return hunt
  }
  for (const [id, item] of Object.entries(data.entries ?? {})) {
    if (
      !/^-?\d+,-?\d+\/(home|pair)?\d+$/.test(id) ||
      !Number.isFinite(item?.hp) ||
      item.hp < 0 ||
      !Number.isFinite(item.until) ||
      item.until <= now ||
      item.until >
        now + Math.max(rules.resetMs, ...Object.values(yields).map((d) => d.respawn * 1000))
    )
      continue
    const { hp, until, drop: d } = item
    hunt.entries[id] = { hp, until }
    if (!hp && d && Object.hasOwn(yields, d.kind) && [d.x, d.y, d.z].every(Number.isFinite)) {
      hunt.entries[id].drop = {
        x: d.x,
        y: d.y,
        z: d.z,
        kind: d.kind,
        meat: d.meat === true,
        material: d.material === true && !!yields[d.kind].material,
      }
    }
  }
  return hunt
}
export function remember(
  hunt: Hunt,
  id: string,
  kind: Kind,
  hp: number,
  at: Position,
  now: number,
) {
  const old = hunt.entries[id]
  if (old?.hp === 0 && old.until > now) return false
  const { x, y, z } = at
  hunt.entries[id] = {
    hp,
    until: now + (hp ? rules.resetMs : yields[kind].respawn * 1000),
    drop: hp ? undefined : { kind, x, y, z, meat: true, material: !!yields[kind].material },
  }
  return true
}
export function claim(
  hunt: Hunt,
  id: string,
  action: 'eat' | 'collect',
  form: Species,
  v: Vitals,
  now: number,
) {
  const record = hunt.entries[id],
    d = record?.drop
  const gone = { ok: false, text: 'Nothing left to gather' }
  if (!d || record.until <= now) return gone
  const item = yields[d.kind]
  if (action === 'collect') {
    if (!item.material || !d.material) return gone
    d.material = false
    hunt[item.material] += item.count
    const total = hunt[item.material]
    return { ok: true, text: '+' + item.count + ' ' + item.material + ' · ' + total + ' held' }
  }
  if (!d.meat) return gone
  if (!canEat('meat', form)) return { ok: false, text: 'Only carnivores can eat meat' }
  const result = nourish(v, item.name, item.food, 0)
  if (result.ok) d.meat = false
  return result
}
