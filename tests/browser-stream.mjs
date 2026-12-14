import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const url = process.env.GAME_URL ?? 'http://127.0.0.1:5176'
const gallery = process.env.STREAM_GALLERY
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
  // Delay a real worker request during the cold-load safety check.
  await p.addInitScript(() => {
    const send = Worker.prototype.postMessage
    Worker.prototype.postMessage = function (...args) {
      const delay = window.delayNext
      window.delayNext = 0
      if (delay) return setTimeout(() => send.apply(this, args), delay)
      return send.apply(this, args)
    }
  })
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
  const move = async (x, z) => {
    await p.evaluate(([x, z]) => primal.relocate(x, z), [x, z])
    await p.waitForFunction(
      ([x, z]) => Math.hypot(streaming().x - x, streaming().z - z) < 0.2,
      [x, z],
    )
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
      const trace = (window.trace = { times: [], clips: new Set(), max: 0, now: 0, raf: 0 })
      function tick(t) {
        if (trace.now && t > trace.now) trace.times.push(t - trace.now)
        trace.now = t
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
  await p.goto(new URL('/stream', url).href)
  await p.waitForFunction(() => window.primal?.motion.grounded)
  await ready()
  await press('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await press('Escape')

  await wait(400)
  await shot('range')
  await move(0, 2)
  await down('w')
  await wait(1500)
  await up('w')
  assert((await read()).z < 0 && (await read()).grounded, 'walk across origin')
  for (const [n, form, speed] of [
    [1, 'human', 6.8],
    [2, 'rabbit', 10],
    [3, 'wolf', 14],
  ]) {
    if (n > 1) await shift(n, form)
    const seam = n === 3 ? -128 : 0
    await move(0, seam + speed * 0.55)
    await wait(280)
    await down('Shift')
    await down('w')
    await start()
    await wait(320)
    assert((await read()).speed > speed * 0.75)
    await press('Space')
    await p.waitForFunction((z) => primal.position.z < z, seam, { timeout: 1150 })
    const crossing = await read()
    console.log('crossing', crossing.z, crossing.grounded)
    assert(!crossing.grounded)
    await wait(1250)
    const r = await end(form)
    await up('w')
    await up('Shift')
    assert(r.clips.includes(n === 2 ? 'highJump' : 'jump') && r.clips.includes('land'))
    assert((await read()).z < seam && (await read()).grounded)
    await wait(350)
  }
  await move(0, 3)
  await down('Shift')
  for (const k of ['w', 's', 'w', 's']) {
    await down(k)
    await wait(940)
    await up(k)
    const m = await read()
    assert(
      (k === 'w' ? m.z < 0 : m.z > 0) && m.grounded,
      'sprint reversal ' + JSON.stringify([m.z, m.grounded]),
    )
  }
  await up('Shift')
  await wait(600)
  await move(0, 0)
  await shift(4, 'eagle')
  await p.waitForFunction(() => primal.inspect().stamina >= 99)
  const initial = await stats()
  await press('b')
  assert((await stats()).grid)
  await start()
  await down('w')
  await down('Space')
  await p.waitForFunction(() => primal.position.z < -148)
  assert((await read()).canLand, 'clear landing along the shared X=0 edge')
  await p.waitForFunction(() => primal.position.z < -180)
  await shot('flight-grid')
  await p.waitForFunction(() => primal.position.z < -247)
  await up('Space')
  await end('ascent')
  console.log(
    'before dive',
    await p.evaluate(() => [primal.position.z, primal.position.y, primal.inspect().stamina]),
  )
  assert.deepEqual((await stats()).cell, [0, -2])
  await start()
  await down('c')
  await p.waitForFunction(() => primal.position.z < -388, undefined, { timeout: 8500 })
  await up('c')
  await up('w')
  const dive = await end('dive')
  assert(dive.max > 29 && dive.max < 30.1 && dive.clips.includes('dive'))
  assert.deepEqual((await stats()).cell, [0, -4])
  await press('l')
  await p.waitForFunction(() => primal.motion.grounded, undefined, { timeout: 12000 })
  const flown = await stats()
  console.log('flight', JSON.stringify(flown))
  assert.equal(flown.holds, initial.holds)
  assert(flown.evicted > 10)
  await shift(1, 'human')
  assert.equal((await read()).playerColliders, 1)
  // This is a deliberate cold relocation, never part of the timed flight.
  await p.evaluate(() => {
    window.delayNext = 600
    primal.relocate(768, 768)
  })
  await p.waitForFunction(() => streaming().waiting && streaming().x === 768)
  const y = (await read()).y
  await down('w')
  await wait(260)
  const held = await read()
  assert((await stats()).waiting)
  assert(Math.abs(held.y - y) < 0.001 && held.z === 768, 'missing collision must stop motion')
  await up('w')
  await ready()
  assert(Math.abs((await read()).y - y) < 0.2)
  assert((await stats()).holds > flown.holds)
  // Cold-load the same distant sites repeatedly and inspect identical return points.
  let baseline
  let peak = [0, 0, 0, 0]
  for (let pass = 1; pass <= 3; pass++) {
    for (const z of [-896, 896, -384, 384, 0]) {
      for (const x of [-768, 768, 0]) {
        await move(x, z)
        const m = await read(),
          s = await stats()
        assert(!s.failure && !s.waiting && m.grounded && m.playerColliders === 1)
        assert.equal(s.generated - s.evicted, s.rendered)
        assert(m.colliders <= 2 + s.physical * 2)
        peak = [s.rendered, s.physical, m.colliders, m.geometries].map((v, i) =>
          Math.max(v, peak[i]),
        )
      }
    }
    await wait(400)
    await dev.send('HeapProfiler.collectGarbage')
    const heap = await dev.send('Runtime.getHeapUsage')
    const m = await read(),
      s = await stats()
    const counts = [
      s.rendered,
      s.physical,
      s.simulated,
      m.colliders,
      m.geometries,
      m.programs,
      m.textures,
      s.bytes,
    ]
    console.log(
      'return',
      pass,
      JSON.stringify(counts),
      'heap MiB',
      +(heap.usedSize / 1048576).toFixed(2),
      'generated',
      s.generated,
      'evicted',
      s.evicted,
    )
    if (!baseline) baseline = counts
    assert.deepEqual(counts, baseline)
  }
  console.log(
    'peak resident/solid/colliders/geometries',
    peak,
    'generation',
    (await stats()).generation,
  )
  assert.equal(await p.evaluate(() => localStorage.getItem('primal.emerald.discoveries.v1')), null)
  // Probe both extremes of the planned envelope without generating the interior.
  await p.goto(new URL('/stream?half=15000&ceiling=55', url).href)
  await p.waitForFunction(() => window.primal?.motion.grounded)
  for (const x of [-14990, 14990]) {
    await move(x, 0)
    const key = x < 0 ? 'a' : 'd'
    await down('Shift')
    await down(key)
    await wait(2000)
    await up(key)
    await up('Shift')
    await wait(400)
    const atWall = await read()
    console.log('perimeter', atWall.x, atWall.grounded)
    assert(atWall.grounded && Math.abs(atWall.x) > 14996 && Math.abs(atWall.x) < 14997)
  }
  await move(0, 0)
  await press('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await press('Escape')
  await shift(4, 'eagle')
  await down('Space')
  await wait(6200)
  await up('Space')
  assert(Math.abs((await read()).y - 55) < 0.1)
  if (process.env.PREVIEW_URL) {
    await p.goto(new URL('/stream', process.env.PREVIEW_URL).href)
    await p.waitForSelector('body.ready canvas')
    assert.equal(await p.locator('#stream-stats').count(), 0)
    assert(await p.evaluate(() => !window.streaming && !window.primal))
  }
  assert.deepEqual(errors, [])
  console.log('stream checks passed')
} finally {
  await browser.close()
}
