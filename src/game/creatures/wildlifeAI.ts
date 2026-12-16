import { activityAt, type Sense } from './ecosystem.ts'
import { randomStream } from '../../utils/math.ts'
import { seedFor, type Point } from '../world/plan/coordinates.ts'
import { climateAt, outside } from '../world/plan/frontiers.ts'
import { wood, sites } from '../world/basin/routes.ts'
import { forestWeight, reserved, spire } from '../world/region.ts'

export const ecology = {
  rabbit: {
    limit: 6,
    range: 52,
    territory: 9,
    notice: 5,
    radius: 0.26,
    speed: 2.35,
    rest: 'sit',
    inspect: 'sniff',
    travel: 'hop',
  },
  wolf: {
    limit: 3,
    range: 61,
    territory: 16,
    notice: 9,
    radius: 0.56,
    speed: 2.8,
    rest: 'sit',
    inspect: 'sniff',
    travel: 'trot',
  },
  eagle: {
    limit: 2,
    range: 78,
    territory: 20,
    notice: 8,
    radius: 1.15,
    speed: 7,
    rest: 'perch',
    inspect: 'lookAround',
    travel: 'flap',
  },
}
export type Kind = keyof typeof ecology
export const kinds = Object.keys(ecology) as Kind[]
export type Position = { x: number; y: number; z: number }
export interface Habitat {
  height: (x: number, z: number) => number
  water: (x: number, z: number) => number
  supported: (x: number, z: number) => boolean
  clear: (from: Position, to: Position, radius: number, walking?: boolean) => boolean
}
export type Nest = Position & {
  kind: Kind
  id: string
  seed: number
  owner: string
  resident: boolean
}
const anchors: [Kind, number, number][] = [
  ['rabbit', -1.2, 10.6],
  ['rabbit', -5, 8],
  ['wolf', -29.7, 4.88],
  ['eagle', spire.x, spire.z],
  ['wolf', -25, 9],
  ['rabbit', -32, 11],
]
export function suitable(kind: Kind, x: number, z: number, y: number) {
  const core = Math.max(Math.abs(x), Math.abs(z)) < 68
  const c = climateAt(x, z, y)
  const trees = core ? forestWeight(x, z) : Math.max(wood(x, z), c.forest)
  if (outside(x, z) || c.marsh > 0.75 || c.coast > 0.85) return false
  if (kind === 'wolf') return trees > 0.31 || c.upland > 0.45
  if (kind === 'rabbit') return c.upland < 0.6 && y < 47
  return y > 9 && trees < 0.62
}
// Stable candidates belong to one signed tile. Live occupancy never affects the seed.
export function nests(cell: Point, size: number, seed: number, height: Habitat['height']) {
  const owner = cell.join(','),
    result: Nest[] = []
  function add(kind: Kind, x: number, z: number, key: string, resident = false) {
    const id = owner + '/' + key
    const y = resident && kind === 'eagle' ? spire.y + 0.05 : height(x, z)
    if (resident || suitable(kind, x, z, y))
      result.push({ id, kind, x, y, z, seed: seedFor(seed, id), owner, resident })
  }
  anchors.forEach(([kind, x, z], i) => {
    if (Math.floor(x / size) === cell[0] && Math.floor(z / size) === cell[1])
      add(kind, x, z, 'home' + i, true)
  })
  const rng = randomStream(seedFor(seed, 'fauna', cell))
  for (let i = 0; i < 36; i++) {
    const x = (cell[0] + ((i % 6) + 0.18 + 0.64 * rng()) / 6) * size,
      z = (cell[1] + (Math.floor(i / 6) + 0.18 + 0.64 * rng()) / 6) * size
    if (outside(x, z) || reserved(x, z) || sites.some((p) => Math.hypot(x - p.x, z - p.z) < 10))
      continue
    const roll = rng()
    const kind = roll < 0.24 ? 'eagle' : roll < 0.61 ? 'wolf' : 'rabbit'
    add(kind, x, z, String(i))
    if (
      kind !== 'eagle' &&
      i % 3 === 0 &&
      !reserved(x + 3, z + 2) &&
      !sites.some((p) => Math.hypot(x + 3 - p.x, z + 2 - p.z) < 10)
    )
      add(kind, x + 3, z + 2, 'pair' + i)
  }
  return result
}
export function footing(h: Habitat, x: number, z: number, r: number) {
  if (!h.supported(x, z) || outside(x, z)) return
  const y = h.height(x, z)
  if (!Number.isFinite(y) || y < h.water(x, z) + 0.18) return
  const dx = (h.height(x - r, z) - h.height(x + r, z)) / (2 * r)
  const dz = (h.height(x, z - r) - h.height(x, z + r)) / (2 * r)
  if (Math.hypot(dx, dz) > 0.43) return
  return { x, y, z, dx, dz }
}
export function safe(h: Habitat, n: Nest) {
  const r = ecology[n.kind].radius
  if (n.resident && n.kind === 'eagle') return h.supported(n.x, n.z) && h.clear(n, n, 0.55)
  return !!footing(h, n.x, n.z, r) && h.clear(n, n, r)
}
export const cadence = (d: number) => (d < 16 ? 0.065 : d < 36 ? 0.125 : 0.24)
export const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const angle = (v: number) => Math.atan2(Math.sin(v), Math.cos(v))

