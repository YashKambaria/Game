import assert from 'node:assert/strict'
import test from 'node:test'
import { readLocation } from '../src/game/resources/location.ts'
import { loadResources, resourceKey, saveResources } from '../src/game/resources/save.ts'

const point = {
  version: 1,
  x: 0,
  y: 15,
  z: -4,
  form: 'eagle',
  facing: 1,
  pitch: 0.1,
  yaw: -1,
  flying: true,
}
const encode = (location) => JSON.stringify({ version: 1, location })

test('location schema rejects invalid forms, numbers, versions and out-of-basin saves', () => {
  assert.deepEqual(readLocation(encode(point)), point)
  for (const edit of [
    { x: 3000 },
    { x: 1300, z: -400 },
    { form: 'wolf' },
    { form: 'constructor' },
    { pitch: 4 },
    { facing: Infinity },
    { y: null },
    { version: 2 },
  ]) {
    assert.equal(readLocation(encode({ ...point, ...edit })), null)
  }
  assert.equal(readLocation('{'), null)
})

test('legacy resources survive migration, blocked writes and checkpoint-only saves', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map([
    [
      resourceKey,
      JSON.stringify({ version: 1, hp: 72, stamina: 34, oxygen: 19, checkpoint: 'court' }),
    ],
  ])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, v),
    },
  })
  try {
    const initial = loadResources()
    assert.equal(initial.resume, null)
    const player = { ...initial, snapshot: () => point }
    saveResources(player)
    assert.deepEqual(loadResources().resume, point)
    saveResources({ ...player, resources: { ...initial.resources, oxygen: 100 }, snapshot: () => undefined })
    assert.equal(loadResources().resources.oxygen, 19)
    saveResources(player, true)
    const restored = loadResources()
    assert.equal(restored.resume, null)
    assert.equal(restored.supplies.checkpoint, 'court')
    assert.equal(restored.resources.hp, 72)
    assert.equal(restored.resources.stamina, 34)
    assert.equal(restored.resources.oxygen, 19)
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  }
})
