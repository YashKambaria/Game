import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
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
  await wait(750)
  await info('start')
  await shot(n)
}
// Fresh context. Only read game telemetry, never relocate or modify the save.
const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('primal.progression.v1')))
const camp = async () => {
  await p.reload()
  await ready()
  await info('camp')
}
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
const shift = async (k, form) => {
  await key(k)
  await p.waitForFunction(
    (f) => primal.inspect().phase === 'stable' && primal.inspect().form === f,
    form,
  )
}
const paid = async (id) => {
  const s = await save()
  log(
    'earned',
    id,
    Object.values(s.receipts).reduce((sum, r) => sum + r.amount, 0),
  )
  assert.ok(s.receipts[id], id)
}
const west = async () => {
  await down('a')
  await until(() => primal.position.x < -17.7)
  await key('Space')
  await until(() => primal.position.x < -24.5)
  await up('a')
  await wait(500)
  await down('w')
  await wait(1100)
  await up('w')
  await wait(350)
  await info('west')
}
try {
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await ready()
  await book('The Silent Ring')
  await shrine()
  await key('e')
  await wait(380)
  await paid('quest:ring')
  const first = await save()
  await trial('Agility')
  await down('q')
  assert.equal(await p.locator('.spirit-wheel').getAttribute('aria-hidden'), 'true')
  await up('q')
  await key('1')
  await wait(200)
  assert.equal((await status())[10], 'rabbit')
  await key('m')
  await p.locator('.focus-goal').click()
  await key('m')
  await wait(250)
  await key('v')
  await wait(400)
  await info('cancel')
  assert.equal((await status())[10], 'human')
  assert.deepEqual(await save(), first)
  await trial('Agility')
  await camp()
  assert.deepEqual(await save(), first)
  await shrine()
  await trial('Agility')
  await down('Shift')
  await down('w')
  await until(() => primal.position.z < 10)
  await up('w')
  await up('Shift')
  await key('t')
  await wait(450)
  assert.equal((await status())[2], 12)
  await down('Shift')
  await down('w')
  await until(() => primal.position.z < 10)
  await key('Space')
  await until(() => primal.position.z < 7.1)
  await up('w')
  await up('Shift')
  await wait(1000)
  await info('landing')
  await shot('burrow')
  await down('c')
  await down('w')
  await until(() => primal.inspect().form === 'human', 9000)
  await up('c')
  await up('w')
  await wait(250)
  await paid('trial:rabbit')
  const earned = await save()
  assert.equal(earned.receipts['trial:rabbit'].amount, 250)
  assert.deepEqual(Object.keys(earned.receipts), [...Object.keys(first.receipts), 'trial:rabbit'])
  log('Agility', await p.evaluate(() => streaming().frames))
  await book('A Borrowed Heartbeat')
  await book('The Smallest Scout')
  await camp()
  await shift('2', 'rabbit')
  await west()
  await down('c')
  await wait(450)
  await up('c')
  await info('scout')
  await camp()
  await paid('quest:roots')
  await down('w')
  await until(() => primal.position.z < 0)
  await up('w')
  await down('d')
  await until(() => primal.position.x > 3.7)
  await up('d')
  await wait(350)
  await paid('landmark:lake')
  await camp()
  await shrine()
  await key('e')
  await wait(400)
  await paid('quest:echoes')
  await trial('Instinct')
  await key('e')
  await wait(300)
  await shot('scent')
  await down('w')
  await until(() => primal.position.x < -17.7)
  await key('Space')
  await until(() => primal.position.x < -25)
  await up('w')
  await wait(500)
  await info('leap')
  await down('d')
  await wait(1100)
  await up('d')
  await info('end')
  await paid('trial:wolf')
  log('Instinct', await p.evaluate(() => streaming().frames))
  await book('The Pack')
  await camp()
  await shift('3', 'wolf')
  await key('e')
  await wait(420)
  await west()
  await camp()
  await shrine()
  await shift('3', 'wolf')
  await key('r')
  await wait(400)
  await paid('quest:chorus')
  await book('The Sunward Oath')
  await book('The Long Road Home')
  await camp()
  await down('Shift')
  await down('s')
  await until(() => primal.position.z > 148, 32000)
  await info('meadow')
  let left = false
  for (let i = 0; i < 520; i++) {
    const [x, , z] = await status()
    if (z >= 353) break
    const goal = z < 258 ? -(z - 148) * 0.6 : 192 - z
    if (left !== x > goal) {
      left = !left
      await (left ? down : up)('a')
    }
    if (i % 40 === 0) log(x, z)
    await wait(120)
  }
  await up('s')
  if (!left) await down('a')
  // Approach the inscription down the aisle between the two outer colonnades.
  await until(() => primal.position.x < -175.6, 9000)
  await up('a')
  await wait(320)
  await down('s')
  await until(() => primal.position.z > 366)
  await up('s')
  await up('Shift')
  await wait(450)
  await info('court')
  await key('e')
  await wait(400)
  await paid('quest:oath')
  await camp()
  await paid('quest:courier')
  // Recover after the cross-country sprint using the normal camp action.
  await key('k')
  await until(() => primal.inspect().stamina === 100)
  await shrine()
  const home = await status()
  const prior = await save()
  const stats = () =>
    p.evaluate(() => {
      const { energy, stamina, body, collider } = primal.inspect()
      return { energy, stamina, body, collider }
    })
  // Let normal sprint recovery finish before comparing the borrowed form snapshot.
  await until(() => primal.inspect().stamina === 100, 12000)
  const resources = await stats()
  await trial('Freedom')
  // Overshoot the rings and leave the course. Check the automatic return before retrying.
  await down('Space')
  await until(() => primal.inspect().form === 'human', 13000)
  await up('Space')
  await wait(360)
  assert.deepEqual(await stats(), resources)
  assert.ok((await status()).slice(0, 3).every((v, i) => Math.abs(v - home[i]) < 0.04))
  assert.deepEqual(await save(), prior)
  await key('e')
  await wait(750)
  await down('Space')
  await until(() => primal.position.z < -3.3)
  await up('Space')
  await key('g')
  await shot('glide')
  await until(() => primal.position.z < -10.8)
  await down('s')
  await until(() => primal.position.z < -22)
  await key('l')
  await wait(2600)
  await up('s')
  await info('end')
  await paid('trial:eagle')
  log('Freedom', await p.evaluate(() => streaming().frames))
  await camp()
  const s = await save()
  assert.equal(
    Object.values(s.receipts).reduce((sum, r) => sum + r.amount, 0),
    5250,
  )
  assert.deepEqual(s.trials, ['rabbit', 'wolf', 'eagle'])
  assert.deepEqual(s.unlocked, ['human', ...s.trials])
  await p.keyboard.down('q')
  await wait(350)
  await shot('unlocked')
  await p.keyboard.up('q')
  for (const [i, f] of s.trials.entries()) {
    await shift(String(i + 2), f)
    await wait(1200)
  }
  assert.deepEqual(await save(), s)
  assert.deepEqual(errors, [])
  if (process.env.EARNED_SAVE) await p.context().storageState({ path: process.env.EARNED_SAVE })
  log('Passed', s)
} catch (e) {
  log(e.message)
  await info('error')
  log(await save())
  await shot('error')
  process.exitCode = 1
} finally {
  await b.close()
}
