import type { Animator } from '../creatures/animation'
import type { CreatureDefinition } from '../creatures/registry'
import type { Motion } from './form'
import { afloat } from './swimming.ts'
import { airborne } from './flight.ts'

export function pose(form: CreatureDefinition, m: Motion) {
  if (afloat(m)) {
    if (!m.paddling) return 'idle'
    if (form.category === 'hopping') return 'hop'
    if (form.category === 'flying') return 'flap'
    return 'walk'
  }
  if (m.flight === 'takeoff') return 'takeoff'
  if (m.flight === 'approach') return m.speed > 5 || m.vertical < -3 ? 'glide' : 'flap'
  if (m.flight === 'diving') return 'dive'
  if (airborne(m)) {
    if (Math.abs(m.bank) > 0.17) return m.bank > 0 ? 'bankLeft' : 'bankRight'
    return m.flight === 'gliding' ? 'glide' : 'flap'
  }
  if (!m.grounded && form.clips.fall)
    return m.vertical > 0 ? (form.clips.highJump ? 'highJump' : 'jump') : 'fall'
  if (m.landing > 0 && form.clips.land) return 'land'
  if (m.actionTime > 0) return m.action
  if (m.flight === 'perched') return 'perch'
  if (m.crouch && m.speed < 0.1) return 'crouch'
  if (form.category === 'hopping' && m.idle % 4.6 > 3.4) return 'earTwitch'
  return form.ground.gaits.find(([threshold]) => m.speed > threshold)?.[1] ?? 'idle'
}

export function animate(form: CreatureDefinition, animator: Animator, m: Motion, dt: number) {
  const key = pose(form, m)
  animator.play(key, {
    fade: key === 'land' ? 0.065 : 0.14,
    force: true,
    next: null,
    sync: !!form.stride[key] && !!form.stride[animator.state],
  })
  if (afloat(m)) animator.current.setEffectiveTimeScale(m.paddling ? 0.7 + m.speed * 0.13 : 1)
  else if (form.stride[key]) animator.matchSpeed(m.speed)
  else if (key === 'flap')
    animator.current.setEffectiveTimeScale(0.83 + m.speed * 0.025 + Math.max(m.vertical, 0) * 0.04)
  else if (key === 'land' && form.category === 'flying')
    animator.current.setEffectiveTimeScale(1.85)
  else if (key === 'takeoff') animator.current.setEffectiveTimeScale(1.13)
  animator.update(dt)
}
