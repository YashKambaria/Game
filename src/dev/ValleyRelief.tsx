import { ground, lake } from '../game/world/terrain'
import { riverX, riverWidth, riverY, pondRadius } from '../game/world/region'
import { valley } from '../game/world/plan/registry'

// Sample the existing trimesh only when the local survey is opened.
const [west, north, east, south] = valley.bounds
function relief() {
  const c = document.createElement('canvas')
  const n = 544
  c.width = c.height = n
  const ctx = c.getContext('2d')!
  const image = ctx.createImageData(n, n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = west + ((i + 0.5) * (east - west)) / n,
        z = north + ((j + 0.5) * (south - north)) / n
      const h = ground(x, z),
        dx = h - ground(x - 0.5, z),
        dz = h - ground(x, z - 0.5)
      const light = Math.max(0.5, Math.min(1.3, 1 + (dx + dz) * 0.36))
      const water =
        (pondRadius(x, z) < 1.4 && h < lake.y) ||
        (z >= -55 && z <= -27 && Math.abs(x - riverX(z)) < riverWidth(z) && h < riverY(z))
      const shade = light * (Math.floor(h / 2) !== Math.floor((h - dx * 0.45) / 2) ? 0.72 : 1)
      image.data.set(
        water
          ? [43, 126, 166, 255]
          : [(72 + h * 6) * shade, (135 + h * 2) * shade, (91 + h * 3) * shade, 255],
        4 * (i + j * n),
      )
    }
  ctx.putImageData(image, 0, 0)
  return c.toDataURL()
}
const terrain = relief()
export default function ValleyRelief() {
  return <image x={west} y={north} width={east - west} height={south - north} href={terrain} />
}
