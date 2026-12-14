import { stitch } from './basin/stitch'
import { basinGround, elevation, inPatch, paint } from './basin/field'
import * as T from 'three'
import { clamp, smooth } from '../../utils/math'

import {
  valleyRadius as radius,
  forestWeight,
  pondRadius,
  sideTrail,
  riverX,
  riverY,
  riverWidth,
} from './region'
const { sin, cos, hypot, exp } = Math
export const lake = { x: 17, z: -10, y: -0.65 }
export { arch, valleyRadius as radius } from './region'
const cells = 224
const step = (radius * 2) / cells
export const trail = (z: number) =>
  z > -13
    ? -8 +
      8 * smooth(-12, 12, z) +
      2.65 * sin((z - 14) * -0.229) * smooth(-13, -7, z) +
      2.3 * smooth(14, 28, z)
    : -8 + 5 * sin((z + 13) * 0.14)
export const pathDistance = (x: number, z: number) =>
  Math.min(Math.abs(x - trail(z)), sideTrail(x, z))
function height(x: number, z: number) {
  const d = hypot(x, z)
  const pond = pondRadius(x, z)
  const banks = smooth(0.8, 1.45, pond)
  const hill = (u: number, v: number, w: number) => exp(-((x - u) ** 2 + (z - v) ** 2) / (w * w))
  const slope =
    2.4 * hill(0, 18, 10) +
    3.6 * hill(-9, -14, 8) +
    5 * hill(-21, 6, 10) +
    3.2 * hill(18, 17, 8) +
    4 * hill(-31, -22, 10) +
    1.5 * hill(6, -39, 12)
  const out = smooth(22, 53, d)
  const noise =
    0.43 * sin(x * 0.33 + z * 0.14) +
    0.38 * cos(z * 0.4 - x * 0.18) +
    0.12 * sin(z * 0.87) * cos(x * 0.76)
  const ridges =
    smooth(46, 65, d) * (5 + 2 * sin(x * 0.21 + z * 0.14) + 1.5 * sin(z * 0.29)) +
    smooth(59, 62, d) * 6
  const original =
    -0.99 -
    3.1 * (1 - smooth(0.44, 0.8, pond)) +
    smooth(0.72, 1.16, pond) * 1.08 +
    banks *
      (slope +
        noise * (0.45 + out) +
        out * (2.4 + 2.1 * cos(x * 0.17) * sin(z * 0.21) + sin(x * 0.27 + z * 0.24)) +
        ridges)
  const crest = 12 * hill(41, 10, 10) + 4 * hill(44, 19, 10)
  const massif = original + crest + 6.5 * smooth(35, 38, x) * smooth(17, 8, z) * smooth(-10, 1, z)
  // A continuous ramp rises from the lake, then levels off at the lookout.
  const ramp = 1 + 0.61 * (x - 23) + 0.24 * Math.max(0, 17 - z) * smooth(33, 41, x)
  const approach = smooth(21, 26, x) * smooth(48, 42, x) * smooth(26, 18, z) * smooth(2, 6, z)
  const valley = massif + (Math.min(15.1, ramp) - massif) * approach
  const plateau = smooth(-26, -29, z) * smooth(2, 11, x) * smooth(30, 19, x) * smooth(-58, -49, z)
  const bank = smooth(riverWidth(z) - 0.65, riverWidth(z) + 0.6, Math.abs(x - riverX(z)))
  const channel = riverY(z) - 0.49 + bank * (1.1 + 0.48 * noise)
  const y = valley + (channel - valley) * plateau
  // A level shelf supports the canvas tent and its raised hearth.
  const camp = smooth(3.7, 1.95, hypot(x - 4.78, z - 12.22))
  return y + (1.87 - y) * camp
}
export function steepness(x: number, z: number) {
  return hypot(ground(x + 0.5, z) - ground(x - 0.5, z), ground(x, z + 0.5) - ground(x, z - 0.5))
}
const original: number[] = []
const positions: number[] = [],
  indices: number[] = [],
  colors: number[] = []
