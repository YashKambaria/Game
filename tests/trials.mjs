import test from 'node:test'
import assert from 'node:assert/strict'
import { attempt, courses, eligible } from '../src/game/trials/course.ts'
import { grant, restore, standing } from '../src/game/progression/rewards.ts'
import { advance } from '../src/game/quests/engine.ts'
import { archivedQuests, quests } from '../src/game/quests/catalog.ts'
import { encounter } from '../src/game/trials/encounter.ts'
import { newMotion } from '../src/game/player/form.ts'

const [rabbit, wolf, eagle] = courses
function simulate(course) {
  const run = attempt(course)
  const sample = (i, changes = {}, dt = 1 / 60) => {
    const {
      point: [x, z],
      y = 2,
    } = course.steps[i]
    return run.step(
      { ...newMotion(), hp: 100, grounded: true, x, y, z, floor: 2, form: course.form, ...changes },
      dt,
    )
  }
  return { run, sample }
}
test('level, preview and permanent completion gate all courses', () => {
  for (const [i, c] of courses.entries()) {
    const level = [2, 5, 7][i]
    assert(!eligible(c, level - 1, ['human'], false))
    assert(!eligible(c, level, ['human'], true))
    assert(!eligible(c, level, ['human', c.form], false))
    assert(eligible(c, level, ['human'], false))
  }
})
test('Agility requires pursuit, both jumps, narrow passages and sustained cover', () => {
  const { sample, run } = simulate(rabbit)
  sample(0, { speed: 9 })
  assert.equal(run.index, 0)
  sample(0, { speed: 9, pursued: true })
  sample(1, { grounded: false, y: 3.6 })
  assert.equal(run.index, 1)
  for (const i of [1, 3]) {
    sample(i, { grounded: false, y: 3.6, vertical: 4 })
    sample(i + 1)
    assert.equal(run.index, i + 1)
    sample(i + 1, { crouch: true })
  }
  sample(5, { crouch: true }, 4)
  sample(5)
  assert.equal(sample(5, { crouch: true }, 5), 'running')
  assert.equal(sample(5, { crouch: true }, 1), 'complete')
  assert.equal(simulate(rabbit).sample(0, { hp: 85 }), 'failed')
})
test('Instinct requires new scented ground, a kill and survival or victory in territory', () => {
  for (const result of ['survive', 'repel', 'leave']) {
    const { sample, run } = simulate(wolf)
    sample(0)
    assert.equal(run.index, 0)
    sample(0, { scent: 8 })
    for (let i = 0; i < 6; i++) sample(1, { scent: 8, speed: 6, z: 15 }, 1)
    assert.equal(run.detail, 'Tracked 1/14 m')
    for (let z = 16; z <= 33; z++) sample(1, { scent: 8, speed: 6, z }, 1 / 6)
    sample(2)
    assert.equal(run.index, 2)
    sample(2, { hunted: true })
    assert.equal(sample(3, {}, 41), 'running')
    if (result === 'leave') assert.equal(sample(3, { x: 14 }), 'failed')
    else if (result === 'repel') assert.equal(sample(3, { rivalDefeated: true }), 'complete')
    else assert.equal(sample(3, { pursued: true }, 40), 'complete')
  }
})
test('Freedom requires continuous canyon clearance, target lock, kill and a high perch', () => {
  const { sample, run } = simulate(eagle)
  const fly = { grounded: false, flight: 'flapping' }
  sample(0, fly)
  assert.equal(run.index, 0)
  sample(0, { ...fly, flight: 'takeoff' })
  sample(1, { ...fly, z: 40 })
  sample(1, { ...fly, z: 32, y: 20 })
  sample(1, fly)
  assert.equal(run.index, 1)
  sample(1, { ...fly, z: 40 })
  sample(1, fly)
  sample(2, { ...fly, hunted: true })
  assert.equal(run.index, 2)
  sample(2, { ...fly, locked: true })
  sample(3, fly)
  assert.equal(run.index, 3)
  sample(3, { ...fly, hunted: true })
  assert.equal(sample(4, { flight: 'perched', y: 2 }), 'running')
  assert.equal(sample(4, { flight: 'perched' }), 'complete')
})
test('off-course, wrong form, missed canyon and timeout require a fresh attempt', () => {
  for (const [p, dt] of [
    [{ x: 66 }, 1],
    [{ form: 'wolf' }, 1],
    [{}, 181],
    [{ z: 20 }, 1],
  ]) {
    const { sample } = simulate(eagle)
    sample(0, { grounded: false, flight: 'takeoff' })
    assert.equal(sample(1, p, dt), 'failed')
    assert.equal(sample(1, { grounded: false, flight: 'flapping' }), 'failed')
    assert.equal(simulate(eagle).run.index, 0)
  }
})
test('trial encounter respects obstacles, follows changing position and patrols locally', () => {
  const height = () => 2
  const h = { height, water: () => 0, supported: () => true, clear: () => false }
  const chase = encounter('rabbit', height)
  const player = { x: -32, z: 20, y: 2 }
  chase.agent.update(h, player, 0.1)
  assert.equal(chase.pursued, false)
  h.clear = () => true
  chase.agent.update(h, player, 0.1)
  assert(chase.pursued && chase.agent.a.z < 28)
  chase.agent.update(h, { ...player, x: -28 }, 0.1)
  assert(chase.agent.a.x > -32)
  for (const form of ['wolf', 'eagle']) {
    const { agent } = encounter(form, height)
    const origin = agent.a.z
    const points = []
    for (let i = 0; i < 120; i++) {
      agent.update(h, player, 0.1)
      points.push(agent.a.z - origin)
    }
    assert(Math.min(...points) < -2 && Math.max(...points) > 2)
    assert(points.every((z) => Math.abs(z) < 3.3))
  }
})
test('7A receipt migration recalculates standing without replaying quests or losing history', () => {
  const prior = {
    receipts: {
      'landmark:forest': { amount: 50, at: 1 },
      'quest:ring': { amount: 150, at: 2 },
      'trial:rabbit': { amount: 250, at: 3 },
      'landmark:ruins': { amount: 50, at: 4 },
    },
    trials: ['rabbit'],
    unlocked: ['human', 'rabbit'],
    quests: { tracked: 'echoes', active: { echoes: ['forest'] } },
  }
  const migrated = restore(JSON.stringify(prior))
  assert.deepEqual(migrated, { ...prior, quests: { tracked: 'echoes', active: { echoes: [] } } })
  assert.deepEqual(standing(migrated), {
    total: 500,
    level: 3,
    xp: 200,
    trials: ['rabbit'],
    unlocked: ['human', 'rabbit'],
  })
  for (const c of courses) {
    const reward = { kind: 'trial', id: c.form, amount: c.xp }
    assert.equal(grant(migrated, reward), c === rabbit ? 0 : c.xp)
    assert.equal(grant(restore(JSON.stringify(migrated)), reward), 0)
  }
})
test('ability checkpoints require the right place as well as the real action', () => {
  const log = { active: { roots: ['edge'] } }
  const act = (point) =>
    advance(
      archivedQuests,
      log,
      { kind: 'ability', ability: 'crouch', point },
      { level: 3, form: 'rabbit', has: () => false },
    ).log
  assert.equal(act([0, 14]), log)
  assert.deepEqual(act([-24, 9]).active.roots, ['edge', 'hide'])
})
test('the short campaign reaches each threshold before spending its trial reward', () => {
  const book = restore(null)
  const earn = (kind, id, amount) =>
    assert.ok(grant(book, amount ? { kind, id, amount } : { kind, id }))
  const quest = (id) => {
    const q = quests.find((q) => q.id === id)
    assert.ok(standing(book).level >= q.level)
    for (const required of q.requires ?? []) assert.ok(book.receipts['quest:' + required])
    if (q.trial) assert.ok(book.receipts['trial:' + q.trial])
    earn('quest', id, q.xp)
  }
  const trial = (course) => {
    assert.ok(eligible(course, standing(book).level, book.unlocked, false))
    earn('trial', course.form, course.xp)
  }
  // One automatic discovery at spawn is enough. Skip the distant mill and wildlife XP.
  earn('landmark', 'clearing')
  quest('harvest')
  quest('well')
  quest('echoes')
  quest('survey')
  trial(rabbit)
  trial(wolf)
  assert.equal(standing(book).total, 2100)
  trial(eagle)
  assert.equal(standing(book).total, 2850)
})
