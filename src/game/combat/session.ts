import { STEP } from '../../config/game'
import { useGame } from '../../stores/game'
import { useTrial } from '../../stores/trials'
import { species } from '../creatures/registry'
import { relations } from '../creatures/ecosystem'
import { distance, type Agent, type Position } from '../creatures/wildlifeAI'
import type { Animator } from '../creatures/animation'
import { notify, type Motion, type MovementInput, type PlaySurface } from '../player/form'
import { sprint } from '../player/tuning'
import { exert, price } from '../resources/model'
import { saveResources } from '../resources/save'
import {
  attacks,
  begin,
  advance,
  connects,
  defense,
  engage,
  fighter,
  health,
  impact,
  rules,
  sanctuary,
  wildFighter,
  wounds,
  woundKey,
  type Fighter,
  type Wild,
  type Clear,
} from './model'

// The fixed simulation clock owns contact and clip phase, even after a slow render frame.
export function striking(f: Fighter, animator: Animator, dt: number) {
  if (!f.move) return false
  animator.play(f.move.clip, { fade: 0.07, force: true, next: null })
  const action = animator.current
  action.time = (action.getClip().duration * f.elapsed) / f.move.duration
  action.setEffectiveTimeScale(0)
  animator.update(dt)
  return true
}
export function recoil(f: Fighter) {
  return 0.21 * Math.sin((Math.PI * f.reaction) / rules.reaction)
}

