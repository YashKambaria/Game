import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import type { Instance } from './flora'
import { woodland as tree } from './woodland'
import { inWood, useWood } from './Greenward'
import { presets } from '../../config/game'
import { useGame } from '../../stores/game'

// Near, kit and distant batches per species. Repartition only after significant translation.
// Distant crowns keep the silhouette but omit fine leaves and shadow casting.
export function Grove({
  items,
  species,
  material,
}: {
  items: Instance[]
  species: number
  material: T.Material
}) {
  const model = useWood(species < 2 ? 'Cedar' : species === 2 ? 'Elder' : 'Copper')
  const hero = useRef<T.InstancedMesh>(null!)
  const near = useRef<T.InstancedMesh>(null!),
    far = useRef<T.InstancedMesh>(null!)
  const limit = useGame((s) => presets[s.quality].range)
  const { full, simple, transforms } = useMemo(
    () => ({
      full: tree(species),
      simple: tree(species, true),
      transforms: items.map(({ angle, size, x, y, z }) =>
        new T.Matrix4()
          .makeRotationY(angle)
          .scale(new T.Vector3(size, size, size))
          .setPosition(x, y, z),
      ),
    }),
    [items, species],
  )
  const last = useMemo(() => new T.Vector3(999, 0, 0), [limit, items])
  useEffect(
    () => () => {
      full.dispose()
      simple.dispose()
    },
    [full, simple],
  )
  useFrame(({ camera }) => {
    if (last.distanceToSquared(camera.position) < 4) return
    last.copy(camera.position)
    const a = near.current,
      b = far.current
    const c = hero.current
    a.count = b.count = c.count = 0
    for (let i = 0; i < items.length; i++) {
      const t = items[i],
        d = (t.x - last.x) ** 2 + (t.z - last.z) ** 2
      const mesh = d < limit * limit ? (inWood(t.x, t.z) ? c : a) : b
      mesh.setMatrixAt(mesh.count++, transforms[i])
    }
    for (const mesh of [a, b, c]) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  })
  return (
    <>
      <instancedMesh
        ref={hero}
        args={[model.geometry, model.material, items.length]}
        receiveShadow
        castShadow
      />
      <instancedMesh ref={near} args={[full, material, items.length]} receiveShadow castShadow />
      <instancedMesh ref={far} args={[simple, material, items.length]} />
    </>
  )
}
