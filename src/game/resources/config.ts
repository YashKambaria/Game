export const maximum = { hp: 100, stamina: 100, oxygen: 100, satiety: 100, hydration: 100 }
export const wolfCapacity = 200
export const eagleCapacity = 250
// Continuous costs in points per second. Scent, howl and launch are one-time charges.
export const costs = {
  human: 3,
  rabbit: 7,
  wolf: 2.5,
  scent: 9,
  howl: 5,
  vision: 1.25,
  launch: 5,
  flight: 0.8,
  boost: 1.5,
  climb: 2,
  glideRecovery: 3,
  homing: 15,
  recover: 13,
  wolfRecovery: 15,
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
