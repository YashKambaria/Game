import {
  Exploration,
  project,
  unproject,
  zoom,
  bearing,
  cols,
  rows,
  west,
  north,
} from '../src/game/world/navigation/grid.ts'

import test from 'node:test'
import assert from 'node:assert/strict'
import { world, valley, regionAt, adjacent } from '../src/game/world/plan/registry.ts'
import {
  chunkAt,
  chunkBounds,
  targets,
  contains,
  inside,
  extent,
  seedFor,
} from '../src/game/world/plan/coordinates.ts'
import { biomes } from '../src/game/world/plan/model.ts'
const { continents, regions, subregions, landmarks, connections } = world
const region = (id) => regions.find((r) => r.id === id)
function corners([w, n, e, s]) {
  assert(w < e && n < s)
  return [
    [w, n],
    [w, s],
    [e, n],
    [e, s],
  ]
}
function unique(items) {
  const ids = items.map((p) => p.id)
  assert(ids.every((id) => /^[a-z][a-z0-9-]*$/.test(id)))
  assert.equal(new Set(ids).size, ids.length)
}
test('hierarchy has unique IDs, bounded outlines and stable seeds', () => {
  const nodes = [...continents, ...regions, ...subregions]
  unique([world, ...nodes, ...landmarks])
  assert.equal(new Set(nodes.map((p) => p.seed)).size, nodes.length)
  for (const c of continents) {
    assert.equal(c.seed, seedFor(world.seed, c.id))
    assert(corners(c.bounds).every((p) => contains(world.bounds, p)))
    assert(regions.some((r) => r.continent === c.id))
  }
  for (const r of regions) {
    const c = continents.find((v) => v.id === r.continent)
    assert(c && r.seed === seedFor(c.seed, r.id))
    assert.deepEqual(r.bounds, extent(r.polygon))
    const twiceArea = r.polygon.reduce((area, [x, z], i) => {
      const [u, v] = r.polygon[(i + 1) % r.polygon.length]
      return area + x * v - z * u
    }, 0)
    assert(twiceArea > 0, r.id + ' must have positive area and clockwise winding')
    assert(r.polygon.every((p) => contains(c.bounds, p)))
    assert(inside(r.polygon, r.anchor))
    assert.equal(regionAt(r.anchor)?.id, r.id)
    assert(Object.hasOwn(biomes, r.biome))
    assert(
      r.elevation[0] < r.elevation[1] &&
        r.moisture >= 0 &&
        r.moisture <= 1 &&
        Number.isFinite(r.temperature),
    )
  }
  for (const s of subregions) {
    assert.equal(s.seed, seedFor(region(s.region).seed, s.id))
    assert(corners(s.bounds).every((p) => regionAt(p)?.id === s.region))
  }
  for (const p of landmarks)
    assert(contains(subregions.find((s) => s.id === p.subregion).bounds, p.point))
  for (const f of world.features)
    assert(f.points.length >= 2 && f.points.every((p) => contains(world.bounds, p)))
})
test('land polygons do not overlap or cross themselves', () => {
  const side = ([a, b], [c, d], [x, z]) => (c - a) * (z - b) - (d - b) * (x - a)
  const land = regions.filter((r) => r.biome !== 'ocean')
  for (const a of land)
    for (const b of land) {
      a.polygon.forEach((u, i) => {
        const v = a.polygon[(i + 1) % a.polygon.length]
        assert.notDeepEqual(u, v)
        if (a !== b && !b.polygon.some((p) => p[0] === u[0] && p[1] === u[1]))
          assert(!inside(b.polygon, u), a.id + ' in ' + b.id)
        b.polygon.forEach((p, j) => {
          const q = b.polygon[(j + 1) % b.polygon.length]
          assert(
            !(side(u, v, p) * side(u, v, q) < 0 && side(p, q, u) * side(p, q, v) < 0),
            a.id + ' crosses ' + b.id,
          )
        })
      })
    }
})
test('valid unique connections form a reachable graph and land routes share a border', () => {
  const seen = new Set(),
    reached = new Set([valley.region])
  for (const { from, to, kind } of connections) {
    const key = [from, to].sort().join('/')
    assert(region(from) && region(to) && from !== to && !seen.has(key))
    seen.add(key)
    if (['trail', 'pass'].includes(kind)) assert(adjacent(region(from), region(to)), key)
  }
  for (let i = 0; i < regions.length; i++)
    for (const { from, to } of connections) {
      if (reached.has(from) || reached.has(to)) {
        reached.add(from)
        reached.add(to)
      }
    }
  assert.equal(reached.size, regions.length)
})
test('Emerald Valley keeps its footprint, landmark IDs, coordinates and discovery radii', () => {
  assert.deepEqual(valley.bounds, [-68, -68, 68, 68])
  assert(corners(world.expansion).every((p) => regionAt(p)?.id === 'heartlands'))
  assert.deepEqual(
    landmarks
      .filter((p) => p.subregion === valley.id && p.radius)
      .map((p) => [p.id, ...p.point, p.radius]),
    [
      ['clearing', 0, 14, 6.6],
      ['forest', -29, 6, 12],
      ['lake', 17, -7, 16.6],
      ['falls', 14, -26, 9.5],
      ['ruins', -8, -15, 7.8],
      ['ridge', 40, 11, 8],
    ],
  )
  assert.equal(valley.status, 'existing')
  assert.equal(valley.region, 'heartlands')
  assert.equal(regionAt([0, 0]).continent, 'aetheria')
  assert.equal(regionAt([15001, 0]), undefined)
  assert.equal(regionAt([-15000, 0]).biome, 'ocean')
})
test('signed chunk coordinates include the low edge and exclude the high edge', () => {
  assert.equal(targets.chunk, 128)
  assert.deepEqual(chunkAt([-128.01, -128]), [-2, -1])
  assert.deepEqual(chunkAt([0, -0.01]), [0, -1])
  assert.deepEqual(chunkAt([128, 127.9]), [1, 0])
  assert.deepEqual(chunkBounds([-1, 2]), [-128, 256, 0, 384])
  assert.deepEqual(chunkAt([128, 0], 64), [2, 0])
  assert.throws(() => chunkAt([1, 1], 0))
  assert.throws(() => chunkAt([NaN, 1]))
  for (let i = -120; i <= 120; i++) {
    const [x, z, e] = chunkBounds([i, -i])
    assert.deepEqual(chunkAt([x, z]), [i || 0, -i || 0])
    assert.equal(e, chunkBounds([i + 1, -i])[0])
  }
})
test('cell seeds are independent of generation order and layer', () => {
  const seed = (p) => seedFor(world.seed, 'trees', p)
  assert.equal(seedFor(52107, 'trees', [-1, 0]), 3637723931)
  const cells = corners(valley.bounds).map((p) => chunkAt(p))
  assert.equal(new Set(cells.map(seed)).size, 4)
  assert.deepEqual(cells.map(seed), cells.reverse().map(seed).reverse())
  assert.notEqual(seed([0, 0]), seedFor(world.seed, 'rocks', [0, 0]))
})
test('geographic borders include unrouted edges and exclude inland water links', () => {
  assert(adjacent(region('crown'), region('heartlands')))
  assert(!adjacent(region('heartlands'), region('deep')))
  assert(adjacent(region('deep'), region('strand')))
  assert(!adjacent(region('aerie'), region('deep')))
  for (const a of regions) for (const b of regions) assert.equal(adjacent(a, b), adjacent(b, a))
})

