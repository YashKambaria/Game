import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sense, activityAt, spatial, shelter } from '../src/game/creatures/ecosystem.ts'
import { animal, distance, ecology } from '../src/game/creatures/wildlifeAI.ts'
import { grant, restore, standing } from '../src/game/progression/rewards.ts'
const flat = { height: () => 2, water: () => -Infinity, supported: () => true, clear: () => true }
const at = (x, z = 6, y = 2) => ({ x, y, z })
const make = (kind, id = 'b', x = -29) =>
  animal({ ...at(x), kind, id, owner: '-1,0', resident: false, seed: 32 })
const player = at(-24)
const detect = (v, form, pos = player, visible = true, others = []) =>
  sense(v, others, pos, form, () => visible, 1)
function step(v, form, pos = player, visible = true, cover) {
  v.perceive(detect(v, form, pos, visible), 1, cover, form)
  v.update(flat, pos, 0.1)
  return v.a.state
}
test('player changes immediately alter threat and pursuit', () => {
  const r = make('rabbit')
  assert.equal(step(r, 'human'), 'alert')
  assert.equal(step(r, 'wolf'), 'flee')
  assert.notEqual(step(r, 'rabbit'), 'flee')
  assert.equal(detect(r, 'eagle', at(-24, 6, 15)), undefined)
  assert.equal(step(r, 'eagle'), 'flee')
  const w = make('wolf')
  assert.equal(step(w, 'rabbit'), 'pursue')
  assert.equal(step(w, 'wolf'), 'territorial')
  assert.equal(detect(w, 'eagle'), undefined)
  const e = make('eagle')
  assert.equal(step(e, 'rabbit'), 'investigate')
  assert.equal(step(e, 'eagle'), 'territorial')
})
test('scent behind cover precedes pursuit, proximity and visibility are distinct', () => {
  const w = make('wolf')
  assert.equal(step(w, 'rabbit', player, false), 'investigate')
  assert.equal(w.a.sense, 'scent')
  assert.equal(step(w, 'rabbit'), 'pursue')
  const r = make('rabbit')
  assert.equal(detect(r, 'wolf', player, false), undefined)
  assert.equal(detect(r, 'wolf', at(-28), false).source, 'near')
})
test('territory and time bound pursuit, escape leads to hiding', () => {
  const w = make('wolf'),
    r = make('rabbit')
  const states = new Set()
  for (let i = 0; i < 50; i++) {
    states.add(step(w, 'rabbit', at(w.a.x + 5, w.a.z)))
    states.add(step(r, 'wolf'))
    assert(distance(w.a, w.n) <= ecology.wolf.territory + 1)
    assert(distance(r.a, r.n) <= ecology.rabbit.territory + 1)
  }
  for (const s of ['pursue', 'return', 'flee', 'hide']) assert(states.has(s), s)
  assert(distance(r.a, player) > distance(r.n, player))
  assert.notEqual(w.a.state, 'pursue')
})
test('same-home packs and groups follow a peer, rival wolves challenge', () => {
  for (const kind of ['rabbit', 'wolf']) {
    const a = make(kind),
      b = make(kind, 'a', -25)
    const s = detect(a, 'human', at(90), true, [a, b])
    assert.equal(s.role, 'friendly')
    a.perceive(s, 1)
    a.update(flat, at(90), 0.1)
    assert.equal(a.a.state, 'regroup')
    if (kind === 'wolf') {
      b.n.x = -5
      assert.equal(detect(a, 'human', at(90), true, [b]).role, 'territorial')
    }
  }
})
test('cover steering favours safer bushes and the burrow mouth', () => {
  assert.equal(shelter(at(-29), player, [at(-28), at(-31)], flat.height).x, -31)
  assert.equal(shelter(at(-32), at(-32, 10), [], flat.height).x, -32)
})
test('signed spatial buckets discard evicted actors, nocturnal wolves and diurnal eagles', () => {
  const list = [at(-13), at(-11), at(3)]
  assert.equal(spatial(list, (p) => p)(at(-12), 3).length, 2)
  list.shift()
  assert.equal(spatial(list, (p) => p)(at(-12), 3).length, 1)
  assert(activityAt('wolf', 0) > activityAt('wolf', 1))
  assert(activityAt('eagle', 0) < activityAt('eagle', 1))
})
test('wildlife notes survive reload with exactly one receipt per species', () => {
  let book = restore(null)
  for (const id of ['rabbit', 'wolf', 'eagle']) {
    const reward = { kind: 'wildlife', id }
    assert.equal(grant(book, reward), 25)
    book.observations ??= {}
    book.observations[id] = ['rest', 'alert']
    book = restore(JSON.stringify(book))
    assert.equal(grant(book, reward), 0)
    assert.deepEqual(book.observations[id], ['rest', 'alert'])
  }
  assert.equal(standing(book).total, 75)
  assert(!book.unlocked.includes('rabbit'))
})

test('a hidden hare stays detectable and an obstructed escape turns without dropping the threat', () => {
  const hare = make('rabbit'),
    wolf = make('wolf', 'wolf', -26)
  hare.a.state = 'hide'
  assert.equal(detect(wolf, 'human', at(55), true, [hare]).id, hare.n.id)
  const blocked = { ...flat, clear: (_, p) => p.x >= -29.04 }
  for (let i = 0; i < 38; i++) {
    wolf.a.x = hare.a.x + 2
    wolf.a.z = hare.a.z
    hare.perceive(detect(hare, 'human', at(60), false, [wolf]), 1)
    hare.update(blocked, at(60), 0.1)
    assert.equal(hare.a.state, 'flee')
    assert(hare.a.x >= -29.04)
  }
  assert(distance(hare.a, hare.n) > 1)
  for (let i = 0; i < 9; i++) step(hare, 'human', at(60))
  assert.equal(hare.a.state, 'hide')
})
test('a wolf stays with moving prey through close range and recovery', () => {
  const wolf = make('wolf')
  for (let i = 0; i < 75; i++) {
    const p = at(-27 + Math.sin(i * 0.1), 6 + Math.cos(i * 0.1))
    assert.equal(step(wolf, 'rabbit', p), 'pursue')
    assert(distance(wolf.a, p) < 2.1)
  }
  assert.equal(step(wolf, 'rabbit', at(20)), 'return')
})
