import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  p.setDefaultTimeout(12000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    if (m.type() === 'warning') console.log(m.text().slice(0, 120))
  })
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176/')
  await p.waitForFunction(() => window.primal?.motion.grounded)
  const dev = await p.context().newCDPSession(p)
  const press = (key) => p.keyboard.press(key)
  const wait = (ms) => p.waitForTimeout(ms)
  const inspect = () => p.evaluate(() => primal.inspect())
  const reset = async () => {
    await press('Escape')
    await p.getByLabel('Unlock all forms (dev)').check()
    await p.getByLabel('Transformation sounds').check()
    await p.getByText('Reset energy').click()
    await press('Escape')
  }
  await reset()
  await press('h')
  await wait(1500)
  const initial = await inspect()
  console.log('initial', initial)
  await p.evaluate(() => {
    window.timing = { before: [], during: [], after: [] }
    window.segment = 'before'
    let last = 0
    function sample(now) {
      if (last && segment && (segment !== 'during' || primal.inspect().phase !== 'stable'))
        timing[segment].push(now - last)
      last = now
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await wait(2400)
  await p.evaluate(() => (window.segment = 'during'))
  const ids = ['human', 'rabbit', 'wolf', 'eagle']
  const tour = [2, 1, 3, 2, 4, 3, 4, 1, 4, 2, 3, 1]
  let energy = 100,
    baseline
  const visits = new Set()
  for (let i = 1; i <= 108; i++) {
    await p.waitForFunction(() => {
      const s = primal.inspect()
      return s.phase === 'stable' && !s.cooldown && primal.motion.grounded
    })
    const n = tour[(i - 1) % tour.length]
    if ((i - 1) % 6 === 0 && i > 1) {
      await reset()
      energy = 100
    }
    const old = await inspect()
    visits.add(old.form + '>' + ids[n - 1])
    await press(String(n))
    await press(String(n))
    await p.waitForFunction(
      (id) => primal.inspect().form === id && primal.inspect().phase === 'stable',
      ids[n - 1],
      { timeout: 3500 },
    )
    const v = await inspect()
    energy -= [0, 5, 10, 20][n - 1]
    assert.equal(v.energy, energy)
    assert.equal(v.playerColliders, 1)
    assert.deepEqual(v.visible, [v.form])
    assert(v.cooldown > 0)
    for (const k of ['bodies', 'colliders', 'rigs', 'body', 'collider'])
      assert.equal(v[k], initial[k], k)
    const resources = [v.programs, v.geometries, v.textures]
    if (i === 12) baseline = resources
    if (i > 12) assert.deepEqual(resources, baseline)
    if (i % 12 === 0) {
      await dev.send('HeapProfiler.collectGarbage')
      const heap = await dev.send('Runtime.getHeapUsage')
      console.log(
        i,
        'shifts',
        visits.size,
        'pairs',
        resources,
        'heap MB',
        (heap.usedSize / 1e6).toFixed(2),
      )
    }
  }
  await p.evaluate(() => (window.segment = 'after'))
  await wait(2400)
  const results = await p.evaluate(() => {
    window.segment = null
    const entries = performance.getEntriesByType('resource').filter((e) => e.name.includes('.glb'))
    return {
      assets: entries.map((e) => e.name),
      ...Object.fromEntries(
        Object.entries(timing).map(([k, t]) => {
          t.sort((a, b) => a - b)
          return [
            k,
            {
              frames: t.length,
              fps: (1000 * t.length) / t.reduce((a, b) => a + b, 0),
              p95: t[Math.floor(t.length * 0.95)],
              p99: t[Math.floor(t.length * 0.99)],
              max: t.at(-1),
            },
          ]
        }),
      ),
    }
  })
  console.log(results, await inspect(), errors)
  assert.equal(results.assets.length, 4)
  assert.equal(visits.size, 12)
  assert.equal(errors.length, 0)
} finally {
  await browser.close()
}
