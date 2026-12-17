import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { avatars, type Profile } from '../../shared/account'
import { client } from './client'

const channel = 'wildmorph.profile-change'
export function notifyProfile() {
  if (typeof BroadcastChannel === 'undefined') return
  const bus = new BroadcastChannel(channel)
  bus.postMessage('reload')
  bus.close()
}

export async function readIdentity(session: Session) {
  const {
    data: { user },
    error,
  } = await client!.auth.getUser(session.access_token)
  if (error || !user?.email_confirmed_at || user.is_anonymous || user.id !== session.user.id)
    throw new Error('Unable to verify account')
  const read = () =>
    client!.from('profiles').select('*').eq('account_id', user.id).maybeSingle<Profile>()
  let result = await read()
  if (!result.error && !result.data) {
    const repair = await client!.rpc('ensure_profile')
    if (repair.error) throw repair.error
    result = await read()
  }
  if (result.error || !result.data || result.data.account_id !== user.id)
    throw new Error('Profile unavailable')
  const row = result.data
  // During rollout, old rows only carry the original generated-name convention.
  const customized = !/^Ranger_[a-f0-9]{13}$/.test(row.username) || row.avatar !== 'human'
  const profile = {
    ...row,
    profile_complete:
      (row.profile_complete ?? customized) &&
      /^[A-Za-z0-9_]{3,20}$/.test(row.username) &&
      avatars.includes(row.avatar),
  }
  const provider = user.app_metadata.provider
  return {
    profile,
    provider: provider === 'google' ? 'Google' : provider === 'email' ? 'Email' : 'Supabase',
  }
}

export function useIdentity(enabled = true) {
  const [session, setSession] = useState<Session | null>()
  const [identity, setIdentity] = useState<{ profile: Profile; provider: string }>()
  const [failed, setFailed] = useState(false)
  const [revision, refresh] = useState(0)
  const retry = () => refresh((n) => n + 1)
  useEffect(() => {
    if (!client || !enabled) return
    const { data } = client.auth.onAuthStateChange((_event, value) => setSession(value))
    const bus = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(channel) : null
    if (bus) bus.onmessage = retry
    window.addEventListener('online', retry)
    return () => {
      data.subscription.unsubscribe()
      bus?.close()
      window.removeEventListener('online', retry)
    }
  }, [enabled])
  useEffect(() => {
    let current = true
    setFailed(false)
    if (!session) {
      setIdentity(undefined)
      return
    }
    readIdentity(session)
      .then((value) => {
        if (current) setIdentity(value)
      })
      .catch(() => {
        if (current) {
          setIdentity(undefined)
          setFailed(true)
        }
      })
    return () => {
      current = false
    }
  }, [session, revision])
  return {
    session,
    identity: session && identity?.profile.account_id === session.user.id ? identity : undefined,
    failed,
    retry,
  }
}

export async function logout() {
  const { error } = await client!.auth.signOut({ scope: 'local' })
  if (error) throw error
}
