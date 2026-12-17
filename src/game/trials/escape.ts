import type { Point } from '../world/plan/coordinates.ts'

// Arc-length samples share one centreline between the terrain paint, pursuit
// and navigation. Bend the trail away from the lake and the steep outer rim.
const bends: Point[] = [
  [-37, 35],
  [-37, 22],
  [-38, 6],
  [-43, -7],
  [-39, -21],
  [-34, -32],
  [-24, -38],
  [-17, -31],
  [-22, -17],
  [-19, -7],
  [-25, 5],
  [-20, 17],
  [-26, 30],
  [-21, 42],
  [-9, 46],
  [1, 40],
  [7, 29],
  [0, 19],
  [-5, 8],
  [-2, -4],
  [-4, -15],
  [0, -25],
  [-5, -34],
  [-5, -44],
]
function sample(i: number, t: number): Point {
  const a = bends[Math.max(0, i - 1)],
    b = bends[i],
    c = bends[i + 1],
    d = bends[Math.min(i + 2, bends.length - 1)]
  function axis(k: number) {
    const v = (c[k] - a[k]) / 2,
      w = (d[k] - b[k]) / 2,
      delta = c[k] - b[k]
    return b[k] + t * (v + t * (3 * delta - 2 * v - w + t * (v + w - 2 * delta)))
  }
  return [axis(0), axis(1)]
}
function trace() {
  const path = [bends[0]]
  for (let i = 0; i < bends.length - 1; i++)
    for (let j = 1; j <= 120; j++) {
      const p = sample(i, j / 120),
        last = path[path.length - 1]
      const distance = Math.hypot(p[0] - last[0], p[1] - last[1])
      if (distance >= 0.5)
        path.push([
          last[0] + ((p[0] - last[0]) * 0.5) / distance,
          last[1] + ((p[1] - last[1]) * 0.5) / distance,
        ])
    }
  return path
}
const path = trace()
export const length = (path.length - 1) / 2
export const reveal = 22
export const logs = [34, 73, 112, 158, 201, 248]
export const narrows = [51, 95, 139, 183, 225, 265]
export function lane(m: number, side = 0): Point {
  const n = Math.max(0, Math.min(path.length - 1, m * 2))
  const i = Math.min(path.length - 2, Math.floor(n)),
    [x, z] = path[i]
  const dx = path[i + 1][0] - x,
    dz = path[i + 1][1] - z
  return [x + dx * (n - i) - dz * 2 * side, z + dz * (n - i) + dx * 2 * side]
}
export function project(x: number, z: number) {
  let at = 0,
    best = Infinity
  for (let i = 0; i < path.length; i++) {
    const d = (x - path[i][0]) ** 2 + (z - path[i][1]) ** 2
    if (d < best) {
      best = d
      at = i / 2
    }
  }
  return { at, distance: Math.sqrt(best) }
}
export function sheltered(x: number, z: number) {
  const [u, v] = lane(length)
  return Math.abs(x - u) < 0.76 && z < v + 1.05 && z > v - 1.7
}
export function hint(m: number) {
  if (logs.some((l) => m >= l - 8 && m < l)) return 'Space · Jump the log'
  if (m > length - 10) return 'Run under the roots'
  if (narrows.some((n) => m >= n - 7 && m < n)) return 'Slip between the roots'
  return m < reveal ? 'WASD · Follow the gold arrows' : 'Shift · Sprint in bursts'
}
