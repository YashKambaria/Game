import { hollow, highTemple } from './secrets'
import * as T from 'three'
import { Shapes, type Point } from './shapes'
import { fire, opportunities, shrineSite } from './region'
import { ground } from './terrain'
import { randomStream } from '../../utils/math'
const { sin, cos, PI } = Math
const wood = '#754427',
  timber = '#b87838',
  brass = '#ebb856',
  slate = '#53616a',
  moss = '#79a439'
const cube = new T.BoxGeometry()
function camp(s: Shapes) {
  const a = -0.55
  const at = (x: number, y: number, z: number): Point => [
    4.61 + x * cos(a) + z * sin(a),
    1.87 + y,
    11.45 - x * sin(a) + z * cos(a),
  ]
  const fabric = (x: number, z: number) => at(x, 2.16 - 1.47 * Math.abs(x), z)
  for (const sign of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const z = -1.6 + k * 0.53
      const c = k === 0 || k === 5 ? '#c54a26' : k % 2 ? '#e79138' : '#f1a942'
      const p = fabric(sign * 1.52, z),
        q = fabric(sign * 1.52, z + 0.54),
        r = fabric(0, z),
        t = fabric(0, z + 0.54)
      s.tri(p, r, t, c)
      s.tri(p, t, q, c)
    }
    s.branch(at(sign * 1.55, -0.2, 1.61), at(-sign * 0.18, 2.45, 1.61), 0.067, 0.054, wood)
    s.branch(at(sign * 1.48, 0.1, 1.56), at(sign * 2.05, -0.06, 1.93), 0.022, 0.022, brass)
    s.branch(at(sign * 2.05, -0.31, 1.93), at(sign * 2.05, 0.18, 1.93), 0.063, 0.052, wood)
    s.tri(at(sign * 0.81, 0, 1.6), at(sign * 1.52, 0, 1.6), at(0, 2.17, 1.6), '#ffe19c')
  }
  s.tri(at(-1.5, 0, -1.6), at(0, 2.16, -1.6), at(1.5, 0, -1.6), '#90371d')
  s.branch(at(0, 2.18, -1.8), at(0, 2.18, 1.82), 0.06, 0.06, wood)
  s.add(cube, at(0, 0.075, 0.1), [1.32, 0.12, 2.5], '#88372a', [0, a, 0])
  s.branch(at(-0.56, 0.24, -0.83), at(0.56, 0.24, -0.83), 0.18, 0.18, '#a0956b', 10)
  for (const [x, z, w] of [
    [6.25, 13.39, 0.87],
    [5.98, 14.32, 0.61],
    [2.85, 10.5, 0.75],
  ]) {
    const h = ground(x, z) + w * 0.41
    s.add(cube, [x, h, z], [w, w, w], timber)
    for (const side of [-1, 1]) {
      for (const k of [-1, 1]) {
        s.add(
          cube,
          [x + side * w * 0.43, h + k * w * 0.43, z],
          [w * 0.13, w * 0.13, w * 1.05],
          wood,
        )
        s.add(cube, [x + side * w * 0.43, h, z + k * w * 0.49], [w * 0.13, w, 0.08], wood)
        s.add(cube, [x, h + side * w * 0.43, z + k * w * 0.49], [w, 0.12, 0.08], wood)
      }
      s.add(cube, [x, h, z + side * w * 0.52], [w * 1.17, 0.09, 0.05], '#915321', [0, 0, PI / 4])
    }
    s.clump([x, h + w * 0.66, z], [0.24, 0.21, 0.24], '#cdc291', 1)
    s.branch([x, h + w * 0.8, z], [x, h + w * 0.99, z], 0.046, 0.1, '#967342')
  }
  const { x, z } = fire,
    y = ground(x, z)
  for (let i = 0; i < 11; i++) {
    const t = (i * PI * 2) / 11
    s.clump(
      [x + cos(t) * 0.64, y + 0.07, z + sin(t) * 0.64],
      [0.23, 0.16, 0.22],
      i % 2 ? slate : '#898680',
      0,
      [0, t, 0],
    )
    if (i % 3 === 0)
      s.branch(
        [x + cos(t) * 0.5, y + 0.085, z + sin(t) * 0.5],
        [x, y + 0.38, z],
        0.079,
        0.097,
        wood,
      )
  }
  // A cloth trail marker beside the tent.
  const post = at(1.71, 0, 0.2)
  s.branch([post[0], 1, post[2]], [post[0], 4.75, post[2]], 0.061, 0.045, wood)
  for (let i = 0; i < 3; i++) {
    const p = (k: number, h: number): Point => [
      post[0] - 0.37 * k,
      4.6 - h - 0.07 * sin(k * 2),
      post[2] + 0.19 * sin(k),
    ]
    s.tri(p(i, 0), p(i, 0.58 - i * 0.17), p(i + 1, 0), '#dc3b23')
    s.tri(p(i + 1, 0), p(i, 0.58 - i * 0.17), p(i + 1, 0.58 - (i + 1) * 0.17), '#ff632f')
  }
}
function shrine(s: Shapes) {
  const { x, z } = shrineSite
  const y = ground(x, z)
  for (let j = 0; j < 4; j++)
    s.branch(
      [x, y - 0.4 + j * 0.31, z],
      [x, y - 0.07 + j * 0.31, z],
      2.15 - j * 0.37,
      2.14 - j * 0.37,
      j % 2 ? slate : '#929a8a',
      10,
    )
  for (let j = 0; j < 12; j++) {
    const t = (j * PI) / 6
    s.add(
      cube,
      [x + 1.39 * cos(t), y + 2.15 + 1.39 * sin(t), z],
      [0.79, 0.45, 0.52],
      j % 3 ? '#718881' : slate,
      [0, 0, t + PI / 2],
    )
    s.add(
      cube,
      [x + 1.39 * cos(t), y + 2.15 + 1.39 * sin(t), z + 0.27],
      [0.18, 0.18, 0.05],
      brass,
      [0, 0, t + PI / 4],
    )
  }
  s.add(new T.OctahedronGeometry(), [x, y + 1.5, z], [0.44, 0.96, 0.44], '#264f51')
  for (const side of [-1, 1])
    for (let j = 0; j < 5; j++) {
      const u = x + side * (3.5 + 0.09 * j),
        v = z + 2 - j * 1.53,
        h = ground(u, v)
      const tiers = 1 + ((j + 1) % 3)
      for (let k = 0; k < tiers; k++)
        s.add(cube, [u, h - 0.24 + k * 0.66, v], [0.91, 0.65, 1.5], k % 2 ? slate : '#8b958b', [
          0.04 * j,
          0,
          0.04,
        ])
      s.clump([u, h - 0.16 + (tiers - 1) * 0.66, v], [0.65, 0.45, 0.89], moss)
    }
}
function cliffs(s: Shapes) {
  const rand = randomStream(97)
  // Paired basalt walls leave an opening for the spillway and a recessed grotto to the west.
  for (let i = -9; i <= 9; i++) {
    const x = 15 + i * 1.24,
      z = -28 + rand() * 0.75
    if (Math.abs(i) < 2 || (x > 7.5 && x < 10.5)) continue
    const h = 10.6 - Math.abs(i) * 0.73 + rand() * 2.2
    s.branch([x, -1.7, z], [x + 0.36 * rand(), h, z], 1.76, 1.22, i % 2 ? '#586876' : '#697675', 7)
    s.clump([x, h, z], [1.45, 0.48, 1.5], moss, 1)
    for (let j = 0; j < 3; j++) {
      const v = z + 1.25 + rand() * 0.55
      const top = h * (0.26 + 0.55 * rand())
      const u = x + rand() * 1.5 - 0.7
      if (Math.abs(u - 15) > 3.8 && Math.abs(u - 9) > 2) {
        s.branch([u, -1.5, v], [u + 0.21, top, v], 0.92, 0.56, j % 2 ? '#697475' : '#515e69', 6)
        s.clump([u + 0.21, top, v], [0.66, 0.22, 0.73], moss)
      }
    }
    if (i % 2 === 0) s.clump([x, 0.26, z + 1.18], [1.47, 1.7, 1.26], slate)
  }
  const { seal, ledge, roost, grotto, thicket } = opportunities
  s.clump([seal.x, 4.94, seal.z - 0.47], [3.25, 1.94, 2.5], slate, 1)
  s.clump([seal.x, 1.03, seal.z], [1.64, 1.85, 1.29], '#36434a', 1)
  s.clump([seal.x, 1.75, seal.z - 0.27], [2.38, 2.68, 1.06], '#172939', 1)
  for (const k of [-1, 1])
    s.branch(
      [seal.x + k * 1.98, -1, seal.z + 0.18],
      [seal.x + k * 1.68, 4.4, seal.z],
      1,
      0.74,
      slate,
    )
  s.clump([seal.x, 5.97, seal.z - 0.58], [2.91, 1.24, 2.19], moss)
  for (const p of [ledge, roost]) {
    const h = ground(p.x, p.z) + 9
    s.branch([p.x, 0, p.z], [p.x, h, p.z], 3.64, 3.1, slate, 8)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4,
        x = p.x + 2.97 * cos(a),
        z = p.z + 2.97 * sin(a)
      s.branch([x, 0, z], [x, h - 0.56 - rand() * 2, z], 1.34, 1.28, i % 2 ? '#737d76' : '#877f71')
      s.branch(
        [p.x + 2 * cos(a), h, p.z + 2 * sin(a)],
        [p.x + 2 * cos(a), h + 1.4, p.z + 2 * sin(a)],
        0.47,
        0.35,
        '#93917d',
      )
    }
    s.branch([p.x, h - 0.02, p.z], [p.x, h + 0.24, p.z], 3.25, 3.2, moss, 8)
    for (let j = 0; j < 5; j++)
      s.clump([p.x, h - 1 - j * 1.32, p.z + 3.25], [1, 0.31, 0.71], '#b09165')
  }
  for (const [p, r] of [
    [grotto, 2.7],
    [thicket, 0.28],
  ] as const) {
    const y = ground(p.x, p.z)
    for (let i = 0; i <= 8; i++) {
      const t = (i * PI) / 8
      s.clump(
        [p.x + cos(t) * (r + 0.57), y + sin(t) * (r + 0.48), p.z],
        [0.75, 0.61, 0.96],
        p === thicket ? '#275737' : i % 2 ? slate : moss,
        1,
      )
    }
    if (p !== grotto) s.clump([p.x, y + 0.24, p.z - 1.44], [1.85, 1.28, 1.33], moss, 1)
  }
}
export function landmarks(log: (a: Point, b: Point) => void) {
  const s = new Shapes()
  camp(s)
  shrine(s)
  cliffs(s)
  hollow(s)
  highTemple(s)
  const visible = s.geometry()
  for (const [x, z, u, v] of [
    [-26, 4, -22, 2],
    [-32, 7, -35, 4],
    [-20, 13, -23, 15],
    [-38, -3, -35, -2],
  ]) {
    const a: Point = [x, ground(x, z) + 0.37, z],
      b: Point = [u, ground(u, v) + 0.37, v]
    log(a, b)
    s.branch(a, b, 0.49, 0.41, wood, 10)
    s.branch(b, [u + 0.04 * (u - x), b[1], v + 0.04 * (v - z)], 0.37, 0.36, '#dbac68', 10)
    s.branch(a, [x - 0.62, a[1] + 0.84, z + 0.5], 0.17, 0.087, wood)
    s.clump([x, a[1] + 0.37, z], [0.68, 0.21, 0.49], moss)
  }
  return { visible, collision: s.geometry() }
}
