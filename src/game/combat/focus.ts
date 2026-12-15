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

export function createFocus(residents: Map<Agent, Wild>, player: Fighter) {
  let candidate: Agent | undefined, locked: Agent | undefined
  let phase: Phase = 'Normal',
    altitude = 0,
    elapsed = 0,
    blocked = 0,
    detour = 0,
    side = 0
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
  function recover(m: Motion, reason?: string) {
    releaseStrike()
    locked = candidate = undefined
    phase = 'Recovery'
    elapsed = 0
    if (reason) notify(m, reason)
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
    if (!allowed || (phase !== 'Normal' && !input.focus)) return cancel(input)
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
        sanctuary(target.view) ||
        !clear(pos, target.view)
      )
        return notify(m, 'Aim at visible wildlife')
      locked = candidate
      altitude = m.altitude
      elapsed = blocked = detour = side = 0
      phase = 'Locked'
      flightEnergy(v, costs.homing)
      player.hit = false
      input.assist = { steer: 0, vertical: 0, speed: flight.cruise, recovery: false }
      return
    }
    elapsed += STEP
    if (phase === 'Locked') phase = 'Homing'
    if (phase === 'Strike' && player.hit) recover(m)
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
        speed: 6,
        vertical: clamp(gap * 3 + 0.35, 0, flight.climb),
      }
      return
    }
    const w = locked && residents.get(locked)
    const target = w?.view
    if (
      !locked ||
      !target ||
      !w.hp ||
      sanctuary(target) ||
      elapsed > 12 ||
      horizontal(pos, target) > 70 ||
      player.reaction
    ) {
      recover(m, 'Hunt ended')
      input.assist = { recovery: true, steer: 0, speed: 6, vertical: flight.climb }
      return
    }
    const prey = locked.a
    const range = horizontal(pos, target)
    const height = pos.y - target.y
    const lead = Math.min(0.52, range / Math.max(8, m.speed)) * prey.speed
    const angle = bearing(
      pos,
      {
        x: target.x - Math.sin(prey.yaw) * lead,
        y: target.y,
        z: target.z - Math.cos(prey.yaw) * lead,
      },
      m,
    )
    const aligned = Math.max(0, Math.cos(angle))
    let steer = clamp(angle * 2.5, -1, 1)
    let speed = clamp(range * 1.45, 6, 23) * aligned + 3 * (1 - aligned)
    // Slow over steep approaches so the talons can reach the target before passing it.
    if (height > 2) speed = Math.min(speed, Math.max(3, (range * 10) / height))
    const sink = Math.sqrt(2 * flight.verticalAcceleration * Math.max(0, m.altitude - 0.6))
    let vertical = clamp(
      ((0.83 - height) * Math.max(7, m.speed)) / Math.max(2, range - 1),
      -Math.min(sink, flight.maxDescent),
      flight.climb,
    )

    const visible = clear(pos, target)
    blocked = visible ? 0 : blocked + STEP
    if (blocked > 3) {
      recover(m, 'No safe approach')
      input.assist = { recovery: true, steer: 0, speed: 6, vertical: flight.climb }
      return
    }
    // Probe the near path, not just the remote target. Hold the same side
    // through a short detour so nearby trees cannot flip the steering each tick.
    const ahead = (turn: number) => {
      const d = Math.min(range, Math.max(2.2, m.speed * 0.44))
      return clear(pos, {
        x: pos.x - Math.sin(m.facing + turn) * d,
        y: pos.y + Math.max(-0.35, vertical * 0.16),
        z: pos.z - Math.cos(m.facing + turn) * d,
      })
    }
    detour = Math.max(0, detour - STEP)
    if (!detour && range > 1.8 && !ahead(0)) {
      side = ahead(0.85) ? 1 : ahead(-0.85) ? -1 : 0
      detour = 0.32
    }
    if (detour > 0) {
      steer = side
      speed = 4
      vertical = flight.climb
    } else if (!visible) vertical = flight.climb
    else if (aligned < 0.4) vertical = Math.max(vertical, m.altitude < 2 ? 3 : 0)
    input.assist = { steer, speed, vertical, recovery: false }

    const close = visible && !detour && range < 2.4 + m.speed * 0.2 && Math.abs(height) < 3.6
    if (phase === 'Strike' && !close) {
      releaseStrike()
      phase = 'Homing'
    }
    if (phase === 'Homing' && close && begin(player, homingStrike)) {
      phase = 'Strike'
      // Sustain the talon pose during the final pass. The regular swept
      // contact test and immunity guard still decide whether a hit occurs.
      player.elapsed = homingStrike.duration * homingStrike.window[0]
    }
    if (phase === 'Strike') player.elapsed = Math.min(player.elapsed, homingStrike.duration * 0.52)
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
          (g.range < 3 ||
            g.forward < 0.55 ||
            g.height < 0.7 ||
            g.height > g.range + 2 ||
            sanctuary(at))
        )
          continue
        point.set(at.x, at.y + 0.35, at.z).project(camera)
        if (locked && (!clear(eye, at) || Math.abs(point.x) > 1 || Math.abs(point.y) > 1)) continue
        if (point.z < -1 || point.z > 1) continue
        const score = Math.hypot((point.x * innerWidth) / innerHeight, point.y)
        const d = Math.hypot(g.range, g.height)
        if (!locked && (score >= best || d > 55 || !clear(pos, at) || !clear(eye, at))) continue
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
