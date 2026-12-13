import { jewels } from './secrets'
import { Sparkles } from '@react-three/drei'
import { Grove } from './Grove'
import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { RigidBody, TrimeshCollider } from '@react-three/rapier'
import * as T from 'three'
import { groundGeometry, triangles, vertices } from './terrain'
import {
  undergrowth,
  blooms,
  bushes,
  flowers,
  grove,
  shrub,
  tuft,
  grassTiles,
  type Instance,
} from './flora'
import { pebbles, rocks, ruins } from './stone'
import { Shapes } from './shapes'
import { landmarks } from './landmarks'
import { Water } from './Water'
import { Effects } from '../environment/Effects'
import { Horizon } from './Horizon'
import { useGame } from '../../stores/game'
import { presets } from '../../config/game'

function Scatter({
  geometry,
  items,
  material,
  shadow = false,
  density = 1,
}: {
  geometry: T.BufferGeometry
  items: Instance[]
  shadow?: boolean
  density?: number
  material: T.Material
}) {
  const ref = useRef<T.InstancedMesh>(null!)
  const range = useGame((s) => presets[s.quality].range)
  const tile = items.length > 0 && grassTiles.includes(items)
  useFrame(({ camera }) => {
    const mesh = ref.current
    if (!tile || !mesh.boundingSphere) return
    const d = camera.position.distanceTo(mesh.boundingSphere.center)
    // Progressive instance thinning outside the player's immediate tile.
    const amount = T.MathUtils.smoothstep(d, range * 0.41, range + 9)
    mesh.count = Math.floor(items.length * density * (1 - amount))
    mesh.visible = mesh.count > 0
  })
  useLayoutEffect(() => {
    const m = new T.Matrix4(),
      scale = new T.Vector3()
    const mesh = ref.current
    mesh.count = items.length
    for (let i = 0; i < mesh.count; i++) {
      const { x, y, z, size, angle } = items[i]
      m.makeRotationY(angle).scale(scale.setScalar(size)).setPosition(x, y, z)
      mesh.setMatrixAt(i, m)
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items, density])
  return (
    <instancedMesh
      args={[geometry, material, items.length]}
      ref={ref}
      castShadow={shadow}
      receiveShadow
    />
  )
}

// Keep simplified tree volumes solid but distinguish them from landing surfaces.
function canopyMesh() {
  const s = new Shapes()
  grove.forEach((list, k) =>
    list.forEach(({ x, y, z, size: r }) => {
      const wide = k >= 2
      s.branch(
        [x, y - r, z],
        [x, y + r * 5, z],
        r * (wide ? 0.49 : 0.25),
        r * (wide ? 0.29 : 0.15),
        'white',
        8,
      )
      if (wide) s.clump([x, y + 5.33 * r, z], [4.1 * r, 2.83 * r, 4.1 * r], 'white', 1)
      else s.branch([x, y + 1.72 * r, z], [x, y + 7.37 * r, z], 1.67 * r, 0.1 * r, 'white', 9)
    }),
  )
  const vertices = s.geometry().getAttribute('position').array as Float32Array
  return [vertices, Uint32Array.from({ length: vertices.length / 3 }, (_, i) => i)] as [
    Float32Array,
    Uint32Array,
  ]
}
function obstacleMesh(stones: T.BufferGeometry, temple: T.BufferGeometry, sites: T.BufferGeometry) {
  const s = new Shapes()
  // A final backstop beyond the steep ridge keeps even repeated jumps inside the mesh.
  for (let i = 0; i < 80; i++) {
    const a = (i * Math.PI) / 40,
      b = ((i + 1) * Math.PI) / 40
    const x = 63 * Math.cos(a),
      z = 63 * Math.sin(a),
      u = 63 * Math.cos(b),
      v = 63 * Math.sin(b)
    s.tri([x, -2, z], [u, -2, v], [x, 40, z], 'white')
    s.tri([x, 40, z], [u, -2, v], [u, 40, v], 'white')
  }
  const pos = s.geometry().getAttribute('position').array
  const a = stones.getAttribute('position').array,
    b = temple.getAttribute('position').array
  const extra = sites.getAttribute('position').array
  const points = new Float32Array(a.length + b.length + pos.length + extra.length)
  points.set(extra, a.length + b.length + pos.length)
  points.set(a)
  points.set(b, a.length)
  points.set(pos, a.length + b.length)
  return [points, Uint32Array.from({ length: points.length / 3 }, (_, i) => i)] as [
    Float32Array,
    Uint32Array,
  ]
}

export function Valley() {
  const density = useGame((s) => presets[s.quality].grass)
  const landscape = useMemo(() => {
    const stones = rocks(),
      temple = ruins()
    const solid = new T.MeshLambertMaterial({ vertexColors: true })
    const grassMaterial = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    const glow = new Shapes()
    jewels(glow)
    const sites = landmarks(),
      details = undergrowth.map((t) => t.build())
    const canopy = new T.MeshLambertMaterial({ vertexColors: true })
    const canvas = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    const wind = { value: 0 }
    canopy.onBeforeCompile = (shader) => {
      shader.uniforms.wind = wind
      shader.vertexShader =
        'uniform float wind;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       transformed.x+=smoothstep(1.,7.,position.y)*.096*sin(wind+instanceMatrix[3].x*.63+position.z*.51);
      `,
        )
    }
    grassMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.wind = wind
      shader.vertexShader =
        'uniform float wind;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        // Let near grass bend below the line of sight to small forms.
        vec3 viewPatch=(viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
        float corridor=(1.-smoothstep(.28,1.25,abs(viewPatch.x)))*
          (1.-smoothstep(3.8,6.2,-viewPatch.z))*(1.-smoothstep(.48,1.25,abs(viewPatch.y)));
        transformed.y*=1.-.92*corridor;
        vec2 patchOrigin=instanceMatrix[3].xz;
        transformed.x+=max(position.y,0.)*.16*sin(wind*1.7+dot(patchOrigin,vec2(.64,.29)));
      `,
        )
    }
    return {
      wind,
      caps: glow.geometry(),
      sites,
      details,
      canopy,
      canvas,
      solid,
      grassMaterial,
      stones,
      temple,
      trees: canopyMesh(),
      obstacles: obstacleMesh(stones, temple, sites),
      soil: groundGeometry(),
      gravel: pebbles(),

      bush: shrub(),
      grass: tuft(),
      flowers: ['#fff5d7', '#ffb72c', '#a282ff'].map(flowers),
    }
  }, [])
  useFrame((_, dt) => {
    if (!useGame.getState().paused) landscape.wind.value += dt
  })
  useEffect(
    () => () => {
      const { soil, stones, temple, gravel, bush, grass, flowers, solid, grassMaterial } = landscape
      for (const resource of [
        landscape.caps,
        landscape.sites,
        landscape.canvas,
        landscape.canopy,
        ...landscape.details,
        soil,
        stones,
        temple,
        gravel,

        bush,
        grass,
        ...flowers,
        solid,
        grassMaterial,
      ])
        resource.dispose()
    },
    [landscape],
  )
  return (
    <>
      <Horizon />
      <RigidBody type="fixed" colliders={false}>
        <TrimeshCollider args={[vertices, triangles]} />
        <TrimeshCollider args={landscape.obstacles} />
        <TrimeshCollider args={landscape.trees} collisionGroups={0x00010005} />
      </RigidBody>
      {[landscape.soil, landscape.stones, landscape.temple, landscape.gravel].map((g, i) => (
        <mesh
          key={i}
          geometry={g}
          receiveShadow
          castShadow={i === 1 || i === 2}
          material={landscape.solid}
        />
      ))}
      {grove.map((items, i) => (
        <Grove key={i} species={i} items={items} material={landscape.canopy} />
      ))}
      <Scatter geometry={landscape.bush} items={bushes} material={landscape.solid} shadow />
      {grassTiles.map((items, i) => (
        <Scatter
          key={i}
          geometry={landscape.grass}
          items={items}
          density={density}
          material={landscape.grassMaterial}
        />
      ))}
      {blooms.map((items, i) => (
        <Scatter
          key={i}
          geometry={landscape.flowers[i]}
          items={items}
          material={landscape.grassMaterial}
        />
      ))}
      <mesh geometry={landscape.sites} material={landscape.canvas} castShadow receiveShadow />
      {undergrowth.map(({ items }, i) => (
        <Scatter
          key={i}
          geometry={landscape.details[i]}
          items={items}
          material={landscape.grassMaterial}
        />
      ))}
      <mesh geometry={landscape.caps}>
        <meshBasicMaterial vertexColors />
      </mesh>
      <Sparkles
        position={[-32, 2.82, -2.03]}
        count={38}
        scale={[3.2, 1.65, 3]}
        size={3}
        speed={0.38}
        color="#bffff7"
      />
      <Effects />
      <Water />
    </>
  )
}
