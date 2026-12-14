import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  canEat,
  camps,
  campAt,
  drink,
  foods,
  harvest,
  nearbyFood,
  sources,
  waterAccess,
} from '../src/game/resources/forage.ts'
import { fullVitals, consume } from '../src/game/resources/model.ts'
import { restoreSupplies } from '../src/game/resources/save.ts'
import { chunkAt } from '../src/game/world/plan/coordinates.ts'
import { basinGround, waterLevel } from '../src/game/world/basin/field.ts'
import { silverflow } from '../src/game/world/basin/routes.ts'
const surface = { ground: basinGround, water: waterLevel }
const empty = () => ({ ...fullVitals(), satiety: 0, hydration: 0 })
const clear = () => true
const node = { id: 'valley/apple', kind: 'fruit', x: 0, z: 0, y: 1 }
const fresh = () => restoreSupplies(null)
const allowed = {
  human: ['fruit', 'berries', 'bread'],
  rabbit: ['grass', 'clover', 'leaves'],
  wolf: ['meat'],
  eagle: ['meat', 'fish'],
}
test('every form accepts only its own foods and respects both capacities', () => {
  for (const [form, diet] of Object.entries(allowed))
    for (const [kind, f] of Object.entries(foods)) {
      const ledger = fresh(),
        v = empty()
      const ok = diet.includes(kind)
      assert.equal(canEat(kind, form), ok)
      assert.equal(harvest(v, form, { ...node, kind }, ledger, 0).ok, ok)
      assert.equal(v.satiety, ok ? f.food : 0)
      assert.equal(v.hydration, ok ? f.water : 0)
      assert.equal(Object.keys(ledger.until).length, Number(ok))
    }
  const v = { ...fullVitals(), satiety: 95, hydration: 99 }
  assert(harvest(v, 'human', node, fresh(), 0).ok)
  assert.deepEqual(v, fullVitals())
  assert(!harvest(v, 'human', node, fresh(), 0).ok)
})
test('depletion outlives a chunk and a reload until expiry', () => {
  const ledger = fresh(),
    v = empty()
  harvest(v, 'human', node, ledger, 5000)
  const end = 5000 + foods.fruit.seconds * 1000
  const raw = JSON.stringify({ version: 1, ...ledger })
  const loaded = restoreSupplies(raw, end - 1)
  assert(!harvest(v, 'human', { ...node }, loaded, end - 1).ok)
  assert(harvest(v, 'human', { ...node }, loaded, end).ok)
  assert.deepEqual(restoreSupplies(raw, end), fresh())
  assert.deepEqual(restoreSupplies('{"version":1,"checkpoint":"invalid"}'), fresh())
})
test('active cells have stable unique sources and release selection on eviction', () => {
  const ids = new Set()
  for (const cell of [
    [-4, 0],
    [0, 1],
    [1, 0],
    [-2, 12],
  ]) {
    const nodes = sources(cell, 128, 52107, surface)
    assert(nodes.length > 0)
    assert.deepEqual(nodes, sources(cell, 128, 52107, surface))
    for (const n of nodes) {
      assert(!ids.has(n.id))
      ids.add(n.id)
      assert.deepEqual(chunkAt([n.x, n.z]), cell)
      assert(n.y > waterLevel(n.x, n.z))
    }
    const field = new Map([[cell.join(','), nodes]])
    assert(nearbyFood(field, nodes[0], 'human', clear))
    assert(!nearbyFood(field, nodes[0], 'human', () => false))
    field.clear()
    assert(!nearbyFood(field, nodes[0], 'human', clear))
  }
})
test('freshwater needs reachable exposed water, a grounded player and a clear bank', () => {
  const p = { x: 0, y: 1, z: 0 },
    lake = { water: () => 1, ground: (x) => (x > 1 ? 0.9 : 1.1) }
  assert.equal(waterAccess(p, lake, true, clear), 'fresh')
  assert(!waterAccess(p, lake, false, clear))
  assert(!waterAccess(p, lake, true, () => false))
  assert(!waterAccess({ ...p, y: 3 }, lake, true, clear))
  assert(!waterAccess(p, { ...lake, ground: () => 1.1 }, true, clear))
  const v = empty()
  const sea = { x: -249, z: 1590, y: basinGround(-249, 1590) }
  const classification = waterAccess(sea, surface, true, clear)
  assert.equal(classification, 'salt')
  assert(!drink(v, classification).ok)
  assert.equal(v.hydration, 0)
  assert(drink(v, 'fresh').ok)
  assert.equal(v.hydration, 45)
})
test('Silverflow banks, headwaters and falls have accessible freshwater', () => {
  for (const z of [-250, -562, -820]) {
    let accessible = false
    for (let i = 0; i < 80; i++) {
      const x = silverflow(z) + i * 0.25,
        y = basinGround(x, z)
      if (waterAccess({ x, y, z }, surface, true, clear) === 'fresh') accessible = true
    }
    assert(accessible, z)
  }
})
test('each outpost has a dry checkpoint and a sustainable ration for each form', () => {
  for (const c of camps.slice(1)) {
    const { x, z } = c.spawn,
      y = basinGround(x, z)
    assert(y > waterLevel(x, z))
    assert.equal(campAt({ x, y, z }, surface).id, c.id)
    const batches = new Map()
    for (const dx of [-2, 2])
      for (const dz of [-2, 2]) {
        const cell = chunkAt([c.x + dx, c.z + dz])
        batches.set(cell.join(','), sources(cell, 128, 52107, surface))
      }
    const meals = [...batches.values()].flat().filter((n) => n.id.startsWith('camp/' + c.id + '/'))
    for (const form of Object.keys(allowed)) {
      const ration = meals.find((n) => canEat(n.kind, form))
      assert(ration, c.id + ' ' + form)
      const v = fullVitals()
      consume(v, form, 14, false, foods[ration.kind].seconds)
      assert(v.satiety > 0 && v.hydration > 0)
      harvest(v, form, ration, fresh(), 0)
      drink(v, 'fresh')
      assert.equal(v.satiety, 100)
      assert.equal(v.hydration, 100)
    }
  }
})
