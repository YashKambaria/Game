import { client } from './client'
const query = new URLSearchParams(location.search)
const code = query.get('code')
const denied = query.has('error') || location.hash.includes('error=')
if (location.search || (location.hash && location.hash !== '#avatar'))
  history.replaceState(null, '', '/account')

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
