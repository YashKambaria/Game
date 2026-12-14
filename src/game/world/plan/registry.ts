import { approaches } from './frontiers.ts'
import { sites } from '../basin/routes.ts'
import {
  fire,
  locations,
  opportunities,
  region,
  arch,
  shrineSite,
  spire,
  valleyRadius,
} from '../region.ts'
import { inside, seedFor, square, targets, type Point } from './coordinates.ts'
import { lands, worldSeed } from './geography.ts'
import type { Region, World, Subregion, Landmark } from './model.ts'

const bounds = square([0, 0], targets.world)
const oceanSeed = seedFor(worldSeed, 'endless')
const [west, north, east, south] = bounds
// The ocean is the complement of land within the envelope. Resolve it last.
const ocean: Region = {
  id: 'deep',
  continent: 'endless',
  name: 'Pelagic Waters',
  seed: seedFor(oceanSeed, 'deep'),
  status: 'planned',
  biome: 'ocean',
  elevation: [-1200, 0],
  temperature: 12,
  moisture: 1,
  anchor: [-8500, 4700],
  bounds,
  polygon: [
    [west, north],
    [east, north],
    [east, south],
    [west, south],
  ],
}
const regions: Region[] = [...lands.flatMap((l) => l.regions), ocean].map((r) =>
  r.id === 'heartlands' || approaches.some((a) => a.region === r.id)
    ? { ...r, status: 'partial' }
    : r,
)
const passes = approaches.map((p) => subregion(p.id, p.name, p.region, [p.x, p.z], 100, 'existing'))
function subregion(
  id: string,
  name: string,
  parent: string,
  at: Point,
  width: number,
  status: Subregion['status'] = 'planned',
): Subregion {
  const owner = regions.find((r) => r.id === parent)!
  return {
    id,
    name,
    region: parent,
    bounds: square(at, width),
    status,
    seed: seedFor(owner.seed, id),
  }
}
export const valley = subregion(
  'emerald',
  region,
  'heartlands',
  [0, 0],
  2 * valleyRadius,
  'existing',
)
export const basin = subregion(
  'basin',
  'Verdant Basin',
  'heartlands',
  [0, 0],
  targets.expansion,
  'existing',
)
const existing = { subregion: valley.id, status: 'existing' } as const
const landmarks: Landmark[] = [
  ...sites.map(
    ({ id, name, x, z, r, kind }): Landmark => ({
      id,
      name,
      subregion: approaches.find((a) => a.x === x && a.z === z)?.id ?? basin.id,
      point: [x, z],
      radius: r,
      status: 'existing',
      required: kind === 'perch' ? 'flight' : kind === 'tunnel' ? 'small-body' : undefined,
    }),
  ),
  ...locations.map(
    ({ id, name, x, z, r }): Landmark => ({ ...existing, id, name, point: [x, z], radius: r }),
  ),
  ...Object.entries(opportunities).map(
    ([id, p]): Landmark => ({
      ...existing,
      id,
      name: p.hint,
      point: [p.x, p.z],
      required: p.required,
    }),
  ),
  { ...existing, id: 'campfire', name: 'Campfire', point: [fire.x, fire.z] },
  { ...existing, id: 'arch', name: 'Stone arch', point: [arch.x, arch.z] },
  { ...existing, id: 'shrine', name: 'Ancient shrine', point: [shrineSite.x, shrineSite.z] },
  { ...existing, id: 'sunspire', name: 'Sunspire', point: [spire.x, spire.z], required: 'flight' },
  {
    id: 'vent',
    name: 'Thermal vents',
    subregion: 'rift',
    point: ocean.anchor,
    status: 'planned',
    required: 'dive',
  },
]

export const world: World = {
  id: 'primal',
  seed: worldSeed,
  bounds,
  expansion: square([0, 0], targets.expansion),
  continents: [
    ...lands.map((l) => l.continent),
    {
      id: 'endless',
      name: 'Endless Ocean',
      kind: 'ocean',
      bounds,
      label: ocean.anchor,
      seed: oceanSeed,
      status: 'planned',
    },
  ],
  regions,
  landmarks,
  subregions: [
    valley,
    basin,
    ...passes,
    subregion('rift', 'Twilight Rift', 'deep', ocean.anchor, 900),
  ],
  connections: [
    ...lands.flatMap((l) => l.connections),
    { from: 'caldera', to: 'greenwood', kind: 'sea' },
    { from: 'fen', to: 'veil', kind: 'sea' },
    { from: 'strand', to: 'palm', kind: 'sea' },
    { from: 'palm', to: 'deep', kind: 'sea', required: 'dive' },
  ],
  features: lands.flatMap((l) => l.features),
}

export function regionAt(point: Point): Region | undefined {
  if (!inside(ocean.polygon, point)) return
  let owner: Region | undefined
  for (const candidate of regions) {
    if (candidate === ocean || (owner && candidate.id >= owner.id)) continue
    if (inside(candidate.polygon, point)) owner = candidate
  }
  return owner ?? ocean
}

// Geographic adjacency is independent of travel routes. Shared borders use matching endpoints.
export function adjacent(a: Region, b: Region) {
  if (a.id === b.id) return false
  const eq = (p: Point, q: Point) => p[0] === q[0] && p[1] === q[1]
  function borders(r: Region, p: Point, q: Point) {
    return r.polygon.some((v, j) => eq(v, q) && eq(r.polygon[(j + 1) % r.polygon.length], p))
  }
  if (a.biome === 'ocean' || b.biome === 'ocean') {
    const coast = a.biome === 'ocean' ? b : a
    return (
      coast.biome !== 'sky' &&
      coast.polygon.some(
        (p, i) =>
          !regions.some(
            (r) =>
              r.continent === coast.continent &&
              borders(r, p, coast.polygon[(i + 1) % coast.polygon.length]),
          ),
      )
    )
  }
  return (
    a.continent === b.continent &&
    a.polygon.some((p, i) => borders(b, p, a.polygon[(i + 1) % a.polygon.length]))
  )
}
