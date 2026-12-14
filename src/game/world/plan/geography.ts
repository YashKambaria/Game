import { aetheria } from './aetheria.ts'
import { solara } from './solara.ts'
import { mythoria } from './mythoria.ts'
import { isles } from './isles.ts'

export const worldSeed = 52107
export const lands = [aetheria(worldSeed), solara(worldSeed), mythoria(worldSeed), isles(worldSeed)]
