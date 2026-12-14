import type { Point } from '../plan/coordinates.ts'
import { smooth } from '../../../utils/math.ts'

// Silverflow follows the atlas from (-600,-1000) through (100,-500)
// to the lake at (300,0). Its lower reach exits towards Silverfen.
export function silverflow(z: number) {
  const center = z < -500 ? 100 + (z + 500) * 1.4 : 100 + (z + 500) * 0.4
  return center + Math.sin((z + 500) * 0.024) * 19 + Math.sin((z + 500) * 0.046) * 5
}
export const brook = (z: number) => 542 + 53 * Math.sin(z * 0.012) + 9 * Math.sin(z * 0.037)
export const outlet = (x: number) =>
  60 +
  (x - 500) * 0.63 -
  smooth(950, 1200, x) * (x - 950) * 0.49 +
  25 * Math.sin(x * 0.022) +
  6 * Math.sin(x * 0.062)
export const crossing = Math.round(silverflow(-320))
export const sites = [
  { id: 'waystones', name: 'Waystone Meadow', x: 0, z: 148, r: 15, kind: 'stones' },
  { id: 'court', name: 'Court of the Sun', x: -176, z: 368, r: 20, kind: 'temple' },
  { id: 'beacon', name: 'Westwatch', x: -722, z: 675, r: 17, kind: 'tower' },
  { id: 'blossom', name: 'The Honeyfields', x: 86, z: 794, r: 20, kind: 'garden' },
  { id: 'reed', name: 'Reedlight Sanctuary', x: 592, z: 590, r: 20, kind: 'temple' },
  {
    id: 'ferry',
    name: 'Sedge Crossing',
    x: 800,
    z: Math.round(outlet(800)),
    r: 17,
    kind: 'bridge',
  },
  { id: 'mere', name: 'Lake Mirrorglass', x: 150, z: 30, r: 25, kind: 'jetty' },
  {
    id: 'veilwater',
    name: 'Veilwater Cascades',
    x: Math.round(brook(-560)) - 24,
    z: -560,
    r: 23,
    kind: 'stones',
  },
  { id: 'spire', name: 'Crown of Winds', x: 771, z: -756, r: 12, kind: 'perch' },
  { id: 'span', name: 'Silverflow Arch', x: crossing, z: -320, r: 18, kind: 'arch' },
  { id: 'hollow', name: 'Amber Hollow', x: -182, z: -102, r: 8, kind: 'tunnel' },
  { id: 'grove', name: 'Elderwood Circle', x: -493, z: 83, r: 20, kind: 'garden' },
  { id: 'grot', name: 'Moonstone Cavern', x: -786, z: -269, r: 13, kind: 'cave' },
  { id: 'stormglass', name: 'Stormglass Aerie', x: -631, z: -763, r: 12, kind: 'perch' },
  { id: 'throne', name: 'The Lost Colonnade', x: -205, z: -488, r: 18, kind: 'temple' },
  {
    id: 'fallwatch',
    name: 'Ravensong Falls',
    x: Math.round(silverflow(-555)) - 27,
    z: -555,
    r: 21,
    kind: 'tower',
  },
  { id: 'haven', name: 'Haven of Stars', x: 818, z: -121, r: 12, kind: 'cave' },
  { id: 'rootway', name: 'Alder Rootway', x: -1650, z: 510, r: 10, kind: 'tunnel' },
  { id: 'lantern-fen', name: 'Lantern Fen', x: 1550, z: 320, r: 18, kind: 'tower' },
  { id: 'tidewatch', name: 'Tidewatch Roost', x: -200, z: 1550, r: 12, kind: 'perch' },
] as const
export type Site = (typeof sites)[number]
export const paths: Point[][] = [
  [
    [-545, 550],
    [-800, 478],
    [-1050, 540],
    [-1360, 530],
    [-1650, 530],
    [-1650, 490],
    [-1710, 436],
  ],
  [
    [800, 145],
    [966, 232],
    [1140, 286],
    [1380, 320],
    [1500, 320],
    [1550, 336],
    [1610, 362],
  ],
  [
    [-8, 680],
    [-108, 915],
    [-168, 1070],
    [-180, 1190],
    [-180, 1550],
    [-137, 1605],
  ],
  [
    [1550, 336],
    [1550, 320],
  ],
  [
    [0, 32],
    [0, 148],
    [-66, 258],
    [-176, 368],
    [-362, 419],
    [-545, 550],
    [-722, 675],
  ],
  [
    [0, 148],
    [74, 209],
    [160, 263],
    [270, 283],
    [445, 382],
    [592, 590],
    [776, 457],
    [800, 320],
    [800, 145],
    [818, -121],
    [760, -362],
    [680, -550],
    [690, -573],
  ],
  [
    [-176, 368],
    [-102, 566],
    [86, 794],
    [291, 736],
    [592, 590],
  ],
  [
    [0, 148],
    [102, 111],
    [150, 30],
    [124, -95],
    [46, -212],
    [crossing - 48, -320],
    [crossing, -320],
    [crossing + 44, -320],
    [368, -291],
    [470, -492],
    [sites[7].x, -560],
  ],
  [
    [-8, -32],
    [-8, -94],
    [-66, -181],
    [-130, -290],
    [-205, -488],
    [-120, -534],
    [sites[15].x, -555],
  ],
  [
    [-66, -181],
    [-177, -87],
    [-265, -39],
    [-356, 53],
    [-493, 83],
    [-532, 224],
    [-362, 419],
  ],
  [
    [-493, 83],
    [-635, -7],
    [-680, -171],
    [-786, -269],
    [-735, -531],
    [-739, -550],
  ],
  [
    [-205, -488],
    [-380, -391],
    [-552, -448],
    [-680, -171],
  ],
  [
    [-8, -94],
    [46, -212],
  ],
]
const segments = paths.flatMap((path) =>
  path.slice(1).map(([u, v], i) => {
    const [x, z] = path[i],
      dx = u - x,
      dz = v - z
    return {
      x,
      z,
      dx,
      dz,
      inv: 1 / (dx * dx + dz * dz),
      w: Math.min(x, u) - 12,
      e: Math.max(x, u) + 12,
      n: Math.min(z, v) - 12,
      s: Math.max(z, v) + 12,
    }
  }),
)
export function road(x: number, z: number) {
  let d = 144
  for (const p of segments) {
    if (x < p.w || x > p.e || z < p.n || z > p.s) continue
    const a = x - p.x,
      b = z - p.z,
      t = Math.min(1, Math.max(0, (a * p.dx + b * p.dz) * p.inv))
    d = Math.min(d, (a - t * p.dx) ** 2 + (b - t * p.dz) ** 2)
  }
  return Math.sqrt(d)
}
export function wood(x: number, z: number) {
  return Math.max(
    smooth(-135, -430, x + 54 * Math.sin(0.012 * z)) * smooth(560, 250, z) * smooth(-820, -589, z),
    smooth(540, 730, x) * smooth(40, -334, z),
    smooth(0.67, 1.2, Math.cos(x * 0.014 + z * 0.009) + 0.48 * Math.sin(z * 0.025)) * 0.56,
  )
}
