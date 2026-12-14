import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const output = process.env.WORLD_GALLERY
if (output) mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  async function capture(name) {
    if (!output) return
    await page.evaluate(() => document.fonts.ready.then(() => true))
    await page.screenshot({ path: join(output, name + '.png') })
  }
  await page.goto(new URL('/world', process.env.GAME_URL ?? 'http://127.0.0.1:5176').href)
  await page.getByRole('heading', { name: 'Verdant Basin' }).waitFor()
  await page.locator('.province').first().waitFor()
  assert.equal(await page.locator('.province').count(), 17)
  assert.equal(await page.locator('canvas').count(), 0)
  await capture('atlas')
  await page.getByRole('button', { name: 'Playable basin' }).click()
  await page.getByLabel('Landmark').selectOption('mere')
  await page.locator('svg image').waitFor()
  assert.equal(await page.getByLabel('Landmark').locator('option').count(), 20)
  assert.match(await page.locator('aside').innerText(), /Lake Mirrorglass/)
  await capture('basin')
  await page.getByRole('button', { name: /World overview/ }).click()
  const menu = page.getByLabel('Region', { exact: true })
  assert.equal(await menu.locator('option').count(), 18)
  for (const id of ['greenwood', 'strand', 'fen', 'heartlands']) {
    await menu.selectOption(id)
    assert.equal(await page.locator('.status').textContent(), 'Partially implemented')
  }
  await menu.selectOption('frost')
  assert.equal(await page.locator('.status').textContent(), 'Planned')
  await page.getByRole('button', { name: /Pale Divide/ }).click()
  assert.equal(await menu.inputValue(), 'divide')
  assert.equal(await page.locator('svg line').count(), 18)
  await page.getByLabel('Routes').uncheck()
  assert.equal(await page.locator('svg line').count(), 0)
  await page.getByLabel('Region names').check()
  await page.getByRole('button', { name: 'World bounds' }).click()
  await page.locator('svg text').filter({ hasText: 'Floating Aeries' }).waitFor()
  await page.locator('svg text').filter({ hasText: 'Emerald Valley' }).click()
  await page.getByLabel('Landmark').selectOption('roost')
  await page.locator('svg image').waitFor()
  assert.match(await page.locator('aside').innerText(), /45 \/ 3 m/)
  await capture('valley')
  await page.getByRole('button', { name: /World overview/ }).click()
  assert.equal(await menu.inputValue(), 'heartlands')
  assert.equal(
    await page.evaluate(
      () => performance.getEntriesByType('resource').filter((r) => r.name.includes('.glb')).length,
    ),
    0,
  )
  assert.equal(
    await page.evaluate(() => localStorage.getItem('primal.emerald.discoveries.v1')),
    null,
  )
  if (process.env.PREVIEW_URL) {
    await page.goto(new URL('/world', process.env.PREVIEW_URL).href)
    await page.waitForSelector('body.ready canvas')
    assert.equal(await page.locator('.atlas').count(), 0)
    assert.equal(await page.evaluate(() => typeof window.primal), 'undefined')
  }
  assert.deepEqual(errors, [])
  console.log('Atlas route, layers, navigation, survey and isolation checks passed')
} finally {
  await browser.close()
}
