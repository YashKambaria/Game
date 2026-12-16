import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  p.setDefaultTimeout(6000)
  const errors = []
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    if (m.type() === 'error' || m.type() === 'warning')
      console.log(m.type(), m.text().slice(0, 600))
  })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176/')
  await p.waitForFunction(() => window.primal?.motion.grounded, undefined, { timeout: 13000 })
  const s = (ms) => p.waitForTimeout(ms),
    k = p.keyboard,
    press = (v) => k.press(v),
    down = (v) => k.down(v),
    up = (v) => k.up(v)
  const move = async (...args) => {
    await p.evaluate((a) => primal.relocate(...a), args)
    await s(560)
  }
  const read = () =>
    p.evaluate(() => ({
      ...primal.inspect(),
      ...primal.motion,
      ...primal.position,
      d: primal.distance,
      yaw: primal.yaw,
    }))
  const log = async (n) => {
    const a = await read()
    console.log(
      n,
      ...[
        'form',
        'flight',
        'clip',
        'x',
        'y',
        'z',
        'speed',
        'vertical',
        'altitude',
        'stamina',
        'grounded',
        'notice',
      ].map((i) => (typeof a[i] === 'number' ? +a[i].toFixed(2) : a[i])),
    )
  }

  const ready = () =>
    p.waitForFunction(
      () =>
        primal.inspect().phase === 'stable' && !primal.inspect().cooldown && primal.motion.grounded,
    )
  const shift = async (n) => {
    await ready()
    await press('' + n)
    await s(1050)
    await log('shift')
  }
  await press('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await press('Escape')
  const sample = async (label, ms) => {
    const result = await p.evaluate(
      (ms) =>
        new Promise((resolve) => {
          let start, prev
          const dt = [],
            clips = new Set()
          function frame(t) {
            if (!prev) start = t
            else dt.push(t - prev)
            prev = t
            clips.add(primal.inspect().clip)
            if (t - start < ms) return requestAnimationFrame(frame)
            dt.sort((a, b) => a - b)
            resolve({
              ms: Math.round(t - start),
              fps: +((1000 * dt.length) / (t - start)).toFixed(1),
              p95: +dt[Math.floor(0.95 * dt.length)].toFixed(1),
              clips: [...clips],
            })
          }
          requestAnimationFrame(frame)
        }),
      ms,
    )
    console.log(label, result)
    return result.clips
  }
  // Capture the total collider count after the spawn ring has finished attaching.
  await p.waitForFunction(() => window.streaming?.().pending === 0)
  const initial = await read()
  for (const [n, clip] of [
    [1, 'jump'],
    [2, 'highJump'],
    [3, 'jump'],
  ]) {
    if (n > 1) await shift(n)
    await move(0, 14)
    await down('Shift')
    await down('w')
    await s(310)
    const speed = (await read()).speed
    assert(speed > [0, 6, 9, 12][n])
    await press('Space')
    const clips = await sample('sprint + jump ' + n, 1240)
    assert(clips.includes(clip) && clips.includes('fall') && clips.includes('land'))
    await up('w')
    await up('Shift')
    await s(480)
    assert((await read()).grounded)
    await move(0, 14)
  }
  await shift(4)
  await ready()
  await press('x')
  await s(300)
  assert.equal((await read()).clip, 'stretch')
  await down('Space')
  assert((await sample('launch', 935)).includes('takeoff'))
  const oxygen = (await read()).oxygen
  await press('2')
  await s(250)
  assert.match(await p.locator('.shift-toast').textContent(), /Land/)
  assert.equal((await read()).oxygen, oxygen)
  await s(940)
  await up('Space')
  const air = await read()
  assert(air.altitude > 8 && air.d > 5.5)
  await down('a')
  await s(530)
  assert.equal((await read()).clip, 'bankLeft')
  await up('a')
  await press('g')
  await s(400)
  const high = await read()
  assert((await sample('glide', 870)).includes('glide'))
  assert((await read()).y < high.y)
  await down('w')
  await down('c')
  assert((await sample('dive', 590)).includes('dive'))
  await up('w')
  await up('c')
  await log('dive')
  await move(0, 14)
  for (let i = 0; i < 3; i++) {
    await down('s')
    await down('Space')
    await s(1220)
    await up('Space')
    await up('s')
    assert((await read()).y > 5)
    await press('l')
    const clips = await sample('land ' + i, 3900)
    await s(600)
    await log('touchdown')
    assert(clips.includes('land'))
    await ready()
  }
  await move(0, 14, Math.PI / 2)
  await down('s')
  await down('Space')
  await s(2900)
  await up('s')
  await s(1640)
  await up('Space')
  await log('forest')
  assert((await read()).altitude > 19)
  assert((await sample('high forest cruise', 1600)).includes('flap'))
  await log('forest end')
  await down('Control')
  await s(730)
  assert((await read()).vertical < -4)
  await up('Control')
  await move(0, 14)
  await down('Space')
  await s(1650)
  await up('Space')
  await down('w')
  await sample('normal', 1100)
  await up('w')
  await move(0, 14)
  await shift(1)
  await press('Space')
  await s(250)
  const final = await read()
  assert.equal(final.clip, 'jump')
  for (const prop of ['rigs', 'bodies', 'colliders', 'playerColliders', 'body', 'collider'])
    assert.equal(final[prop], initial[prop])
  assert.equal(errors.length, 0)
  console.log('Flight and controller checks passed')
} finally {
  await b.close()
}
