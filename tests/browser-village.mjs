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
  const relocate = async (x, z) => {
    await p.evaluate(([x, z]) => primal.relocate(x, z), [x, z])
    await p.waitForFunction(
      ([x, z]) => Math.hypot(streaming().x - x, streaming().z - z) < 0.5 && primal.motion.grounded,
      [x, z],
    )
  }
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
  const paid = async (id) => assert.ok((await save()).receipts['quest:' + id], id)
  await p.goto(url)
  await ready()

  await wait(1200)
  const act = async (x, z) => {
    await relocate(x, z)
    await wait(370)
    console.log(x, z, await p.locator('.quest-link').innerText())
    await p.locator('.read-rune').waitFor()
    console.log(await p.locator('.read-rune').innerText())
    await press('e')
    await wait(250)
  }
  const npc = async (role) => {
    await relocate(-42, 194)
    await wait(950)
    const [x, z] = await p.evaluate(
      async (role) => (await import('/src/game/quests/village.ts')).contacts.get(role).point,
      role,
    )
    await act(x + (role === 'merchant' ? 1.95 : 1), z)
  }
  await accept('Orchard Harvest')
  await npc('merchant')
  await act(-39, 199)
  await act(-36, 198)
  await p.reload()
  await ready()
  await wait(900)
  assert.match(await p.locator('.quest-link').innerText(), /2\/5/)
  await press('j')
  await button('Show hint').click()
  await button('More help').click()
  await shot('village')
  await press('j')
  await act(-33, 196)
  await act(-36, 194)
  await act(-39, 195)
  await npc('merchant')
  await paid('harvest')
  await accept('Broken Well')
  await npc('villager')
  await act(-31, 191.5)
  await act(-42, 198)
  await paid('well')
  await accept('A Borrowed Heartbeat')
  await act(-24, 9)
  await p.keyboard.down('d')
  await p.waitForFunction(() => primal.position.x > -19)
  await p.keyboard.down('s')
  await p.waitForFunction(() => primal.position.z > 14)
  await p.keyboard.up('s')
  await p.waitForFunction(() => primal.position.x > -4.4)
  await p.keyboard.up('d')
  await wait(300)
  await press('e')
  await wait(300)
  await paid('echoes')
  await accept('Ranger’s Request')
  await act(1.5, 13)
  await p.reload()
  await ready()
  await wait(1500)
  for (let i = 0; i < 5; i++) {
    await p.waitForFunction(
      async () =>
        !!(await import('/src/stores/observations.ts')).useObservation.getState().candidate,
    )
    await press('o')
    await wait(400)
    console.log(
      await p.evaluate(async () => [
        (await import('/src/stores/observations.ts')).useObservation.getState().note,
        primal.position,
      ]),
    )
    if ((await save()).quests.active.survey.includes('sighting')) break
  }
  console.log((await save()).quests)
  await act(1.5, 13)
  await paid('survey')
  await press('j')
  await book.locator('article h2').getByText('Trial of Agility').waitFor()
  await press('j')
  await wait(250)
  const walk = async (key, axis, target, sign) => {
    await p.keyboard.down(key)
    await p.waitForFunction(([a, t, s]) => s * (primal.position[a] - t) > 0, [axis, target, sign], {
      timeout: 5200,
    })
    await p.keyboard.up(key)
    await wait(400)
    console.log(
      await p.evaluate(() => [primal.position, document.querySelector('.read-rune')?.innerText]),
    )
  }

  await accept('Silent Mill')
  await relocate(790, 240.1)
  await walk('w', 'z', 235.95, -1)
  await press('e')
  await wait(650)
  await walk('w', 'z', 229.4, -1)
  await press('e')
  await walk('s', 'z', 231.1, 1)
  await walk('d', 'x', 790.71, 1)
  await press('e')
  await walk('a', 'x', 789.87, -1)
  await press('e')
  await walk('s', 'z', 233.35, 1)
  await walk('d', 'x', 790.94, 1)
  await press('e')
  await wait(350)
  console.log((await save()).quests)

  await paid('mill')
  assert.deepEqual(errors, [])
  console.log('Village quests passed')
} finally {
  await browser.close()
}
