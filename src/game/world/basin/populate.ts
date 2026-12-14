import { climateAt } from '../plan/frontiers.ts'
import { randomStream } from '../../../utils/math.ts'
import { seedFor, type Point } from '../plan/coordinates.ts'
import { inset, inPatch, waterLevel } from './field.ts'
import { road, sites, wood } from './routes.ts'

export function populate(
  cell: Point,
  seed: number,
  size: number,
  n: number,
  positions: Float32Array,
  normals: Float32Array,
) {
  const west = cell[0] * size,
    north = cell[1] * size,
    stride = n + 1,
    step = size / n
  const pines: number[] = [],
    oaks: number[] = [],
    rocks: number[] = [],
    grass: number[] = [],
    blooms: number[] = [],
    reeds: number[] = []
  const rng = (layer: string) => randomStream(seedFor(seed, layer, cell))
  const rand = rng('canopy'),
    blade = rng('wildflowers')
  // Use the samples already computed by this worker, including the same diagonal.
  function sample(u: number, v: number) {
    const i = Math.floor(u),
      j = Math.floor(v),
      k = (j * stride + i) * 3 + 1
    const a = u - i,
      b = v - j,
      h = positions[k + 3],
      t = positions[k + 3 * stride]
    return a + b <= 1
      ? positions[k] * (1 - a - b) + h * a + t * b
      : h * (1 - b) + t * (1 - a) + positions[k + 3 * stride + 3] * (a + b - 1)
  }
  const rows = Math.round(size / 7)
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < rows; i++) {
      const u = ((i + 0.23 + 0.54 * rand()) * size) / rows,
        v = ((j + 0.23 + 0.54 * rand()) * size) / rows
      const x = u + west,
        z = v + north
      if (
        Math.max(Math.abs(x), Math.abs(z)) < inset + 3 ||
        road(x, z) < 4 ||
        (x > 140 && x < 223 && Math.abs(z - 30) < 6) ||
        sites.some((p) => Math.abs(p.x - x) < 20 && Math.abs(p.z - z) < 20)
      )
        continue
      const y = sample(u / step, v / step),
        ny = normals[(Math.floor(v / step) * stride + Math.floor(u / step)) * 3 + 1]
      if (y < waterLevel(x, z) + 0.35) continue
      const c = climateAt(x, z, y)
      const forest =
          Math.max(wood(x, z) * (1 - 0.8 * c.coast), c.forest * c.moisture, 0.19 * c.marsh) *
          (1 - 0.6 * c.upland),
        cliffs = ny < 0.82 || y > 80
      if (rand() < (cliffs ? 0.27 : y > 40 ? 0.099 : 0.019)) {
        const scale = (cliffs ? 3.4 : 1.24) * (0.55 + rand() ** 2 * 1.3)
        if (road(x, z) > scale + 2) rocks.push(u, y, v, scale, rand() * 6.28)
      } else if (
        !cliffs &&
        rand() < 0.035 + forest * 0.81 + 0.053 * Math.cos(0.063 * x + 0.084 * z)
      ) {
        const oak =
          rand() < 0.6 - 0.5 * c.upland + 0.29 * c.marsh + 0.24 * c.coast - 0.29 * c.forest
        const scale = (oak ? 0.96 : 1.17) * (0.82 + 0.75 * rand())
        ;(oak ? oaks : pines).push(u, y, v, scale, rand() * 6.28)
      }
    }
  // Progressive density uses a shuffled prefix, independent of traversal order.
  for (const list of [oaks, pines]) {
    for (let i = list.length / 5 - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      for (let k = 0; k < 5; k++) {
        const a = i * 5 + k,
          b = j * 5 + k,
          t = list[a]
        list[a] = list[b]
        list[b] = t
      }
    }
  }
  for (let i = 0; i < 5700; i++) {
    const u = blade() * (size - 0.001),
      v = blade() * (size - 0.001),
      x = u + west,
      z = v + north
    if (inPatch(x, z) || road(x, z) < 1.95) continue
    const y = sample(u / step, v / step),
      depth = waterLevel(x, z) - y
    if (depth > -0.69 - (x > 980 ? 1.2 : 0) && depth < 0.28) {
      reeds.push(u, y, v, 0.8 + blade(), blade() * 6.28)
      continue
    }
    if (
      (z > 1180 && y < 6 + 2 * Math.sin(x * 0.071)) ||
      depth > 0 ||
      y > 78 ||
      normals[(Math.floor(v / step) * stride + Math.floor(u / step)) * 3 + 1] < 0.78
    )
      continue
    const flower = blade() < 0.093 && Math.sin(x * 0.27) + Math.cos(z * 0.32) > 0.69
    const list = flower ? blooms : grass
    list.push(u, y, v, 0.68 + blade() * 1.05, blade() * 6.28)
  }
  const data = {
    trees: new Float32Array(pines),
    oaks: new Float32Array(oaks),
    rocks: new Float32Array(rocks),
    grass: new Float32Array(grass),
    blooms: new Float32Array(blooms),
    reeds: new Float32Array(reeds),
  }
  return data
}

// Clip the wading fence to the same pair of triangles as the visible bed.
export function channels(
  west: number,
  north: number,
  positions: Float32Array,
  indices: Uint32Array,
) {
  const depth = new Float32Array(positions.length / 3)
  const surface: number[] = [],
    fence: number[] = []
  for (let i = 0; i < depth.length; i++) {
    const x = west + positions[i * 3],
      z = north + positions[i * 3 + 2]
    depth[i] = Math.max(-100, waterLevel(x, z) - positions[i * 3 + 1])
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    if (Math.max(depth[a], depth[b], depth[c]) <= 0) continue
    for (const j of [a, b, c])
      surface.push(
        positions[j * 3],
        positions[j * 3 + 1] + depth[j],
        positions[j * 3 + 2],
        depth[j],
      )
    if (
      Math.min(depth[a], depth[b], depth[c]) > 0.47 ||
      Math.max(depth[a], depth[b], depth[c]) <= 0.47
    )
      continue
    const edge = (p: number, q: number) => {
      const t = (0.47 - depth[p]) / (depth[q] - depth[p])
      const coord = (k: number) => positions[3 * p + k] * (1 - t) + positions[3 * q + k] * t
      return [coord(0), coord(1), coord(2)]
    }
    const inside = depth[a] > 0.47
    const [p, q, r] =
      inside === depth[b] > 0.47 ? [c, a, b] : inside === depth[c] > 0.47 ? [b, c, a] : [a, b, c]
    const [x, y, z] = edge(p, q),
      [u, v, w] = edge(p, r)
    fence.push(x, y - 2, z, u, v - 2, w, x, y + 5, z, x, y + 5, z, u, v - 2, w, u, v + 5, w)
  }
  return { water: new Float32Array(surface), fence: new Float32Array(fence) }
}
