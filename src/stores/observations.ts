import { create } from 'zustand'
import type { Agent } from '../game/creatures/wildlifeAI'
import { species } from '../game/creatures/registry'
import { pose } from '../game/world/navigation/pose'
import { dispatch, previewing } from './quests'
import { useTrial } from './trials'
import { award, journal } from './game'

export const useObservation = create<{ candidate?: Agent; note?: string }>(() => ({}))
export function observeAnimal() {
  const { candidate } = useObservation.getState()
  const feedback = (note: string) => useObservation.setState({ note })
  if (
    previewing() ||
    (import.meta.env.DEV && pose.relocated) ||
    useTrial.getState().phase === 'running'
  )
    return feedback('Observations paused during testing or trials')
  if (!candidate || candidate.a.state === 'hide') return feedback('Look toward a nearby animal')
  const id = candidate.n.kind
  const state = candidate.a.state
  journal.observations ??= {}
  const notes = (journal.observations[id] ??= [])
  if (!notes.includes(state)) {
    notes.push(state)
    award([{ kind: 'wildlife', id }], species[id].name + ' observed')
  }
  dispatch({ kind: 'observe', species: id })
  feedback(species[id].name + ' · ' + state + ' · Saved in J')
}
