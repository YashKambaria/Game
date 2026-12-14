import test from 'node:test'
import assert from 'node:assert/strict'
import { world } from '../src/game/world/plan/registry.ts'
import { chunkAt, targets } from '../src/game/world/plan/coordinates.ts'
import {
  generate,
  topology,
  heightAt,
  idOf,
  resolution as n,
} from '../src/game/world/stream/generate.ts'
import { Scheduler, demandAt } from '../src/game/world/stream/scheduler.ts'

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
