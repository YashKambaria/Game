import { Wildlife } from '../creatures/Wildlife'
import { Suspense, useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Sparkles, useGLTF } from '@react-three/drei'
import { advance, climate, clockText, uniforms } from '../environment/climate'
import { arch } from '../world/terrain'
import { base } from '../world/stone'
import { Physics } from '@react-three/rapier'
import * as T from 'three'
import { Valley } from '../world/Valley'
import { Player } from '../player/Player'
import { species } from '../creatures/registry'
import { presets, STEP } from '../../config/game'
import { useGame } from '../../stores/game'

for (const form of Object.values(species)) useGLTF.preload(form.asset, false, false)

function Sun() {
  const size = useGame((s) => presets[s.quality].shadows)
  const light = useRef<T.DirectionalLight>(null!)
  const target = useMemo(() => new T.Object3D(), [])
  const ambient = useRef<T.HemisphereLight>(null!)
  useFrame(({ camera, scene }, dt) => {
    advance(Math.min(dt, 0.12))
    const c = climate
    const fog = scene.fog as T.FogExp2
    fog.color.copy(c.fog)
    fog.density = uniforms.uDensity.value
    const el = document.getElementById('world-time')
    const label = clockText() + '  ·  ' + c.forecast
    if (el && el.textContent !== label) el.textContent = label
    ambient.current.color.copy(c.ambient)
    ambient.current.intensity = 0.84 + 0.86 * c.day + 0.18 * c.cloud
    ambient.current.groundColor.set('#786998').lerp(dayGround, c.day)
    light.current.color.copy(c.light)
    light.current.intensity = (0.53 + 1.68 * c.day) * (1 - 0.74 * c.cloud)
    offset.copy(c.sun)
    offset.y = Math.max(0.22, Math.abs(offset.y))
    offset.normalize().multiplyScalar(44)

    const snap = 44 / size
    target.position.set(
      Math.round(camera.position.x / snap) * snap,
      1,
      Math.round(camera.position.z / snap) * snap,
    )
    light.current.position.copy(target.position).add(offset)
  })
  return (
    <>
      <hemisphereLight ref={ambient} args={['#c6e4ff', '#ffded4', 1.73]} />
      <primitive object={target} />
      <directionalLight
        key={size}
        ref={light}
        target={target}
        color="#ffedcc"
        intensity={2.12}
        castShadow
        shadow-mapSize={[size, size]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-camera-near={0.1}
        shadow-camera-far={99}
        shadow-bias={-0.00028}
        shadow-normalBias={0.034}
        shadow-radius={2}
      />
    </>
  )
}
const dayGround = new T.Color('#ffded4')
const offset = new T.Vector3(26, 33, 12)
function Counter() {
  const values = useRef({ frames: 0, t: 0 })
  useFrame((_, dt) => {
    const v = values.current
    v.frames++
    v.t += dt
    if (v.t > 0.5) {
      const el = document.getElementById('fps')
      if (el) el.textContent = Math.round(v.frames / v.t) + ' FPS'
      v.t = v.frames = 0
    }
  })
  return null
}
function Ready() {
  useLayoutEffect(() => {
    document.body.classList.add('ready')
  }, [])
  return null
}
export function Game() {
  const paused = useGame((s) => s.paused),
    dpr = useGame((s) => presets[s.quality].dpr)
  return (
    <Canvas
      shadows={{ type: T.PCFSoftShadowMap }}
      dpr={[1, dpr]}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: T.LinearToneMapping,
      }}
      camera={{ fov: 52, near: 0.055, far: 340, position: [0, 4, 19] }}
    >
      <color attach="background" args={['#bee7fa']} />
      <fogExp2 attach="fog" args={['#b5dded', 0.012]} />
      <Sun />
      {import.meta.env.DEV && <Counter />}
      <Suspense fallback={null}>
        <Physics paused={paused} timeStep={STEP} interpolate updatePriority={-50}>
          <Valley />
          <Sparkles
            position={[arch.x, base + 2, arch.z]}
            scale={[4.1, 4.5, 3]}
            count={53}
            speed={0.32}
            size={4}
            color="#ffe7a1"
          />
          <Player />
          <Suspense fallback={null}>
            <Wildlife />
          </Suspense>
          <Ready />
        </Physics>
      </Suspense>
    </Canvas>
  )
}
