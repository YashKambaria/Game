import { test } from 'node:test'
import assert from 'node:assert/strict'
import { quests } from '../src/game/quests/catalog.ts'
import { advance, current, status } from '../src/game/quests/engine.ts'
import { grant, restore, standing, requiredXP } from '../src/game/progression/rewards.ts'
import { outside } from '../src/game/world/plan/frontiers.ts'
import { locations } from '../src/game/progression/save.ts'

const empty = () => ({ active: {} })
const context = (level = 1, keys = [], form = 'human') => ({
  level,
  form,
  has: (k) => keys.includes(k),
})
const accept = (id) => ({ kind: 'accept', id })
const interact = { kind: 'interact', object: 'shrine', point: [-8, -15] }
const position = (x, z) => ({ kind: 'position', point: [x, z] })
const [ring, echoes] = quests

test('stable IDs, reachable targets, valid prerequisites and creature access', () => {
  const ids = new Set()
  for (const q of quests) {
    assert(!ids.has(q.id))
    assert(q.requires?.every((id) => ids.has(id)) ?? true)
    assert(!q.form || q.form === 'human')
    assert(q.stages.length && q.stages.every((s) => s.length))
    assert.equal(new Set(q.stages.flat().map((o) => o.id)).size, q.stages.flat().length)
    for (const o of q.stages.flat()) {
      assert.equal(outside(...o.point), 0)
      if (o.kind === 'discover') assert(locations.some((l) => l.id === o.landmark))
    }
    ids.add(q.id)
  }
})
test('level and prerequisite gates both apply, completed IDs never reopen', () => {
  const log = empty()
  assert.equal(status(echoes, log, context(10)), 'Locked')
  assert.equal(status(echoes, log, context(1, ['quest:ring'])), 'Locked')
  assert.equal(advance(quests, log, accept('echoes'), context()).log, log)
  const c = context(2, ['quest:ring'])
  assert.equal(status(echoes, log, c), 'Available')
  assert.equal(status(ring, log, c), 'Completed')
  assert.equal(advance(quests, log, accept('ring'), c).log, log)
})
test('ordered interaction needs the preceding discovery, correct object and proximity', () => {
  const c = context()
  const start = advance(quests, empty(), accept('ring'), c).log
  assert.equal(status(ring, start, c), 'Active')
  assert.equal(advance(quests, start, interact, c).log, start)
  const found = advance(quests, start, { kind: 'discover', landmark: 'ruins' }, c).log
  assert.equal(advance(quests, found, { ...interact, object: 'camp' }, c).log, found)
  assert.equal(advance(quests, found, { ...interact, point: [0, 14] }, c).log, found)
  const end = advance(quests, found, interact, c)
  assert.deepEqual(end.completed, [ring])
  assert(end.dialogue)
  assert.equal(end.log.tracked, undefined)
  const book = restore(null)
  book.quests = end.log
  const reward = { kind: 'quest', id: ring.id, amount: ring.xp }
  assert.equal(grant(book, reward), 150)
  const reloaded = restore(JSON.stringify(book))
  assert.equal(grant(reloaded, reward), 0)
  assert.equal(standing(reloaded).total, 150)
  assert.deepEqual(reloaded.quests, empty())
})
test('parallel objectives credit old discoveries, track one quest and resume after reload', () => {
  const c = context(2, ['quest:ring', 'landmark:lake'])
  let log = advance(quests, empty(), accept('echoes'), c).log
  assert.deepEqual(log.active.echoes, ['lake'])
  assert.equal(current(echoes, log.active.echoes)[0].id, 'forest')
  log = advance(quests, log, accept('water'), c).log
  assert.equal(log.tracked, 'water')
  log = advance(quests, log, { kind: 'track', id: 'echoes' }, c).log
  assert.equal(log.tracked, 'echoes')
  const book = restore(null)
  grant(book, { kind: 'quest', id: 'ring', amount: 150 })
  grant(book, { kind: 'landmark', id: 'lake' })
  book.quests = log
  const saved = restore(JSON.stringify(book))
  assert.deepEqual(saved.quests, log)
  const done = advance(quests, saved.quests, { kind: 'discover', landmark: 'forest' }, c).log
  assert.equal(current(echoes, done.active.echoes)[0].id, 'shrine')
  assert.equal(advance(quests, done, { kind: 'track', id: 'echoes' }, c).log.tracked, undefined)
})
test('ordered bridge checkpoints reject shortcuts and repeated positions', () => {
  const c = context(2)
  let log = advance(quests, empty(), accept('crossing'), c).log
  const [a, b, d] = quests
    .find((q) => q.id === 'crossing')
    .stages.flat()
    .map((o) => position(...o.point))
  assert.equal(advance(quests, log, d, c).log, log)
  log = advance(quests, log, a, c).log
  assert.equal(advance(quests, log, a, c).log, log)
  assert.equal(advance(quests, log, d, c).log, log)
  log = advance(quests, log, b, c).log
  assert.equal(advance(quests, log, d, c).completed[0].id, 'crossing')
})
test('form and ability conditions gate events independently', () => {
  const wolf = context(5, [], 'wolf')
  const data = [
    {
      ...ring,
      form: 'wolf',
      stages: [[{ kind: 'ability', id: 'use', text: 'Howl', ability: 'howl', form: 'wolf' }]],
    },
  ]
  assert.equal(status(data[0], empty(), context(5)), 'Locked')
  const log = advance(data, empty(), accept('ring'), wolf).log
  const event = { kind: 'ability', ability: 'howl' }
  assert.equal(advance(data, log, event, context(5)).log, log)
  assert.equal(advance(data, log, { ...event, ability: 'sniff' }, wolf).log, log)
  assert.equal(advance(data, log, event, wolf).completed.length, 1)
})
test('campaign XP and trial eligibility thresholds', () => {
  const threshold = (level) =>
    Array.from({ length: level - 1 }, (_, i) => requiredXP(i + 1)).reduce((a, b) => a + b, 0)
  assert.deepEqual([2, 5, 10].map(threshold), [100, 1000, 4500])
  assert.equal(
    quests.reduce((sum, q) => sum + q.xp, 0),
    4750,
  )
})
