import { project } from '../../shared/account.ts'
import { z } from 'zod'

const integer = (min: number, max: number) =>
  z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(min).max(max))

const environment = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('production'),
  HOST: z.union([z.ipv4(), z.ipv6(), z.literal('localhost')]).default('127.0.0.1'),
  PORT: integer(1, 65535).default(2567),
  TICK_RATE: integer(1, 60).default(20),
})

export function config(env: NodeJS.ProcessEnv) {
  return {
    ...environment.parse(env),
    project: project(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY),
  }
}
export type Config = ReturnType<typeof config>
