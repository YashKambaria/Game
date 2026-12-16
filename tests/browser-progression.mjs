import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const url = process.env.GAME_URL ?? 'http://127.0.0.1:5176'
const gallery = process.env.XP_GALLERY
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  p.setDefaultTimeout(12000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const shot = async (name) => {
    if (!gallery) return
    await mkdir(gallery, { recursive: true })
    await p.screenshot({ path: gallery + '/' + name + '.jpg', quality: 92 })
  }
  const press = (k) => p.keyboard.press(k)
  const ready = () => p.waitForFunction(() => window.primal?.motion.grounded)
  const relocate = async (x, z) => {
    await p.evaluate(([x, z]) => primal.relocate(x, z), [x, z])
    await p.waitForFunction(
      ([x, z]) => Math.hypot(streaming().x - x, streaming().z - z) < 0.5 && primal.motion.grounded,
      [x, z],
    )
  }
  const progress = async (level, xp) => {
    await p.waitForFunction(
      ([l, x]) =>
        document.querySelector('.badge b')?.textContent === String(l) &&
        document.querySelector('.progress span')?.textContent === x + ' XP',
      [level, xp],
    )
  }
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('primal.progression.v1')))
  await p.goto(url)
  await ready()
  await progress(1, '50 / 100')
  await press('h')
  await p.waitForTimeout(1300)
  await relocate(-8, -10)
  await progress(2, '0 / 200')
  await p.getByText(/Rabbit · Trial level reached/).waitFor()
  await p.waitForTimeout(850)
  await shot('level-up')
  await relocate(0, 14)
  await relocate(-8, -10)
  await progress(2, '0 / 200')
  await relocate(0, 90)
  await progress(2, '150 / 200')
  await relocate(0, 148)
  await progress(3, '0 / 300')
  await relocate(0, 14)
  await relocate(0, 90)
  await progress(3, '0 / 300')
  const previous = await save()
  await p.reload()
  await ready()
  await progress(3, '0 / 300')
  assert.deepEqual(await save(), previous)
  await press('2')
  await p.locator('.shift-toast.locked').waitFor()
  assert.equal(await p.evaluate(() => primal.inspect().oxygen), 100)
  await press('h')
  await p.waitForTimeout(4000)
  await press('p')
  await p.getByText('300 XP earned').waitFor()
  assert.equal(await p.locator('[data-status="Locked"]').count(), 3)
  await shot('progression')
  await p.locator('.collection nav button').filter({ hasText: 'Rabbit' }).click()
  await p.getByRole('button', { name: /View shrine trial/ }).click()
  await p.getByRole('heading', { name: 'Trial of Agility' }).waitFor()
  await press('Escape')
  await press('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await press('Escape')
  await press('2')
  await p.waitForFunction(
    () => primal.inspect().form === 'rabbit' && primal.inspect().phase === 'stable',
  )
  await relocate(40, 11)
  await p.waitForFunction(
    () => JSON.parse(localStorage.getItem('primal.emerald.discoveries.v1')).ridge,
  )
  assert.deepEqual(await save(), previous)
  await p.reload()
  await ready()
  await press('p')
  await p.locator('.journey').waitFor()
  assert.deepEqual(await save(), previous)
  assert.equal(await p.locator('[data-status="Locked"]').count(), 3)
  await p.evaluate(() => {
    localStorage.removeItem('primal.progression.v1')
    localStorage.setItem(
      'primal.emerald.discoveries.v1',
      JSON.stringify({ clearing: 10, ruins: 11 }),
    )
  })
  for (let i = 0; i < 2; i++) {
    await p.reload()
    await ready()
    await progress(2, '0 / 200')
    assert.equal((await save()).receipts['landmark:ruins'].at, 11)
  }
  if (process.env.PREVIEW_URL) {
    await p.goto(process.env.PREVIEW_URL)
    await progress(1, '50 / 100')
    await press('p')
    await p.locator('.journey').waitFor()
    assert.equal(await p.locator('[data-status="Locked"]').count(), 3)
    await press('p')
    await press('Escape')
    await p.locator('.menu').waitFor()
    assert.equal(await p.getByLabel('Unlock all forms (dev)').count(), 0)
  }
  assert.deepEqual(errors, [])
  console.log(
    'Progression, duplicate visits, reload, gates, temporary unlocks and migration passed',
  )
} finally {
  await browser.close()
}
