import { smooth } from '../../utils/math.ts'

export const region = 'Emerald Valley'
// Shared survey anchors. Discovery centres can differ from the structures they describe.
export const valleyRadius = 68
export const arch = { x: -8, z: -13 }
export const shrineSite = { x: -8, z: -18 }
export const spire = { x: -8, z: -24, y: 14 }
export const locations = [
  { id: 'clearing', name: 'Adventurer’s Clearing', x: 0, z: 14, r: 6.6 },
  { id: 'forest', name: 'Ancient Forest', x: -29, z: 6, r: 12 },
  { id: 'lake', name: 'Crystal Lake', x: 17, z: -7, r: 16.6 },
  { id: 'falls', name: 'Whispering Waterfall', x: 14, z: -26, r: 9.5 },
  { id: 'ruins', name: 'Ancient Ruins', x: -8, z: -15, r: 7.8 },
  { id: 'ridge', name: 'Mountain Ridge', x: 40, z: 11, r: 8 },
] as const
export type Location = (typeof locations)[number]
export const opportunities = {
  burrow: {
    x: -32,
    z: 2,
    required: 'small-body',
    hint: 'A burrow beneath the old roots',
    zone: 'forest',
  },
  roost: { x: 45, z: 3, required: 'flight', hint: 'A ring of stones above the valley', zone: 'ridge' },
  grotto: { x: 22, z: -17, required: 'dive', hint: 'A flooded passage under the basalt', zone: 'lake' },
  ledge: { x: 35, z: 3, required: 'climb', hint: 'Handholds in the western face', zone: 'ridge' },
  seal: {
    x: 9,
    z: -26.36,
    required: 'strength',
    hint: 'A boulder wedged in a cave mouth',
    zone: 'falls',
  },
  thicket: { x: -36, z: 12, required: 'squeeze', hint: 'A narrow gap in the thorns', zone: 'forest' },
} as const satisfies Record<
  string,
  { x: number; z: number; required: string; hint: string; zone: Location['id'] }
>
export const fire = { x: 2.72, z: 13.04 }
export const forestWeight = (x: number, z: number) => 1 - smooth(8, 21, Math.hypot(x + 29, z - 6))
export const riverX = (z: number) => 15 + 3.1 * Math.sin((z + 27) * 0.24) * smooth(0, 8, -27 - z)
export const riverY = (z: number) => 8.35 + Math.max(0, -27 - z) * 0.085
export const riverWidth = (z: number) => 2.26 + 0.29 * Math.cos(z * 0.72)
export const pondRadius = (x: number, z: number) =>
  Math.hypot((x - 17) / 15, (z + 10) / 18) +
  0.042 * Math.sin(z * 0.65 + x * 0.24) +
  0.025 * Math.cos(x * 0.94)
export function reserved(x: number, z: number) {
  return (
    (x > 1.9 && x < 7.6 && z > 9.4 && z < 15.5) ||
    (x > 4 && x < 26 && z < -22 && z > -32) ||
    (z < -26 && Math.abs(x - riverX(z)) < 3.7) ||
    Math.hypot(x + 8, z + 18) < 5 ||
    Object.values(opportunities).some((p) => Math.hypot(x - p.x, z - p.z) < 2.9)
  )
}
// Secondary trail network. Distance is measured to segments, so slopes and bends share one width.
const routes = [
  [
    [0, 18],
    [-6, 18],
    [-14, 15],
    [-18, 10],
    [-23, 9],
    [-29, 6],
    [-30, -1],
    [-25, -6],
    [-22, -15],
    [-15, -20],
    [-10, -20],
  ],
  [
    [-28, 7],
    [-32, 10],
    [-36, 12],
  ],
  [
    [0, 6],
    [6, 5],
    [12, 7],
    [18, 8],
    [25, 6],
    [31, 10],
    [34, 16],
    [39, 17],
    [41, 12],
    [40, 8],
  ],
  [
    [-9, -20],
    [-5, -24],
    [1, -25],
    [5, -23],
    [9, -24],
    [10, -26],
  ],
  [
    [27, 7],
    [32, 1],
    [33, -10],
    [31, -19],
    [25, -24],
    [21, -25],
  ],
]
const segments = routes.flatMap((points) =>
  points.slice(1).map(([x, z], i) => {
    const [u, v] = points[i],
      dx = x - u,
      dz = z - v
    return { u, v, dx, dz, inv: 1 / (dx * dx + dz * dz) }
  }),
)
export function sideTrail(x: number, z: number) {
  let best = 144
  for (const { u, v, dx, dz, inv } of segments) {
    const a = x - u,
      b = z - v
    const t = Math.max(0, Math.min(1, (a * dx + b * dz) * inv))
    best = Math.min(best, (a - t * dx) ** 2 + (b - t * dz) ** 2)
  }
  return Math.sqrt(best) * 1.27
}
