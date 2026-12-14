import { land } from './land.ts'

export function mythoria(worldSeed: number) {
  const group = land('mythoria', 'Mythoria', [8600, -3400], [0, -44], worldSeed)
  group.region(
    'aerie',
    'Floating Aeries',
    'sky',
    [19, -29],
    [350, 770, 0, 0.7],
    [
      [6, -25],
      [10, -34],
      [18, -32],
      [26, -39],
      [33, -30],
      [29, -24],
      [22, -25],
      [15, -20],
    ],
  )
  group.region(
    'wyrm',
    'Wyrm Heights',
    'alpine',
    [-11, -19],
    [0, 700, 5, 0.63],
    [
      [-31, -9],
      [-35, -19],
      [-23, -22],
      [-18, -35],
      [-9, -29],
      [-3, -34],
      [5, -26],
      [1, -20],
      [13, -14],
      [18, -6],
      [8, 0],
      [-7, -5],
      [-19, -2],
    ],
  )
  group.region(
    'veil',
    'Veilwood',
    'enchanted',
    [-14, 10],
    [0, 230, 15, 0.9],
    [
      [-31, -9],
      [-19, -2],
      [-7, -5],
      [8, 0],
      [5, 13],
      [12, 22],
      [1, 30],
      [-9, 37],
      [-13, 28],
      [-25, 31],
      [-22, 22],
      [-33, 15],
      [-30, 5],
      [-39, 1],
    ],
  )
  group.region(
    'archive',
    'Opaline Cities',
    'ruins',
    [23, 12],
    [0, 170, 17, 0.67],
    [
      [18, -6],
      [28, -11],
      [33, -3],
      [31, 5],
      [40, 10],
      [34, 20],
      [24, 18],
      [18, 29],
      [12, 22],
      [5, 13],
      [8, 0],
    ],
  )
  group.range('Dragonspine', [-25, -14], [-16, -21], [-7, -17], [4, -11], [11, -7])
  group.river(
    'Glasswater',
    [-8, -18],
    [-4, -12],
    [-7, -5],
    [1, 3],
    [0, 11],
    [5, 13],
    [12, 12],
    [17, 15],
    [24, 18],
  )
  group.link('wyrm', 'aerie', 'air', 'flight')
  group.link('wyrm', 'veil', 'pass')
  group.link('veil', 'archive')
  return group
}
