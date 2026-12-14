import { footprint } from '../plan/frontiers.ts'
import type { Point } from '../plan/coordinates.ts'

export type View = { x: number; z: number; scale: number }
export function project(v: View, [x, z]: Point): Point {
  return [(x - v.x) * v.scale, (z - v.z) * v.scale]
}
export function unproject(v: View, [u, w]: Point): Point {
  return [v.x + u / v.scale, v.z + w / v.scale]
}
export function zoom(v: View, anchor: Point, scale: number) {
  const [x, z] = unproject(v, anchor)
  return { x: x - anchor[0] / scale, z: z - anchor[1] / scale, scale }
}
export function bearing(x: number, z: number, yaw: number, target: Point) {
  const dx = target[0] - x,
    dz = target[1] - z
  const angle = Math.atan2(dx, -dz) + yaw
  return { angle: Math.atan2(Math.sin(angle), Math.cos(angle)), distance: Math.hypot(dx, dz) }
}
export const cell = 6
// Align to global metres, including negative tiles. One bit per visited cell.
export const west = Math.floor(footprint[0] / cell) * cell,
  north = Math.floor(footprint[1] / cell) * cell
export const cols = Math.ceil((footprint[2] - west) / cell),
  rows = Math.ceil((footprint[3] - north) / cell)
export class Exploration {
  bits = new Uint8Array(Math.ceil((cols * rows) / 8))
  constructor(encoded?: string | null) {
    if (encoded) {
      const bytes = atob(encoded)
      if (bytes.length === this.bits.length)
        for (let i = 0; i < bytes.length; i++) this.bits[i] = bytes.charCodeAt(i)
    }
  }
  encode() {
    return btoa(String.fromCharCode(...this.bits))
  }
  has(k: number) {
    return !!(this.bits[k >> 3] & (1 << (k & 7)))
  }
  reveal(x: number, z: number, flying: boolean, mark: (i: number, j: number) => void) {
    const radius = flying ? 125 : 42
    const a = (x - west) / cell,
      b = (z - north) / cell,
      r = radius / cell
    let changed = false
    for (let j = Math.max(0, Math.floor(b - r)); j <= Math.min(rows - 1, b + r); j++)
      for (let i = Math.max(0, Math.floor(a - r)); i <= Math.min(cols - 1, a + r); i++) {
        const k = j * cols + i
        if (this.has(k) || (i + 0.5 - a) ** 2 + (j + 0.5 - b) ** 2 > r * r) continue
        this.bits[k >> 3] |= 1 << (k & 7)
        mark(i, j)
        changed = true
      }
    return changed
  }
}
