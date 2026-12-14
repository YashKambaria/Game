import * as T from 'three'
import type { RapierCollider } from '@react-three/rapier'
import type { Physics } from '../../player/form'
import { tree, tuft } from '../plants'
import { resolution, topology, type Tile } from './generate'
import type { Demand, Resource } from './scheduler'
import type { Point } from '../plan/coordinates'

const fine = topology(1)
const levels = [fine, topology(2), topology(4)]
const indices = new Uint16Array(levels.flatMap((l) => Array.from(l)))
const starts = [0, fine.length, fine.length + levels[1].length]
const matrix = new T.Matrix4(),
  scaling = new T.Vector3()

function instances(geometry: T.BufferGeometry, material: T.Material, items: Float32Array) {
  const mesh = new T.InstancedMesh(geometry, material, items.length / 5)
  for (let k = 0; k < items.length; k += 5) {
    const scale = items[k + 3]
    matrix
      .makeRotationY(items[k + 4])
      .scale(scaling.setScalar(scale))
      .setPosition(items[k], items[k + 1], items[k + 2])
    mesh.setMatrixAt(k / 5, matrix)
  }
  return mesh
}

// One static collider for the trunks and canopies in a cell, never a body per tree.
function forest(items: Float32Array) {
  const vertices: number[] = [],
    faces: number[] = []
  for (let k = 0; k < items.length; k += 5) {
    const [x, y, z, r] = items.subarray(k, k + 4)
    let prev = vertices.length / 3
    for (const [height, radius] of [
      [-0.8, 0.27],
      [1.65, 0.21],
      [1.7, 1.6],
      [6.9, 0.08],
    ]) {
      const base = vertices.length / 3
      for (let i = 0; i < 6; i++) {
        const t = (i * Math.PI) / 3
        vertices.push(x + r * radius * Math.cos(t), y + r * height, z + r * radius * Math.sin(t))
        const j = (i + 1) % 6
        if (base !== prev) faces.push(prev + i, base + i, prev + j, prev + j, base + i, base + j)
        if (height === 6.9 && i >= 2) faces.push(base, base + i, base + i - 1)
      }
      prev = base
    }
  }
  return [new Float32Array(vertices), new Uint32Array(faces)] as const
}

