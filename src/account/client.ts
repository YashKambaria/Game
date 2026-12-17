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
