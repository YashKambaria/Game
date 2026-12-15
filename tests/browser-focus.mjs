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
const ready = () =>
  p.waitForFunction(
    () => window.primal?.motion.grounded && window.wildlife?.().some((a) => a.combat),
  )
const move = async (x, z, yaw = 0) => {
  await p.evaluate((args) => primal.relocate(...args), [x, z, yaw])
  await wait(150)
  await ready()
}
// DEV launch positioning and input timing only. The live wildlife pool drives the target.
try {
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await ready()
  await key('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await key('Escape')
  await key('4')
  await p.waitForFunction(
    () => primal.inspect().form === 'eagle' && primal.inspect().phase === 'stable',
  )
  await move(3, 24.5, -1.695)
  await p.mouse.wheel(0, -1200)
  await p.keyboard.down('Space')
  await p.waitForFunction(() => primal.motion.flight === 'flapping')
  await p.keyboard.up('Space')
  const right = () => p.mouse.click(720, 450, { button: 'right' })
  const target = () => p.evaluate(() => wildlife().find((a) => a.id === '0,0/pair6'))
  await right()
  await p.waitForFunction(
    () => primal.input.focus && !document.querySelector('#eagle-focus .prey').hidden,
  )
  const start = await target()
  assert.equal(start.combat.hp, 26)
  await right()
  await p.waitForFunction(() => primal.input.assist && primal.motion.flight === 'diving')
  if (process.env.COMBAT_GALLERY)
    await p.screenshot({ path: process.env.COMBAT_GALLERY + '/lock.jpg' })
  await p.waitForFunction(() => primal.inspect().combat.move?.name === 'Dive strike')
  const during = await target()
  if (process.env.CANCEL_DIVE) await key('Escape')
  await p.waitForFunction(() => !primal.input.focus)
  const end = await target()
  console.log(
    await p.evaluate(() => [
      primal.motion.notice,
      primal.motion.altitude,
      primal.motion.flight,
      primal.position.x,
      primal.position.z,
    ]),
  )
  console.log(start.combat.view, during.state, end.combat.view, end.combat.hp)
  if (process.env.CANCEL_DIVE) {
    assert.equal(end.combat.hp, 26)
    assert(!(await p.evaluate(() => primal.inspect().combat.hit)))
  } else {
    assert.equal(end.combat.hp, 0)
    assert(await p.evaluate(() => primal.inspect().combat.hit))
  }
  assert.equal(during.state, 'flee')
  assert(
    Math.hypot(start.combat.view.x - end.combat.view.x, start.combat.view.z - end.combat.view.z) >
      0.2,
  )

  await wait(350)
  assert(
    await p.evaluate(
      () =>
        primal.motion.flight === 'flapping' && primal.motion.altitude > 0 && !primal.input.assist,
    ),
  )
  await p.waitForFunction(() => !primal.inspect().combat.cooldown)
  for (const k of ['Escape', 'a']) {
    await right()
    await p.waitForFunction(() => primal.input.focus)
    await key(k)
    await p.waitForFunction(
      () => !primal.input.focus && document.querySelector('#eagle-focus').hidden,
    )
  }
  assert.deepEqual(errors, [])
} finally {
  console.log(errors)
  await browser.close()
}
