import * as T from 'three'
import { randomStream } from '../../utils/math'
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
