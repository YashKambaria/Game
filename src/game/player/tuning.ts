// Speeds in metres per second, rates per second, angles in radians.
export const bindings = {
  scent: 'KeyE',
  howl: 'KeyR',
  vision: 'KeyN',
  glide: 'KeyG',
  land: 'KeyL',
  lower: 'KeyC',
  stretch: 'KeyX',
}
export { costs } from '../resources/config.ts'
export const tracking = { duration: 14, cooldown: 19, howlCooldown: 6 }
export const flight = {
  launchTime: 1.06,
  ceiling: 36,
  border: 62,
  cruise: 12,
  forward: 15,
  powered: 20,
  dive: 30,
  pursuit: 45,
  attackDive: 65,
  attackAcceleration: 165,
  attackLift: 225,
  impact: {
    safeSpeed: 8,
    damageScale: 0.85,
    maxDamage: 48,
    disruption: 0.45,
    clearTime: 0.6,
    retention: 0.55,
  },
  diveForward: 26,
  waterClearance: 0.45,
  acceleration: 10,
  drag: 0.022,
  turnRate: 1.95,
  bank: 0.55,
  gravity: 12,
  verticalAcceleration: 17,
  climb: 7.7,
  glideMin: 7,
  glideCruise: 11,
  sink: 1.25,
  diveAcceleration: 19,
  maxDescent: 14,
  landingSlope: 0.72,
}
export const lower = (keys: Set<string>) =>
  keys.has('ControlLeft') || keys.has('ControlRight') || keys.has(bindings.lower)
export const sprint = (keys: Set<string>) => keys.has('ShiftLeft') || keys.has('ShiftRight')
