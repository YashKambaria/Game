import { land } from './land.ts'

export function isles(worldSeed: number) {
  const group = land('isles', 'Shattered Isles', [400, 7500], [0, 47], worldSeed)
  group.region(
    'palm',
    'Monsoon Isle',
    'jungle',
    [-17, -9],
    [0, 310, 26, 0.94],
    [
      [-38, -10],
      [-30, -18],
      [-26, -30],
      [-15, -25],
      [-8, -32],
      [-6, -22],
      [2, -16],
      [-5, -6],
      [-4, 4],
      [-16, 8],
      [-22, 3],
      [-31, 7],
      [-29, -3],
    ],
  )
  group.region(
    'lagoon',
    'Lagoon Steps',
    'reef',
    [22, -3],
    [-25, 65, 27, 0.81],
    [
      [10, -13],
      [16, -19],
      [23, -14],
      [32, -18],
      [30, -10],
      [39, -5],
      [31, 1],
      [34, 9],
      [24, 6],
      [18, 14],
      [12, 3],
      [15, -2],
    ],
  )
  group.region(
    'atoll',
    'Pearl Atoll',
    'coast',
    [0, 26],
    [0, 32, 28, 0.76],
    [
      [-17, 21],
      [-10, 13],
      [-4, 16],
      [4, 12],
      [11, 20],
      [9, 30],
      [3, 39],
      [-4, 32],
      [-12, 34],
      [-9, 28],
    ],
  )
  group.range('Mist Peaks', [-24, -14], [-16, -17], [-11, -9])
  group.river('Orchid Run', [-17, -14], [-21, -8], [-17, -4], [-19, 1], [-16, 8])
  group.link('palm', 'lagoon', 'channel')
  group.link('lagoon', 'atoll', 'channel')
  return group
}
