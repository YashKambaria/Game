import type { Library } from '../basin/ecology'
import { backdrop } from '../basin/backdrop'
import type * as T from 'three'
import type { Physics, PlaySurface } from '../../player/form'
import { STEP, presets, type Quality } from '../../../config/game'
import { chunkAt } from '../plan/coordinates'
import { heightAt, type Tile } from './generate'
import { Scheduler, type Policy } from './scheduler'
import { createPool, ChunkResource, type Frame } from './resources'

export class Samples {
  private data: number[] = []
  private cursor = 0
  add(value: number) {
    this.data[this.cursor++ % 240] = value
  }
  stats() {
    const values = this.data.slice().sort((a, b) => a - b)
    const at = (q: number) => values[Math.floor(q * values.length)] ?? 0
    return {
      count: values.length,
      mean: values.reduce((sum, v) => sum + v, 0) / (values.length || 1),
      p50: at(0.5),
      p95: at(0.95),
      p99: at(0.99),
      max: values.at(-1) ?? 0,
    }
  }
}

// Sample velocity on the fixed step, independently of render interpolation.
export function createSurface(config: Policy, ceiling: number) {
  const focus = { x: 0, z: 14, vx: 0, vz: 0, holds: 0, waiting: true }
  const link: { stream?: Scheduler } = {}
  const terrainHandles = new Set<number>()
  const surface: PlaySurface = {
    continuousGround: (a, b) => terrainHandles.has(a) && terrainHandles.has(b),
    ground: (x, z) => heightAt(x, z, config),
    water: () => -Infinity,
    flight: { border: Infinity, ceiling, probe: ceiling + 35 },
    canStep(x, z) {
      const dx = (x - focus.x) / STEP,
        dz = (z - focus.z) / STEP
      focus.x = x
      focus.z = z
      if (Math.hypot(dx, dz) > 32) {
        focus.vx = focus.vz = 0
      } else {
        focus.vx += (dx - focus.vx) * 0.3
        focus.vz += (dz - focus.vz) * 0.3
      }
      // The resident valley can accept input while the first ring builds.
      const resident = config.basin && Math.max(Math.abs(x), Math.abs(z)) < 64
      focus.waiting = !resident && !link.stream?.supported(x, z)
      if (focus.waiting) focus.holds++
      return !focus.waiting
    },
  }
  return { surface, focus, link, config, terrainHandles }
}
export type Area = ReturnType<typeof createSurface>

export function startStream(area: Area, group: T.Group, physics: Physics, library?: Library) {
  const { focus, link, config } = area
  const pool = createPool(area.terrainHandles, config, group, library)
  const relief = config.basin ? backdrop(group, config, pool.soil, pool.water) : null
  const frame: Frame = {
    camera: group.position,
    grid: false,
    installs: 1,
    density: 1,
    range: 49,
    dt: 0,
  }
  const worker = new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' })
  const generation = new Samples(),
    roundTrip = new Samples(),
    uploads = new Samples(),
    frames = new Samples()
  let sent = 0,
    failure = ''
  const scheduler = new Scheduler(config, {
    send(job) {
      sent = performance.now()
      worker.postMessage(job)
    },
    attach(cell, tile) {
      return new ChunkResource(group, cell, config.size, tile, pool, physics, frame)
    },
  })
  link.stream = scheduler
  worker.onmessage = ({ data }: { data: { ms: number; ticket: number; tile: Tile } }) => {
    generation.add(data.ms)
    roundTrip.add(performance.now() - sent)
    scheduler.receive(data.ticket, data.tile)
  }
  worker.onerror = (e) => {
    failure = e.message || 'Terrain worker failed'
  }
  const live = scheduler.live
  let px = Infinity,
    pz = Infinity,
    dx = 0,
    dz = 0
  function tick(dt: number, quality: Quality, paused: boolean, fog: number, camera: T.Vector3) {
    const { x, z, vx, vz } = focus
    if (Math.hypot(x - px, z - pz) > 4 || Math.hypot(vx - dx, vz - dz) > 3) {
      scheduler.plan(x, z, vx, vz)
      px = x
      pz = z
      dx = vx
      dz = vz
    }
    const start = performance.now()
    frame.camera = camera
    frame.installs = 1
    frame.dt = paused ? 0 : dt
    pool.wind.value += frame.dt
    pool.water.uniforms.density.value = fog
    frame.range = presets[quality].range
    frame.density = presets[quality].grass
    const prior = scheduler.generated
    scheduler.pump()
    for (const [key, chunk] of live) chunk.update(scheduler.entries.get(key)!)
    pool.environment?.update(camera, frame)
    relief?.update(live, scheduler.generated + scheduler.evicted, x, z, fog)
    if (prior !== scheduler.generated || !frame.installs) uploads.add(performance.now() - start)
    if (!paused) frames.add(dt * 1000)
  }
  function stats() {
    let triangles = 0,
      physical = 0,
      simulated = 0,
      bytes = 0
    const levels = [0, 0, 0]
    for (const c of live.values()) {
      triangles += c.triangles
      bytes += c.bytes
      physical += Number(c.solid())
      simulated += Number(c.simulated)
      levels[c.level]++
    }
    return {
      ...focus,
      cell: chunkAt([focus.x, focus.z], config.size),
      physical,
      simulated,
      triangles,
      levels,
      bytes,
      active: scheduler.entries.size,
      rendered: live.size,
      queued: scheduler.queued,
      pending: scheduler.pending,
      generated: scheduler.generated,
      evicted: scheduler.evicted,
      discarded: scheduler.discarded,
      generation: generation.stats(),
      roundTrip: roundTrip.stats(),
      uploads: uploads.stats(),
      frames: frames.stats(),
      failure,
      grid: frame.grid,
    }
  }
  return {
    tick,
    stats,
    frame,
    live,
    afterStep() {
      for (const r of live.values()) r.afterStep()
    },
    dispose() {
      link.stream = undefined
      worker.terminate()
      scheduler.dispose()
      relief?.dispose()
      pool.dispose()
    },
  }
}
export type Stream = ReturnType<typeof startStream>
