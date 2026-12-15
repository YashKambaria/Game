import { Vector3, type Camera } from 'three'
import { STEP } from '../../config/game.ts'
import { clamp } from '../../utils/math.ts'
import type { GameInput } from '../core/input'
import { species } from '../creatures/registry.ts'
import type { Agent, Position } from '../creatures/wildlifeAI.ts'
import { notify, type Motion } from '../player/form.ts'
import { flight } from '../player/tuning.ts'
import { price, type Vitals } from '../resources/model.ts'
import { attacks, begin, health, sanctuary, type Clear, type Fighter, type Wild } from './model.ts'

const manual = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyG',
  'KeyL',
  'KeyC',
  'Space',
  'ControlLeft',
  'ControlRight',
  'ShiftLeft',
  'ShiftRight',
]
function intercept(pos: Position, target: Position, m: Motion) {
  const dx = target.x - pos.x,
    dz = target.z - pos.z
  const range = Math.hypot(dx, dz)
  const angle = Math.atan2(-dx, -dz) - m.facing
  const height = pos.y - target.y
  // Keep enough clearance to stop descending with normal lift after releasing control.
  const clearance = Math.max(0, Math.min(m.altitude, height) - 0.85)
  const sink = Math.min(
    flight.maxDescent,
    Math.sqrt(2 * flight.verticalAcceleration * clearance),
    (Math.max(0, height - 1.1) * Math.max(10, m.speed)) / Math.max(1, range - 2.1),
  )
  return { range, height, forward: Math.cos(angle), steer: clamp(Math.sin(angle) * 4, -1, 1), sink }
}

export function createFocus(residents: Map<Agent, Wild>, player: Fighter) {
  let candidate: Agent | undefined,
    locked: Agent | undefined,
    elapsed = 0,
    striking = false
  const point = new Vector3()
  const eye = new Vector3()
  function cancel(input: GameInput) {
    if (striking && player.move === attacks.dive && !player.hit) player.move = undefined
    locked = candidate = undefined
    striking = false
    input.cancelFocus()
  }
  function tick(
    input: GameInput,
    m: Motion,
    pos: Position,
    v: Vitals,
    allowed: boolean,
    clear: Clear,
  ) {
    const request = input.pressed.has('Focus')
    if (!input.focus && !locked && !request) return
    const stop = (reason?: string) => {
      cancel(input)
      if (reason) notify(m, reason)
    }
    if (request && allowed && !input.focus && manual.some((key) => input.keys.has(key)))
      return stop('Release flight controls to aim')
    if (
      !allowed ||
      (!input.focus && locked) ||
      manual.some((key) => input.keys.has(key) || input.pressed.has(key)) ||
      input.pressed.has('KeyZ')
    )
      return stop()
    if (striking && player.hit) return stop()
    if (player.reaction) return stop('Dive interrupted')
    if (v.exhausted || (!striking && v.stamina < price(v, attacks.dive.cost)))
      return stop('Low stamina')
    if (!locked && (player.move || player.cooldown)) return stop('Recovering')
    if (!input.focus) {
      candidate = undefined
      input.focus = true
      return
    }
    if (!locked && request) {
      if (!candidate) return notify(m, 'Aim at visible wildlife')
      locked = candidate
      elapsed = 0
    } else if (locked && !input.assist) return stop('Dive interrupted')
    if (!locked) return
    const w = residents.get(locked)
    const target = w?.view
    if (!target || !w.hp || sanctuary(target) || !clear(pos, target)) return stop('Target lost')
    elapsed += STEP
    const g = intercept(pos, target, m)
    // Lead a running animal briefly. Only the actual pose can receive damage.
    const prey = locked.a
    const lead = Math.min(0.14, g.range / Math.max(8, m.speed)) * prey.speed
    const aim = intercept(
      pos,
      {
        x: target.x - Math.sin(prey.yaw) * lead,
        y: target.y,
        z: target.z - Math.cos(prey.yaw) * lead,
      },
      m,
    )
    if (
      elapsed > 4 ||
      g.range > 60 ||
      g.forward < 0.12 ||
      g.height < -0.4 ||
      m.altitude < 0.55 ||
      (striking && !player.move)
    )
      return stop('Dive missed')
    input.assist = { steer: aim.steer, sink: g.sink }
    if (!striking && m.flight === 'diving' && g.range <= 1.5 + m.speed * 0.23) {
      if (!begin(player, attacks.dive, v)) return stop('Dive unavailable')
      striking = true
    }
  }

  function render(input: GameInput, camera: Camera, pos: Position, m: Motion, clear: Clear) {
    if (!input.focus) return
    const hud = document.getElementById('eagle-focus')
    if (!hud) return
    hud.hidden = false
    const marker = hud.querySelector<HTMLElement>('.prey')!
    const hint = hud.querySelector('strong')!
    camera.updateMatrixWorld()
    // The combat cast adds body height at both endpoints. Start at the lens.
    eye.copy(camera.position)
    eye.y -= 0.38
    let best = 0.185
    candidate = undefined
    for (const [agent, w] of residents) {
      const at = w.view
      if (!w.hp || !at || (locked && agent !== locked)) continue
      const g = intercept(pos, at, m)
      if (
        !locked &&
        (g.range < 3 ||
          g.forward < 0.55 ||
          g.height < 0.7 ||
          g.height > g.range + 2 ||
          sanctuary(at))
      )
        continue
      point.set(at.x, at.y + 0.35, at.z).project(camera)
      if (locked && !clear(eye, at)) {
        cancel(input)
        notify(m, 'Target obscured')
        return
      }
      if (point.z < -1 || point.z > 1) continue
      const score = Math.hypot((point.x * innerWidth) / innerHeight, point.y)
      const d = Math.hypot(g.range, g.height)
      if (!locked && (score >= best || d > 55 || !clear(pos, at) || !clear(eye, at)))
        continue
      best = score
      candidate = agent
      marker.style.left = 50 + point.x * 50 + '%'
      marker.style.top = 50 - point.y * 50 + '%'
      const label =
        species[agent.n.kind].name +
        ' · ' +
        w.hp +
        '/' +
        health[agent.n.kind] +
        ' HP · ' +
        Math.round(d) +
        ' m'
      if (marker.firstElementChild!.textContent !== label)
        marker.firstElementChild!.textContent = label
    }
    marker.hidden = !candidate
    const text = locked
      ? 'Diving · Steer to cancel'
      : candidate
        ? 'Right click to dive · Esc to cancel'
        : 'Aim at wildlife · Esc to cancel'
    if (hint.textContent !== text) hint.textContent = text
  }
  return {
    tick,
    render,
    get locked() {
      return locked
    },
  }
}
