import * as T from 'three'
import { randomStream } from '../../utils/math'
import type { Point } from './shapes'

const { sin, cos } = Math
// Paint two cutout sprays and a strip of ridged bark into one mipmapped atlas.
// White values carry local light, hue comes from the branch and instance.
export function woodlandAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const rand = randomStream(236)
  function ink(v: number) {
    ctx.fillStyle = ctx.strokeStyle = `rgb(${v},${v},${v})`
  }
  function leaf(x: number, y: number, a: number, w: number, h: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(w * 0.35, -h, w, 0)
    ctx.quadraticCurveTo(w * 0.55, h, 0, 0)
    ctx.fill()
    ctx.restore()
  }
  ctx.save()
  ctx.beginPath()
  ctx.rect(5, 5, 246, 246)
  ctx.clip()
  for (let i = 0; i < 72; i++) {
    const a = i * 2.4,
      r = Math.sqrt(rand()) * 95
    const x = 128 + cos(a) * r,
      y = 128 + sin(a) * r
    ink(128)
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(128, 143)
    ctx.lineTo(x, y)
    ctx.stroke()
    for (let j = 0; j < 10; j++) {
      ink(126 + rand() * 125)
      leaf(x + rand() * 12 - 6, y + rand() * 12 - 6, a + j * 2.4, 11 + rand() * 16, 7 + rand() * 8)
    }
  }
  ctx.restore()
  ctx.save()
  ctx.beginPath()
  ctx.rect(261, 5, 246, 246)
  ctx.clip()
  for (let i = 0; i < 36; i++) {
    const side = i % 2 ? 1 : -1,
      y = 241 - i * 5.8,
      w = (242 - y) * 0.42 + 19 * rand()
    for (let j = 0; j < 29; j++) {
      const t = j / 29
      ink(135 + rand() * 117)
      leaf(
        384 + side * t * w,
        y - 27 * t + 36 * t * t,
        -Math.PI / 2 + side * (0.28 + rand() * 1.72),
        15 + rand() * 24,
        5 + rand() * 8,
      )
    }
  }
  ctx.restore()
  ctx.beginPath()
  ctx.rect(0, 256, 512, 256)
  ctx.clip()
  ink(165)
  ctx.fillRect(0, 256, 512, 256)
  for (let i = 0; i < 800; i++) {
    const x = rand() * 512,
      y = 256 + rand() * 256
    ink(90 + rand() * 162)
    leaf(x, y, -Math.PI / 2 + 0.18 * rand() - 0.09, 25 + rand() * 145, 1 + rand() * 10)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.NoColorSpace
  return texture
}

// Connected tapered rings follow a curved limb. Smooth radial normals retain
// a round silhouette even on the low-detail trunks.
class Branches {
  positions: number[] = []
  colors: number[] = []
  normals: number[] = []
  uv: number[] = []
  indices: number[] = []
  limb(path: [number, number, number, number][], sides: number) {
    let axis = new T.Vector3(1, 0, 0)
    const controls = path.map(([x, y, z]) => new T.Vector3(x, y, z))
    const points =
      sides >= 6 ? new T.CatmullRomCurve3(controls).getPoints((controls.length - 1) * 3) : controls
    points.forEach((p, i) => {
      const t = i / (points.length - 1),
        segment = t * (path.length - 1)
      const width = T.MathUtils.lerp(
        path[Math.floor(segment)][3],
        path[Math.ceil(segment)][3],
        segment % 1,
      )
      const tangent = points[Math.min(i + 1, points.length - 1)]
        .clone()
        .sub(points[Math.max(i - 1, 0)])
        .normalize()
      if (Math.abs(axis.dot(tangent)) > 0.98) axis.set(0, 0, 1)
      const cross = new T.Vector3().crossVectors(tangent, axis).normalize()
      axis.crossVectors(cross, tangent).normalize()
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2
        const n = axis.clone().multiplyScalar(cos(a)).addScaledVector(cross, sin(a))
        const v = p.clone().addScaledVector(n, width * (1 + 0.085 * sin(a * 3 + segment * 0.5)))
        const idx = this.positions.length / 3
        this.positions.push(...v.toArray())
        this.normals.push(...n.toArray())
        this.colors.push(
          ...new T.Color('#915d43')
            .multiplyScalar(0.69 + 0.2 * cos(a * 5) + 0.15 * Math.min(2, p.y))
            .toArray(),
        )
        this.uv.push(0.02 + (0.96 * k) / sides, 0.03 + 0.43 * t)
        if (i && k)
          this.indices.push(idx - sides - 2, idx - sides - 1, idx, idx, idx - 1, idx - sides - 2)
      }
    })
  }
  spray(
    center: Point,
    angle: number,
    tilt: number,
    w: number,
    h: number,
    tint: T.Color,
    pine = false,
  ) {
    const start = this.positions.length / 3
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const r = v * h * sin(tilt)
      this.positions.push(
        center[0] + cos(angle) * r - sin(angle) * u * w,
        center[1] + v * h * cos(tilt) + u * w * 0.28 * sin(angle * 3.7),
        center[2] + sin(angle) * r + cos(angle) * u * w,
      )
      const a = angle + u * 0.67
      this.normals.push(cos(a) * 0.55, 0.82, sin(a) * 0.55)
      this.colors.push(
        ...tint
          .clone()
          .multiplyScalar(1 + v * 0.33)
          .toArray(),
      )
      this.uv.push((pine ? 0.75 : 0.25) + u * 0.244, 0.75 + v * 0.244)
    }
    this.indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setIndex(this.indices)
    for (const [key, data] of Object.entries({
      position: this.positions,
      normal: this.normals,
      color: this.colors,
      uv: this.uv,
    }))
      g.setAttribute(key, new T.Float32BufferAttribute(data, key === 'uv' ? 2 : 3))
    return g
  }
}

