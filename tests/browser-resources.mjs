// Isolated browser profile. Seed depleted values so this test need not wait half an hour.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const key = (k) => page.keyboard.press(k)
  const until = (fn) => page.waitForFunction(fn, null, { timeout: 15000 })
  const inspect = () => page.evaluate(() => primal.inspect())
  const journal = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('primal.progression.v1')))
  const ready = () => until(() => window.primal?.motion.grounded)
  await page.addInitScript(() => {
    if (!localStorage.getItem('primal.resources.v1'))
      localStorage.setItem(
        'primal.resources.v1',
        JSON.stringify({
          version: 1,
          hp: 61,
          oxygen: 100,
          stamina: 0,
          delay: 2,
          exhausted: true,
          satiety: 14,
          hydration: 9,
        }),
      )
  })
  await page.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176/')
  await ready()
  await until(() => document.querySelector('#needs-status')?.textContent.includes('Exhausted'))
  assert.equal(await page.locator('.needs .gauge').count(), 2)
  if (process.env.RESOURCE_GALLERY)
    await page.screenshot({ path: process.env.RESOURCE_GALLERY + '/needs.jpg', quality: 90 })
  await key('Escape')
  await page.getByLabel('Unlock all forms (dev)').check()
  await key('Escape')
  await key('2')
  await until(() => primal.inspect().form === 'rabbit' && primal.inspect().phase === 'stable')
  const rabbit = await inspect()
  assert.equal(rabbit.hp, 61)
  assert.equal(rabbit.oxygen, 100)
  assert(rabbit.hydration < 9 && rabbit.satiety < 14)
  await page.waitForTimeout(1250)
  assert.equal((await inspect()).oxygen, 100)
  await page.reload()
  await ready()
  const restored = await inspect()
  assert.equal(restored.oxygen, 100)
  assert.equal(restored.hp, 61)
  assert(restored.hydration <= rabbit.hydration && restored.stamina < 100)
  await key('Escape')
  const paused = await inspect()
  await page.waitForTimeout(420)
  assert.equal((await inspect()).hydration, paused.hydration)
  await key('Escape')
  await key('k')
  await until(() => primal.inspect().hp === 100)
  const camp = await inspect()
  assert(camp.stamina === 100 && camp.oxygen === 100 && camp.satiety > 99 && camp.hydration > 99)
  console.log('Persistence, shift, pause and camp passed')
  const before = await journal()
  await page.evaluate(() => primal.relocate(2.72, 13.04))
  await until(() => primal.inspect().hp < 98)
  await until(
    () =>
      primal.inspect().hp === 100 && Math.abs(primal.position.x) < 0.1 && primal.motion.grounded,
  )
  const after = await inspect()
  assert.equal(after.body, camp.body)
  assert.equal(after.playerColliders, 1)
  assert.deepEqual(await journal(), before)
  assert.equal(after.form, 'human')
  assert.deepEqual(errors, [])
  console.log('Fire damage, checkpoint, body reuse and progress preservation passed')
} finally {
  await browser.close()
}
