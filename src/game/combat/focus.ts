import { Vector3, type Camera } from 'three'
import { STEP } from '../../config/game.ts'
import { clamp } from '../../utils/math.ts'
import type { GameInput } from '../core/input'
import { species } from '../creatures/registry.ts'
import type { Agent, Position } from '../creatures/wildlifeAI.ts'
import { notify, type Motion } from '../player/form.ts'
import { costs, flight } from '../player/tuning.ts'
import { eaglePoints, flightEnergy, type Vitals } from '../resources/model.ts'
import {
  homingStrike,
  begin,
  health,
  sanctuary,
  type Clear,
  type Fighter,
  type Wild,
} from './model.ts'

type Phase = 'Normal' | 'Focus' | 'Locked' | 'Homing' | 'Strike' | 'Recovery'
const heading = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
const bearing = (p: Position, t: Position, m: Motion) =>
  heading(Math.atan2(p.x - t.x, p.z - t.z) - m.facing)
const horizontal = (p: Position, t: Position) => Math.hypot(t.x - p.x, t.z - p.z)

// Positive solution of |relativePosition + velocity * time| = speed * time.
export function intercept(pos: Position, target: Position, velocity: Position, speed: number) {
  const x = target.x - pos.x,
    y = target.y - pos.y,
    z = target.z - pos.z
  const a = speed * speed - velocity.x ** 2 - velocity.y ** 2 - velocity.z ** 2
  const b = x * velocity.x + y * velocity.y + z * velocity.z
  const t = a > 0 ? Math.min(1.5, (b + Math.sqrt(b * b + a * (x * x + y * y + z * z))) / a) : 0
  return {
    x: target.x + velocity.x * t,
    y: target.y + velocity.y * t,
    z: target.z + velocity.z * t,
  }
}

