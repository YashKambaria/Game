// Run against a fresh disposable CLI stack with email auto-confirmation.
import { createClient } from '@supabase/supabase-js'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
const { API_URL, PUBLISHABLE_KEY } = process.env
const client = () =>
  createClient(API_URL, PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
const call = (c, op, params = {}) => c.rpc('world_lobby', { op, ...params })
async function ok(...args) {
  const { data, error } = await call(...args)
  assert.ifError(error)
  return data
}
async function denied(...args) {
  const { error } = await call(...args)
  assert(error, args[1] + ' should be denied')
}
async function player() {
  const c = client()
  const credentials = { email: randomUUID() + '@example.com', password: randomUUID() + 'Aa1!' }
  const { data, error } = await c.auth.signUp(credentials)
  assert.ifError(error)
  assert(data.session)
  await denied(c, 'list')
  const saved = await c
    .from('profiles')
    .update({ username: 'Ash_' + randomUUID().slice(0, 8), avatar: 'wolf' })
    .eq('account_id', data.user.id)
    .select()
    .single()
  assert.ifError(saved.error)
  return { c, credentials }
}
test('private worlds isolate rosters, serialize seats and survive owner logout', async () => {
  assert.equal(API_URL, 'http://127.0.0.1:54321')
  await denied(client(), 'list')
  const { c: owner, credentials } = await player()
  const { c: a } = await player(),
    { c: b } = await player()
  const create = { label: 'Elder Glen', seats: 2 }
  for (const seats of [1, 51]) await denied(owner, 'create', { ...create, seats })
  const { id: target } = await ok(owner, 'create', create)
  const old = await ok(owner, 'invite', { target })
  await ok(owner, 'revoke', { target, subject: old.id })
  await denied(a, 'join', { token: old.code })
  const { code: token } = await ok(owner, 'invite', { target })
  assert.deepEqual(await ok(a, 'list'), [])
  assert.ifError((await owner.auth.signOut()).error)
  const results = await Promise.all([a, b].map((c) => call(c, 'join', { token })))
  assert.equal(results.filter((r) => !r.error).length, 1)
  assert.equal(results.find((r) => r.error).error.message, 'World is full')
  const [member, outside] = results[0].error ? [b, a] : [a, b]
  await ok(member, 'join', { token })
  const [world] = await ok(member, 'list')
  assert.equal(world.members.length, 2)
  assert.deepEqual(world.invites, [])
  assert.deepEqual(await ok(outside, 'list'), [])
  for (const op of ['remove', 'invite', 'save', 'delete', 'revoke'])
    await denied(member, op, {
      target,
      ...create,
      combat: true,
      subject: world.members.find((m) => m.owner).id,
    })
  assert.ifError((await owner.auth.signInWithPassword(credentials)).error)
  await denied(owner, 'leave', { target })
  await denied(owner, 'delete', { target, label: 'wrong' })
  await ok(owner, 'save', { target, label: 'Oak', seats: 3, combat: true })
  await ok(outside, 'join', { token })
  await denied(owner, 'save', { target, ...create, combat: false })
  await ok(member, 'leave', { target })
  assert.deepEqual(await ok(member, 'list'), [])
  await ok(member, 'join', { token })
  const [restored] = await ok(member, 'list')
  assert.equal(restored.playerId, world.playerId)
  assert.equal(restored.pvp, true)
  assert.equal(restored.name, 'Oak')
  await ok(owner, 'remove', { target, subject: world.playerId })
  assert.deepEqual(await ok(member, 'list'), [])
  await ok(owner, 'delete', { target, label: 'Oak' })
  assert.deepEqual(await ok(outside, 'list'), [])
  await denied(member, 'join', { token })
})
