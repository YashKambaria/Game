import { courses, eligible } from '../src/game/trials/course.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { archivedQuests, quests } from '../src/game/quests/catalog.ts'
import { advance, current, status, readLog } from '../src/game/quests/engine.ts'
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
const interact = (object, ...point) => ({ kind: 'interact', object, point })
const position = (x, z) => ({ kind: 'position', point: [x, z] })
const ring = archivedQuests.find((q) => q.id === 'ring')
const echoes = quests.find((q) => q.id === 'echoes')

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
test('only five quests are playable and the rescue needs no archived puzzle', () => {
  assert.deepEqual(
    quests.map((q) => [q.id, q.xp]),
    [
      ['harvest', 150],
      ['well', 250],
      ['echoes', 350],
      ['survey', 550],
      ['mill', 450],
    ],
  )
  assert.equal(status(echoes, empty(), context()), 'Locked')
  assert.equal(status(echoes, empty(), context(2)), 'Available')
  assert.equal(archivedQuests.length, 11)
  for (const q of archivedQuests)
    assert.deepEqual(advance(quests, empty(), accept(q.id), context(10)).log, empty())
})

test('migration parks inactive adventures and retains exact receipts, handoffs and unlocks', () => {
  const book = restore(null)
  book.trials.push('rabbit')
  book.unlocked.push('rabbit')
  grant(book, { kind: 'quest', id: 'ring', amount: 150 })
  grant(book, { kind: 'quest', id: 'harvest', amount: 100 })
  book.quests = {
    active: {
      supplies: ['lost-order'],
      harvest: [],
      survey: ['survey-order', 'sighting'],
      mill: ['mill-order', 'pin'],
      echoes: ['snare'],
    },
    tracked: 'supplies',
  }
  const loaded = restore(JSON.stringify(book))
  assert.deepEqual(loaded.quests, {
    active: {
      survey: ['survey-order', 'sighting'],
      mill: ['mill-order', 'pin'],
      echoes: ['snare'],
    },
  })
  assert.deepEqual(loaded.archivedQuests, {
    active: { supplies: ['lost-order'] },
    tracked: 'supplies',
  })
  assert.deepEqual(loaded.receipts, book.receipts)
  assert.deepEqual(loaded.trials, book.trials)
  assert.deepEqual(loaded.unlocked, book.unlocked)
  assert.equal(grant(loaded, { kind: 'quest', id: 'harvest', amount: 150 }), 0)
  assert.equal(standing(loaded).total, 250)
  assert.deepEqual(restore(JSON.stringify(loaded)), loaded)
})

test('legacy progress rebases, symbol order and increasing hints survive reload', () => {
  const c = context()
  let log = readLog(
    archivedQuests,
    { active: { ring: ['ruins'], water: ['falls'] }, tracked: 'ring' },
    c,
  )
  assert.deepEqual(log, { active: { ring: [], water: [] }, tracked: 'ring' })
  const step = (e) => {
    const result = advance(archivedQuests, log, e, c)
    log = result.log
    return result
  }
  step(interact('sun-disc', -5, -18))
  step(interact('verse', 0, 14))
  assert.deepEqual(log.active.ring, [])
  step(interact('verse', -8, -15))
  const miss = interact('moon-disc', -11, -18)
  const hint = step(miss).dialogue
  log = readLog(archivedQuests, log, c)
  assert.notEqual(step(miss).dialogue, hint)
  step(interact('sun-disc', -11, -18))
  assert.deepEqual(log.active.ring, ['verse'])
  step(interact('sun-disc', -5, -18))
  log = readLog(archivedQuests, log, c)
  step(interact('star-disc', -8, -14.7))
  assert.deepEqual(step(miss).completed, [ring])
  const book = restore(null)
  book.quests = log
  const reward = { kind: 'quest', id: 'ring', amount: 150 }
  grant(book, reward)
  book.unlocked.push('rabbit')
  const loaded = restore(JSON.stringify(book))
  assert.deepEqual(loaded.unlocked, ['human', 'rabbit'])
  assert.equal(grant(loaded, reward), 0)
  assert.equal(standing(loaded).total, 150)
  assert.deepEqual(loaded.archivedQuests.active, { water: [] })
})
test('rescue fails on danger and both cavern routes persist without granting the chamber', () => {
  const c = context(2, ['quest:ring'])
  let log = advance(quests, empty(), accept('echoes'), c).log
  log = advance(quests, log, interact('snare', -25, 9), c).log
  assert.deepEqual(log.active.echoes, ['snare'])
  log = advance(quests, log, { kind: 'danger' }, c).log
  assert.deepEqual(log.active.echoes, [])
  for (const sign of [-1, 1]) {
    const start = advance(
      archivedQuests,
      advance(archivedQuests, log, accept('moon'), c).log,
      position(-786, -262),
      c,
    ).log
    const choice = sign < 0 ? 'root' : 'stream'
    const saved = readLog(
      archivedQuests,
      advance(archivedQuests, start, interact(choice, -786 + 1.95 * sign, -268.5), c).log,
      c,
    )
    assert.equal(saved.choices.fork, choice)
    assert.deepEqual(saved.active.moon, ['mouth', 'fork'])
  }
})
test('bridge ignores walking, low jumps, reversed stages and flights', () => {
  const c = context(2)
  let log = advance(archivedQuests, empty(), accept('crossing'), c).log
  const q = archivedQuests.find((q) => q.id === 'crossing')
  const [a, b, d, e] = q.stages.flat()
  const step = (event, ctx = c) => {
    const result = advance(archivedQuests, log, event, ctx)
    log = result.log
    return result
  }
  step(position(...a.point))
  const vault = (o) => ({ kind: 'vault', point: o.point, height: o.deck + 1 })
  step(position(...b.point))
  step({ ...vault(b), height: b.deck })
  step(vault(d))
  step(vault(b), context(10, [], 'eagle'))
  assert.equal(current(q, log.active.crossing)[0], b)
  step(vault(b))
  step(vault(d))
  assert.equal(step(position(...e.point)).completed[0], q)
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
  assert.deepEqual([2, 5, 7].map(threshold), [100, 1000, 2100])
  assert.equal(
    quests.reduce((sum, q) => sum + q.xp, 0),
    1750,
  )
})

