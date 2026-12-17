// Freeze the profile for this page. In particular, pagehide must flush the
// outgoing profile even after the next mode has been selected.
const modeKey = 'wildmorph.mode.v1'
function currentMode() {
  try {
    return typeof window !== 'undefined' && sessionStorage.getItem(modeKey) === 'sandbox'
  } catch {
    return false
  }
}
export const sandbox = currentMode()
export const testing = import.meta.env?.DEV || sandbox
export const modeName = sandbox ? 'Sandbox' : 'Adventure'
// Guest keys retain the original wire format. The immutable namespace also
// covers journals, exploration, legacy imports, supplies and late pagehide saves.
let prefix: string | undefined
export function bindSaveOwner(accountId: string | null) {
  const next = accountId === null ? '' : 'wildmorph.account.' + accountId + '.'
  if (prefix !== undefined && prefix !== next) throw new Error('Save owner changed during play')
  prefix = next
}
export function profileKey(key: string) {
  // Standalone development tools and offline tests have no auth bootstrap.
  if (prefix === undefined) bindSaveOwner(null)
  return prefix + (sandbox ? 'sandbox.' + key : key)
}

export function switchMode() {
  try {
    sessionStorage.setItem(modeKey, sandbox ? 'adventure' : 'sandbox')
    location.reload()
  } catch {
    window.alert('Enable browser storage to switch modes.')
  }
}
