import type { Bounds, Point } from './coordinates.ts'

export const biomes = {
  forest: ['Temperate forest', '#5c995e'],
  meadow: ['Grasslands', '#b5ba66'],
  alpine: ['Alpine', '#88979a'],
  marsh: ['Wetlands', '#60a699'],
  coast: ['Coast', '#e0be80'],
  desert: ['Desert', '#e2a452'],
  canyon: ['Canyon', '#bf6742'],
  volcanic: ['Volcanic', '#8f5050'],
  tundra: ['Ice fields', '#c4e0e4'],
  enchanted: ['Arcane forest', '#9076b1'],
  ruins: ['Ancient cities', '#c791ae'],
  sky: ['Sky islands', '#b4a1d7'],
  jungle: ['Tropical forest', '#419784'],
  reef: ['Coral shore', '#80c7bc'],
  ocean: ['Open ocean', '#13364a'],
} as const
export type Biome = keyof typeof biomes
export type Status = 'existing' | 'partial' | 'planned'
export interface Territory {
  id: string
  name: string
  bounds: Bounds
  seed: number
  status: Status
}
export interface Continent extends Territory {
  kind: 'land' | 'ocean'
  label: Point
}
export interface Region extends Territory {
  continent: string
  biome: Biome
  polygon: readonly Point[]
  anchor: Point
  elevation: readonly [min: number, max: number]
  temperature: number // reference °C
  moisture: number // relative wetness 0–1
}
export interface Subregion extends Territory {
  region: string
}
export type Access = 'small-body' | 'squeeze' | 'dive' | 'climb' | 'strength' | 'flight'
export interface Landmark {
  id: string
  name: string
  subregion: string
  point: Point
  status: Status
  required?: Access
  radius?: number
}
export interface Connection {
  from: string
  to: string
  kind: 'trail' | 'pass' | 'sea' | 'air' | 'channel'
  required?: Access
}
export interface Feature {
  name: string
  kind: 'range' | 'river'
  points: readonly Point[]
}
export interface World {
  id: string
  bounds: Bounds
  seed: number
  expansion: Bounds
  continents: Continent[]
  regions: Region[]
  subregions: Subregion[]
  landmarks: Landmark[]
  connections: Connection[]
  features: Feature[]
}

// Geography can span cells and a cell can straddle biomes.
export interface TerrainSource {
  heightAt(point: Point): number
  blendAt(point: Point): readonly { biome: Biome; weight: number }[]
}
// Worker dispatch and main-thread attachment are separate lifecycle events.
export interface ChunkSource<Request, Data, Resource extends { dispose(): void }> {
  send(job: Request): void
  attach(cell: Point, data: Data): Resource
}
export interface WorldEdit<T> {
  id: string
  generatorVersion: number
  position: Point
  targetId: string
  change: T
}
