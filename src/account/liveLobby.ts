import type { RealtimeChannel } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { LobbyWorld } from '../../shared/lobby'
import { client } from './client'

// Supabase reuses channels by topic until unsubscribe finishes. Serialize
// rapid close/reopen cycles so a new screen never inherits stale listeners.
const closing = new Map<string, Promise<unknown>>()
function subscribe(topic: string, open: () => RealtimeChannel) {
  let stopped = false
  let channel: ReturnType<typeof open> | undefined
  void Promise.resolve(closing.get(topic)).then(() => {
    if (!stopped) channel = open()
  })
  return () => {
    stopped = true
    if (!channel) return
    const done = client!.removeChannel(channel).finally(() => closing.delete(topic))
    closing.set(topic, done)
  }
}

// Realtime only invalidates the directory. Never merge a socket payload into
// membership, permissions or settings. A later read supersedes a slow one.
export function useDirectory(account: string) {
  const [worlds, setWorlds] = useState<LobbyWorld[]>()
  const [connected, connect] = useState(navigator.onLine)
  useEffect(() => {
    const change = () => {
      connect(navigator.onLine)
      if (!navigator.onLine) void client!.realtime.disconnect()
    }
    window.addEventListener('online', change)
    window.addEventListener('offline', change)
    return () => {
      window.removeEventListener('online', change)
      window.removeEventListener('offline', change)
    }
  }, [])
  const [live, setLive] = useState(false)
  const [failure, setFailure] = useState('')
  const request = useRef<AbortController | undefined>(undefined)
  const retry = useRef<number | undefined>(undefined)
  const active = useRef(false)
  const latest = useRef<Promise<void>>(Promise.resolve())
  const refresh = useCallback(function refresh() {
    return (latest.current = (async () => {
      if (!active.current) return
      window.clearTimeout(retry.current)
      request.current?.abort()
      const controller = new AbortController()
      request.current = controller
      const { data, error } = await client!
        .rpc('world_lobby', { op: 'list' })
        .abortSignal(controller.signal)
      if (controller.signal.aborted) return active.current ? latest.current : undefined
      if (error) {
        setFailure(
          error.message.includes('world_lobby')
            ? 'World service unavailable. Check the lobby migrations.'
            : 'Unable to sync worlds. Retrying…',
        )
        retry.current = window.setTimeout(refresh, 5000)
        return
      }
      setFailure('')
      setWorlds(data)
    })())
  }, [])
  useEffect(() => {
    setLive(false)
    if (!connected) return
    active.current = true
    let stopped = false
    let pending: number
    const changed = () => {
      if (stopped) return
      clearTimeout(pending)
      pending = window.setTimeout(refresh, 75)
    }
    const reconnect = () => {
      if (!document.hidden) changed()
    }

    void refresh()
    const topic = 'wm:inbox:' + account
    const close = subscribe(topic, () =>
      client!
        .channel(topic, { config: { private: true } })
        .on('broadcast', { event: 'changed' }, changed)
        .subscribe((status) => {
          if (stopped) return
          setLive(status === 'SUBSCRIBED')
          if (status === 'SUBSCRIBED') changed()
        }),
    )
    document.addEventListener('visibilitychange', reconnect)
    return () => {
      stopped = true
      active.current = false
      request.current?.abort()
      clearTimeout(retry.current)
      clearTimeout(pending)
      document.removeEventListener('visibilitychange', reconnect)
      close()
    }
  }, [account, refresh, connected])
  return {
    worlds,
    refresh,
    live: live && connected,
    failure: connected ? failure : 'Offline · waiting to reconnect',
  }
}

// Presence is advisory and only for the open world lobby. Multiple tabs
// collapse to one player. Rotation on departure retires the old channel.
export function useLobbyPresence(world?: LobbyWorld) {
  const key = world?.presenceKey,
    player = world?.playerId
  const [snapshot, set] = useState<{ key: string; players: Set<string> }>()
  useEffect(() => {
    set(undefined)
    if (!key || !player) return
    let stopped = false
    const topic = 'wm:presence:' + key
    const close = subscribe(topic, () => {
      const channel = client!.channel(topic, {
        config: { private: true, presence: { key: player } },
      })
      return channel
        .on('presence', { event: 'sync' }, () => {
          if (!stopped) set({ key, players: new Set(Object.keys(channel.presenceState())) })
        })
        .subscribe(async (status) => {
          if (stopped) return
          if (status !== 'SUBSCRIBED') {
            set(undefined)
            return
          }
          const result = await channel.track({ lobby: true })
          if (!stopped && result !== 'ok') set(undefined)
        })
    })
    return () => {
      stopped = true
      close()
    }
  }, [key, player])
  return snapshot?.key === key ? snapshot?.players : undefined
}
