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
export const profileKey = (key: string) => (sandbox ? 'sandbox.' + key : key)

export function switchMode() {
  try {
    sessionStorage.setItem(modeKey, sandbox ? 'adventure' : 'sandbox')
    location.reload()
  } catch {
    window.alert('Enable browser storage to switch modes.')
  }
}
