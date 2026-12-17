// Disposable CLI stack only. The Google redirect is simulated, using real local
// Auth sessions and RLS. No provider credentials or hosted account writes.
import { chromium } from 'playwright-core'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { createClient } = createRequire(process.cwd() + '/package.json')('@supabase/supabase-js')
const { API_URL, PUBLISHABLE_KEY, SERVICE_ROLE_KEY } = process.env
assert.equal(API_URL, 'http://127.0.0.1:54321')
const admin = createClient(API_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})
async function fixture() {
  const credentials = { email: randomUUID() + '@example.com', password: randomUUID() + 'A!2' }
  const { data, error } = await admin.auth.admin.createUser({
    ...credentials,
    email_confirm: true,
    app_metadata: { provider: 'google' },
  })
  assert.ifError(error)
  return { credentials, id: data.user.id }
}
const a = await fixture(),
  b = await fixture()
assert.ifError((await admin.from('profiles').delete().eq('account_id', a.id)).error)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const context = await browser.newContext()
  context.setDefaultTimeout(22000)
  const url = 'http://127.0.0.1:5182'
  const page = await context.newPage()
  const control = await context.newPage()
  let target = a
  await context.route('**/*', async (route) => {
    const u = new URL(route.request().url())
    if (u.hostname !== '127.0.0.1') return route.abort()
    if (u.pathname === '/auth/v1/authorize') {
      assert.equal(u.searchParams.get('provider'), 'google')
      const redirect = new URL(u.searchParams.get('redirect_to'))
      redirect.searchParams.set('code', randomUUID())
      return route.fulfill({ status: 302, headers: { location: redirect.href } })
    }
    if (u.searchParams.get('grant_type') === 'pkce') {
      const sdk = createClient(API_URL, PUBLISHABLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
      const { data, error } = await sdk.auth.signInWithPassword(target.credentials)
      assert.ifError(error)
      return route.fulfill({ json: data.session, headers: { 'access-control-allow-origin': url } })
    }
    return route.continue()
  })
  const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
  const seed = async (id, amount, hp) =>
    control.evaluate(
      ({ id, amount, hp }) => {
        const prefix = id ? 'wildmorph.account.' + id + '.' : ''
        localStorage.setItem(
          prefix + 'primal.progression.v1',
          JSON.stringify({
            receipts: { 'challenge:seed': { amount, at: 1 } },
            trials: [],
            unlocked: ['human'],
          }),
        )
        localStorage.setItem(prefix + 'primal.resources.v1', JSON.stringify({ version: 1, hp }))
      },
      { id, amount, hp },
    )
  const check = async (level, hp) => {
    await page.waitForFunction(
      (level) =>
        window.primal?.inspect?.().hp &&
        document.querySelector('.level strong')?.textContent === 'Level ' + level,
      level,
    )
    const vitals = await page.evaluate(() => primal.inspect())
    assert.equal(vitals.hp, hp)
    if (level === 1) {
      assert.equal(vitals.oxygen, 100)
      assert.equal(vitals.stamina, 100)
    }
    console.log('level', level, 'HP', hp)
  }
  const login = async (user) => {
    target = user
    await control.goto(url + '/account')
    await click(control, 'Continue with Google')
  }
  const create = async () => {
    await control.getByText('Create your profile').waitFor()
    await control.reload()
    await control.getByText('Create your profile').waitFor()
    await control.getByLabel('Username', { exact: true }).fill('Wild_' + randomUUID().slice(0, 8))
    await click(control, 'wolf')
    await click(control, 'Create profile')
    await control.waitForURL(url + '/')
    await control.goto(url + '/account')
    await control.getByText('Your profile').waitFor()
  }
  await control.goto(url + '/account')
  await seed('', 600, 67)
  await page.goto(url)
  await check(4, 67)
  await login(a)
  await page.waitForURL(url + '/account')
  await page.getByText('Create your profile').waitFor()
  await create()
  await page.goto(url)
  await check(1, 100)
  await page.goto(url + '/account')
  await seed(a.id, 300, 83)
  await page.goto(url)
  await check(3, 83)
  await click(control, 'Sign out')
  await check(4, 67)
  await login(b)
  await page.waitForURL(url + '/account')
  await create()
  await page.goto(url)
  await check(1, 100)
  await page.goto(url + '/account')
  await seed(b.id, 100, 91)
  await page.goto(url)
  await check(2, 91)
  await page.reload()
  await check(2, 91)
  await click(control, 'Sign out')
  await check(4, 67)
  await login(a)
  await control.getByText('Your profile').waitFor()
  await check(3, 83)
  await page.route(
    '**/rest/v1/profiles?*',
    (route) => route.fulfill({ status: 403, json: { message: 'Denied' } }),
    { times: 1 },
  )
  await page.reload()
  await page.getByText('Could not load WildMorph').waitFor()
  assert.equal(await page.locator('.level strong').count(), 0)
  await click(page, 'Retry')
  await check(3, 83)
  await click(control, 'Sign out')
  await check(4, 67)
  console.log('Guest, two accounts, profile repair, onboarding, returning OAuth and logout passed')
} catch (e) {
  for (const p of browser.contexts()[0].pages())
    console.log(new URL(p.url()).pathname, (await p.locator('body').innerText()).slice(0, 150))
  throw e
} finally {
  await browser.close()
}
