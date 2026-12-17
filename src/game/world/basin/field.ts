import { gradeRoutes, routes } from '../../adventures/routes.ts'
import { gradeVaults, briar, camp } from './vaults.ts'
import { foundation, districts, hamlet, ruins } from './districts.ts'
import { climateAt, outside } from '../plan/frontiers.ts'
import { smooth, clamp } from '../../../utils/math.ts'
import { brook, outlet, road, silverflow, sites, wood } from './routes.ts'
import { targets } from '../plan/coordinates.ts'

const { sin, cos, abs, max, min, hypot, exp } = Math
export const inset = 72
export const inPatch = (x: number, z: number) => max(abs(x), abs(z)) < inset
// The final coastal tile extends a full cell beyond the collision wall.
export const inletEdge = 1664 + targets.chunk
export const seaLevel = 1
export const lakeLevel = 4
const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const basin = (x: number, z: number) =>
  hypot((x - 413) / 229, (z - 32) / 198) +
  0.042 * sin(x * 0.039 + z * 0.015) +
  0.045 * cos(z * 0.042) +
  0.026 * sin(x * 0.081 - z * 0.028)
const marsh = (x: number, z: number) => smooth(335, 120, hypot(x - 693, z - 381))
const flowDistance = (x: number, z: number) =>
  min(abs(x - silverflow(z)) * 0.71, abs(x - brook(z)) * 1.1)
const head = (z: number) =>
  lakeLevel + max(0, -z - 165) * 0.028 + 24 * smooth(-576, -580, z) + max(0, -z - 635) * 0.05
