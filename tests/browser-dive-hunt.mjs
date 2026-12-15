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
  await move(3, 25.5, -1.63)
  await p.keyboard.down('Space')
  const result = await p.evaluate(async () => {
    const id = '0,0/pair6'
    let start
    for (let i = 0; i < 180; i++) {
      await new Promise(requestAnimationFrame)
      const m = primal.motion,
        v = primal.position,
        input = primal.input
      if (m.flight === 'flapping') {
        input.keys.delete('Space')
        input.keys.add('KeyW')
        input.keys.add('KeyC')
      }
      if (v.x > 12.6) input.keys.add('KeyD')
      const rabbit = wildlife().find((a) => a.id === id)
      if (!start && v.x > 14.8 && m.flight === 'diving') {
        start = { ...rabbit.combat.view, hp: rabbit.combat.hp }
        input.pressed.add('KeyZ')
      }
      if (start && rabbit.combat.hp === 0) {
        const s = primal.inspect()
        return {
          start,
          end: rabbit.combat.view,
          state: rabbit.state,
          flight: m.flight,
          move: s.combat.move?.name,
          hit: s.combat.hit,
          drop: s.hunt.entries[id].drop,
        }
      }
    }
  })
  console.log(result)
  assert(result && result.start.hp === 26 && result.hit && result.move === 'Dive strike')
  assert.equal(result.state, 'flee')
  assert.equal(result.flight, 'diving')
  assert.equal(result.drop.kind, 'rabbit')
  assert(Math.hypot(result.end.x - result.start.x, result.end.z - result.start.z) > 0.15)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
