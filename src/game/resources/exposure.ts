import { clamp, ease, smooth } from '../../utils/math.ts'
import { climateAt } from '../world/plan/frontiers.ts'
import { wood } from '../world/basin/routes.ts'
import { forestWeight } from '../world/region.ts'
import type { Adaptation } from '../creatures/registry.ts'

export const thermal = {
  cold: 7,
  heat: 29,
  coldSpan: 24,
  heatSpan: 19,
  nightDrop: 5,
  solarGain: 8,
  rainDrop: 3,
  shadeCooling: 0.8,
  buildup: 18,
  relief: 12,
  warning: 0.12,
  food: 0.5,
  water: 0.7,
  effort: 0.25,
  recovery: 0.3,
}
type Profile = { temperature: number; moisture: number; heat: number; cold: number }
export const profiles = {
  desert: { temperature: 36, moisture: 0.1, heat: 1, cold: 1 },
  frozen: { temperature: -16, moisture: 0.4, heat: 1, cold: 1 },
  aquatic: { temperature: 10, moisture: 1, heat: 0.4, cold: 1.35 },
  volcanic: { temperature: 45, moisture: 0.18, heat: 1.15, cold: 1 },
} satisfies Record<string, Profile>
export type Simulation = 'local' | keyof typeof profiles
export const simulation = { profile: 'local' as Simulation, diagnostics: false }
type Weather = { hour: number; cloud: number; rain: number; mist: number }
type Position = { x: number; y: number; z: number }
export function conditions(
  p: Position,
  weather: Weather,
  altitude: number,
  mode: Simulation = 'local',
) {
  const { x, y, z } = p
  const region = climateAt(x, z, y)
  const profile = mode === 'local' ? undefined : profiles[mode]
  const temperature = profile ? profile.temperature - 0.04 * Math.max(0, y) : region.temperature
  const moisture = clamp(
    (profile?.moisture ?? region.moisture) + 0.24 * weather.rain + 0.12 * weather.mist,
    0,
    1,
  )
  const fringe = smooth(54, 84, Math.max(Math.abs(x), Math.abs(z)))
  const canopy = forestWeight(x, z) * (1 - fringe) + Math.max(wood(x, z), region.forest) * fringe
  const shade = canopy * (1 - smooth(3, 13, altitude))
  const sun = -Math.cos((weather.hour * Math.PI) / 12)
  const direct = Math.max(0, sun) * (1 - 0.85 * weather.cloud) * (1 - thermal.shadeCooling * shade)
  const effective =
    temperature +
    thermal.solarGain * direct +
    thermal.nightDrop * Math.min(0, sun) -
    thermal.rainDrop * weather.rain -
    weather.mist
  const heat = clamp(
    ((effective - thermal.heat) / thermal.heatSpan) * (1 + 0.25 * moisture) * (profile?.heat ?? 1),
    0,
    1,
  )
  const cold = clamp(
    ((thermal.cold - effective) / thermal.coldSpan) * (1 + 0.2 * moisture) * (profile?.cold ?? 1),
    0,
    1,
  )
  return { effective, moisture, shade, heat, cold }
}
export type Stress = { heat: number; cold: number }
export function adapt(v: Stress, site: Stress, profile: Adaptation, speed: number, dt: number) {
  const effort = clamp(speed / 10, 0, 1)
  const heat = site.heat * (1 - profile.heatResistance) * (0.8 + 0.2 * effort)
  const cold = site.cold * (1 - profile.coldResistance) * (1 - 0.3 * effort)
  for (const key of ['heat', 'cold'] as const) {
    const target = key === 'heat' ? heat : cold
    v[key] += (target - v[key]) * ease(1 / (target > v[key] ? thermal.buildup : thermal.relief), dt)
    if (v[key] < 1e-6) v[key] = 0
  }
}
