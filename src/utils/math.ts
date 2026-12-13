export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)
