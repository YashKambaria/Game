import * as T from 'three'
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGame } from '../../stores/game'
import { Shapes } from '../world/shapes'
import type { Area } from '../world/stream/runtime'
import { chunkAt } from '../world/plan/coordinates'
import { foods, camps, sources, type Source } from './forage'

type Model = Source['kind'] | 'camp' | 'bundle' | 'fur' | 'feathers'
export function model(kind: Model) {
  const s = new Shapes()
  const leaf = '#509433',
    lime = '#a9d54a',
    timber = '#774529',
    gold = '#ffc55a'
  if (kind === 'bundle') {
    // A leaf-wrapped ration with a gold trail marker.
    s.clump([0, 0.17, 0], [0.34, 0.19, 0.24], '#36775c', 1)
    s.clump([0, 0.18, 0], [0.06, 0.2, 0.25], gold)
    s.clump([0, 0.18, 0], [0.35, 0.2, 0.045], '#f3dd99')
    s.clump([0, 0.73, 0], [0.085, 0.18, 0.085], gold)
    s.clump([0, 0.94, 0], [0.034, 0.045, 0.034], '#ffe5ad')
  } else if (kind === 'fur') {
    for (let i = 0; i < 3; i++)
      s.clump([0.06 * i, 0.08 + 0.08 * i, 0], [0.29, 0.09, 0.19], i === 1 ? '#5e6882' : '#acb6c6')
    s.branch([0, 0.06, -0.23], [0, 0.3, 0.16], 0.04, 0.04, gold)
  } else if (kind === 'feathers') {
    for (const sign of [-1, 1]) {
      s.branch([0, 0, 0], [0.21 * sign, 0.56, 0], 0.015, 0.009, gold)
      s.clump([0.15 * sign, 0.38, 0], [0.084, 0.29, 0.035], '#fff0cb', 1, [0, 0, -0.36 * sign])
    }
  } else if (kind === 'camp') {
    // Folded bedroll, two leather straps and a teal pennant beside a lantern.
    s.branch([0, 0.11, -0.64], [0, 0.11, 0.64], 0.29, 0.29, '#236c68', 10)
    for (const z of [-0.42, 0.35])
      s.branch([0, 0.11, z], [0, 0.11, z + 0.08], 0.305, 0.305, timber, 10)
    s.branch([0.44, -0.2, -0.56], [0.44, 2.15, -0.56], 0.062, 0.044, timber)
    s.clump([0.44, 2.19, -0.56], [0.09, 0.16, 0.09], gold)
    s.tri([0.44, 2.08, -0.56], [0.44, 1.45, -0.56], [1.45, 1.72, -0.57], '#18877c')
    s.tri([0.44, 1.62, -0.54], [0.44, 1.45, -0.54], [1.45, 1.72, -0.55], gold)
    s.branch([0.44, 1.42, -0.56], [-0.12, 1.42, -0.56], 0.04, 0.04, timber)
    s.branch([-0.1, 1.42, -0.56], [-0.1, 1.23, -0.56], 0.017, 0.017, timber)
    s.clump([-0.1, 1.06, -0.56], [0.16, 0.26, 0.16], gold)
    for (const y of [0.87, 1.25]) s.clump([-0.1, y, -0.56], [0.2, 0.07, 0.2], timber)
  } else if (kind === 'fish') {
    s.clump([0, 0.15, 0], [0.42, 0.14, 0.2], '#81c6cc', 1)
    s.clump([0, 0.17, 0.085], [0.32, 0.105, 0.14], '#d9ead6')
    s.clump([-0.46, 0.16, 0], [0.16, 0.05, 0.26], '#418296')
    s.clump([0.27, 0.27, 0], [0.035, 0.025, 0.035], '#152833')
  } else if (kind === 'bread' || kind === 'meat') {
    s.branch([0, 0.01, 0], [0, 0.18, 0], 0.31, 0.42, timber, 12)
    s.branch([0, 0.18, 0], [0, 0.21, 0], 0.43, 0.44, '#c79653', 12)
    if (kind === 'bread') {
      s.clump([0, 0.31, 0], [0.37, 0.2, 0.23], '#dd8b33', 1)
      for (const x of [-0.17, 0, 0.17])
        s.clump([x, 0.465 - Math.abs(x) * 0.22, 0], [0.034, 0.04, 0.13], '#ffe297', 0, [0, 0.38, 0])
    } else {
      s.branch([0, 0.29, 0], [0.42, 0.32, 0.12], 0.05, 0.05, '#f6e6bd')
      for (const z of [0.07, 0.17]) s.clump([0.42, 0.32, z], [0.065, 0.08, 0.065], '#fff2d3')
      s.clump([-0.1, 0.33, 0], [0.27, 0.2, 0.21], '#b94a31', 1)
      s.clump([-0.24, 0.37, 0], [0.18, 0.14, 0.19], '#e68254')
    }
  } else {
    const shrub = kind === 'fruit' || kind === 'berries'
    for (let i = 0; i < 10; i++) {
      const t = i * 2.4,
        x = Math.sin(t),
        z = Math.cos(t)
      if (shrub) {
        s.clump(
          [x * 0.29, 0.31 + (i % 3) * 0.1, z * 0.29],
          [0.37, 0.39, 0.35],
          i % 3 ? leaf : '#79af38',
        )
        s.clump(
          [x * 0.55, 0.54 + (i % 3) * 0.105, z * 0.55],
          kind === 'fruit' ? [0.144, 0.16, 0.144] : [0.09, 0.095, 0.09],
          kind === 'fruit' ? '#ff9329' : '#eb295e',
          1,
        )
      } else if (kind === 'clover') {
        const h = 0.2 + (i % 4) * 0.07
        s.branch([0, 0, 0], [x * 0.33, h, z * 0.33], 0.012, 0.009, leaf, 4)
        for (let j = 0; j < 3; j++)
          s.clump(
            [x * 0.33 + Math.sin(j * 2.1) * 0.085, h, z * 0.33 + Math.cos(j * 2.1) * 0.085],
            [0.1, 0.045, 0.1],
            lime,
          )
        if (i % 2) s.clump([x * 0.33, h + 0.09, z * 0.33], [0.085, 0.12, 0.085], '#ffbad5')
      } else {
        const grass = kind === 'grass'
        s.clump(
          [x * 0.2, 0.2, z * 0.2],
          [grass ? 0.05 : 0.135, 0.36, 0.056],
          i % 2 ? lime : leaf,
          0,
          [0, t, -0.7],
        )
        if (grass && i % 2) s.clump([x * 0.37, 0.49, z * 0.37], [0.045, 0.125, 0.045], gold)
      }
    }
  }
  return s.geometry()
}

