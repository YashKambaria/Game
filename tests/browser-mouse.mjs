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
  await key('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await key('Escape')
  const click = () => p.mouse.click(720, 450)
  const idle = () => p.waitForFunction(() => !primal.inspect().combat.cooldown)
  const attack = async (name) => {
    await click()
    await p.waitForFunction((name) => primal.inspect().combat.move?.name === name, name)
    console.log(name)
    await idle()
  }
  await move(16, 24)
  await p.keyboard.down('q')
  await click()
  await wait(120)
  assert(!(await stats()).combat.cooldown)
  await key('Escape')
  await p.keyboard.up('q')
  await attack('Strike')
  assert(await p.evaluate(() => !!document.pointerLockElement))
  for (const [keyCode, form, name] of [
    ['2', 'rabbit', 'Kick'],
    ['3', 'wolf', 'Bite'],
    ['4', 'eagle', 'Talons'],
  ]) {
    await move(0, 14)
    await p.waitForFunction(() => !primal.inspect().cooldown)
    await key(keyCode)
    await p.waitForFunction(
      (f) => primal.inspect().form === f && primal.inspect().phase === 'stable',
      form,
    )
    await move(16, 24)
    await attack(name)
    if (form === 'wolf') {
      await p.keyboard.down('Shift')
      await attack('Lunge')
      await p.keyboard.up('Shift')
    }
  }
  await key('p')
  await wait(200)
  await click()
  await key('p')
  await wait(150)
  assert(!(await stats()).combat.cooldown)
  assert.deepEqual(errors, [])
} finally {
  console.log(errors)
  await browser.close()
}
