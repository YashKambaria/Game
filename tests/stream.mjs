import { current } from '../src/game/world/currents.ts'
import { riverX } from '../src/game/world/region.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { climateAt, outside, perimeter } from '../src/game/world/plan/frontiers.ts'
import { regionAt, world } from '../src/game/world/plan/registry.ts'
import { chunkAt, targets } from '../src/game/world/plan/coordinates.ts'
import {
  generate,
  topology,
  heightAt,
  idOf,
  resolution as n,
} from '../src/game/world/stream/generate.ts'
import { Scheduler, demandAt } from '../src/game/world/stream/scheduler.ts'

import {
  basinGround,
  elevation,
  inset,
  inPatch,
  waterLevel,
} from '../src/game/world/basin/field.ts'
import { stitch } from '../src/game/world/basin/stitch.ts'
import { paths, road, sites, silverflow, brook, outlet } from '../src/game/world/basin/routes.ts'

const size = targets.chunk
const policy = {
  size,
  seed: world.seed,
  limit: world.bounds[2],
  render: size * 2.4,
  physics: size * 0.8,
  simulation: size * 0.38,
  lookahead: 2,
}
const stride = n + 1

test('seeded negative tiles regenerate independently of order with half-open scatter ownership', () => {
  const a = generate([-1, -1], policy)
  const b = generate([0, -1], policy)
  assert.deepEqual(a, generate([-1, -1], policy))
  assert.notDeepEqual(b.positions, generate([0, -1], { ...policy, seed: 10 }).positions)
  const roots = new Set()
  for (const [x, t] of [
    [-size, a],
    [0, b],
  ]) {
    for (const items of [t.trees, t.grass]) {
      for (let k = 0; k < items.length; k += 5) {
        const px = x + items[k],
          pz = items[k + 2] - size
        assert.deepEqual(chunkAt([px, pz]), [x / size, -1])
        const key = px + ',' + pz
        assert(!roots.has(key))
        roots.add(key)
        assert.ok(Math.abs(heightAt(px, pz, policy) - items[k + 1]) < 0.00002)
      }
    }
  }
})
test('identical heights, surface colours and halo normals across signed edges and distant corners', () => {
  for (const cell of [
    [-1, -1],
    [0, 0],
    [116, -117],
  ]) {
    const a = generate(cell, policy)
    for (const axis of [0, 1]) {
      const other = [...cell]
      other[axis]++
      const b = generate(other, policy)
      for (let i = 0; i <= n; i++) {
        const start = axis ? i : i * stride,
          end = start + (axis ? n * stride : n)
        assert.equal(a.positions[end * 3 + 1], b.positions[start * 3 + 1])
        for (const attr of ['colors', 'normals'])
          assert.deepEqual(
            a[attr].slice(end * 3, end * 3 + 3),
            b[attr].slice(start * 3, start * 3 + 3),
          )
      }
    }
  }
})
test('all LODs have positive area, no internal open edges and identical unit borders', () => {
  for (const step of [1, 2, 4]) {
    const mesh = topology(step)
    const edges = new Map()
    let area = 0
    for (let i = 0; i < mesh.length; i += 3) {
      const [a, b, c] = mesh.subarray(i, i + 3)
      const z = (k) => Math.floor(k / stride)
      const twice =
        (z(b) - z(a)) * ((c % stride) - (a % stride)) -
        (z(c) - z(a)) * ((b % stride) - (a % stride))
      assert(twice > 0)
      area += twice / 2
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
      ]) {
        assert(u < stride * stride)
        const key = Math.min(u, v) + ',' + Math.max(u, v)
        edges.set(key, (edges.get(key) ?? 0) + 1)
      }
    }
    assert.equal(area, n * n)
    for (let i = 0; i < n; i++) {
      for (const [a, d] of [
        [i, 1],
        [n * stride + i, 1],
        [i * stride, stride],
        [i * stride + n, stride],
      ]) {
        const key = a + ',' + (a + d)
        assert.equal(edges.get(key), 1)
        edges.delete(key)
      }
    }
    assert([...edges.values()].every((v) => v === 2))
  }
})
test('ground probes interpolate both halves of the actual collision triangle pair', () => {
  const t = generate([-2, 0], policy),
    step = size / n
  for (const [u, v] of [
    [0.1, 0.7],
    [0.9, 0.5],
    [0.5, 0.5],
  ]) {
    const h = (i) => t.positions[3 * (12 * stride + 27 + i) + 1]
    const a =
      u + v <= 1
        ? h(0) * (1 - u - v) + h(1) * u + h(stride) * v
        : h(1) * (1 - v) + h(stride) * (1 - u) + h(stride + 1) * (u + v - 1)
    assert(Math.abs(a - heightAt(-2 * size + (27 + u) * step, (12 + v) * step, policy)) < 1e-10)
  }
})
test('single-precision spacing at the world limits stays below a millimetre', () => {
  for (const x of world.bounds) {
    const bits = new Uint32Array(new Float32Array([x]).buffer)
    bits[0]++
    assert.equal(Math.abs(new Float32Array(bits.buffer)[0] - x), 1 / 1024)
  }
})
test('velocity adds forward collision and draw coverage without taking away support behind', () => {
  const plan = (speed) => demandAt(policy, 100, 8, speed, 0)
  const ahead = plan(30),
    back = plan(-30)
  const find = (all, key) => all.find((d) => idOf(d.cell) === key)
  assert(!find(plan(0), '2,0').collision)
  assert(find(ahead, '2,0').collision)
  assert(!find(back, '2,0').collision)
  assert(find(back, '-1,0').collision)
  assert(ahead.some((d) => !find(back, idOf(d.cell))))
  assert.deepEqual(ahead, plan(300))
  for (const d of plan(0)) assert(find(ahead, idOf(d.cell)))
  for (const d of back) if (d.simulate) assert(d.collision)
  assert(demandAt({ ...policy, limit: 256 }, 250, 0, 30, 0).every((d) => d.cell[0] < 2))
})
// Drive the real queue with manual worker completions and a delayed physics step.
function harness(config = policy) {
  let job
  const attached = new Set()
  let ready = false
  const s = new Scheduler(config, {
    send(j) {
      assert(!job)
      job = j
    },
    attach(cell) {
      const key = idOf(cell)
      assert(!attached.has(key))
      attached.add(key)
      return {
        update() {},
        solid: () => ready,
        dispose() {
          assert(attached.delete(key))
        },
      }
    },
  })
  function receive() {
    const ticket = job.ticket
    job = undefined
    s.receive(ticket, {})
    return ticket
  }
  function flush() {
    for (let i = 0; i < 70 && s.pending; i++) {
      s.pump()
      if (job) receive()
    }
    assert.equal(s.pending, 0)
  }
  return {
    s,
    receive,
    flush,
    attached,
    step() {
      ready = true
    },
  }
}
test('late, duplicate and prepared results cannot resurrect an evicted tile', () => {
  const { s, receive, flush } = harness()
  s.plan(0, 0, 0, 0)
  s.pump()
  s.plan(800, 0, 0, 0)
  s.plan(0, 0, 0, 0)
  const stale = receive()
  s.pump()
  s.receive(stale, {})
  receive()
  s.plan(-800, 0, 0, 0)
  flush()
  assert.equal(s.discarded, 2)
  assert.equal(s.generated, s.live.size)
  assert([...s.entries.values()].every((e) => e.cell[0] < 0 && e.stage === 'resident'))
})
test('all four corner colliders must be queryable, including the diagonal', () => {
  const { s, step, flush } = harness()
  s.plan(-128, 0, 0, 0)
  flush()
  assert(!s.supported(-127, 1))
  step()
  assert(s.supported(-127, 1))
  s.live.delete('-2,-1')
  assert(!s.supported(-127, 1))
  assert(s.supported(-125, 3))
})
test('bounded active set and exactly-once disposal over long traversals, reversals and returns', () => {
  const { s, attached, flush, step } = harness()
  step()
  for (let i = 0; i <= 1200; i++) {
    const x = 13900 * Math.sin((Math.PI * i) / 600)
    const v = i % 2 === 0 ? 30 : -30
    s.plan(x, -x, v, 0)
    flush()
    assert(s.supported(x, -x))
    assert.equal(attached.size, s.generated - s.evicted)
    assert(s.live.size < 50)
  }
  assert(s.evicted > 3000)
  s.dispose()
  assert.equal(attached.size, 0)
  assert.equal(s.pending, 0)
  const h = harness({ ...policy, render: 1500 })
  h.s.plan(0, 0, 0, 0)
  assert.equal(h.s.pending, 64)
  h.flush()
  h.step()
  assert(h.s.supported(0, 0))
})

