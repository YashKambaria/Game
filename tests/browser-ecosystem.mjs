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
  const shot = async (name) => {
    if (process.env.GALLERY)
      await p.screenshot({ path: process.env.GALLERY + '/' + name + '.jpg', quality: 92 })
  }
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('primal.progression.v1')))
  p.setDefaultTimeout(8000)
  await key('h')
  await wait(800)
  console.log('camp', await p.locator('.observe-hint').allTextContents(), errors)
  await shot('camp8')
  await key('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await key('Escape')
  await key('o')
  assert(!(await read()).receipts['wildlife:rabbit'])
  await key('Escape')
  await p.getByLabel('Unlock all forms (dev)').uncheck()
  await key('Escape')
  await p.locator('.observe-hint').waitFor()
  await key('o')
  await key('o')
  await wait(350)
  const book = await read()
  assert.equal(book.receipts['wildlife:rabbit'].amount, 25)
  await p.reload()
  await p.waitForFunction(() => window.wildlife && wildlife().length)
  await p.locator('.observe-hint').waitFor()
  await key('o')
  await key('j')
  await p.locator('.field-tab').click()
  await wait(600)
  await shot('notes')
  assert.match(await p.locator('.field-notes').innerText(), /Rabbit/)
  assert.deepEqual((await read()).receipts['wildlife:rabbit'], book.receipts['wildlife:rabbit'])
  await key('j')
  await key('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await key('Escape')
  await move(-27, 7, 0.62)
  for (const k of ['2', '3', '4']) {
    await key(k)
    await wait(1100)
    let s = await stats()
    check(s)
    console.log(
      s.form,
      s.agents.filter((a) => a.active).map((a) => [a.kind, a.state, a.target, a.role]),
    )
    assert.equal(s.form, ['', '', 'rabbit', 'wolf', 'eagle'][+k])
    const roles = s.agents
      .filter((a) => a.kind === 'wolf' && a.target === 'player')
      .map((a) => a.role)
    if (k === '4') assert.equal(roles.length, 0)
    else assert(roles.includes(k === '2' ? 'predator' : 'territorial'))
    await shot('pack' + k)
    await key('o')
    await wait(1100)
  }
  await wait(5000)
  const forest = await stats()
  console.log('forest', forest.agents.filter((a) => a.active).length, forest.frames)
  assert(!(await read()).receipts['wildlife:wolf'])
  for (const [x, z] of [
    [-493, 86],
    [0, 148],
    [0, 14],
  ]) {
    await move(x, z)
    const s = await stats()
    check(s)
    console.log('stream', x, z, s.evicted, s.agents.length)
  }
  assert((await stats()).evicted > 0)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
