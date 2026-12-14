import { extent, seedFor, square, targets, type Point } from './coordinates.ts'
import type { Access, Biome, Connection, Continent, Feature, Region } from './model.ts'

// Author coastlines and shared edges locally in 100 m units. Export metres only.
export function land(id: string, name: string, center: Point, label: Point, worldSeed: number) {
  const project = ([u, v]: Point): Point => [center[0] + u * 100, center[1] + v * 100]
  const seed = seedFor(worldSeed, id)
  const continent: Continent = {
    id,
    name,
    seed,
    kind: 'land',
    status: 'planned',
    bounds: square(center, targets.continent),
    label: project(label),
  }
  const regions: Region[] = [],
    features: Feature[] = [],
    connections: Connection[] = []
  return {
    continent,
    regions,
    features,
    connections,
    region(
      key: string,
      title: string,
      biome: Biome,
      anchor: Point,
      climate: [lowMetres: number, highMetres: number, degreesC: number, moisture: number],
      outline: Point[],
    ) {
      const polygon = outline.map(project)
      const [low, high, temperature, moisture] = climate
      regions.push({
        id: key,
        name: title,
        biome,
        continent: id,
        seed: seedFor(seed, key),
        status: 'planned',
        anchor: project(anchor),
        elevation: [low, high],
        temperature,
        moisture,
        polygon,
        bounds: extent(polygon),
      })
    },
    range(name: string, ...points: Point[]) {
      features.push({ kind: 'range', name, points: points.map(project) })
    },
    river(name: string, ...points: Point[]) {
      features.push({ kind: 'river', name, points: points.map(project) })
    },
    link(from: string, to: string, kind: Connection['kind'] = 'trail', required?: Access) {
      connections.push({ from, to, kind, required })
    },
  }
}
