export const STEP = 1 / 60
export const presets = {
  low: { dpr: 1, shadows: 1024, grass: 0.45, range: 34, particles: 0.45, reflection: 256 },
  high: { dpr: 1.5, shadows: 2048, grass: 1, range: 49, particles: 0.8, reflection: 512 },
  ultra: { dpr: 2, shadows: 3072, grass: 1, range: 70, particles: 1, reflection: 768 },
}
export type Quality = keyof typeof presets
