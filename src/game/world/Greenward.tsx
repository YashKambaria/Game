import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import * as T from 'three'
import { presets } from '../../config/game'
import { useGame } from '../../stores/game'
import { bushes, undergrowth } from './flora'
import { landmarks } from './landmarks'
import { arch, opportunities, spire, reserved } from './region'
import { base, rocks, ruins } from './stone'
import type { Shapes } from './shapes'
import { ground, pathDistance } from './terrain'

const woods = '/environment/woods.glb',
  sanctum = '/environment/sanctum.glb'
useGLTF.preload(woods, false, false)
useGLTF.preload(sanctum, false, false)

export const inWood = (x: number, z: number) =>
  Math.hypot(x + 26, z - 5) < 18 || Math.hypot(x + 9, z + 11) < 13
export function useWood(name: string) {
  return useGLTF(woods, false, false).nodes[name] as T.Mesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >
}

// Record the seeded transforms while generating the original collision geometry.
// The visual kit never consumes the terrain or landmark random streams.
export function arrange(scree: Shapes) {
  const groups: Record<string, T.Matrix4[]> = {}
  function add(id: string, matrix: T.Matrix4) {
    groups[id] ??= []
    groups[id].push(matrix)
  }
  const stones = rocks(scree, (x, z, matrix) => {
    if (!inWood(x, z)) return false
    add(matrix.elements[5] > 1.1 ? 'Scarp' : 'Tor', matrix)
    return true
  })
  const sites = landmarks((a, b) => {
    const delta = new T.Vector3(...b).sub(new T.Vector3(...a))
    const length = delta.length()
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), delta.normalize())
    add(
      a[0] < -30 ? 'Windfall' : 'NurseLog',
      new T.Matrix4().compose(new T.Vector3(...a), q, new T.Vector3(length / 4, 1, 1)),
    )
  })
  add('Watchtower', new T.Matrix4().makeTranslation(spire.x, 0, spire.z))
  add('MoonGate', new T.Matrix4().makeTranslation(arch.x, base, arch.z))
  const temple = ruins((m, broken) => add(broken ? 'Relic' : 'Column', m))
  function plant(id: string, x: number, z: number, r: number, a: number) {
    add(
      id,
      new T.Matrix4()
        .makeRotationY(a)
        .scale(new T.Vector3(r, r, r))
        .setPosition(x, ground(x, z), z),
    )
  }
  for (const [i, list] of [bushes, undergrowth[0].items].entries()) {
    for (const { x, z, size, angle } of list)
      if (inWood(x, z)) plant(i ? 'Fern' : 'Hazel', x, z, size, angle)
  }
  // Screen the old den roof and thicket without planting in either entrance.
  const den = opportunities.burrow
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      add(
        'Scarp',
        new T.Matrix4()
          .makeScale(0.53, 1.22, 0.82)
          .setPosition(den.x + side * 2.81, 2.99, den.z - 5.37 + i * 0.86),
      )
      add(
        'Hazel',
        new T.Matrix4()
          .makeScale(1.33, 1.16, 1.25)
          .setPosition(den.x + side * 2, 4.35, den.z - 5 + i * 1.32),
      )
    }
  }
  const bank = opportunities.thicket
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4
    plant('Hazel', bank.x + 1.29 * Math.cos(a), bank.z - 1.34 + 1.18 * Math.sin(a), 1.42, a)
  }
  // Purple drifts on the outside bends, framing the arch and fallen timber.
  for (const [cx, cz] of [
    [-16, 7],
    [-19, 10],
    [-23, 4],
    [-26, 8],
    [-11, -8],
    [-5, -9],
    [-10, -11],
    [-6, -12],
  ]) {
    for (let j = 0; j < 9; j++) {
      const x = cx + 0.19 * j * Math.cos(j * 2.4),
        z = cz + 0.14 * j * Math.sin(j * 2.4)
      if (!reserved(x, z) && pathDistance(x, z) > 1.2)
        plant('Fireweed', x, z, 0.66 + 0.36 * Math.sin(j * 8), j)
    }
  }
  return { groups, stones, sites, temple }
}

function Batch({
  mesh,
  transforms,
  detail,
}: {
  mesh: T.Mesh
  transforms: T.Matrix4[]
  detail: boolean
}) {
  const ref = useRef<T.InstancedMesh>(null!)
  const range = useGame((s) => presets[s.quality].range)
  useLayoutEffect(() => {
    transforms.forEach((matrix, i) => ref.current.setMatrixAt(i, matrix))
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [transforms, mesh])
  useFrame(({ camera }) => {
    const batch = ref.current
    if (detail && batch.boundingSphere)
      batch.visible = batch.boundingSphere.distanceToPoint(camera.position) < range
  })
  return (
    <instancedMesh
      ref={ref}
      args={[mesh.geometry, mesh.material, transforms.length]}
      receiveShadow
      castShadow={!detail}
    />
  )
}

export function Greenward({
  kit,
  wind,
}: {
  kit: ReturnType<typeof arrange>
  wind: { value: number }
}) {
  const forest = useGLTF(woods, false, false)
  const ruin = useGLTF(sanctum, false, false)
  const material = useWood('Elder').material
  const masonry = (ruin.nodes.MoonGate as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>).material
  useLayoutEffect(() => {
    // The pigment of the inlaid turquoise is unique to the seven shrine stones.
    masonry.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(.095,.68,.54)*smoothstep(.36,.72,vColor.g-vColor.r);`,
      )
    }
    masonry.needsUpdate = true
    material.onBeforeCompile = (shader) => {
      shader.uniforms.wind = wind
      // Allow the lens to clear fine branches outside the simpler swept hull.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `
        #include <alphatest_fragment>
        if(vMapUv.x<.5 && vViewPosition.z<.48) discard;
        diffuseColor.rgb*=1.22;`,
      )
      shader.vertexShader =
        'uniform float wind;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
       if(uv.y>.5) transformed.x+=.047*uv.y*sin(wind+instanceMatrix[3].x*.6+position.z);
     `,
        )
    }
    material.needsUpdate = true
    return () => {
      material.onBeforeCompile = () => {}
      masonry.onBeforeCompile = () => {}
    }
  }, [material, masonry, wind])
  return (
    <>
      {Object.entries(kit.groups).map(([id, transforms]) => (
        <Batch
          key={id}
          mesh={(forest.nodes[id] ?? ruin.nodes[id]) as T.Mesh}
          transforms={transforms}
          detail={['Fireweed', 'Fern', 'Hazel'].includes(id)}
        />
      ))}
    </>
  )
}
