import { inhabitants } from '../src/game/world/basin/inhabitants.ts'
import { houses, sedgeRoofs } from '../src/game/world/basin/settlement.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as T from 'three'
import {
  districts,
  hamlet,
  station,
  ruins,
  roles,
  roofs,
} from '../src/game/world/basin/districts.ts'
import { rainMask, registerRoofs, sheltered } from '../src/game/environment/shelter.ts'
import { basinGround } from '../src/game/world/basin/field.ts'
import { chunkAt } from '../src/game/world/plan/coordinates.ts'

async function load(file) {
  const bytes = readFileSync('public/' + file + '.glb')
  const glb = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  )
  assert.match(glb.asset.generator, /Blender/)
  return glb
}
const kit = await load('environment/civil')
function parts(d) {
  return d.parts.map(([name, x, z, yaw = 0]) => {
    const node = kit.scene.getObjectByName(name).clone()
    assert(node.geometry.index && node.geometry.attributes.color)
    node.material.side = T.DoubleSide
    node.position.set(x, 0, z)
    node.rotation.y = yaw
    node.updateMatrixWorld()
    return node
  })
}

test('roof mask clips interiors below both slopes and releases on eviction', () => {
  for (const h of houses) {
    const cover = sedgeRoofs()
    assert(sheltered(cover, h.x, h.y + 2, h.z))
    assert(!sheltered(cover, h.x, h.y + 8, h.z))
  }
  const mask = rainMask()
  const remove = districts.map((d) => registerRoofs(roofs(d)))
  for (const d of [hamlet, station]) {
    mask.update(d.x, d.z)
    const count = mask.uniforms.roofCount.value
    assert.equal(count, roofs(d).length)
    for (const r of roofs(d)) {
      assert(sheltered([r], r.x, d.y + 1, r.z))
      assert(!sheltered([r], r.x, r.peak + 0.5, r.z))
      assert(!sheltered([r], r.x + r.halfX + 0.1, d.y, r.z))
      for (const sign of [-1, 1]) {
        const u = r.halfX * 0.8 * sign,
          v = r.halfZ * 0.8 * sign
        const y = r.peak - Math.abs(u) * r.pitchX - Math.abs(v) * r.pitchZ
        assert(sheltered([r], r.x + u, y - 0.01, r.z + v))
        assert(!sheltered([r], r.x + u, y + 0.01, r.z + v))
      }
    }
  }
  mask.update(ruins.x, ruins.z)
  assert.equal(mask.uniforms.roofCount.value, 0)
  remove.forEach((off) => off())
  mask.update(station.x, station.z)
  assert.equal(mask.uniforms.roofCount.value, 0)
})
test('single owner per district and level pedestrian approaches on both banks', () => {
  for (const d of districts) {
    const home = chunkAt([d.x, d.z])
    for (const mesh of parts(d)) {
      const bounds = new T.Box3().setFromObject(mesh)
      for (const endpoint of [bounds.min, bounds.max])
        assert.deepEqual(chunkAt([d.x + endpoint.x, d.z + endpoint.z]), home)
    }
  }
  for (const z of [7, 21]) assert(Math.abs(basinGround(ruins.x, ruins.z + z) - ruins.y) < 0.001)
  assert(basinGround(ruins.x, ruins.z + 14) < ruins.y - 4)
})
test('six unique rigged residents, unobstructed walking aisles and disjoint work areas', async () => {
  assert.equal(new Set(roles).size, 6)
  const meshes = new Set()
  for (const d of districts) {
    const models = parts(d)
    for (const r of d.residents) {
      const glb = await load('models/' + r.role)
      assert.deepEqual(glb.animations.map((a) => a.name).sort(), ['Idle', 'Sit', 'Walk', 'Work'])
      const skin = glb.scene.getObjectByName('Coat')
      assert(skin.isSkinnedMesh && skin.skeleton.getBoneByName('ThighL'))
      meshes.add(skin.geometry.attributes.position.count)
      const [x, z] = r.start,
        [u, v] = r.end
      const dir = new T.Vector3(u - x, 0, v - z),
        dist = dir.length()
      dir.normalize()
      for (const lateral of [-0.27, 0, 0.27]) {
        for (const height of [0.56, 1.12, 1.61]) {
          const origin = new T.Vector3(x + dir.z * lateral, height + r.floor, z - dir.x * lateral)
          const hits = new T.Raycaster(origin, dir, 0, dist).intersectObjects(models)
          assert(!hits.length, r.role + ' obstructed by ' + hits[0]?.object.name)
        }
      }
      for (const other of d.residents) {
        if (other === r) continue
        const [a, b] = other.start,
          [c, e] = other.end
        const gap = (x, y, u, v) =>
          Math.max(0, Math.min(x, y) - Math.max(u, v), Math.min(u, v) - Math.max(x, y))
        assert(Math.hypot(gap(x, u, a, c), gap(z, v, b, e)) > 1)
      }
    }
  }
  assert.equal(meshes.size, 6)
})

test('residents walk, pause out of range, and return without duplicate rigs', async () => {
  const library = {}
  for (const role of roles) {
    const { scene, animations } = await load('models/' + role)
    library[role] = Object.assign(scene, { animations })
  }
  for (const d of districts) {
    const root = new T.Group()
    root.position.set(d.x, d.y, d.z)
    const actors = inhabitants(root, library, d)
    actors.update(0.017, 15, false)
    assert.equal(root.children.length, 0)
    for (let k = 0; k < 3; k++) {
      const moved = new Set()
      for (let j = 0; j < 320; j++) {
        actors.update(0.035, 16, true)
        assert.equal(root.children.length, d.residents.length)
        for (const actor of root.children) {
          const { start } = d.residents.find((r) => r.role === actor.name)
          if (Math.hypot(actor.position.x - start[0], actor.position.z - start[1]) > 0.8)
            moved.add(actor.name)
        }
      }
      assert.equal(moved.size, d.residents.length)
      const positions = root.children.map((c) => c.position.clone())
      actors.update(1, 76, true)
      root.children.forEach((obj, i) => assert(!obj.visible && obj.position.equals(positions[i])))
      actors.update(0.017, 100, true)
      assert.equal(root.children.length, 0)
    }
    actors.clear()
  }
})
