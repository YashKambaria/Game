import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const route = process.argv[2]
const [id, form, x, y, z, xp] =
  route === 'temple'
    ? ['forgotten', 'wolf', -300, 13.12, -158, 400]
    : ['expedition', 'eagle', -300, 32, -401, 600]
const storage = 'wildmorph.adventures.v1.' + id
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({ viewport: { width: 1320, height: 820 } })
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message.slice(0, 300))
})
p.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text().slice(0, 300))
  }
})
const wait = (t) => p.waitForTimeout(t),
  key = (k) => p.keyboard.press(k),
  down = (k) => p.keyboard.down(k),
  up = (k) => p.keyboard.up(k)
const until = (fn, value, t = 8000) => p.waitForFunction(fn, value, { timeout: t })
const north = (target) => until((z) => primal.position.z < z, target)
const shot = async (label) => {
  console.log(
    label,
    await p.evaluate(() => [
      primal.position,
      primal.inspect().form,
      primal.motion.flight,
      primal.motion.grounded,
      document.querySelector('.adventure-hint')?.innerText,
      primal.motion.facing,
    ]),
  )
  if (process.env.VAULT_GALLERY)
    await p.screenshot({
      path: process.env.VAULT_GALLERY + '/' + route + '-' + label + '.jpg',
      quality: 86,
    })
}
try {
  await p.addInitScript(
    (location) => {
      if (localStorage.getItem('primal.progression.v1')) return
      localStorage.setItem(
        'primal.progression.v1',
        JSON.stringify({
          receipts: { 'challenge:fixture': { amount: 2100, at: 1 } },
          trials: ['rabbit', 'wolf', 'eagle'],
          unlocked: ['human', 'rabbit', 'wolf', 'eagle'],
        }),
      )
      localStorage.setItem('primal.resources.v1', JSON.stringify({ version: 1, location }))
    },
    { version: 1, form, x, y, z, yaw: 0, pitch: 0.11, facing: 0, flying: form === 'eagle' },
  )
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await until((f) => window.primal?.inspect().form === f, form, 30000)
  await key('h')
  const progress = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}'), storage)
  const stage = async (s) => {
    await until(
      ([k, s]) => JSON.parse(localStorage.getItem(k) ?? '{}').step === s,
      [storage, s],
      2500,
    )
    console.log(s, Date.now())
  }
  const go = async (k, t, axis = 'z') => {
    await down(k)
    await until(
      ([a, t, d]) => (primal.position[a] - t) * d >= 0,
      [axis, t, ['w', 'a'].includes(k) ? -1 : 1],
      14000,
    )
    await up(k)
    await wait(350)
  }
  const shift = async (n) => {
    await wait(750)
    await key(String(n))
    await until(
      (f) => primal.inspect().form === f,
      ['', 'human', 'rabbit', 'wolf', 'eagle'][n],
      3500,
    )
    await wait(820)
  }
  const use = async (s) => {
    await key('g')
    await stage(s)
  }
  const resume = async (step) => {
    await wait(1400)
    await p.reload()
    await until(
      () =>
        window.primal?.inspect().form === 'human' &&
        primal.motion.grounded &&
        document.querySelector('.adventure-hint'),
      undefined,
      30000,
    )
    await stage(step)
    await wait(650)
    await key('h')
    await key('m')
    await p.getByLabel('Pin optional challenge').selectOption(id)
    await shot('map')
    await key('m')
    await wait(400)
  }
  const trace = async (side) => {
    await use('trail')
    await key('e')
    await go('w', route === 'temple' ? -173.4 : -423.4)
    await go(side > 0 ? 'd' : 'a', -300 + side * 8.6, 'x')
    await use('prints')
    await go(side > 0 ? 'a' : 'd', -300 + side * 0.65, 'x')
  }
  if (route === 'temple') {
    await wait(900)
    await shot('start')
    await trace(1)
    await go('w', -190.8)
    await shot('gate')
    await stage('passage')
    await shift(2)
    await down('c')
    await go('w', -196.45)
    await up('c')
    await stage('release')
    await shift(1)
    await use('guard')
    await shot('lever')
    await shift(3)
    await go('s', -193)
    for (let i = 0; i < 14 && (await progress()).step === 'guard'; i++) {
      await key('z')
      await wait(1010)
      if (i === 2) await shot('fight')
    }
    await stage('rescue')
    await go('w', -197)
    await shift(1)
    await use('escort')
    for (const [step, end] of [
      ['escort', 'bandage'],
      ['home', 'safe'],
    ]) {
      for (let i = 0; i < 14; i++) {
        const q = await progress()
        if (q.step !== step) break
        await go('s', z - 40 + Math.min(q.walk + 5, step === 'escort' ? 21.8 : 40))
        await wait(2600)
      }
      await stage(end)
      await shot(end)
      if (end === 'bandage') await resume(end)
      await use(end === 'safe' ? 'complete' : 'home')
    }
  } else {
    await north(-412)
    await down('s')
    await north(-414.75)
    await key('l')
    await until(() => primal.motion.grounded)
    await up('s')
    await shot('wagon')
    await shift(3)
    await trace(-1)
    await go('w', -434.5)
    await use('key')
    await shift(2)
    await down('c')
    await go('w', -439.65)
    await use('storage')
    await shot('key')
    await go('s', -435.5)
    await up('c')
    await shift(1)
    await use('repair')
    await go('d', -297.4, 'x')
    await go('w', -449.5)
    await go('a', -299.85, 'x')
    await use('wind')
    for (let i = 0; i < 3; i++) {
      await until(() => document.querySelector('.adventure-hint')?.innerText.includes('G now!'))
      await key('g')
      await wait(420)
    }
    await wait(1700)
    await resume('cross')
    await shot('span')
    await go('w', -472)
    await stage('launch')
    await shift(4)
    await down('Space')
    await north(-540)
    await down('s')
    await until(() => primal.position.y > 94.5)
    await up('Space')
    await up('s')
    await north(-591)
    await down('s')
    await north(-606.8)
    await key('l')
    await until(() => primal.motion.grounded)
    await up('s')
    await stage('journal')
    await shot('journal')
    await use('complete')
  }
  await wait(700)
  await shot('finish')
  const reward = () =>
    p.evaluate(
      (id) => JSON.parse(localStorage.getItem('primal.progression.v1')).receipts['challenge:' + id],
      id,
    )
  const paid = await reward()
  assert.equal(paid.amount, xp)
  await p.reload()
  await until(() => window.primal?.inspect().form, undefined, 30000)
  await wait(1000)
  await key('g')
  await wait(400)
  await stage('complete')
  assert.deepEqual(await reward(), paid)
  assert.deepEqual(errors, [])
} catch (e) {
  await shot('failed').catch(() => {})
  throw e
} finally {
  await browser.close()
}
