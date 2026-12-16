import { test } from 'node:test'
import assert from 'node:assert/strict'
import { species } from '../src/game/creatures/registry.ts'
import { fullVitals, warning } from '../src/game/resources/model.ts'
import { breathe } from '../src/game/resources/oxygen.ts'
import { restoreResources } from '../src/game/resources/save.ts'

const water = { water: () => 3, ground: () => 0 }
const nose = { x: 4, y: 2.99, z: 5 }
const air = { ...nose, y: 3.01 }
const close = (actual, expected) =>
  assert(Math.abs(actual - expected) < 1e-8, actual + ' vs ' + expected)
for (const [id, seconds] of Object.entries({ human: 40, rabbit: 20, wolf: 30, eagle: 15 })) {
  test(id + ' breath duration, drowning and recovery at 60 Hz', () => {
    const v = fullVitals()
    const step = (p) => breathe(v, species[id].breathing, p, water, 1 / 60)
    for (let i = 0; i < 60 * seconds - 1; i++) step(nose)
    assert(v.oxygen > 0)
    step(nose)
    assert.equal(v.oxygen, 0)
    assert.equal(v.hp, 100)
    assert.match(warning(v), /Drowning/)
    for (let i = 0; i < 120; i++) step(nose)
    close(v.hp, 90)
    for (let i = 0; i < 60; i++) step(air)
    close(v.oxygen, 20)
    for (let i = 0; i < 240; i++) step(air)
    assert.equal(v.oxygen, 100)
    close(v.hp, 90)
    assert.equal(v.stamina, 100)
  })
}
test('shore, dry terrain, surface equality and shallow water leave oxygen full', () => {
  const v = fullVitals()
  const profile = species.human.breathing
  for (const point of [air, { ...nose, y: 3 }]) breathe(v, profile, point, water, 20)
  breathe(v, profile, nose, { ...water, ground: () => 3.1 }, 20)
  breathe(v, profile, nose, { ...water, water: () => -Infinity }, 20)
  assert.equal(v.oxygen, 100)
  breathe(v, profile, nose, { ...water, water: (x, z) => (x === 4 && z === 5 ? 3 : -Infinity) }, 1)
  close(v.oxygen, 97.5)
})
test('shifts use remaining percentage and only the depleted fraction deals damage', () => {
  const v = fullVitals()
  breathe(v, species.human.breathing, nose, water, 20)
  assert.equal(v.oxygen, 50)
  breathe(v, species.eagle.breathing, nose, water, 8)
  assert.equal(v.oxygen, 0)
  close(v.hp, 97.5)
  breathe(v, species.wolf.breathing, nose, water, 30)
  assert.equal(v.hp, 0)
})
test('water breathing and amphibious profiles replenish in their configured media', () => {
  const v = fullVitals()
  v.oxygen = 0
  const aquatic = { ...species.wolf.breathing, medium: 'water' }
  breathe(v, aquatic, nose, water, 1)
  close(v.oxygen, 20)
  breathe(v, aquatic, air, water, 3)
  close(v.oxygen, 10)
  breathe(v, { ...aquatic, medium: 'both' }, air, water, 10)
  assert.equal(v.oxygen, 100)
})
test('legacy saves ignore spent energy, depleted and fractional oxygen survive reload', () => {
  for (const [oxygen, expected] of [
    [undefined, 100],
    [0, 0],
    [3.125, 3.125],
    [-3, 0],
    [121, 100],
    ['bad', 100],
  ]) {
    const saved = restoreResources(JSON.stringify({ version: 1, energy: 1, oxygen, hp: 47 }))
    assert.equal(saved.resources.oxygen, expected)
    assert.equal(saved.resources.hp, 47)
    assert(!('energy' in saved))
  }
})
