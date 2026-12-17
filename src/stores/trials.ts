import { encounter, type Encounter } from '../game/trials/encounter'
import { sandbox } from '../game/core/mode.ts'
import { saveResources } from '../game/resources/save'
import { fullVitals, type Vitals } from '../game/resources/model'
import { create } from 'zustand'
import { award, journal, useGame } from './game'
import { attempt, eligible, ring, type Course } from '../game/trials/course'
import type { Motion } from '../game/player/form'
import type { Species } from '../game/creatures/registry'
import { STEP } from '../config/game'

type Position = { x: number; y: number; z: number }
type Command = 'start' | 'retry' | 'cancel'
interface TrialState {
  phase: 'idle' | 'seeking' | 'running' | 'failed' | 'won'
  course?: Course
  index: number
  near: boolean
  remaining?: number
  command?: Command
  message?: string
  event?: Encounter
  closeWolf?: boolean
  detail?: string
}
export const useTrial = create<TrialState>(() => ({ phase: 'idle', index: 0, near: false }))
const set = useTrial.setState
export function selectCourse(course?: Course) {
  if (useTrial.getState().phase === 'running') return
  set({
    course,
    phase: course ? 'seeking' : 'idle',
    index: 0,
    message: undefined,
    command: undefined,
  })
}
export function command(command: Command) {
  const { phase } = useTrial.getState()
  if (command === 'cancel' && phase !== 'running') selectCourse()
  else set({ command })
}
export function trialGoal(s: TrialState) {
  return s.phase === 'running'
    ? s.course?.steps[s.index].point
    : s.phase === 'seeking' || s.phase === 'failed'
      ? ring
      : null
}

export interface Port {
  move: (form: Species, pos: Position, yaw: number, restore: boolean) => boolean
  yaw: () => number
  ground: (x: number, z: number) => number
}
export function controller(port: Port) {
  let home: { pos: Position; yaw: number; resources: Vitals; motion: Motion } | undefined
  let run: ReturnType<typeof attempt> | undefined
  function finish(course: Course, m: Motion, result: 'complete' | 'failed' | 'cancel') {
    if (!home) return
    if (!port.move('human', home.pos, home.yaw, true)) return
    const player = useGame.getState()
    Object.assign(m, home.motion)
    Object.assign(player.resources, home.resources)
    const reason = run?.reason
    home = run = undefined
    set({ event: undefined, detail: undefined })
    if (
      result === 'complete' &&
      eligible(course, player.level, player.unlocked, sandbox || player.unlockAll)
    ) {
      journal.trials = [...new Set([...journal.trials, course.form])]
      journal.unlocked = [...new Set([...journal.unlocked, course.form])]
      award([{ kind: 'trial', id: course.form, amount: course.xp }], course.title)
      set({ phase: 'won', index: 0, command: undefined, near: true, message: 'Trial complete' })
    } else if (result === 'cancel') selectAfterReturn()
    else
      set({
        phase: 'failed',
        index: 0,
        command: undefined,
        near: true,
        message: (reason || 'Trial failed') + ' · E to retry',
      })
  }
  function selectAfterReturn() {
    set({
      phase: 'idle',
      course: undefined,
      index: 0,
      near: true,
      command: undefined,
      message: undefined,
    })
  }
  return function tick(pos: Position, m: Motion, stable: boolean) {
    const state = useTrial.getState(),
      course = state.course
    if (!course || state.phase === 'won') return false
    const player = useGame.getState()
    const near =
      stable &&
      m.grounded &&
      m.vertical === 0 &&
      Math.hypot(pos.x - ring[0], pos.z - ring[1]) <= 4.2 &&
      pos.y < 8
    if (!run && state.near !== near) set({ near })
    const allowed = eligible(course, player.level, player.unlocked, sandbox || player.unlockAll)
    if (run && (state.command === 'cancel' || !allowed)) {
      finish(course, m, 'cancel')
      return true
    }
    if (state.command) {
      set({ command: undefined })
      if (!allowed) return false
      if (!run) {
        if (!near || player.form !== 'human') {
          set({ message: 'Stand beside the ring as Human, then press E' })
          return false
        }
        saveResources(player, true)
        home = {
          pos: { ...pos },
          yaw: port.yaw(),
          resources: { ...player.resources },
          motion: { ...m },
        }
      }
      const [x, z] = course.start
      if (!port.move(course.form, { x, y: port.ground(x, z) + 0.04, z }, course.yaw, false)) {
        if (run) finish(course, m, 'failed')
        else {
          home = undefined
          set({ message: 'Course entrance blocked' })
        }
        return false
      }
      Object.assign(player.resources, fullVitals())
      m.scentCooldown = m.howlCooldown = 0
      run = attempt(course)
      set({
        phase: 'running',
        event: course.form === 'rabbit' ? undefined : encounter(course.form, port.ground),
        closeWolf: false,
        detail: '',
        index: 0,
        remaining: run.remaining,
        message: undefined,
        near: false,
      })
      return true
    }
    if (!run) return false
    const result = run.step(
      {
        ...pos,
        hp: player.resources.hp,
        pursued: !!state.event?.pursued,
        hunted: !!state.event?.hunted,
        locked: !!state.event?.locked,
        rivalDefeated: !!state.event?.rivalDefeated,
        form: player.form,
        floor: port.ground(pos.x, pos.z),
        grounded: m.grounded,
        speed: m.speed,
        vertical: m.vertical,
        flight: m.flight,
        scent: m.scent,
        crouch: m.crouch,
      },
      STEP,
    )
    if (result !== 'running') {
      finish(course, m, result)
      return true
    }
    if (run.index !== state.index) {
      const rival = course.steps[run.index].kind === 'defend'
      set({
        index: run.index,
        event: rival
          ? encounter(course.form, port.ground, true)
          : course.form === 'rabbit' && !state.event
            ? encounter('rabbit', port.ground)
            : state.event,
      })
    }
    if (course.form === 'rabbit' && state.event) {
      const wolf = state.event.agent.a
      const closeWolf = Math.hypot(pos.x - wolf.x, pos.z - wolf.z) < (state.closeWolf ? 10 : 8)
      if (closeWolf !== state.closeWolf) set({ closeWolf })
    }
    const kind = course.steps[run.index].kind
    const detail =
      kind === 'canyon' || kind === 'perch' ? Math.round(pos.y) + ' m high' : run.detail
    if (detail !== state.detail) set({ detail })
    if (run.remaining !== state.remaining) set({ remaining: run.remaining })
    return false
  }
}
