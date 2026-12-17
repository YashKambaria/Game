import { config } from './config.ts'
import { log } from './log.ts'
import { start } from './server.ts'

async function main() {
  const settings = config(process.env)
  const server = await start(settings)
  log('listening', { host: settings.HOST, port: server.port, mode: settings.NODE_ENV })
  let closing = false
  async function stop(signal: string) {
    if (closing) return
    closing = true
    log('shutdown', { signal })
    await server.close()
  }
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => stop(signal).catch(fail))
  }
}

function fail(error: unknown) {
  log(
    'server.error',
    { message: error instanceof Error ? error.message : 'Unknown failure' },
    'error',
  )
  process.exitCode = 1
}
main().catch(fail)
