import test from 'node:test'
import assert from 'node:assert/strict'
import { consume, exert, recover, fullVitals, warning } from '../src/game/resources/model.ts'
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
    resources: { hp: 67, stamina: 5, satiety: 49, hydration: 70, exhausted: true, delay: 1.27 },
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
