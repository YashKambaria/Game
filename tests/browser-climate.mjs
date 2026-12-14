import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome' })
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(13000)
  const key = (k) => p.keyboard.press(k)
  const inspect = () => p.evaluate(() => primal.inspect())
  const stats = () => p.locator('#climate-stats').innerText()
  const temperature = async () => Number((await stats()).match(/(-?[\d.]+) °C/)[1])
  const configure = async (profile, weather = 'Clear', hour = 12) => {
    await key('Escape')
    await p.locator('summary').filter({ hasText: 'Environment controls' }).click()
    await p.getByLabel('Climate profile').selectOption(profile)
    await p.getByLabel('Climate diagnostics').check()
    await p.getByLabel('Weather').selectOption(weather)
    await p.getByLabel('Freeze clock').check()
    await p.getByLabel('Time of day').fill(String(hour))
    await key('Escape')
    await p.waitForFunction(
      (profile) =>
        document.querySelector('#climate-stats').textContent.includes('· ' + profile + ' ·'),
      profile,
    )
    await p.waitForTimeout(400)
  }
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await p.waitForFunction(() => window.primal?.motion.grounded)
  await configure('local')
  const midday = await temperature()
  assert.equal((await inspect()).heat, 0)
  await configure('local', 'Clear', 0)
  assert((await temperature()) < midday)
  await configure('desert')
  const dry = await temperature()
  await p.waitForFunction(() =>
    document.querySelector('#thermal-warning').textContent.includes('Heat stress'),
  )
  console.log(await stats())
  if (process.env.CLIMATE_GALLERY)
    await p.screenshot({ path: process.env.CLIMATE_GALLERY + '/heat.jpg', quality: 92 })
  const before = await inspect()
  await key('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await key('Escape')
  await key('3')
  await p.waitForFunction(
    () => primal.inspect().form === 'wolf' && primal.inspect().phase === 'stable',
  )
  const after = await inspect()
  assert(
    after.heat >= before.heat &&
      after.hydration < before.hydration &&
      after.energy === before.energy - 10,
  )
  assert.match(await stats(), /Cold 65%/)
  await configure('desert', 'Light rain')
  await p.waitForFunction(() => primal.climate.rain > 0.7)
  assert((await temperature()) < dry - 5)
  await configure('volcanic')
  assert((await temperature()) > 35)
  await configure('aquatic', 'Clear', 0)
  assert((await temperature()) < 8)
  await configure('frozen', 'Clear', 0)
  await p.waitForFunction(
    () => document.querySelector('#thermal-warning').textContent.includes('Cold stress'),
    null,
    { timeout: 26000 },
  )
  console.log(await stats())
  const cold = (await inspect()).cold
  await p.reload()
  await p.waitForFunction(() => window.primal?.motion.grounded)
  assert((await inspect()).cold > 0 && (await inspect()).cold <= cold + 0.03)
  assert(await p.locator('#climate-stats').isHidden())
  await key('k')
  await p.waitForFunction(() => !primal.inspect().cold)
  assert.deepEqual(errors, [])
  console.log('Climate checks passed')
} finally {
  await b.close()
}
