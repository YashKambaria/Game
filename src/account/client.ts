import { createClient } from '@supabase/supabase-js'
import { project } from '../../shared/account.ts'

function connect() {
  try {
    const settings = project(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    )
    return (
      settings &&
      createClient(settings.url, settings.key, {
        auth: {
          flowType: 'pkce',
          detectSessionInUrl: false,
          autoRefreshToken: true,
          persistSession: true,
          storageKey: 'wildmorph.auth.' + new URL(settings.url).host,
        },
      })
    )
  } catch {
    return null
  }
}

export const client = connect()
export const redirectTo = location.origin + '/account'
const query = new URLSearchParams(location.search)
const code = query.get('code')
const denied = query.has('error') || location.hash.includes('error=')
if (location.search || location.hash) history.replaceState(null, '', '/account')

// Consume a one-time PKCE code only once, including across component remounts.
export const callback = (async () => {
  if (denied) return 'Sign-in was cancelled or expired. Please try again.'
  if (client && code) {
    try {
      const { error } = await client.auth.exchangeCodeForSession(code)
      if (error) throw error
    } catch {
      return 'Link expired or opened in another browser. Sign in again in the original browser.'
    }
  }
  return ''
})()
