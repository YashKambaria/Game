import { create } from 'zustand'
import type { Quality } from '../config/game'
import type { Species } from '../game/creatures/registry'
import { rules, type Cue, type Identity } from '../game/transformations/engine'

interface GameState extends Identity {
  mini: 'off' | 'small' | 'large'
  mapOpen: boolean
  paused: boolean
  guide: boolean
  fps: boolean
  sensitivity: number
  quality: Quality
  hp: number
  resources: { stamina: number }
  xp: number
  choosing: boolean
  reduced: boolean
  sounds: boolean
  notice?: { event: Cue; id: Species; sequence: number }
  requestForm?: (id: Species) => void
  set: (settings: Partial<Omit<GameState, 'set'>>) => void
}
export const useGame = create<GameState>((set) => ({
  mini: 'small',
  mapOpen: false,
  paused: false,
  guide: true,
  fps: false,
  sensitivity: 1,
  quality: 'high',
  level: 1,
  hp: 100,
  resources: { stamina: 100 },
  energy: rules.maximum,
  xp: 15,
  form: 'human',
  unlocked: ['human'],
  discoveredCreatures: [],
  trials: [],
  unlockAll: false,
  choosing: false,
  reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  sounds: false,
  set,
}))
