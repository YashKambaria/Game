import { createClient } from '@supabase/supabase-js'
import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Account, AccountId } from '../../shared/world.ts'
import type { project } from '../../shared/account.ts'

type Project = NonNullable<ReturnType<typeof project>>
export type Verify = (token: string) => Promise<Account | null>

// Policy checks run only after Supabase has verified the JWT.
export function accountClaims(origin: string) {
  return z.object({
    iss: z.literal(origin + '/auth/v1'),
    aud: z.literal('authenticated'),
    role: z.literal('authenticated'),
    sub: z.uuid(),
    session_id: z.uuid(),
    exp: z.int(),
    is_anonymous: z.literal(false),
  })
}

export function verifier(settings: Project): Verify {
  const { auth } = createClient(settings.url, settings.key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  })
  const claims = accountClaims(settings.url)
  return async (token) => {
    if (!token || token.length > 8192 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null
    const verified = await auth.getClaims(token)
    const result = claims.safeParse(verified.data?.claims)
    if (!result.success || result.data.exp <= Date.now() / 1000) return null
    // Consult Auth for current account status even with locally verified asymmetric tokens.
    const {
      data: { user },
      error,
    } = await auth.getUser(token)
    if (error || !user?.email_confirmed_at || user.is_anonymous || user.id !== result.data.sub)
      return null
    return { accountId: result.data.sub as AccountId }
  }
}

export function requireAccount(verify: Verify | null): RequestHandler {
  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (!verify) return res.sendStatus(503)
    const token = /^Bearer ([^\s]+)$/i.exec(req.get('authorization') ?? '')?.[1]
    try {
      const account = token && (await verify(token))
      if (!account) return res.set('WWW-Authenticate', 'Bearer').sendStatus(401)
      res.locals.account = account
    } catch {
      return res.sendStatus(503)
    }
    next()
  }
}

// Future Room.onAuth hook. Only the transport token is accepted, never join options.
export function roomAuth(verify: Verify | null) {
  return async (_client: unknown, _options: unknown, context: { token?: string }) => {
    if (!context.token || !verify) return false
    try {
      return (await verify(context.token)) ?? false
    } catch {
      return false
    }
  }
}
