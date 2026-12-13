import * as T from 'three'
import type { Shapes, Point } from './shapes'
import { opportunities } from './region'
import { ground } from './terrain'

const stone = '#5c6b70',
  rim = '#b1ab89',
  gold = '#f2b854',
  bark = '#633b32',
  leaf = '#64963d'
const box = new T.BoxGeometry()
export const spire = { x: -8, z: -24, y: 14 }
export const den = opportunities.burrow
export function inDen(x: number, z: number) {
  return Math.abs(x - den.x) < 2.45 && z > -4.2 && z < 3.28
}

// The covered room and entrance use the same triangles in the static mesh and renderer.
export function hollow(s: Shapes) {
  const y = 2.4
  const slab = (x: number, h: number, z: number, w: number, t: number, d: number, color: string) =>
    s.add(box, [den.x + x, y + h, z], [w, t, d], color)
  for (const side of [-1, 1]) {
    slab(side * 1.64, 0.25, 1.81, 2.72, 2.8, 2.68, bark)
    slab(side * 2.68, 0.36, -1.73, 0.7, 3.2, 4.7, stone)
    for (let i = 0; i < 6; i++) {
      const x = den.x + side * (0.93 + i * 0.35)
      s.clump([x, y + 0.17, 3.05], [0.61, 1.02 + i * 0.096, 0.52], i % 2 ? stone : '#825d42', 1)
      s.branch([x, y - 0.12, 3.63], [x + side * 0.28, y + 1.5, 2.44], 0.12, 0.25, bark)
      s.clump([x, y + 1.24, 3.02], [0.62, 0.45, 0.71], leaf)
    }
    for (let i = 0; i < 5; i++) {
      const z = -3.4 + i * 0.8
      s.clump([den.x + side * 2.35, 2.92, z], [0.48, 1.22, 0.59], i % 2 ? stone : '#404359', 1)
    }
  }
  slab(0, 1.27, 1.83, 0.57, 0.92, 2.7, bark)
  slab(0, 0.2, -4.32, 6.06, 3.5, 0.62, stone)
  slab(0, 1.97, -1.74, 6.04, 0.48, 4.66, stone)
  for (let i = 0; i < 9; i++) {
    const t = (i * Math.PI) / 4
    s.clump(
      [den.x + 1.65 * Math.cos(t), 4.52, -0.55 + 1.64 * Math.sin(t)],
      [1.59, 0.98, 1.87],
      i % 2 ? leaf : '#537339',
      1,
    )
  }
  // An ancient hollow stump and a fan of twisting roots above the door.
  for (let i = 0; i < 11; i++) {
    const a = (i * 2 * Math.PI) / 11
    const p = (r: number, h: number): Point => [den.x + r * Math.cos(a), h, -0.45 + r * Math.sin(a)]
    s.branch(
      p(1.22, 4.6),
      p(0.88, 6.45 + 0.59 * Math.cos(4 * a)),
      0.49,
      0.28,
      i % 2 ? bark : '#92603b',
    )
  }
  for (let i = 0; i < 5; i++)
    s.clump([den.x - 0.74 + i * 0.37, 3.49, 3.13], [0.37, 0.22, 0.28], leaf)
}

export function highTemple(s: Shapes) {
  const { x, y, z } = spire
  const column = (lo: number, hi: number, r: number, end: number, c: string) =>
    s.branch([x, lo, z], [x, hi, z], r, end, c, 10)
  column(-1, y - 1, 2.62, 2.12, stone)
  column(y - 2, y - 0.55, 2.22, 3.66, rim)
  column(y - 0.68, y - 0.39, 3.72, 3.72, gold)
  column(y - 0.4, y, 3.8, 3.8, stone)
  column(y, y + 0.045, 2.96, 2.96, rim)
  for (const side of [-1, 1]) {
    const u = x + side * 2.61
    s.branch([u, y, z], [u, y + 2.7, z], 0.37, 0.28, stone)
    s.branch([u, y + 2.48, z], [u, y + 2.78, z], 0.48, 0.45, gold)
    s.add(new T.OctahedronGeometry(), [u, y + 3.26, z], [0.39, 0.68, 0.39], '#63e6d9')
    for (let j = 0; j < 4; j++)
      s.add(box, [u, y - 1 - j * 1.35, z + 1], [0.58, 1.5, 0.55], j % 2 ? stone : rim)
  }
  const { roost } = opportunities
  const top = ground(roost.x, roost.z) + 9.24
  // A small golden nest, invisible from below the ridge.
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7
    s.add(
      box,
      [roost.x + 0.72 * Math.cos(a), top + 0.16, roost.z - 1.2 + 0.72 * Math.sin(a)],
      [0.16, 0.19, 0.59],
      i % 2 ? bark : gold,
      [0.18, -a, 0.12],
    )
  }
  for (const dx of [-0.3, 0, 0.32])
    s.clump(
      [roost.x + dx, top + 0.24, roost.z - 1.15 + dx * dx * 2],
      [0.17, 0.24, 0.17],
      '#9ffff1',
      1,
    )
}

export function jewels(s: Shapes) {
  // Non-solid fungus, jewel caps and flute-shaped crystals.
  for (let i = 0; i < 31; i++) {
    const a = 0.12 + i * 2.91,
      r = 1.1 + (i % 5) * 0.17
    const x = den.x + Math.sin(a) * r,
      z = -1.87 - Math.cos(a) * r
    if (z > -1.28 && Math.abs(x - den.x) < 0.85) continue
    const y = ground(x, z),
      h = 0.12 + 0.34 * Math.pow(Math.sin(i * 42), 4)
    s.branch([x, y, z], [x, y + h, z], h * 0.12, h * 0.065, '#f3dbad')
    s.clump([x, y + h, z], [h * 0.46, h * 0.22, h * 0.46], i % 2 ? '#82f7e0' : '#ee91f5', 1)
    s.clump([x, y + h * 1.2, z], [h * 0.18, h * 0.06, h * 0.18], '#fff6cf')
  }
  for (let j = -3; j <= 3; j++) {
    const x = den.x + j * 0.23,
      z = -3.19 + Math.abs(j) * 0.13
    s.add(
      new T.OctahedronGeometry(),
      [x, ground(x, z) + 0.55, z],
      [0.25, 1.42 - Math.abs(j) * 0.25, 0.29],
      j % 2 ? '#6ddff4' : '#92f3c5',
      [0.15, 0, -0.18 * j],
    )
  }
}
