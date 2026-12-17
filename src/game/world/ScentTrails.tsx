import { useAdventure } from '../../stores/adventures'
import { temple, trails } from '../adventures/routes'
import { scentPath, camp } from './basin/vaults'
import { useVault } from '../../stores/vaults'
import { useTrial } from '../../stores/trials'
import { trackingPath } from '../trials/course'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as T from 'three'
import { useGame } from '../../stores/game'
import { presets } from '../../config/game'
import type { Surface, Movement } from '../player/form'
import { randomStream } from '../../utils/math'

export const scents = [
  {
    color: '#ffc44c',
    path: [
      [0, 14],
      [-1, 11],
      [-4, 12],
      [-5, 16],
      [-13, 16],
      [-19, 10],
      [-26, 9],
      [-29, 6],
      [-31, 4],
      [-32, 3.1],
    ],
  },
  {
    color: '#59ffeb',
    path: [
      [0, 14],
      [-1, 12.5],
      [-5, 14],
      [-6, 18],
      [-13, 16],
      [-20, 16],
      [-25, 12],
      [-29, 9],
      [-33, 11],
      [-36, 13.2],
    ],
  },
  {
    color: '#ffc44c',
    path: [
      [-8, -67],
      [-8, -94],
      [-51, -124],
      [-113, -115],
      [-152, -82],
      [-182, -95],
    ],
  },
  {
    color: '#59ffeb',
    path: [
      [-493, 83],
      [-534, 65],
      [-610, 26],
      [-635, -7],
      [-680, -171],
      [-744, -234],
      [-786, -262],
    ],
  },
]
function makeTrails(ground: Surface['ground'], paths: typeof scents) {
  const points: number[] = [],
    colors: number[] = [],
    seeds: number[] = []
  const rand = randomStream(411)
  for (const { color, path } of paths) {
    const curve = new T.CatmullRomCurve3(path.map(([x, z]) => new T.Vector3(x, 0, z)))
    const tint = new T.Color(color)
    for (let i = 0; i < 600; i++) {
      const t = rand(),
        end = t > 0.89
      const p = curve.getPointAt(end ? 1 : t / 0.89)
      const x = p.x + (rand() - 0.5) * (end ? 1 : 0.42),
        z = p.z + (rand() - 0.5) * (end ? 1 : 0.42)
      points.push(x, ground(x, z) + 0.26 + rand() * (end ? 1.65 : 0.38), z)
      colors.push(...tint.toArray())
      seeds.push(t, end ? 1 : 0, rand())
    }
  }
  // Interleave all trails so each density tier preserves both paths.
  const geometry = new T.BufferGeometry()
  for (const [key, data] of Object.entries({ position: points, color: colors, seed: seeds })) {
    const array = new Float32Array(data.length)
    for (let i = 0; i < 600; i++)
      for (let k = 0; k < paths.length; k++) {
        const j = (i + 600 * k) * 3
        array.set(data.slice(j, j + 3), (i * paths.length + k) * 3)
      }
    geometry.setAttribute(key, new T.BufferAttribute(array, 3))
  }
  return geometry
}
export function ScentTrails({
  motor,
  ground,
}: {
  ground: Surface['ground']
  motor: RefObject<Movement | null>
}) {
  const ref = useRef<T.Points<T.BufferGeometry, T.ShaderMaterial>>(null!)
  const tracking = useTrial((s) => s.phase === 'running' && s.course?.form === 'wolf')
  const caravan = useVault(
    (s) => s.active === camp && (s.stages[camp.id] === 'scent' || s.stages[camp.id] === 'tracked'),
  )
  const trail = useAdventure((s) =>
    s.step === 'trail' || s.step === 'prints' ? trails[s.active === temple ? 0 : 1][s.step] : null,
  )
  const paths = useMemo(
    () =>
      trail
        ? [{ color: '#62ddff', path: trail }]
        : caravan
          ? [{ color: '#e3a1ff', path: scentPath }]
          : tracking
            ? [{ color: '#ffc44c', path: trackingPath }]
            : scents,
    [tracking, caravan, trail],
  )
  const g = useMemo(() => makeTrails(ground, paths), [ground, paths])
  useEffect(() => () => g.dispose(), [g])
  const uniforms = useMemo(() => ({ clock: { value: 0 }, fade: { value: 0 } }), [])
  useFrame((_, dt) => {
    const m = motor.current?.motion,
      state = useGame.getState()
    ref.current.visible = !!m?.scent && state.form === 'wolf'
    if (!ref.current.visible || !m) return
    const live = ref.current.material.uniforms
    if (!state.paused) live.clock.value += dt * (state.reduced ? 0.32 : 1)
    live.fade.value = Math.min(1, m.scent * 2)
    g.setDrawRange(
      0,
      Math.round(600 * paths.length * presets[state.quality].particles * (state.reduced ? 0.5 : 1)),
    )
  })
  return (
    <points ref={ref} geometry={g}>
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        vertexColors
        vertexShader={`
 attribute vec3 seed;
 uniform float clock;
 varying vec3 tint;
 varying float strength;
 void main(){
 vec3 p=position;
 p.y+=sin(clock*2.4+seed.z*24.)*.09;
 vec4 v=modelViewMatrix*vec4(p,1.);
 tint=color;
 strength=.59+.41*pow(.5+.5*cos(seed.x*94.-clock*5.),3.);
 strength*=1.-smoothstep(14.,32.,-v.z);
 gl_Position=projectionMatrix*v;
 gl_PointSize=clamp((112.+50.*seed.z+seed.y*45.)/max(.1,-v.z),2.,28.);
 }`}
        fragmentShader={`
 varying vec3 tint;
 varying float strength;
 uniform float fade;
 void main(){
 float r=length(gl_PointCoord-.5)*2.;
 gl_FragColor=vec4(tint+.35*max(0.,1.-r*3.),strength*fade*(1.-smoothstep(.18,.95,r)));
 }`}
      />
    </points>
  )
}
