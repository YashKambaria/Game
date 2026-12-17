import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Profile } from '../../shared/account'
import { client } from './client'

const channel = 'wildmorph.profile-change'
export function notifyProfile() {
  if (typeof BroadcastChannel === 'undefined') return
  const bus = new BroadcastChannel(channel)
  bus.postMessage('reload')
  bus.close()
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
    async function read(token: string) {
      const {
        data: { user },
        error,
      } = await client!.auth.getUser(token)
      if (error || !user?.email_confirmed_at || user.is_anonymous) throw new Error()
      const result = await client!
        .from('profiles')
        .select('account_id,player_id,username,avatar')
        .eq('account_id', user.id)
        .single<Profile>()
      if (result.error) throw result.error
      const provider = user.app_metadata.provider
      if (current)
        setIdentity({
          profile: result.data,
          provider: provider === 'google' ? 'Google' : provider === 'email' ? 'Email' : 'Supabase',
        })
    }
    read(session.access_token).catch(() => {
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
