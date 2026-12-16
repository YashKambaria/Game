import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { climate, linkClimate } from './climate'
import { rainMask, roofLimit } from './shelter'
import { ground } from '../world/terrain'
import { fire } from '../world/region'
import { blooms } from '../world/flora'
import { randomStream } from '../../utils/math'
import { presets } from '../../config/game'
import { useGame } from '../../stores/game'

const hearth = ground(fire.x, fire.z)
function particles() {
  const rand = randomStream(518),
    points: number[] = [],
    data: number[] = []
  // Interleave the emitters so the draw range scales all effects together.
  for (let i = 0; i < 180; i++) {
    const x = rand() * 66 - 33,
      z = rand() * 56 - 26
    function emit(k: number, x: number, y: number, z: number) {
      points.push(x, y, z)
      data.push(k, rand(), rand(), rand())
    }
    emit(0, x, ground(x, z) + 0.4 + rand(), z)
    emit(1, 15 + rand() * 5.4 - 2.7, -0.58, -25 + rand() * 1.7)
    if (i % 3 === 0)
      emit(2, fire.x + rand() * 0.56 - 0.28, hearth + 0.13, fire.z + rand() * 0.56 - 0.28)
    if (i % 7 === 0) {
      const b = blooms[i % 3][i % blooms[i % 3].length]
      emit(3, b.x, b.y + 0.56, b.z)
    }
    for (let j = 0; j < 11; j++) emit(4, rand() * 28, rand() * 15, rand() * 28)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('seed', new T.Float32BufferAttribute(data, 4))
  return g
}
const vertex = `
 uniform int roofCount;
 uniform vec4 roofBounds[${roofLimit}];
 uniform vec3 roofPlanes[${roofLimit}];
 attribute vec4 seed;
 uniform float uTime,uDay,uRain;
 varying vec4 tint;
 varying float kind;
 void main(){
  vec3 p=position;
  kind=seed.x;
  float phase=seed.y*39.+uTime;
  float size=.13;
  tint=vec4(1.,.94,.26,(1.-uDay)*(.55+.45*cos(phase*2.)));
  if(kind<.5){
    p+=vec3(sin(phase),.44*cos(phase),cos(phase*.76));
  }else if(kind<1.5){
    float life=fract(seed.z+uTime*.54);
    p+=vec3(sin(phase)*life,life*(1.1+seed.y*1.4),life*seed.w);
    size=.32+life*1.62;
    tint=vec4(.68,.94,1.,.34*(1.-life)*(.42+.58*uDay));
  }else if(kind<2.5){
    float life=fract(seed.y+uTime*(.48+seed.z));
    p+=vec3(.21*sin(phase*4.)*life,life*1.63,.18*cos(phase*3.)*life);
    tint=vec4(1.,.42,.055,1.-life);
    size=.08;
  }else if(kind<3.5){
    p+=vec3(.7*cos(phase),.34*sin(phase*2.7),sin(phase));
    tint=vec4(.99,.57,.07,uDay);
    size=.17;
  }else{
    p=mod(p+vec3(uTime*1.36,-uTime*12.,0.)-cameraPosition,vec3(28.,15.,28.))-vec3(14.,7.5,14.)+cameraPosition;
    size=.26;
    tint=vec4(.62,.84,1.,uRain*.52);
    for(int i=0;i<roofCount;i++){
      vec2 d=abs(p.xz-roofBounds[i].xy);
      if(all(lessThanEqual(d,roofBounds[i].zw)) && p.y<=roofPlanes[i].x-dot(d,roofPlanes[i].yz)+.12){
        tint.a=0.;
        break;
      }
    }
  }
  vec4 view=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*view;
  gl_PointSize=clamp(size*850./max(.1,-view.z),1.,90.);
  if(tint.a<.01||view.z>-.65)gl_Position=vec4(2.,2.,2.,1.);
 }`
const fragment = `
 varying float kind;
 varying vec4 tint;
 uniform float uTime;
 void main(){
  vec2 p=gl_PointCoord-.5;
  if(kind>3.5)p.x=(p.x+.14*p.y)*11.;
  else if(kind>2.5)p=vec2(abs(p.x)*1.8-.42,p.y*(2.+sin(uTime*23.)));
  gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.03,.5,length(p))));
  #include <colorspace_fragment>
 }`
export function Effects() {
  const g = useMemo(particles, [])
  const density = useGame((s) => presets[s.quality].particles)
  const flame = useRef<T.Group>(null!),
    light = useRef<T.PointLight>(null!)
  useEffect(() => () => g.dispose(), [g])
  const mask = useMemo(rainMask, [])
  useFrame(({ camera }) => {
    if (climate.rain > 0) mask.update(camera.position.x, camera.position.z)
    const t = climate.elapsed
    light.current.intensity = 5 + Math.sin(t * 16) + 1.8 * (1 - climate.day)
    flame.current.children.forEach((m, i) => {
      m.scale.y = 0.37 + 0.15 * Math.sin(t * 8 + i * 2.4) + 0.07 * Math.cos(t * 13 + i)
      m.rotation.z = 0.24 * Math.cos(t * 7 + i)
    })
  })
  return (
    <>
      <points
        geometry={g}
        frustumCulled={false}
        geometry-drawRange-count={Math.floor(g.attributes.position.count * density)}
      >
        <shaderMaterial
          ref={(material) => {
            linkClimate(material)
            if (material) Object.assign(material.uniforms, mask.uniforms)
          }}
          transparent
          depthWrite={false}
          vertexShader={vertex}
          fragmentShader={fragment}
        />
      </points>
      <group position={[fire.x, hearth + 0.41, fire.z]} ref={flame}>
        {Array.from({ length: 8 }, (_, i) => (
          <mesh
            scale={[0.17, 1, 0.17]}
            key={i}
            position={[Math.cos(i * 2.4) * 0.18, (i % 2) * 0.12, Math.sin(i * 2.4) * 0.18]}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color={i % 2 ? '#ff7920' : '#ffe467'} />
          </mesh>
        ))}
      </group>
      <pointLight
        ref={light}
        color="#ff8835"
        distance={6}
        position={[fire.x, hearth + 1, fire.z]}
      />
    </>
  )
}
