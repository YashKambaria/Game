import { species, type Species } from '../creatures/registry.ts'
import type { Motion } from '../player/form.ts'
import type { Point } from '../world/plan/coordinates.ts'
import { shrineSite, spire } from '../world/region.ts'

export type Animal = Exclude<Species, 'human'>
export const ring: Point = [shrineSite.x, shrineSite.z]
export type Gate = {
  kind: 'sprint' | 'leap' | 'creep' | 'fragment' | 'takeoff' | 'fly' | 'glide' | 'perch'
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
    start: [-32, 12],
    yaw: 0,
    steps: [
      {
        kind: 'sprint',
        point: [-32, 10],
        radius: 1.1,
        text: 'Shift + W. Press Space at the first arch',
      },
      {
        kind: 'leap',
        point: [-32, 7],
        radius: 1.35,
        text: 'Space over the log. Release W above it.',
      },
      {
        kind: 'creep',
        point: [-32, 4.6],
        radius: 1.35,
        text: 'Hold C to crouch at the stump entrance',
      },
      {
        kind: 'creep',
        point: [-32, 1.8],
        radius: 0.55,
        text: 'C + W through the narrow root tunnel',
      },
      { kind: 'creep', point: [-32, -0.8], radius: 0.85, text: 'Creep into the crystal hollow' },
    ],
  },
  {
    form: 'wolf',
    title: 'Trial of Instinct',
    xp: 500,
    start: [0, 14],
    yaw: Math.PI / 2,
    steps: [
      {
        kind: 'fragment',
        point: [-5, 16],
        radius: 2.5,
        text: 'Press E and follow the amber scent to fragment 1',
      },
      {
        kind: 'fragment',
        point: [-13, 16],
        radius: 2.5,
        text: 'Follow the scent west to fragment 2',
      },
      {
        kind: 'leap',
        point: [-20, 14],
        radius: 2.3,
        text: 'Jump with Space a few strides before the log',
      },
      {
        kind: 'fragment',
        point: [-26, 10],
        radius: 3,
        text: 'Find fragment 3 by the trees with scent active',
      },
    ],
  },
  {
    form: 'eagle',
    title: 'Trial of Freedom',
    xp: 750,
    start: [0, 14],
    yaw: Math.atan2(8, 38),
    steps: [
      {
        kind: 'takeoff',
        point: [0, 14],
        radius: 4,
        text: 'Hold Space to launch north toward Sunspire',
      },
      {
        kind: 'fly',
        point: [-3, -1],
        radius: 5,
        y: 14,
        text: 'Climb through the first ring at 14 m elevation',
      },
      {
        kind: 'glide',
        point: [-5, -10],
        radius: 5,
        y: 19,
        text: 'Release Space and press G to glide through ring 2',
      },
      {
        kind: 'perch',
        point: [spire.x, spire.z],
        radius: 3.45,
        y: spire.y,
        text: 'Brake with S. Press L above the Sunspire platform',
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
}
// Evaluate the next gate only, using completed physics steps rather than input.
export function attempt(course: Course) {
  let index = 0,
    elapsed = 0,
    jumped = false,
    glide = 0
  let outcome: 'running' | 'failed' | 'complete' = 'running'
  const step = (p: Sample, dt: number) => {
    if (outcome !== 'running') return outcome
    elapsed += dt
    const gate = course.steps[index]
    if (
      elapsed > 120 ||
      p.form !== course.form ||
      Math.hypot(p.x, p.z) > 64 ||
      (p.form === 'eagle' && index > 0 && p.grounded && gate.kind !== 'perch')
    )
      return (outcome = 'failed')
    const d = Math.hypot(p.x - gate.point[0], p.z - gate.point[1])
    if (p.grounded) jumped = false
    if (!p.grounded && p.vertical > 2) jumped = true
    glide = p.flight === 'gliding' ? glide + dt : 0
    let hit = false
    switch (gate.kind) {
      case 'sprint':
        hit = p.grounded && p.speed > species.rabbit.speed + 1
        break
      case 'leap':
        hit =
          jumped &&
          !p.grounded &&
          p.y - p.floor > 0.76 &&
          d < gate.radius &&
          (p.form === 'rabbit' ? p.z <= gate.point[1] : p.x <= gate.point[0])
        break
      case 'creep':
        hit = p.crouch && p.grounded && p.y < 3.2
        break
      case 'fragment':
        hit = p.scent > 0 && p.grounded
        break
      case 'takeoff':
        hit = p.flight === 'takeoff' && !p.grounded
        break
      case 'fly':
      case 'glide':
        hit =
          !p.grounded &&
          Math.hypot(p.x - gate.point[0], p.y - gate.y!) <= gate.radius &&
          Math.abs(p.z - gate.point[1]) < 1 &&
          (gate.kind === 'fly' || glide >= 0.35)
        break
      case 'perch':
        if (p.grounded) {
          if (p.flight !== 'perched' || Math.abs(p.y - gate.y!) > 0.25 || d > gate.radius)
            return (outcome = 'failed')
          hit = true
        }
    }
    if (hit && d <= gate.radius) {
      index++
      if (index === course.steps.length) outcome = 'complete'
    }
    return outcome
  }
  return {
    step,
    get index() {
      return index
    },
    get remaining() {
      return Math.ceil(120 - elapsed)
    },
  }
}