const stride = cells + 1
const grass = new T.Color()
for (let j = 0; j <= cells; j++) {
  for (let i = 0; i <= cells; i++) {
    const x = i * step - radius,
      z = j * step - radius,
      base = height(x, z)
    original.push(base)
    // Keep the centre intact. Grade the old backstop into north and south passes.
    const rim = smooth(51, 68, Math.max(Math.abs(x), Math.abs(z)))
    const lane = smooth(10, 2, Math.abs(x - (z < 0 ? -8 : 0))) * smooth(32, 44, Math.abs(z))
    const pass = (z < 0 ? 2.9 : 2.6) + Math.max(0, Math.abs(z) - 35) * 0.226
    const y = (base + (pass - base) * lane) * (1 - rim) + (rim ? elevation(x, z) * rim : 0)
    positions.push(x, y, z)
    const variety =
      0.48 +
      0.19 * sin(x * 0.47 + z * 0.28) +
      0.18 * cos(z * 0.59) +
      0.12 * sin(x * 1.59 + z * 1.13)
    grass.set('#619b49').lerp(new T.Color('#bed959'), variety)
    grass.lerp(new T.Color('#45865a'), smooth(21, 52, hypot(x, z)) * 0.79)
    grass.lerp(new T.Color('#ebce8c'), 1 - smooth(-0.59, -0.19, y))
    grass.lerp(new T.Color('#236754'), forestWeight(x, z) * 0.64)
    const grade = hypot(
      height(x + 0.5, z) - height(x - 0.5, z),
      height(x, z + 0.5) - height(x, z - 0.5),
    )
    grass.lerp(
      new T.Color('#777876').lerp(new T.Color('#a69883'), variety),
      smooth(0.56, 1.22, grade),
    )
    if (z < -28) grass.lerp(new T.Color('#b3a478'), 1 - smooth(2.3, 3.4, Math.abs(x - riverX(z))))
    const width = 1.36 + 0.16 * sin(z * 1.4) + 0.09 * cos(x * 3 + z * 3)
    grass.lerp(
      new T.Color('#cf994f').lerp(new T.Color('#ffdb92'), variety),
      (1 - smooth(width - 0.42, width + 0.32, pathDistance(x, z))) *
        (1 - smooth(32, 45, Math.abs(z))),
    )
    if (lane || rim) {
      const [r, g, b] = paint(x, z, y, 1)
      grass.lerp(new T.Color(r, g, b), Math.max(lane, rim))
    }
    colors.push(grass.r, grass.g, grass.b)
    const a = j * stride + i
    if (i < cells && j < cells)
      indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1)
  }
}
const sampleStrip = stitch(cells, positions, colors, indices)
export const vertices = new Float32Array(positions)
export const triangles = new Uint32Array(indices)
export function groundGeometry() {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(new T.BufferAttribute(triangles, 1))
  g.computeVertexNormals()
  return g
}
// Barycentric interpolation across the same diagonal as the Rapier trimesh.
export function ground(x: number, z: number) {
  if (!inPatch(x, z)) return basinGround(x, z)
  if (Math.max(Math.abs(x), Math.abs(z)) > radius) return sampleStrip(x, z)
  return interpolate(x, z, false)
}
// Keep the ordering and eligibility of the original seed stream when grading exits.
export const originalGround = (x: number, z: number) => interpolate(x, z, true)
function interpolate(x: number, z: number, legacy: boolean) {
  const u = clamp((x + radius) / step, 0, cells - 0.0001),
    v = clamp((z + radius) / step, 0, cells - 0.0001)
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j
  if (legacy) {
    const k = j * stride + i
    return a + b <= 1
      ? Math.fround(original[k]) * (1 - a - b) +
          Math.fround(original[k + 1]) * a +
          Math.fround(original[k + stride]) * b
      : Math.fround(original[k + 1]) * (1 - b) +
          Math.fround(original[k + stride]) * (1 - a) +
          Math.fround(original[k + stride + 1]) * (a + b - 1)
  }
  const k = (j * stride + i) * 3 + 1
  const s = stride * 3
  return a + b <= 1
    ? vertices[k] * (1 - a - b) + vertices[k + 3] * a + vertices[k + s] * b
    : vertices[k + 3] * (1 - b) + vertices[k + s] * (1 - a) + vertices[k + s + 3] * (a + b - 1)
}
