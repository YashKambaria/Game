import { useEffect, useState } from 'react'
import { client } from './client'

type Result = 'available' | 'taken' | 'error'
export const labels = {
  invalid: 'Use 3–20 letters, numbers or underscores.',
  checking: 'Checking availability…',
  taken: 'Already taken. Try a different username.',
  available: 'Username available',
  current: 'Your current username',
  error: 'Could not check availability. Check your connection.',
}
export function useUsername(name: string, saved: string) {
  const [checked, setChecked] = useState<{ name: string; result: Result }>()
  const result = checked?.name === name ? checked.result : undefined
  const setResult = (result: Result) => setChecked({ name, result })
  const [revision, reset] = useState(0)
  const valid = /^[A-Za-z0-9_]{3,20}$/.test(name)
  const unchanged = name === saved
  const state = !valid ? 'invalid' : unchanged ? 'current' : (result ?? 'checking')
  function retry() {
    setChecked(undefined)
    reset((n) => n + 1)
  }
  useEffect(() => {
    if (!valid || unchanged) return
    const request = new AbortController()
    const timeout = setTimeout(() => {
      request.abort()
      setResult('error')
    }, 8500)
    const timer = setTimeout(async () => {
      try {
        const { data, error } = await client!
          .rpc('username_available', { candidate: name })
          .abortSignal(request.signal)
        if (!request.signal.aborted)
          setResult(error || typeof data !== 'boolean' ? 'error' : data ? 'available' : 'taken')
      } catch {
        if (!request.signal.aborted) setResult('error')
      } finally {
        clearTimeout(timeout)
      }
    }, 350)
    return () => {
      clearTimeout(timer)
      clearTimeout(timeout)
      request.abort()
    }
  }, [valid, unchanged, name, revision])
  return {
    state,
    retry,
    canSave: state === 'current' || state === 'available',
    taken: () => setResult('taken'),
  } as const
}
