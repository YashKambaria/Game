import { useMemo, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { Shapes, type Point } from './shapes'
import { randomStream } from '../../utils/math'
import { climate, linkClimate } from '../environment/climate'
import { useRef } from 'react'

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
  uniform vec3 uSky,uHorizon,uSun;
  uniform float uDay,uCloud;
  void main(){
    vec3 d=normalize(direction);
    float up=smoothstep(-.04,.54,d.y);
    vec3 c=mix(uHorizon,uSky,pow(up,.52));
    float sun=max(0.,dot(d,uSun));
    float moon=max(0.,dot(d,-uSun));
    vec3 cell=floor(d*410.);
    float stars=step(.998,fract(sin(dot(cell,vec3(13.73,45.21,83.41)))*1737.725));
    c+=(1.-uCloud)*(
       vec3(1.,.79,.42)*(.42*pow(sun,22.)+1.45*smoothstep(.9991,.9993,sun))+
       vec3(.72,.87,1.)*(.15*pow(moon,70.)+.93*smoothstep(.9988,.999,moon)+stars*up*(1.-uDay)));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`

export function Horizon({
  follow = false,
  expanded = false,
}: { expanded?: boolean; follow?: boolean } = {}) {
  const cloudsRef = useRef<T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>>(null!)
  const sky = useRef<T.Group>(null!)
  useFrame(({ camera }) => {
    if (follow) sky.current.position.copy(camera.position)
    const m = cloudsRef.current
    m.rotation.y = climate.elapsed * 0.0014
    m.material.emissive.copy(climate.zenith).multiplyScalar(0.4)
    m.material.color.setScalar((0.09 + 0.91 * climate.day) * (1 - 0.55 * climate.cloud))
  }, 0)
  const peaks = useMemo(() => (follow ? null : mountains()), [follow]),
    vapor = useMemo(clouds, [])
  useEffect(
    () => () => {
      peaks?.dispose()
      vapor.dispose()
    },
    [peaks, vapor],
  )
  return (
    <group ref={sky}>
      <mesh frustumCulled={false} renderOrder={-10}>
        <sphereGeometry args={[248, 32, 24]} />
        <shaderMaterial
          ref={linkClimate}
          side={T.BackSide}
          depthWrite={false}
          vertexShader="varying vec3 direction; void main(){direction=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          fragmentShader={skyFragment}
        />
      </mesh>
      <mesh ref={cloudsRef} scale={expanded ? 4.4 : 1} geometry={vapor}>
        <meshLambertMaterial fog={false} vertexColors emissive="#7991aa" />
      </mesh>
      {peaks && (
        <mesh geometry={peaks}>
          <meshLambertMaterial vertexColors side={T.DoubleSide} />
        </mesh>
      )}
    </group>
  )
}
