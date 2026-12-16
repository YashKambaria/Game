import { wolfUnits, price, exert, type Vitals } from '../resources/model.ts'
import { bindings, costs, tracking } from './tuning.ts'
import { notify, type Motion, type MovementInput } from './form.ts'

export function wolfAbilities(m: Motion, input: MovementInput, resources: Vitals) {
  const spend = (points: number) => {
    const base = wolfUnits(points)
    if (resources.exhausted || resources.stamina < price(resources, base)) {
      notify(m, 'Rest to restore stamina')
      return false
    }
    exert(resources, base, costs.abilityDelay)
    return true
  }
  if (input.pressed.has(bindings.vision)) {
    m.vision = !m.vision && !resources.exhausted && resources.stamina > 0
    notify(m, m.vision ? 'Night vision on' : 'Night vision off')
  }
  if (!m.grounded) return
  if (input.pressed.has(bindings.scent) && m.scentCooldown === 0 && spend(costs.scent)) {
    m.scent = tracking.duration
    m.scentCooldown = tracking.cooldown
    m.action = 'sniff'
    m.actionTime = 2
    notify(m, 'Follow the amber or turquoise trail')
  }
  if (input.pressed.has(bindings.howl) && m.howlCooldown === 0 && spend(costs.howl)) {
    m.howlCooldown = tracking.howlCooldown
    m.action = 'howl'
    m.actionTime = 2.96
  }
}

export function timers(m: Motion, dt: number) {
  m.scent = Math.max(0, m.scent - dt)
  m.scentCooldown = Math.max(0, m.scentCooldown - dt)
  m.howlCooldown = Math.max(0, m.howlCooldown - dt)
  m.noticeTime = Math.max(0, m.noticeTime - dt)
  m.actionTime = Math.max(0, m.actionTime - dt)
  m.landing = Math.max(0, m.landing - dt)
}
