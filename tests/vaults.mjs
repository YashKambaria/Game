import test from 'node:test'
import assert from 'node:assert/strict'
import {
  briar,
  camp,
  tower,
  deck,
  vaults,
  explore,
  underground,
  restoredStages,
} from '../src/game/world/basin/vaults.ts'
import { basinGround } from '../src/game/world/basin/field.ts'
import { districts } from '../src/game/world/basin/districts.ts'
import { targets } from '../src/game/world/plan/coordinates.ts'
import { grant, restore } from '../src/game/progression/rewards.ts'

function step(site, stage, z, override = {}) {
  const x = site.x
  return explore(site, stage, {
    x,
    z: site.z + z,
    y: basinGround(x, site.z + z),
    grounded: true,
    form: site.form,
    crouch: false,
    scent: 0,
    use: true,
    ...override,
  }).next
}
test('vaults own distinct streamed chunks with level approaches and excavated tunnel', () => {
  const cell = (p) => [p.x, p.z].map((n) => Math.floor(n / targets.chunk)).join()
  const all = [...vaults, ...districts, { x: 800, z: 222 }]
  assert.equal(new Set(all.map(cell)).size, all.length)
  for (const v of vaults) {
    assert.equal(basinGround(v.x, v.z + v.entry), v.y)
    for (const s of [-1, 1]) assert.equal(cell({ x: v.x + 12 * s, z: v.z + 18 * s }), cell(v))
  }
  assert.equal(basinGround(briar.x, briar.z - 10), briar.y - 3)
  assert(underground(briar.x, 7, briar.z - 10))
  assert(!underground(briar.x, 14, briar.z - 10))
})
test('Briar Below needs both crouch sections and a grounded Rabbit at the chest', () => {
  assert.equal(step(briar, 'start', 4), 'start')
  assert.equal(step(briar, 'start', 4, { crouch: true }), 'tunnel')
  assert.equal(step(briar, 'tunnel', -5, { crouch: true }), 'chamber')
  for (const change of [{ form: 'wolf' }, { grounded: false }, { use: false }])
    assert.equal(step(briar, 'chamber', -9, change), 'chamber')
  assert.equal(step(briar, 'chamber', -9), 'complete')
})
test('Lost Caravan requires scent from the wagon through camp, excavation and return', () => {
  const tracking = { scent: 7 }
  assert.equal(step(camp, 'start', 10), 'start')
  assert.equal(step(camp, 'start', 10, tracking), 'scent')
  assert.equal(step(camp, 'scent', -9, tracking), 'scent')
  assert.equal(step(camp, 'scent', 0, tracking), 'tracked')
  assert.equal(step(camp, 'tracked', -9), 'tracked')
  assert.equal(step(camp, 'tracked', -9, tracking), 'carrying')
  assert.equal(step(camp, 'carrying', 10, { form: 'human' }), 'carrying')
  assert.equal(step(camp, 'carrying', 10), 'complete')
})
test('Cloud Bastion requires flight through the opening, human winch and inner chest', () => {
  const landing = { y: tower.y + deck + 0.04, form: 'human' }
  assert.equal(step(tower, 'start', 4, landing), 'start')
  assert.equal(step(tower, 'start', 4, { grounded: false, y: tower.y + deck + 3 }), 'land')
  assert.equal(step(tower, 'land', 0, { ...landing, form: 'eagle' }), 'land')
  assert.equal(step(tower, 'land', 0, landing), 'raised')
  assert.equal(step(tower, 'raised', -2.5, landing), 'raised')
  assert.equal(step(tower, 'raised', -3.1, landing), 'complete')
})
test('stage recovery validates site-specific states, sandbox isolation and one-time receipts', () => {
  const raw = JSON.stringify({ briar: 'carrying', caravan: 'carrying', bastion: 'complete' })
  assert.deepEqual(restoredStages(raw, {}, false), { caravan: 'carrying' })
  assert.equal(restoredStages(raw, {}, true).bastion, 'complete')
  const old = {
    unlocked: ['human', 'rabbit'],
    trials: ['rabbit'],
    receipts: { 'trial:rabbit': { amount: 250, at: 1 } },
  }
  const journal = restore(JSON.stringify(old))
  for (const v of vaults) {
    const reward = { kind: 'challenge', id: v.id, amount: v.xp }
    assert.equal(grant(journal, reward), v.xp)
    const saved = restore(JSON.stringify(journal))
    assert.equal(grant(saved, reward), 0)
    assert.equal(restoredStages('invalid', saved.receipts, false)[v.id], 'complete')
    assert.deepEqual(saved.unlocked, old.unlocked)
    assert.deepEqual(saved.receipts['trial:rabbit'], old.receipts['trial:rabbit'])
  }
})
