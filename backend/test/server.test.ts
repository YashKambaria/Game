import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { ColyseusSDK } from '@colyseus/sdk'
import { probeRoom, type ProbeState } from '../../shared/probe.ts'
import { config } from '../src/config.ts'
import { start } from '../src/server.ts'

async function eventually(check: () => boolean) {
  const deadline = Date.now() + 4000
  while (!check()) {
    assert.ok(Date.now() < deadline, 'Expected synchronized state before timeout')
    await sleep(20)
  }
}

test('strict configuration defaults to health only', () => {
  assert.equal(config({}).NODE_ENV, 'production')
  for (const TICK_RATE of ['0', '61', '20.5', '1s', '']) {
    assert.throws(() => config({ TICK_RATE }))
  }
  assert.throws(() => config({ PORT: '65536' }))
  assert.throws(() => config({ NODE_ENV: 'dev' }))
})

test('production has health but no matchmaking', async (t) => {
  const server = await start({ ...config({}), PORT: 0 })
  t.after(server.close)
  const url = 'http://127.0.0.1:' + server.port
  assert.deepEqual(await (await fetch(url + '/health')).json(), { status: 'ok' })
  const res = await fetch(url + '/matchmake/joinOrCreate/' + probeRoom, { method: 'POST' })
  assert.equal(res.status, 404)
})

test(
  'two SDK clients exchange validated changes through one authoritative probe',
  { timeout: 15000 },
  async (t) => {
    const server = await start({ ...config({ NODE_ENV: 'development', TICK_RATE: '10' }), PORT: 0 })
    const url = 'http://127.0.0.1:' + server.port
    const clients = new Set<{ leave(): Promise<number> }>()
    t.after(async () => {
      await Promise.allSettled([...clients].map((room) => room.leave()))
      await server.close()
    })
    assert.deepEqual(await (await fetch(url + '/health')).json(), { status: 'ok' })
    const a = await new ColyseusSDK(url).joinOrCreate<ProbeState>(probeRoom, { tickRate: 60 })
    clients.add(a)
    const b = await new ColyseusSDK(url).joinOrCreate<ProbeState>(probeRoom)
    clients.add(b)
    assert.equal(a.roomId, b.roomId)
    assert.notEqual(a.sessionId, b.sessionId)
    await eventually(() => a.state?.clients === 2 && b.state?.clients === 2)
    const ticks = b.state.ticks
    await sleep(600)
    const elapsed = b.state.ticks - ticks
    assert.ok(elapsed >= 3 && elapsed <= 9, 'Expected 10 Hz, got ' + elapsed + ' ticks in 600 ms')
    let rejected = 0
    a.onMessage('invalid', () => {
      rejected++
    })
    for (const bad of [{ delta: 2 }, { delta: '1' }, { delta: 1, count: 900 }, null]) {
      a.send('adjust', bad)
    }
    await eventually(() => rejected === 4)
    assert.equal(b.state.count, 0)
    a.send('adjust', { delta: 1 })
    await eventually(() => a.state.count === 1 && b.state.count === 1)
    b.send('adjust', { delta: -1 })
    await eventually(() => a.state.count === 0 && b.state.count === 0)
    await b.leave()
    clients.delete(b)
    await eventually(() => a.state.clients === 1)
  },
)
