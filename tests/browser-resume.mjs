import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const url = process.env.GAME_URL ?? 'http://127.0.0.1:4173'
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
p.setDefaultTimeout(18000)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const rk = 'primal.resources.v1',
  sk = 'sandbox.' + rk
const read = async (k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), k)
const pause = async () => {
  await p.keyboard.press('Escape')
  await p.locator('.mode-switch').waitFor()
}
const key = (k) => p.keyboard.press(k)
const ready = async (mode) => {
  await p.locator('body.ready .release-label').filter({ hasText: mode }).waitFor()
  await p.waitForTimeout(700)
}
const switchTo = async (mode) => {
  await Promise.all([p.waitForNavigation(), p.locator('.mode-switch button').click()])
  await ready(mode)
}
const original = () =>
  p.evaluate(() =>
    Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('primal.'))),
  )
const state = () =>
  p.evaluate(() => [
    primal.inspect().form,
    primal.motion.flight,
    primal.position,
    primal.motion.facing,
    primal.input.yaw,
    primal.inspect().oxygen,
  ])
try {
  await p.addInitScript(() => {
    const set = Storage.prototype.setItem
    window.saves = []
    Storage.prototype.setItem = function (k, v) {
      if (k === 'primal.resources.v1') saves.push(performance.now())
      return set.call(this, k, v)
    }
    if (!sessionStorage.seed) {
      sessionStorage.seed = '1'
      localStorage.setItem(
        'primal.resources.v1',
        JSON.stringify({ version: 1, hp: 71, energy: 63, hydration: 58, checkpoint: 'waystones' }),
      )
    }
  })
  await p.goto(url)
  await ready('Adventure')
  await p.waitForFunction(
    () => JSON.parse(localStorage.getItem('primal.resources.v1')).location?.z > 140,
  )
  const old = await read(rk)
  console.log('migration', old.location, old.hp, old.oxygen)
  assert(old.hp === 71 && old.oxygen === 100 && old.location.z === 146)
  const timing = await p.evaluate(async () => {
    const start = performance.now()
    saves.length = 0
    document.dispatchEvent(new Event('visibilitychange'))
    if (!saves.length) throw Error('visibility change missed')
    await new Promise((resolve) => setTimeout(resolve, 11500))
    return saves.map((t) => Math.round(t - start))
  })
  console.log('visibility and periodic save times (ms)', timing)
  assert(timing.length === 2 && timing[1] > 9400)
  await p.keyboard.down('a')
  await p.waitForTimeout(730)
  await p.keyboard.up('a')
  await p.waitForTimeout(320)
  await pause()
  const walked = await read(rk)
  assert(Math.abs(walked.location.x - 2) > 0.5)
  assert(!(await p.evaluate(() => window.primal || window.streaming)))
  await p.reload()
  await ready('Adventure')
  await pause()
  const restored = await read(rk)
  console.log('ground', walked.location, restored.location)
  assert(
    Math.abs(walked.location.x - restored.location.x) < 0.04 &&
      Math.abs(walked.location.facing - restored.location.facing) < 0.01,
  )
  await switchTo('Sandbox')
  const before = await original()
  await pause()
  assert.equal(await p.getByText('Reset energy').count(), 0)
  await key('Escape')
  await key('4')
  await p.waitForFunction(
    () => primal.inspect().form === 'eagle' && primal.inspect().phase === 'stable',
  )
  await p.keyboard.down('Space')
  await p.waitForTimeout(2600)
  await p.keyboard.up('Space')
  await p.waitForTimeout(240)
  await pause()
  const air = await read(sk)
  console.log('air snapshot', air.location, air.stamina, air.oxygen)
  assert(air.location?.flying && air.oxygen === 100)
  await p.reload()
  await ready('Sandbox')
  const st = await state()
  console.log('air restored', st)
  assert(
    st[0] === 'eagle' &&
      st[1] === 'flapping' &&
      Math.abs(st[2].y - air.location.y) < 0.5 &&
      st[5] === 80,
  )
  await pause()
  assert((await read(sk)).stamina <= air.stamina)
  assert.deepEqual(await original(), before)
  const journal = await read('sandbox.primal.progression.v1')
  assert(!Object.keys(journal?.receipts ?? {}).length && !journal?.trials?.length)
  await switchTo('Adventure')
  await pause()
  const back = await read(rk)
  assert(
    back.oxygen === 100 &&
      back.hp === 71 &&
      back.location.form === 'human' &&
      Math.abs(back.location.x - walked.location.x) < 0.04,
  )
  assert.equal(before['primal.progression.v1'], (await original())['primal.progression.v1'])
  console.log('PASS two mode switches, isolation, rewards, resource continuity')
  const unsafe = await browser.newPage()
  await unsafe.addInitScript(() => {
    localStorage.setItem(
      'primal.resources.v1',
      JSON.stringify({
        version: 1,
        hp: 59,
        energy: 41,
        checkpoint: 'court',
        location: {
          version: 1,
          form: 'human',
          x: 9,
          z: 12,
          y: 155,
          facing: 1,
          yaw: 1,
          pitch: 0,
          flying: false,
        },
      }),
    )
  })
  await unsafe.goto(url)
  await unsafe.waitForFunction(
    () => JSON.parse(localStorage.getItem('primal.resources.v1')).location?.z === 371,
  )
  const camp = await unsafe.evaluate(() => JSON.parse(localStorage.getItem('primal.resources.v1')))
  assert(camp.hp === 59 && camp.oxygen === 100 && camp.location.x === -174)
  console.log('PASS unsafe position -> Court of the Sun')
  await unsafe.close()
  assert.deepEqual(errors, [])
} catch (e) {
  console.log(errors, await read(rk), await read(sk))
  throw e
} finally {
  await browser.close()
}
