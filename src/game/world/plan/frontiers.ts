import { inside, extent, type Point } from './coordinates.ts'
import { lands } from './geography.ts'
import { smooth, clamp } from '../../../utils/math.ts'

// Clockwise collision outline in metres. Retain the basin walls between passes.
export const perimeter: Point[] = [
  [-997, -997],
  [997, -997],
  [997, 192],
  [1664, 192],
  [1664, 576],
  [997, 576],
  [997, 997],
  [0, 997],
  [0, 1664],
  [-384, 1664],
  [-384, 997],
  [-997, 997],
  [-997, 704],
  [-1792, 704],
  [-1792, 320],
  [-997, 320],
]
export const footprint = extent(perimeter)
export const approaches = [
  { id: 'rain-pass', name: 'Rainwood Approach', region: 'greenwood', x: -1650, z: 510 },
  { id: 'fen-pass', name: 'Silverfen Approach', region: 'fen', x: 1550, z: 320 },
  { id: 'strand-pass', name: 'Strand Approach', region: 'strand', x: -200, z: 1550 },
] as const

// Distance to the union of the original square and three trail corridors.
export function outside(x: number, z: number) {
  return Math.max(
    0,
    Math.min(
      Math.max(Math.abs(x), Math.abs(z)) - 997,
      Math.max(-1792 - x, x, 320 - z, z - 704),
      Math.max(-x, x - 1664, 192 - z, z - 576),
      Math.max(-384 - x, x, -z, z - 1664),
    ),
  )
}
const land = lands.find((l) => l.continent.id === 'aetheria')!
const home = land.regions.find((r) => r.id === 'heartlands')!
const links = approaches.map(({ region }) => {
  const target = land.regions.find((r) => r.id === region)!
  if (
    !land.connections.some(
      (c) => [c.from, c.to].includes(home.id) && [c.from, c.to].includes(region),
    )
  )
    throw Error('Missing route to ' + region)
  // Only shared atlas edges participate. Polygon membership resolves the side at bends.
  const edges = target.polygon.flatMap(([x, z], i) => {
    const [u, v] = target.polygon[(i + 1) % target.polygon.length]
    if (
      !home.polygon.some(
        ([a, b], j) =>
          a === u &&
          b === v &&
          home.polygon[(j + 1) % home.polygon.length][0] === x &&
          home.polygon[(j + 1) % home.polygon.length][1] === z,
      )
    )
      return []
    const dx = u - x,
      dz = v - z
    return [{ x, z, dx, dz, inv: 1 / (dx * dx + dz * dz) }]
  })
  return { target, edges }
})
export function climateAt(x: number, z: number, y: number) {
  let moisture = home.moisture,
    temperature = home.temperature,
    forest = 0,
    marsh = 0,
    coast = 0
  for (const { target, edges } of links) {
    const [w, n, e, s] = target.bounds
    if (x < w - 420 || x > e + 420 || z < n - 420 || z > s + 420) continue
    let nearest = Infinity
    for (const edge of edges) {
      const a = x - edge.x,
        b = z - edge.z
      const t = clamp((a * edge.dx + b * edge.dz) * edge.inv, 0, 1)
      const d = (a - t * edge.dx) ** 2 + (b - t * edge.dz) ** 2
      nearest = Math.min(nearest, d)
    }
    const t = smooth(-420, 130, (inside(target.polygon, [x, z]) ? 1 : -1) * Math.sqrt(nearest))
    moisture += (target.moisture - home.moisture) * t
    temperature += (target.temperature - home.temperature) * t
    if (target.biome === 'forest') forest = t
    if (target.biome === 'marsh') marsh = t
    if (target.biome === 'coast') coast = t
  }
  temperature -= Math.max(0, y) * 0.04
  const upland = smooth(28, home.elevation[1] * 0.65, y) * smooth(16, 12, temperature)
  return { forest, marsh, coast, moisture, temperature, upland }
}
