import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const output = process.env.SHIFT_GALLERY
if (output) mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  p.setDefaultTimeout(6000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const sleep = (ms) => p.waitForTimeout(ms),
    key = (s) => p.keyboard.press(s)
  const shot = (n) => output && p.screenshot({ path: output + '/' + n + '.jpg', quality: 94 })
  const info = () =>
    p.evaluate(() => ({
      ...primal.inspect(),
      position: primal.position,
      motion: primal.motion,
      d: primal.distance,
      message: document.querySelector('.shift-toast')?.textContent,
    }))
  const ready = () =>
    p.waitForFunction(
      () =>
        primal.inspect().phase === 'stable' && !primal.inspect().cooldown && primal.motion.grounded,
    )
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176/')
  await p.waitForFunction(() => window.primal?.motion.grounded, undefined, { timeout: 18000 })

  const move = async (x, z, yaw = 0, pitch = 0.13) => {
    await p.evaluate((args) => primal.relocate(...args), [x, z, yaw, pitch])
    await sleep(720)
    await ready()
  }
  const ids = ['human', 'rabbit', 'wolf', 'eagle']
  async function shift(n, label) {
    await ready()
    const before = await info()
    await key(String(n))
    await sleep(100)
    const started = await info()
    console.log(label, 'start', started.message)
    assert.notEqual(started.phase, 'stable')
    await p.waitForFunction(() => primal.inspect().phase === 'stable')
    const out = await info()
    console.log(label, out.form, out.energy, out.d, out.position, out.motion.grounded)
    assert.equal(out.form, ids[n - 1])
    assert.equal(out.energy, before.energy - [0, 5, 10, 20][n - 1])
    assert(Math.abs(before.position.y - out.position.y) < 0.15)
    assert(Math.abs(before.position.x - out.position.x) < 0.005)
    assert(Math.abs(before.position.z - out.position.z) < 0.005)
    await shot(label)
  }
  await key('h')
  await key('3')
  assert.match((await info()).message, /locked/)
  await key('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await p.getByLabel('Transformation sounds').check()
  await key('Escape')
  await key('Space')
  await sleep(130)
  await key('2')
  assert.match((await info()).message, /Land before/)
  await ready()
  await key('2')
  await p.waitForFunction(() => primal.inspect().phase === 'dissolving')
  await key('Escape')
  await sleep(500)
  const frozen = await info()
  assert.equal(frozen.phase, 'dissolving')
  await sleep(300)
  assert.equal((await info()).progress, frozen.progress)
  await key('Escape')
  await p.waitForFunction(() => primal.inspect().phase === 'stable')
  assert.equal((await info()).form, 'rabbit')
  await key('3')
  assert.match((await info()).message, /cooldown/)
  await ready()
  await shot('rabbit')
  await p.mouse.click(720, 400)
  await sleep(150)
  await p.keyboard.down('q')
  await sleep(210)
  assert(await p.getByRole('dialog', { name: 'Choose a form' }).isVisible())
  await shot('choices')
  await p.keyboard.up('q')
  await move(-8, -13)
  await p.keyboard.down('d')
  await sleep(1250)
  await p.keyboard.up('d')
  await sleep(320)
  // Walk up to the east arch support. Its lip overhangs the smaller collider.
  await key('1')
  await sleep(220)
  assert.deepEqual((await info()).visible, ['rabbit'])
  assert.match((await info()).message, /enough room/)
  assert.equal((await info()).energy, 95)
  await shot('blocked')
  await move(-8, -13)
  await shift(3, 'ruin')
  await move(-7.96, 11.52)
  await shift(2, 'tree')
  await move(-4, 10.88)
  await shift(4, 'rock')
  await move(-7.45, -7.5)
  await shift(1, 'slope')
  for (const [n, clip, sprint] of [
    [2, 'hop', 'fastHop'],
    [3, 'run', 'sprint'],
    [4, 'walk', 'walk'],
  ]) {
    await move(0, 14)
    await shift(n, 'walk' + n)
    await p.keyboard.down('w')
    await sleep(480)
    const walk = await info()
    console.log('walk', walk.form, walk.motion.speed, walk.clip)
    assert.equal(walk.clip, clip)
    await p.keyboard.down('Shift')
    await sleep(460)
    const run = await info()
    console.log('fast', run.motion.speed, run.clip)
    assert.equal(run.clip, sprint)
    await shot('sprint' + n)
    await p.keyboard.up('Shift')
    await p.keyboard.up('w')
    await sleep(400)
  }
  const seen = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('primal.emerald.discoveries.v1')))
  const beforeReload = await seen()
  assert(beforeReload.clearing && beforeReload.ruins)
  await move(0, 14, 0.51, 0.19)
  await p.evaluate(() =>
    Object.assign(primal.climate, { frozen: true, hour: 22, manual: 'Light rain' }),
  )
  await sleep(2600)
  await key('3')
  await sleep(285)
  await shot('rain')
  await ready()
  assert(await p.evaluate(() => primal.climate.rain > 0.7 && primal.climate.day === 0))
  await key('Escape')
  await p.getByLabel('Reduced effects').check()
  await p.getByLabel('Transformation sounds').uncheck()
  await p.locator('select').first().selectOption('low')
  await key('Escape')
  await sleep(400)
  await key('2')
  await sleep(365)
  await shot('reduced')
  await ready()
  assert.equal((await info()).energy, 10)
  await key('4')
  assert.match((await info()).message, /Not enough Primal/)
  await shot('empty')
  await key('1')
  await ready()
  assert.equal((await info()).form, 'human')
  assert.equal((await info()).energy, 10)
  await p.reload()
  await p.waitForFunction(() => window.primal?.motion.grounded)
  assert.deepEqual(await seen(), beforeReload)
  assert.equal(errors.length, 0, errors.join('\n'))
  console.log('Gameplay checks passed')
} finally {
  await browser.close()
}