export const tidalInlet = (x: number, z: number) => z > 1120 && Math.abs(x + 200) < 550
export function waterLevel(x: number, z: number) {
  // Both headwaters descend the same basalt shelf into the lake.
  if (z < -50 && flowDistance(x, z) < 15) return head(z)
  if (tidalInlet(x, z)) return seaLevel
  if ((x > 80 && x < 728 && z > -235 && z < 305) || (x > 380 && z > -60 && z < 810))
    return lakeLevel
  return -Infinity
}
export function elevation(x: number, z: number) {
  const north = smooth(-296, -846, z)
  const flank = smooth(475, 940, abs(x))
  const rolling =
    4.4 * sin(x * 0.018 + sin(z * 0.019)) +
    3.4 * cos(z * 0.023 + x * 0.006) +
    1.65 * sin(0.045 * x - 0.032 * z)
  const fold = x + 24 * sin(z * 0.031 + x * 0.006) + 17 * cos(z * 0.019)
  const ridged = abs(
    sin(fold * 0.016 + cos(z * 0.019)) * 0.63 + cos(0.023 * z - 0.008 * fold) * 0.37,
  )
  const crags = 1 - abs(sin(x * 0.057 + z * 0.014) * cos(z * 0.044))
  const detail =
    0.54 * cos(x * 0.082 - z * 0.076) +
    0.38 * sin(x * 0.118 + z * 0.096) +
    0.13 * sin(x * 0.32) * cos(z * 0.21)
  const peaks = (u: number, v: number, r: number) => exp(-((x - u) ** 2 + (z - v) ** 2) / (r * r))
  let y =
    12 + rolling + detail + 18 * flank + 5 * sin(0.009 * x - 0.006 * z) + 9 * smooth(522, 840, z)
  y +=
    north * (19 + 32 * ridged + 9 * crags + rolling) +
    52 * peaks(771, -756, 153) +
    48 * peaks(-631, -763, 143)
  y += 28 * peaks(-722, 675, 152) + 23 * peaks(-633, -284, 135) + 22 * peaks(-212, 624, 110)
  const shelf =
    z + (34 * sin(0.018 * x) + 12 * sin(0.043 * x)) * smooth(20, 116, flowDistance(x, z))
  y += 24 * smooth(-568, -596, shelf) * smooth(-720, -576, shelf)
  y = max(6 + detail * 0.45, y)
  const shore = basin(x, z)
  const wet = marsh(x, z)
  y = mix(y, 5.9 + 1.61 * sin(0.036 * x + 0.009 * z) + 1.34 * cos(0.051 * z) + detail, wet)
  y = mix(y, 4 + clamp((shore - 1) * 23, -8, 7) + detail * 0.44, smooth(1.55, 1.02, shore))
  if (z < -50) {
    const d = flowDistance(x, z),
      level = head(z)
    const width = 9 + 1.9 * sin(z * 0.055)
    if (d < 37) {
      const bank = level + clamp((d - width) * 0.48, -2.4, 5.3) + detail * 0.35
      y = mix(
        y,
        mix(bank, min(y, bank), smooth(-210, -174, z)),
        smooth(37, 15, d) * smooth(-50, -98, z),
      )
    }
  }
  if (x > 825 && z > 30) {
    const fen = smooth(825, 1270, x) * smooth(330, 120, abs(z - 380))
    const floodplain = 4.9 + 1.26 * sin(x * 0.042 + z * 0.014) + 1.18 * cos(z * 0.058) + detail
    y = mix(y, mix(floodplain, 6.45 + detail * 0.25, smooth(24, 5, road(x, z))), fen)
  }
  if (z > 940) {
    // Sheltered tidal inlet on the inland side of the Strand.
    const beach = 1610 + 23 * sin(0.023 * x) + 14 * cos(0.041 * x)
    const dune =
      seaLevel + clamp((beach - z) * 0.066, -6, 13) + detail + 0.74 * cos(0.046 * x + 0.021 * z)
    y = mix(y, dune, smooth(940, 1280, z) * smooth(510, 225, abs(x + 200)))
  }
  if (x > 474) {
    const d = abs(z - outlet(x))
    y = mix(
      y,
      min(y, 4 + clamp((d - 14) * 0.32, -3.4, 5) + detail * 0.6),
      smooth(47, 17, d) * smooth(484, 591, x),
    )
  }
  // Grade the two passes and give structures level footings without rectangular terraces.
  y = mix(y, 10 + z * 0.009 + detail * 0.18, smooth(123, 68, hypot(x, z)))
  for (const p of sites) {
    if (p.kind === 'bridge' || p.kind === 'arch') continue
    // Leave room for a grounded eagle to build lift before reaching the rock crown.
    const perch = p.kind === 'perch'
    const reach = perch ? 48 : 31
    if (abs(x - p.x) > reach || abs(z - p.z) > reach) continue
    const t =
      smooth(reach, perch ? 21 : 10, hypot(x - p.x, z - p.z)) *
      (p.kind === 'tower' || p.id === 'veilwater' ? smooth(14, 20, flowDistance(x, z)) : 1)
    if (t > 0) y = mix(y, pads[p.id], t)
  }
  // Scenery beyond the boundary closes the horizon from above.
  const rim =
    smooth(13, 293, outside(x, z)) * (1 - smooth(1450, 1630, z) * smooth(480, 190, abs(x + 200)))
  return (
    gradeRoutes(x, z, gradeVaults(x, z, foundation(x, z, y))) +
    rim * (60 + 106 * ridged + 36 * crags)
  )
}
type GradedSite = Exclude<(typeof sites)[number], { kind: 'bridge' | 'arch' }>
const pads: Record<GradedSite['id'], number> = {
  rootway: 32,
  'lantern-fen': 7,
  tidewatch: 8,
  waystones: 11,
  court: 14,
  beacon: 54,
  blossom: 20,
  reed: 9,
  mere: 8,
  veilwater: 20,
  spire: 120,
  hollow: 12,
  grove: 15,
  grot: 37,
  stormglass: 117,
  throne: 24,
  fallwatch: 21,
  haven: 32,
}

