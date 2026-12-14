import { land } from './land.ts'

export function aetheria(worldSeed: number) {
  const group = land('aetheria', 'Aetheria', [-1000, -1000], [-6, -44], worldSeed)
  group.region(
    'crown',
    'Cloudbreak Range',
    'alpine',
    [3, -23],
    [0, 620, 3, 0.62],
    [
      [-31, -15],
      [-36, -23],
      [-28, -26],
      [-22, -35],
      [-17, -31],
      [-6, -36],
      [2, -31],
      [8, -38],
      [19, -34],
      [22, -25],
      [30, -20],
      [26, -13],
      [14, -8],
      [2, -11],
      [-9, -6],
      [-18, -13],
    ],
  )
  group.region(
    'greenwood',
    'Rainwood',
    'forest',
    [-22, 2],
    [0, 230, 12, 0.88],
    [
      [-31, -15],
      [-18, -13],
      [-9, -6],
      [-12, 6],
      [-5, 15],
      [-10, 24],
      [-22, 28],
      [-25, 21],
      [-32, 16],
      [-30, 9],
      [-39, 5],
      [-35, -6],
      [-29, -8],
    ],
  )
  group.region(
    'heartlands',
    'Verdant Basin',
    'meadow',
    [5, 4],
    [-5, 145, 16, 0.64],
    [
      [-9, -6],
      [2, -11],
      [14, -8],
      [24, -4],
      [22, 8],
      [26, 17],
      [21, 24],
      [9, 25],
      [-2, 22],
      [-10, 24],
      [-5, 15],
      [-12, 6],
    ],
  )
  group.region(
    'fen',
    'Silverfen',
    'marsh',
    [30, 6],
    [0, 38, 17, 0.94],
    [
      [26, -13],
      [34, -10],
      [39, -1],
      [34, 4],
      [38, 13],
      [31, 20],
      [26, 17],
      [22, 8],
      [24, -4],
      [14, -8],
    ],
  )
  group.region(
    'strand',
    'Sunlit Strand',
    'coast',
    [8, 31],
    [0, 55, 19, 0.73],
    [
      [-22, 28],
      [-10, 24],
      [-2, 22],
      [9, 25],
      [21, 24],
      [26, 17],
      [31, 20],
      [30, 28],
      [21, 29],
      [16, 38],
      [5, 34],
      [-8, 39],
      [-14, 33],
    ],
  )
  group.range('Cloudbreak', [-27, -21], [-18, -25], [-9, -20], [3, -23], [13, -27], [21, -19])
  group.river(
    'Silverflow',
    [5, -22],
    [7, -15],
    [4, -10],
    [11, -5],
    [13, 0],
    [19, 3],
    [22, 8],
    [28, 11],
    [31, 9],
    [38, 13],
  )
  group.river(
    'Alder Run',
    [-18, -22],
    [-15, -17],
    [-18, -13],
    [-17, -5],
    [-24, 3],
    [-21, 11],
    [-25, 21],
  )
  group.link('crown', 'greenwood', 'pass')
  group.link('greenwood', 'heartlands')
  group.link('heartlands', 'fen')
  group.link('heartlands', 'strand')
  group.link('fen', 'strand')
  return group
}