const basinRecipe = { ...policy, limit: world.expansion[2], basin: true }

test('the four central chunks leave just one opening for Emerald Valley and its join', () => {
  let area = 0
  for (const x of [-1, 0])
    for (const z of [-1, 0]) {
      const t = generate([x, z], basinRecipe)
      assert(t.cut)
      for (let k = 0; k < t.cut.length; k += 3) {
        const [a, b, c] = t.cut.slice(k, k + 3)
        const at = (axis) =>
          (t.positions[3 * a + axis] + t.positions[3 * b + axis] + t.positions[3 * c + axis]) / 3
        const u = x * size + at(0),
          v = z * size + at(2)
        assert(!inPatch(u, v))
        assert(Math.abs(basinGround(u, v) - at(1)) < 1e-5)
        area += (size / n) ** 2 / 2
      }
      for (const items of [t.trees, t.oaks, t.rocks, t.grass, t.reeds, t.blooms]) {
        for (let k = 0; k < items.length; k += 5)
          assert(!inPatch(x * size + items[k], z * size + items[k + 2]))
      }
    }
  assert.equal(area, 4 * (size ** 2 - inset ** 2))
})
test('all strip triangles have upward winding, cover the join and match ground probes', () => {
  const vertices = [],
    indices = []
  for (let j = 0; j <= 224; j++)
    for (let i = 0; i <= 224; i++) vertices.push((i * 136) / 224 - 68, 9, (j * 136) / 224 - 68)
  const sample = stitch(224, vertices, [], indices)
  let area = 0
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = indices.slice(i, i + 3).map((v) => v * 3)
    const twice =
      (vertices[b + 2] - vertices[a + 2]) * (vertices[c] - vertices[a]) -
      (vertices[c + 2] - vertices[a + 2]) * (vertices[b] - vertices[a])
    assert(twice > 0)
    area += twice / 2
    const at = (k) => (vertices[a + k] + vertices[b + k] + vertices[c + k]) / 3
    assert(Math.abs(sample(at(0), at(2)) - at(1)) < 1e-6)
  }
  assert(Math.abs(area - 4 * (inset ** 2 - 68 ** 2)) < 1e-6)
  for (let k = 225 * 225 * 3; k < vertices.length; k += 3)
    assert.equal(Math.fround(vertices[k + 1]), basinGround(vertices[k], vertices[k + 2]))
})
test('basin tile regeneration reproduces ecology, open water and signed edges', () => {
  const t = generate([1, 0], basinRecipe)
  assert(!('fence' in t) && t.water.length && t.reeds.length)
  assert.deepEqual(t, generate([1, 0], basinRecipe))
  const a = generate([-1, -1], basinRecipe),
    b = generate([0, -1], basinRecipe)
  for (let i = 0; i <= n; i++) {
    const k = i * stride * 3
    for (const attr of ['colors', 'normals'])
      assert.deepEqual(a[attr].slice(k + 3 * n, k + 3 * n + 3), b[attr].slice(k, k + 3))
    assert.equal(a.positions[k + 3 * n + 1], b.positions[k + 1])
  }
})
test('both tributaries descend over the shelf and feed a continuous lake and outlet', () => {
  for (const river of [silverflow, brook]) {
    for (let z = -1000; z <= -52; z += 2) assert(elevation(river(z), z) < waterLevel(river(z), z))
    assert(waterLevel(river(-580), -580) - waterLevel(river(-576), -576) >= 24)
  }
  for (let x = 480; x <= 1000; x += 2) assert(elevation(x, outlet(x)) < waterLevel(x, outlet(x)))
})
test('discoveries map one-to-one to stable basin landmarks within the playable limits', () => {
  const points = world.landmarks.filter((p) => p.subregion === 'basin')
  assert.equal(points.length, 17)
  for (const s of sites) {
    const p = world.landmarks.find((p) => p.id === s.id)
    assert.deepEqual(p.point, [s.x, s.z])
    assert.equal(p.radius, s.r)
    assert.equal(p.status, 'existing')
    assert.equal(outside(s.x, s.z), 0)
  }
})

