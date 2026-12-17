import { routes } from '../../adventures/routes.ts'
import { vaults } from './vaults.ts'
import { districts, hamlet, ruins, station } from './districts.ts'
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
  // Independent stream keeps existing nests, tree hulls and routes stable.
  const drifts = rng('drifts')
  const original = grass.length
  for (let k = 0; k < original; k += 5) {
    const x = west + grass[k],
      z = north + grass[k + 2]
    const cover = Math.sin(x * 0.18 + z * 0.24) + Math.sin(z * 0.47 - x * 0.13) + Math.cos(x * 0.44)
    grass[k + 3] *= 1.16 + 0.21 * cover
    if (cover < 0.15 || road(x, z) < 3.3) continue
    for (let i = 0; i < 4; i++) {
      const u = grass[k] + drifts() * 1.64 - 0.82,
        v = grass[k + 2] + drifts() * 1.64 - 0.82
      if (u < 0 || v < 0 || u >= size || v >= size || inPatch(west + u, north + v)) continue
      const y = sample(u / step, v / step)
      if (y > waterLevel(west + u, north + v))
        grass.push(u, y, v, 0.81 + drifts() * 1.32, drifts() * 6.28)
    }
  }
  const extra = rng('riparian'),
    supplies = rng('forage-v1')
  const lilies: number[] = [],
    logs: number[] = [],
    cliffs: number[] = [],
    herbs: number[] = [],
    dunes: number[] = []
  const reservations = Array.from({ length: 22 }, () => {
    const x = (0.02 + 0.96 * supplies()) * size,
      z = (0.02 + 0.96 * supplies()) * size
    supplies()
    return [x, z]
  })
  const clear = (u: number, v: number, r: number) => {
    if (
      Math.min(u, v, size - u, size - v) < r ||
      reservations.some(([x, z]) => (x - u) ** 2 + (z - v) ** 2 < (r + 2) ** 2)
    )
      return false
    if (
      road(u + west, v + north) < r + 4 ||
      sites.some((p) => Math.hypot(p.x - u - west, p.z - v - north) < r + 24)
    )
      return false
    for (const list of [pines, oaks, rocks, cliffs, logs])
      for (let k = 0; k < list.length; k += 5)
        if ((list[k] - u) ** 2 + (list[k + 2] - v) ** 2 < (r + list[k + 3]) ** 2) return false
    return true
  }
  for (let i = 0; i < 1450; i++) {
    const u = extra() * (size - 0.01),
      v = extra() * (size - 0.01),
      x = west + u,
      z = north + v
    if (inPatch(x, z)) continue
    const y = sample(u / step, v / step),
      level = waterLevel(x, z),
      bank = y - level
    const patch = Math.sin(0.17 * x + 0.23 * z) + Math.cos(z * 0.35 - x * 0.08)
    if (x > 970 && bank < -0.08 && bank > -2.7 && patch > -0.35) {
      lilies.push(u, level + 0.038, v, 0.72 + extra(), extra() * 6.28)
    } else if (z > 1240 && bank > 1.1 && bank < 7 && patch > 0.32 && road(x, z) > 2.7) {
      dunes.push(u, y, v, 0.83 + extra(), extra() * 6.28)
    } else if (bank > 0.68 && patch > 0.55 && y < 89 && road(x, z) > 2.5) {
      herbs.push(u, y, v, 0.48 + extra() * 0.8, extra() * 6.28)
    }
    if (i >= 115) continue
    if (x < -1180 && logs.length < 30 && bank > 0.64 && clear(u, v, 2.4)) {
      const a = extra() * 6.28
      const diff = (t: number) =>
        sample((u + t * Math.cos(a)) / step, (v - t * Math.sin(a)) / step) - y
      if (Math.max(Math.abs(diff(1.8)), Math.abs(diff(-1.8))) < 0.15) logs.push(u, y, v, 1, a)
    }
    // Break the beach into headlands with sandy gaps. Keep the tidal path clear.
    if (
      z > 1450 &&
      bank > -3 &&
      bank < 6 &&
      Math.sin(x * 0.057 + z * 0.011) > 0.36 &&
      cliffs.length < 55
    ) {
      const r = 2.1 + extra() * 3.4
      if (clear(u, v, r * 1.2)) cliffs.push(u, y - 0.3, v, r, extra() * 6.28)
    }
  }
  // Cull after sampling so reserved ground doesn't re-roll the rest of the cell.
  for (const v of [...vaults, ...routes]) {
    const route = 'steps' in v
    if (v.x < west || v.x >= west + size || v.z < north || v.z >= north + size) continue
    for (const list of [
      pines,
      oaks,
      rocks,
      logs,
      cliffs,
      herbs,
      grass,
      blooms,
      reeds,
      dunes,
      lilies,
    ]) {
      const solid = [pines, oaks, rocks, logs, cliffs].includes(list)
      for (let i = list.length - 5; i >= 0; i -= 5) {
        const margin = solid ? Math.max(3, list[i + 3] * 1.6) : 0
        if (
          Math.abs(west + list[i] - v.x) < (route ? 17 : 9) + margin &&
          Math.abs(north + list[i + 2] - v.z) < (route ? 46 : 14) + margin
        )
          list.splice(i, 5)
      }
    }
  }
  for (const d of districts) {
    if (d.x < west || d.x >= west + size || d.z < north || d.z >= north + size) continue
    for (const list of [
      pines,
      oaks,
      rocks,
      logs,
      cliffs,
      herbs,
      grass,
      blooms,
      reeds,
      dunes,
      lilies,
    ]) {
      const solid = [pines, oaks, rocks, logs, cliffs].includes(list)
      for (let i = list.length - 5; i >= 0; i -= 5) {
        const u = Math.abs(west + list[i] - d.x),
          v = north + list[i + 2] - d.z
        const margin = solid ? Math.max(3, list[i + 3] * 1.6) : 0
        if (
          (u < 15 + margin && v >= -13 - margin && v < 8 + margin) ||
          (u < 5 + margin && Math.abs(v) < (d === ruins ? 27 : 16) + margin)
        )
          list.splice(i, 5)
      }
    }
    // Frame each approach with trees and planted beds, leaving authored paths free.
    const garden = rng('courtyards')
    const trees =
      d === ruins
        ? [
            [-15, 4],
            [10, -4],
            [14, -9],
            [-9, -13],
            [12, 8],
            [-8, 10],
          ]
        : d === station
          ? [
              [-15, -10],
              [-6, 8],
              [9, 10],
              [13, 7],
              [6, -10],
              [-10, -11],
              [10, -13],
              [-13, 10],
            ]
          : [
              [-15, -3],
              [-15, 8],
              [-5, -10],
              [5, -11],
              [12, 2],
              [-12, 12],
            ]
    for (const [a, b] of trees) {
      const u = d.x - west + a,
        v = d.z - north + b
      oaks.push(
        u,
        sample(u / step, v / step),
        v,
        (d === station ? 1.27 : 0.85) + garden() * 0.38,
        garden() * 6.28,
      )
    }
    const beds =
      d === ruins
        ? [
            [4, 3],
            [-6, 4],
            [5, -1],
            [-4, -2],
            [1.96, -5],
            [-8, -5],
            [9, 3],
            [-3, 8],
            [2.8, 8],
            [5, 22],
            [-4, 22],
          ]
        : d === station
          ? [
              [7, 6],
              [-6, 6],
              [-6, -7],
              [7, -6],
              [2.8, -10],
              [-6, 4],
              [-11, -7],
              [9, 4],
              [3.7, 4.25],
            ]
          : [
              [-12, -2.5],
              [-8, -2.48],
              [-3, -4],
              [11, -3],
              [6, -3.45],
              [-2.42, 4],
              [-10, 8],
              [0.36, 4],
              [-4, 10],
              [6, 7],
              [-13, 2],
            ]
    for (const [a, b] of beds) {
      for (let i = 0; i < 31; i++) {
        const u = d.x - west + a + (garden() - 0.5) * 2.69,
          v = d.z - north + b + (garden() - 0.5) * 1.58
        if (d === hamlet && Math.hypot(west + u - d.x + 1, north + v - d.z - 4) < 1.42) continue
        const offset = north + v - d.z
        if (d === station && offset > (b > 0 ? 4.1 : -5.3)) continue
        if (d === hamlet && b < 0 && offset < (a < 0 ? -2.27 : -3.12)) continue
        const list = i < 8 ? herbs : i < 19 ? blooms : grass
        list.push(u, sample(u / step, v / step), v, 0.56 + 0.74 * garden(), garden() * 6.28)
      }
    }
  }
  const data = {
    lilies: new Float32Array(lilies),
    logs: new Float32Array(logs),
    cliffs: new Float32Array(cliffs),
    herbs: new Float32Array(herbs),
    dunes: new Float32Array(dunes),
    trees: new Float32Array(pines),
    oaks: new Float32Array(oaks),
    rocks: new Float32Array(rocks),
    grass: new Float32Array(grass),
    blooms: new Float32Array(blooms),
    reeds: new Float32Array(reeds),
  }
  return data
}

// Water follows the terrain triangles. Only the bed is solid.
export function channels(
  west: number,
  north: number,
  positions: Float32Array,
  indices: Uint32Array,
) {
  const depth = new Float32Array(positions.length / 3)
  const surface: number[] = []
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
  }
  return { water: new Float32Array(surface) }
}
