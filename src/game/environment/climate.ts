import * as T from 'three'
import { ease, smooth } from '../../utils/math'
import { useGame } from '../../stores/game'

export const cycle = { seconds: 1200, start: 9.5, weatherInterval: 155 }
export const weather = {
  Clear: { cloud: 0, rain: 0, mist: 0 },
  Cloudy: { cloud: 0.82, rain: 0, mist: 0.16 },
  'Light rain': { cloud: 1, rain: 1, mist: 0.36 },
  Fog: { cloud: 0.5, rain: 0, mist: 1 },
}
export type Weather = keyof typeof weather
export const forecasts = Object.keys(weather) as Weather[]
const palette = {
  sky: new T.Color('#369fed'),
  night: new T.Color('#081637'),
  dusk: new T.Color('#675993'),
  horizon: new T.Color('#d7f1ff'),
  sunset: new T.Color('#ffa662'),
  dark: new T.Color('#364674'),
  cloud: new T.Color('#91a9ba'),
  fog: new T.Color('#b5dded'),
  warm: new T.Color('#ffb581'),
  white: new T.Color('#ffedcc'),
  blue: new T.Color('#a4c6ff'),
  ambient: new T.Color('#c6e4ff'),
}
// Simulation values and shader uniforms are mutated in place. UI changes only on explicit input.
export const climate = {
  hour: cycle.start,
  elapsed: 0,
  frozen: false,
  manual: null as Weather | null,
  forecast: 'Clear' as Weather,
  rain: 0,
  cloud: 0,
  mist: 0,
  day: 1,
  dusk: 0,
  sun: new T.Vector3(),
  zenith: new T.Color(),
  horizon: new T.Color(),
  fog: new T.Color(),
  light: new T.Color(),
  ambient: new T.Color(),
}
export const uniforms = {
  uFog: { value: climate.fog },
  uDensity: { value: 0.0112 },
  uTime: { value: 0 },
  uDay: { value: 1 },
  uRain: { value: 0 },
  uCloud: { value: 0 },
  uSun: { value: climate.sun },
  uSky: { value: climate.zenith },
  uHorizon: { value: climate.horizon },
}
export function clockText() {
  const t = Math.floor(climate.hour * 60)
  return [Math.floor(t / 60), t % 60].map((n) => String(n).padStart(2, '0')).join(':')
}
export function advance(dt: number) {
  const c = climate,
    p = palette
  if (useGame.getState().paused) dt = 0
  c.elapsed += dt
  if (!c.frozen) c.hour = (c.hour + (24 * dt) / cycle.seconds) % 24
  c.forecast = c.manual ?? forecasts[Math.floor(c.elapsed / cycle.weatherInterval) % forecasts.length]
  const target = weather[c.forecast]
  const blend = ease(0.48, dt)
  c.rain += (target.rain - c.rain) * blend
  c.cloud += (target.cloud - c.cloud) * blend
  c.mist += (target.mist - c.mist) * blend
  const angle = ((c.hour - 6) * Math.PI) / 12,
    alt = Math.sin(angle)
  c.day = smooth(-0.18, 0.32, alt)
  c.dusk = 1 - smooth(0.03, 0.39, Math.abs(alt))
  c.sun.set(Math.cos(angle), alt * 0.9, -0.34).normalize()
  c.zenith
    .copy(p.night)
    .lerp(p.sky, c.day)
    .lerp(p.dusk, c.dusk * 0.68)
    .lerp(p.cloud, c.cloud * 0.83 * c.day)
  c.horizon
    .copy(p.dark)
    .lerp(p.horizon, c.day)
    .lerp(p.sunset, c.dusk)
    .lerp(p.cloud, c.cloud * 0.8 * c.day)
  c.fog
    .copy(p.dark)
    .lerp(p.fog, c.day)
    .lerp(p.warm, 0.78 * c.dusk)
    .lerp(p.cloud, c.cloud * 0.65 * c.day)
  c.light.copy(p.blue).lerp(p.white, c.day).lerp(p.sunset, c.dusk)
  c.ambient
    .copy(p.blue)
    .lerp(p.ambient, c.day)
    .lerp(p.warm, c.dusk * 0.57)
  uniforms.uDensity.value = 0.0112 + c.mist * 0.028 + (1 - c.day) * 0.005 + c.cloud * 0.003
  uniforms.uTime.value = c.elapsed
  uniforms.uDay.value = c.day
  uniforms.uRain.value = c.rain
  uniforms.uCloud.value = c.cloud
}

// R3F copies scalar uniform records passed as props. Attach the shared records directly.
export function linkClimate(material: T.ShaderMaterial | null) {
  if (material) Object.assign(material.uniforms, uniforms)
}