test('three linked approaches cross actual atlas borders gradually on dry paths', () => {
  for (const [x, z, dx, dz, id, key] of [
    [-1420, 530, -1, 0, 'greenwood', 'forest'],
    [1350, 320, 1, 0, 'fen', 'marsh'],
    [-180, 1390, 0, 1, 'strand', 'coast'],
  ]) {
    assert.equal(regionAt([x, z]).id, 'heartlands')
    assert.equal(regionAt([x + 160 * dx, z + 160 * dz]).id, id)
    let weight = 0,
      prior
    for (let i = 0; i <= 160; i++) {
      const a = x + i * dx,
        b = z + i * dz,
        h = basinGround(a, b),
        c = climateAt(a, b, h)
      assert.equal(outside(a, b), 0)
      assert(h > waterLevel(a, b))
      if (i) {
        assert(Math.abs(h - prior) < 0.7)
        assert(Math.abs(c[key] - weight) < 0.01)
      }
      prior = h
      weight = c[key]
    }
    assert(weight > 0.9)
  }
  for (let x = 960; x <= 1664; x += 2) assert(elevation(x, outlet(x)) < waterLevel(x, outlet(x)))
})
test('all perimeter segments retain a complete collision apron', () => {
  perimeter.forEach(([x, z], i) => {
    const [u, v] = perimeter[(i + 1) % perimeter.length]
    for (let j = 0; j < 32; j++) {
      const a = x + ((u - x) * j) / 32,
        b = z + ((v - z) * j) / 32
      const demand = demandAt(basinRecipe, a, b, 0, 0)
      for (const dx of [-2, 2])
        for (const dz of [-2, 2]) {
          const key = idOf(chunkAt([a + dx, b + dz]))
          assert(
            demand.some((d) => d.collision && idOf(d.cell) === key),
            key,
          )
        }
    }
  })
})
test('frontier ecology regenerates deterministically with matching terrain edges', () => {
  for (const cell of [
    [-13, 4],
    [11, 2],
    [-2, 11],
  ]) {
    const a = generate(cell, basinRecipe)
    assert.deepEqual(a, generate(cell, basinRecipe))
    const south = cell[1] === 11
    const b = generate([cell[0] + Number(!south), cell[1] + Number(south)], basinRecipe)
    for (let i = 0; i <= n; i++) {
      const k = south ? i : i * stride,
        end = k + n * (south ? stride : 1)
      assert.equal(a.positions[end * 3 + 1], b.positions[k * 3 + 1])
      for (const attr of ['colors', 'normals'])
        assert.deepEqual(a[attr].slice(end * 3, end * 3 + 3), b[attr].slice(k * 3, k * 3 + 3))
    }
  }
})

