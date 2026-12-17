import { verifier, requireAccount } from './auth.ts'
import express from 'express'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import type { Config } from './config.ts'
import { probeRoom } from '../../shared/probe.ts'
import { log } from './log.ts'

export async function start({ HOST, PORT, NODE_ENV, TICK_RATE, project }: Config) {
  const verify = project ? verifier(project) : null
  function routes(app: express.Application) {
    app.get('/api/account', requireAccount(verify), (_req, res) => res.json(res.locals.account))
    app.disable('x-powered-by')
    app.get('/health', (_req, res) => res.json({ status: 'ok' }))
  }

  if (NODE_ENV !== 'development') {
    const app = express()
    routes(app)
    const http = app.listen(PORT, HOST)
    await once(http, 'listening')
    return {
      port: (http.address() as AddressInfo).port,
      close: () =>
        new Promise<void>((resolve, reject) =>
          http.close((err) => (err ? reject(err) : resolve())),
        ),
    }
  }

  const { Server } = await import('@colyseus/core')
  const { WebSocketTransport } = await import('@colyseus/ws-transport')
  const { probe } = await import('./probe.ts')
  const transport = new WebSocketTransport({ maxPayload: 4096 })
  const game = new Server({ transport, express: routes, greet: false, gracefullyShutdown: false })
  game.define(probeRoom, probe(TICK_RATE))
  // A failed bind emits an HTTP error before Colyseus invokes its listen callback.
  const http = transport.server!
  try {
    await Promise.all([once(http, 'listening'), game.listen(PORT, HOST)])
  } catch (error) {
    await game.gracefullyShutdown(false)
    throw error
  }
  log('probe.enabled', { tickRate: TICK_RATE })
  return {
    port: (http.address() as AddressInfo).port,
    close: () => game.gracefullyShutdown(false),
  }
}
