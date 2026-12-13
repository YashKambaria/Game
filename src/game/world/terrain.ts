import * as T from 'three'
import { clamp, smooth } from '../../utils/math'

const { sin, cos, hypot, exp } = Math
export const lake = { x: 17, z: -10, y: -0.65 }
export const arch = { x: -8, z: -13 }
export const radius = 68
const cells = 224
const step = (radius * 2) / cells
export const trail = (z: number) =>
  z > -13
    ? -8 +
      8 * smooth(-12, 12, z) +
      2.65 * sin((z - 14) * -0.229) * smooth(-13, -7, z) +
      2.3 * smooth(14, 28, z)
    : -8 + 5 * sin((z + 13) * 0.14)
export const pathDistance = (x: number, z: number) => Math.abs(x - trail(z))
function height(x: number, z: number) {
  const d = hypot(x, z)
  const pond =
    hypot((x - 17) / 15, (z + 10) / 18) + 0.042 * sin(z * 0.65 + x * 0.24) + 0.025 * cos(x * 0.94)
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
    smooth(46, 65, d) * (5 + 2 * sin(x * 0.21 + z * 0.14) + 1.5 * sin(z * 0.29)) + smooth(59, 62, d) * 6
  return (
    -0.99 +
    smooth(0.72, 1.16, pond) * 1.08 +
    banks *
      (slope +
        noise * (0.45 + out) +
        out * (2.4 + 2.1 * cos(x * 0.17) * sin(z * 0.21) + sin(x * 0.27 + z * 0.24)) +
        ridges)
  )
}
const positions: number[] = [],
  indices: number[] = [],
  colors: number[] = []
const stride = cells + 1
const grass = new T.Color()
for (let j = 0; j <= cells; j++) {
  for (let i = 0; i <= cells; i++) {
    const x = i * step - radius,
      z = j * step - radius,
      y = height(x, z)
    positions.push(x, y, z)
    const variety =
      0.48 + 0.19 * sin(x * 0.47 + z * 0.28) + 0.18 * cos(z * 0.59) + 0.12 * sin(x * 1.59 + z * 1.13)
    grass.set('#619b49').lerp(new T.Color('#bed959'), variety)
    grass.lerp(new T.Color('#45865a'), smooth(21, 52, hypot(x, z)) * 0.79)
    grass.lerp(new T.Color('#ebce8c'), 1 - smooth(-0.59, -0.19, y))
    const width = 1.36 + 0.16 * sin(z * 1.4) + 0.09 * cos(x * 3 + z * 3)
    grass.lerp(
      new T.Color('#cf994f').lerp(new T.Color('#ffdb92'), variety),
      (1 - smooth(width - 0.42, width + 0.32, pathDistance(x, z))) * (1 - smooth(32, 45, Math.abs(z))),
    )
    colors.push(grass.r, grass.g, grass.b)
    const a = j * stride + i
    if (i < cells && j < cells) indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1)
  }
}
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
  const u = clamp((x + radius) / step, 0, cells - 0.0001),
    v = clamp((z + radius) / step, 0, cells - 0.0001)
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j
  const k = (j * stride + i) * 3 + 1
  const s = stride * 3
  return a + b <= 1
    ? vertices[k] * (1 - a - b) + vertices[k + 3] * a + vertices[k + s] * b
    : vertices[k + 3] * (1 - b) + vertices[k + s] * (1 - a) + vertices[k + s + 3] * (a + b - 1)
}
