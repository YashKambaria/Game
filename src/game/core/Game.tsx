import { testing } from './mode.ts'
import type { ReactNode } from 'react'
import type { PlaySurface } from '../player/form'
import { Suspense, useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { advance, climate, clockText, uniforms } from '../environment/climate'
import { Physics } from '@react-three/rapier'
import * as T from 'three'
import { Player } from '../player/Player'
import { species } from '../creatures/registry'
import { presets, STEP } from '../../config/game'
import { useGame } from '../../stores/game'

for (const form of Object.values(species)) useGLTF.preload(form.asset, false, false)

function Sun({ expanded }: { expanded: boolean }) {
  const size = useGame((s) => presets[s.quality].shadows)
  const light = useRef<T.DirectionalLight>(null!)
  const target = useMemo(() => new T.Object3D(), [])
  const ambient = useRef<T.HemisphereLight>(null!)
  useFrame(({ camera, scene }, dt) => {
    advance(Math.min(dt, 0.12))
    const c = climate
    const fog = scene.fog as T.FogExp2
    fog.color.copy(c.fog)
    const distance = Math.hypot(camera.position.x, camera.position.z, camera.position.y)
    const local = 1 - T.MathUtils.smoothstep(distance, 28, 112)
    const valley = expanded
      ? (1 - 0.48 * T.MathUtils.smoothstep(distance, 46, 90)) * c.day * (1 - c.cloud * 0.7)
      : 0
    fog.color.lerp(valleyHaze, valley * 0.65)
    const altitude = T.MathUtils.smoothstep(camera.position.y, 12, 140)
    fog.density =
      uniforms.uDensity.value *
      (expanded ? 0.26 - 0.128 * altitude + 0.57 * local + 0.34 * valley : 0.48)
    const el = document.getElementById('world-time')
    const label = clockText() + '  ·  ' + c.forecast
    if (el && el.textContent !== label) el.textContent = label
    ambient.current.color.copy(c.ambient).lerp(skylight, valley * 0.72)
    ambient.current.intensity = 0.84 + 0.86 * c.day + 0.18 * c.cloud - 0.35 * valley
    ambient.current.groundColor
      .set('#786998')
      .lerp(dayGround, c.day)
      .lerp(bounce, valley * 0.78)
    light.current.color.copy(c.light)
    light.current.intensity = (0.53 + 1.68 * c.day + 0.76 * valley) * (1 - 0.74 * c.cloud)
    offset.copy(c.sun)
    offset.y = Math.max(0.22, Math.abs(offset.y))
    offset.normalize().multiplyScalar(44)

    const snap = 44 / size
    target.position.set(
      Math.round(camera.position.x / snap) * snap,
      camera.position.y - 3,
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
const valleyHaze = new T.Color('#95bddf'),
  skylight = new T.Color('#98cfff'),
  bounce = new T.Color('#9e84a9')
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
export function Game({
  surface,
  children,
  wildlife,
}: {
  surface: PlaySurface
  children: ReactNode
  wildlife?: ReactNode
}) {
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
      camera={{ fov: 52, near: 0.055, far: surface.visit ? 1580 : 340, position: [0, 4, 19] }}
    >
      <color attach="background" args={['#bee7fa']} />
      <fogExp2 attach="fog" args={['#b5dded', 0.012]} />
      <Sun expanded={!!surface.visit} />
      {testing && <Counter />}
      <Suspense fallback={null}>
        <Physics paused={paused} timeStep={STEP} interpolate updatePriority={-50}>
          {children}
          <Player surface={surface} />
          {wildlife}
          <Ready />
        </Physics>
      </Suspense>
    </Canvas>
  )
}
