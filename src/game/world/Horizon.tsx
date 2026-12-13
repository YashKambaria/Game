import { useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { Shapes, type Point } from './shapes'
import { randomStream } from '../../utils/math'
import { lake } from './terrain'
import { useGame } from '../../stores/game'

function mountains() {
  const s = new Shapes(),
    rand = randomStream(111)
  for (let k = 0; k < 52; k++) {
    const a = k * 2.4,
      d = 81 + rand() * 49
    const x = Math.sin(a) * d,
      z = -Math.cos(a) * d
    const h = 16 + rand() * 18 + (d - 81) * 0.31,
      r = 18 + rand() * 19
    let prev: Point[] = Array(16).fill([x, h, z])
    for (let j = 0; j < 5; j++) {
      const ring: Point[] = prev.map((_, i) => {
        const angle = (i * Math.PI) / 8
        const f = [0.075, 0.17, 0.27, 0.59, 1.25][j] * (0.7 + 0.6 * rand())
        const down = [0.1, 0.19, 0.28, 0.56, 1.3][j] * (0.79 + rand() * 0.42)
        return [x + r * f * Math.sin(angle) + j * 2, h * (1 - down), z + r * f * Math.cos(angle)]
      })
      for (let i = 0; i < 16; i++) {
        const n = (i + 1) % 16
        const shade = (white: boolean) => (white ? '#f1faff' : j === 4 ? '#426c72' : '#66819a')
        const snow = h > 29 && j < 2
        s.tri(prev[i], ring[i], ring[n], shade(snow))
        if (j) s.tri(prev[i], ring[n], prev[n], shade(snow || (j === 2 && h > 29 && rand() > 0.48)))
      }
      prev = ring
    }
  }
  return s.geometry()
}

function clouds() {
  const s = new Shapes(),
    rand = randomStream(73)
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4,
      h = 24 + rand() * 55
    for (let j = -4; j < 5; j++) {
      const x = Math.sin(a) * 163 + j * 6 * Math.cos(a),
        z = -Math.cos(a) * 163 + j * 6 * Math.sin(a)
      const w = (5 - Math.abs(j)) * rand() * 2.65 + 2
      s.clump([x, h + w * 0.39, z], [w + 6, w * 0.68, w + 3], '#fffdf2', 1)
    }
  }
  return s.geometry()
}

const skyFragment = `
  varying vec3 direction;
  void main() {
    vec3 d=normalize(direction);
    float up=smoothstep(-0.04,0.51,d.y);
    vec3 c=mix(vec3(.8,.941,1.),vec3(.036,.34,.76),pow(up,.48));
    float sun=max(0.,dot(d,normalize(vec3(.63,.42,-1.))));
    c+=vec3(1.,.86,.53)*(.48*pow(sun,15.)+.7*pow(sun,300.)+smoothstep(.9993,.9995,sun));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`

export function Horizon() {
  const peaks = useMemo(mountains, []),
    vapor = useMemo(clouds, [])
  useEffect(
    () => () => {
      peaks.dispose()
      vapor.dispose()
    },
    [peaks, vapor],
  )
  return (
    <>
      <mesh frustumCulled={false} renderOrder={-10}>
        <sphereGeometry args={[248, 32, 24]} />
        <shaderMaterial
          side={T.BackSide}
          depthWrite={false}
          vertexShader="varying vec3 direction; void main(){direction=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          fragmentShader={skyFragment}
        />
      </mesh>
      <mesh geometry={vapor}>
        <meshLambertMaterial fog={false} vertexColors emissive="#7991aa" />
      </mesh>
      <mesh geometry={peaks}>
        <meshLambertMaterial vertexColors side={T.DoubleSide} />
      </mesh>
    </>
  )
}

export function Water() {
  const clock = useMemo(() => ({ value: 0 }), [])
  useFrame((_, dt) => {
    if (!useGame.getState().paused) clock.value += dt
  })
  return (
    <mesh rotation-x={-Math.PI / 2} position={[lake.x, lake.y, lake.z]} receiveShadow>
      <planeGeometry args={[34, 40, 82, 96]} />
      <meshLambertMaterial
        flatShading
        color="#39c3cc"
        emissive="#075868"
        onBeforeCompile={(shader) => {
          shader.uniforms.waveTime = clock
          shader.vertexShader =
            'uniform float waveTime; varying vec2 pond;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
          #include <begin_vertex>
          pond = position.xy;
          transformed.z+=.038*sin(position.x*1.7+position.y*3.+waveTime*1.5)+.02*cos(position.y*4.-waveTime);
        `,
            )
          shader.fragmentShader =
            'varying vec2 pond; uniform float waveTime;\n' +
            shader.fragmentShader.replace(
              '#include <opaque_fragment>',
              `
          float depth=length(pond/vec2(15.,18.));
          outgoingLight*=mix(vec3(.18,.46,.76),vec3(1.12,1.16,1.),smoothstep(.23,.98,depth));
          float spark=sin(pond.y*14.+sin(pond.x*2.+waveTime)+waveTime)*cos(pond.x*1.6+pond.y*8.-waveTime*.7+cos(pond.y*1.3+pond.x));
          outgoingLight+=.043*sin(pond.y*4.+sin(pond.x*2.+waveTime)+waveTime);
          outgoingLight+=vec3(.75,.94,1.)*smoothstep(.90,.995,spark);
          #include <opaque_fragment>
        `,
            )
        }}
      />
    </mesh>
  )
}
