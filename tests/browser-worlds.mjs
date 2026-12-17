// Only use with a disposable local Supabase stack, email auto-confirmation enabled.
import { chromium } from 'playwright-core'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
const url = 'http://127.0.0.1:5182'
const browser = await chromium.launch({ channel: 'chrome' })
const click = (page, name) => page.getByRole('button', { name, exact: true }).click()
let invitation = ''
let leaked = false
async function explorer(width) {
  const page = await browser.newPage({ viewport: { width, height: 830 } })
  page.setDefaultTimeout(12000)
  page.on('websocket', (socket) =>
    socket.on('framereceived', ({ payload }) => {
      if (invitation && payload.toString().includes(invitation)) leaked = true
    }),
  )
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
  invitation = code
  await owner.getByText('1 online in this lobby').waitFor()
  // Verify the outsider cannot subscribe even with knowledge of the private topic.
  const topics = await owner.evaluate(async () => {
    const { client } = await import('/src/account/client.ts')
    return client.getChannels().map((c) => c.topic.slice('realtime:'.length))
  })
  assert.equal(topics.length, 2)
  for (const topic of topics) {
    const status = await member.evaluate(async (topic) => {
      const { client } = await import('/src/account/client.ts')
      const channel = client.channel(topic, { config: { private: true } })
      if (topic.startsWith('wm:presence:')) channel.on('presence', { event: 'sync' }, () => {})
      else channel.on('broadcast', { event: 'changed' }, () => {})
      const status = await new Promise((resolve) => channel.subscribe(resolve))
      await client.removeChannel(channel)
      return status
    }, topic)
    assert.equal(status, 'CHANNEL_ERROR')
  }
  await click(member, 'Join World')
  await member.getByLabel('Invitation code').fill(code)
  await click(member, 'Join world')
  await member.getByText('Members · 2 / 2').waitFor()
  assert.equal(await member.getByText('World Settings').count(), 0)
  assert(await member.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await owner.getByText('2 online in this lobby').waitFor()
  await member.getByText('2 online in this lobby').waitFor()
  await click(member, 'My Worlds')
  await owner.getByText('1 online in this lobby').waitFor()
  await owner.getByLabel('World name').fill('Night Fern')
  await owner.getByLabel('Capacity').fill('4')
  await owner.getByLabel('Enable PvP').check()
  await click(owner, 'Save changes')
  await member.getByText('Night Fern').waitFor()
  await member.getByText('2 / 4 members').waitFor()
  await member.getByText(/PvP on/).waitFor()
  await click(member, 'Open lobby →')
  member.once('dialog', (d) => d.accept())
  await click(member, 'Leave world')
  await owner.getByText('Members · 1 / 4').waitFor()
  async function rejoin() {
    await click(member, 'Join World')
    await member.getByLabel('Invitation code').fill(code)
    await click(member, 'Join world')
    await owner.getByText('2 online in this lobby').waitFor()
  }
  await rejoin()
  owner.once('dialog', (d) => d.accept())
  await click(owner, 'Remove')
  await member.getByText('Your map is waiting').waitFor()
  await rejoin()
  await member.context().setOffline(true)
  await member.getByText(/Offline · waiting/).waitFor()
  await owner.getByText('1 online in this lobby').waitFor({ timeout: 20000 })
  await owner.getByLabel('World name').fill('Silver Hollow')
  await click(owner, 'Save changes')
  await owner.getByText('World updated').waitFor()
  await member.context().setOffline(false)
  await member.getByText('Silver Hollow').waitFor()
  await member.getByText('2 online in this lobby').waitFor()
  await owner.getByText('Members · 2 / 4').waitFor()
  await click(owner, 'Revoke')
  await owner.getByText('Invitation revoked').waitFor()
  owner.once('dialog', (d) => d.dismiss())
  await click(owner, 'Delete world')
  await owner.getByText('Members · 2 / 4').waitFor()
  owner.once('dialog', (d) => d.accept('Silver Hollow'))
  await click(owner, 'Delete world')
  await owner.getByText('Your map is waiting').waitFor()
  await member.getByText('Your map is waiting').waitFor()
  assert.equal(leaked, false)
  console.log('Private channels, live roster, settings, presence, reconnect and deletion passed')
} finally {
  await browser.close()
}
