import type { AccountId, CreatureForm, Id } from './world.ts'

// A public player number is distinct from the Auth subject and each world membership.
export const avatars = [
  'human',
  'rabbit',
  'wolf',
  'eagle',
] as const satisfies readonly CreatureForm[]
export interface Profile {
  readonly player_id: Id<'profile'>
  readonly account_id: AccountId
  readonly profile_complete: boolean
  username: string
  avatar: (typeof avatars)[number]
}

export function project(url = '', key = '') {
  if (!url && !key) return null
  const endpoint = new URL(url)
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname)
  if (
    (endpoint.protocol !== 'https:' && !(local && endpoint.protocol === 'http:')) ||
    url.replace(/\/$/, '') !== endpoint.origin ||
    !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
  )
    throw new Error('Expected a Supabase project origin and publishable key')
  return { url: endpoint.origin, key }
}