export function createPool(terrainHandles: Set<number>) {
  const soil = new T.MeshLambertMaterial({ vertexColors: true })
  const foliage = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const pines = tree(0),
    distant = tree(0, true),
    grass = tuft()
  const lines = new T.LineBasicMaterial({
    color: '#ffdb79',
    transparent: true,
    opacity: 0.98,
    fog: false,
  })
  const edge: number[] = []
  for (let i = 0; i <= resolution; i++) {
    edge.push(
      i,
      (resolution + 1) * resolution + i,
      i * (resolution + 1),
      i * (resolution + 1) + resolution,
    )
  }
  // Shared debug index for full-resolution edges, no duplicate vertex buffers.
  const perimeter: number[] = []
  for (let i = 4; i < edge.length; i++) perimeter.push(edge[i - 4], edge[i])
  return {
    terrainHandles,
    soil,
    foliage,
    pines,
    distant,
    grass,
    lines,
    perimeter,
    dispose() {
      for (const item of [soil, foliage, pines, distant, grass, lines]) item.dispose()
    },
  }
}
type Pool = ReturnType<typeof createPool>
export interface Frame {
  grid: boolean
  installs: number
  density: number
  range: number
  dt: number
}
export class ChunkResource implements Resource {
  private terrain: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>
  private group = new T.Group()
  private trees: T.InstancedMesh
  private grass: T.InstancedMesh | undefined
  private overlay: T.LineSegments | undefined
  private colliders: RapierCollider[] = []
  private tile: Tile
  private physics: Physics
  private frame: Frame
  private pool: Pool
  private age = 0
  private ready = false
  private lod = 0
  simulated = false
  readonly bytes: number
  constructor(
    parent: T.Group,
    cell: Point,
    size: number,
    tile: Tile,
    pool: Pool,
    physics: Physics,
    frame: Frame,
  ) {
    this.physics = physics
    this.frame = frame
    this.pool = pool
    this.tile = tile
    this.group.position.set(cell[0] * size, 0, cell[1] * size)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(tile.positions, 3))
    g.setAttribute('normal', new T.BufferAttribute(tile.normals, 3))
    g.setAttribute('color', new T.BufferAttribute(tile.colors, 3))
    g.setIndex(new T.BufferAttribute(indices, 1))
    g.setDrawRange(0, fine.length)
    this.terrain = new T.Mesh(g, pool.soil)
    this.terrain.receiveShadow = true
    this.trees = instances(pool.pines, pool.foliage, tile.trees)
    // Compute before density LOD truncates the instance count.
    this.trees.computeBoundingSphere()
    this.group.add(this.terrain, this.trees)
    parent.add(this.group)
    this.bytes = Object.values(tile).reduce((sum, a) => sum + a.byteLength, 0)
  }
  get triangles() {
    return this.terrain.geometry.drawRange.count / 3
  }
  get level() {
    return this.lod
  }
  get physical() {
    return this.colliders.length > 0
  }
  solid() {
    return this.ready
  }
  afterStep() {
    this.ready = this.physical
  }
  private deactivate() {
    for (const c of this.colliders) {
      this.pool.terrainHandles.delete(c.handle)
      this.physics.world.removeCollider(c, false)
    }
    this.colliders.length = 0
    this.ready = false
  }
  private activate() {
    const { world, rapier } = this.physics
    const { x, z } = this.group.position
    const terrain = rapier.ColliderDesc.trimesh(this.tile.positions, fine).setTranslation(x, 0, z)
    const ground = world.createCollider(terrain)
    this.pool.terrainHandles.add(ground.handle)
    this.colliders.push(ground)
    if (this.tile.trees.length) {
      const trees = rapier.ColliderDesc.trimesh(...forest(this.tile.trees))
        .setTranslation(x, 0, z)
        .setCollisionGroups(0x00010005)
      this.colliders.push(world.createCollider(trees))
    }
  }
  update({ distance, collision, simulate }: Demand) {
    const f = this.frame
    if (!collision && this.physical) this.deactivate()
    if (collision && !this.physical && f.installs > 0) {
      this.activate()
      f.installs--
    }
    // Keep full visual detail everywhere that can support the player.
    this.lod =
      collision || distance < 100 + (this.lod === 0 ? 12 : 0)
        ? 0
        : distance < 190 + (this.lod <= 1 ? 12 : 0)
          ? 1
          : 2
    const geo = this.terrain.geometry
    geo.setDrawRange(starts[this.lod], levels[this.lod].length)
    this.trees.geometry = this.lod === 0 ? this.pool.pines : this.pool.distant
    this.trees.castShadow = distance < f.range
    this.trees.count = Math.floor((this.tile.trees.length / 5) * [1, 0.7, 0.35][this.lod])
    this.simulated = simulate && this.ready
    if (this.simulated) {
      if (!this.grass) {
        this.grass = instances(this.pool.grass, this.pool.foliage, this.tile.grass)
        this.group.add(this.grass)
      }
      this.age += f.dt
      this.grass.position.x = Math.sin(this.age * 1.6) * 0.022
      this.grass.count = Math.floor((this.tile.grass.length / 5) * f.density)
    } else if (this.grass) {
      this.group.remove(this.grass)
      this.grass.dispose()
      this.grass = undefined
    }
    if (f.grid && !this.overlay) {
      const line = new T.BufferGeometry()
      line.setAttribute('position', geo.getAttribute('position'))
      line.setIndex(this.pool.perimeter)
      this.overlay = new T.LineSegments(line, this.pool.lines)
      this.overlay.position.y = 0.12
      this.group.add(this.overlay)
    }
    if (this.overlay) this.overlay.visible = f.grid
  }
  dispose() {
    this.deactivate()
    this.group.removeFromParent()
    this.grass?.dispose()
    this.trees.dispose()
    this.overlay?.geometry.dispose()
    this.terrain.geometry.dispose()
    this.group.clear()
  }
}
