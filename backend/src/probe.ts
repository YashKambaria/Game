import { Room } from '@colyseus/core'
import { schema, t } from '@colyseus/schema'
import { z } from 'zod'
import type { ProbeInput, ProbeState } from '../../shared/probe.ts'
import { log } from './log.ts'

const State = schema(
  {
    clients: t.uint8().default(0),
    ticks: t.uint32().default(0),
    count: t.int32().default(0),
  },
  'ProbeState',
)

const input: z.ZodType<ProbeInput> = z.strictObject({ delta: z.literal([1, -1]) })

// Close over server configuration so matchmaking options cannot change the clock.
export function probe(tickRate: number) {
  return class Probe extends Room<{ state: InstanceType<typeof State> }> {
    state = new State() satisfies ProbeState
    maxClients = 2
    maxMessagesPerSecond = 20

    onCreate() {
      this.setFixedTimestep(() => {
        this.state.ticks++
      }, tickRate)
      this.onMessage<unknown>('adjust', (client, payload) => {
        const result = input.safeParse(payload)
        if (!result.success) {
          client.send('invalid', 'invalid-adjustment')
          return
        }
        this.state.count += result.data.delta
      })
      log('probe.created', { tickRate })
    }

    onJoin() {
      this.state.clients++
      log('probe.join', { clients: this.state.clients })
    }

    onLeave() {
      this.state.clients--
      log('probe.leave', { clients: this.state.clients })
    }

    onDispose() {
      log('probe.disposed')
    }
  }
}