// Preflight a closed route before leaving the perch. Vary bearing and radius
// between trips. Vertical approach speed falls to zero at touchdown.
export function circuit(n: Nest, bearing: number, radius: number) {
  const duration = (2 * Math.PI * radius) / ecology.eagle.speed
  return {
    duration,
    point(t: number) {
      const a = (t - Math.sin(t * 2 * Math.PI) * 0.11) * Math.PI * 2
      return {
        x: n.x + radius * (Math.cos(bearing + a) - Math.cos(bearing)),
        z: n.z + radius * (Math.sin(bearing + a) - Math.sin(bearing)),
        y: n.y + 12 * Math.sin(Math.PI * t) ** 1.18,
      }
    },
  }
}
export function animal(n: Nest) {
  const cfg = ecology[n.kind],
    rand = randomStream(n.seed)
  let heading = rand() * Math.PI * 2,
    remaining = 1 + rand() * 3,
    goal = heading
  let route: ReturnType<typeof circuit> | undefined,
    elapsed = 0
  const a = {
    x: n.x,
    y: n.y,
    z: n.z,
    dx: 0,
    dz: 0,
    yaw: heading,
    roll: 0,
    pitch: 0,
    speed: 0,
    clip: cfg.rest,
    state: 'rest',
    aware: false,
    avoided: 0,
    target: '',
    sense: '',
    role: '',
  }
  const set = (state: string, clip: string, time: number, speed = 0) => {
    a.state = state
    a.clip = clip
    remaining = time
    a.speed = speed
  }
  let stimulus: Sense | undefined,
    cover: Position | undefined,
    activity = 1
  let reacting = false,
    cooldown = 0,
    sensed = false
  let lastResponse: Sense['role'] | undefined
  let lastForm: Sense['kind'] | undefined
  function perceive(
    signal: Sense | undefined,
    day: number,
    refuge?: Position,
    form?: Sense['kind'],
  ) {
    sensed = true
    activity = activityAt(n.kind, day)
    const shifted = lastForm !== form && (stimulus?.id === 'player' || signal?.id === 'player')
    if (shifted) unseen = 1
    lastForm = form
    // Do not let a lower-priority contact inherit an active chase.
    const changed = reacting && signal && signal.role !== stimulus?.role
    const urgent =
      signal?.role === 'predator' || signal?.role === 'prey' || signal?.role === 'territorial'
    if (!shifted && changed && !urgent && stimulus?.role !== 'friendly') {
      signal = undefined
    }
    const spotted =
      a.state === 'investigate' &&
      signal?.role === 'predator' &&
      signal.source === 'sight' &&
      n.kind === 'wolf'
    if (shifted || (changed && signal) || spotted || (urgent && lastResponse !== signal?.role)) {
      if (reacting) {
        remaining = 0
        reacting = false
      }
      cooldown = 0
    }
    stimulus = signal
    a.aware = !!signal
    a.target = signal?.id ?? ''
    a.role = signal?.role ?? ''
    a.sense = signal?.source ?? ''
    if (!reacting || signal?.role === 'prey') cover = refuge
  }
  function fly(h: Habitat, dt: number) {
    if (!route) {
      if (remaining > 0) return
      const path = circuit(
        n,
        n.resident ? (rand() < 0.5 ? 0 : Math.PI) : rand() * 6.28,
        7 + rand() * 4,
      )
      let prev: Position = n
      for (let i = 1; i <= 32; i++) {
        const p = path.point(i / 32)
        if (
          !h.supported(p.x, p.z) ||
          p.y + 0.04 < h.height(p.x, p.z) ||
          !h.clear(prev, p, i < 4 || i > 29 ? 0.54 : cfg.radius)
        ) {
          a.avoided++
          remaining = 2
          return
        }
        prev = p
      }
      route = path
      elapsed = 0
    }
    elapsed += dt
    const t = Math.min(1, elapsed / route.duration),
      p = route.point(t)
    a.yaw += angle(Math.atan2(a.x - p.x, a.z - p.z) - a.yaw)
    heading = a.yaw
    Object.assign(a, p)
    a.roll = -0.31 * Math.sin(t * Math.PI)
    a.pitch = 0.21 * Math.sin(t * 2 * Math.PI)
    const clip = t < 0.1 ? 'takeoff' : t < 0.38 ? 'flap' : t < 0.91 ? 'glide' : 'land'
    if (clip === 'glide' && stimulus?.role === 'territorial')
      set('territorial', 'flap', 0, cfg.speed)
    else if (clip === 'glide' && stimulus?.role === 'predator')
      set('investigate', 'glide', 0, cfg.speed)
    else set(clip, clip, 0, cfg.speed)
    if (t === 1) {
      route = undefined
      set('rest', 'perch', (3 + rand() * 6) / activity)
    }
  }
  // Keep motion independent of bite timing. A cornered hare can turn along
  // its territory boundary instead of treating a blocked step as safety.
  let effort = 0,
    recovery = 0,
    unseen = 0
  function chase(h: Habitat, signal: Sense, dt: number, fleeing: boolean) {
    const prey = signal.target
    const gap = distance(a, prey)
    const safeCover =
      fleeing && cover && distance(a, cover) > 0.7 && distance(cover, prey) > gap + 0.6
    const aim = safeCover ? cover! : prey
    goal = Math.atan2(a.x - aim.x, a.z - aim.z) + (fleeing && !safeCover ? Math.PI : 0)
    const speed = fleeing ? 4.6 : Math.min(5.3, Math.max(0, gap - 0.94) / dt)
    set(
      fleeing ? 'flee' : 'pursue',
      fleeing ? 'fastHop' : speed > 3 ? 'run' : speed ? 'trot' : 'sniff',
      1,
      speed,
    )
    if (!speed) {
      a.yaw = heading = goal
      return
    }
    const stride = dt * speed
    let best = -Infinity,
      chosen: ReturnType<typeof footing>
    for (const turn of [0, 0.65, -0.65, 1.32, -1.32, 1.95, -1.95, 2.6, -2.6, Math.PI]) {
      const dir = goal + turn
      const x = a.x - Math.sin(dir) * stride,
        z = a.z - Math.cos(dir) * stride
      const home = Math.hypot(x - n.x, z - n.z)
      if (home > cfg.territory + 0.9) continue
      const score =
        Math.cos(turn) +
        0.35 * Math.cos(dir - heading) -
        Math.max(0, home - cfg.territory + 0.6) * 0.55
      if (score <= best) continue
      const p = footing(h, x, z, cfg.radius)
      if (!p || Math.abs(p.y - a.y) > stride * 0.53 || !h.clear(a, p, cfg.radius, true)) continue
      best = score
      chosen = p
      a.yaw = dir
      if (!turn && home < cfg.territory - 1) break
    }
    if (chosen) {
      heading = a.yaw
      Object.assign(a, chosen)
    } else {
      a.avoided++
      a.speed = 0
      a.clip = fleeing ? 'crouch' : 'sniff'
    }
  }
  function update(h: Habitat, player: Position, dt: number) {
    remaining -= dt
    cooldown = Math.max(0, cooldown - dt)
    const signal = stimulus
    recovery = Math.max(0, recovery - dt)
    const fleeing = n.kind === 'rabbit' && signal?.role === 'prey'
    const hunting =
      n.kind === 'wolf' &&
      signal?.role === 'predator' &&
      (signal.source !== 'scent' || a.state === 'pursue')
    if (hunting && !recovery && (effort >= 10 || distance(n, signal.target) > cfg.territory + 1)) {
      recovery = 3
      effort = 0
      goal = Math.atan2(a.x - n.x, a.z - n.z)
      set('return', cfg.travel, 3, cfg.speed)
    }
    if (signal && (fleeing || (hunting && !recovery))) {
      reacting = false
      unseen = 0
      if (hunting)
        effort = distance(a, signal.target) > 1.5 ? effort + dt : Math.max(0, effort - dt)
      chase(h, signal, dt, fleeing)
      return
    }
    effort = Math.max(0, effort - dt * 2)
    if (a.state === 'flee') {
      unseen += dt
      if (!signal && unseen < 0.65) {
        a.speed = 0
        a.clip = 'lookAround'
        return
      }
      set('hide', 'crouch', 2.6)
      cooldown = 2.6
    }
    if (a.state === 'pursue') set('return', cfg.travel, 2.4, cfg.speed)
    const noticed = !sensed && distance(a, player) < cfg.notice
    if (!sensed) {
      if (noticed && !a.aware && !route)
        set('alert', n.kind === 'wolf' ? 'idle' : 'lookAround', 1.15)
      a.aware = noticed
    }
    const face = (p: Position) => Math.atan2(a.x - p.x, a.z - p.z)
    const edge = distance(n, a) > cfg.territory * 0.88
    if (reacting && (remaining <= 0 || edge || !signal)) {
      reacting = false
      cooldown = 5
      if (n.kind === 'eagle') remaining = 0
      else if (edge) {
        goal = face(n)
        set('return', cfg.travel, 2.4, cfg.speed)
      } else set('idle', 'idle', 0.8)
    }
    if (!recovery && signal && !route && !reacting && !cooldown && !edge && a.state !== 'avoid') {
      lastResponse = signal.role
      reacting = true
      if (signal.role === 'territorial')
        set('territorial', n.kind === 'wolf' ? 'howl' : 'stretch', 2.2)
      else if (signal.source === 'scent') set('investigate', 'sniff', 1.7)
      else if (signal.role === 'friendly') set('regroup', cfg.travel, 1.6, cfg.speed)
      else
        set(
          signal.role === 'predator' ? 'investigate' : 'alert',
          n.kind === 'wolf' ? 'idle' : 'lookAround',
          1.25,
        )
    }
    if (reacting && signal) {
      goal = face(signal.target)
      if (a.state === 'regroup' && distance(a, signal.target) < 2.8)
        set('idle', 'idle', Math.min(remaining, 0.5))
    } else if (a.state === 'alert' && remaining > 0) goal = face(player)
    else if (n.kind === 'eagle') {
      if (remaining <= 0 && !route && !signal && rand() > activity) set('rest', 'perch', 5)
      fly(h, dt)
      return
    } else if (remaining <= 0) {
      const home = distance(n, a) > cfg.territory * 0.7 || !suitable(n.kind, a.x, a.z, a.y)
      if (!home && !noticed && rand() < 1 - 0.56 * activity) {
        const choice = rand()
        if (choice < 0.35) set('rest', cfg.rest, 2 + rand() * 4)
        else if (choice < 0.7) set('idle', 'idle', 1 + rand() * 2)
        else set('forage', cfg.inspect, 1.9)
      } else {
        goal = home
          ? Math.atan2(a.x - n.x, a.z - n.z)
          : noticed
            ? Math.atan2(player.x - a.x, player.z - a.z)
            : heading + (rand() - 0.5) * 3.6
        const walk = n.kind === 'wolf' && rand() < 0.5
        set(
          home ? 'return' : n.kind === 'wolf' ? 'patrol' : 'wander',
          walk ? 'walk' : cfg.travel,
          1.1 + rand() * 2.1,
          walk ? 1.35 : cfg.speed,
        )
      }
    }
    if (a.state === 'return') {
      goal = face(n)
      if (distance(n, a) < 0.8) set('idle', 'idle', 1)
    }
    heading += angle(goal - heading) * Math.min(1, dt * 5)
    a.yaw = heading
    if (!a.speed) return
    const length = dt * a.speed
    const x = a.x - Math.sin(heading) * length,
      z = a.z - Math.cos(heading) * length
    const p = footing(h, x, z, cfg.radius)
    if (
      !p ||
      (!suitable(n.kind, x, z, p.y) && Math.hypot(x - n.x, z - n.z) >= distance(n, a)) ||
      Math.abs(p.y - a.y) > length * 0.53 ||
      Math.hypot(x - n.x, z - n.z) > cfg.territory + 1 ||
      !h.clear(a, p, cfg.radius, true)
    ) {
      a.avoided++
      reacting = false
      cooldown = 1.25
      goal = heading + Math.PI * (0.55 + rand() * 0.75)
      set('avoid', 'idle', 0.55)
      return
    }
    Object.assign(a, p)
  }
  function disengage(delay: number) {
    if (n.kind === 'eagle') return // Resume the collision-checked circuit.
    reacting = false
    cooldown = delay
    heading = a.yaw
    goal = heading + Math.PI
    set('withdraw', cfg.travel, 1.1, cfg.speed)
  }
  return { n, a, update, perceive, disengage }
}

