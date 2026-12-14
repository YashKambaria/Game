import * as T from 'three'
import type { Policy } from '../stream/scheduler'

// Only rebuild the index when cells enter or leave. No z-fighting between
// the playable mesh and its inexpensive horizon representation.
export function backdrop(parent: T.Group, policy: Policy, material: T.Material) {
  const worker = new Worker(new URL('./horizon.worker.ts', import.meta.url), { type: 'module' })
  const geo = new T.BufferGeometry(),
    mesh = new T.Mesh(geo, material)
  let data:
    | {
        normals: Float32Array
        xyz: Float32Array
        rgb: Float32Array
        faces: Uint32Array
        ranges: [string, number, number][]
      }
    | undefined
  let revision = -1
  worker.onmessage = (e) => {
    data = e.data
    worker.terminate()
  }
  worker.postMessage({ size: policy.size, limit: policy.limit })
  return {
    update(live: ReadonlyMap<string, unknown>, version: number) {
      if (!data || version === revision) return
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
      for (const [key, start, n] of data.ranges) {
        if (live.has(key)) continue
        index.array.set(data.faces.subarray(start, start + n), count)
        count += n
      }
      index.needsUpdate = true
      geo.setDrawRange(0, count)
    },
    dispose() {
      worker.terminate()
      mesh.removeFromParent()
      geo.dispose()
      data = undefined
    },
  }
}
