import * as T from 'three'
import { randomStream } from '../../utils/math'
import { forestWeight, reserved, pondRadius } from './region'
import { ground, pathDistance, steepness } from './terrain'
import { Shapes, type Point } from './shapes'

const { sin, cos, hypot, PI } = Math
export function tree(kind: number, distant = false) {
  const s = new Shapes(),
    rand = randomStream(44 + kind)
  const bark = '#684432'
  if (kind < 2) {
    s.branch([0, -0.7, 0], [0, 6.8, 0], 0.24, 0.065, bark)
    for (let j = 0; j < (distant ? 0 : 6); j++) {
      const a = j * 2.4
      s.branch(
        [0, 2.14 + j * 0.47, 0],
        [cos(a) * 1.3, 1.64 + j * 0.49, sin(a) * 1.3],
        0.09,
        0.02,
        bark,
        5,
      )
    }
    const colors = kind
      ? ['#164c46', '#166056', '#26735a', '#3a9164', '#65ac65']
      : ['#194941', '#225e49', '#337653', '#478a51', '#70a751']
    for (let l = 0; l < 5; l++) {
      const y = 1.55 + l * 1.05,
        r = 1.76 - l * 0.25
      const tip: Point = [0.12 * rand(), y + 2.34 - l * 0.19, 0]
      const ring: Point[] = Array.from({ length: 16 }, (_, i) => {
        const a = (i * PI) / 8 + l
        const w = r * (i % 2 ? 0.75 : 1) * (0.9 + 0.2 * rand())
        return [cos(a) * w, y + rand() * 0.35 + (i % 2) * 0.22, sin(a) * w]
      })
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length]
        s.tri(p, tip, q, new T.Color(colors[l]).multiplyScalar(0.85 + rand() * 0.34))
        s.tri(p, q, [0, y - 0.05, 0], colors[0])
      })
    }
  } else {
    s.branch([0, -0.8, 0], [0.05, 2.1, 0], 0.52, 0.34, bark, 9)
    s.branch([0.05, 2, 0], [-0.36, 5.5, 0], 0.35, 0.15, bark)
    const colors =
      kind === 2
        ? ['#367937', '#5d9e37', '#88b739', '#b1d74a']
        : ['#c3651e', '#eb8b1c', '#ffb626', '#ffda48']
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        r = i < 6 ? 1.65 + rand() * 0.6 : 0.58
      const x = cos(a) * r,
        z = sin(a) * r,
        y = 4.1 + i * 0.35 + rand() * 0.42
      const elbow: Point = [x * 0.65, y - 1.52, z * 0.65]
      s.branch([0, 1.55 + i * 0.36, 0], elbow, 0.22, 0.15, bark)
      s.branch(elbow, [x, y, z], 0.16, 0.08, bark)
      s.branch([0, 0.6, 0], [cos(a), -0.18, sin(a)], 0.24, 0.055, bark)
      s.clump([x, y, z], [1.97, 1.42, 1.77], colors[i < 4 ? 1 : 2], 1, [0.1, a, 0.1])
      for (let j = 0; j < 11; j++) {
        const h = rand() * 1.82 - 0.87,
          v = a + j * 2.4,
          w = 0.52 + rand() * 0.74
        const rot: Point = [rand(), v, rand()]
        if (distant && j > 1) continue
        s.clump(
          [x + cos(v) * 1.56, y + h, z + sin(v) * 1.54],
          [w, w * 0.8, w],
          colors[Math.min(3, Math.floor((h + 0.9) * 1.5) + Number(i > 4))],
          0,
          rot,
        )
      }
    }
  }
  return s.geometry()
}
export function shrub() {
  const s = new Shapes(),
    rand = randomStream(23)
  for (let i = 0; i < 13; i++) {
    const w = rand() * 0.5 + 0.32,
      x = sin(i * 2.4) * rand() * 0.9,
      z = cos(i * 2.4) * rand() * 0.9
    s.clump(
      [x, 0.68 - hypot(x, z) * 0.47, z],
      [w, w * 0.87, w * 0.89],
      ['#326e35', '#549534', '#81b635'][i % 3],
    )
  }
  return s.geometry()
}
export function tuft() {
  const s = new Shapes(),
    rand = randomStream(8)
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4,
      r = rand() * 0.26,
      x = cos(a) * r,
      z = sin(a) * r,
      w = 0.022 + rand() * 0.025
    const h = 0.12 + rand() * 0.22 - r * 0.3
    s.tri(
      [x + sin(a) * w, -0.045, z - cos(a) * w],
      [x + cos(a) * 0.12, h, z + sin(a) * 0.12],
      [x - sin(a) * w, -0.045, z + cos(a) * w],
      ['#90bd37', '#bcd94d', '#6fa134', '#d8e968'][i % 4],
    )
  }
  return s.geometry()
}
export function flowers(color: string) {
  const s = new Shapes(),
    rand = randomStream(4)
  for (let i = 0; i < 5; i++) {
    const x = cos(i * 2.4) * 0.32,
      z = sin(i * 2.4) * 0.32,
      h = rand() * 0.26 + 0.19
    s.tri([x - 0.021, -0.04, z], [x + 0.03, h, z], [x + 0.024, -0.04, z], '#537e2c')
    s.clump([x + 0.03, h, z], [0.084, 0.062, 0.079], color, 0, [i, 0, i])
    s.clump([x + 0.03, h + 0.037, z], [0.043, 0.036, 0.044], '#ffbd24')
  }
  return s.geometry()
}
export type Instance = { x: number; y: number; z: number; size: number; angle: number }
export const grove: Instance[][] = [[], [], [], []]
export const bushes: Instance[] = [],
  tufts: Instance[] = [],
  blooms: Instance[][] = [[], [], []]
