import { EscapeForest } from '../trials/EscapeForest'
import { useTrial } from '../../stores/trials'
import { jewels } from './secrets'
import { Sparkles } from '@react-three/drei'
import { woodlandAtlas, thicket } from './woodland'
import { meadow, wildflowers } from './meadow'
import { forestFloor, mineralGrain, weathered } from './patina'
import { Grove } from './Grove'
import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { RigidBody, TrimeshCollider } from '@react-three/rapier'
import * as T from 'three'
import { groundGeometry, triangles, vertices } from './terrain'
import { undergrowth, blooms, bushes, grove, grassTiles, type Instance } from './flora'
import { pebbles } from './stone'
import { Greenward, arrange, inWood } from './Greenward'
import { Shapes } from './shapes'

import { Water } from './Water'
import { Effects } from '../environment/Effects'
import type { RapierCollider } from '@react-three/rapier'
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
  const a = stones.getAttribute('position').array,
    b = temple.getAttribute('position').array
  const extra = sites.getAttribute('position').array
  const points = new Float32Array(a.length + b.length + extra.length)
  points.set(extra, a.length + b.length)
  points.set(a)
  points.set(b, a.length)
  return [points, Uint32Array.from({ length: points.length / 3 }, (_, i) => i)] as [
    Float32Array,
    Uint32Array,
  ]
}

const outerBushes = bushes.filter((t) => !inWood(t.x, t.z))
const outside = undergrowth.map(({ items }, i) =>
  i === 0 ? items.filter((t) => !inWood(t.x, t.z)) : items,
)
export function Valley({ terrainHandles }: { terrainHandles: Set<number> }) {
  const density = useGame((s) => presets[s.quality].grass)
  const escaping = useTrial((s) => s.phase === 'running' && s.course?.form === 'rabbit')
  const groundRef = useRef<RapierCollider>(null!)
  useEffect(() => {
    const h = groundRef.current.handle
    terrainHandles.add(h)
    return () => {
      terrainHandles.delete(h)
    }
  }, [terrainHandles])
  const landscape = useMemo(() => {
    const scree = new Shapes(),
      kit = arrange(scree),
      stones = kit.stones.visible,
      sites = kit.sites.visible
    const grain = mineralGrain(),
      soil = groundGeometry(),
      litter = forestFloor(soil)
    const solid = weathered(grain, true),
      earth = weathered(grain),
      atlas = woodlandAtlas()
    const grassMaterial = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    const glow = new Shapes()
    jewels(glow)
    const details = undergrowth.map((t) => t.build())
    const canopy = new T.MeshLambertMaterial({
      vertexColors: true,
      map: atlas,
      alphaTest: 0.39,
      side: T.DoubleSide,
    })
    canopy.shadowSide = T.DoubleSide
    const canvas = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    const wind = { value: 0 }
    canopy.onBeforeCompile = (shader) => {
      shader.uniforms.wind = wind
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        if(vMapUv.y>.5)normal*=faceDirection;
      `,
      )
      shader.vertexShader =
        'uniform float wind;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       float phase=sin(instanceMatrix[3].x*1.34+instanceMatrix[3].z*.47);
       vColor.rgb*=vec3(1.+phase*.26,1.+phase*.095,1.-phase*.18);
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
        float drift=sin(dot(patchOrigin,vec2(.73,.34)))+sin(dot(patchOrigin,vec2(-.36,1.17)));
        vColor.rgb*=1.+drift*vec3(.105,.06,-.035);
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
      kit,
      trees: canopyMesh(),
      obstacles: obstacleMesh(kit.stones.collision, kit.temple, kit.sites.collision),
      soil,
      litter,
      grain,
      atlas,
      earth,
      gravel: pebbles(scree),

      bush: thicket(),
      grass: meadow(),
      flowers: ['#fff5d7', '#ffb72c', '#a282ff'].map(wildflowers),
    }
  }, [])
  useFrame((_, dt) => {
    if (!useGame.getState().paused) landscape.wind.value += dt
  })
  useEffect(
    () => () => {
      const { soil, stones, kit, gravel, bush, grass, flowers, solid, grassMaterial } = landscape
      for (const resource of [
        landscape.caps,
        landscape.litter,
        landscape.grain,
        landscape.atlas,
        landscape.earth,
        landscape.sites,
        landscape.canvas,
        landscape.canopy,
        ...landscape.details,
        soil,
        stones,
        kit.stones.collision,
        kit.sites.collision,
        kit.temple,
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
      <RigidBody type="fixed" colliders={false}>
        <TrimeshCollider ref={groundRef} args={[vertices, triangles]} />
        {!escaping && <TrimeshCollider args={landscape.obstacles} />}
        {!escaping && <TrimeshCollider args={landscape.trees} collisionGroups={0x00010005} />}
      </RigidBody>
      {escaping && <EscapeForest canopy={landscape.canopy} />}
      {[landscape.soil, landscape.stones, landscape.gravel].map((g, i) => (
        <mesh
          key={i}
          visible={!escaping || i === 0}
          geometry={g}
          receiveShadow
          castShadow={i === 1}
          material={i === 0 ? landscape.earth : landscape.solid}
        />
      ))}
      <group visible={!escaping}>
        <Greenward kit={landscape.kit} wind={landscape.wind} />
        {grove.map((items, i) => (
          <Grove key={i} species={i} items={items} material={landscape.canopy} />
        ))}
        <mesh geometry={landscape.litter} material={landscape.canvas} receiveShadow />
        <Scatter geometry={landscape.bush} items={outerBushes} material={landscape.canopy} shadow />
      </group>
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
      <group visible={!escaping}>
        <mesh geometry={landscape.sites} material={landscape.canvas} castShadow receiveShadow />
        {outside.map((items, i) => (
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
      </group>
      <Effects />
      <Water />
    </>
  )
}