export type Agent = ReturnType<typeof animal>
// The flight footprint follows the ground under the camera, bounded by the
// collision ring. Interactions and sight still use true 3D distances.
export function inView(kind: Kind, at: Position, eye: Position, flying: boolean) {
  return flying
    ? Math.hypot(at.x - eye.x, at.z - eye.z) < 112
    : distance(at, eye) < ecology[kind].range
}
export function population() {
  const live = new Map<string, Agent>()
  const tiles = new Map<string, Nest[]>()
  let first = true
  function refresh(
    owners: Map<string, Point>,
    size: number,
    seed: number,
    h: Habitat,
    player: Position,
    visible: (p: Position) => boolean = () => false,
    heading?: number,
  ) {
    const flying = heading !== undefined
    const lateral = (n: Position) => Math.hypot(n.x - player.x, n.z - player.z)
    const forward = (n: Position) =>
      (n.x - player.x) * Math.sin(heading ?? 0) - (n.z - player.z) * Math.cos(heading ?? 0)
    const score = (n: Position) =>
      flying ? Math.abs(forward(n) - 46) + 0.55 * lateral(n) : distance(n, player)
    for (const key of tiles.keys()) if (!owners.has(key)) tiles.delete(key)
    for (const [key, cell] of owners)
      if (!tiles.has(key)) tiles.set(key, nests(cell, size, seed, h.height))
    for (const [id, { n }] of live) {
      if (
        !tiles.has(n.owner) ||
        (flying
          ? lateral(n) > 100 || forward(n) < -46
          : distance(n, player) > ecology[n.kind].range + 15)
      )
        live.delete(id)
    }
    const counts = { rabbit: 0, wolf: 0, eagle: 0 }
    for (const { n } of live.values()) counts[n.kind]++
    const nearby = Array.from(tiles.values())
      .flat()
      .filter((n) =>
        flying ? lateral(n) < 90 && forward(n) > -32 : distance(n, player) < ecology[n.kind].range,
      )
    nearby.sort(
      (a, b) =>
        Number(b.resident) - Number(a.resident) || score(a) - score(b) || a.id.localeCompare(b.id),
    )
    for (const n of nearby) {
      if (live.has(n.id) || counts[n.kind] >= ecology[n.kind].limit) continue
      if (!first && (distance(n, player) < 19 || (distance(n, player) < 38 && visible(n)))) continue
      // Only the initial clearing residents may start inside the exclusion radius.
      if (first && distance(n, player) < (n.resident ? 2.2 : 19)) continue
      if (Array.from(live.values()).some((v) => distance(v.a, n) < 2.2) || !safe(h, n)) continue
      const agent = animal(n)
      if (n.kind !== 'eagle') Object.assign(agent.a, footing(h, n.x, n.z, ecology[n.kind].radius))
      live.set(n.id, agent)
      counts[n.kind]++
    }
    if (owners.size) first = false
  }
  return { live, refresh }
}