export function Forage({ area }: { area: Area }) {
  const root = useRef<T.Group>(null!)
  const refresh = useRef<(() => void) | undefined>(undefined)
  useEffect(() => {
    const group = root.current
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      side: T.DoubleSide,
    })
    const meshes = new Map<Model, T.InstancedMesh>()
    const matrix = new T.Matrix4()
    const field = area.surface.sources!
    for (const kind of [...Object.keys(foods), 'camp', 'bundle', 'fur', 'feathers'] as Model[]) {
      const mesh = new T.InstancedMesh(model(kind), material, 256)
      mesh.count = 0
      group.add(mesh)
      meshes.set(kind, mesh)
    }
    function place(kind: Model, x: number, y: number, z: number) {
      const mesh = meshes.get(kind)!
      mesh.setMatrixAt(mesh.count++, matrix.makeTranslation(x, y, z))
    }
    const { size, seed } = area.config
    let lastDrops = ''
    const depleted = new Set<string>()
    refresh.current = () => {
      let changed = false
      const stream = area.link.stream
      if (!stream) return
      const active = new Set<string>()
      for (const [key, entry] of stream.entries) {
        if (!entry.simulate || !stream.live.get(key)?.solid()) continue
        active.add(key)
        if (!field.has(key)) {
          changed = true
          field.set(key, sources(entry.cell, size, seed, area.surface))
        }
      }
      for (const key of field.keys())
        if (!active.has(key)) {
          field.delete(key)
          changed = true
        }
      const { until, hunt } = useGame.getState().supplies
      const now = Date.now()
      // Keep static instance buffers until a tile or a harvest deadline changes.
      for (const id of depleted)
        if (!(until[id] > now)) {
          depleted.delete(id)
          changed = true
        }
      for (const id in until)
        if (until[id] > now && !depleted.has(id)) {
          depleted.add(id)
          changed = true
        }
      const drops = Object.entries(hunt.entries).filter(
        ([, r]) => r.until > now && r.drop && (r.drop.material || r.drop.meat),
      )
      const signature = drops
        .map(([id, r]) => id + ':' + r.until + Number(r.drop!.material) + Number(r.drop!.meat))
        .join(';')
      if (!changed && signature === lastDrops) return
      lastDrops = signature
      for (const mesh of meshes.values()) mesh.count = 0
      for (const list of field.values())
        for (const n of list) if (!(until[n.id] > now)) place(n.kind, n.x, n.y, n.z)
      for (const [, record] of drops) {
        const d = record.drop!
        if (!field.has(chunkAt([d.x, d.z], size).join(','))) continue
        if (d.meat) place('bundle', d.x, d.y, d.z)
        if (d.material) place(d.kind === 'wolf' ? 'fur' : 'feathers', d.x + 0.33, d.y + 0.035, d.z)
      }
      for (const c of camps)
        if (c.id !== 'clearing' && field.has(chunkAt([c.x, c.z], size).join(',')))
          place('camp', c.x, area.surface.ground(c.x, c.z), c.z)
      for (const mesh of meshes.values()) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.boundingSphere = null
        mesh.visible = mesh.count > 0
      }
    }
    return () => {
      field.clear()
      refresh.current = undefined
      for (const mesh of meshes.values()) {
        group.remove(mesh)
        mesh.dispose()
        mesh.geometry.dispose()
      }
      material.dispose()
    }
  }, [area])
  const timer = useRef(0)
  useFrame((_, dt) => {
    timer.current -= dt
    if (timer.current <= 0 && !useGame.getState().paused) {
      refresh.current?.()
      timer.current = 0.25
    }
  })
  return <group ref={root} />
}
