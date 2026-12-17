import test from 'node:test'
import assert from 'node:assert/strict'
import {
  temple,
  expedition,
  advance,
  restoreRoute,
  gradeRoutes,
  initial,
  destination,
} from '../src/game/adventures/routes.ts'
import { grant, standing } from '../src/game/progression/rewards.ts'
const at = (r, v, form, extra = {}) => ({
  x: r.x,
  y: r.y,
  z: r.z + v,
  form,
  use: true,
  grounded: true,
  ...extra,
})
const start = (step) => ({ ...initial(), step })
test('scarf, scent, crouch and inside release cannot be skipped by changing form', () => {
  const p = initial(),
    tick = (...args) => advance(temple, p, at(temple, ...args), 1 / 60, 0)
  tick(40, 'human')
  assert.equal(p.step, '')
  tick(40, 'wolf')
  tick(24, 'wolf')
  assert.equal(p.step, 'trail')
  tick(24, 'wolf', { scent: 1, x: temple.x + 10 })
  tick(7, 'wolf', { scent: 1 })
  tick(3.7, 'rabbit')
  tick(1, 'human')
  assert.equal(p.step, 'passage')
  tick(3.7, 'rabbit', { crouch: true })
  tick(1, 'rabbit')
  tick(4, 'human')
  assert.equal(p.step, 'release')
  tick(1, 'human')
  tick(1, 'wolf')
  assert.equal(p.step, 'guard')
})
test('Mira stops for distance, form and first aid, and resumes from stored metres', () => {
  const p = start('escort')
  for (const [v, f] of [
    [8, 'human'],
    [3, 'wolf'],
  ])
    advance(temple, p, at(temple, v, f), 1, 0)
  assert.equal(p.walk, 0)
  for (let i = 0; i < 22; i++)
    advance(temple, p, at(temple, p.walk + 3, 'human', { use: false }), 1, 0)
  assert.equal(p.step, 'bandage')
  assert.deepEqual(restoreRoute(temple, JSON.stringify(p), false, false), p)
  advance(temple, p, at(temple, 21, 'human'), 0.01, 0)
  assert.equal(p.step, 'home')
})
test('key requires crouched Rabbit and crank retains valid teeth only', () => {
  const p = start('key')
  advance(expedition, p, at(expedition, 8, 'wolf'), 0, 0)
  assert.equal(p.step, 'key')
  advance(expedition, p, at(expedition, 8, 'rabbit', { crouch: true }), 0, 0)
  assert.equal(p.step, 'storage')
  for (const v of [13, -2]) advance(expedition, p, at(expedition, v, 'human'), 0, 0)
  for (const a of [0.6, 0.2, 0.5, 0.1]) advance(expedition, p, at(expedition, -2, 'human'), 0, a)
  assert.equal(p.teeth, 2)
  assert.deepEqual(restoreRoute(expedition, JSON.stringify(p), false, false), p)
  advance(expedition, p, at(expedition, -2, 'human'), 0, 0.1)
  assert.equal(p.step, 'cross')
  assert.equal(gradeRoutes(-300, -460, 0), 17)
  assert.equal(gradeRoutes(-300, -472, 0), 24)
  assert.equal(gradeRoutes(0, 0, 17), 17)
})
test('bridge and tower reject airborne shortcuts and wrong form', () => {
  const p = start('cross')
  advance(expedition, p, at(expedition, -12, 'eagle', { flying: true }), 0, 0)
  assert.equal(p.step, 'cross')
  const q = start('journal')
  assert.deepEqual(destination(expedition, q), [-300, -608])
  for (const form of ['human', 'eagle'])
    advance(expedition, q, at(expedition, -160, form, { y: 92, grounded: form === 'human' }), 0, 0)
  assert.equal(q.step, 'journal')
  advance(expedition, q, at(expedition, -160, 'eagle', { y: 92 }), 0, 0)
  assert.equal(q.step, 'complete')
})
test('receipts override stale data and repeated visits never repay', () => {
  const journal = { receipts: {}, trials: [], unlocked: ['human'] }
  for (const r of [temple, expedition]) {
    assert.deepEqual(restoreRoute(r, 'bad', false, false), initial())
    const reward = { kind: 'challenge', id: r.id, amount: r.xp }
    assert.equal(grant(journal, reward), r.xp)
    assert.equal(grant(journal, reward), 0)
    assert.equal(restoreRoute(r, null, true, false).step, 'complete')
  }
  assert.equal(standing(journal).total, 1000)
})
test('a shape change or reload interrupts a crossing without undoing the repair', () => {
  const p = start('cross')
  const step = (v, form = 'human') => advance(expedition, p, at(expedition, v, form), 1 / 60, 0)
  step(-12)
  assert.equal(p.step, 'cross')
  step(-3)
  step(-12)
  assert.equal(p.step, 'span')
  assert.equal(restoreRoute(expedition, JSON.stringify(p), false, false).step, 'cross')
  step(-16, 'eagle')
  assert.equal(p.step, 'cross')
  for (const v of [-3, -12, -21]) step(v)
  assert.equal(p.step, 'launch')
})
test('both scent clues require a deliberate inspection at the marked cargo', () => {
  for (const r of [temple, expedition]) {
    const p = start('trail')
    const [x, z] = destination(r, p)
    const wolf = at(r, 24, 'wolf', { scent: 1 })
    for (const bad of [wolf, { ...wolf, x, z, use: false }, { ...wolf, x, z, scent: 0 }])
      advance(r, p, bad, 0, 0)
    assert.equal(p.step, 'trail')
    advance(r, p, { ...wolf, x, z }, 0, 0)
    assert.equal(p.step, 'prints')
    assert.notDeepEqual(destination(r, p), [x, z])
  }
})
