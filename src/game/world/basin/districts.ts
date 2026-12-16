import { smooth } from '../../../utils/math.ts'
import type { Roof } from '../../environment/shelter.ts'

type Role = 'villager' | 'worker' | 'merchant' | 'explorer' | 'ranger' | 'researcher'
export type Routine = {
  role: Role
  scale: number
  start: [number, number]
  end: [number, number]
  task: 'Work' | 'Sit' | 'Idle'
  yaw: number
  floor: number
}
type Part = [name: string, x: number, z: number, yaw?: number]
export type District = {
  name: string
  x: number
  z: number
  y: number
  parts: Part[]
  residents: Routine[]
}
const east = Math.PI / 2,
  south = Math.PI
export const hamlet: District = {
  name: 'Orchard Row',
  x: -42,
  z: 194,
  y: 6.2,
  parts: [
    ['Wagon', -6.5, 8.85, -0.53],
    ['Freight', 5.07, -2.78, -0.17],
    ['Freight', -12.14, 4, east],
    ['Hearth', -10, -6],
    ['Belfry', 0, -8],
    ['Pottery', 9, -7],
    ['Bazaar', -9, 4, east],
    ['Well', -1, 4],
    ['Seat', -4.8, 1],
    ['Pavers', -12, -1, east],
    ['Pavers', -7, -1, east],
    ['Pavers', -2, -1, east],
    ['Pavers', 3, -1, east],
    ['Pavers', 8, -1, east],
    ['Pavers', 0, -5],
    ['Pavers', 3, 0.8],
    ['Pavers', 3, 5.8],
    ['Pavers', 3, 10.8],
  ],
  residents: [
    {
      role: 'villager',
      scale: 0.96,
      start: [-4.8, 1.17],
      end: [-4.8, 5.6],
      task: 'Sit',
      yaw: south,
      floor: 0,
    },
    {
      role: 'merchant',
      scale: 1.04,
      start: [-8.99, 2.9],
      end: [-8.99, 5.33],
      task: 'Work',
      yaw: -east,
      floor: 0,
    },
    {
      role: 'worker',
      scale: 1.02,
      start: [-0.96, 1.93],
      end: [6.5, 1.93],
      task: 'Idle',
      yaw: south,
      floor: 0,
    },
  ],
}
export const station: District = {
  name: 'Rainwood Survey',
  x: -1094,
  z: 558,
  y: 28.1,
  parts: [
    ['CanopyLab', 0, 8, south],
    ['CanopyLabGlass', 0, 8, south],
    ['Ranger', 10, -1, -east],
    ['RangerGlass', 10, -1, -east],
    ['TrailMap', -5.4, -5.19],
    ['Lookout', -10, -2],
    ['Treads', -10, -2],
    ['StairSlope', -10, -2],
    ['Seat', 4, 3.3],
    ['Walkway', 0, -15],
    ['Walkway', 0, -10],
    ['Walkway', 0, -5],
    ['Walkway', 0, 0],
    ['Walkway', -6, -1, east],
    ['Walkway', 2, -1, east],
  ],
  residents: [
    { role: 'ranger', scale: 1.06, start: [4, 3.13], end: [4, -5], task: 'Sit', yaw: 0, floor: 0 },
    {
      role: 'researcher',
      scale: 0.955,
      start: [-2.54, 8.65],
      end: [2.54, 8.65],
      task: 'Work',
      yaw: south,
      floor: 0.055,
    },
    {
      role: 'explorer',
      scale: 1,
      start: [-2.92, 1.2],
      end: [-2.92, -9],
      task: 'Idle',
      yaw: south,
      floor: 0,
    },
  ],
}
export const ruins: District = {
  name: 'Sunken Court',
  x: -354,
  z: -94,
  y: 6,
  parts: [
    ['Solarium', 0, -7],
    ['Bastion', -11, -2],
    ['Curtain', 0, 5],
    ['Viaduct', 0, 14, east],
    ['Pilgrim', 0, -5],
    ['Pilgrim', 0, 1],
    ['Pilgrim', 0, 21],
    ['Pilgrim', -11, 2, east],
    ['Pilgrim', -5, 2, east],
  ],
  residents: [],
}
export const districts = [hamlet, station, ruins]
export const roles = districts.flatMap((d) => d.residents.map((r) => r.role))

// Grade the existing two-metre lattice. Both collision and rendering sample this surface.
export function foundation(x: number, z: number, base: number) {
  for (const d of districts) {
    const u = Math.abs(x - d.x),
      v = z - d.z
    if (u > 22 || Math.abs(v) > (d === ruins ? 30 : 23)) continue
    const pad =
      smooth(22, 16, u) *
      smooth(d === ruins && v > 0 ? 30 : 23, d === ruins && v > 0 ? 26 : 16, Math.abs(v))
    const trench = d === ruins ? 4.8 * smooth(6, 2, Math.abs(v - 14)) * smooth(18, 10, u) : 0
    return base + (d.y - base - trench) * pad
  }
  return base
}

export function roofs(d: District) {
  const list: Roof[] = []
  for (const [id, u, v] of d.parts) {
    const add = (halfX: number, halfZ: number, top: number, pitchX = 0, pitchZ = 0, dz = 0) =>
      list.push({ x: d.x + u, z: d.z + v + dz, halfX, halfZ, peak: d.y + top, pitchX, pitchZ })
    switch (id) {
      case 'Hearth':
        add(3.99, 3.56, 6.65, 3.3 / 3.94)
        break
      case 'Belfry':
        add(4.5, 3.76, 6.93, 2.91 / 4.39)
        add(2.15, 2.15, 10.13, 0, 0, 1.54)
        break
      case 'Pottery':
        add(4.3, 3.66, 5.56, 2.22 / 4.2)
        add(3.06, 0.94, 3.08, 0, 0, 3.91)
        break
      case 'Bazaar':
        add(2.2, 3.375, 3.83, 0.45)
        break
      case 'TrailMap':
        add(1.47, 0.66, 2.86)
        break
      case 'Well':
        add(1.52, 1.19, 3.88, 0.6)
        break
      case 'CanopyLab':
        add(6.12, 4.3, 3.76)
        break
      case 'Ranger':
        add(4, 4.57, 3.36)
        break
      case 'Lookout':
        add(3.235, 2.885, 13.9)
        break
    }
  }
  return list
}
