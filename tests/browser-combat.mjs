import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
p.setDefaultTimeout(8000)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const key = (k) => p.keyboard.press(k),
  wait = (t) => p.waitForTimeout(t)
const stats = () => p.evaluate(() => primal.inspect())
const ready = () =>
  p.waitForFunction(
    () => window.primal?.motion.grounded && window.wildlife?.().some((a) => a.combat),
  )
const move = async (x, z, yaw = 0) => {
  await p.evaluate((args) => primal.relocate(...args), [x, z, yaw])
  await wait(150)
  await ready()
}

try {
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await ready()
  await key('h')
  await key('z')
  await wait(200)
  assert.equal((await stats()).stamina, 100)

  const wolf = () => p.evaluate(() => wildlife().find((a) => a.id === '-1,0/home4'))
  const approach = async () => {
    await p.waitForFunction(() => wildlife().some((a) => a.id === '-1,0/home4' && a.z < 8.9))
    const a = await wolf()
    console.log('wolf', a.x, a.z, a.combat.hp)
    await move(a.x + 0.63, a.z - 0.94, Math.PI)
  }

  await approach()
  await key('z')
  await wait(120)
  assert.equal((await stats()).clip, 'strike')
  await key('z')
  assert.equal((await stats()).stamina, 92)
  await p.waitForFunction(() => wildlife().some((a) => a.combat?.warning > 0))
  assert.equal((await wolf()).combat.hp, 64)
  if (process.env.COMBAT_GALLERY)
    await p.screenshot({ path: process.env.COMBAT_GALLERY + '/warning.jpg' })
  await p.waitForFunction(() => primal.inspect().hp < 100)
  assert.equal((await stats()).hp, 78)
  await wait(650)
  assert.equal((await stats()).hp, 78)
  await key('x')
  await wait(125)
  assert((await p.evaluate(() => primal.motion.drive)) < 0)
  await p.reload()
  await ready()
  assert.equal((await wolf()).combat.hp, 64)
  assert.equal((await stats()).hp, 78)
  await key('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await key('Escape')
  const shift = async (n, f) => {
    await p.waitForFunction(
      () => primal.motion.grounded && !primal.inspect().cooldown && !primal.inspect().combat.move,
    )
    await key(n)
    await p.waitForFunction(
      (f) => primal.inspect().form === f && primal.inspect().phase === 'stable',
      f,
    )
  }
  const strike = async (clip, k = 'z') => {
    await p.waitForFunction(() => !primal.inspect().combat.cooldown)
    await key(k)
    await p.waitForFunction((c) => primal.inspect().clip === c, clip)
    console.log(clip, (await stats()).combat.move.name)
  }
  await shift('2', 'rabbit')
  assert.equal((await stats()).hp, 78)
  await move(16, 24)
  await strike('kick')
  await wait(750)
  await key('x')
  await wait(95)
  assert((await p.evaluate(() => primal.motion.drive)) < 0)
  await move(0, 14)
  await shift('3', 'wolf')
  await move(16, 24)
  await strike('attack')
  await wait(950)
  await strike('attack', 'Shift+z')
  assert((await p.evaluate(() => primal.motion.drive)) > 0)
  await wait(900)
  await move(0, 14)
  await shift('4', 'eagle')
  await move(16, 24)
  await strike('talon')
  await wait(950)
  await p.keyboard.down('Space')
  await p.waitForFunction(() => primal.motion.altitude > 10)
  await p.keyboard.up('Space')
  await p.keyboard.down('w')
  await p.keyboard.down('c')
  await p.waitForFunction(() => primal.motion.flight === 'diving')
  await strike('talon')
  assert.equal((await stats()).combat.move.name, 'Dive strike')
  await wait(240)
  assert(await p.evaluate(() => !primal.motion.grounded && Number.isFinite(primal.motion.speed)))
  await p.keyboard.up('c')
  await p.keyboard.up('w')
  await p.reload()
  await ready()
  await approach()
  await wait(300)
  const start = await p.evaluate(() => performance.now())
  for (let i = 0; i < 5; i++) {
    await key('z')
    await wait(980)
  }
  console.log(
    'High 1440x900',
    await p.evaluate(
      (t) => [performance.now() - t, wildlife().filter((a) => a.active).length, streaming().frames],
      start,
    ),
  )
  // A low-health save tests the same checkpoint path without waiting for several encounters.
  await p.addInitScript(() => {
    const k = 'primal.resources.v1'
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), hp: 5, hunt: undefined }))
    localStorage.removeItem('primal.wildlife.hp.v1')
  })
  await p.reload()
  await ready()
  assert.equal((await stats()).hp, 5)
  const previous = await p.evaluate(() => localStorage.getItem('primal.progression.v1'))
  await approach()
  await key('z')
  await p.waitForFunction(() => primal.inspect().hp === 100 && Math.abs(primal.position.z - 14) < 1)
  assert.equal(await p.evaluate(() => localStorage.getItem('primal.progression.v1')), previous)
  assert.deepEqual(errors, [])
  console.log('Combat, persistence, defense, flight, checkpoint passed')
} finally {
  console.log(errors)
  await browser.close()
}
