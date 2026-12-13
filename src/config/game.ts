export const STEP = 1 / 60
export const presets = {
  low: { dpr: 1, shadows: 1024, grass: 0.42 },
  high: { dpr: 1.5, shadows: 2048, grass: 1 },
  ultra: { dpr: 2, shadows: 3072, grass: 1 },
}
export type Quality = keyof typeof presets
