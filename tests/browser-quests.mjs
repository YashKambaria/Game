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
  await press('h')
  await wait(1500)
  await press('j')
  await book.waitFor()
  await shot('journal')
  await book.locator('nav button').filter({ hasText: 'The Silent Ring' }).click()
  await button('Accept quest').click()
  await p.locator('.goal-bearing').waitFor()
  await press('j')
  await button('Stop tracking').click()
  await p.locator('.goal-bearing').waitFor({ state: 'hidden' })
  await press('j')
  await book.locator('nav button').filter({ hasText: 'The Silent Ring' }).click()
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

  const act = async (x, z) => {
    await relocate(x, z)
    await wait(450)
    console.log(
      x,
      z,
      await p.evaluate(() => [primal.position, document.querySelector('.read-rune')?.innerText]),
    )
    await press('e')
    await wait(230)
    console.log((await save()).quests)
  }
  await act(-8, -15)
  await act(-11, -18)
  assert.equal((await save()).quests.misses.dawn, 1)
  await act(-5, -18)
  await p.reload()
  await ready()
  await wait(900)
  await act(-8, -14.7)
  await act(-11, -18)
  await paid('ring')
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
  await accept('The Sunward Oath')
  await act(-355.55, -100.85)
  await act(-352.45, -100.85)
  await act(-354, -102)
  await paid('oath')
  await accept('Three Shadows')
  await act(-47, 202)
  await act(-49, 198)
  await act(-42, 198)
  await act(-37, 192.4)
  await paid('return')
  await accept('The River’s Memory')
  await relocate(790, 240.1)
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
  await walk('w', 'z', 235.95, -1)
  await press('e')
  await wait(650)
  await walk('w', 'z', 229.8, -1)
  await press('e')
  await walk('s', 'z', 231, 1)
  await walk('d', 'x', 790.71, 1)
  await press('e')
  await walk('a', 'x', 789.87, -1)
  await press('e')
  await walk('s', 'z', 233.35, 1)
  await walk('d', 'x', 790.94, 1)
  await press('e')
  await wait(350)
  console.log((await save()).quests)
  await paid('water')
  await accept('Under the Elderwood')
  await relocate(-785, -262)
  await wait(600)
  await walk('d', 'x', -784.4, 1)
  await walk('w', 'z', -267.95, -1)
  await press('e')
  await wait(350)
  await walk('w', 'z', -270.55, -1)

  await press('e')
  await wait(350)
  await paid('moon')
  await accept('Above the Silverflow')
  await p.evaluate(() => primal.relocate(124, -320, -Math.PI / 2))
  await p.waitForFunction(() => Math.abs(streaming().x - 124) < 1 && primal.motion.grounded)
  await wait(600)
  await p.keyboard.down('w')
  for (const x of [153, 165]) {
    await p.waitForFunction((x) => primal.position.x > x - 1.18, x)
    await press('Space')
    await wait(800)
    console.log(await p.evaluate(() => primal.position), (await save()).quests)
  }
  await p.waitForFunction(() => primal.position.x > 190)
  await p.keyboard.up('w')
  await paid('crossing')
  const finished = await save()
  assert.deepEqual(finished.unlocked, ['human'])
  assert.equal(Object.keys(finished.receipts).filter((k) => k.startsWith('quest:')).length, 7)
  await p.reload()
  await ready()
  await press('j')
  await book.getByText('7 of 16 complete').waitFor()
  assert.deepEqual(await save(), finished)
  if (process.env.PREVIEW_URL) {
    await p.goto(process.env.PREVIEW_URL)
    await p.locator('.quest-link').waitFor()
    await wait(1500)
    await accept('The Silent Ring')
    await p.locator('.goal-bearing').waitFor()
    await p.reload()
    await p.locator('.goal-bearing').waitFor()
    assert.equal((await save()).quests.tracked, 'ring')
  }
  assert.deepEqual(errors, [])
  console.log('Quest browser checks passed')
} finally {
  await browser.close()
}
