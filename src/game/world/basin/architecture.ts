import * as T from 'three'
import { randomStream } from '../../../utils/math'
import { Shapes, type Point } from '../shapes'
import { basinGround, waterLevel } from './field'
import { sites } from './routes'
import { seedFor, type Point as Cell } from '../plan/coordinates'

// Static solid geometry shares one surface with the camera and character sweeps.
const cube = new T.BoxGeometry(),
  gem = new T.OctahedronGeometry()
const stone = '#91857a',
  pale = '#d5bd93',
  cap = '#656160',
  moss = '#6e963e',
  brass = '#df9d43'
export function architecture(cell: Cell, size: number, seed: number, rocks: Float32Array) {
  const s = new Shapes(),
    rand = randomStream(seedFor(seed, 'basalt', cell))
  const west = cell[0] * size,
    north = cell[1] * size
  for (let i = 0; i < rocks.length; i += 5) {
    const [u, y, v, r, a] = rocks.subarray(i, i + 5)
    s.clump([u, y, v], [r, 1.44 * r, 0.84 * r], rand() < 0.5 ? '#777880' : '#908e80', 0, [
      0.25,
      a,
      0.16,
    ])
    if (r > 2)
      s.clump([u + 0.7 * r, y, v - 0.3 * r], [0.84 * r, 0.85 * r, 0.77 * r], cap, 0, [0.23, a, 0.2])
  }
  for (const site of sites) {
    const { x, z, kind } = site
    if (Math.floor(x / size) !== cell[0] || Math.floor(z / size) !== cell[1]) continue
    const y = basinGround(x, z)
    const at = (a: number, h: number, b: number): Point => [x - west + a, y + h, z - north + b]
    const block = (p: Point, w: number, h: number, d: number, c = stone, tilt = 0) =>
      s.add(cube, p, [w, h, d], c, [0, 0, tilt])
    const pillar = (a: number, b: number, h: number) => {
      const pt = (v: number) => at(a, v, b)
      block(pt(0.24), 2.22, 0.92, 2.22, cap)
      block(pt(0.85), 1.85, 0.37, 1.85, pale)
      s.branch(pt(1), pt(h), 0.83, 0.62, stone, 8)
      for (const t of [1.25, h - 0.52, h])
        s.branch(pt(t), pt(t + 0.19), 0.88, 0.89, t === h ? brass : pale, 8)
      block(pt(h + 0.43), 1.94, 0.48, 1.94, pale)
      s.clump(at(a + 0.32, h + 0.72, b), [0.91, 0.24, 0.9], moss)
      s.add(gem, at(a, 1.98, b + 0.78), [0.26, 0.63, 0.11], brass)
    }
    if (site.id === 'rootway') {
      // A split alder grows over the low stone passage. Roots frame both mouths.
      for (const side of [-1, 1]) {
        s.branch(at(side * 2, 1, 0), at(side * 0.7, 9, 0), 1.4, 0.62, '#624a36', 8)
        for (const end of [-1, 1]) {
          s.branch(at(side * 2, 4, 0), at(side * 1.8, 0, end * 6), 0.84, 0.32, '#796047', 6)
          s.clump(
            at(side * 2, 9 + side, end * 2),
            [4.4, 3.1, 3.6],
            end < 0 ? '#377551' : '#679948',
            1,
          )
        }
      }
    }
    if (site.id === 'lantern-fen') {
      for (const side of [-1, 1]) {
        const p = side * 3.38
        s.branch(at(p, 16, 0), at(p, 19, 0), 0.21, 0.16, brass)
        s.add(gem, at(p, 20, 0), [1.12, 2, 1.12], '#ffcc54')
      }
    }
    if (site.id === 'tidewatch') {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++)
          s.clump(at(side * (4 + i * 1.55), 1, i - 2), [1.8, 9 - 2 * i, 2.2], i % 2 ? stone : pale)
        block(at(side * 3, 8, 4.2), 1.3, 6, 0.12, '#267983')
        s.add(gem, at(side * 3, 8, 4.3), [0.54, 1.2, 0.08], brass)
      }
    }
    if (kind === 'temple' || kind === 'tower') {
      const h = kind === 'tower' ? 15 : 8
      for (const side of [-1, 1]) {
        const x = side * 3.38
        block(at(x, h - 1.65, 1.01), 1.35, 3.8, 0.055, '#16726d')
        block(at(x, h - 3.5, 1.02), 1.36, 0.15, 0.063, brass)
        s.add(gem, at(x, h - 2.16, 1.08), [0.47, 0.96, 0.07], brass)
      }
      for (const sign of [-1, 1]) {
        pillar(sign * 3.36, 0, h)
        for (let k = 1; k < 4; k++) pillar(sign * 5.4, -k * 3.2, h * (0.3 + rand() * 0.67))
        for (let i = 0; i < 5; i++)
          block(at(sign * (5.3 + i * 1.76), 0.54, 0), 1.72, 1 + rand() * 2, 1.87, cap)
      }
      block(at(0, h + 1, 0), 10, 0.88, 2.18)
      block(at(0, h + 1.62, 0), 10.63, 0.35, 2.65, pale)
      for (const dir of [-1, 1])
        block(at(dir * 2.02, h + 2.85, 0), 5.08, 0.52, 1.55, cap, -dir * 0.49)
      s.add(gem, at(0, h + 2.28, 0), [0.52, 0.95, 0.62], brass)
      for (let k = 0; k < 5; k++)
        s.clump(at(-6 + rand() * 12, 0.1, 5 + rand() * 2), [1.2, 0.77, 0.78], stone)
    } else if (kind === 'arch' || kind === 'bridge') {
      const arch = kind === 'arch',
        length = arch ? 32 : 38,
        width = arch ? 3.7 : 2.45
      const deck = waterLevel(x, z) + (arch ? 9 : 6)
      const point = (t: number, side: number, dh: number): Point => {
        const a = arch ? t : side,
          b = arch ? side : t
        const u = Math.max(0, (Math.abs(t) - 16) / (length - 16))
        const shore = basinGround(
          x + (arch ? Math.sign(t) * length : side),
          z + (arch ? side : Math.sign(t) * length),
        )
        return at(a, deck + (shore - deck - 0.19) * u - y + dh, b)
      }
      for (let i = -length; i < length; i += 2) {
        const left = point(i, -width, 0),
          right = point(i, width, 0),
          l = point(i + 2, -width, 0),
          r = point(i + 2, width, 0)
        const c = arch ? '#aba383' : i % 4 ? '#996944' : '#c28e59'
        if (arch) {
          s.tri(left, right, l, c)
          s.tri(l, right, r, c)
        } else {
          s.tri(left, l, right, c)
          s.tri(l, r, right, c)
        }
        for (const sign of [-1, 1]) {
          const a = point(i, width * sign, 0),
            b = point(i + 2, width * sign, 0)
          const depth = (k: number) => (arch ? -2.1 - 0.024 * k * k : -0.39)
          const u = point(i, width * sign, depth(i)),
            v = point(i + 2, width * sign, depth(i + 2))
          s.tri(a, b, u, arch ? stone : cap)
          s.tri(u, b, v, arch ? cap : stone)
          if (arch) s.clump(point(i, sign * width, -1.72), [2.86, 1.65, 1.4], i % 6 ? cap : stone)
          else if (i % 4 === 0)
            s.branch(point(i, sign * width, -8), point(i, sign * width, 1), 0.23, 0.18, '#795135')
        }
        if (!arch)
          for (const sign of [-1, 1])
            s.branch(
              point(i, sign * width, 0.83),
              point(i + 2, sign * width, 0.83),
              0.075,
              0.075,
              '#654333',
            )
      }
    } else if (kind === 'perch') {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        const base = at(Math.sin(a) * 3, -3, Math.cos(a) * 3)
        s.branch(base, at(Math.sin(a) * 2, 12, Math.cos(a) * 2), 2.6, 1.65, i % 2 ? stone : cap, 6)
      }
      s.branch(at(0, 11, 0), at(0, 13, 0), 3.6, 6.8, pale, 10)
      s.branch(at(0, 13, 0), at(0, 13.4, 0), 6.8, 6.8, brass, 10)
      for (const sign of [-1, 1]) s.add(gem, at(4 * sign, 14.65, -2), [0.8, 2.7, 0.8], '#62dcd6')
    } else if (kind === 'tunnel' || kind === 'cave') {
      const tiny = kind === 'tunnel',
        gap = tiny ? 0.51 : 2.85,
        h = tiny ? 0.58 : 3.8
      for (const sign of [-1, 1]) {
        block(at(sign * (gap + 1.5), h * 0.42, 0), 3, h + 1, 9, cap)
        for (let i = 0; i < 13; i++)
          s.clump(
            at(sign * (gap + 4 + rand() * 2), 0.55, rand() * 11 - 5.5),
            [3, 2 + h * rand(), 3.2],
            i % 3 ? cap : stone,
          )
      }
      block(at(0, h + 0.73, 0), 2 * gap + 5, 1.46, 9, stone)
      s.clump(at(0, h + 2.05, 0), [gap + 5.6, 1.85, 5.8], moss, 1)
      if (!tiny) block(at(0, 1, -4.2), 7, 6, 1, cap)
      for (let i = 0; i < 11; i++) {
        const a = tiny ? (i % 2 ? 1 : -1) * (1.3 + rand()) : rand() * 4 - 2
        s.add(
          gem,
          at(a, 0.54, tiny ? -6 + rand() : -3 + rand()),
          [0.42, 0.57 + rand() * 1.62, 0.48],
          i % 2 ? '#8feadb' : '#6a96ec',
          [0, 0, -a * 0.3],
        )
      }
    } else if (kind === 'jetty') {
      for (let k = 0; k < 68; k++) {
        const rise = (i: number) => Math.min(1.24, i * 0.055) - 0.06
        const h = rise(k),
          end = rise(k + 1)
        const shade = k % 2 ? '#bd8752' : '#ac7442'
        const a = at(k, h, -1.7),
          b = at(k, h, 1.7),
          c = at(k + 1, end, -1.7),
          d = at(k + 1, end, 1.7)
        s.tri(a, b, c, shade)
        s.tri(c, b, d, shade)
        for (const side of [-1, 1])
          block(at(k + 0.5, h - 0.16, side * 1.67), 1, 0.29, 0.08, '#744733')
        if (k % 5 === 0)
          for (const sign of [-1, 1])
            s.branch(at(k, -13, sign * 1.55), at(k, h + 0.84, sign * 1.55), 0.18, 0.15, cap)
      }
      pillar(0, 4, 5)
      pillar(0, -4, 5)
    } else {
      const garden = kind === 'garden'
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5,
          b = Math.cos(a) * 9,
          c = Math.sin(a) * 9,
          h = 2 + rand() * 4
        s.clump(at(b, 1, c), [1.4, h, 1.4], i % 2 ? stone : cap, 0, [0.04, a, 0.17])
        s.add(gem, at(b, h + 1, c), [0.51, 1.19, 0.51], garden ? '#9fe0cf' : brass)
        if (garden)
          for (let j = 0; j < 4; j++)
            s.clump(
              at(b + rand() * 0.74, 0.38, c + rand() * 0.92),
              [1.17, 0.65, 1.11],
              j % 2 ? '#d39e48' : '#a3b84e',
            )
      }
    }
  }
  const geo = s.geometry()
  if (!geo.attributes.position.count) {
    geo.dispose()
    return
  }
  return geo
}
