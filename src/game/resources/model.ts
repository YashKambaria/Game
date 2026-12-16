import { thermal } from './exposure.ts'
import { species, type Species } from '../creatures/registry.ts'
import { costs, eagleCapacity, wolfCapacity, maximum, survival as cfg } from './config.ts'

export function fullVitals() {
  const { hp, stamina, oxygen, satiety, hydration } = maximum
  return { hp, stamina, oxygen, satiety, hydration, delay: 0, exhausted: false, heat: 0, cold: 0 }
}
export type Vitals = ReturnType<typeof fullVitals>
// Persist one fraction on the original 0–100 scale. Exchange points only at the boundaries.
export const wolfUnits = (points: number) => (points * maximum.stamina) / wolfCapacity
export const wolfPoints = (v: Vitals) => (v.stamina * wolfCapacity) / maximum.stamina
export const eagleUnits = (points: number) => (points * maximum.stamina) / eagleCapacity
export const eaglePoints = (v: Vitals) => (v.stamina * eagleCapacity) / maximum.stamina

export function flightEnergy(v: Vitals, points: number) {
  v.stamina = Math.min(maximum.stamina, Math.max(0, v.stamina - eagleUnits(points)))
  if (!v.stamina) v.exhausted = true
  if (v.stamina >= costs.resumeFraction * maximum.stamina) v.exhausted = false
  if (points > 0) v.delay = Math.max(v.delay, v.exhausted ? costs.exhaustionDelay : costs.delay)
}
function shortage(v: Vitals) {
  return Math.max(
    0,
    1 - Math.min(v.satiety / maximum.satiety, v.hydration / maximum.hydration) / cfg.low,
  )
}
export function price(v: Vitals, base: number) {
  return (
    base * (1 + cfg.extraEffort * shortage(v)) * (1 + thermal.effort * Math.max(v.heat, v.cold))
  )
}
export function exert(v: Vitals, base: number, delay = costs.delay) {
  if (base <= 0) return
  // Repeated fractional ticks can leave a few trillionths at exhaustion.
  const remaining = v.stamina - price(v, base)
  v.stamina = remaining < 1e-9 ? 0 : remaining
  if (!v.stamina) v.exhausted = true
  v.delay = Math.max(v.delay, v.exhausted ? costs.exhaustionDelay : delay)
}
export const baseRecovery = (form: string) => (form === 'wolf' ? costs.wolfRecovery : costs.recover)
export function recoveryRate(v: Vitals, form = 'human') {
  return (
    baseRecovery(form) *
    (1 - cfg.recoveryPenalty * shortage(v)) *
    (1 - thermal.recovery * Math.max(v.heat, v.cold))
  )
}
export function recover(v: Vitals, dt: number, form = 'human') {
  const time = Math.max(0, dt - v.delay)
  v.delay = Math.max(0, v.delay - dt)
  if (!v.delay) {
    const rate = recoveryRate(v, form)
    const units = form === 'wolf' ? wolfUnits(rate) : form === 'eagle' ? eagleUnits(rate) : rate
    v.stamina = Math.min(maximum.stamina, v.stamina + units * time)
  }
  if (v.stamina >= costs.resumeFraction * maximum.stamina) v.exhausted = false
}
export function impact(v: Vitals, downSpeed: number) {
  const damage = Math.max(0, downSpeed - cfg.safeImpact) * cfg.impactScale
  v.hp = Math.max(0, v.hp - damage)
  return damage
}
export function rates(v: Vitals, form: Species, speed: number) {
  const profile = species[form].adaptation
  const activity = 1 + Math.min(1.5, speed / 8)
  const food = 1 + thermal.food * v.cold,
    water = 1 + thermal.water * v.heat
  return {
    food,
    water,
    satiety: (cfg.satiety * activity * food) / profile.metabolicEfficiency,
    hydration: (cfg.hydration * activity * water) / profile.hydrationEfficiency,
  }
}
export function consume(v: Vitals, form: Species, speed: number, burning: boolean, dt: number) {
  const rate = rates(v, form, speed)
  v.satiety = Math.max(0, v.satiety - dt * rate.satiety)
  v.hydration = Math.max(0, v.hydration - dt * rate.hydration)
  const damage =
    (v.satiety ? 0 : cfg.starvation) +
    (v.hydration ? 0 : cfg.dehydration) +
    (burning ? cfg.fireDamage : 0)
  v.hp = Math.max(0, v.hp - damage * dt)
}
export function warning(v: Vitals) {
  const labels = []
  if (!v.oxygen) labels.push('Drowning · Surface now')
  else if (v.oxygen <= 25) labels.push('Low oxygen · Seek shallow water')
  if (v.hp <= maximum.hp * cfg.low) labels.push('Low health')
  if (v.exhausted) labels.push('Exhausted')
  if (v.satiety <= maximum.satiety * cfg.low) labels.push(v.satiety ? 'Hungry' : 'Starving')
  if (v.hydration <= maximum.hydration * cfg.low)
    labels.push(v.hydration ? 'Thirsty' : 'Dehydrated')
  return labels.join(' · ')
}
