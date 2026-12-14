import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  animal,
  ecology,
  kinds,
  nests,
  population,
  safe,
  suitable,
  distance,
  cadence,
} from '../src/game/creatures/wildlifeAI.ts'
import { chunkAt } from '../src/game/world/plan/coordinates.ts'
const flat = { height: () => 2, water: () => -Infinity, supported: () => true, clear: () => true }
const far = { x: 100, y: 2, z: 100 }
const start = { x: 0, y: 2, z: 14 }
const home = (kind) => ({
  kind,
  x: -29,
  y: 2,
  z: 6,
  id: kind,
  seed: 32,
  owner: '-1,0',
  resident: false,
})
const cells = new Map([
  ['0,0', [0, 0]],
  ['-1,0', [-1, 0]],
  ['0,-1', [0, -1]],
  ['-1,-1', [-1, -1]],
])
test('seeded habitat candidates have unique signed tile owners', () => {
  const all = []
  for (const cell of cells.values()) {
    const list = nests(cell, 128, 9, flat.height)
    assert.deepEqual(list, nests(cell, 128, 9, flat.height))
    for (const n of list) assert.deepEqual(chunkAt([n.x, n.z]), cell)
    all.push(...list)
  }
  assert.equal(new Set(all.map((n) => n.id)).size, all.length)
  assert(suitable('wolf', -29, 6, 2))
  assert(!suitable('wolf', 0, 14, 2))
  assert(!suitable('rabbit', -29, 6, 80))
  assert(!suitable('eagle', 0, 14, 2))
})
test('dry stable ground, collision clearance and active physics required', () => {
  const n = home('rabbit')
  assert(safe(flat, n))
  for (const override of [
    { height: (x) => x },
    { water: () => 3 },
    { clear: () => false },
    { supported: () => false },
  ])
    assert(!safe({ ...flat, ...override }, n))
})
test('population survives refresh, obeys caps and evicts missing owners without close respawns', () => {
  const pop = population()
  const refresh = (tiles) => pop.refresh(tiles, 128, 9, flat, start, () => true)
  refresh(cells)
  const agents = [...pop.live.values()]
  assert(agents.length >= 4)
  for (let i = 0; i < 30; i++) refresh(cells)
  assert.deepEqual([...pop.live.values()], agents)
  for (const kind of kinds)
    assert(agents.filter((a) => a.n.kind === kind).length <= ecology[kind].limit)
  refresh(new Map())
  assert.equal(pop.live.size, 0)
  refresh(cells)
  for (const { a } of pop.live.values()) assert(distance(a, start) >= 38)
  assert(cadence(5) < cadence(26) && cadence(26) < cadence(50))
})
test('ground animals detect proximity, avoid swept obstacles and stay in territory', () => {
  for (const kind of ['rabbit', 'wolf']) {
    const n = home(kind),
      agent = animal(n)
    agent.update(flat, n, 0.1)
    assert.equal(agent.a.state, 'alert')
    const blocked = { ...flat, clear: () => false }
    for (let i = 0; i < 100; i++) agent.update(blocked, far, 0.1)
    assert.equal(distance(n, agent.a), 0)
    assert(agent.a.avoided > 0)
    let moved = false,
      back = false
    for (let i = 0; i < 1500; i++) {
      agent.update(flat, far, 0.1)
      const d = distance(n, agent.a)
      assert(d <= ecology[kind].territory + 1)
      moved ||= d > 1
      back ||= agent.a.state === 'return'
    }
    assert(moved && back)
  }
})
test('eagle checks its route before takeoff and returns to the original perch', () => {
  const n = home('eagle'),
    agent = animal(n)
  for (let i = 0; i < 60; i++) agent.update({ ...flat, clear: (_, p) => p.y < 6 }, far, 0.1)
  assert.equal(agent.a.y, n.y)
  assert(agent.a.avoided)
  const states = new Set()
  for (let i = 0; i < 180; i++) {
    agent.update(flat, far, 0.1)
    states.add(agent.a.state)
    if (agent.a.state === 'rest' && states.has('land')) break
  }
  for (const s of ['takeoff', 'flap', 'glide', 'land']) assert(states.has(s))
  assert.equal(agent.a.clip, 'perch')
  assert(distance(n, agent.a) < 0.001)
})
