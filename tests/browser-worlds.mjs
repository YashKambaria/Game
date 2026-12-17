// Only use with a disposable local Supabase stack, email auto-confirmation enabled.
import { chromium } from 'playwright-core'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
const url = 'http://127.0.0.1:5182'
const browser = await chromium.launch({ channel: 'chrome' })
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
async function explorer(width) {
  const page = await browser.newPage({ viewport: { width, height: 830 } })
  page.setDefaultTimeout(10000)
  await page.route('**/*', (route) =>
    new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort(),
  )
  await page.goto(url + '/multiplayer')
  await page.getByText('Sign in to manage worlds', { exact: false }).click()
  await click(page, 'New to WildMorph? Create account')
  await page.getByLabel('Email', { exact: true }).fill(randomUUID() + '@example.com')
  await page.getByLabel('Password', { exact: true }).fill(randomUUID() + 'Aa1!')
  await click(page, 'Create account')
  await page.getByLabel('Username', { exact: true }).fill('Oak_' + randomUUID().slice(0, 8))
  await click(page, 'wolf')
  await click(page, 'Create profile')
  await page.waitForURL(url + '/')
  await page.goto(url + '/multiplayer')
  await page.getByText('Your map is waiting').waitFor()
  return page
}
try {
  const owner = await explorer(1280)
  const member = await explorer(390)
  await click(owner, 'Create World')
  await owner.getByLabel('World name').fill('Silver Hollow')
  await owner.getByLabel('Capacity').fill('2')
  await click(owner, 'Create world')
  await click(owner, 'Generate invitation')
  const code = await owner.locator('code').innerText()
  await click(member, 'Join World')
  await member.getByLabel('Invitation code').fill(code)
  await click(member, 'Join world')
  await member.getByText('Members · 2 / 2').waitFor()
  assert.equal(await member.getByText('World Settings').count(), 0)
  assert(await member.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await click(owner, 'Refresh')
  await owner.getByText('Members · 2 / 2').waitFor()
  await click(owner, 'Revoke')
  await owner.getByText('Invitation revoked').waitFor()
  await owner.reload()
  await click(owner, 'World Settings →')
  owner.once('dialog', (d) => d.dismiss())
  await click(owner, 'Delete world')
  await owner.getByText('Members · 2 / 2').waitFor()
  owner.once('dialog', (d) => d.accept('Silver Hollow'))
  await click(owner, 'Delete world')
  await owner.getByText('Your map is waiting').waitFor()
  await click(member, 'Refresh')
  await member.getByText('Your map is waiting').waitFor()
  console.log('Desktop and mobile world lobby passed')
} finally {
  await browser.close()
}
