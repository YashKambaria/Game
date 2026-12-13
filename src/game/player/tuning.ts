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
export const costs = {
  rabbit: 7,
  wolf: 9,
  scent: 9,
  howl: 5,
  vision: 1.25,
  launch: 5,
  flight: 2.2,
  boost: 5.5,
  climb: 1.8,
  glide: 0,
  recover: 13,
}
export const tracking = { duration: 14, cooldown: 19, howlCooldown: 6 }
export const flight = {
  launchTime: 1.06,
  ceiling: 36,
  border: 62,
  cruise: 12,
  forward: 15,
  powered: 20,
  dive: 30,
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
