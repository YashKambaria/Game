import type { Species } from '../creatures/registry'

export const maximum = { hp: 100, stamina: 100, energy: 100, satiety: 100, hydration: 100 }
// Continuous costs in points per second. Scent, howl and launch are one-time charges.
export const costs = {
  human: 3,
  rabbit: 7,
  wolf: 9,
  scent: 9,
  howl: 5,
  vision: 1.25,
  launch: 5,
  flight: 2.2,
  boost: 5.5,
  climb: 1.8,
  glide: 0,
  recover: 13,
  delay: 0.65,
  abilityDelay: 1.8,
  exhaustionDelay: 2,
  resumeFraction: 0.2,
}
export const survival = {
  satiety: 0.04,
  hydration: 0.06,
  low: 0.25,
  extraEffort: 0.5,
  recoveryPenalty: 0.65,
  starvation: 1,
  dehydration: 2,
  fireDamage: 12,
  fireRadius: 0.72,
  safeImpact: 13,
  impactScale: 6,
  restRadius: 4,
  checkpoint: { x: 0, z: 14 },
}
type Metabolism = {
  rate: number
  diet: 'omnivore' | 'herbivore' | 'carnivore'
  resistance: { heat: number; cold: number }
}
export const metabolism: Record<Species, Metabolism> = {
  human: { rate: 1, diet: 'omnivore', resistance: { heat: 0, cold: 0 } },
  rabbit: { rate: 1.15, diet: 'herbivore', resistance: { heat: 0, cold: 0 } },
  wolf: { rate: 1.1, diet: 'carnivore', resistance: { heat: 0, cold: 0 } },
  eagle: { rate: 0.95, diet: 'carnivore', resistance: { heat: 0, cold: 0 } },
}
export const environment = { satiety: 1, hydration: 1 }