test('reachable quest rewards unlock each trial without borrowing a locked form', () => {
  const book = restore(null)
  function quest(id) {
    const q = quests.find((q) => q.id === id)
    const player = {
      level: standing(book).level,
      form: 'human',
      has: (key) => Object.hasOwn(book.receipts, key),
    }
    assert.equal(status(q, empty(), player), 'Available')
    for (const o of q.stages.flat()) if (o.form) assert(book.unlocked.includes(o.form))
    grant(book, { kind: 'quest', id, amount: q.xp })
  }
  function trial(id) {
    const course = courses.find((c) => c.form === id)
    assert(eligible(course, standing(book).level, book.unlocked, false))
    grant(book, { kind: 'trial', id, amount: course.xp })
    book.unlocked.push(id)
  }
  quest('harvest')
  trial('rabbit')
  quest('well')
  quest('echoes')
  assert.equal(standing(book).total, 1000)
  trial('wolf')
  quest('mill')
  quest('survey')
  assert.equal(standing(book).total, 2500)
  trial('eagle')
})

test('village handoffs require each unique pickup, survive reload and pay only once', () => {
  const book = restore(null)
  const c = { level: 1, form: 'human', has: (k) => Object.hasOwn(book.receipts, k) }
  const village = quests.filter((q) => q.kind === 'Village')
  assert.deepEqual(
    village.map((q) => q.xp),
    [150, 250, 550, 450],
  )
  for (const q of village) {
    let log = advance(quests, empty(), accept(q.id), c).log
    const step = (e) => {
      const result = advance(quests, log, e, c)
      log = readLog(quests, JSON.parse(JSON.stringify(result.log)), c)
      return result
    }
    const last = q.stages.at(-1)[0]
    assert.equal(step(interact(last.object, ...last.point)).completed.length, 0)
    for (const stage of q.stages) {
      for (const o of [...stage].reverse()) {
        const e =
          o.kind === 'observe'
            ? { kind: 'observe', species: 'rabbit' }
            : interact(o.object, ...o.point)
        const result = step(e)
        if (o !== last) {
          assert(log.active[q.id].includes(o.id))
          assert.equal(step(e).completed.length, 0)
          assert.equal(log.active[q.id].filter((id) => id === o.id).length, 1)
        } else {
          assert.deepEqual(result.completed, [q])
          const reward = { kind: 'quest', id: q.id, amount: q.xp }
          assert.equal(grant(book, reward), q.xp)
          assert.equal(grant(restore(JSON.stringify(book)), reward), 0)
          assert.equal(status(q, log, c), 'Completed')
        }
      }
    }
  }
  assert.equal(standing(book).total, 1400)
})