test('approach trails stay above water and below the motor climb limit', () => {
  for (const trail of paths.slice(0, 4)) {
    for (let i = 1; i < trail.length; i++) {
      const [x, z] = trail[i - 1],
        [u, v] = trail[i]
      const length = Math.hypot(u - x, v - z)
      const steps = Math.ceil(length)
      let prior = basinGround(x, z)
      for (let j = 1; j <= steps; j++) {
        const a = x + ((u - x) * j) / steps,
          b = z + ((v - z) * j) / steps,
          y = basinGround(a, b)
        assert(y > waterLevel(a, b) + 0.4)
        assert((Math.abs(y - prior) * steps) / length < 0.9)
        prior = y
      }
    }
  }
})

test('regional understory and solid outcrops retain their tile, waterline and trail clearance', () => {
  for (const [i, j, layer] of [
    [-12, 4, 'logs'],
    [11, 3, 'lilies'],
    [-2, 12, 'cliffs'],
    [-2, 12, 'dunes'],
    [5, -6, 'rocks'],
    [0, 1, 'herbs'],
  ]) {
    const items = generate([i, j], basinRecipe)[layer]
    assert(items.length > 0, layer)
    assert.deepEqual(items, generate([i, j], basinRecipe)[layer])
    for (let k = 0; k < items.length; k += 5) {
      const [u, y, v, radius] = items.subarray(k, k + 4)
      assert(u >= 0 && v >= 0 && u < size && v < size && radius > 0)
      const x = i * size + u,
        z = j * size + v
      if (layer === 'lilies') {
        assert(Math.abs(y - waterLevel(x, z) - 0.038) < 0.001)
        assert(basinGround(x, z) < y)
      } else if (layer === 'logs' || layer === 'cliffs') {
        assert(road(x, z) > radius + 3)
        assert(sites.every((site) => Math.hypot(site.x - x, site.z - z) > radius + 20))
      }
    }
  }
})

test('currents follow river bends across tiles, drop over falls and spare lakes', () => {
  for (const river of [silverflow, brook]) {
    for (const z of [-768, -512, -384, -256]) {
      const flow = current(river(z), z)
      assert(flow.z > 0)
      assert(Math.abs(flow.x / flow.z - (river(z + 0.5) - river(z - 0.5))) < 1e-6)
      assert(Math.abs(current(river(z), z + 0.01).x - flow.x) < 0.01)
    }
    assert(current(river(-579), -579).y < -4)
  }
  assert(current(riverX(-26), -26).y < -4)
  assert(current(riverX(-42), -42).z > 1)
  assert(current(800, outlet(800)).x > 0)
  assert(current(800, outlet(800) + 13).x < 0.1)
  for (const [x, z] of [[17, -7], [413, 32], [silverflow(-80), -80]])
    assert.deepEqual(current(x, z), { x: 0, y: 0, z: 0 })
})
