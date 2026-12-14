import test from 'node:test'
import assert from 'node:assert/strict'
import { grant, requiredXP, restore, standing } from '../src/game/progression/rewards.ts'
import {
  loadJournal,
  majorRegion,
  visits,
  progressKey,
  legacyKey,
  persist,
} from '../src/game/progression/save.ts'
import { locked } from '../src/game/transformations/engine.ts'

test('new game starts with zero XP and a single permanent form', () => {
  assert.deepEqual(standing(restore(null)), {
    total: 0,
    xp: 0,
    level: 1,
    trials: [],
    unlocked: ['human'],
  })
  assert.deepEqual([1, 2, 3, 10].map(requiredXP), [100, 200, 300, 1000])
})

test('exact levels, overflow and multi-level rewards retain the remainder', () => {
  const book = restore(null)
  grant(book, { kind: 'challenge', id: 'one', amount: 100 })
  assert.equal(standing(book).level, 2)
  assert.equal(standing(book).xp, 0)
  grant(book, { kind: 'challenge', id: 'two', amount: 820 })
  const { xp, level, total } = standing(book)
  assert.deepEqual([xp, level, total], [320, 4, 920])
})

test('one receipt per event across reloads even when retried with a new amount', () => {
  const book = restore(null)
  assert.equal(grant(book, { kind: 'landmark', id: 'same' }), 50)
  assert.equal(grant(book, { kind: 'region', id: 'same' }), 150)
  const saved = restore(JSON.stringify(book))
  assert.equal(grant(saved, { kind: 'landmark', id: 'same' }), 0)
  assert.equal(grant(saved, { kind: 'region', id: 'same' }), 0)
  assert.equal(grant(saved, { kind: 'challenge', id: 'same', amount: 1 }), 1)
  for (const amount of [500, NaN, -3, 0, 0.5]) {
    assert.equal(grant(saved, { kind: 'challenge', id: 'same', amount }), 0)
    if (amount !== 500) assert.equal(grant(saved, { kind: 'challenge', id: 'bad', amount }), 0)
  }
  assert.equal(standing(saved).total, 201)
})

test('major region boundaries follow the registry outside the starting valley', () => {
  assert.equal(majorRegion(0, 14), undefined)
  assert.deepEqual(
    [
      [0, 148],
      [-1650, 510],
      [1550, 320],
      [-200, 1550],
    ].map((p) => majorRegion(...p)?.id),
    ['heartlands', 'greenwood', 'fen', 'strand'],
  )
})

test('legacy timestamps migrate once including inferred regions and survive loss of the mirror', () => {
  const data = new Map([
    [legacyKey, JSON.stringify({ forest: 40, court: 41, waystones: 42, unknown: 4, lake: 'bad' })],
  ])
  const storage = { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) }
  const book = loadJournal(storage)
  assert.equal(standing(book).total, 300)
  assert.deepEqual(visits(book), { forest: 40, court: 41, waystones: 42 })
  assert.ok(data.has(progressKey))
  assert.equal(standing(loadJournal(storage)).total, 300)
  data.delete(legacyKey)
  assert.deepEqual(loadJournal(storage), book)
  book.trials.push('rabbit')
  book.unlocked.push('rabbit')
  persist(book, storage)
  assert.deepEqual(loadJournal(storage), book)
})

test('trial eligibility and temporary developer unlocks cannot grant permanent forms', () => {
  for (const [id, level] of [
    ['rabbit', 2],
    ['wolf', 5],
    ['eagle', 10],
  ]) {
    const journal = restore(null)
    const state = { ...standing(journal), level, unlockAll: false }
    assert.ok(locked(state, id))
    assert.ok(!locked({ ...state, unlockAll: true }, id))
    assert.ok(locked({ ...state, unlocked: ['human', id] }, id))
    assert.ok(locked({ ...state, trials: [id] }, id))
    const earned = { ...state, unlocked: ['human', id], trials: [id] }
    assert.ok(locked({ ...earned, level: level - 1 }, id))
    assert.ok(!locked(earned, id))
    assert.deepEqual(restore(JSON.stringify(journal)), restore(null))
  }
})

test('unavailable storage preserves session rewards and malformed entries never unlock forms', () => {
  const unavailable = () => {
    throw new Error('Storage unavailable')
  }
  const storage = { getItem: unavailable, setItem: unavailable }
  const session = loadJournal(storage)
  grant(session, { kind: 'landmark', id: 'clearing' })
  persist(session, storage)
  assert.equal(standing(session).xp, 50)
  const invalid = restore(
    JSON.stringify({
      unlockAll: true,
      level: 10,
      unlocked: ['unknown'],
      trials: ['unknown'],
      receipts: { 'region:fen': { amount: -50, at: 1 } },
    }),
  )
  assert.deepEqual(invalid, restore(null))
})

test('map visits from developer preview do not backfill an existing XP journal', () => {
  const journal = restore(null)
  grant(journal, { kind: 'landmark', id: 'clearing' }, 1)
  const storage = {
    getItem: (key) =>
      key === progressKey ? JSON.stringify(journal) : JSON.stringify({ clearing: 1, ridge: 2 }),
  }
  const loaded = loadJournal(storage)
  assert.equal(standing(loaded).total, 50)
  assert.equal(grant(loaded, { kind: 'landmark', id: 'ridge' }), 50)
  assert.equal(grant(loaded, { kind: 'landmark', id: 'ridge' }), 0)
})
