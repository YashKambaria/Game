import { conditions, adapt, profiles } from '../src/game/resources/exposure.ts'
import { species } from '../src/game/creatures/registry.ts'

import test from 'node:test'
import assert from 'node:assert/strict'
import {
  price,
  rates,
  recoveryRate,
  consume,
  exert,
  recover,
  fullVitals,
  warning,
} from '../src/game/resources/model.ts'
import { restoreResources, saveResources, resourceKey } from '../src/game/resources/save.ts'
import { maximum, costs } from '../src/game/resources/config.ts'

test('legacy and invalid saves get defaults and out-of-range values are bounded', () => {
  const defaults = { resources: fullVitals(), energy: maximum.energy }
  for (const raw of [null, '{', '{"receipts":{}}', '{"version":0}'])
    assert.deepEqual(restoreResources(raw), defaults)
  const { resources, energy } = restoreResources(
    JSON.stringify({ version: 1, stamina: -3, hp: 220, energy: 0, hydration: 'bad', satiety: 1 }),
  )
  assert.equal(resources.hp, 100)
  assert.equal(resources.stamina, 0)
  assert(resources.exhausted)
  assert.equal(energy, 0)
  assert.equal(resources.hydration, 100)
  assert.equal(resources.satiety, 1)
})

test('save roundtrip keeps all five reserves, exhaustion and remaining delay', (t) => {
  const snapshot = {
    energy: 45,
    resources: {
      heat: 0.32,
      cold: 0.1,
      hp: 67,
      stamina: 5,
      satiety: 49,
      hydration: 70,
      exhausted: true,
      delay: 1.27,
    },
  }
  let raw
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      setItem(key, val) {
        assert.equal(key, resourceKey)
        raw = val
      },
    },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  saveResources(snapshot)
  assert.deepEqual(restoreResources(raw), snapshot)
})
test('elapsed simulation time, speed and species scale consumption', () => {
  const a = fullVitals(),
    b = fullVitals(),
    c = fullVitals()
  consume(a, 'human', 0, false, 60)
  for (let i = 0; i < 3600; i++) consume(b, 'human', 0, false, 1 / 60)
  assert.equal(a.satiety, 97.6)
  assert.equal(a.hydration, 96.4)
  assert(Math.abs(b.satiety - a.satiety) < 1e-9)
  consume(c, 'wolf', 14, false, 60)
  assert(c.satiety < a.satiety && c.hydration < a.hydration)
  assert.equal(c.hp, 100)
})
test('each shortage separately raises effort, reduces recovery and damages gradually at zero', () => {
  for (const key of ['hydration', 'satiety']) {
    const a = fullVitals(),
      b = fullVitals()
    b[key] = 5
    exert(a, 40)
    exert(b, 40)
    assert(b.stamina < a.stamina)
    const left = b.stamina
    recover(b, 0.4)
    assert.equal(left, b.stamina)
    recover(b, 1)
    assert(b.stamina > left && b.stamina - left < costs.recover)
    assert(warning(b))
    b[key] = 0
    consume(b, 'human', 0, false, 1)
    assert(b.hp >= 98 && b.hp < 100)
  }
})
test('hazards stack, stop on leaving fire and cannot push health negative', () => {
  const a = fullVitals()
  consume(a, 'human', 0, true, 1)
  assert.equal(a.hp, 88)
  consume(a, 'human', 0, false, 1)
  assert.equal(a.hp, 88)
  a.satiety = a.hydration = 0
  consume(a, 'human', 0, false, 1)
  assert.equal(a.hp, 85)
  consume(a, 'human', 0, true, 10)
  assert.equal(a.hp, 0)
})

const noon = { hour: 12, cloud: 0, rain: 0, mist: 0 }
const night = { ...noon, hour: 0 }
const rain = { ...noon, cloud: 1, rain: 1, mist: 0.36 }
const camp = { x: 0, y: 2, z: 14 }
const sample = (profile, weather = noon, p = camp, altitude = 0) =>
  conditions(p, weather, altitude, profile)
