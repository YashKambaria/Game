import { elevation, inset, paint } from './field.ts'

// Zip the two rings by progress along each side. Both diagonals at a corner
// share a radial edge. No legacy triangles are duplicated in the outer cells.
export function stitch(cells: number, positions: number[], colors: number[], indices: number[]) {
  const count = inset,
    side = cells + 1,
    first = positions.length / 3
  const inner = (edge: number, i: number) =>
    [i, cells + i * side, side * side - 1 - i, (cells - i) * side][edge]
  const outer = (edge: number, i: number) => first + ((edge * count + i) % (4 * count))
  const start = indices.length
  for (let edge = 0; edge < 4; edge++) {
    for (let k = 0; k < count; k++) {
      const t = -inset + k * 2
      const x = [t, inset, -t, -inset][edge],
        z = [-inset, t, inset, -t][edge]
      const y = elevation(x, z)
      positions.push(x, y, z)
      colors.push(...paint(x, z, y, 1))
    }
    let i = 0,
      k = 0
    while (i < cells || k < count) {
      const a = inner(edge, i),
        b = outer(edge, k)
      if ((i + 1) * count <= (k + 1) * cells && i < cells) indices.push(a, inner(edge, ++i), b)
      else indices.push(a, outer(edge, ++k), b)
    }
  }
  // Small strip only. Most lookups use the direct grid interpolation.
  return function sampleStrip(x: number, z: number) {
    const edge = Math.abs(x) > Math.abs(z) ? (x > 0 ? 1 : 3) : z > 0 ? 2 : 0
    const begin = start + edge * 3 * (cells + count)
    for (let k = begin; k < begin + 3 * (cells + count); k += 3) {
      const a = indices[k] * 3,
        b = indices[k + 1] * 3,
        c = indices[k + 2] * 3
      const px = positions[a],
        pz = positions[a + 2],
        u = positions[b] - px,
        v = positions[b + 2] - pz,
        s = positions[c] - px,
        t = positions[c + 2] - pz
      const det = u * t - v * s
      const f = ((x - px) * t - (z - pz) * s) / det,
        g = ((z - pz) * u - (x - px) * v) / det
      if (f >= -1e-6 && g >= -1e-6 && f + g <= 1.000001)
        return (1 - f - g) * positions[a + 1] + f * positions[b + 1] + g * positions[c + 1]
    }
    return elevation(x, z)
  }
}
