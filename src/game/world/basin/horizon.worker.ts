import { inletEdge, elevation, paint, waterLevel } from './field'
import { topology, resolution } from '../stream/generate'

// Static, collision-free relief at 8 m spacing on mountain ridges and 16 m elsewhere, with full boundary samples
// wherever a streamed tile could replace a section.
self.onmessage = ({ data: { size, limit } }: MessageEvent<{ size: number; limit: number }>) => {
  const radius = Math.ceil(limit / size)
  const indices: number[] = [],
    positions: number[] = [],
    colors: number[] = []
  const ranges: [string, number, number, number, number][] = []
  const pattern = topology(8),
    ridge = topology(4)
  const simple: number[] = []
  const stride = resolution + 1
  for (let z = 0; z < resolution; z += 8)
    for (let x = 0; x < resolution; x += 8) {
      const a = z * stride + x,
        b = a + 8,
        c = a + 8 * stride
      simple.push(a, c, b, b, c, c + 8)
    }
  const map = new Int32Array(stride * stride)
  for (let j = -radius - 7; j < radius + 7; j++)
    for (let i = -radius - 7; i < radius + 7; i++) {
      const start = indices.length
      map.fill(-1)
      const cell = Math.max(Math.abs(i + 0.5), Math.abs(j + 0.5))
      for (const k of cell > radius + 1 ? simple : j < -2 && cell <= radius ? ridge : pattern) {
        if (map[k] < 0) {
          const x = i * size + ((k % stride) * size) / resolution,
            z = j * size + (Math.floor(k / stride) * size) / resolution
          const y = elevation(x, z),
            level = waterLevel(x, z)
          map[k] = positions.length / 3
          // At the far scenery boundary, interpolate the inner fan's edge onto
          // the neighbouring 16 m segment, including the original end vertices.
          let h = z >= inletEdge ? y : Math.max(y, level)
          const seam = (radius + 1) * size
          if (cell < radius + 1 && (Math.abs(x) === seam || Math.abs(z) === seam)) {
            const sx = Math.abs(z) === seam ? 1 : 0,
              sz = 1 - sx
            const interval = (8 * size) / resolution
            const u = (sx * x + sz * z) / interval,
              t = (u - Math.floor(u)) * interval
            h =
              elevation(x - sx * t, z - sz * t) * (1 - t / interval) +
              (elevation(x + sx * (interval - t), z + sz * (interval - t)) * t) / interval
          }
          positions.push(x, h, z)
          colors.push(...paint(x, z, y, 1, true))
        }
        indices.push(map[k])
      }
      ranges.push([i + ',' + j, start, indices.length - start, (i + 0.5) * size, (j + 0.5) * size])
    }
  const xyz = new Float32Array(positions),
    rgb = new Float32Array(colors),
    faces = new Uint32Array(indices)
  // Accumulate normals off the main thread as well as sampling the relief.
  const normals = new Float32Array(xyz.length)
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i] * 3,
      b = faces[i + 1] * 3,
      c = faces[i + 2] * 3
    const u = xyz[b] - xyz[a],
      v = xyz[b + 1] - xyz[a + 1],
      w = xyz[b + 2] - xyz[a + 2]
    const r = xyz[c] - xyz[a],
      s = xyz[c + 1] - xyz[a + 1],
      t = xyz[c + 2] - xyz[a + 2]
    for (let j = i; j < i + 3; j++) {
      const k = faces[j] * 3
      normals[k] += v * t - w * s
      normals[k + 1] += w * r - u * t
      normals[k + 2] += u * s - v * r
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const inv = 1 / Math.hypot(normals[i], normals[i + 1], normals[i + 2])
    normals[i] *= inv
    normals[i + 1] *= inv
    normals[i + 2] *= inv
  }
  self.postMessage(
    { ranges, xyz, rgb, faces, normals },
    { transfer: [xyz.buffer, rgb.buffer, faces.buffer, normals.buffer] },
  )
}