test('local biome, clock, rain and elevation change conditions without stressing the clearing', () => {
  for (const w of [noon, night, rain]) {
    const site = sample('local', w)
    assert.equal(site.heat + site.cold, 0)
  }
  const sun = sample('local')
  assert(sample('local', night).effective < sun.effective)
  assert(sample('local', rain).moisture > sun.moisture)
  assert(sample('local', night, { ...camp, y: 200 }).cold > 0)
  const forest = { x: -29, y: 2, z: 6 }
  assert(sample('desert', noon, forest).heat < sample('desert').heat)
  assert.equal(sample('desert', noon, forest, 20).shade, 0)
  assert(sample('desert', rain).heat < sample('desert').heat)
  assert(sample('aquatic', night).cold > 0)
})
test('all three regional approaches blend without a boundary jump', () => {
  for (const [x, z] of [
    [-1650, 510],
    [1550, 320],
    [-200, 1550],
  ]) {
    let first, prev
    const v = fullVitals()
    for (let i = 0; i <= 1500; i++) {
      const pos = { x: (x * i) / 1500, z: (z * i) / 1500, y: 32 }
      // Separate the regional gradient from local canopy coverage.
      const next = sample('local', noon, pos, 20)
      const heat = v.heat
      adapt(v, sample('desert', noon, pos), species.human.adaptation, 5, 0.2)
      assert(Math.abs(heat - v.heat) < 0.012)
      first ??= next
      if (prev) {
        assert(Math.abs(prev.effective - next.effective) < 0.04)
        assert(Math.abs(prev.moisture - next.moisture) < 0.01)
      }
      prev = next
    }
    assert.notEqual(first.moisture, prev.moisture)
  }
})
test('adaptation, motion and rest respond gradually across transforms and reloads', () => {
  function simulate(id, mode, speed) {
    const v = fullVitals()
    adapt(v, sample(mode), species[id].adaptation, speed, 18)
    return v
  }
  const hot = simulate('human', 'desert', 10),
    cold = simulate('human', 'frozen', 0)
  assert(simulate('rabbit', 'desert', 10).heat > hot.heat)
  assert(simulate('eagle', 'desert', 10).heat < hot.heat)
  assert(simulate('human', 'desert', 0).heat < hot.heat)
  assert(simulate('wolf', 'frozen', 0).cold < cold.cold)
  assert(simulate('human', 'frozen', 10).cold < cold.cold)
  assert(price(hot, 1) > 1 && recoveryRate(cold) < costs.recover)
  assert(rates(hot, 'human', 0).hydration > 0.06 && rates(cold, 'human', 0).satiety > 0.04)
  const old = hot.heat
  adapt(hot, sample('local'), species.eagle.adaptation, 0, 1 / 60)
  assert(hot.heat < old && hot.heat > old * 0.99)
  const restored = restoreResources(JSON.stringify({ version: 1, ...hot })).resources
  assert.deepEqual(restored, hot)
  assert.equal(restoreResources('{"version":1,"hp":50}').resources.heat, 0)
  adapt(restored, sample('local'), species.eagle.adaptation, 0, 60)
  assert(restored.heat < 0.01)
})
test('all profiles preserve safe endurance bounds and never deal direct damage', () => {
  for (const mode of Object.keys(profiles))
    for (const form of Object.keys(species)) {
      const v = fullVitals()
      for (let i = 0; i < 120; i++) {
        adapt(v, sample(mode, mode === 'frozen' ? night : noon), species[form].adaptation, 12, 1)
        consume(v, form, 12, false, 1)
      }
      assert.equal(v.hp, 100)
      assert(price(v, 1) <= 1.25 && recoveryRate(v) >= 0.7 * costs.recover)
      exert(v, 100)
      assert(v.exhausted)
      recover(v, 10)
      assert(!v.exhausted)
    }
})
