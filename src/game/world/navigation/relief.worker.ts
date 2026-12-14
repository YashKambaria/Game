import { randomStream } from '../../../utils/math'
import { elevation, waterLevel } from '../basin/field'
import { wood } from '../basin/routes'
import { climateAt, footprint, outside } from '../plan/frontiers'
import { forestWeight, pondRadius, riverX, riverY, riverWidth } from '../region'
import { ground, lake, pathDistance } from '../terrain'

// Bake one relief layer and a higher resolution valley inset, then retire.
function raster(
  x0: number,
  z0: number,
  width: number,
  height: number,
  step: number,
  local: boolean,
) {
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(width, height)
  const previous = new Float32Array(width)
  for (let j = 0; j < height; j++) {
    let last = 0
    for (let i = 0; i < width; i++) {
      const x = x0 + (i + 0.5) * step,
        z = z0 + (j + 0.5) * step
      if (!local && outside(x, z) > step) continue
      const h = local ? ground(x, z) : elevation(x, z)
      const level = local
        ? pondRadius(x, z) < 1.08
          ? lake.y
          : z >= -55 && z < -27 && Math.abs(x - riverX(z)) < riverWidth(z)
            ? riverY(z)
            : -Infinity
        : waterLevel(x, z)
      const wet = h < level,
        c = climateAt(x, z, h)
      const trees = local
        ? forestWeight(x, z)
        : Math.max(c.forest, wood(x, z)) * (1 - c.coast) * (1 - c.marsh)
      const slope = ((i ? last - h : 0) + (j ? previous[i] - h : 0)) / step
      last = previous[i] = h
      const grain = Math.sin(i * 347 + j * 71) * Math.cos(j * 105 - i * 63)
      const contour = h > 25 && h % 12 < 1.15 ? -0.09 : 0
      const light = wet
        ? 1 + 0.045 * grain
        : Math.max(0.52, Math.min(1.4, 1 + 0.44 * slope + contour + grain * 0.06))
      const peak = Math.min(1, Math.max(0, (h - 39) / 68))
      let r = 174 - 95 * trees - 62 * c.marsh,
        g = 176 - 49 * trees - 20 * c.marsh,
        b = 104 - 8 * trees + 30 * c.marsh
      if (wet) {
        const t = Math.min(1, (level - h) / 3)
        r = 84 - 48 * t
        g = 184 - 66 * t
        b = 182 - 42 * t
      } else if (local && pathDistance(x, z) < 1.25) {
        r = 226
        g = 192
        b = 123
      } else if (h < level + 1 || (c.coast > 0.5 && h < 15)) {
        r = 221
        g = 195
        b = 134
      } else {
        r += (198 - r) * peak
        g += (187 - g) * peak
        b += (165 - b) * peak
      }
      const k = 4 * (j * width + i)
      image.data[k] = r * light
      image.data[k + 1] = g * light
      image.data[k + 2] = b * light
      image.data[k + 3] = local
        ? 255 * Math.min(1, (68 - Math.max(Math.abs(x), Math.abs(z))) / 9)
        : 255
    }
  }
  ctx.putImageData(image, 0, 0)
  // Small ink silhouettes follow actual high ground and canopy masks.
  if (!local) {
    const rand = randomStream(8721)
    for (let j = 8; j < height; j += 9)
      for (let i = 6; i < width; i += 10) {
        const u = i + rand() * 7,
          t = j + rand() * 5,
          x = x0 + u * step,
          z = z0 + t * step
        if (outside(x, z) > 0 || Math.max(Math.abs(x), Math.abs(z)) < 80) continue
        const y = elevation(x, z)
        const c = climateAt(x, z, y)
        const mountain = y > 72 && rand() < 0.24
        if (
          !mountain &&
          (y > 75 ||
            y < waterLevel(x, z) + 0.6 ||
            Math.max(c.forest, wood(x, z)) * (1 - c.coast) * (1 - c.marsh) < 0.48 + rand() * 0.42)
        )
          continue
        ctx.save()
        ctx.translate(u, t)
        const scale = mountain ? 1 + rand() * 0.6 : 0.38 + rand() * 0.26
        ctx.scale(scale, scale)
        ctx.lineWidth = 1.1
        ctx.strokeStyle = mountain ? '#4a443cba' : '#153d30d6'
        ctx.fillStyle = mountain ? '#f6e4b8ae' : '#a7c57698'
        ctx.beginPath()
        if (mountain) {
          ctx.moveTo(-8, 3)
          ctx.lineTo(-2, -6)
          ctx.lineTo(0, -4)
          ctx.lineTo(2, -9)
          ctx.lineTo(9, 3)
        } else {
          ctx.moveTo(-6, 4)
          ctx.lineTo(-2, -2)
          ctx.lineTo(-4, -2)
          ctx.lineTo(0, -10)
          ctx.lineTo(4, -2)
          ctx.lineTo(2, -2)
          ctx.lineTo(6, 4)
          ctx.closePath()
        }
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = '#203f3899'
        ctx.beginPath()
        ctx.moveTo(0, 3)
        ctx.lineTo(mountain ? 2 : 0, -8)
        ctx.lineTo(mountain ? 9 : 6, 4)
        ctx.fill()
        ctx.restore()
      }
  }
  const bitmap = canvas.transferToImageBitmap()
  self.postMessage({ bitmap, x0, z0, step, local }, { transfer: [bitmap] })
}
const [w, n, e, s] = footprint
raster(-68, -68, 272, 272, 0.5, true)
raster(w, n, Math.ceil((e - w) / 4), Math.ceil((s - n) / 4), 4, false)
