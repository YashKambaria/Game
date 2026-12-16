import { elevation, inPatch, paint } from '../basin/field.ts'
import { populate, channels } from '../basin/populate.ts'
import { chunkBounds, seedFor, type Point } from '../plan/coordinates.ts'
import { randomStream, smooth } from '../../../utils/math.ts'

export interface Recipe {
  size: number
  basin?: boolean
  seed: number
}
export interface Job extends Recipe {
  cell: Point
  ticket: number
}
export const resolution = 64
const stride = resolution + 1
export const idOf = ([i, j]: Point) => i + ',' + j
const { sin, cos } = Math

// Sample the same global function on both sides of every edge. The seed
// translates the continuous field, never the grid coordinates.
function field(x: number, z: number, seed: number) {
  const u = x + (seed % 131),
    v = z + (seed % 73)
  const ridge = sin(0.017 * u + 0.008 * v) * cos(0.012 * v - 0.009 * u)
  const rolling =
    6 * sin(u * 0.028 + sin(v * 0.019)) + 4 * cos(v * 0.032) + 2.2 * sin(0.044 * u + 0.039 * v)
  return (
    6 +
    rolling +
    27 * ridge * ridge +
    1.15 * cos(0.099 * u) * sin(0.081 * v) +
    0.32 * sin(0.146 * v + 0.176 * u)
  )
}

export function heightAt(x: number, z: number, { size, seed }: Recipe) {
  const step = size / resolution
  const i = Math.floor(x / step),
    j = Math.floor(z / step)
  const u = x / step - i,
    v = z / step - j
  const sample = (a: number, b: number) => Math.fround(field(a * step, b * step, seed))
  const b = sample(i + 1, j),
    c = sample(i, j + 1)
  return u + v <= 1
    ? sample(i, j) * (1 - u - v) + b * u + c * v
    : b * (1 - v) + c * (1 - u) + sample(i + 1, j + 1) * (u + v - 1)
}

// All detail levels keep every perimeter vertex. A centre fan connects
// coarse quads to the fine boundary without skirts or neighbour dependencies.
export function topology(step: 1 | 2 | 4 | 8) {
  const indices: number[] = []
  for (let j = 0; j < resolution; j += step)
    for (let i = 0; i < resolution; i += step) {
      const a = j * stride + i,
        b = a + step,
        c = a + stride * step,
        d = c + step
      if (step === 1 || (i > 0 && j > 0 && i + step < resolution && j + step < resolution)) {
        indices.push(a, c, b, b, c, d)
        continue
      }
      const center = (a + d) / 2
      function edge(start: number, end: number, outer: boolean) {
        const n = outer ? step : 1,
          delta = (end - start) / n
        for (let k = 0; k < n; k++) indices.push(center, start + delta * k, start + delta * (k + 1))
      }
      edge(a, c, i === 0)
      edge(c, d, j + step === resolution)
      edge(d, b, i + step === resolution)
      edge(b, a, j === 0)
    }
  return new Uint32Array(indices)
}

