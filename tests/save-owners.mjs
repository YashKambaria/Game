import test from 'node:test'
import assert from 'node:assert/strict'

test('guest retains legacy keys and late writes stay with their original account', async () => {
  const key = 'primal.progression.v1'
  const storage = new Map([[key, 'guest']])
  const guest = await import('../src/game/core/mode.ts?guest')
  guest.bindSaveOwner(null)
  const a = await import('../src/game/core/mode.ts?a')
  a.bindSaveOwner('a')
  const flush = () => storage.set(a.profileKey(key), 'late A')
  const b = await import('../src/game/core/mode.ts?b')
  b.bindSaveOwner('b')
  storage.set(b.profileKey(key), 'B')
  assert.throws(() => a.bindSaveOwner('b'))
  assert.throws(() => a.bindSaveOwner(null))
  flush()
  assert.equal(storage.get(guest.profileKey(key)), 'guest')
  assert.equal(storage.get(b.profileKey(key)), 'B')
  const restored = await import('../src/game/core/mode.ts?restored')
  restored.bindSaveOwner('a')
  assert.equal(storage.get(restored.profileKey(key)), 'late A')
})

test('sandbox namespaces are independent for each save owner', async () => {
  globalThis.window = {}
  globalThis.sessionStorage = { getItem: () => 'sandbox' }
  try {
    const guest = await import('../src/game/core/mode.ts?guestSandbox')
    guest.bindSaveOwner(null)
    assert.equal(guest.profileKey('key'), 'sandbox.key')
    const member = await import('../src/game/core/mode.ts?memberSandbox')
    member.bindSaveOwner('a')
    assert.equal(member.profileKey('key'), 'wildmorph.account.a.sandbox.key')
  } finally {
    delete globalThis.window
    delete globalThis.sessionStorage
  }
})
