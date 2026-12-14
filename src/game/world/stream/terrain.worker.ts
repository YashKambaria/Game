import { generate, type Job } from './generate.ts'
self.onmessage = ({ data }: MessageEvent<Job>) => {
  const start = performance.now()
  const tile = generate(data.cell, data)
  self.postMessage(
    { ticket: data.ticket, tile, ms: performance.now() - start },
    { transfer: Object.values(tile).map((a) => a.buffer) },
  )
}
