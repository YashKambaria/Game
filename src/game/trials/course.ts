import { lane, length, reveal, project, sheltered, hint } from './escape.ts'
import { species, type Species } from '../creatures/registry.ts'
import type { Motion } from '../player/form.ts'
import type { Point } from '../world/plan/coordinates.ts'
import { shrineSite } from '../world/region.ts'

export type Animal = Exclude<Species, 'human'>
export const ring: Point = [shrineSite.x, shrineSite.z]
export const trackingPath: number[][] = [
  [0, 14],
  [0, 20],
  [1, 25],
  [0, 31],
  [0, 37],
]
export const refuge = lane(length)
export const roost: Point = [0, -30]
export const summit = 15
export const duration = 180
export type Gate = {
  kind:
    | 'escape'
    | 'clearing'
    | 'home'
    | 'track'
    | 'trail'
    | 'hunt'
    | 'defend'
    | 'takeoff'
    | 'canyon'
    | 'lock'
    | 'strike'
    | 'perch'
  point: Point
  radius: number
  text: string
  y?: number
}
export type Course = {
  form: Animal
  title: string
  xp: number
  start: Point
  yaw: number
  steps: Gate[]
}
export const courses: Course[] = [
  {
    form: 'rabbit',
    title: 'Trial of Agility',
    xp: 250,
    start: lane(0),
    yaw: 0,
    steps: [
      { kind: 'clearing', point: lane(reveal), radius: 3, text: 'Follow the trail' },
      { kind: 'escape', point: lane(length - 24), radius: 3, text: 'Escape the wolf' },
      { kind: 'home', point: refuge, radius: 1, text: 'Reach the burrow' },
    ],
  },
  {
    form: 'wolf',
    title: 'Trial of Instinct',
    xp: 500,
    start: [0, 14],
    yaw: Math.PI,
    steps: [
      {
        kind: 'track',
        point: [0, 14],
        radius: 5,
        text: 'Press E to smell the rabbit. Look for amber sparks.',
      },
      {
        kind: 'trail',
        point: [0, 37],
        radius: 5,
        text: 'Follow the amber trail south with W. Press E again if it fades.',
      },
      {
        kind: 'hunt',
        point: [0, 41],
        radius: 6,
        text: 'Face the moving rabbit. Shift + Z within 3 m to lunge, or Z twice up close.',
      },
      {
        kind: 'defend',
        point: [0, 41],
        radius: 13,
        text: 'Stay in the clearing. Dodge the rival for 40s or drive it off with bites (Z).',
      },
    ],
  },
  {
    form: 'eagle',
    title: 'Trial of Freedom',
    xp: 750,
    start: [0, 52],
    yaw: 0,
    steps: [
      {
        kind: 'takeoff',
        point: [0, 52],
        radius: 6,
        text: 'Hold Space to launch north. Hold S to slow down.',
      },
      {
        kind: 'canyon',
        point: [0, 26],
        radius: 5,
        y: 12,
        text: 'Fly between the cliffs at 7–17 m. Space climbs, C descends, S brakes.',
      },
      {
        kind: 'lock',
        point: [0, 1],
        radius: 4,
        text: 'Brake with S. Right-click to focus, aim down at the rabbit, then right-click to lock.',
      },
      {
        kind: 'strike',
        point: [0, 1],
        radius: 4,
        text: 'Let the dive hit. If you miss, turn with A/D and lock again with two right-clicks.',
      },
      {
        kind: 'perch',
        point: roost,
        radius: 5,
        y: summit,
        text: 'Climb above 15 m. Steer A/D to the gold nest north. Hold S and press L above it.',
      },
    ],
  },
]
export function eligible(
  course: Course,
  level: number,
  unlocked: readonly Species[],
  preview: boolean,
) {
  return !preview && level >= species[course.form].level && !unlocked.includes(course.form)
}
export type Sample = Pick<
  Motion,
  'grounded' | 'speed' | 'vertical' | 'flight' | 'scent' | 'crouch'
