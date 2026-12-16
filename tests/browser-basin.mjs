import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const url = process.env.GAME_URL ?? 'http://127.0.0.1:5176'
const gallery = process.env.BASIN_GALLERY
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const dev = await p.context().newCDPSession(p)
  const errors = []
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    if (m.type() === 'warning') console.log(m.text().slice(0, 150))
  })
  p.on('pageerror', (e) => errors.push(e.message))
  const wait = (ms) => p.waitForTimeout(ms)
  const press = (k) => p.keyboard.press(k),
    down = (k) => p.keyboard.down(k),
    up = (k) => p.keyboard.up(k)
  const read = () =>
    p.evaluate(() => ({ ...primal.inspect(), ...primal.motion, ...primal.position }))
  const stats = () => p.evaluate(() => window.streaming())
  const shot = async (name) => {
    if (gallery) {
      await mkdir(gallery, { recursive: true })
      await p.screenshot({ path: gallery + '/' + name + '.jpg', quality: 91 })
    }
  }
  const ready = () =>
    p.waitForFunction(() => primal.motion.grounded && !streaming().waiting && !streaming().pending)
  const move = async (x, z, yaw = 0, pitch = 0.12) => {
    await p.evaluate((args) => primal.relocate(...args), [x, z, yaw, pitch])
    await p.waitForFunction(
      ([x, z]) => Math.hypot(streaming().x - x, streaming().z - z) < 0.2,
      [x, z],
    )
    // The resident valley accepts movement one frame before the scheduler replans.
    await wait(120)
    await ready()
  }
  async function shift(n, form) {
    await p.waitForFunction(() => primal.motion.grounded && !primal.inspect().cooldown)
    await press('' + n)
    await p.waitForFunction(
      (f) => primal.inspect().form === f && primal.inspect().phase === 'stable',
      form,
      { timeout: 4000 },
    )
  }
  async function start() {
    await p.evaluate(() => {
      const trace = (window.trace = {
        times: [],
        clips: new Set(),
        calls: 0,
        max: 0,
        now: 0,
        raf: 0,
      })
      function tick(t) {
        if (trace.now && t > trace.now) trace.times.push(t - trace.now)
        trace.now = t
        trace.calls = Math.max(trace.calls, window.renderInfo?.calls || 0)
        trace.clips.add(primal.inspect().clip)
        trace.max = Math.max(trace.max, Math.hypot(primal.motion.speed, primal.motion.vertical))
        trace.raf = requestAnimationFrame(tick)
      }
      trace.raf = requestAnimationFrame(tick)
    })
  }
  async function end(name) {
    const result = await p.evaluate(() => {
      const { times, clips, max, raf } = window.trace
      cancelAnimationFrame(raf)
      const ms = times.reduce((a, b) => a + b, 0)
      times.sort((a, b) => a - b)
      const pct = (q) => +times[Math.floor(q * times.length)].toFixed(1)
      return {
        ms: Math.round(ms),
        calls: window.trace.calls,
        fps: +((1000 * times.length) / ms).toFixed(1),
        p50: pct(0.5),
        p95: pct(0.95),
        p99: pct(0.99),
        max: +max.toFixed(2),
        clips: [...clips],
      }
    })
    console.log(name, JSON.stringify(result))
    return result
  }
  await p.goto(url)
  await p.waitForFunction(() => window.primal?.motion.grounded)
  await ready()
  await press('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await press('Escape')
  await press('h')
  const discovered = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('primal.emerald.discoveries.v1')))
  const walk = async (until, key = 'w', fast = true) => {
    await down(key)
    if (fast) await down('Shift')
    try {
      await p.waitForFunction(until)
    } finally {
      await up(key)
      if (fast) await up('Shift')
    }
    await wait(370)
  }
  const here = async (name) => {
    const { x, y, z, flight, stamina, notice } = await read()
    console.log(name, { x, y, z, flight, stamina, notice })
  }
  console.log('spawn', await stats())
  const initial = (await stats()).holds
  await start()
  await walk(() => primal.position.z > 150, 's')
  await end('south pass')
  assert((await discovered()).waystones)
  assert.equal((await stats()).holds, initial)
  await move(0, 105, 0, 0.23)
  await shift(4, 'eagle')
  await p.waitForFunction(() => primal.inspect().stamina > 99)
  const holds = (await stats()).holds
  await start()
  await down('Space')
  await down('s')
  await wait(4100)
  await up('s')
  await p.waitForFunction(() => primal.position.y > 144)
  await end('ascent')
  await here('ridge view')
  await shot('overlook')
  await up('Space')
  await start()
  await down('w')
  await down('c')
  await wait(5900)
  await up('c')
  await up('w')
  assert((await end('dive')).max > 28)
  await here('dive')
  await p.waitForFunction(() => primal.motion.canLand)
  await press('l')
  await p.waitForFunction(() => primal.motion.grounded)
  await here('landing')
  assert((await read()).z < -170)
  assert.equal((await stats()).holds, holds)
  await move(771, -738)
  await p.waitForFunction(() => primal.inspect().stamina > 60)
  await down('Space')
  await down('s')
  await wait(4000)
  await up('s')
  await p.waitForFunction(() => primal.position.z < -754)
  await up('Space')
  await press('l')
  await p.waitForFunction(() => primal.motion.grounded)
  await here('spire')
  assert.equal((await read()).flight, 'perched')
  await wait(850)
  await move(-182, -94)
  await shift(2, 'rabbit')
  await walk(() => primal.position.z < -101, 'w', false)
  await here('tunnel')
  const oxygen = (await read()).oxygen
  await press('1')
  await wait(1100)
  assert.equal((await read()).form, 'rabbit')
  assert.equal((await read()).oxygen, oxygen)
  await walk(() => primal.position.z < -110)
  await move(-8, -73)
  await shift(3, 'wolf')
  await press('e')
  await wait(350)
  assert((await read()).scent > 0)
  await walk(() => primal.position.z < -94)
  await shift(1, 'human')
  for (const [x, z, yaw, until, name] of [
    [145, 30, -Math.PI / 2, () => primal.position.x > 209, 'pier'],
    [117, -320, -Math.PI / 2, () => primal.position.x > 202, 'arch'],
    [800, 265, 0, () => primal.position.z < 181, 'bridge'],
  ]) {
    await move(x, z, yaw, 0.09)
    console.log('crossing', name)
    await walk(until)
    await here(name)
    await shot(name)
  }
  await move(-176, 399, 0, 0.025)
  await wait(850)
  await shot('court')
  let last
  for (let i = 0; i < 3; i++) {
    for (const point of [
      [-176, 370],
      [592, 592],
      [-493, 83],
      [818, -115],
      [-722, 677],
      [-205, -486],
      [86, 794],
      [0, 14],
    ])
      await move(...point)
    await wait(500)
    await ready()
    await dev.send('HeapProfiler.collectGarbage')
    const { usedSize } = await dev.send('Runtime.getHeapUsage')
    const t = await stats(),
      { playerColliders, colliders, geometries, textures, programs } = await read()
    const counts = [t.rendered, t.physical, t.bytes, colliders, geometries, textures, programs]
    console.log('cold loop', i, usedSize, counts, t)
    assert.equal(t.generated - t.evicted, t.rendered)
    assert.equal(playerColliders, 1)
    if (last) assert.deepEqual(counts, last)
    last = counts
  }
  // Only the start uses the developer relocation helper. Traverse the western
  // forest and both banks of Silverflow with uninterrupted flight controls.
  if (process.env.BASIN_CROSSING) {
    await move(-786, -262, -Math.PI / 2, 0.25)
    await shift(4, 'eagle')
    await p.waitForFunction(() => primal.inspect().stamina > 99)
    const before = await stats()
    await start()
    await down('Space')
    await down('s')
    await wait(3500)
    await up('s')
    await down('w')
    await p.waitForFunction(() => primal.position.y > 182)
    await up('Space')
    await up('w')
    await press('g')
    await here('over forest')
    await p.waitForFunction(() => primal.position.x > -400, undefined, { timeout: 35000 })
    await shot('woodland')
    await p.waitForFunction(() => primal.position.x > 105, undefined, { timeout: 55000 })
    await shot('silverflow')
    await p.waitForFunction(() => primal.position.x > 438, undefined, { timeout: 40000 })
    assert.equal((await read()).flight, 'gliding')
    await p.waitForFunction(() => primal.motion.canLand)
    await press('l')
    await p.waitForFunction(() => primal.motion.grounded)
    await end('west to east')
    await here('final landing')
    const after = await stats()
    console.log('crossing', after)
    assert.equal(before.holds, after.holds)
    assert(after.evicted - before.evicted > 25)
    assert((await read()).x > 438)
    await shift(1, 'human')
  }
  const seen = await discovered()
  console.log('discoveries', Object.keys(seen))
  assert(seen.spire && seen.hollow && seen.span && seen.ferry && seen.mere)
  await p.reload()
  await p.waitForFunction(() => window.primal?.motion.grounded)
  assert.deepEqual(await discovered(), seen)
  assert.deepEqual(errors, [])
  console.log('Basin gameplay passed')
} finally {
  await browser.close()
}
