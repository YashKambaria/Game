import * as T from 'three'
import { climateAt } from '../plan/frontiers.ts'
import type { Tile } from '../stream/generate'
import type { Frame } from '../stream/resources'

export type Library = Record<string, T.Object3D>
type Plant = { name: string; matrix: T.Matrix4; tree: boolean; detail: boolean; lod?: number }
const matrixAt = (x: number, y: number, z: number, r: number, a: number) =>
  new T.Matrix4()
    .makeRotationY(a)
    .scale(new T.Vector3(r, r, r))
    .setPosition(x, y, z)

// All tiles feed the same instance batches. Repartition only on a camera move,
// a preset change or a tile entering/leaving the live set.
export function ecology(root: T.Group, library: Library, wind: { value: number }) {
  const model = (id: string) => library[id] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  const batches = new Map<string, T.InstancedMesh>()
  const entries = new Set<{ plants: Plant[]; x: number; z: number }>()
  const material = model('Elm0').material.clone()
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind
    shader.vertexShader =
      'uniform float wind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    vec2 seed=instanceMatrix[3].xz;
    float phase=sin(dot(seed,vec2(.524,.227)));
    vColor.rgb*=vec3(1.14+.29*phase,1.17+.12*phase,1.12-.09*phase);
    if(uv.y>.5) transformed.x+=.063*sin(wind+seed.x*.7+position.z)*smoothstep(.0,1.,position.y);
   `,
      )
  }
  const detailMaterial = model('Fern').material
  const last = new T.Vector3(Infinity, 0, 0)
  let dirty = true,
    range = 0
  const vertex = new T.Vector3()
  function place(id: string, matrix: T.Matrix4) {
    let batch = batches.get(id)
    if (!batch || batch.count === batch.instanceMatrix.count) {
      const geometry = model(id).geometry
      const next = new T.InstancedMesh(
        geometry,
        model(id).material === detailMaterial ? detailMaterial : material,
        batch ? batch.count * 2 : 64,
      )
      next.count = batch?.count ?? 0
      next.instanceMatrix.setUsage(T.DynamicDrawUsage)
      if (batch) {
        next.instanceMatrix.array.set(batch.instanceMatrix.array)
        batch.removeFromParent()
        batch.dispose()
      }
      next.receiveShadow = true
      next.castShadow = id.endsWith('0') || ['Slate', 'Lichen', 'Chalk', 'Deadwood'].includes(id)
      next.frustumCulled = false
      batches.set(id, next)
      root.add(next)
      batch = next
    }
    batch.setMatrixAt(batch.count++, matrix)
  }
  function register(tile: Tile, west: number, north: number) {
    const plants: Plant[] = [],
      solid: Plant[] = []
    function layer(list: Float32Array | undefined, kind: string) {
      if (!list) return
      for (let i = 0; i < list.length; i += 5) {
        const x = west + list[i],
          y = list[i + 1],
          z = north + list[i + 2],
          r = list[i + 3],
          a = list[i + 4]
        let name = kind
        const tree = kind === 'Oak' || kind === 'Pine'
        const hard = kind === 'Rock' || kind === 'Chalk' || kind === 'Deadwood'
        const matrix = matrixAt(x, y, z, r, a)
        if (tree) {
          const c = climateAt(x, z, y)
          const t = a / 6.29
          if (kind === 'Pine') name = c.coast > t ? 'Juniper' : 'Fir'
          else name = c.marsh > t ? 'Cypress' : c.forest > t ? 'Banyan' : 'Elm'
        } else if (kind === 'Rock') {
          name = z > 1250 ? 'Chalk' : y > 40 ? 'Slate' : 'Lichen'
          // Correlated bands of tall fins alternating with low scree. Keep
          // the original footprint and use this same matrix for the collider.
          const strike = Math.sin(x * 0.125 + z * 0.083 + 0.8 * Math.cos(z * 0.077))
          const height =
            name === 'Slate' ? 0.38 + 1.53 * T.MathUtils.smoothstep(strike, -0.55, 0.98) : 1.44
          matrix.scale(new T.Vector3(1, height, 0.88))
        } else if (kind === 'Chalk') matrix.scale(new T.Vector3(1, 1.78, 0.87))
        else if (kind === 'Herb')
          name =
            x < -1020
              ? a > 5.85
                ? 'Hazel'
                : 'Fern'
              : y > 38
                ? 'Heather'
                : a > 5.97
                  ? 'Fireweed'
                  : 'Heather'
        else if (kind === 'Rush' && z > 1180) name = 'Marram'
        const item = { name, matrix, tree, detail: !hard && !tree }
        plants.push(item)
        if (hard) solid.push(item)
      }
    }
    layer(tile.oaks, 'Oak')
    layer(tile.trees, 'Pine')
    layer(tile.rocks, 'Rock')
    layer(tile.logs, 'Deadwood')
    layer(tile.cliffs, 'Chalk')
    layer(tile.lilies, 'Lily')
    layer(tile.reeds, 'Rush')
    layer(tile.dunes, 'Marram')
    layer(tile.herbs, 'Herb')
    const entry = { plants, x: west + 64, z: north + 64 }
    entries.add(entry)
    dirty = true
    return {
      // Flatten only the live physics ring. The index and transform match the
      // exported mesh exactly, including broken faces and the ends of logs.
      hull() {
        let count = 0
        for (const p of solid) count += model(p.name).geometry.index!.count
        const vertices = new Float32Array(count * 3)
        let k = 0
        for (const p of solid) {
          const g = model(p.name).geometry
          for (const index of g.index!.array) {
            vertex.fromBufferAttribute(g.attributes.position, index).applyMatrix4(p.matrix)
            vertices[k++] = vertex.x - west
            vertices[k++] = vertex.y
            vertices[k++] = vertex.z - north
          }
        }
        return vertices
      },
      release() {
        entries.delete(entry)
        dirty = true
      },
    }
  }
  function update(camera: T.Vector3, frame: Frame) {
    if (!dirty && range === frame.range && last.distanceToSquared(camera) < 6.25) return
    dirty = false
    range = frame.range
    last.copy(camera)
    for (const b of batches.values()) b.count = 0
    for (const { plants, x, z } of entries) {
      const distant = (camera.x - x) ** 2 + (camera.z - z) ** 2 > (range * 1.75 + 91) ** 2
      for (const p of plants) {
        if (p.detail && distant) continue
        const e = p.matrix.elements
        const d = (camera.x - e[12]) ** 2 + (camera.z - e[14]) ** 2 + (camera.y - e[13]) ** 2
        if (p.detail && d > (p.name === 'Fireweed' ? range ** 2 : (range * 1.75) ** 2)) continue
        let id = p.name
        if (p.tree) {
          if (d > 360 ** 2) continue
          // Stagger individual cutovers and hold the previous mesh in a narrow band.
          const radius = range * (1 + 0.09 * Math.sin(e[12] * 13 + e[14] * 7))
          const near = radius + (p.lod === 0 ? 4 : 0)
          const middle = radius * 2.47 + (p.lod === 1 ? 8 : 0)
          p.lod = d < near ** 2 ? 0 : d < middle ** 2 ? 1 : 2
          id += p.lod
        }
        place(id, p.matrix)
      }
    }
    for (const b of batches.values()) {
      b.visible = b.count > 0
      b.instanceMatrix.clearUpdateRanges()
      if (!b.visible) continue
      b.instanceMatrix.addUpdateRange(0, b.count * 16)
      b.instanceMatrix.needsUpdate = true
    }
  }
  return {
    register,
    update,
    dispose() {
      for (const b of batches.values()) {
        b.removeFromParent()
        b.dispose()
      }
      material.dispose()
      entries.clear()
    },
  }
}
