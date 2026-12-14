import { land } from './land.ts'

export function solara(worldSeed: number) {
  const group = land('solara', 'Solara', [-10300, -5900], [0, -44], worldSeed)
  group.region(
    'frost',
    'Frostmarch',
    'tundra',
    [-8, -30],
    [0, 920, -13, 0.54],
    [
      [-27, -22],
      [-25, -32],
      [-16, -39],
      [-12, -35],
      [-5, -39],
      [2, -34],
      [9, -38],
      [15, -29],
      [25, -26],
      [21, -19],
      [9, -22],
      [-1, -17],
      [-13, -21],
    ],
  )
  group.region(
    'divide',
    'Pale Divide',
    'alpine',
    [4, -12],
    [0, 850, 2, 0.43],
    [
      [-27, -22],
      [-13, -21],
      [-1, -17],
      [9, -22],
      [21, -19],
      [30, -14],
      [26, -6],
      [16, -7],
      [7, -3],
      [-8, -5],
      [-19, -8],
      [-29, -5],
      [-35, -15],
    ],
  )
  group.region(
    'gorge',
    'Ochre Narrows',
    'canyon',
    [1, 4],
    [0, 370, 17, 0.3],
    [
      [-29, -5],
      [-19, -8],
      [-8, -5],
      [7, -3],
      [16, -7],
      [26, -6],
      [20, 5],
      [9, 12],
      [-2, 9],
      [-16, 14],
      [-25, 8],
      [-36, 5],
    ],
  )
  group.region(
    'dunes',
    'Amber Dunes',
    'desert',
    [-9, 23],
    [0, 140, 27, 0.08],
    [
      [-25, 8],
      [-16, 14],
      [-2, 9],
      [9, 12],
      [20, 5],
      [16, 18],
      [21, 27],
      [8, 31],
      [4, 39],
      [-7, 34],
      [-19, 38],
      [-23, 29],
      [-33, 25],
      [-37, 17],
    ],
  )
  group.region(
    'caldera',
    'Cinder Coast',
    'volcanic',
    [29, 12],
    [0, 480, 24, 0.24],
    [
      [26, -6],
      [35, -3],
      [32, 5],
      [39, 11],
      [34, 16],
      [36, 22],
      [28, 28],
      [21, 27],
      [16, 18],
      [20, 5],
    ],
  )
  group.range('Pale Divide', [-24, -14], [-14, -16], [-5, -11], [6, -13], [19, -14])
  group.range('Cinder Cones', [26, 5], [30, 12], [26, 19])
  group.river('Sunwash', [-10, -12], [-14, -8], [-11, -2], [-20, 2], [-22, 6], [-29, 3], [-36, 5])
  group.link('frost', 'divide', 'pass', 'climb')
  group.link('divide', 'gorge', 'pass')
  group.link('gorge', 'dunes')
  group.link('gorge', 'caldera', 'pass')
  return group
}
