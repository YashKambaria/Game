import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const form = process.argv[2]
const [id, x, y, z, xp] = {
  rabbit: ['briar', -164, 10.1, -47, 100],
  wolf: ['caravan', -62, 11.12, -176, 150],
  eagle: ['bastion', -300, 95.4, -577, 200],
}[form]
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
      document.querySelector('.vault-hint')?.innerText,
      localStorage.getItem('wildmorph.vaults.v1'),
    ]),
  )
  if (process.env.VAULT_GALLERY)
    await p.screenshot({
      path: process.env.VAULT_GALLERY + '/' + form + '-' + label + '.jpg',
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
  if (form === 'rabbit') {
    await wait(1000)
    await shot('entry')
    await down('c')
    await down('w')
    await north(-53)
    await up('c')
    await north(-54.3)
    await key('Space')
    await north(-57)
    await down('c')
    await north(-61)
    await up('c')
    await north(-64.5)
    await up('w')
    await wait(350)
    await shot('chamber')
    await key('g')
  } else if (form === 'wolf') {
    await wait(1000)
    await key('e')
    await wait(450)
    await shot('trail')
    await down('w')
    await north(-194.2)
    await up('w')
    await wait(300)
    await shot('cache')
    await key('g')
    await wait(300)
    await down('s')
    await until(() => primal.position.z > -177.3)
    await up('s')
    await wait(300)
    await shot('wagon')
    await key('g')
  } else {
    await north(-592)
    await down('s')
    await shot('approach')
    await north(-606.8)
    await key('l')
    await until(() => primal.motion.grounded)
    await up('s')
    await wait(350)
    await shot('landing')
    await key('1')
    await until(() => primal.inspect().form === 'human')
    await wait(650)
    await down('w')
    await north(-609.4)
    await up('w')
    await wait(260)
    await shot('winch')
    await down('w')
    await wait(1200)
    await up('w')
    await shot('blocked')
    assert(await p.evaluate(() => primal.position.z > -612.7))
    await down('s')
    await until(() => primal.position.z > -609.9)
    await up('s')
    await wait(300)
    await key('g')
    await wait(950)
    await down('w')
    await north(-612.9)
    await up('w')
    await wait(300)
    await key('g')
  }
  await wait(800)
  await shot('reward')
  const receipt = () =>
    p.evaluate(
      (id) => JSON.parse(localStorage.getItem('primal.progression.v1')).receipts['challenge:' + id],
      id,
    )
  const earned = await receipt()
  assert.equal(earned?.amount, xp)
  await key('g')
  await wait(160)
  await p.reload()
  await until(() => window.primal?.motion.grounded, null, 30000)
  assert.deepEqual(await receipt(), earned)
  await shot('reload')
  if (form === 'rabbit') {
    await down('s')
    await down('c')
    await until(() => primal.position.z > -58.9, null, 11000)
    await up('c')
    await until(() => primal.position.z > -57.65)
    await key('Space')
    await until(() => primal.position.z > -55)
    await down('c')
    await until(() => primal.position.z > -48, null, 11000)
    await up('s')
    await up('c')
    await shot('exit')
  }
  await key('m')
  await p.getByLabel('Pin optional challenge').selectOption(id)
  await shot('map')
  await key('m')
  assert.deepEqual(errors, [])
} catch (e) {
  await shot('failed').catch(() => {})
  throw e
} finally {
  await browser.close()
}
