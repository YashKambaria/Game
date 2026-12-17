import { smooth } from '../../utils/math.ts'
import { tower, deck } from '../world/basin/vaults.ts'
import type { Species } from '../creatures/registry.ts'
import type { Point } from '../world/plan/coordinates.ts'

export const temple = {
  id: 'forgotten',
  name: 'The Forgotten Temple',
  xp: 400,
  x: -300,
  y: 13,
  z: -198,
  steps: [
    'scarf',
    'trail',
    'prints',
    'passage',
    'inside',
    'release',
    'guard',
    'rescue',
    'escort',
    'bandage',
    'home',
    'safe',
    'complete',
  ],
}
export const expedition = {
  id: 'expedition',
  name: 'The Lost Expedition',
  xp: 600,
  x: -300,
  y: 24,
  z: -448,
  steps: [
    'survey',
    'wreck',
    'trail',
    'prints',
    'kit',
    'key',
    'storage',
    'repair',
    'wind',
    'cross',
    'crossing',
    'span',
    'launch',
    'approach',
    'journal',
    'complete',
  ],
}
export const routes = [temple, expedition]
export type Route = typeof temple
export type Progress = { step: string; walk: number; teeth: number }
export const initial = (): Progress => ({ step: '', walk: 0, teeth: 0 })
export const phase = (r: Route, p: Progress) => p.step || r.steps[0]
export function reached(r: Route, p: Progress, s: string) {
  return r.steps.indexOf(phase(r, p)) >= r.steps.indexOf(s)
}
export function restoreRoute(r: Route, raw: string | null, paid: boolean, preview: boolean) {
  const p = initial()
  if (paid) return { ...p, step: 'complete' }
  try {
    const saved = JSON.parse(raw ?? 'null')
    if (r.steps.includes(saved?.step) && (preview || saved.step !== 'complete')) {
      p.step = saved.step
      if (p.step === 'span' || p.step === 'crossing') p.step = 'cross'
      if (p.step === 'wind' && [1, 2].includes(saved.teeth)) p.teeth = saved.teeth
      if (r === temple && reached(r, p, 'bandage')) p.walk = 21
      if (r === temple && reached(r, p, 'safe')) p.walk = 39
      if (['escort', 'home'].includes(p.step) && Number.isFinite(saved.walk))
        p.walk = Math.min(p.step === 'escort' ? 21 : 39, Math.max(p.walk, saved.walk))
    }
  } catch {
    /* Old saves have no adventure data. */
  }
  return p
}
export const clueSide = (r: Route) => (r === temple ? 10 : -10)
export const trails = routes.map((r) => {
  const side = clueSide(r)
  const world = ([x, z]: number[]) => [r.x + x, r.z + z]
  return {
    trail: [
      [0, r === temple ? 40 : 32],
      [0.36 * side, 29],
      [0.76 * side, 28],
      [side, 24],
    ].map(world),
    prints: [
      [side, 24],
      [0.62 * side, 24],
      [0, 23],
      [-0.15 * side, 17],
      [0, r === temple ? 7 : 14],
    ].map(world),
  }
})
export function gradeRoutes(x: number, z: number, y: number) {
  for (const r of routes) {
    const u = Math.abs(x - r.x),
      w = z - r.z
    if (u > 24 || w > 58 || w < -46) continue
    const width = smooth(24, 12, u) * smooth(58, 44, w) * smooth(-46, r === temple ? -12 : -30, w)
    const ravine = r === expedition ? 7 * smooth(8, 3, Math.abs(w + 12)) * smooth(16, 9, u) : 0
    return y + width * (r.y - ravine - y)
  }
  return y
}
export function destination(r: Route, p: Progress): Point {
  const s = phase(r, p)
  if (s === 'trail') return [r.x + clueSide(r), r.z + 24]
  if (r === expedition && reached(r, p, 'approach')) return [tower.x, tower.z + 2]
  const offset: Record<string, number> =
    r === temple
      ? {
          scarf: 40,
          prints: 7,
          passage: 4,
          inside: 1,
          release: 1,
          guard: 8,
          rescue: 0,
          escort: 21,
          bandage: 21,
          home: 41,
          safe: 40,
          complete: 40,
        }
      : {
          survey: 34,
          wreck: 32,
          prints: 14,
          kit: 13,
          key: 8,
          storage: 13,
          repair: -2,
          wind: -2,
          cross: -3,
          crossing: -12,
          span: -22,
          launch: -25,
        }
  return [r.x, r.z + offset[s]]
}
export type PlayerSample = {
  form: Species
  x: number
  y: number
  z: number
  grounded: boolean
  flying: boolean
  scent: number
  crouch: boolean
  use: boolean
}
export function advance(r: Route, p: Progress, a: PlayerSample, dt: number, angle: number) {
  const s = phase(r, p),
    u = a.x - r.x,
    v = a.z - r.z,
    h = a.y - r.y
  const near = (z: number, radius: number, x = 0) => Math.hypot(u - x, v - z) < radius
  const foot = a.grounded && Math.abs(h) < 0.44
  const wolf = foot && a.form === 'wolf',
    human = foot && a.form === 'human',
    rabbit = foot && a.form === 'rabbit'
  const air = a.flying && a.form === 'eagle'
  function objective(text: string, done = false) {
    if (done) p.step = r.steps[r.steps.indexOf(s) + 1]
    return text
  }
  if (s === 'complete') return 'Adventure complete'
  if (s === 'trail') {
    const clue =
      r === temple ? 'Mira’s torn scarf at the east packs' : 'the spilled tools by the west cargo'
    return objective(
      !wolf
        ? 'Shift to Wolf by the wagon.'
        : !a.scent
          ? 'E · Activate scent to find ' + clue + '.'
          : 'Follow blue scent to ' + clue + '. G to investigate.',
      !!(wolf && a.scent && a.use && near(24, 2.7, clueSide(r))),
    )
  }
  if (s === 'prints') {
    const finish = r === temple ? 7 : 14

    return objective(
      !wolf
        ? 'Shift to Wolf on the trail.'
        : !a.scent
          ? 'Press E to follow the blue scent. Renew it when ready.'
          : 'Follow the new blue scent back to the path and north ' +
            (r === temple ? 'to Mira’s gate.' : 'to the missing field kit.'),
      !!(wolf && a.scent && near(finish, 2.6)),
    )
  }
  if (r === temple) {
    switch (s) {
      case 'scarf':
        return objective(
          'Wolf · G at the red scarf by the south wagon to trace explorer Mira.',
          wolf && near(40, 3) && a.use,
        )
      case 'passage':
        return objective(
          'Mira is trapped. Shift to Rabbit and hold C through the gap under the gate.',
          rabbit && a.crouch && near(3.7, 0.94),
        )
      case 'inside':
        return objective(
          'Rabbit · Crawl clear of the gate toward the gold disc. Stop beside Mira.',
          rabbit && near(1, 1.4) && v < 2,
        )
      case 'release':
        return objective(
          v > 3
            ? 'Rabbit · C to crawl back inside, then shift to Human by the lever.'
            : 'Human · G at the inner lever to lift the jammed entrance.',
          human && v < 2.3 && near(1, 2.3, -1.56) && a.use,
        )
      case 'guard':
        return objective(
          'Wolf · Guard Mira at the open gate. Face south and bite the attacking wolf with Z.',
        )
      case 'rescue':
        return objective(
          'Human · G beside Mira inside the temple to help her walk.',
          human && near(0.4, 2.5, 1.2) && a.use,
        )
      case 'escort':
      case 'home': {
        const stop = s === 'escort' ? 21 : 39
        const close = human && Math.hypot(u, v - p.walk) < 7 && v > -1
        if (close && (v > p.walk + 1.3 || Math.abs(v - stop) < 1.5))
          p.walk = Math.min(stop, p.walk + dt * 0.98)
        return objective(
          !human
            ? 'Return as Human to keep Mira moving.'
            : !close
              ? 'Return to Mira on the path · ' + Math.round(Math.hypot(u, v - p.walk)) + ' m away.'
              : 'Lead Mira south ' +
                (stop === 21 ? 'to the first aid box.' : 'to the wagon.') +
                ' Stay within 7 m · ' +
                Math.ceil(stop - p.walk) +
                ' m left.',
          p.walk >= stop,
        )
      }
      case 'bandage':
        return objective(
          'Mira needs a bandage. Human · G by the red medical box midway along the trail.',
          human && near(21, 2.6, 1.85) && a.use,
        )
      case 'safe':
        return objective(
          'Human · G by the wagon to settle Mira safely.',
          human && near(40, 2.5) && a.use,
        )
    }
  }
  switch (s) {
    case 'survey':
      return objective(
        'Eagle · Fly over the striped camp flags, 3–25 m above camp.',
        air && near(34, 9) && h > 3 && h < 25,
      )
    case 'wreck':
      return objective(
        'Brake with S, land with L by the wagon. Wolf · G to inspect its torn harness.',
        wolf && near(32, 3) && a.use,
      )
    case 'kit':
      return objective(
        'Wolf · G by the brass tool case. A key slid under the fallen beams.',
        wolf && near(13, 2.6) && a.use,
      )
    case 'key':
      return objective(
        'Rabbit · Hold C north under the debris. G at the brass key.',
        rabbit && a.crouch && near(8, 1.1) && a.use,
      )
    case 'storage':
      return objective(
        'Back south out of the rubble. Human · G by the banded chest to recover the gear.',
        human && near(13, 2.45, -1.6) && a.use,
      )
    case 'repair':
      return objective(
        'Human · Walk north through the side aisle. G at the bridge crank to fit the gear.',
        human && near(-2, 2.5, -1.66) && a.use,
      )
    case 'wind': {
      if (!human || !near(-2, 2.5, -1.66))
        return 'Human · Return to the crank on the south bank to lower the bridge.'
      const aligned = angle < 0.34
      if (a.use && aligned) p.teeth++
      return objective(
        'Human · ' +
          (aligned ? 'G now!' : 'Wait for the brass arm to point up.') +
          ' Ratchet ' +
          p.teeth +
          '/3',
        p.teeth === 3,
      )
    }
    case 'cross':
      return objective(
        'Human · Start at the south end by the crank. Walk north onto the bridge.',
        human && near(-3.6, 1.8),
      )
    case 'crossing':
      if (!human || Math.abs(u) > 2.1 || v > 1) {
        p.step = 'cross'
        return 'Restart at the crank on foot.'
      }
      return objective('Walk north down the centre of the bridge.', near(-12, 2))
    case 'span':
      if (!human || Math.abs(u) > 2.1 || v > -3) {
        p.step = 'cross'
        return 'Return to the bridge on foot.'
      }
      return objective('Continue across to the north landing.', v < -20)
    case 'launch':
      return objective(
        'Eagle · Launch north from the far bank with Space. Climb toward Cloud Bastion.',
        air && v < -20 && v > -48 && Math.abs(u) < 9 && h > 1.5,
      )
    case 'approach':
      return objective(
        !air
          ? 'Eagle · Launch with Space and enter Cloud Bastion from the south.'
          : 'Eagle · Fly north to Cloud Bastion. Aim 3 m above the deck · ' +
              Math.round(a.y - tower.y - deck) +
              ' m now. S brakes.',
        air &&
          Math.hypot(a.x - tower.x, a.z - tower.z - 4) < 4.6 &&
          a.y > tower.y + deck &&
          a.y < tower.y + deck + 7,
      )
    case 'journal':
      return objective(
        a.form !== 'eagle' || a.y < tower.y + deck - 1
          ? 'Return as Eagle to the gold landing circle at Cloud Bastion.'
          : 'Eagle · L to land in the circle. G to retrieve the red journal on the right.',
        a.grounded &&
          a.form === 'eagle' &&
          Math.abs(a.y - tower.y - deck) < 0.4 &&
          Math.hypot(a.x - tower.x - 1.48, a.z - tower.z - 2) < 2.55 &&
          a.use,
      )
    default:
      return 'Follow the marked trail.'
  }
}
