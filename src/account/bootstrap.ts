import { client } from './client'
import { readIdentity } from './identity'
import { bindSaveOwner } from '../game/core/mode'

// A game document owns one set of stores for its entire lifetime. Never switch
// their storage underneath queued writes, even while chunks are loading.
export async function prepareGame() {
  if (!client) {
    bindSaveOwner(null)
    return true
  }
  let owner: string | null | undefined
  let leaving = false
  function restart() {
    if (leaving) return
    leaving = true
    document.documentElement.style.visibility = 'hidden'
    location.reload()
  }
  client.auth.onAuthStateChange((_event, session) => {
    const next = session?.user.id ?? null
    if (owner !== undefined && owner !== next) restart()
    owner = next
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) restart()
  })
  const { data, error } = await client.auth.getSession()
  if (error) throw error
  const session = data.session
  const expected = session?.user.id ?? null
  if (owner !== undefined && owner !== expected) {
    restart()
    return false
  }
  owner = expected
  if (session) {
    const { profile } = await readIdentity(session)
    if (leaving) return false
    if (!profile.profile_complete) {
      location.replace('/account')
      return false
    }
    bindSaveOwner(profile.account_id)
  } else bindSaveOwner(null)
  return !leaving
}
