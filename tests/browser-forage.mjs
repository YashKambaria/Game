// Isolated depleted save, development relocation and form preview for focused interaction checks.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const wait = (t) => page.waitForTimeout(t),
  key = (k) => page.keyboard.press(k)
const until = (f, arg) => page.waitForFunction(f, arg, { timeout: 12000 })
const stats = () =>
  page.evaluate(() => {
    const a = primal.inspect()
    return [
      a.form,
      a.clip,
      a.satiety,
      a.hydration,
      primal.motion.notice,
      document.querySelector('#forage-hint').textContent,
      primal.forage().length,
    ]
  })
const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('primal.resources.v1')))
async function move(x, z, yaw = 0) {
  await page.evaluate((args) => primal.relocate(...args), [x, z, yaw, 0.28])
  await until(
    ([x, z]) =>
      Math.hypot(primal.position.x - x, primal.position.z - z) < 0.45 &&
      !streaming().waiting &&
      primal.motion.grounded,
    [x, z],
  )
  await wait(620)
}
async function shift(k) {
  await until(() => primal.inspect().cooldown === 0)
  await key(k)
  await until(
    (f) => primal.inspect().form === f && primal.inspect().phase === 'stable',
    ['', 'human', 'rabbit', 'wolf', 'eagle'][+k],
  )
}
async function eat(name) {
  const prior = await stats()
  await key('y')
  await wait(270)
  const current = await stats()
  console.log(name, current)
  assert(name === 'fish' ? current[3] > prior[3] + 8 : current[2] > prior[2] + 5)
  assert.match(current[4], new RegExp(name, 'i'))
  await wait(980)
}
const ready = () =>
  until(() => window.primal?.motion.grounded && primal.forage().some((a) => a.kind === 'bread'))
try {
  await page.addInitScript(() => {
    if (!localStorage.getItem('primal.resources.v1'))
      localStorage.setItem(
        'primal.resources.v1',
        JSON.stringify({ version: 1, hp: 74, energy: 100, satiety: 8, hydration: 9 }),
      )
  })
  await page.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await ready()
  await wait(480)
  console.log(
    await page.evaluate(() =>
      primal
        .forage()
        .filter((n) => !n.id.startsWith('wild'))
        .map((n) => n.id),
    ),
  )
  await eat('bread')
  const end = (await save()).until['camp/clearing/bread']
  await page.reload()
  await ready()
  await key('y')
  await wait(300)
  assert.match((await stats())[4], /Replenishes/)
  await key('Escape')
  await page.getByLabel('Unlock all forms (dev)').check()
  await key('Escape')
  await shift('2')
  await eat('clover')
  await move(3.25, 15.25)
  await key('y')
  await wait(300)
  assert.match((await stats())[4], /cannot eat/)
  await shift('3')
  await eat('meat')
  await move(2.3, -6)
  await shift('4')
  await eat('fish')
  await move(3.75, -6)
  const before = await stats()
  await key('u')
  await wait(320)
  console.log('lake', await stats())
  assert((await stats())[3] > before[3] + 40)
  await move(-249, 1590)
  await key('u')
  await wait(300)
  console.log('coast', await stats())
  assert.match((await stats())[4], /Saltwater/)
  assert(!(await page.evaluate(() => primal.forage().some((n) => n.id.includes('clearing')))))
  await move(0, 14)
  assert.equal((await save()).until['camp/clearing/bread'], end)
  await shift('1')
  const camps = await page.evaluate(
    async () => (await import('/src/game/resources/forage.ts')).camps,
  )
  for (const camp of camps.filter((c) => c.id !== 'waystones')) {
    await move(camp.spawn.x, camp.spawn.z)
    await key('k')
    await wait(200)
    console.log('checkpoint', camp.id, (await save()).checkpoint)
    assert.equal((await save()).checkpoint, camp.id)
  }
  await move(2.9, 149, -0.34)
  await wait(2200)
  if (process.env.FORAGE_GALLERY)
    await page.screenshot({ path: process.env.FORAGE_GALLERY + '/rest.jpg', quality: 92 })
  await key('k')
  await wait(320)
  console.log('rest', await stats())
  assert.equal((await save()).checkpoint, 'waystones')
  await page.reload()
  await ready()
  assert.equal((await save()).checkpoint, 'waystones')
  await move(2.72, 13.04)
  await until(() => primal.inspect().hp < 98)
  await until(
    () =>
      primal.inspect().hp === 100 &&
      Math.hypot(primal.position.x - 2, primal.position.z - 146) < 0.2 &&
      primal.motion.grounded,
  )
  assert.equal(await page.evaluate(() => primal.inspect().playerColliders), 1)
  assert.deepEqual(errors, [])
  console.log('Forage and checkpoint checks passed')
} catch (e) {
  console.error(errors, await stats().catch(() => null))
  throw e
} finally {
  await browser.close()
}
