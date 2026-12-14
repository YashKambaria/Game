import { architecture } from '../basin/architecture'
import { current } from '../basin/current'
import { crown, reed } from '../basin/cover'
import * as T from 'three'
import type { RapierCollider } from '@react-three/rapier'
import type { Physics } from '../../player/form'
import { tree, tuft, flowers } from '../plants'
import { resolution, topology, type Tile } from './generate'
import type { Demand, Resource, Policy } from './scheduler'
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
function forest(items: Float32Array, oak = false) {
  const vertices: number[] = [],
    faces: number[] = []
  for (let k = 0; k < items.length; k += 5) {
    const [x, y, z, r] = items.subarray(k, k + 4)
    let prev = vertices.length / 3
    for (const [height, radius] of oak
      ? [
          [-1, 0.4],
          [2.4, 0.24],
          [4.9, 3.94],
          [6.9, 3.15],
          [8.45, 1.23],
        ]
      : [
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
        if (height === (oak ? 8.45 : 6.9) && i >= 2) faces.push(base, base + i, base + i - 1)
      }
      prev = base
    }
  }
  return [new Float32Array(vertices), new Uint32Array(faces)] as const
}

export function createPool(terrainHandles: Set<number>, config: Policy) {
  const soil = new T.MeshLambertMaterial({ vertexColors: true })
  const foliage = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const oak = crown(false),
    farOak = crown(true),
    rush = reed(),
    bloom = flowers('#fff1a3'),
    water = current()
  const solid = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const wind = { value: 0 }
  foliage.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind
    shader.vertexShader =
      'uniform float wind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed.x+=min(1.,max(0.,position.y))*.064*sin(wind*1.5+instanceMatrix[3].x*.78+position.z);
    `,
      )
  }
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
    config,
    oak,
    farOak,
    rush,
    bloom,
    water,
    solid,
    wind,
    soil,
    foliage,
    pines,
    distant,
    grass,
    lines,
    perimeter,
    dispose() {
      for (const item of [
        soil,
        foliage,
        pines,
        distant,
        grass,
        lines,
        water,
        solid,
        oak,
        farOak,
        rush,
        bloom,
      ])
        item.dispose()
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
  private oak?: T.InstancedMesh
  private rush?: T.InstancedMesh
  private flowers?: T.InstancedMesh
  private structure?: T.Mesh<T.BufferGeometry>
  private water?: T.Mesh<T.BufferGeometry>
  private grass: T.InstancedMesh | undefined
  private overlay: T.LineSegments | undefined
  private colliders: RapierCollider[] = []
  private tile: Tile
  private physics: Physics
  private frame: Frame
  private pool: Pool
  private density = -1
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
    g.setIndex(new T.BufferAttribute(tile.cut ?? indices, 1))
    g.setDrawRange(0, fine.length)
    this.terrain = new T.Mesh(g, pool.soil)
    this.terrain.receiveShadow = true
    this.trees = instances(pool.pines, pool.foliage, tile.trees)
    // Compute before density LOD truncates the instance count.
    this.trees.computeBoundingSphere()
    this.group.add(this.terrain, this.trees)
    if (tile.oaks?.length) {
      this.oak = instances(pool.oak, pool.foliage, tile.oaks)
      this.oak.computeBoundingSphere()
      this.group.add(this.oak)
    }
    if (tile.reeds?.length) {
      this.rush = instances(pool.rush, pool.foliage, tile.reeds)
      this.group.add(this.rush)
    }
    if (tile.rocks) {
      const solid = architecture(cell, size, pool.config.seed, tile.rocks)
      if (solid) {
        this.structure = new T.Mesh(solid, pool.solid)
        this.structure.receiveShadow = true
        this.group.add(this.structure)
      }
    }
    if (tile.water?.length) {
      const data = new T.InterleavedBuffer(tile.water, 4)
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.InterleavedBufferAttribute(data, 3, 0))
      geo.setAttribute('depth', new T.InterleavedBufferAttribute(data, 1, 3))
      this.water = new T.Mesh(geo, pool.water)
      this.group.add(this.water)
    }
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
    const terrain = rapier.ColliderDesc.trimesh(
      this.tile.positions,
      this.tile.cut ?? fine,
    ).setTranslation(x, 0, z)
    const ground = world.createCollider(terrain)
    this.pool.terrainHandles.add(ground.handle)
    this.colliders.push(ground)
    const mesh = (vertices: Float32Array, groups: number) => {
      const order = Uint32Array.from({ length: vertices.length / 3 }, (_, i) => i)
      this.colliders.push(
        world.createCollider(
          rapier.ColliderDesc.trimesh(vertices, order)
            .setTranslation(x, 0, z)
            .setCollisionGroups(groups),
        ),
      )
    }
    if (this.structure)
      mesh(this.structure.geometry.attributes.position.array as Float32Array, 0x00010001)
    if (this.tile.fence?.length) mesh(this.tile.fence, 0x00020001)
    if (this.tile.oaks?.length)
      this.colliders.push(
        world.createCollider(
          rapier.ColliderDesc.trimesh(...forest(this.tile.oaks, true))
            .setTranslation(x, 0, z)
            .setCollisionGroups(0x00010005),
        ),
      )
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
    if (this.tile.cut) geo.setDrawRange(0, this.tile.cut.length)
    else geo.setDrawRange(starts[this.lod], levels[this.lod].length)
    // Shuffled prefixes thin gradually, independently of mesh topology changes.
    const fade = T.MathUtils.smoothstep(distance, 100, 300)
    this.density = this.density < 0 ? fade : T.MathUtils.damp(this.density, fade, 6, f.dt)
    if (this.structure) this.structure.castShadow = distance < f.range
    if (this.oak) {
      this.oak.castShadow = distance < f.range
      this.oak.geometry = this.lod === 0 ? this.pool.oak : this.pool.farOak
      this.oak.count = Math.floor((this.tile.oaks!.length / 5) * (1 - 0.32 * this.density))
    }
    if (this.rush) this.rush.visible = distance < 145
    this.trees.geometry = this.lod === 0 ? this.pool.pines : this.pool.distant
    this.trees.castShadow = distance < f.range
    this.trees.count = Math.floor((this.tile.trees.length / 5) * (1 - 0.65 * this.density))
    this.simulated = simulate && this.ready
    if (this.simulated) {
      if (!this.grass) {
        this.grass = instances(this.pool.grass, this.pool.foliage, this.tile.grass)
        this.group.add(this.grass)
        if (this.tile.blooms?.length) {
          this.flowers = instances(this.pool.bloom, this.pool.foliage, this.tile.blooms)
          this.group.add(this.flowers)
        }
      }
      this.age += f.dt
      this.grass.position.x = Math.sin(this.age * 1.6) * 0.022
      this.grass.count = Math.floor((this.tile.grass.length / 5) * f.density)
    } else if (this.grass) {
      this.flowers?.removeFromParent()
      this.flowers?.dispose()
      this.flowers = undefined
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
    this.flowers?.dispose()
    this.oak?.dispose()
    this.rush?.dispose()
    this.structure?.geometry.dispose()
    this.water?.geometry.dispose()
    this.trees.dispose()
    this.overlay?.geometry.dispose()
    this.terrain.geometry.dispose()
    this.group.clear()
  }
}
