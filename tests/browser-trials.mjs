import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const name = process.argv[2]
assert(['rabbit', 'wolf', 'eagle'].includes(name), 'Pass rabbit, wolf or eagle')
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
p.setDefaultTimeout(6500)
const log = console.log,
  errors = []
p.on('pageerror', (e) => {
  log(e.message)
  errors.push(e.message)
})
p.on('console', (m) => {
  if (m.type() === 'error') {
    log(m.text())
    errors.push(m.text())
  }
})
const wait = (t) => p.waitForTimeout(t),
  until = (fn, t = 5500) => p.waitForFunction(fn, null, { timeout: t }),
  key = (k) => p.keyboard.press(k),
  down = (k) => p.keyboard.down(k),
  up = (k) => p.keyboard.up(k)
const shot = (n) =>
  process.env.TRIAL_GALLERY &&
  p.screenshot({ path: process.env.TRIAL_GALLERY + '/' + n + '.jpg', quality: 90 })
const status = () =>
  p.evaluate(() => {
    let { x, y, z } = primal.position,
      m = primal.motion
    return [x, y, z, m.speed, m.vertical, m.facing]
      .map((v) => +v.toFixed(2))
      .concat([
        m.grounded,
        m.flight,
        m.canLand,
        document.querySelector('.quest-link')?.innerText,
        primal.inspect().form,
        document.querySelector('.progress')?.innerText,
      ])
  })
const info = async (n) => log(n, ...(await status()))
const book = async (name, action = 'Accept quest') => {
  await key('j')
  await p.locator('.quest-index button').filter({ hasText: name }).click()
  await p.getByRole('button', { name: action, exact: true }).click()
  await wait(240)
}
const ready = async () => {
  await until(() => window.primal?.motion.grounded, 15000)
  await key('h')
  await wait(600)
}
const trial = async (n) => {
  await book(n, 'Track trial')
  await key('e')
  await wait(350)
  await info('start')
  assert.equal((await status())[10], name)
  await shot(n)
}
// Seed eligibility once, then use only ordinary controls and read-only telemetry.
const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('primal.progression.v1')))
const shrine = async () => {
  await down('Shift')
  await down('w')
  await until(() => primal.position.z < 5)
  await down('a')
  await until(() => primal.position.x < -7.45)
  await up('a')
  await until(() => primal.position.z < -14.32)
  await up('w')
  await up('Shift')
  await wait(450)
  await info('ring')
}

const report = async () =>
  log(
    await p.evaluate(() => [
      primal.inspect().hp,
      primal.inspect().huntPhase,
      primal.pitch,
      window
        .wildlife()
        .filter((a) => a.id.startsWith('trial-'))
        .map((a) => [a.id, a.x, a.z, a.speed, a.combat?.hp]),
      document.querySelector('#eagle-focus')?.innerText,
    ]),
  )