export function woodland(kind: number, far = false) {
  const b = new Branches(),
    rand = randomStream(982 + kind)
  const oak = kind >= 2,
    r = oak ? 0.47 : 0.24
  b.limb(
    [
      [0, -0.89, 0, r * 1.6],
      [0, 0.14, 0, r * 1.23],
      [0.08, 1, 0, r],
      [-0.1, 2.2, 0.08, r * 0.83],
      [0.18, 3.6, -0.1, r * 0.71],
      [-0.13, 5, 0.14, r * 0.56],
      [0, oak ? 6.7 : 7.1, 0, 0.045],
    ],
    far ? 5 : 10,
  )
  if (!far)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        x = cos(a) * r,
        z = sin(a) * r
      b.limb(
        [
          [x * 0.45, 1.2, z * 0.45, r * 0.52],
          [x, 0.37, z, r * 0.54],
          [x * 1.8, 0.08, z * 1.8, r * 0.36],
          [x * 3.1 - z * 0.5, -0.08, z * 3.1 + x * 0.5, r * 0.18],
          [x * 4, -0.52, z * 4, 0.018],
        ],
        5,
      )
    }
  if (oak) {
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4 + (kind === 3 ? 0.47 : 0),
        d = i < 8 ? 1.72 + rand() * 0.7 : 0.9
      const x = cos(a) * d,
        z = sin(a) * d,
        y = 4 + i * 0.27 + rand() * 0.41
      b.limb(
        [
          [0, y - 2.45, 0, 0.23],
          [x * 0.34, y - 1.67, z * 0.34, 0.19],
          [x * 0.76 - z * 0.16, y - 1.37, z * 0.76 + x * 0.16, 0.135],
          [x, y - 0.75, z, 0.09],
          [x * 1.2, y, z * 1.2, 0.025],
        ],
        far ? 3 : 6,
      )
      const tone = new T.Color(kind === 2 ? '#397646' : '#a13d23').lerp(
        new T.Color(kind === 2 ? '#bade47' : '#ffcd46'),
        0.06 + i * 0.07,
      )
      for (let j = 0; j < (far ? 9 : 22); j++) {
        const v = a + j * 2.4,
          t = sin(j * 1.73),
          s = far ? 1.58 : 0.94 + 0.19 * cos(j)
        const radius = (far ? 0.65 : 1.05) * Math.sqrt(1 - t * t)
        b.spray(
          [x + cos(v) * radius, y + t * 0.83, z + sin(v) * radius],
          v,
          0.36 + 1.27 * Math.abs(sin(j * 3.76 + a)),
          s,
          s * 0.92,
          tone.clone().multiplyScalar(1.03 + 0.41 * t + 0.21 * cos(v * 4)),
        )
      }
    }
  } else {
    for (let i = 0; i < (far ? 33 : 76); i++) {
      const t = i / (far ? 33 : 76),
        a = i * 2.4,
        y = 2.3 + 4.83 * t
      const length = (1.9 - 1.53 * t) * (0.79 + rand() * 0.29)
      const tint = new T.Color(kind ? '#124951' : '#15473c').lerp(
        new T.Color(kind ? '#66ad83' : '#94b955'),
        t * t + 0.07 * rand(),
      )
      if (!far && i < 24)
        b.limb(
          [
            [0, y, 0, 0.05],
            [cos(a) * length * 0.82, y - 0.43, sin(a) * length * 0.82, 0.013],
          ],
          3,
        )
      b.spray(
        [cos(a) * length * 0.48, y - 0.23, sin(a) * length * 0.48],
        a,
        1.94 + 0.28 * sin(i),
        length * (far ? 0.81 : 0.54),
        length * 0.66,
        tint,
        true,
      )
    }
    for (let i = 0; i < 3; i++)
      b.spray([0, 6.74, 0], i * 2.1, 0.08, 0.43, 0.81, new T.Color('#83b665'), true)
  }
  return b.geometry()
}

export function thicket() {
  const b = new Branches()
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4,
      r = 0.68 * Math.sqrt(i / 24)
    b.spray(
      [r * cos(a), 0.66 - r * 0.63, r * sin(a)],
      a,
      0.25 + i * 0.057,
      0.47,
      0.48,
      new T.Color('#386644').lerp(new T.Color('#a4ce46'), 1 - r * 1.3),
    )
  }
  return b.geometry()
}