> & {
  x: number
  y: number
  z: number
  form: Species
  floor: number
  hp: number
  pursued: boolean
  hunted: boolean
  locked: boolean
  rivalDefeated: boolean
}
export function attempt(course: Course) {
  let index = 0,
    elapsed = 0,
    trailHint = hint(0),
    progress = 0,
    entered = false,
    furthest = course.start[1]
  let outcome: 'running' | 'failed' | 'complete' = 'running'
  let reason = ''
  function fail(text: string) {
    reason = text
    outcome = 'failed'
    return outcome
  }
  function step(p: Sample, dt: number) {
    if (outcome !== 'running') return outcome
    elapsed += dt
    if (elapsed > duration) return fail('Time ran out')
    if (p.hp <= 0) return fail('Defeated')
    if (p.form === 'rabbit' && p.hp < 100) return fail('Caught by the wolf')
    if (p.form !== course.form || Math.hypot(p.x, p.z) > 68) return fail('Left the trial area')
    const g = course.steps[index]
    const near = Math.hypot(p.x - g.point[0], p.z - g.point[1]) <= g.radius
    let done = false
    // Continuous coverage permits backtracking and taking either side of a log.
    // A switchback cannot be skipped by cutting across to the next lane.
    if (course.form === 'rabbit') {
      const { at, distance } = project(p.x, p.z)
      if (distance > 8 || at > progress + 9) return fail('Strayed from the gold trail')
      progress = Math.max(progress, at)
      trailHint = hint(at)
    }
    switch (g.kind) {
      case 'clearing':
        done = progress >= reveal
        break
      case 'escape':
        done = p.pursued && progress >= length - 24
        break
      case 'home':
        done = p.pursued && p.grounded && p.y - p.floor < 0.55 && sheltered(p.x, p.z)
        break
      case 'track':
        done = p.scent > 0 && near
        break
      case 'trail': {
        const onTrail = trackingPath.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 4)
        // Only fresh ground covered along the southbound trail counts.
        const advance = Math.max(0, p.z - furthest)
        furthest = Math.max(furthest, p.z)
        if (onTrail && p.scent > 0 && p.grounded && p.speed > 0.5)
          progress += Math.min(advance, dt * 14)
        if (p.z > 42 && progress < 14) return fail('Lost the scent · stay on the amber trail')
        done = near && p.scent > 0 && progress >= 14
        break
      }
      case 'hunt':
        done = p.hunted
        break
      case 'defend':
        if (!near) return fail('Left the territory')
        if (p.pursued) progress += dt
        done = p.rivalDefeated || progress >= 40
        break
      case 'takeoff':
        done = !p.grounded && p.flight === 'takeoff'
        break
      case 'canyon': {
        const inside = !p.grounded && Math.abs(p.x) < 5 && Math.abs(p.y - g.y!) <= 5
        if (p.z >= 35 && p.z <= 42 && inside) entered = true
        if (!inside) entered = false
        done = entered && near && p.z <= 26
        if (p.z < 22 && !done) return fail('Missed the canyon · enter at 7–17 m')
        break
      }
      case 'lock':
        done = p.locked && !p.grounded
        break
      case 'strike':
        done = p.hunted
        break
      case 'perch':
        done = p.grounded && p.flight === 'perched' && near && Math.abs(p.y - summit) < 0.25
    }
    if (done) {
      index++
      if (course.form !== 'rabbit') progress = 0
      if (index === course.steps.length) outcome = 'complete'
    }
    return outcome
  }
  return {
    step,
    get index() {
      return index
    },
    get reason() {
      return reason
    },
    get remaining() {
      return Math.ceil(duration - elapsed)
    },
    get detail() {
      switch (course.steps[index]?.kind) {
        case 'clearing':
        case 'escape':
        case 'home':
          return trailHint
        case 'trail':
          return 'Tracked ' + Math.min(14, Math.floor(progress)) + '/14 m'
        case 'defend':
          return 'Survived ' + Math.floor(progress) + '/40s'
        default:
          return ''
      }
    },
  }
}