function history() {
  try {
    return wounds(localStorage.getItem(woundKey), Date.now())
  } catch {
    return new Map<string, { hp: number; until: number }>()
  }
}
function createArena() {
  const player = fighter()
  const records = history()
  const residents = new Map<Agent, Wild>()
  let clear: Clear = () => false
  let target: Agent | undefined
  let timer = 0,
    evading = 0,
    evadeSpeed = 0
  function remember(agent: Agent, hp: number) {
    const now = Date.now()
    records.set(agent.n.id, { hp, until: now + rules.resetMs })
    for (const [id, w] of records) if (w.until <= now) records.delete(id)
    try {
      localStorage.setItem(
        woundKey,
        JSON.stringify({ version: 1, entries: Object.fromEntries(records) }),
      )
    } catch {
      /* Session records remain valid without storage. */
    }
  }
  function sync(active: Agent[], sight: Clear) {
    clear = sight
    const now = Date.now()
    for (const agent of residents.keys()) if (!active.includes(agent)) residents.delete(agent)
    for (const agent of active) {
      const { id, kind } = agent.n
      const wound = records.get(id)
      if (wound && wound.until <= now) {
        records.delete(id)
        const w = residents.get(agent)
        if (w) w.hp = health[kind]
      }
      if (!residents.has(agent))
        residents.set(
          agent,
          wildFighter(kind, Math.min(health[kind], records.get(id)?.hp ?? Infinity)),
        )
    }
  }
  function reset(m: Motion) {
    player.move = undefined
    evading = m.drive = 0
    target = undefined
    for (const [agent, w] of residents) engage(w, agent.n.kind, false, 0)
  }
  function tick(m: Motion, pos: Position, input: MovementInput, stable: boolean) {
    const state = useGame.getState(),
      { form, resources: v } = state
    advance(player, STEP)
    m.drive = 0
    if (useTrial.getState().phase === 'running' || v.hp <= 0) {
      reset(m)
      return
    }
    const safe = sanctuary(pos)
    const attack = input.pressed.has('KeyZ')
    const escape =
      input.pressed.has('KeyX') && (form === 'human' || form === 'rabbit') ? defense[form] : null
    const aerial = form === 'eagle' && ['flapping', 'gliding', 'diving'].includes(m.flight)
    if (
      !stable ||
      safe ||
      (!m.grounded && !aerial) ||
      (player.move === attacks.dive && m.flight !== 'diving')
    )
      player.move = undefined
    if (!stable || !m.grounded || safe || player.reaction) evading = 0
    if (stable && !state.choosing && (attack || escape)) {
      if (safe) notify(m, 'Sanctuary · Combat disabled')
      else if (!m.grounded && !aerial) notify(m, 'Wait for stable footing')
      else if (player.cooldown || player.reaction) notify(m, 'Recovering')
      else if (escape) {
        if (v.exhausted || v.stamina < price(v, escape.cost)) notify(m, 'Low stamina')
        else {
          exert(v, escape.cost)
          evading = escape.time
          evadeSpeed = escape.speed
          player.cooldown = escape.cooldown
          player.immune = Math.max(player.immune, evading)
        }
      } else {
        const move =
          form === 'wolf' && (input.pressed.has('Lunge') || sprint(input.keys))
            ? attacks.lunge
            : m.flight === 'diving'
              ? attacks.dive
              : attacks[form]
        if (!begin(player, move, v)) notify(m, 'Low stamina')
        else m.actionTime = 0
      }
    }
    if (evading > 0) {
      evading -= STEP
      m.drive = -evadeSpeed
    } else if (player.move?.drive && player.elapsed < 0.32) m.drive = player.move.drive

    let closest = 6,
      focus: Agent | undefined,
      incoming: Agent | undefined,
      victim: Agent | undefined,
      reach = Infinity
    const move = player.move
    const windowOpen =
      move &&
      !player.hit &&
      player.elapsed >= move.duration * move.window[0] &&
      player.elapsed <= move.duration * move.window[1]
    for (const [agent, w] of residents) {
      const { a, n } = agent,
        kind = n.kind
      if (!w.hp) continue
      const d = distance(a, pos)
      const valid = !safe && d < 6 && !sanctuary(a)
      const role = relations[kind][form]
      const hostile =
        kind !== 'rabbit' && (role === 'territorial' || role === 'predator' || w.provoked > 0)
      const visible = valid && (d < closest || hostile || !!windowOpen) && clear(pos, a)
      const threat = visible && hostile && d <= attacks[kind].reach
      if (threat && !w.move && !w.cooldown && !w.retreat)
        a.yaw = Math.atan2(a.x - pos.x, a.z - pos.z)
      const attacking = w.move || w.warning
      engage(w, kind, threat, STEP)
      if (attacking && !w.move && !w.warning) agent.disengage(rules.recovery)
      if (!valid) continue
      if (d < closest && visible) {
        closest = d
        focus = agent
      }
      if (w.warning || w.move) incoming = agent
      if (move && windowOpen && d < reach && connects(move, pos, m.facing, a, clear)) {
        victim = agent
        reach = d
      }
      if (w.move && connects(w.move, a, a.yaw, pos, clear)) {
        const amount = impact(w, player, form)
        if (amount) {
          v.hp = Math.max(0, v.hp - amount)
          m.drive = 0
          notify(m, species[kind].name + ' · −' + amount + ' health')
          saveResources(state)
        }
      }
    }
    if (victim) {
      const w = residents.get(victim)!
      const amount = impact(player, w, victim.n.kind)
      if (amount) {
        w.hp = Math.max(0, w.hp - amount)
        w.provoked = 6
        w.warning = 0
        if (victim.n.kind === 'rabbit') victim.disengage(rules.recovery)
        remember(victim, w.hp)
        notify(
          m,
          species[victim.n.kind].name + (w.hp ? ' · −' + amount + ' health' : ' · Retreated'),
        )
      }
    }
    target = incoming ?? victim ?? focus
  }
  function hud(dt: number) {
    timer -= dt
    if (timer > 0) return
    timer = 0.05
    const panel = document.getElementById('encounter')
    if (!panel) return
    const state = useGame.getState()
    const w = target && residents.get(target)
    panel.hidden =
      state.paused ||
      state.choosing ||
      (!w && !player.cooldown) ||
      useTrial.getState().phase === 'running'
    const flash = document.getElementById('hurt')
    if (flash) flash.style.opacity = state.reduced ? '0' : String(player.reaction / rules.reaction)
    if (panel.hidden) return
    const title = panel.querySelector('strong')!,
      bar = panel.querySelector('progress')!,
      label = panel.querySelector('span')!
    bar.hidden = !w
    const name =
      w && target ? species[target.n.kind].name + ' · ' + w.hp + ' / ' + health[target.n.kind] : ''
    if (title.textContent !== name) title.textContent = name
    if (w && target && (bar.value !== w.hp || bar.max !== health[target.n.kind])) {
      bar.max = health[target.n.kind]
      bar.value = w.hp
    }
    panel.dataset.danger = String(!!w?.warning)
    const text = w?.warning
      ? 'Incoming · Evade'
      : (player.move?.name ??
        (player.cooldown
          ? 'Recovery · ' + player.cooldown.toFixed(1) + ' s'
          : 'Z · ' + attacks[state.form].name))
    if (label.textContent !== text) label.textContent = text
  }
  return { player, residents, sync, tick, reset, hud }
}
const arenas = new WeakMap<PlaySurface, ReturnType<typeof createArena>>()
export function arena(surface: PlaySurface) {
  let value = arenas.get(surface)
  if (!value) {
    value = createArena()
    arenas.set(surface, value)
  }
  return value
}
