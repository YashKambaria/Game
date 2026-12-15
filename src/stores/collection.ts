import { create } from 'zustand'
import { preferences, wheelKey, type Preferences } from '../game/transformations/wheel'

function load() {
  try {
    return preferences(localStorage.getItem(wheelKey))
  } catch {
    return preferences()
  }
}
export const useCollection = create<Preferences & { focus: number }>(() => ({
  ...load(),
  focus: -1,
}))

export function customize(change: Partial<Preferences>) {
  useCollection.setState(change)
  const { slots, portrait, hints } = useCollection.getState()
  try {
    localStorage.setItem(wheelKey, JSON.stringify({ version: 1, slots, portrait, hints }))
  } catch {
    // Keep playing with session preferences when browser storage is unavailable.
  }
}
