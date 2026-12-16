import * as T from 'three'
import { randomStream } from '../../utils/math'
import { Shapes, type Point } from './shapes'

const { cos, sin } = Math
export function meadow() {
  const grass = new Shapes(),
    rand = randomStream(53)
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4,
      r = Math.sqrt(rand()) * 0.31,
      x = r * cos(a),
      z = r * sin(a)
    const w = 0.012 + 0.014 * rand(),
      h = 0.13 + rand() * 0.23 - r * 0.27
    const point = (t: number, width: number): Point => [
      x + sin(a) * width + cos(a) * t * t * 0.13,
      h * t - 0.04,
      z - cos(a) * width + sin(a) * t * t * 0.13,
    ]
    const tint = ['#91be42', '#b4cf56', '#64a43c', '#d8ca6b', '#87b849'][i % 5]
    if (i < 4) {
      grass.tri(point(0, -w), point(0.52, w * 0.66), point(0, w), tint)
      grass.tri(point(0, -w), point(0.52, -w * 0.66), point(0.52, w * 0.66), tint)
      grass.tri(point(0.52, -w * 0.66), point(1, 0), point(0.52, w * 0.66), tint)
    } else grass.tri(point(0, -w), point(1, 0), point(0, w), tint)
  }
  const geo = grass.geometry(),
    pos = geo.getAttribute('position'),
    color = geo.getAttribute('color')
  const tint = new T.Color()
  for (let i = 0; i < pos.count; i++) {
    const t = T.MathUtils.smoothstep(pos.getY(i), -0.04, 0.23)
    tint.fromBufferAttribute(color, i).multiplyScalar(0.5 + t * 0.73)
    color.setXYZ(i, tint.r, tint.g, tint.b)
  }
  return geo
}

export function wildflowers(color: string) {
  const s = new Shapes(),
    rand = randomStream(41)
  for (let i = 0; i < 5; i++) {
    const x = cos(i * 2.4) * 0.32,
      z = sin(i * 2.4) * 0.32,
      h = 0.19 + rand() * 0.23
    const bud: Point = [x + 0.04, h, z]
    s.tri([x - 0.011, -0.05, z], bud, [x + 0.011, -0.05, z], '#46783b')
    const radius = 0.049 + rand() * 0.04
    for (let j = 0; j < 7; j++) {
      const a = (j * 2 * Math.PI) / 7 + i
      const petal = (r: number, w: number): Point => [
        bud[0] + radius * (cos(a) * r + sin(a) * w),
        h + radius * (0.34 + sin(a + i) * 0.41) * r,
        z + radius * (sin(a) * r - cos(a) * w),
      ]
      s.tri(bud, petal(0.72, 0.32), petal(0.72, -0.32), color)
      s.tri(petal(1, 0), petal(0.72, -0.32), petal(0.72, 0.32), color)
    }
    s.clump([bud[0], h + 0.009, z], [0.026, 0.017, 0.026], '#ffc642')
  }
  return s.geometry()
}