// Same Float32 lattice and triangle diagonal used by the streamed physics mesh.
export function basinGround(x: number, z: number) {
  const step = targets.chunk / 64
  const i = Math.floor(x / step) * step,
    j = Math.floor(z / step) * step
  const u = (x - i) / step,
    v = (z - j) / step,
    b = Math.fround(elevation(i + step, j)),
    c = Math.fround(elevation(i, j + step))
  return u + v <= 1
    ? Math.fround(elevation(i, j)) * (1 - u - v) + b * u + c * v
    : b * (1 - v) + c * (1 - u) + Math.fround(elevation(i + step, j + step)) * (u + v - 1)
}
export function paint(x: number, z: number, y: number, ny: number, far = false) {
  const c = climateAt(x, z, y)
  const trees = wood(x, z) * (1 - c.coast) * (1 - c.marsh)
  const sun =
    0.46 +
    0.19 * sin(x * 0.063 + z * 0.027) +
    0.16 * cos(z * 0.082 - 0.027 * x) +
    0.11 * sin(x * 0.31 + z * 0.18) +
    0.07 * cos(z * 0.44)
  const moor = smooth(37, 85, y)
  let r = 0.15 + 0.22 * sun,
    g = 0.34 + 0.26 * sun,
    b = 0.079 + 0.038 * sun
  const tint = (a: number, h: number, c: number, t: number) => {
    r = mix(r, a, t)
    g = mix(g, h, t)
    b = mix(b, c, t)
  }
  tint(0.065, 0.25 + sun * 0.12, 0.118, trees * (far ? 1 : 0.85))
  tint(0.21, 0.38, 0.157, moor)
  tint(0.17, 0.37, 0.21, marsh(x, z))
  tint(
    0.28 + 0.13 * sun,
    0.28 + 0.12 * sun,
    0.27 + 0.09 * sun,
    max(smooth(0.88, 0.62, ny), smooth(81, 111, y)),
  )
  tint(0.047, 0.21 + 0.11 * sun, 0.124, c.forest)
  tint(0.156, 0.316 + 0.13 * sun, 0.185, c.marsh)
  tint(0.74, 0.52 + 0.18 * sun, 0.255, c.coast * smooth(19, 4, y))
  tint(0.285, 0.335, 0.265, c.upland * 0.6)
  const level = waterLevel(x, z)
  if (Number.isFinite(level)) {
    const wet = smooth(1.96, 0.08, y - level)
    tint(0.65, 0.55, 0.31, wet)
    tint(0.19 + 0.11 * sun, 0.13 + 0.12 * sun, 0.072, wet * c.marsh)
    tint(0.46, 0.36, 0.216, wet * c.coast * smooth(0.67, 0.01, y - level))
  }
  if (!far)
    tint(
      0.72,
      0.49,
      0.21,
      smooth(
        2.98,
        0.66,
        road(x, z) + sin(0.26 * x + 0.13 * z) * 0.37 + 0.24 * cos(0.67 * z - 0.46 * x),
      ),
    )
  for (const d of districts) {
    const u = x - d.x,
      v = z - d.z
    if (Math.abs(u) > 18 || Math.abs(v) > 25) continue
    const worn =
      d === hamlet
        ? Math.min(
            Math.hypot(u + 2, (v - 2) * 1.54) * 0.42,
            Math.max(Math.abs(v + 1), Math.abs(u) - 10),
          )
        : d === ruins
          ? Math.max(Math.abs(u) - 1, Math.abs(v) - 8)
          : Math.min(Math.abs(u), Math.max(Math.abs(v + 1), Math.abs(u) - 5))
    tint(0.386, 0.256, 0.133, smooth(5, 1, worn + sun) * smooth(20, 12, Math.abs(v)) * 0.92)
  }
  if (abs(x - briar.x) < 7)
    tint(0.25, 0.12, 0.05, smooth(6, 2, abs(x - briar.x)) * smooth(15, 10, abs(z - briar.z)))
  if (abs(x - camp.x) < 9)
    tint(0.39, 0.24, 0.1, smooth(9, 2, abs(x - camp.x)) * smooth(14, 9, abs(z - camp.z)) * 0.86)
  for (const r of routes)
    if (abs(x - r.x) < 7 && z - r.z > 0)
      tint(0.41, 0.268, 0.13, smooth(6, 1, abs(x - r.x) + sun) * smooth(46, 37, z - r.z) * 0.86)
  if (far && y < level) tint(0.033, 0.367, 0.426, 1)
  return [r, g, b]
}