const rand = randomStream(781)
function place(list: Instance[], x: number, z: number, size: number) {
  list.push({ x, y: ground(x, z), z, size, angle: rand() * PI * 2 })
}
const landmarks = [
  [-7.96, 10.2, 1.09, 2],
  [8.18, 8.65, 1.09, 3],
  [-10, 5, 1.48, 1],
  [-9, 2, 1.07, 0],
  [-13.45, -9, 0.95, 2],
  [-16, -13, 1.33, 1],
  [-15, -16, 1.64, 0],
  [-19, -11, 1.18, 3],
  [1, -15, 0.8, 1],
  [0.2, -18, 1.06, 0],
  [3, -20, 0.7, 1],
  [13, 10, 1.5, 0],
  [6, 21, 1, 2],
  [-7, 22, 1.2, 3],
  [-5, 26, 1.46, 0],
  [20, -31, 0.87, 3],
]
landmarks.forEach(([x, z, h, k]) => place(grove[k], x, z, h))
for (let i = 0; i < 1250; i++) {
  const x = rand() * 122 - 61,
    z = rand() * 122 - 61
  if (
    reserved(x, z) ||
    steepness(x, z) > 0.72 ||
    hypot(x, z) > 61 ||
    ground(x, z) < 0.24 ||
    pathDistance(x, z) < 2.9 ||
    (z > -22 && z < 25 && x > -13 && x < 12) ||
    hypot(x + 8, z + 13) < 7
  )
    continue
  if (
    grove.some((list) =>
      list.some((t) => hypot(x - t.x, z - t.z) < 3.55 - forestWeight(x, z) * 0.8),
    )
  )
    continue
  if (z < -22 && z > -41 && Math.abs(x) < 11 && rand() < 0.82) continue
  const k = rand() < 0.84 - 0.55 * forestWeight(x, z) ? Number(rand() < 0.5) : rand() < 0.76 ? 2 : 3
  place(grove[k], x, z, (0.63 + rand() * 0.9) * (z < -21 ? 0.77 : 1))
}
// Keep the uphill side of the ridge path clear even below overhanging crowns.
grove.forEach((items, i) => {
  grove[i] = items.filter((t) => t.x < 22 || pathDistance(t.x, t.z) > 4.9)
})
for (let i = 0; i < 580; i++) {
  const x = rand() * 100 - 50,
    z = rand() * 100 - 50
  if (!reserved(x, z) && steepness(x, z) < 0.8 && ground(x, z) > -0.34 && pathDistance(x, z) > 2.36)
    place(bushes, x, z, 0.44 + rand() * 0.94)
}
for (const bush of bushes) {
  bush.size *= hypot(bush.x, bush.z - 14) < 7 ? 0.36 : 0.78
}
for (let i = 0; i < 58000; i++) {
  const w = i < 26000 ? 90 : 42
  const x = (rand() - 0.5) * w,
    z = (rand() - 0.5) * w + (w === 42 ? 6 : 0)
  const y = ground(x, z)
  if (
    reserved(x, z) ||
    steepness(x, z) > 0.79 ||
    y < -0.24 ||
    pathDistance(x, z) < 1 + rand() * 0.76 ||
    hypot(x + 8, z + 13) < 2.4
  )
    continue
  const patch = 0.5 + 0.25 * sin(x * 1.51 + z * 0.46) + 0.25 * cos(z * 1.37)
  if (patch > rand() * 0.8) place(tufts, x, z, 0.45 + rand() * 0.86 + patch * 0.28)
  if (rand() < 0.048 && patch > 0.55)
    place(
      blooms[sin(x * 0.94 + z * 0.42) > 0.4 ? 0 : cos(z * 1.23) > 0.14 ? 1 : 2],
      x,
      z,
      0.55 + rand() * 0.85,
    )
}

