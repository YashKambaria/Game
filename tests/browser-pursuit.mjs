import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await p.addInitScript(() => sessionStorage.setItem('wildmorph.mode.v1', 'sandbox'))
  await p.goto(process.env.GAME_URL ?? 'http://127.0.0.1:5176')
  await p.waitForFunction(
    () => window.primal?.motion.grounded && window.wildlife && wildlife().length,
  )
  await p.waitForFunction(() => {
    const animals = wildlife()
    const hare = animals.find((a) => a.id === '-1,0/home5')
    return (
      hare?.state === 'flee' &&
      animals.some((a) => a.kind === 'wolf' && a.target === hare.id && a.state === 'pursue')
    )
  })
  console.log('NPC pursuit and escape verified')
  await p.keyboard.press('3')
  await p.waitForFunction(() => primal.inspect().form === 'wolf')
  await p.waitForFunction(() =>
    wildlife().some((a) => a.kind === 'rabbit' && a.target === 'player' && a.state === 'flee'),
  )
  console.log('Wild hares fleeing player wolf')
  await p.waitForTimeout(2100)
  await p.keyboard.press('2')
  await p.waitForFunction(() => primal.inspect().form === 'rabbit')
  await p.waitForTimeout(900)
  await p.evaluate(() => {
    const w = wildlife().find((a) => a.id === '-1,0/home4')
    primal.relocate(w.x + 1.2, w.z)
  })
  const hits = await p.evaluate(async () => {
    const samples = [],
      start = performance.now()
    let prior = primal.inspect().hp
    while (performance.now() - start < 18000 && samples.length < 2) {
      await new Promise((r) => setTimeout(r, 90))
      const hp = primal.inspect().hp
      if (hp < prior)
        samples.push([
          Math.round(performance.now() - start),
          hp,
          wildlife()
            .filter((a) => a.kind === 'wolf')
            .map((a) => [a.id, a.state, a.target, a.combat?.move?.name]),
        ])
      prior = hp
    }
    return samples
  })
  console.log('Rabbit damage', JSON.stringify(hits))
  assert.equal(hits.length, 2)
} finally {
  await browser.close()
}
