import { useEffect, useMemo } from 'react'
import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { TrimeshCollider } from '@react-three/rapier'
import { ground, lake } from './terrain'
import { riverX, riverWidth, riverY } from './region'
import { uniforms, linkClimate } from '../environment/climate'
import { useGame } from '../../stores/game'
import { presets } from '../../config/game'

// Trace the wading limit on the actual bed. This barrier only affects the human, never the orbit probe.
function shoreline() {
  const p: number[] = [],
    idx: number[] = []
  for (let i = 0; i <= 128; i++) {
    const a = (Math.PI * i) / 64,
      x = Math.cos(a) * 15,
      z = Math.sin(a) * 18
    let lo = 0.55,
      hi = 1.15
    for (let k = 0; k < 12; k++) {
      const mid = (lo + hi) * 0.5
      if (ground(lake.x + x * mid, lake.z + z * mid) < lake.y - 0.47) lo = mid
      else hi = mid
    }
    for (const y of [-5, 3.5]) p.push(lake.x + x * hi, y, lake.z + z * hi)
    const j = i * 2
    if (i) idx.push(j - 2, j - 1, j, j, j - 1, j + 1)
  }
  return [new Float32Array(p), new Uint32Array(idx)] as [Float32Array, Uint32Array]
}
const shore = shoreline()
const shader = {
  uniforms: { tDiffuse: { value: null }, color: { value: null }, textureMatrix: { value: null } },
  vertexShader: `
 uniform mat4 textureMatrix;
 uniform float uTime;
 attribute float bed;
 varying float depth;
 varying vec4 mirror;
 varying vec2 p;
 void main(){
  depth=bed; p=position.xy;
  vec3 v=position;
  v.z+=.033*sin(p.x*1.5+p.y*3.+uTime*1.35)+.022*cos(p.y*3.6-uTime);
  mirror=textureMatrix*vec4(v,1.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
 }`,
  fragmentShader: `
 uniform vec3 uFog; uniform float uDensity;
 uniform sampler2D tDiffuse;
 uniform float uDay,uTime,uRain,uCloud;
 varying vec4 mirror;
 varying vec2 p;
 varying float depth;
 void main(){
   float wave=sin(p.y*8.+sin(p.x*1.3+uTime)+uTime)*cos(p.x*1.6+p.y*6.-uTime*.72+cos(p.y*1.3+p.x));
   vec2 uv=mirror.xy/mirror.w;
   uv+=vec2(sin(p.y*12.+uTime),wave)*vec2(.005,.021)*(1.+uRain);
   vec3 image=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;
   vec3 water=mix(vec3(.08,.82,.69),vec3(.008,.24,.42),smoothstep(.02,2.6,depth));
   float foam=1.-smoothstep(.03,.115,depth+.04*wave);
   float splash=length((p-vec2(-2.,15.3))*vec2(.49,1.));
   foam+=1.-smoothstep(.74,1.68,splash+wave*.21);
   float light=(.21+.79*uDay)*(1.-.34*uCloud);
   vec3 c=mix(water*light,image,.26+.17*smoothstep(.3,3.,depth));
   c+=light*(.04*wave+.6*smoothstep(.92,1.,wave)+.64*foam);
   gl_FragColor=vec4(mix(uFog,c,exp(-pow(uDensity/gl_FragCoord.w,2.))),1.);
   #include <colorspace_fragment>
 }`,
}
function lakeMesh(size: number) {
  const geo = new T.PlaneGeometry(32, 37, 96, 110)
  const pos = geo.attributes.position
  geo.setAttribute(
    'bed',
    new T.Float32BufferAttribute(
      Float32Array.from(
        { length: pos.count },
        (_, i) => lake.y - ground(lake.x + pos.getX(i), lake.z - pos.getY(i)),
      ),
      1,
    ),
  )
  const mesh = new Reflector(geo, {
    textureWidth: size,
    textureHeight: size,
    multisample: 0,
    shader,
  })
  Object.assign((mesh.material as T.ShaderMaterial).uniforms, uniforms)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(lake.x, lake.y, lake.z)
  const render = mesh.onBeforeRender
  let frame = 0
  // Retain the projection matrix with its texture between captures.
  mesh.onBeforeRender = function (...args) {
    if (args[2].position.distanceToSquared(mesh.position) > 135 ** 2) return
    if (frame++ % (size > 512 ? 2 : 4) === 0) render.apply(mesh, args)
  }
  return mesh
}
function stream() {
  const geo = new T.PlaneGeometry(1, 1, 24, 156)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const t = (0.5 - pos.getY(i)) * 38,
      u = pos.getX(i) * 2
    const f = Math.max(0, t - 28) / 10
    const z = -55 + Math.min(28, t) + 1.9 * Math.pow(f, 0.64)
    const y = riverY(z) - 9.27 * f * f
    pos.setXYZ(i, riverX(z) + u * (riverWidth(z) + 0.22 + 0.26 * f), y, z)
  }
  geo.computeVertexNormals()
  return geo
}
export function Water() {
  const size = useGame((s) => presets[s.quality].reflection)
  const mirror = useMemo(() => lakeMesh(size), [size])
  const flow = useMemo(stream, [])
  useEffect(
    () => () => {
      mirror.geometry.dispose()
      mirror.dispose()
    },
    [mirror],
  )
  useEffect(() => () => flow.dispose(), [flow])
  return (
    <>
      <TrimeshCollider args={shore} collisionGroups={0x00020001} />
      <primitive object={mirror} />
      <mesh geometry={flow}>
        <shaderMaterial
          ref={linkClimate}
          side={T.DoubleSide}
          vertexShader="varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          fragmentShader={`
     uniform vec3 uFog; uniform float uDensity;
     uniform float uDay,uTime,uCloud;
     varying vec2 v;
     void main(){
       float fall=1.-smoothstep(.24,.28,v.y);
       float phase=v.y*92.+uTime*4.;
       float lane=v.x*44.+sin(phase*.37)*.36;
       float ripple=sin(phase*2.8+sin(lane*.6+uTime))+cos(phase*5.3+lane*.5);
       float froth=sin(lane)*sin(lane*2.7+phase)+cos(lane*3.2+phase*.56);
       float edge=smoothstep(.43,.5,abs(v.x-.5));
       float foam=edge*.38+smoothstep(.94,1.8,froth)*mix(.22,.64,fall)+fall*(.14+.135*cos(lane*2.)+.11*sin(phase*1.4+sin(lane)));
       vec3 c=mix(vec3(.022,.42,.54),vec3(.13,.62,.79),fall)+foam;
       c+=(1.-fall)*(.045*ripple+vec3(.05,.16,.14)*edge+.32*smoothstep(1.75,2.,ripple));
       gl_FragColor=vec4(mix(uFog,c*(.24+.76*uDay)*(1.-.3*uCloud),exp(-pow(uDensity/gl_FragCoord.w,2.))),1.);
       #include <colorspace_fragment>
     }`}
        />
      </mesh>
    </>
  )
}
