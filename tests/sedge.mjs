import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { ecology } from '../src/game/world/basin/ecology.ts'
import { houses, nearby, readFlags } from '../src/game/world/basin/settlement.ts'
import { inView, population, ecology as animals } from '../src/game/creatures/wildlifeAI.ts'

test('approaching an elm keeps the same foliage palette and material through three LODs', () => {
  const bytes = readFileSync('public/environment/biomes.glb')
  const length = bytes.readUInt32LE(12)
  const glb = JSON.parse(bytes.toString('utf8', 20, 20 + length))
  const library = { Fern: new T.Mesh() }
  const root = new T.Group()
  const material = new T.MeshStandardMaterial()
  const palettes = new Set()
  for (const name of ['Elm0', 'Elm1', 'Elm2']) {
    const node = glb.nodes.find((n) => n.name === name)
    const part = glb.meshes[node.mesh].primitives[0]
    palettes.add(part.material)
    const color = glb.accessors[part.attributes.COLOR_0]
    const buffer = glb.bufferViews[color.bufferView]
    const offset = 28 + length + (buffer.byteOffset ?? 0) + (color.byteOffset ?? 0)
    const data =
      color.componentType === 5126
        ? new Float32Array(bytes.buffer, bytes.byteOffset + offset, color.count * 4)
        : new Uint16Array(bytes.buffer, bytes.byteOffset + offset, color.count * 4)
    let green = 0,
      orange = 0
    for (let k = 0; k < data.length; k += 4) {
      if (data[k + 1] > data[k]) green++
      if (data[k] > 2 * data[k + 1] && data[k] > 3 * data[k + 2]) orange++
    }
    assert(green > orange, name)
    library[name] = new T.Mesh(new T.BufferGeometry(), material)
    library[name].geometry.name = name
  }
  assert.equal(palettes.size, 1)
  const pool = ecology(root, library, { value: 0 })
  const tile = pool.register({ oaks: new Float32Array([10, 6, 10, 1, 0.03]) }, 0, 128)
  const used = new Set()
  for (const [d, name] of [
    [190, 'Elm2'],
    [79, 'Elm1'],
    [36, 'Elm0'],
    [7, 'Elm0'],
  ]) {
    pool.update(new T.Vector3(10, 6, 138 + d), { range: 49 })
    const batch = root.children.find((b) => b.visible)
    assert.equal(batch.geometry.name, name)
    used.add(batch.material)
  }
  assert.equal(used.size, 1)
  tile.release()
  pool.update(new T.Vector3(), { range: 49 })
  assert(!root.children.some((b) => b.visible))
  pool.dispose()
})

test('aerial footprint keeps visible live identities ahead and below within the same caps', () => {
  const h = { height: () => 12, water: () => 0, clear: () => true, supported: () => true }
  const pop = population()
  const cells = new Map([
    ['0,1', [0, 1]],
    ['0,2', [0, 2]],
  ])
  const eye = { x: 65, y: 100, z: 299 }
  pop.refresh(cells, 128, 9, h, eye, () => false, 0)
  const agents = [...pop.live.values()]
  assert(agents.some((a) => a.a.z < eye.z - 25))
  for (const agent of agents) {
    const { kind } = agent.n
    assert(inView(kind, agent.a, eye, true))
    assert(!inView(kind, agent.a, eye, false))
    assert(agents.filter((v) => v.n.kind === kind).length <= animals[kind].limit)
  }
  pop.refresh(cells, 128, 9, h, { ...eye, y: 62 }, () => false, 0)
  for (const a of agents) assert.equal(pop.live.get(a.n.id), a)
  pop.refresh(new Map(), 128, 9, h, eye, () => false, 0)
  assert.equal(pop.live.size, 0)
})

test('rotated interaction points, closed-wall exclusions and saved state validation', () => {
  for (const h of houses) {
    const action = (u, v) =>
      nearby({
        x: h.x + u * Math.cos(h.yaw) + v * Math.sin(h.yaw),
        y: h.y,
        z: h.z + v * Math.cos(h.yaw) - u * Math.sin(h.yaw),
      })?.action
    assert.equal(action(0, h.depth + 1), 'door')
    assert.equal(action(0, h.depth - 1), 'door')
    assert.equal(action(1, 0.5), 'chest')
    assert.equal(action(0, 2 - h.depth), 'book')
    assert.equal(action(0, -h.depth - 0.1), undefined)
    if (h.name === 'Mill') assert.equal(action(0.9, 2.1), 'mill')
  }
  assert.equal(readFlags('broken').size, 0)
  assert.deepEqual(
    [
      ...readFlags(
        JSON.stringify({
          version: 1,
          flags: ['Mill.door', 'Lodge.book', 'Joinery.chest', 'Mill.mill', 'Other.door'],
        }),
      ),
    ].sort(),
    ['Joinery.chest', 'Lodge.book', 'Mill.door', 'Mill.mill'],
  )
})

test('settlement exports complete building shells and independent moving parts', () => {
  const bytes = readFileSync('public/environment/sedge.glb')
  const glb = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  assert.match(glb.asset.generator, /Blender/)
  for (const name of [
    ...houses.map((h) => h.name),
    'Boardwalk',
    'RaceWheel',
    'Runner',
    'Handle',
    'Slider',
    'Coffer',
    'Cover',
  ]) {
    const node = glb.nodes.find((n) => n.name === name)
    const part = glb.meshes[node.mesh].primitives[0]
    assert(glb.accessors[part.indices].count > 0)
    assert(glb.accessors[part.attributes.COLOR_0])
  }
})
