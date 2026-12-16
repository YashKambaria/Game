import { randomStream } from '../../utils/math'
import { forestWeight, reserved, pondRadius } from './region'
import { ground as placedHeight, originalGround as ground, pathDistance } from './terrain'
import { Shapes, type Point } from './shapes'

const { sin, cos, hypot, PI } = Math
const steepness = (x: number, z: number) =>
  hypot(ground(x + 0.5, z) - ground(x - 0.5, z), ground(x, z + 0.5) - ground(x, z - 0.5))
export { tree, shrub, tuft, flowers } from './plants'
export type Instance = { x: number; y: number; z: number; size: number; angle: number }
export const grove: Instance[][] = [[], [], [], []]
export const bushes: Instance[] = [],
  tufts: Instance[] = [],
  blooms: Instance[][] = [[], [], []]
const rand = randomStream(781)
function place(list: Instance[], x: number, z: number, size: number) {
  list.push({ x, y: placedHeight(x, z), z, size, angle: rand() * PI * 2 })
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
// Move only trees over the new through paths after the seeded spacing pass.
for (const group of grove)
  for (const t of group) {
    const mid = t.z > 24 ? 0 : t.z < -28 ? -8 : Infinity
    if (Math.abs(t.x - mid) < 3.2) {
      t.x = mid + Math.sign(t.x - mid) * 4.85
      t.y = placedHeight(t.x, t.z)
    }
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
    for (let j = 0; j < 8; j++) {
      const t = j / 8
      const tint = t < 0.3 ? '#246547' : t < 0.65 ? '#519544' : '#a3c643'
      s.tri(point(t, -0.012), point(t + 0.16), point(t, 0.012), tint)
      for (const k of [-1, 1])
        s.tri(point(t), point(t + 0.18, k * (0.116 - t * 0.086)), point(t + 0.11), tint)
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
