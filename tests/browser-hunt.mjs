import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'chrome' })
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
p.setDefaultTimeout(8000)
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const key = (k) => p.keyboard.press(k),
  wait = (t) => p.waitForTimeout(t)
const stats = () => p.evaluate(() => primal.inspect())
const ready = () =>
  p.waitForFunction(
    () => window.primal?.motion.grounded && window.wildlife?.().some((a) => a.combat),
  )
const move = async (x, z, yaw = 0) => {
  await p.evaluate((args) => primal.relocate(...args), [x, z, yaw])
  await wait(150)
  await ready()
}

// Isolated weakened wolf fixture. Never edit live animal positions or attack results.
const id = '-1,0/home4'
const record = async () => (await stats()).hunt.entries[id]
try {
  await p.addInitScript((id) => {
    if (sessionStorage.started) return
    sessionStorage.started = '1'
    localStorage.setItem('primal.resources.v1', JSON.stringify({ version: 1, satiety: 30 }))
    localStorage.setItem(
      'primal.wildlife.hp.v1',
      JSON.stringify({ version: 1, entries: { [id]: { hp: 12, until: Date.now() + 110000 } } }),
    )
  }, id)
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await ready()
  await key('h')
  await p.waitForFunction((id) => wildlife().some((a) => a.id === id && a.z < 8.9), id)
  const wolf = () => p.evaluate((id) => wildlife().find((a) => a.id === id), id)
  const a = await wolf()
  await move(a.x, a.z - 0.22, 0)
  await key('z')
  await wait(940)
  assert.equal((await wolf()).combat.hp, 12)
  assert.match(await p.evaluate(() => primal.motion.notice), /missed/)
  await move(a.x + 0.63, a.z - 0.94, Math.PI)
  await key('z')
  await p.waitForFunction((id) => primal.inspect().hunt.entries[id].drop, id)
  await wait(870)
  const { drop, until } = await record()
  console.log('drop', drop)
  assert.equal((await wolf()).combat.hp, 0)
  await key('z')
  await wait(950)
  assert.equal((await record()).until, until)
  await move(drop.x + 1, drop.z - 1, Math.PI)
  await wait(500)
  if (process.env.COMBAT_GALLERY)
    await p.screenshot({ path: process.env.COMBAT_GALLERY + '/drop.jpg' })
  await key('y')
  await wait(100)
  assert((await record()).drop.meat)
  await key('i')
  await wait(160)
  assert.equal((await stats()).hunt.fur, 1)
  await p.reload()
  await ready()
  assert.equal((await stats()).hunt.fur, 1)
  assert.equal((await wolf()).combat.hp, 0)
  await key('Escape')
  await p.getByLabel('Unlock all forms (dev)').check()
  await key('Escape')
  await key('3')
  await p.waitForFunction(
    () => primal.inspect().form === 'wolf' && primal.inspect().phase === 'stable',
  )
  await move(drop.x + 1, drop.z - 1, Math.PI)
  await key('i')
  await wait(220)
  await key('y')
  await wait(400)
  assert.equal((await stats()).hunt.fur, 1)
  assert.equal((await record()).drop.meat, false)
  assert((await stats()).satiety > 70)
  await move(0, 148)
  await wait(1000)
  assert(!(await wolf()))
  await move(0, 14)
  await wait(1200)
  assert.equal((await record()).until, until)
  assert.equal((await record()).drop.material, false)
  await p.reload()
  await ready()
  assert.equal((await record()).drop.meat, false)
  assert.equal((await stats()).hunt.fur, 1)
  await p.evaluate(() => {
    const now = Date.now.bind(Date)
    Date.now = () => now() + 181000
  })
  await p.waitForFunction((id) => wildlife().some((a) => a.id === id && a.combat?.hp === 76), id)
  assert(!(await record()))
  assert.equal((await stats()).hunt.fur, 1)
  assert.deepEqual(errors, [])
  console.log('Rear miss, defeat, consumption, collection, eviction, reload and recovery passed')
} finally {
  console.log(errors)
  await browser.close()
}
