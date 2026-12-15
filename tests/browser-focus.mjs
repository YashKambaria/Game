import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

// Use an independently earned progression save and normal input. All page
// evaluations below read telemetry, never place the player or edit wildlife.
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
const sample = () =>
  p.evaluate(() => {
    const s = primal.inspect(),
      m = primal.motion
    return {
      x: primal.position.x,
      z: primal.position.z,
      heading: m.facing,
      yaw: primal.input.yaw,
      flight: m.flight,
      agl: m.altitude,
      phase: s.huntPhase,
      initial: s.lockAltitude,
      prey: s.prey,
      notice: m.notice,
      stamina: s.stamina * 2.5,
      marker: document.querySelector('.prey')?.innerText,
    }
  })
const walk = async (k, until) => {
  await p.keyboard.down(k)
  await p.waitForFunction(until)
  await p.keyboard.up(k)
  await wait(320)
}
const right = () => p.mouse.click(720, 450, { button: 'right' })
try {
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await p.waitForFunction(() => window.primal?.motion.grounded)
  assert(
    await p.evaluate(() =>
      JSON.parse(localStorage.getItem('primal.progression.v1')).trials.includes('eagle'),
    ),
  )
  await key('h')
  await key('k')
  await wait(400)
  await walk('s', () => primal.position.z >= 24.5)
  await walk('d', () => primal.position.x >= 2.85)
  await key('4')
  await p.waitForFunction(
    () => primal.inspect().form === 'eagle' && primal.inspect().phase === 'stable',
  )
  await p.mouse.wheel(0, -1200)
  console.log('launch', await sample())
  await p.keyboard.down('Space')
  await p.waitForFunction(() => primal.motion.flight === 'flapping')
  await p.keyboard.up('Space')
  await right()
  console.log(
    'aim',
    await sample(),
    await p.evaluate(() => wildlife().map((a) => [a.id, a.x, a.z])),
  )
  await p.waitForFunction(
    () => primal.input.focus && !document.querySelector('#eagle-focus .prey').hidden,
  )
  const before = await sample()
  await right()
  await p.waitForFunction(() => !!primal.inspect().prey)
  const start = await sample()
  console.log('lock', start)
  const id = start.prey
  const prey = () => p.evaluate((id) => wildlife().find((a) => a.id === id), id)
  const initial = await prey()
  assert(Math.abs(before.stamina - start.stamina - 15) < 0.2)
  if (process.env.CANCEL_DIVE) await key('Escape')
  if (process.env.COMBAT_GALLERY)
    await p.screenshot({ path: process.env.COMBAT_GALLERY + '/homing.jpg' })
  let recovery,
    last = 0,
    states = new Set()
  for (let i = 0; i < 400; i++) {
    const s = await sample()
    if (!states.has(s.phase) || i - last > 15) {
      console.log('flight', s.phase, s.agl, s.x, s.z, s.notice)
      last = i
    }
    states.add(s.phase)
    if (s.phase === 'Normal') break
    if (s.phase === 'Recovery') recovery = s
    else assert.equal(s.prey, id)
    assert(Math.abs(s.stamina - start.stamina) < 1e-6)
    await wait(40)
  }
  const end = await sample(),
    animal = await prey()
  console.log('end', end, initial.combat.view, animal?.combat?.view, animal?.combat?.hp)
  assert.equal(end.phase, 'Normal')
  assert(!(await p.evaluate(() => !!primal.input.assist)))
  if (process.env.CANCEL_DIVE) assert.equal(initial.combat.hp, animal.combat.hp)
  else {
    assert(recovery && states.has('Homing'))
    assert.equal(animal.combat.hp, 0)
    assert(
      Math.hypot(
        initial.combat.view.x - animal.combat.view.x,
        initial.combat.view.z - animal.combat.view.z,
      ) > 0.1,
    )
    assert(await p.evaluate((id) => primal.inspect().hunt.entries[id].drop.meat, id))
    assert(end.agl >= start.initial * 0.5 - 0.2)
    if (process.env.ENDURANCE) {
      await p.keyboard.down('Space')
      await p.waitForFunction(() => primal.motion.altitude > 30)
      await p.keyboard.up('Space')
      const result = await p.evaluate(async () => {
        const m = primal.motion
        const t = m.airTime,
          stamina = primal.inspect().stamina * 2.5,
          x = primal.position.x,
          z = primal.position.z
        while (m.airTime - t < 30) {
          if (m.grounded) throw Error('landed')
          await new Promise(requestAnimationFrame)
        }
        return {
          duration: m.airTime - t,
          spent: stamina - primal.inspect().stamina * 2.5,
          distance: Math.hypot(primal.position.x - x, primal.position.z - z),
        }
      })
      console.log('cruise', result)
      assert(Math.abs(result.spent - result.duration * 0.8) < 0.05)
      assert(result.distance > 250)
    }
  }
  assert.deepEqual(errors, [])
} catch (e) {
  console.error(await sample(), errors)
  throw e
} finally {
  await browser.close()
}
