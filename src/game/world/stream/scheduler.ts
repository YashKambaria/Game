import { outside } from '../plan/frontiers.ts'
import { chunkAt, chunkBounds, type Point } from '../plan/coordinates.ts'
import type { ChunkSource } from '../plan/model.ts'
import { idOf, type Job, type Recipe, type Tile } from './generate.ts'

export interface Policy extends Recipe {
  limit: number
  render: number
  physics: number
  simulation: number
  lookahead: number
}
type Stage = 'queued' | 'generating' | 'prepared' | 'resident' | 'retiring'
export interface Demand {
  cell: Point
  distance: number
  priority: number
  collision: boolean
  simulate: boolean
}
export interface Entry extends Demand {
  stage: Stage
  ticket: number
  tile?: Tile
}
export interface Resource {
  update(demand: Demand): void
  solid(): boolean
  dispose(): void
}
type Port<T extends Resource> = ChunkSource<Job, Tile, T>
const maxPending = 64
export function demandAt(
  config: Policy,
  x: number,
  z: number,
  vx: number,
  vz: number,
  previous?: ReadonlyMap<string, Entry>,
) {
  const { size, render, physics, simulation, lookahead, limit } = config
  const [i, j] = chunkAt([x, z], size)
  const ahead = Math.min(lookahead, (30 * lookahead) / Math.max(1, Math.hypot(vx, vz)))
  const extra = Math.hypot(vx, vz) * ahead
  const buffer = size * 0.12
  const ring = Math.ceil((render + extra + buffer) / size)
  const result: Demand[] = []
  for (let a = i - ring; a <= i + ring; a++)
    for (let b = j - ring; b <= j + ring; b++) {
      const cell: Point = [a, b]
      const [w, n, e, s] = chunkBounds(cell, size)
      if (
        config.basin
          ? outside((w + e) / 2, (n + s) / 2) > size / 2 + 3
          : w >= limit || n >= limit || e <= -limit || s <= -limit
      )
        continue
      const distanceTo = (u: number, v: number) =>
        Math.hypot(Math.max(w - u, 0, u - e), Math.max(n - v, 0, v - s))
      const distance = distanceTo(x, z)
      const predicted = distanceTo(x + vx * ahead, z + vz * ahead)
      // Retain current resources a little longer when reversing direction.
      const prior = previous?.get(idOf(cell))
      const closest = Math.min(distance, predicted)
      if (closest > render + (prior?.stage === 'resident' ? buffer : 0)) continue
      const collision = closest <= physics + (prior?.collision ? buffer : 0)
      result.push({
        cell,
        distance,
        collision,
        simulate: distance <= simulation + (prior?.simulate ? buffer : 0),
        priority: distance < 5 ? distance : 10 + Math.min(distance, predicted + 12),
      })
    }
  return result.sort((a, b) => a.priority - b.priority)
}

// One outstanding worker request and at most one prepared result.
// Recompute priorities from the live window instead of accumulating requests.
export class Scheduler<T extends Resource = Resource> {
  readonly entries = new Map<string, Entry>()
  readonly live = new Map<string, T>()
  private active?: Entry
  private prepared?: Entry
  private ticket = 0
  discarded = 0
  generated = 0
  evicted = 0
  queued = 0
  readonly config: Policy
  private port: Port<T>
  constructor(config: Policy, port: Port<T>) {
    if (
      !(
        config.render >= config.physics &&
        config.physics >= config.simulation &&
        config.simulation >= 5 &&
        config.lookahead >= 0 &&
        config.limit > 0 &&
        Number.isFinite(config.render + config.lookahead)
      )
    )
      throw Error('Invalid streaming radii')
    this.config = config
    this.port = port
  }
  plan(x: number, z: number, vx: number, vz: number) {
    const demand = demandAt(this.config, x, z, vx, vz, this.entries).slice(0, maxPending)
    const wanted = new Set(demand.map((d) => idOf(d.cell)))
    for (const [key, e] of this.entries) {
      if (wanted.has(key)) continue
      e.stage = 'retiring'
      this.entries.delete(key)
      const resource = this.live.get(key)
      if (resource) {
        resource.dispose()
        this.live.delete(key)
        this.evicted++
      }
      if (this.prepared === e) this.prepared = undefined
    }
    let pending = 0
    for (const d of demand) {
      const key = idOf(d.cell),
        e = this.entries.get(key)
      if (e) {
        Object.assign(e, d)
        if (e.stage === 'queued') pending++
      } else {
        this.entries.set(key, { ...d, stage: 'queued', ticket: 0 })
        pending++
      }
    }
    this.queued = pending
  }
  receive(ticket: number, tile: Tile) {
    const e = this.active
    if (!e || ticket !== e.ticket) {
      this.discarded++
      return
    }
    this.active = undefined
    if (e.stage === 'retiring') {
      this.discarded++
      return
    }
    e.stage = 'prepared'
    e.tile = tile
    this.prepared = e
  }
  pump() {
    const e = this.prepared
    if (e) {
      const key = idOf(e.cell)
      this.live.set(key, this.port.attach(e.cell, e.tile!))
      e.tile = undefined
      e.stage = 'resident'
      this.prepared = undefined
      this.generated++
    }
    if (this.active || !this.queued) return
    let best: Entry | undefined
    for (const candidate of this.entries.values()) {
      if (candidate.stage === 'queued' && (!best || candidate.priority < best.priority))
        best = candidate
    }
    if (!best) return
    this.queued--
    this.active = best
    best.stage = 'generating'
    best.ticket = ++this.ticket
    const { size, seed, basin } = this.config
    this.port.send({ cell: best.cell, size, seed, basin, ticket: best.ticket })
  }
  get pending() {
    return this.queued + Number(!!this.active) + Number(!!this.prepared)
  }
  // Guard the whole body plus a fixed tick of motion, even across diagonal corners.
  supported(x: number, z: number) {
    const { size } = this.config
    const loX = Math.floor((x - 2) / size),
      hiX = Math.floor((x + 2) / size)
    const loZ = Math.floor((z - 2) / size),
      hiZ = Math.floor((z + 2) / size)
    for (let i = loX; i <= hiX; i++)
      for (let j = loZ; j <= hiZ; j++) if (!this.live.get(i + ',' + j)?.solid()) return false
    return true
  }
  dispose() {
    for (const r of this.live.values()) r.dispose()
    this.live.clear()
    this.entries.clear()
    this.active = this.prepared = undefined
    this.queued = 0
  }
}
