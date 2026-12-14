import type { Species } from '../creatures/registry'
import { costs, maximum, metabolism, environment, survival as cfg } from './config.ts'

export function fullVitals() {
  const { hp, stamina, satiety, hydration } = maximum
  return { hp, stamina, satiety, hydration, delay: 0, exhausted: false }
}
export type Vitals = ReturnType<typeof fullVitals>
function shortage(v: Vitals) {
  return Math.max(
    0,
    1 - Math.min(v.satiety / maximum.satiety, v.hydration / maximum.hydration) / cfg.low,
  )
}
export function price(v: Vitals, base: number) {
  return base * (1 + cfg.extraEffort * shortage(v))
}
export function exert(v: Vitals, base: number, delay = costs.delay) {
  if (base <= 0) return
  v.stamina = Math.max(0, v.stamina - price(v, base))
  if (!v.stamina) v.exhausted = true
  v.delay = Math.max(v.delay, v.exhausted ? costs.exhaustionDelay : delay)
}
export function recover(v: Vitals, dt: number) {
  const time = Math.max(0, dt - v.delay)
  v.delay = Math.max(0, v.delay - dt)
  if (!v.delay)
    v.stamina = Math.min(
      maximum.stamina,
      v.stamina + costs.recover * (1 - cfg.recoveryPenalty * shortage(v)) * time,
    )
  if (v.stamina >= costs.resumeFraction * maximum.stamina) v.exhausted = false
}
export function impact(v: Vitals, downSpeed: number) {
  const damage = Math.max(0, downSpeed - cfg.safeImpact) * cfg.impactScale
  v.hp = Math.max(0, v.hp - damage)
  return damage
}
export function consume(
  v: Vitals,
  form: Species,
  speed: number,
  burning: boolean,
  dt: number,
  scale = environment,
) {
  const activity = metabolism[form].rate * (1 + Math.min(1.5, speed / 8))
  v.satiety = Math.max(0, v.satiety - dt * cfg.satiety * activity * scale.satiety)
  v.hydration = Math.max(0, v.hydration - dt * cfg.hydration * activity * scale.hydration)
  const damage =
    (v.satiety ? 0 : cfg.starvation) +
    (v.hydration ? 0 : cfg.dehydration) +
    (burning ? cfg.fireDamage : 0)
  v.hp = Math.max(0, v.hp - damage * dt)
}
export function warning(v: Vitals) {
  const labels = []
  if (v.hp <= maximum.hp * cfg.low) labels.push('Low health')
  if (v.exhausted) labels.push('Exhausted')
  if (v.satiety <= maximum.satiety * cfg.low) labels.push(v.satiety ? 'Hungry' : 'Starving')
  if (v.hydration <= maximum.hydration * cfg.low)
    labels.push(v.hydration ? 'Thirsty' : 'Dehydrated')
  return labels.join(' · ')
}