test('shared edges and corners resolve deterministically across region boundaries', () => {
  // Shared edge from the basin to the marsh at local (24,-4) to (22,8).
  assert.equal(regionAt([1299, -800])?.id, 'heartlands')
  assert.equal(regionAt([1300, -800])?.id, 'fen')
  assert.equal(regionAt([1301, -800])?.id, 'fen')
  assert.equal(regionAt([400, -1800])?.id, 'crown')
  assert.equal(regionAt([15000, 15000])?.id, 'deep')
})

test('north-up navigation preserves signed positions across panning and cursor zoom', () => {
  const view = { x: -600, z: 750, scale: 0.25 }
  for (const point of [
    [-1550, 496],
    [1380, 320],
    [0, -990],
  ]) {
    const cursor = project(view, point)
    assert.deepEqual(unproject(view, cursor), point)
    assert.deepEqual(unproject(zoom(view, cursor, 8), cursor), point)
  }
  assert.deepEqual(bearing(-3, 4, 0, [-3, -7]), { angle: 0, distance: 11 })
  assert.equal(bearing(-3, 4, -Math.PI / 2, [1, 4]).angle, 0)
  assert.equal(bearing(0, 0, 0, [3, -4]).distance, 5)
})

test('exploration accumulates, clips to grid, expands in flight and survives a save', () => {
  const fog = new Exploration()
  const mark = (i, j) => {
    assert.ok(i >= 0 && i < cols && j >= 0 && j < rows)
    assert.ok(fog.has(j * cols + i))
  }
  assert.ok(fog.reveal(west, north, false, mark))
  assert.ok(fog.has(0))
  const index = Math.floor((-120 - north) / 6) * cols + Math.floor((-300 - west) / 6)
  assert.ok(fog.reveal(-300, -120, false, mark))
  assert.equal(fog.reveal(-300, -120, false, mark), false)
  assert.ok(fog.has(index) && !fog.has(index + 14))
  assert.ok(fog.reveal(-300, -120, true, mark))
  assert.ok(fog.has(index + 14) && !fog.has(index + 25))
  assert.deepEqual(new Exploration(fog.encode()).bits, fog.bits)
})
