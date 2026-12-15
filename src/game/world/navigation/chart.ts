import { profileKey } from '../../core/mode.ts'
import { world, regionAt } from '../plan/registry'
import { footprint, perimeter, approaches } from '../plan/frontiers'
import type { Point } from '../plan/coordinates'
import { paths } from '../basin/routes'
import { locations, useDiscovery } from '../discovery'
import { cell, cols, rows, west, north, Exploration, project, type View } from './grid'
import { pose } from './pose'

const saveKey = profileKey('primal.exploration.v1')
type Layer = { bitmap: ImageBitmap; x0: number; z0: number; step: number; local: boolean }
type Context = CanvasRenderingContext2D
function path(ctx: Context, points: readonly Point[]) {
  ctx.beginPath()
  points.forEach(([x, z]) => ctx.lineTo(x, z))
}
function label(ctx: Context, text: string, x: number, z: number) {
  ctx.lineWidth = 3
  ctx.strokeStyle = '#0b222adc'
  ctx.strokeText(text, x, z)
  ctx.fillText(text, x, z)
}
function marker(ctx: Context, x: number, y: number, color: string, r: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.PI / 4)
  ctx.fillStyle = color
  ctx.strokeStyle = '#172d32'
  ctx.lineWidth = 2
  ctx.fillRect(-r, -r, 2 * r, 2 * r)
  ctx.strokeRect(-r, -r, 2 * r, 2 * r)
  ctx.restore()
}
export function createChart(redraw: () => void) {
  const fog = document.createElement('canvas')
  fog.width = cols
  fog.height = rows
  const mask = fog.getContext('2d')!
  mask.fillStyle = '#102e408d'
  mask.fillRect(0, 0, cols, rows)
  let grid: Exploration
  try {
    grid = new Exploration(localStorage.getItem(saveKey))
  } catch {
    grid = new Exploration()
  }
  const clear = (i: number, j: number) => mask.clearRect(i, j, 1, 1)
  for (let k = 0; k < cols * rows; k++) if (grid.has(k)) clear(k % cols, Math.floor(k / cols))
  // Older saves retain their visited sites even before grid-based exploration.
  const seen = useDiscovery.getState().seen
  let dirty = false
  for (const p of locations) if (seen[p.id] && grid.reveal(p.x, p.z, false, clear)) dirty = true
  function flush() {
    if (!dirty) return
    try {
      localStorage.setItem(saveKey, grid.encode())
      dirty = false
    } catch {
      /* Session only. */
    }
  }
  const timer = window.setInterval(flush, 2500)
  window.addEventListener('pagehide', flush)
  const layers: Layer[] = []
  const worker = new Worker(new URL('./relief.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<Layer>) => {
    layers.unshift(data)
    if (!data.local) worker.terminate()
    redraw()
  }
  function draw(
    ctx: Context,
    v: View,
    w: number,
    h: number,
    pin: Point | null,
    mini: boolean,
    goal: Point | null,
  ) {
    const s = v.scale
    ctx.save()
    ctx.fillStyle = '#102932'
    ctx.fillRect(0, 0, w, h)
    ctx.translate(w / 2, h / 2)
    ctx.save()
    ctx.scale(s, s)
    ctx.translate(-v.x, -v.z)
    // Unavailable land is hatched. Fog only dims the playable relief.
    if (!mini) {
      ctx.lineWidth = 1 / s
      ctx.strokeStyle = '#d8c28e0c'
      ctx.beginPath()
      for (let i = -w - h; i <= w + h; i += 12) {
        ctx.moveTo(v.x + i / s, v.z - h / s)
        ctx.lineTo(v.x + (i + h) / s, v.z + h / s)
      }
      ctx.stroke()
    }
    path(ctx, perimeter)
    ctx.closePath()
    ctx.fillStyle = '#647d67'
    ctx.fill()
    ctx.strokeStyle = '#eed6a0'
    ctx.lineWidth = 3 / s
    ctx.stroke()
    ctx.clip()
    for (const l of layers)
      ctx.drawImage(l.bitmap, l.x0, l.z0, l.bitmap.width * l.step, l.bitmap.height * l.step)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    for (const points of paths) {
      path(ctx, points)
      ctx.strokeStyle = '#75533599'
      ctx.lineWidth = 2.8 / s
      ctx.stroke()
      ctx.strokeStyle = '#efd491'
      ctx.lineWidth = 1.4 / s
      ctx.stroke()
    }
    ctx.drawImage(fog, west, north, cols * cell, rows * cell)
    const home = world.regions.find((r) => r.id === 'heartlands')!
    path(ctx, home.polygon)
    ctx.closePath()
    ctx.setLineDash([6 / s, 5 / s])
    ctx.lineWidth = 1.6 / s
    ctx.strokeStyle = '#ffefd5df'
    ctx.stroke()
    ctx.restore()
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    if (!mini) {
      ctx.fillStyle = '#feeac2'
      ctx.font = 'bold 13px Georgia'
      const regions = [
        ...approaches.map((a) => ({ id: a.region, x: a.x, z: a.z - 70 })),
        { id: 'heartlands', x: 0, z: -460 },
      ]
      for (const a of regions) {
        const [u, t] = project(v, [a.x, a.z])
        label(ctx, world.regions.find((r) => r.id === a.id)!.name.toUpperCase(), u, t)
      }
    }
    const [px, py] = project(v, [pose.x, pose.z])
    const known = useDiscovery.getState().seen
    const names: { x: number; y: number }[] = []
    for (const p of locations) {
      if (!known[p.id]) continue
      const [x, y] = project(v, [p.x, p.z])
      if (Math.abs(x) > w / 2 || Math.abs(y) > h / 2) continue
      marker(ctx, x, y, '#ffda8b', mini ? 3 : 5)
      if (
        !mini &&
        (s > 1 || Math.hypot(x - px, y - py) > 17) &&
        !names.some((q) => Math.abs(q.x - x) < 128 && Math.abs(q.y - y) < 23)
      ) {
        names.push({ x, y })
        ctx.font = '14px Georgia'
        ctx.fillStyle = '#fff5d9'
        label(ctx, p.name, x, y + 26)
      }
    }
    for (const target of [pin, goal]) {
      if (!target) continue
      const quest = target === goal
      let [x, y] = project(v, target)
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(x, y)
      ctx.strokeStyle = quest ? '#ffcb58' : '#93ffff'
      ctx.setLineDash([4, 5])
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.setLineDash([])
      if (mini) {
        const f = Math.min(1, (w / 2 - 11) / Math.hypot(x, y))
        x *= f
        y *= f
      }
      if (quest) {
        ctx.font = (mini ? 'bold 20px' : 'bold 30px') + ' Georgia'
        ctx.fillStyle = '#ffce63'
        label(ctx, '✦', x, y + (mini ? 7 : 10))
      } else marker(ctx, x, y, '#6ffff2', mini ? 5 : 8)
    }
    ctx.translate(px, py)
    ctx.rotate(pose.heading)
    ctx.beginPath()
    ctx.moveTo(0, -13)
    ctx.lineTo(9, 10)
    ctx.lineTo(0, 6)
    ctx.lineTo(-9, 10)
    ctx.closePath()
    ctx.lineWidth = 3
    ctx.strokeStyle = '#12363b'
    ctx.stroke()
    ctx.fillStyle = '#fff6d8'
    ctx.fill()
    ctx.restore()
  }
  return {
    draw,
    flush,
    reveal() {
      if (pose.ready && grid.reveal(pose.x, pose.z, pose.flying, clear)) dirty = true
    },
    dispose() {
      clearInterval(timer)
      window.removeEventListener('pagehide', flush)
      flush()
      worker.terminate()
      for (const l of layers) l.bitmap.close()
    },
  }
}
export function regionLabel() {
  return Math.max(Math.abs(pose.x), Math.abs(pose.z)) < 68
    ? 'Emerald Valley'
    : (regionAt([pose.x, pose.z])?.name ?? 'Aetheria')
}
export function overview(w: number, h: number): View {
  const [x, z, u, t] = footprint
  return {
    x: (x + u) / 2,
    z: (z + t) / 2,
    scale: Math.min((w - 104) / (u - x), (h - 108) / (t - z)),
  }
}