const won = async (id, xp) => {
  await until(() => primal.inspect().form === 'human', 10000)
  await info('finish')
  const s = await save()
  assert(s.unlocked.includes(id) && s.trials.includes(id))
  assert.equal(s.receipts['trial:' + id].amount, xp)
  await p.reload()
  await until(() => window.primal?.motion.grounded, 15000)
  const persisted = await save()
  assert.deepEqual(persisted.unlocked, ['human', id])
  assert.equal(persisted.receipts['trial:' + id].amount, xp)
  assert.equal((await status())[10], 'human')
}
try {
  await p.addInitScript(() => {
    const key = 'primal.progression.v1'
    if (!localStorage.getItem(key))
      localStorage.setItem(
        key,
        JSON.stringify({
          receipts: { 'challenge:trial-test': { amount: 2100, at: 1 } },
          trials: [],
          unlocked: ['human'],
        }),
      )
  })
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await ready()
  await shrine()
  if (name === 'rabbit') {
    await trial('Agility')
    assert.equal(await p.evaluate(() => wildlife().length), 0)
    await down('w')
    await until(() => wildlife().some((a) => a.id === 'trial-rabbit-wolf'), 12000)
    await up('w')
    await p.mouse.move(720, 450)
    await p.mouse.down()
    await p.evaluate(() => window.dispatchEvent(new MouseEvent('mousemove', { movementX: 1282 })))
    await p.mouse.up()
    await until(() => document.querySelector('.escape-link small'))
    await wait(380)
    await shot('warning')
    await until(() => primal.inspect().form === 'human', 9000)
    assert.match((await status())[9], /Caught by the wolf/)
    await shot('caught')
    assert.deepEqual((await save()).unlocked, ['human'])
    await key('e')
    await until(() => primal.inspect().form === 'rabbit')
    await wait(450)
    const started = Date.now()
    await p.mouse.move(720, 450)
    await p.mouse.down()
    await down('w')
    const gallery = (async () => {
      for (const [z, title] of [
        [3, 'trunk'],
        [-14, 'roots'],
        [-29, 'bend'],
      ]) {
        await p.waitForFunction(
          (z) => primal.position.z < z || primal.inspect().form === 'human',
          z,
          { timeout: 16000 },
        )
        if ((await status())[10] !== 'rabbit') break
        await shot(title)
      }
      await p.waitForFunction(
        () =>
          (primal.position.x > -10 && primal.position.z < -36) || primal.inspect().form === 'human',
        null,
        { timeout: 90000 },
      )
      if ((await status())[10] === 'rabbit') await shot('burrow')
    })()
    const trace = await p.evaluate(async () => {
      const { lane, project, logs, length } = await import('/src/game/trials/escape.ts')
      let last = -1,
        heading = 0,
        bucket = -1
      const samples = []
      while (primal.inspect().form === 'rabbit' && samples.length < 110) {
        const { x, z } = primal.position
        const { at, distance } = project(x, z)
        const [u, v] = lane(Math.min(length, at + 2.6))
        const error = Math.atan2(x - u, z - v) - heading
        const movementX = Math.round(-Math.atan2(Math.sin(error), Math.cos(error)) / 0.00245)
        window.dispatchEvent(new MouseEvent('mousemove', { movementX }))
        heading -= movementX * 0.00245
        const log = logs.find((l) => l - at <= 2.35 && l > at)
        if (log && log !== last) {
          last = log
          for (const type of ['keydown', 'keyup'])
            window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ' }))
        }
        const wolf = wildlife().filter((a) => a.id === 'trial-rabbit-wolf')
        if (wolf.length > 1) throw Error('Duplicate wolves')
        if (Math.floor(performance.now() / 1000) !== bucket) {
          bucket = Math.floor(performance.now() / 1000)
          samples.push([
            at,
            +distance.toFixed(1),
            wolf.length ? project(wolf[0].x, wolf[0].z).at : null,
          ])
        }
        await new Promise(requestAnimationFrame)
      }
      return samples
    })
    await gallery
    await up('w')
    await p.mouse.up()
    log('seconds', (Date.now() - started) / 1000, 'runner, lateral offset, wolf', trace)
    assert(trace.at(-1)[2] > 260, 'Wolf must follow through the final passage')
    await wait(300)
    await shot('escape')
    await won('rabbit', 250)
  }
  if (name === 'wolf') {
    await trial('Instinct')
    await key('t')
    await wait(500)
    await key('e')
    await down('w')
    await until(() => primal.position.z > 33, 9000)
    await info('scent')
    await report()
    await until(() => wildlife().some((a) => a.kind === 'rabbit' && a.z - primal.position.z < 2.8))
    await up('w')
    await down('Shift')
    await key('z')
    await up('Shift')
    await wait(1100)
    await info('lunge')
    await report()
    for (let i = 0; i < 11; i++) {
      await key('z')
      await wait(1000)
      await report()
      if (await p.evaluate(() => primal.inspect().form === 'human')) break
    }
    await won('wolf', 500)
  }
  if (name === 'eagle') {
    await trial('Freedom')
    await down('Space')
    await until(() => primal.position.y > 11)
    await up('Space')
    await info('launch')
    await until(() => primal.position.z < 31)
    await down('s')
    await until(() => primal.position.z < 25.5)
    await info('flight')
    await report()
    await p.mouse.click(720, 450, { button: 'right' })
    await wait(350)
    await until(() => !document.querySelector('#eagle-focus .prey').hidden)
    await wait(400)
    await report()
    await p.mouse.click(720, 450, { button: 'right' })
    for (let i = 0; i < 8; i++) {
      await wait(400)
      await info('hunt')
      await report()
    }
    await down('Space')
    await until(() => primal.position.y > 17)
    await up('Space')
    await up('s')
    await until(() => primal.position.z < -21)
    await down('s')
    await until(() => primal.position.z < -27)
    await info('perch')
    await key('l')
    await won('eagle', 750)
  }
  assert.deepEqual(errors, [])
} catch (e) {
  await info('failed')
  await report()
  await p.screenshot({ path: 'trial-failure-' + name + '.jpg' })
  throw e
} finally {
  await b.close()
}
