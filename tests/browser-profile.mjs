// Run against a disposable, auto-confirming local Supabase CLI stack only.
import { chromium } from 'playwright-core'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const context = await browser.newContext({ viewport: { width: 1300, height: 820 } })
  const page = await context.newPage()
  const errors = []
  context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.name)))
  page.on('pageerror', (e) => errors.push(e.name))
  context.setDefaultTimeout(12000)
  await context.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname
    return ['127.0.0.1', 'localhost'].includes(host) ? route.continue() : route.abort()
  })
  const url = 'http://127.0.0.1:5182'
  await page.goto(url + '/account')
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const state = (value) => page.locator('#name-status[data-state="' + value + '"]').waitFor()
  let save = page.getByRole('button', { name: 'Create profile' })
  await click('New to WildMorph? Create account')
  await page.getByLabel('Email', { exact: true }).fill(randomUUID() + '@example.com')
  await page.getByLabel('Password', { exact: true }).fill(randomUUID() + 'Aa9!')
  await click('Create account')
  const input = page.getByLabel('Username', { exact: true })
  await state('invalid')
  assert.equal(await input.inputValue(), '')
  let calls = 0,
    mode = 'offline'
  await page.route('**/rpc/username_available*', (route) => {
    calls++
    if (mode === 'offline') return route.fulfill({ status: 503, json: { message: 'offline' } })
    if (mode === 'taken') return route.fulfill({ json: false })
    return route.continue()
  })
  for (const bad of ['ab', 'bad name', 'a'.repeat(21)]) {
    await input.fill(bad)
    await state('invalid')
    assert.ok(await save.isDisabled())
  }
  const name = 'Fir_' + randomUUID().slice(0, 7)
  await input.fill('First')
  await input.fill(name)
  await state('checking')
  assert.ok(await save.isDisabled())
  await state('error')
  assert.ok(await save.isDisabled())
  assert.equal(calls, 1)
  mode = 'taken'
  await click('Retry check')
  await state('taken')
  assert.ok(await save.isDisabled())
  mode = 'normal'
  await input.fill('')
  await input.fill(name)
  await state('available')
  assert.ok(await save.isDisabled())
  await click('wolf')
  // Simulate a concurrent claim after the availability response.
  await page.route(
    '**/rest/v1/profiles?*',
    (route) =>
      route.fulfill({
        status: 409,
        json: { code: '23505', message: 'duplicate username' },
      }),
    { times: 1 },
  )
  await save.click()
  await state('taken')
  assert.ok(await save.isDisabled())
  await input.fill(name.toUpperCase())
  await state('available')
  await input.fill(name)
  await state('available')
  await save.click()
  await page.waitForURL(url + '/')
  await page.goto(url + '/account')
  save = page.getByRole('button', { name: 'Save profile' })
  await state('current')
  assert.equal(await input.inputValue(), name)
  const hud = await context.newPage()
  await hud.goto(url)
  const badge = hud.locator('.hud-profile')
  await badge.getByText(name).waitFor({ timeout: 30000 })
  await badge.getByLabel('wolf portrait').waitFor()
  await hud.getByLabel('Settings and pause').click()
  const panel = hud.getByRole('region', { name: 'Account' })
  await panel.getByText('Signed in with Email').waitFor()
  assert.equal(await panel.getByText('Change Avatar').getAttribute('href'), '/account#avatar')
  await click('eagle')
  await save.click()
  await panel.getByLabel('eagle portrait').waitFor()
  await badge.getByLabel('eagle portrait').waitFor()
  await input.fill(name.toLowerCase())
  await state('available')
  await save.click()
  await panel.getByText(name.toLowerCase(), { exact: true }).waitFor()
  await badge.getByText(name.toLowerCase(), { exact: true }).waitFor()
  await panel.getByText('Logout').click()
  await page.getByText('Welcome back').waitFor()
  await hud.locator('.level strong').waitFor()
  assert.equal(await badge.count(), 0)
  assert.deepEqual(errors, [])
  console.log(
    'Username states, debounce, persistence, HUD, settings, cross-tab sync and logout passed',
  )
} finally {
  await browser.close()
}
