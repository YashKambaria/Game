import { reserved } from './region'
import * as T from 'three'
import { randomStream } from '../../utils/math'
import { arch, ground, pathDistance } from './terrain'
import { Shapes, type Point } from './shapes'
const { sin, cos, hypot, PI } = Math

export function rocks(
  scree: Shapes,
  replace: (x: number, z: number, transform: T.Matrix4) => boolean,
) {
  const visible = new Shapes()
  const scatter = randomStream(573)
  const s = new Shapes(),
    rand = randomStream(763)
  function rock(x: number, z: number, size: number) {
    const color = ['#787973', '#85877a', '#909186', '#757c79', '#9a9886'][Math.floor(rand() * 5)]
    // Always consume the seeded samples so the rest of the valley stays unchanged.
    const height = size * (0.6 + rand() * 0.74)
    const rotation: Point = [rand() * 0.48, rand() * 6, rand() * 0.4]
    if (Math.abs(x + 32) < 3 + size && z > -4.5 - size && z < 3.6 + size) return
    if ((z > 23 && Math.abs(x) < size + 2.4) || (z < -28 && Math.abs(x + 8) < size + 2.4)) return
    // Small shale chips live in the gravel batch only, outside the solid mesh.
    if (scree && size > 0.65)
      for (let i = 0; i < 13; i++) {
        const a = rotation[1] + i * 2.4,
          d = size * (0.76 + 0.61 * scatter())
        const u = x + cos(a) * d,
          v = z + sin(a) * d,
          r = 0.04 + 0.22 * scatter() ** 2
        if (pathDistance(u, v) < 1.12 || reserved(u, v)) continue
        scree.clump(
          [u, ground(u, v), v],
          [r, r * 0.53, r * 0.72],
          i % 3 ? '#777675' : '#868759',
          0,
          [0.18, a, 0.23],
        )
      }
    const origin: Point = [x, ground(x, z) + size * 0.11, z],
      scale: Point = [size, height, size * 0.87]
    s.clump(origin, scale, color, 0, rotation)
    const transform = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(...rotation))
      .scale(new T.Vector3(...scale))
      .setPosition(...origin)
    if (!replace(x, z, transform)) visible.clump(origin, scale, color, 0, rotation)
  }
  for (const [x, z, w] of [
    [-4, 9, 1.33],
    [4.6, 9, 0.92],
    [3.8, 7, 0.64],
    [-4.5, 2, 1.22],
    [5.5, -6, 1.5],
    [-12.2, -8, 1.44],
    [-3, -14, 1.45],
    [-4, 17, 0.93],
  ]) {
    rock(x, z, w)
    rock(x + w, z + 0.36, w * 0.54)
  }
  for (let i = 0; i < 325; i++) {
    const x = rand() * 110 - 55,
      z = rand() * 110 - 55
    const size = 0.36 + rand() ** 3 * 2.4
    if (
      reserved(x, z) ||
      ground(x, z) < -0.85 ||
      hypot(x, z - 11) < 11 ||
      pathDistance(x, z) < size + 1.7 ||
      hypot(x + 8, z + 13) < 6
    )
      continue
    rock(x, z, size)
    if (pathDistance(x + size, z - 0.4) > 1.65 + size * 0.7) rock(x + size, z - 0.4, size * 0.52)
  }
  return { collision: s.geometry(), visible: visible.geometry() }
}
export function pebbles(s = new Shapes()) {
  const rand = randomStream(74)
  for (let i = 0; i < 7800; i++) {
    const x = rand() * 50 - 25,
      z = rand() * 70 - 35
    const d = pathDistance(x, z)
    if (d > 2.2 && rand() < 0.95) continue
    const size = 0.026 + rand() ** 3 * (d < 0.92 ? 0.068 : 0.16)
    s.clump(
      [x, ground(x, z), z],
      [size, size * 0.33, size * 0.67],
      d < 1.24 ? (rand() < 0.5 ? '#c79555' : '#ffdf99') : '#a69b76',
      0,
      [0, rand() * 3, 0.08],
    )
  }
  return s.geometry()
}
export const base = ground(arch.x, arch.z)
export function ruins(column: (matrix: T.Matrix4, broken: boolean) => void) {
  const s = new Shapes(),
    rand = randomStream(12)
  const block = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    angle = 0,
  ) => {
    s.add(new T.BoxGeometry(), [x + arch.x, y + base, z + arch.z], [w, h, d], color, [0, 0, angle])
  }
  const dark = '#495a56',
    mid = '#768580',
    pale = '#a4aba0',
    moss = '#7d9f40'
  for (const sign of [-1, 1]) {
    const x = sign * 2.33
    block(x, -0.76, 0, 1.62, 2.5, 1.72, dark)
    block(x, 0.54, 0, 1.85, 0.32, 1.94, pale)
    block(x, 2.17, 0, 1.21, 3.02, 1.26, mid)
    block(x, 2.26, 0.64, 0.71, 2.47, 0.1, dark)
    for (let k = 0; k < 3; k++) block(x, 1.68 + 0.59 * k, 0.72, 0.32, 0.32, 0.09, '#79fce4', PI / 4)
    block(x, 3.76, 0, 1.64, 0.34, 1.58, pale)
    block(x, 4.01, 0, 1.5, 0.17, 1.44, dark)
    for (let k = 0; k < 3; k++) {
      const dz = rand() * 4 + 1,
        dx = sign * (4 + k * 1.23)
      const h = rand() * 1.74 + 1.1
      block(dx, h * 0.5 - 2, dz, 1.05, h + 2, 1.08, mid, sign * 0.14)
      column(
        new T.Matrix4()
          .makeRotationZ(sign * 0.14)
          .setPosition(arch.x + dx, base + h - 1, arch.z + dz),
        k === 1,
      )
      block(dx, h - 1, dz, 1.24, 0.24, 1.32, pale, sign * 0.14)
    }
  }
  for (let i = 0; i < 11; i++) {
    const a = ((i + 0.5) * PI) / 11,
      key = i === 5
    const pos: Point = [arch.x + cos(a) * 2.34, base + 4.1 + sin(a) * 2.34, arch.z]
    s.add(
      new T.BoxGeometry(),
      pos,
      [key ? 1.82 : 1.25, 0.83, key ? 1.93 : 1.31],
      key ? dark : i % 2 ? mid : pale,
      [0, 0, a],
    )
    if (i > 1 && i < 10 && i !== 5)
      s.clump([pos[0] + 0.51 * cos(a), pos[1] + 0.54 * sin(a), pos[2]], [0.7, 0.36, 0.81], moss)
  }
  block(0, 6.46, 1, 0.61, 0.61, 0.12, '#79fce4', PI / 4)
  return s.geometry()
}
