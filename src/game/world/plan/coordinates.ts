// World space is measured in metres. Grid addresses are signed X/Z indices.
export type Point = readonly [x: number, z: number]
export type Bounds = readonly [west: number, north: number, east: number, south: number]
export const targets = { world: 30000, continent: 8000, expansion: 2000, chunk: 128 } as const

export function square([x, z]: Point, width: number): Bounds {
  const r = width / 2
  return [x - r, z - r, x + r, z + r]
}

export function extent(points: readonly Point[]): Bounds {
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1])
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]
}

export function contains([w, n, e, s]: Bounds, [x, z]: Point) {
  return w <= x && x <= e && n <= z && z <= s
}

// Closed polygon, including shared edges. Resolve ties by stable ID when assigning ownership.
export function inside(polygon: readonly Point[], [x, z]: Point) {
  let result = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a, b] = polygon[j],
      [c, d] = polygon[i]
    if ((x - a) * (d - b) === (z - b) * (c - a) && (x - a) * (x - c) <= 0 && (z - b) * (z - d) <= 0)
      return true
    if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b)) result = !result
  }
  return result
}

function checkSize(size: number) {
  if (!Number.isSafeInteger(size) || size <= 0)
    throw new RangeError('Expected a positive whole metre chunk width')
}

// Half-open cells. The origin is the north-west corner of chunk (0,0).
export function chunkAt([x, z]: Point, size: number = targets.chunk): Point {
  checkSize(size)
  if (!Number.isFinite(x) || !Number.isFinite(z)) throw new RangeError('Invalid world position')
  return [Math.floor(x / size) || 0, Math.floor(z / size) || 0]
}

export function chunkBounds([i, j]: Point, size: number = targets.chunk): Bounds {
  checkSize(size)
  if (!Number.isSafeInteger(i) || !Number.isSafeInteger(j))
    throw new RangeError('Invalid chunk address')
  return [i * size, j * size, (i + 1) * size, (j + 1) * size]
}

// FNV-1a over stable keys. Never consume a shared random stream in load order.
export function seedFor(seed: number, id: string, cell?: Point) {
  let h = 2166136261
  const key = JSON.stringify([seed, id, cell])
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619)
  return h >>> 0
}
