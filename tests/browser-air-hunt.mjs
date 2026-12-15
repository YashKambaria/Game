import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

// Existing earned save. Automate camera aim only, leaving both flight paths and HP live.
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  storageState: process.env.EARNED_SAVE,
})
p.setDefaultTimeout(10000)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const key = (k) => p.keyboard.press(k),
  wait = (t) => p.waitForTimeout(t)
try {
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await p.waitForFunction(() => window.primal?.motion.grounded)
  await key('h')
  await key('4')
  await p.waitForFunction(
    () => primal.inspect().form === 'eagle' && primal.inspect().phase === 'stable',
  )
  await p.keyboard.down('Space')
  await p.waitForFunction(() => primal.motion.flight === 'flapping')
  await wait(830)
  await p.keyboard.down('s')
  await wait(1410)
  await p.keyboard.up('Space')
  await p.keyboard.down('a')
  await wait(285)
  await p.keyboard.up('a')
  const right = () => p.mouse.click(720, 450, { button: 'right' })
  await p.waitForFunction(() => primal.position.z < 2)
  await right()
  const sample = () =>
    p.evaluate(() => {
      const a = wildlife().find((a) => a.id === '-1,-1/home3'),
        m = primal.motion,
        s = primal.inspect()
      return [
        s.visible,
        s.huntPhase,
        [primal.position.x, primal.position.y, primal.position.z],
        a?.state,
        a?.combat?.view,
        m.altitude,
        m.notice,
      ]
    })
  await p.waitForFunction(
    () => {
      const a = wildlife().find((a) => a.id === '-1,-1/home3')
      const v = a?.combat.view
      if (!v) return false
      const { x, y, z } = primal.position
      primal.input.yaw = Math.atan2(x - v.x, z - v.z)
      primal.input.pitch =
        Math.atan2(y + 0.72 - v.y, Math.hypot(x - v.x, z - v.z)) -
        0.26 +
        primal.motion.vertical * 0.012
      const el = document.querySelector('.prey')
      return !el.hidden && el.innerText.includes('Eagle') && v.y > 14.3
    },
    null,
    { timeout: 4400 },
  )
  const initial = await sample()
  assert.deepEqual(initial[0], [])
  assert(initial[4].y > 14.3)

  await right()
  await p.keyboard.up('s')
  let peak = 0
  for (let i = 0; i < 100; i++) {
    await wait(55)
    const a = await p.evaluate(() => {
      const s = primal.inspect(),
        m = primal.motion
      return [s.huntPhase, Math.hypot(m.speed, m.vertical)]
    })
    peak = Math.max(peak, a[1])

    if (a[0] === 'Normal') break
  }
  const end = await sample()
  console.log('Peak speed', peak, 'Initial and final target position', initial[4], end[4])
  assert(peak >= 44 && peak <= 65.01)
  assert(Math.hypot(initial[4].x - end[4].x, initial[4].z - end[4].z) > 1)
  assert.equal(end[1], 'Normal')
  assert(await p.evaluate(() => primal.inspect().hunt.entries['-1,-1/home3']?.drop.meat))
  assert.deepEqual(errors, [])
} catch (e) {
  console.log(await sampleDebug())
  throw e
} finally {
  console.log(errors)
  await browser.close()
}
async function sampleDebug() {
  return p.evaluate(() => [
    primal.inspect().huntPhase,
    primal.position,
    primal.motion.notice,
    wildlife().find((a) => a.id === '-1,-1/home3')?.combat?.view,
  ])
}
