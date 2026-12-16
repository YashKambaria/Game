import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1200, height: 760 } })
page.setDefaultTimeout(15000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const wait = (ms) => page.waitForTimeout(ms)
const key = (k) => page.keyboard.press(k)
const down = (k) => page.keyboard.down(k)
const up = (k) => page.keyboard.up(k)
const until = (fn, arg, timeout = 15000) => page.waitForFunction(fn, arg, { timeout })
async function sample(label) {
  const p = await page.evaluate(() => {
    const { form, hp, oxygen, stamina } = primal.inspect()
    const { notice, facing, water, flight, grounded } = primal.motion
    const { x, y, z } = primal.position
    return { form, x, y, z, notice, facing, water, flight, grounded, hp, oxygen, stamina }
  })
  console.log(label, JSON.stringify(p))
  return p
}
async function walk(k, axis, n, sign = 1) {
  await down(k)
  await until(([axis, n, sign]) => (primal.position[axis] - n) * sign >= 0, [axis, n, sign])
  await up(k)
  await wait(450)
  return sample(k)
}
const ready = async () => {
  await until(() => window.primal?.motion.grounded)
  await wait(1100)
  await key('h')
}
try {
  await page.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await ready()
  const animal = ['rabbit', 'wolf'].includes(process.env.ROUTE) && process.env.ROUTE
  if (animal) {
    await key('Escape')
    await Promise.all([page.waitForNavigation(), page.locator('.mode-switch button').click()])
    await ready()
  }
  if (process.env.ROUTE !== 'river') {
    await walk('s', 'z', 18)
    await walk('d', 'x', 9)
    if (animal) {
      await key(animal === 'rabbit' ? '2' : '3')
      await until(
        (id) => primal.inspect().form === id && primal.inspect().phase === 'stable',
        animal,
      )
    }
    await down('w')
    await until(() => primal.motion.water === 'wading')
    await sample('wade')
    await until(() => primal.motion.water === 'swimming')
    await sample('swim')
    await until(() => primal.position.z < -6)
    await up('w')
    await wait(1500)
    const a = await sample('float')
    assert.equal(a.water, 'floating')
    await wait(1500)
    const b = await sample('still')
    assert(Math.hypot(a.x - b.x, a.z - b.z) < 0.05)
    await down('c')
    await until(() => primal.inspect().oxygen < 95)
    assert.equal((await sample('dive')).water, 'submerged')
    await until(() => primal.inspect().hp < 99 && primal.inspect().oxygen === 0, null, 80000)
    await sample('drowning')
    assert.equal(
      await page.getByRole('meter', { name: 'Oxygen' }).getAttribute('aria-valuenow'),
      '0',
    )
    await up('c')
    await down('Space')
    await until(() => primal.motion.water === 'floating' && primal.inspect().oxygen > 0)
    await up('Space')
    await sample('surface')
    await walk('s', 'z', 10)
    await until(() => primal.motion.grounded && primal.motion.water === 'dry')
    assert.equal((await sample('bank')).oxygen, 100)
  }
  if (!animal && process.env.ROUTE !== 'lake') {
    await key('Escape')
    await Promise.all([page.waitForNavigation(), page.locator('.mode-switch button').click()])
    await ready()
    await walk('s', 'z', 18)
    await walk('d', 'x', 9)
    await walk('w', 'z', 7, -1)
    await walk('d', 'x', 13.8)
    await walk('w', 'z', 6, -1)
    await key('4')
    await until(() => primal.inspect().form === 'eagle' && primal.inspect().phase === 'stable')
    await down('Space')
    await down('s')
    await until(() => primal.position.y > 20)
    await up('s')
    await up('Space')
    await sample('launch')
    await until(() => primal.position.z < -30)
    await down('s')
    await down('c')
    await until(() => primal.motion.water !== 'dry')
    await up('s')
    await up('c')
    await wait(1200)
    const a = await sample('river')
    await wait(2000)
    const b = await sample('drift')
    assert(b.z > a.z + 0.5)
    await down('w')
    await down('Shift')
    await wait(2200)
    const c = await sample('upstream')
    assert(c.z < b.z - 0.3)
    await up('w')
    await up('Shift')
    await down('d')
    await until(() => primal.motion.water === 'dry' && primal.motion.grounded)
    const edge = await sample('waterline')
    await until(x => primal.position.x > x + 1.2, edge.x)
    await up('d')
    assert.equal((await sample('river bank')).water, 'dry')
    await down('a')
    await until(() => primal.motion.water === 'swimming')
    await up('a')
    await wait(500)
    await down('Space')
    await until(() => primal.position.y > 13)
    assert.equal((await sample('relaunch')).water, 'dry')
    await up('Space')
  }
  assert.deepEqual(errors, [])
} catch (e) {
  await sample('failed')
  console.log(errors)
  if (process.env.WATER_CAPTURE) await page.screenshot({ path: process.env.WATER_CAPTURE })
  throw e
} finally {
  await browser.close()
}
