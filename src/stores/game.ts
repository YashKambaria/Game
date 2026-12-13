import { create } from 'zustand'
import type { Quality } from '../config/game'

interface GameState {
  paused: boolean
  guide: boolean
  fps: boolean
  sensitivity: number
  quality: Quality
  level: number
  hp: number
  stamina: number
  energy: number
  xp: number
  set: (settings: Partial<Omit<GameState, 'set'>>) => void
}
export const useGame = create<GameState>((set) => ({
  paused: false,
  guide: true,
  fps: false,
  sensitivity: 1,
  quality: 'high',
  level: 1,
  hp: 100,
  stamina: 100,
  energy: 75,
  xp: 15,
  set,
}))
