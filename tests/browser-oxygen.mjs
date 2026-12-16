import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const ready = () => page.waitForFunction(() => window.primal?.motion.grounded)
  const read = () =>
    page.evaluate(() => {
      const { form, oxygen, hp, airway, water } = primal.inspect()
      return { form, oxygen, hp, airway, water, feet: primal.position.y }
    })
  const move = async (x, z) => {
    await page.evaluate(([x, z]) => primal.relocate(x, z), [x, z])
    await page.waitForTimeout(800)
    console.log(await read())
  }
  await page.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await ready()
  const meter = page.getByRole('meter', { name: 'Oxygen' })
  await meter.waitFor()
  assert.equal(await meter.getAttribute('aria-valuenow'), '100')
  await page.keyboard.press('p')
  await page
    .locator('.collection')
    .getByText(/40 s underwater/)
    .waitFor()
  await page.keyboard.press('p')
  await move(17, 4)
  const shallow = await read()
  assert(shallow.feet < shallow.water && shallow.airway[1] > shallow.water)
  assert.equal(shallow.oxygen, 100)
  await move(17, -10)
  await page.keyboard.down('c')
  await page.waitForFunction(() => primal.inspect().oxygen < 96)
  assert((await read()).airway[1] < (await read()).water)
  await page.keyboard.press('Escape')
  await page.getByLabel('Unlock all forms (dev)').check()
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('primal.resources.v1')))
  assert(!('energy' in saved))
  assert(Math.abs(saved.oxygen - (await read()).oxygen) < 0.1)
  await page.keyboard.press('Escape')
  await page.keyboard.up('c')
  await move(0, 14)
  await page.waitForFunction(() => primal.inspect().oxygen === 100)
  await page.keyboard.press('2')
  await page.waitForFunction(
    () => primal.inspect().form === 'rabbit' && primal.inspect().phase === 'stable',
  )
  await move(17, 4)
  // A Rabbit now floats in water that previously covered its nose.
  await page.waitForFunction(() => primal.motion.water === 'floating')
  const small = await read()
  assert(small.airway[1] >= small.water && small.feet < small.water)
  await move(17, -10)
  await page.keyboard.down('c')
  await page.waitForFunction(() => primal.inspect().oxygen < 85)
  const before = (await read()).hp
  await page.waitForFunction((hp) => primal.inspect().hp < hp - 4, before, { timeout: 60000 })
  console.log('Drowning', await read())
  assert.equal(await meter.getAttribute('aria-valuenow'), '0')
  await page.keyboard.up('c')
  await move(0, 14)
  const recovered = await read()
  assert(recovered.oxygen > 0 && recovered.oxygen < 100)
  await page.keyboard.press('3')
  await page.waitForFunction(
    () => primal.inspect().form === 'wolf' && primal.inspect().phase === 'stable',
  )
  const shifted = await read()
  console.log('Shift', shifted)
  assert(shifted.oxygen > recovered.oxygen && shifted.oxygen < recovered.oxygen + 30)
  await page.keyboard.press('Escape')
  const partial = (await read()).oxygen
  await page.reload()
  await ready()
  const restored = await read()
  console.log('Reload', partial, restored)
  assert(restored.oxygen >= partial - 1 && restored.oxygen < partial + 20)
  await page.waitForFunction(() => primal.inspect().oxygen === 100)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
