import * as T from 'three'
import { inletEdge, seaLevel } from './field'
import type { Policy } from '../stream/scheduler'

// Only rebuild the index when cells enter or leave. No z-fighting between
// the playable mesh and its inexpensive horizon representation.
export function backdrop(parent: T.Group, policy: Policy, material: T.Material, water: T.Material) {
  const worker = new Worker(new URL('./horizon.worker.ts', import.meta.url), { type: 'module' })
  const geo = new T.BufferGeometry(),
    mesh = new T.Mesh(geo, material)
  // Carry the animated inlet beyond the last streamed cell into distant relief.
  const sheet = new T.PlaneGeometry(1080, 1280).rotateX(-Math.PI / 2)
  sheet.setAttribute('depth', new T.BufferAttribute(new Float32Array(4).fill(7), 1))
  const inlet = new T.Mesh(sheet, water)
  inlet.position.set(-200, seaLevel, inletEdge + 640)
  parent.add(inlet)
  let data:
    | {
        normals: Float32Array
        xyz: Float32Array
        rgb: Float32Array
        faces: Uint32Array
        ranges: [string, number, number, number, number][]
      }
    | undefined
  let revision = -1,
    cx = Infinity,
    cz = Infinity,
    cutoff = 0
  worker.onmessage = (e) => {
    data = e.data
    worker.terminate()
  }
  worker.postMessage({ size: policy.size, limit: policy.limit })
  return {
    update(live: ReadonlyMap<string, unknown>, version: number, x: number, z: number, fog: number) {
      // Include the cell diagonal margin and up to 64 metres of movement.
      const limit = Math.ceil(Math.min(1580, 2.45 / fog) / 128) * 128 + 164
      if (!data || (version === revision && limit === cutoff && Math.hypot(x - cx, z - cz) < 64))
        return
      cutoff = limit
      cx = x
      cz = z
      if (revision === -1) {
        geo.setAttribute('position', new T.BufferAttribute(data.xyz, 3))
        geo.setAttribute('color', new T.BufferAttribute(data.rgb, 3))
        geo.setIndex(
          new T.BufferAttribute(new Uint32Array(data.faces.length), 1).setUsage(T.DynamicDrawUsage),
        )
        geo.setAttribute('normal', new T.BufferAttribute(data.normals, 3))
        parent.add(mesh)
      }
      revision = version
      const index = geo.index!
      let count = 0
      for (const [key, start, n, u, v] of data.ranges) {
        if (live.has(key)) continue
        if ((u - x) ** 2 + (v - z) ** 2 > limit * limit) continue
        index.array.set(data.faces.subarray(start, start + n), count)
        count += n
      }
      index.clearUpdateRanges()
      index.addUpdateRange(0, count)
      index.needsUpdate = true
      geo.setDrawRange(0, count)
    },
    dispose() {
      worker.terminate()
      inlet.removeFromParent()
      sheet.dispose()
      mesh.removeFromParent()
      geo.dispose()
      data = undefined
    },
  }
}