// Keep culling granular for the densest vegetation without one draw per tuft.
export const grassTiles: Instance[][] = Array.from({ length: 16 }, () => [])
for (const blade of tufts) {
  const u = Math.floor((blade.x + 45) / 22.5),
    v = Math.floor((blade.z + 45) / 22.5)
  grassTiles[u + 4 * v].push(blade)
}

function fern() {
  const s = new Shapes()
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      h = 0.37 + 0.1 * sin(i)
    const point = (t: number, w = 0): Point => [
      0.61 * t * cos(a) + w * sin(a),
      h * sin(t * 2.3),
      0.61 * t * sin(a) - w * cos(a),
    ]
    for (let j = 0; j < 5; j++) {
      const t = j / 5
      for (const k of [-1, 1])
        s.tri(
          point(t),
          point(t + 0.29, k * (0.13 - t * 0.08)),
          point(t + 0.22),
          j < 2 ? '#38824b' : '#8abe3c',
        )
    }
  }
  return s.geometry()
}
function fungi() {
  const s = new Shapes()
  for (let i = 0; i < 3; i++) {
    const h = 0.34 - 0.066 * i,
      x = i * 0.19,
      z = sin(4 * i) * 0.18
    s.branch([x, -0.06, z], [x, h, z], 0.059, 0.035, '#ffdfa5')
    s.clump([x, h, z], [h * 0.59, h * 0.34, h * 0.59], i === 1 ? '#fc8225' : '#df3922', 1)
    for (let k = 0; k < 4; k++)
      s.clump(
        [x + cos(k * 2) * h * 0.34, h * 1.24, z + sin(k * 2) * h * 0.34],
        [0.026, 0.023, 0.026],
        '#fff7c1',
      )
  }
  return s.geometry()
}
function reeds() {
  const s = new Shapes()
  for (let i = 0; i < 9; i++) {
    const x = sin(i * 2.4) * 0.24,
      z = cos(i * 2.4) * 0.24,
      h = 0.76 + 0.22 * sin(i * 4)
    s.tri([x - 0.042, -0.08, z], [x * 1.55, h, z * 1.55], [x + 0.042, -0.08, z], '#689239')
    if (i % 3 === 1)
      s.branch(
        [x * 1.5, h - 0.14, z * 1.5],
        [x * 1.65, h + 0.12, z * 1.65],
        0.041,
        0.036,
        '#8b5229',
      )
  }
  return s.geometry()
}
function twig() {
  const s = new Shapes()
  s.branch([-0.38, 0, 0], [0.4, 0.04, 0.09], 0.055, 0.024, '#663b23')
  s.branch([0, 0.03, 0.04], [0.18, 0.12, -0.19], 0.03, 0.012, '#75442f')
  return s.geometry()
}
export const undergrowth = [fern, fungi, reeds, twig].map((build) => ({
  build,
  items: [] as Instance[],
}))
const [fronds, caps, rushes, branches] = undergrowth
for (let i = 0; i < 4600; i++) {
  const x = rand() * 94 - 47,
    z = rand() * 80 - 40,
    forest = forestWeight(x, z)
  if (reserved(x, z) || pathDistance(x, z) < 1.25 || steepness(x, z) > 0.65) continue
  const shore = pondRadius(x, z)
  if (shore > 0.84 && shore < 1.09 && !(x > 11 && x < 17 && z > 2)) {
    place(rushes.items, x, z, 0.72 + rand() * 0.62)
    continue
  }
  if (ground(x, z) < -0.3 || rand() > 0.081 + 0.87 * forest) continue
  const r = rand()
  place((r < 0.23 ? caps : r < 0.83 ? fronds : branches).items, x, z, 0.73 + rand() * 0.79)
}

// Prune intrusions after seeded generation so new interiors do not move the forest.
for (const [k, list] of grove.entries())
  grove[k] = list.filter(
    (p) => Math.hypot(p.x + 32, p.z + 0.5) > 5.25 && Math.hypot(p.x + 8, p.z + 24) > 4.6,
  )
for (const list of [bushes, ...blooms, ...grassTiles]) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]
    if (Math.abs(p.x + 32) < 2.9 && p.z > -4.5 && p.z < 3.8) list.splice(i, 1)
  }
}
