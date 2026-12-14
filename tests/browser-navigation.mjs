import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const url = process.env.GAME_URL ?? 'http://127.0.0.1:5176'
const gallery = process.env.BASIN_GALLERY
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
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
  const shot = async (name) => {
    if (gallery) {
      await mkdir(gallery, { recursive: true })
      await p.screenshot({ path: gallery + '/' + name + '.jpg', quality: 91 })
    }
  }
  const ready = () =>
    p.waitForFunction(() => primal.motion.grounded && !streaming().waiting && !streaming().pending)
  async function shift(n, form) {
    await p.waitForFunction(() => primal.motion.grounded && !primal.inspect().cooldown)
    await press('' + n)
    await p.waitForFunction(
      (f) => primal.inspect().form === f && primal.inspect().phase === 'stable',
      form,
      { timeout: 4000 },
    )
  }
  await p.goto(url)
  await p.waitForFunction(() => window.primal?.motion.grounded)
  await ready()
  await press('Escape')
  const mini = p.getByLabel('Minimap', { exact: true })
  await mini.selectOption('off')
  assert.equal(await p.locator('.mini-map canvas').count(), 0)
  await mini.selectOption('large')
  await p.locator('.mini-map.large canvas').waitFor()
  await mini.selectOption('small')
  await p.getByLabel('Unlock all forms (dev)').check()
  await press('Escape')
  await press('h')
  p.setDefaultTimeout(5000)
  const sheet = p.locator('.map-sheet canvas'),
    button = (name) => p.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  await wait(1800)
  const saved = () =>
    p.evaluate(() => [
      localStorage.getItem('primal.exploration.v1'),
      localStorage.getItem('primal.emerald.discoveries.v1'),
    ])
  await p.mouse.click(720, 450)
  await press('m')
  await sheet.waitFor()
  await wait(300)
  const [initial, sites] = await saved()
  assert.ok(initial && sites)
  assert.equal(
    await p.locator('select[aria-label="Find discovered site"] option').count(),
    Object.keys(JSON.parse(sites)).length + 1,
  )
  await sheet.click({ position: { x: 130, y: 100 } })
  await p.getByText('Beyond the playable area').waitFor()
  const rect = await sheet.boundingBox()
  const center = { x: rect.width / 2, y: rect.height / 2 }
  await sheet.click({ position: { x: center.x + 70, y: center.y - 64 } })
  await shot('player-map')
  await click('◎ Center on me')
  await sheet.click({ position: { x: center.x + 90, y: center.y } })
  await wait(200)
  const distance = () => p.locator('.map-pin strong').textContent()
  assert.equal(await distance(), '30 m')
  await p.mouse.move(rect.x + center.x, rect.y + center.y)
  await p.mouse.down()
  await p.mouse.move(rect.x + center.x + 60, rect.y + center.y, { steps: 5 })
  await p.mouse.up()
  await sheet.click({ position: center })
  assert.equal(await distance(), '20 m')
  await click('Remove waypoint')
  assert.equal(await p.locator('.map-pin strong').count(), 0)
  await click('◎ Center on me')
  await sheet.click({ position: { x: center.x + 90, y: center.y } })
  await press('m')
  await wait(250)
  await shot('minimap')
  assert.match(await p.locator('.way-bearing').textContent(), /› 30 m/)
  for (const [n, form] of [
    [2, 'rabbit'],
    [3, 'wolf'],
    [4, 'eagle'],
  ]) {
    await shift(n, form)
    await press('m')
    await sheet.waitFor()
    await click('Zoom in')
    await click('Zoom out')
    await click('◎ Center on me')
    await press('Escape')
    await wait(200)
    assert.match(await p.locator('.way-bearing').textContent(), /30 m/)
  }
  await down('Space')
  await wait(2100)
  await up('Space')
  await press('m')
  await sheet.waitFor()
  await click('◎ Center on me')
  const [air] = await saved()
  assert.notEqual(air, initial)
  await p.reload()
  await p.waitForFunction(() => window.primal?.motion.grounded)
  await ready()
  await press('m')
  await sheet.waitFor()
  const [loaded, records] = await saved()
  const visited = Buffer.from(air, 'base64')
  const restored = Buffer.from(loaded, 'base64')
  assert.ok(visited.every((bits, i) => (bits & restored[i]) === bits))
  assert.equal(records, sites)
  assert.deepEqual(errors, [])
  console.log('Map controls, all forms, bearing and persistence passed')
} finally {
  await browser.close()
}
