import { threat as rescueThreat } from '../../stores/adventures'
import { createFocus } from './focus'
import type { GameInput } from '../core/input'
import { remember } from '../resources/hunt'
import { STEP } from '../../config/game'
import { useGame } from '../../stores/game'
import { useTrial } from '../../stores/trials'
import { species } from '../creatures/registry'
import { relations } from '../creatures/ecosystem'
import { distance, type Agent, type Position } from '../creatures/wildlifeAI'
import type { Animator } from '../creatures/animation'
import { notify, type Motion, type PlaySurface } from '../player/form'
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

function createArena(surface: PlaySurface) {
  const player = fighter()
  let homeFighter: ReturnType<typeof fighter> | undefined
  const hunt = useGame.getState().supplies.hunt
  const records = hunt.entries
  const prior = { x: 0, y: 0, z: 0 }
  let sweeping = false
  const residents = new Map<Agent, Wild>()
  const focus = createFocus(residents, player, () => !!useTrial.getState().event)
  let clear: Clear = () => false
  let target: Agent | undefined
  let timer = 0,
    evading = 0,
    evadeSpeed = 0
  function damage(agent: Agent, w: Wild, amount: number) {
    if (!amount || !w.hp) return
    w.hp = Math.max(0, w.hp - amount)
    w.warning = 0
    const { id, kind } = agent.n
    if (!w.hp) w.defeat = 0.55
    else if (kind === 'rabbit') agent.disengage(rules.recovery)
    const event = useTrial.getState().event
    if (event) {
      if (agent === event.agent && !w.hp) {
        if (kind === 'rabbit') event.hunted = true
        else event.rivalDefeated = true
      }
      return
    }
    if (id === 'mira-rival') {
      if (!w.hp && agent === rescueThreat.event?.agent && useGame.getState().form === 'wolf')
        rescueThreat.event.rivalDefeated = true
      return
    }
    const { x, z } = w.view ?? agent.a
    remember(hunt, id, kind, w.hp, { x, z, y: surface.ground(x, z) }, Date.now())
    saveResources(useGame.getState())
  }
  function sync(active: Agent[], sight: Clear) {
    clear = sight
    const event = useTrial.getState().event
    if (event) {
      if (residents.has(event.agent)) return
      residents.clear()
      residents.set(event.agent, wildFighter(event.agent.n.kind))
      return
    }
    const now = Date.now()
    for (const agent of residents.keys()) if (!active.includes(agent)) residents.delete(agent)
    for (const [id, record] of Object.entries(records)) {
      if (record.until > now) continue
      const agent = active.find((a) => a.n.id === id)
      if (agent) residents.set(agent, wildFighter(agent.n.kind))
      delete records[id]
    }
    for (const agent of active) {
      const { id, kind } = agent.n
      if (!residents.has(agent))
        residents.set(agent, wildFighter(kind, Math.min(health[kind], records[id]?.hp ?? Infinity)))
    }
  }
  function reset(m: Motion) {
    player.move = undefined
    sweeping = false
    evading = m.drive = 0
    target = undefined
    for (const [agent, w] of residents) engage(w, agent.n.kind, false, 0)
  }
  function tick(m: Motion, pos: Position, input: GameInput, stable: boolean, yaw: number) {
    const state = useGame.getState(),
      { form, resources: v } = state
    const ending = player.move
    advance(player, STEP)
    if (ending && !player.move && !player.hit) notify(m, ending.name + ' missed')
    m.drive = 0
    const trial = useTrial.getState()
    const event = trial.event
    if ((event && !residents.has(event.agent)) || v.hp <= 0) {
      focus.tick(input, m, pos, v, false, clear)
      reset(m)
      return
    }
    const objective = trial.course?.steps[trial.index]?.kind
    const safe = event
      ? objective === 'track' ||
        objective === 'trail' ||
        objective === 'takeoff' ||
        objective === 'canyon'
      : sanctuary(pos)
    const attack = input.pressed.has('KeyZ')
    const escape =
      input.pressed.has('KeyX') && (form === 'human' || form === 'rabbit') ? defense[form] : null
    const aerial =
      form === 'eagle' && !m.impactTime && ['flapping', 'gliding', 'diving'].includes(m.flight)
    if (
      !stable ||
      safe ||
      (!m.grounded && !aerial) ||
      (player.move === attacks.dive && m.flight !== 'diving')
    )
      player.move = undefined
    if (!stable || !m.grounded || safe || player.reaction) evading = 0
    const previousPhase = focus.phase
    focus.tick(
      input,
      m,
      pos,
      v,
      form === 'eagle' && aerial && stable && !safe && !state.choosing,
      clear,
    )
    if (previousPhase !== focus.phase && focus.phase === 'Locked') {
      if (event) event.locked = true
      else saveResources(state)
    }
    if (
      stable &&
      !state.choosing &&
      !input.assist &&
      (attack || escape) &&
      !(event && form === 'eagle')
    ) {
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
      nearest: Agent | undefined,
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
      if (!w.hp) {
        w.defeat = Math.max(0, w.defeat - STEP)
        continue
      }
      const view = w.view ?? a
      const d = distance(view, pos)
      const protectedArea = !event && sanctuary(view)
      const valid = !safe && d < 6 && !protectedArea
      const role = relations[kind][form]
      const hostile =
        kind !== 'rabbit' && (role === 'territorial' || role === 'predator' || w.provoked > 0)
      const visible = valid && (d < closest || hostile) && clear(pos, view)
      if (d < closest && visible) {
        closest = d
        nearest = agent
      }
      const threat = visible && hostile && d <= attacks[kind].reach
      // Commit to a single sensed target for the entire warning and strike.
      if (!w.warning && !w.move) {
        w.prey = !threat && a.role === 'predator' && a.target !== 'player' ? a.target : ''
      }
      let prey: Agent | undefined
      if (w.prey)
        for (const candidate of residents.keys())
          if (candidate.n.id === w.prey) {
            prey = candidate
            break
          }
      const other = prey && residents.get(prey)
      const point = other?.view ?? prey?.a
      const hunting = !!(
        prey &&
        other?.hp &&
        point &&
        !protectedArea &&
        !sanctuary(point) &&
        relations[kind][prey.n.kind] === 'predator' &&
        distance(view, point) <= attacks[kind].reach &&
        clear(view, point)
      )
      const engaged = w.prey ? hunting : threat
      const aim = point ?? pos
      if (engaged && !w.move && !w.cooldown && !w.retreat)
        a.yaw = Math.atan2(a.x - aim.x, a.z - aim.z)
      const attacking = w.move || w.warning
      engage(w, kind, engaged, STEP)
      if (attacking && !w.move && !w.warning && !(kind === 'wolf' && a.role === 'predator'))
        agent.disengage(rules.recovery)
      if (
        hunting &&
        prey &&
        other &&
        point &&
        w.move &&
        connects(w.move, view, view.yaw, point, clear)
      ) {
        damage(prey, other, impact(w, other, prey.n.kind))
      }
      if (
        !valid ||
        (agent.n.id === 'mira-rival' && (agent !== rescueThreat.event?.agent || form !== 'wolf'))
      )
        continue
      if (!w.prey && (w.warning || w.move)) incoming = agent
      const sweep = move?.swept && sweeping && w.prior ? { from: prior, to: w.prior } : undefined
      if (
        move &&
        (!focus.locked || agent === focus.locked) &&
        windowOpen &&
        d < reach &&
        connects(move, pos, yaw, view, clear, sweep)
      ) {
        victim = agent
        reach = d
      }
      if (!w.prey && w.move && connects(w.move, view, view.yaw, pos, clear)) {
        const amount = impact(w, player, form)
        if (amount) {
          v.hp = Math.max(0, v.hp - amount)
          m.drive = 0
          notify(m, species[kind].name + ' · −' + amount + ' health')
          if (!event) saveResources(state)
        }
      }
    }
    sweeping = !!(windowOpen && move?.swept)
    if (sweeping) {
      Object.assign(prior, pos)
      for (const [agent, w] of residents) {
        const { x, y, z } = w.view ?? agent.a
        w.prior = { x, y, z }
      }
    }
    if (victim) {
      const w = residents.get(victim)!
      const amount = impact(player, w, victim.n.kind)
      if (amount) {
        w.provoked = 6
        damage(victim, w, amount)
        notify(
          m,
          species[victim.n.kind].name + (w.hp ? ' · −' + amount + ' health' : ' · Defeated'),
        )
      }
    }
    target = incoming ?? victim ?? nearest
  }
  function hud(dt: number) {
    timer -= dt
    if (timer > 0) return
    timer = 0.05
    const panel = document.getElementById('encounter')
    if (!panel) return
    const state = useGame.getState()
    const w = target && residents.get(target)
    panel.hidden = state.paused || state.choosing || (!w && !player.cooldown)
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
          : 'LMB / Z · ' + attacks[state.form].name))
    if (label.textContent !== text) label.textContent = text
  }
  return {
    player,
    residents,
    sync,
    tick,
    reset,
    resetTrial(m: Motion, input: GameInput, restore: boolean) {
      reset(m)
      if (!restore) homeFighter ??= { ...player }
      Object.assign(player, restore && homeFighter ? homeFighter : fighter())
      if (restore) homeFighter = undefined
      residents.clear()
      focus.cancel(input)
    },
    hud,
    focus,
    get clear() {
      return clear
    },
  }
}
const arenas = new WeakMap<PlaySurface, ReturnType<typeof createArena>>()
export function arena(surface: PlaySurface) {
  let value = arenas.get(surface)
  if (!value) {
    value = createArena(surface)
    arenas.set(surface, value)
  }
  return value
}
