import { species, type Species, type Adaptation } from '../creatures/registry.ts'
import type { Surface } from '../player/form'
import { maximum, survival } from './config.ts'
import type { Vitals } from './model'
import { fire, forestWeight } from '../world/region.ts'
import { road, sites, wood } from '../world/basin/routes.ts'
import { tidalInlet } from '../world/basin/field.ts'
import { climateAt, outside } from '../world/plan/frontiers.ts'
import { chunkAt, seedFor, type Point } from '../world/plan/coordinates.ts'
import { randomStream } from '../../utils/math.ts'

type Food = {
  name: string
  diet: Adaptation['diet']
  food: number
  water: number
  seconds: number
  fish?: boolean
}
export const foods: Record<
  'fruit' | 'berries' | 'bread' | 'grass' | 'clover' | 'leaves' | 'meat' | 'fish',
  Food
> = {
  fruit: { name: 'Orchard apples', diet: 'omnivore', food: 24, water: 12, seconds: 120 },
  berries: { name: 'Ruby berries', diet: 'omnivore', food: 18, water: 8, seconds: 90 },
  bread: { name: 'Trail bread', diet: 'omnivore', food: 45, water: 0, seconds: 180 },
  grass: { name: 'Sweet grass', diet: 'herbivore', food: 18, water: 4, seconds: 45 },
  clover: { name: 'Clover', diet: 'herbivore', food: 26, water: 7, seconds: 60 },
  leaves: { name: 'Tender leaves', diet: 'herbivore', food: 22, water: 6, seconds: 75 },
  meat: { name: 'Dried meat', diet: 'carnivore', food: 48, water: 0, seconds: 150 },
  fish: { name: 'River fish', diet: 'carnivore', food: 36, water: 9, seconds: 120, fish: true },
}
export const access = { food: 1.65, drink: 1.5, water: 45, action: 1.1 }
type Kind = keyof typeof foods
export type Position = { x: number; y: number; z: number }
export type Source = Position & { id: string; kind: Kind }
export type Supplies = {
  hunt: import('./hunt').Hunt
  checkpoint: string
  until: Record<string, number>
}
export type Camp = {
  id: string
  name: string
  x: number
  z: number
  spawn: { x: number; z: number }
}
export const camps: Camp[] = [
  { id: 'clearing', name: 'Adventurer’s Clearing', ...fire, spawn: survival.checkpoint },
]
for (const site of sites) {
  if (
    ![
      'waystones',
      'grove',
      'blossom',
      'veilwater',
      'reed',
      'throne',
      'lantern-fen',
      'court',
      'rootway',
      'tidewatch',
    ].includes(site.id)
  )
    continue
  const outer = site.kind === 'tunnel' || site.kind === 'perch'
  const x = site.x + (site.id === 'tidewatch' ? 15 : outer ? 12 : 4),
    z = site.z + (outer ? 0 : site.kind === 'stones' || site.kind === 'garden' ? -2 : 3)
  camps.push({ id: site.id, name: site.name, x, z, spawn: { x: x - 2, z } })
}
export function campAt(p: Position, s: Surface) {
  return camps.find(
    (c) =>
      Math.hypot(p.x - c.x, p.z - c.z) <= survival.restRadius &&
      Math.abs(p.y - s.ground(c.x, c.z)) < 1.15,
  )
}
export function canEat(kind: Kind, form: Species) {
  const profile = species[form].adaptation,
    f = foods[kind]
  return profile.diet === f.diet && (!f.fish || !!profile.eatsFish)
}
export function harvest(v: Vitals, form: Species, node: Source, ledger: Supplies, now: number) {
  const f = foods[node.kind]
  if (!canEat(node.kind, form))
    return { ok: false, text: species[form].name + ' cannot eat ' + f.name.toLowerCase() }
  if (ledger.until[node.id] > now)
    return {
      ok: false,
      text: 'Replenishes in ' + Math.ceil((ledger.until[node.id] - now) / 1000) + ' s',
    }
  const result = nourish(v, f.name, f.food, f.water)
  if (result.ok) ledger.until[node.id] = now + f.seconds * 1000
  return result
}
export function nourish(v: Vitals, name: string, satiety: number, hydration: number) {
  const food = Math.min(maximum.satiety - v.satiety, satiety),
    water = Math.min(maximum.hydration - v.hydration, hydration)
  if (food < 1 && water < 1) return { ok: false, text: 'Already full' }
  v.satiety += food
  v.hydration += water
  const gains = [name]
  if (Math.round(food)) gains.push('+' + Math.round(food) + ' satiety')
  if (Math.round(water)) gains.push('+' + Math.round(water) + ' water')
  return { ok: true, text: gains.join(' · ') }
}
export function sources(cell: Point, size: number, seed: number, s: Surface) {
  const nodes: Source[] = []
  const add = (id: string, kind: Kind, x: number, z: number) => {
    const [i, j] = chunkAt([x, z], size)
    if (i !== cell[0] || j !== cell[1]) return
    const y = s.ground(x, z)
    if (y > s.water(x, z) + 0.08) nodes.push({ id, kind, x, z, y })
  }
  for (const c of camps) {
    const base = 'camp/' + c.id + '/'
    if (c.id === 'clearing') {
      add(base + 'bread', 'bread', 1.25, 14.65)
      add(base + 'meat', 'meat', 3.25, 15.25)
      add(base + 'clover', 'clover', -1.6, 13.8)
    } else {
      add(base + 'bread', 'bread', c.x + 0.95, c.z + 0.9)
      add(base + 'meat', 'meat', c.x - 0.95, c.z + 0.9)
      add(base + 'clover', 'clover', c.x - 1.3, c.z - 1.25)
    }
  }
  add('valley/apple', 'fruit', -2.7, 8)
  add('valley/berry', 'berries', -6.4, 11)
  add('valley/grass', 'grass', -3.8, 17)
  add('valley/leaf', 'leaves', -18, 9)
  add('valley/fish', 'fish', 2.3, -6)
  const random = randomStream(seedFor(seed, 'forage-v1', cell))
  for (let i = 0; i < 22; i++) {
    const x = (cell[0] + 0.02 + 0.96 * random()) * size,
      z = (cell[1] + 0.02 + 0.96 * random()) * size
    const roll = random()
    if (
      Math.max(Math.abs(x), Math.abs(z)) < 74 ||
      outside(x, z) ||
      road(x, z) < 2 ||
      sites.some((site) => Math.hypot(x - site.x, z - site.z) < 21)
    )
      continue
    const y = s.ground(x, z),
      water = s.water(x, z)
    if (
      y < water + 0.12 ||
      Math.abs(s.ground(x + 1, z) - y) > 0.36 ||
      Math.abs(s.ground(x, z + 1) - y) > 0.36
    )
      continue
    const c = climateAt(x, z, y)
    const forest = Math.max(wood(x, z), c.forest, forestWeight(x, z))
    const kind =
      !tidalInlet(x, z) && y - water < 0.95
        ? 'fish'
        : c.upland > 0.65
          ? 'grass'
          : forest > 0.42
            ? roll < 0.45
              ? 'leaves'
              : 'berries'
            : roll < 0.34
              ? 'clover'
              : roll < 0.7
                ? 'grass'
                : 'fruit'
    add('wild/' + cell.join(',') + '/' + i, kind, x, z)
  }
  return nodes
}
export type Clear = (a: Position, b: Position) => boolean
export function waterAccess(p: Position, s: Surface, grounded: boolean, clear: Clear) {
  if (!grounded || Math.abs(p.y - s.ground(p.x, p.z)) > 0.42 || s.water(p.x, p.z) - p.y > 0.5)
    return
  for (const d of [0, access.drink / 2, access.drink]) {
    for (let i = 0; i < (d ? 12 : 1); i++) {
      const x = p.x + d * Math.sin((i * Math.PI) / 6),
        z = p.z + d * Math.cos((i * Math.PI) / 6),
        y = s.water(x, z)
      if (!Number.isFinite(y) || Math.abs(y - p.y) > 0.72 || y - s.ground(x, z) < 0.03) continue
      if (!clear(p, { x, y, z })) continue
      return tidalInlet(x, z) ? 'salt' : 'fresh'
    }
  }
}
export function drink(v: Vitals, water: ReturnType<typeof waterAccess>) {
  if (water !== 'fresh')
    return {
      ok: false,
      text: water === 'salt' ? 'Saltwater · Find fresh water' : 'Stand on a safe freshwater bank',
    }
  const gain = Math.min(maximum.hydration - v.hydration, access.water)
  if (gain < 1) return { ok: false, text: 'Already hydrated' }
  v.hydration += gain
  return { ok: true, text: 'Fresh water · +' + Math.round(gain) + ' hydration' }
}

export function nearbyFood(
  field: Map<string, Source[]>,
  pos: Position,
  form: Species,
  clear: Clear,
) {
  let choice: Source | undefined,
    score = Infinity
  for (const batch of field.values())
    for (const node of batch) {
      const distance = Math.hypot(pos.x - node.x, pos.z - node.z)
      if (distance > access.food || Math.abs(pos.y - node.y) > 0.85) continue
      const rank = distance + (canEat(node.kind, form) ? 0 : access.food)
      if (rank < score && clear(pos, node)) {
        score = rank
        choice = node
      }
    }
  return choice
}