export interface Tile {
  positions: Float32Array
  normals: Float32Array
  colors: Float32Array
  trees: Float32Array
  grass: Float32Array
  oaks?: Float32Array
  rocks?: Float32Array
  lilies?: Float32Array
  logs?: Float32Array
  cliffs?: Float32Array
  herbs?: Float32Array
  dunes?: Float32Array
  reeds?: Float32Array
  blooms?: Float32Array
  water?: Float32Array
  fence?: Float32Array
  cut?: Uint32Array
}
const fine = topology(1)
export function cutout(west: number, north: number, size: number) {
  if (!inPatch(west + size / 2, north + size / 2)) return
  const cut: number[] = []
  for (let i = 0; i < fine.length; i += 6) {
    const x = west + (((fine[i] % stride) + 0.5) * size) / resolution
    const z = north + ((Math.floor(fine[i] / stride) + 0.5) * size) / resolution
    if (!inPatch(x, z)) for (let j = 0; j < 6; j++) cut.push(fine[i + j])
  }
  return new Uint32Array(cut)
}
export function generate(cell: Point, recipe: Recipe): Tile {
  const { size, seed } = recipe,
    step = size / resolution
  const [west, north] = chunkBounds(cell, size)
  const positions = new Float32Array(stride * stride * 3),
    normals = new Float32Array(positions.length),
    colors = new Float32Array(positions.length)
  const sample = recipe.basin ? elevation : field
  const pad = stride + 2,
    halo = new Float32Array(pad * pad)
  for (let j = 0; j < pad; j++)
    for (let i = 0; i < pad; i++)
      halo[j * pad + i] = sample(west + (i - 1) * step, north + (j - 1) * step, seed)
  for (let j = 0; j < stride; j++)
    for (let i = 0; i < stride; i++) {
      const k = (j * stride + i) * 3,
        p = (j + 1) * pad + i + 1
      const x = west + i * step,
        z = north + j * step,
        h = halo[p]
      positions[k] = i * step
      positions[k + 1] = h
      positions[k + 2] = j * step
      const dx = halo[p - 1] - halo[p + 1],
        dz = halo[p - pad] - halo[p + pad],
        len = Math.hypot(dx, 2 * step, dz)
      normals[k] = dx / len
      normals[k + 1] = (2 * step) / len
      normals[k + 2] = dz / len
      if (recipe.basin) {
        colors.set(paint(x, z, h, normals[k + 1]), k)
        continue
      }
      const stone = Math.max(smooth(22, 39, h), smooth(0.12, 0.27, 1 - normals[k + 1]))
      const sun = 0.5 + 0.28 * cos(x * 0.087 + z * 0.056) + 0.22 * sin(z * 0.132 - 0.05 * x)
      colors[k] = (0.135 + 0.25 * sun) * (1 - stone) + stone * 0.33
      colors[k + 1] = (0.3 + 0.27 * sun) * (1 - stone) + stone * 0.34
      colors[k + 2] = (0.083 + 0.041 * sun) * (1 - stone) + stone * 0.26
    }
  if (recipe.basin) {
    const cut = cutout(west, north, size)
    return {
      positions,
      normals,
      colors,
      ...(cut ? { cut } : {}),
      ...populate(cell, seed, size, resolution, positions, normals),
      ...channels(west, north, positions, cut ?? fine),
    }
  }
  // Stratified, half-open ownership. A minimum inset keeps neighbouring
  // tree colliders disjoint. Leave the axes open for repeatable traversal.
  const trees: number[] = [],
    grass: number[] = []
  const rand = randomStream(seedFor(seed, 'pines', cell))
  const n = Math.floor(size / 10)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.23 + 0.54 * rand()) * size) / n,
        v = ((j + 0.23 + 0.54 * rand()) * size) / n
      const x = west + u,
        z = north + v
      if (
        Math.min(Math.abs(x), Math.abs(z)) < 4 ||
        rand() > 0.39 + 0.24 * sin(x * 0.065) + 0.22 * cos(z * 0.086)
      )
        continue
      const y = heightAt(x, z, recipe)
      if (y < 29) trees.push(u, y, v, 0.72 + rand() * 0.79, rand() * 6.28)
    }
  // Draw-range LOD keeps a spatially mixed subset rather than just the first rows.
  for (let i = trees.length / 5 - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    for (let k = 0; k < 5; k++) {
      const a = i * 5 + k,
        b = j * 5 + k,
        t = trees[a]
      trees[a] = trees[b]
      trees[b] = t
    }
  }
  const blade = randomStream(seedFor(seed, 'grass', cell))
  for (let i = 0; i < 4200; i++) {
    // Keep roots half-open after Float32 rounding as well.
    const u = Math.min(blade(), 1 - 2 ** -24) * size,
      v = Math.min(blade(), 1 - 2 ** -24) * size,
      y = heightAt(west + u, north + v, recipe)
    if (y < 24) grass.push(u, y, v, 0.6 + blade() * 0.86, blade() * 6.28)
  }
  return {
    positions,
    normals,
    colors,
    trees: new Float32Array(trees),
    grass: new Float32Array(grass),
  }
}
