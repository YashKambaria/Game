import test from 'node:test'
import assert from 'node:assert/strict'
import { attempt, courses, eligible } from '../src/game/trials/course.ts'
import { grant, restore, standing } from '../src/game/progression/rewards.ts'
import { advance } from '../src/game/quests/engine.ts'
import { quests } from '../src/game/quests/catalog.ts'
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
      { ...newMotion(), grounded: true, x, y, z, floor: 2, form: course.form, ...changes },
      dt,
    )
  }
  return { run, sample }
}
test('level, preview and permanent completion gate all courses', () => {
  for (const [i, c] of courses.entries()) {
    const level = [2, 5, 10][i]
    assert(!eligible(c, level - 1, ['human'], false))
    assert(!eligible(c, level, ['human'], true))
    assert(!eligible(c, level, ['human', c.form], false))
    assert(eligible(c, level, ['human'], false))
  }
})
test('Agility requires sprint, airborne clearance and crouched passage in order', () => {
  const { sample, run } = simulate(rabbit)
  sample(0, { speed: 5 })
  sample(1, { grounded: false, vertical: 6, y: 3 })
  assert.equal(run.index, 0)
  sample(0, { speed: 9 })
  sample(1, { grounded: false, y: 3.6 })
  assert.equal(run.index, 1)
  sample(1, { grounded: false, y: 3.6, vertical: 4 })
  sample(2)
  sample(4, { crouch: true })
  assert.equal(run.index, 2)
  for (const i of [2, 3, 4])
    assert.equal(sample(i, { crouch: true }), i === 4 ? 'complete' : 'running')
  assert.equal(run.index, 5)
})
test('Instinct checks all three scented pickups and a real leap', () => {
  const { sample, run } = simulate(wolf)
  sample(0)
  assert.equal(run.index, 0)
  for (const i of [0, 1]) sample(i, { scent: 8 })
  sample(2, { speed: 8 })
  assert.equal(run.index, 2)
  sample(2, { y: 3.6, grounded: false, vertical: 5 })
  assert.equal(sample(3), 'running')
  assert.equal(sample(3, { scent: 1 }), 'complete')
})
test('Freedom checks launch, ring heights, continuous glide and Sunspire contact', () => {
  const { sample, run } = simulate(eagle)
  const fly = { grounded: false, flight: 'flapping' }
  sample(0, fly)
  assert.equal(run.index, 0)
  sample(0, { ...fly, flight: 'takeoff' })
  sample(1, { ...fly, y: 3 })
  assert.equal(run.index, 1)
  sample(1, fly)
  sample(2, fly)
  const glide = { ...fly, flight: 'gliding' }
  sample(2, glide)
  assert.equal(run.index, 2)
  for (let i = 0; i < 24; i++) sample(2, glide)
  assert.equal(run.index, 3)
  assert.equal(sample(3, { flight: 'perched' }), 'complete')
})
test('off-course, wrong form, early landing and timeout are terminal until restart', () => {
  for (const [p, dt] of [
    [{ x: 66 }, 1],
    [{ form: 'wolf' }, 1],
    [{}, 121],
    [{ flight: 'landing' }, 1],
  ]) {
    const { sample } = simulate(eagle)
    sample(0, { grounded: false, flight: 'takeoff' })
    assert.equal(sample(1, p, dt), 'failed')
    assert.equal(sample(1, { grounded: false, flight: 'flapping' }), 'failed')
    assert.equal(simulate(eagle).run.index, 0)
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
  assert.deepEqual(migrated, prior)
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
      quests,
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
  earn('landmark', 'clearing')
  earn('landmark', 'ruins')
  quest('ring')
  trial(rabbit)
  earn('landmark', 'forest')
  quest('roots')
  earn('landmark', 'lake')
  quest('echoes')
  trial(wolf)
  quest('chorus')
  earn('region', 'heartlands')
  earn('landmark', 'waystones')
  earn('landmark', 'court')
  quest('oath')
  quest('courier')
  assert.equal(standing(book).total, 4500)
  trial(eagle)
  assert.equal(standing(book).total, 5250)
})
