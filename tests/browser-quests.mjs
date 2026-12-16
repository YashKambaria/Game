import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const url = process.env.GAME_URL ?? 'http://127.0.0.1:5176'
const gallery = process.env.QUEST_GALLERY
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
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  p.on('pageerror', (e) => console.error(e.message))
  const ready = () => p.waitForFunction(() => window.primal?.motion.grounded)
  const save = () => p.evaluate(() => JSON.parse(localStorage.getItem('primal.progression.v1')))
  const book = p.locator('.quest-book')
  const wait = (ms) => p.waitForTimeout(ms)
  const button = (name) => p.getByRole('button', { name, exact: true })
  const accept = async (name) => {
    await press('j')
    await book.locator('nav button').filter({ hasText: name }).click()
    await button('Accept quest').click()
    await book.waitFor({ state: 'hidden' })
    console.log('Accepted', name)
  }
  await p.goto(url)
  await ready()
  await press('h')
  await wait(1500)
  await press('j')
  await book.waitFor()
  await shot('journal')
  await book.locator('nav button').filter({ hasText: 'Orchard Harvest' }).click()
  await button('Accept quest').click()
  await p.locator('.goal-bearing').waitFor()
  await press('j')
  await button('Stop tracking').click()
  await p.locator('.goal-bearing').waitFor({ state: 'hidden' })
  await press('j')
  await book.locator('nav button').filter({ hasText: 'Orchard Harvest' }).click()
  await button('Track quest').click()
  await p.locator('.goal-bearing').waitFor()
  await press('m')
  await p.locator('.focus-goal').click()
  await wait(250)
  await shot('map')
  await p.locator('.map-sheet canvas').click({ position: { x: 420, y: 280 } })
  await press('m')
  await wait(180)
  assert.equal(await p.locator('.way-bearing').count(), 2)

  await p.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('primal.progression.v1'))
    data.receipts['quest:harvest'] = { amount: 100, at: 1 }
    data.receipts['quest:ring'] = { amount: 150, at: 2 }
    data.quests = {
      active: { harvest: [], supplies: ['lost-order'], well: ['well-order'] },
      tracked: 'supplies',
    }
    localStorage.setItem('primal.progression.v1', JSON.stringify(data))
  })
  await p.reload()
  await ready()
  await wait(900)
  assert.equal(await p.locator('.goal-bearing').count(), 0)
  await press('j')
  await book.getByText('1 of 5 complete').waitFor()
  await book.locator('nav').getByText('Orchard Harvest').click()
  await book.getByText('Earned 100 XP').waitFor()
  await book.getByText('eagle · Level 7').waitFor()
  assert.equal(await book.locator('nav button').count(), 8)
  await book.locator('nav').getByText('Broken Well').click()
  await button('Track quest').click()
  await p.locator('.goal-bearing').waitFor()
  assert.match(await p.locator('.quest-link').innerText(), /rope/)
  await p.reload()
  await ready()
  await p.locator('.goal-bearing').waitFor()
  const migrated = await save()
  assert.equal(migrated.quests.tracked, 'well')
  assert.deepEqual(migrated.archivedQuests.active, { supplies: ['lost-order'] })
  assert.equal(migrated.receipts['quest:harvest'].amount, 100)
  assert.equal(migrated.receipts['quest:ring'].amount, 150)
  if (process.env.PREVIEW_URL) {
    await p.goto(process.env.PREVIEW_URL)
    await p.locator('.quest-link').waitFor()
    await wait(1500)
    await accept('Orchard Harvest')
    await p.locator('.goal-bearing').waitFor()
    await p.reload()
    await p.locator('.goal-bearing').waitFor()
    assert.equal((await save()).quests.tracked, 'harvest')
  }
  assert.deepEqual(errors, [])
  console.log('Quest browser checks passed')
} finally {
  await browser.close()
}
