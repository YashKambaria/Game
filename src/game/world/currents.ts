import { smooth } from '../../utils/math.ts'
import { riverX, riverWidth } from './region.ts'
import { basin } from './basin/field.ts'
import { brook, outlet, silverflow } from './basin/routes.ts'

const still = { x: 0, y: 0, z: 0 }

// Tangents are in global metres, including across chunk edges. Quieter margins
// let swimmers break out of the channel. The outlet runs east, the others south.
function channel(
  path: (along: number) => number,
  along: number,
  across: number,
  width: number,
  speed: number,
  drop: number,
  east = false,
) {
  const slope = path(along + 0.5) - path(along - 0.5)
  const margin = smooth(width, width * 0.35, Math.abs(across - path(along)))
  const forward = (speed * margin) / Math.hypot(1, slope)
  const side = forward * slope
  return { x: east ? forward : side, y: -drop * margin, z: east ? side : forward }
}

export function current(x: number, z: number) {
  if (z >= -55 && z < -25.1 && Math.abs(x - riverX(z)) < riverWidth(z) + 0.22) {
    const lip = smooth(-31, -27, z)
    return channel(riverX, z, x, riverWidth(z) + 0.22, 1.35 + 3.5 * lip, 5 * smooth(-27.5, -26, z))
  }
  if (basin(x, z) <= 1) return still
  if (z < -98) {
    const main = Math.abs(x - silverflow(z)) * 0.71 < Math.abs(x - brook(z)) * 1.1
    const width = (9 + 1.9 * Math.sin(z * 0.055)) / (main ? 0.71 : 1.1)
    const falls = smooth(-590, -580, z) * smooth(-570, -576, z)
    const speed = (main ? 1.65 : 1.12) * smooth(-98, -165, z)
    return channel(main ? silverflow : brook, z, x, width, speed + falls * 4, falls * 6)
  }
  if (x > 591 && z > 0) return channel(outlet, x, z, 14, 1.2 * smooth(591, 655, x), 0, true)
  return still
}