export function createFocus(residents: Map<Agent, Wild>, player: Fighter, training = () => false) {
  const protectedTarget = (p: Position) => !training() && sanctuary(p)
  let candidate: Agent | undefined, locked: Agent | undefined
  let phase: Phase = 'Normal',
    altitude = 0,
    elapsed = 0,
    nearest = Infinity,
    lastGain = 0,
    blocked = 0,
    detour = 0,
    side = 0
  let diving = false
  const point = new Vector3(),
    eye = new Vector3()

  function releaseStrike() {
    if (phase === 'Strike' && player.move === homingStrike) player.move = undefined
  }
  function cancel(input: GameInput) {
    releaseStrike()
    locked = candidate = undefined
    phase = 'Normal'
    input.cancelFocus()
  }
  function recover(input: GameInput, m: Motion, reason?: string) {
    releaseStrike()
    locked = candidate = undefined
    phase = 'Recovery'
    elapsed = 0
    if (reason) notify(m, reason)
    input.assist = {
      recovery: true,
      steer: 0,
      speed: training()
        ? 3
        : clamp(Math.hypot(m.speed, m.vertical), flight.pursuit, flight.attackDive),
      vertical: flight.climb,
    }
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
    if (phase === 'Normal' && !request) return
    if (!allowed || m.impactTime || (phase !== 'Normal' && !input.focus)) return cancel(input)
    if (phase === 'Normal' || phase === 'Focus') {
      if (input.pressed.has('KeyZ')) return cancel(input)
      if (
        player.move ||
        player.cooldown ||
        player.reaction ||
        v.exhausted ||
        eaglePoints(v) < costs.homing
      ) {
        notify(m, player.cooldown || player.move ? 'Recovering' : 'Low stamina')
        return cancel(input)
      }
      if (phase === 'Normal') {
        candidate = undefined
        input.focus = true
        phase = 'Focus'
        return
      }
      if (!request) return
      const target = candidate && residents.get(candidate)
      if (
        !candidate ||
        !target?.hp ||
        !target.view ||
        protectedTarget(target.view) ||
        !clear(pos, target.view)
      )
        return notify(m, 'Aim at visible wildlife')
      locked = candidate
      altitude = m.altitude
      diving = pos.y - target.view.y > Math.max(2, horizontal(pos, target.view) * 0.24)
      nearest = Infinity
      lastGain = elapsed = blocked = detour = side = 0
      phase = 'Locked'
      flightEnergy(v, costs.homing)
      player.hit = false
      input.assist = {
        steer: 0,
        vertical: 0,
        speed: diving ? flight.attackDive : flight.pursuit,
        recovery: false,
      }
      return
    }
    elapsed += STEP
    if (phase === 'Locked') phase = 'Homing'
    if (phase === 'Strike' && player.hit) recover(input, m)
    if (phase === 'Recovery') {
      // Brake the climb before crossing the recorded AGL goal. Keep the normal
      // sweep and world ceiling authoritative even when rising terrain intervenes.
      const gap = Math.max(1.2, altitude * 0.5) - m.altitude
      if ((gap <= 0 && Math.abs(m.vertical) < 0.8) || elapsed > 5 + altitude / flight.climb) {
        cancel(input)
        return
      }
      input.assist = {
        recovery: true,
        steer: 0,
        speed: training()
          ? 3
          : clamp(Math.hypot(m.speed, m.vertical), flight.pursuit, flight.attackDive),
        vertical: clamp(gap * 4 + 0.35, 0, 25),
      }
      return
    }
    const w = locked && residents.get(locked)
    const target = w?.view
    if (
      !locked ||
      !target ||
      !w.hp ||
      protectedTarget(target) ||
      elapsed > 12 ||
      horizontal(pos, target) > 110 ||
      player.reaction
    ) {
      return recover(input, m, 'Hunt ended')
    }
    const range = horizontal(pos, target)
    const height = pos.y - target.y
    if (height > Math.max(3, range * 0.3)) diving = true
    const speed = diving ? flight.attackDive : flight.pursuit
    const aim = intercept(pos, target, w.velocity, speed)
    const angle = bearing(pos, aim, m)
    let steer = clamp(angle * 2.4, -1, 1)
    const y = aim.y + 0.62 - pos.y
    const horizontalAim = horizontal(pos, aim)
    let vertical = (speed * y) / Math.max(1, Math.hypot(horizontalAim, y))
    // Start pitching as soon as possible on steep climbs or dives.
    // Lead a steep descent into the pull-out arc. The motor limits descent
    // to the speed it can safely arrest before reaching the surface.
    const pitchGain = diving && vertical < 0 ? 1.3 : 1.09
    vertical = clamp(vertical * pitchGain, -speed * 0.93, speed * 0.93)

    const visible = clear(pos, target)
    blocked = visible ? 0 : blocked + STEP
    if (blocked > 3) {
      return recover(input, m, 'No safe approach')
    }
    // Probe the near path, not just the remote target. Hold the same side
    // through a short detour so nearby trees cannot flip the steering each tick.
    const ahead = (turn: number) => {
      const d = Math.min(range, Math.max(2.2, m.speed * 0.24))
      return clear(pos, {
        x: pos.x - Math.sin(m.facing + turn) * d,
        y: pos.y + Math.max(-0.35, (vertical * d) / Math.max(m.speed, 12)),
        z: pos.z - Math.cos(m.facing + turn) * d,
      })
    }
    detour = Math.max(0, detour - STEP)
    if (!detour && range > 1.8 && !ahead(0)) {
      side = ahead(0.85) ? 1 : ahead(-0.85) ? -1 : 0
      detour = 0.105
    }
    if (detour > 0) {
      steer = side
      vertical = 20
    } else if (!visible) vertical = m.altitude > 8 ? 6 : 18
    else if (Math.cos(angle) < 0.4) vertical = Math.max(vertical, m.altitude < 2 ? 3 : 0)
    input.assist = { steer, speed, vertical, recovery: false }

    const distance = Math.hypot(range, height)
    const close = visible && !detour && distance < 2.4 + speed * 0.115
    // A lock buys one pass. Evaluate after the preceding swept contact result,
    // allowing a small margin for moving prey and momentary steering corrections.
    if (distance < nearest - 0.25) {
      nearest = distance
      lastGain = elapsed
    }
    const passed = phase === 'Strike' && (!close || distance > nearest + 1.25)
    // A wide miss may never open the strike window. Bound circling even then.
    if (passed || (visible && !detour && elapsed - lastGain > 1.5))
      return recover(input, m, 'Missed · Pulling up')
    if (phase === 'Homing' && close && begin(player, homingStrike)) {
      phase = 'Strike'
      // Sustain the talon pose during the final pass. The regular swept
      // contact test and immunity guard still decide whether a hit occurs.
      player.elapsed = homingStrike.duration * homingStrike.window[0]
    }
    if (phase === 'Strike') player.elapsed = Math.min(player.elapsed, homingStrike.duration * 0.52)
  }
  function render(
    input: GameInput,
    camera: Camera,
    pos: Position,
    m: Motion,
    clear: Clear,
    reduced = false,
  ) {
    if (!input.focus) return
    const hud = document.getElementById('eagle-focus')
    if (!hud) return
    hud.hidden = false
    hud.classList.toggle('rush', !reduced && !!input.assist && Math.hypot(m.speed, m.vertical) > 32)
    const marker = hud.querySelector<HTMLElement>('.prey')!
    const hint = hud.querySelector('strong')!
    camera.updateMatrixWorld()
    // The combat cast adds body height at both endpoints. Start at the lens.
    eye.copy(camera.position)
    eye.y -= 0.38
    let best = training() ? 0.38 : 0.185
    candidate = undefined
    if (phase !== 'Recovery')
      for (const [agent, w] of residents) {
        const at = w.view
        if (!w.hp || !at || (locked && agent !== locked)) continue
        const g = {
          range: horizontal(pos, at),
          height: pos.y - at.y,
          forward: Math.cos(bearing(pos, at, m)),
        }
        if (
          !locked &&
          (Math.hypot(g.range, g.height) < 2 ||
            (g.forward < 0.55 && g.range > 5) ||
            protectedTarget(at))
        )
          continue
        point.set(at.x, at.y + 0.35, at.z).project(camera)
        if (locked && (!clear(eye, at) || Math.abs(point.x) > 1 || Math.abs(point.y) > 1)) continue
        if (point.z < -1 || point.z > 1) continue
        const score = Math.hypot((point.x * innerWidth) / innerHeight, point.y)
        const d = Math.hypot(g.range, g.height)
        if (!locked && (score >= best || d > 105 || !clear(pos, at) || !clear(eye, at))) continue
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
    const text =
      phase === 'Recovery'
        ? 'Recovery · ' + Math.max(1.2, altitude * 0.5).toFixed(1) + ' m · Esc to cancel'
        : locked
          ? phase + ' · Esc to cancel'
          : candidate
            ? 'Right click to hunt · 15 stamina'
            : 'Aim at wildlife · Esc to cancel'
    if (hint.textContent !== text) hint.textContent = text
  }
  return {
    tick,
    cancel,
    render,
    get phase() {
      return phase
    },
    get altitude() {
      return altitude
    },
    get locked() {
      return locked
    },
  }
}
