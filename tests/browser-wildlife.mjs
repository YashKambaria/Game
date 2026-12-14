import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  const wait = (t) => p.waitForTimeout(t),
    key = (k) => p.keyboard.press(k)
  const stats = () =>
    p.evaluate(() => ({
      agents: wildlife(),
      frames: streaming().frames,
      evicted: streaming().evicted,
      form: primal.inspect().form,
      flight: primal.motion.flight,
    }))
  const move = async (x, z, yaw = 0) => {
    await p.evaluate((args) => primal.relocate(...args), [x, z, yaw])
    await p.waitForFunction(
      ([x, z]) => Math.hypot(streaming().x - x, streaming().z - z) < 2 && !streaming().waiting,
      [x, z],
    )
    await wait(900)
  }
  const check = (s) => {
    const ids = s.agents.map((a) => a.id)
    assert.equal(new Set(ids).size, ids.length)
    for (const [kind, max] of Object.entries({ rabbit: 6, wolf: 3, eagle: 2 }))
      assert(s.agents.filter((a) => a.kind === kind).length <= max)
  }
  await p.waitForFunction(() => window.wildlife && wildlife().length)
  await key('h')
  const initial = await stats()
  console.log(
    'camp',
    initial.agents.map((a) => a.id + ' ' + a.kind),
  )
  const phases = new Set()
  let avoided = 0
  for (let i = 0; i < 66; i++) {
    await wait(240)
    const s = await stats()
    check(s)
    for (const a of s.agents) {
      phases.add(a.kind + ' ' + a.state)
      avoided = Math.max(avoided, a.avoided)
    }
  }
  console.log([...phases], avoided)
  for (const state of [
    'rabbit wander',
    'wolf patrol',
    'eagle takeoff',
    'eagle glide',
    'eagle land',
    'eagle rest',
  ])
    assert(phases.has(state), state)
  assert(avoided > 0)
  await key('b')
  await wait(480)
  console.log(await p.locator('#wildlife-stats').innerText())
  await key('b')
  await p.keyboard.down('Shift')
  await p.keyboard.down('s')
  await wait(5500)
  await p.keyboard.up('s')
  await p.keyboard.up('Shift')
  console.log('ground', (await stats()).frames)
  await key('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await key('Escape')
  await move(0, 14, Math.PI)
  await key('4')
  await wait(1400)
  await p.keyboard.down('Space')
  await wait(3700)
  await p.keyboard.up('Space')
  await p.keyboard.down('Shift')
  await wait(6900)
  const flight = await stats()
  console.log('flight', flight.flight, flight.frames, flight.agents.length)
  assert.equal(flight.form, 'eagle')
  assert.equal(flight.flight, 'flapping')
  await p.keyboard.up('Shift')
  for (const [x, z] of [
    [-493, 86],
    [0, 148],
    [0, 14],
    [-493, 86],
    [0, 148],
    [0, 14],
  ]) {
    await move(x, z)
    const s = await stats()
    check(s)
    console.log(
      x,
      z,
      s.agents.map((a) => a.id),
      s.evicted,
    )
    if (x === -493) assert(s.agents.every((a) => a.x < -360))
    assert(s.agents.length)
  }
  assert((await stats()).evicted > 0)
  assert.deepEqual(errors, [])
  console.log('Wildlife passed')
} finally {
  await browser.close()
}
