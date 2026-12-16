import * as T from 'three'
import { randomStream } from '../../utils/math'
import { grove } from './flora'
import { ground, pathDistance } from './terrain'
import { Shapes, type Point } from './shapes'

// Three periodic fields packed into one texture. Mips average the grit away
// from the camera. No texture requests or per-frame noise generation.
export function mineralGrain() {
  const n = 256,
    pixels = new Uint8Array(n * n * 4),
    rand = randomStream(7551)
  for (const [channel, size] of [8, 32, 128].entries()) {
    const grid = Float32Array.from({ length: size * size }, rand)
    const sample = (x: number, y: number) => grid[(y % size) * size + (x % size)]
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const u = (i * size) / n,
          v = (j * size) / n,
          x = Math.floor(u),
          y = Math.floor(v)
        const row = (k: number) => T.MathUtils.lerp(sample(x, k), sample(x + 1, k), u - x)
        const index = (j * n + i) * 4
        pixels[index + channel] = 255 * T.MathUtils.lerp(row(y), row(y + 1), v - y)
        pixels[index + 3] = 255 * rand()
      }
  }
  const map = new T.DataTexture(pixels, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.needsUpdate = true
  return map
}

export function weathered(grain: T.Texture, stone = false) {
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  material.customProgramCacheKey = () => (stone ? 'valleyStone' : 'valleySoil')
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: grain }
    shader.vertexShader =
      'varying vec3 surface; varying float up;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 surface=position;up=normal.y;`,
      )
    shader.fragmentShader =
      'uniform sampler2D grain; varying vec3 surface; varying float up;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec2 uvStone=surface.xz+surface.y*vec2(.53,.81);
 vec4 fleck=texture2D(grain,uvStone*.27);
 vec4 field=texture2D(grain,uvStone*.069);
 float mottling=dot(fleck-0.5,vec4(.45,.38,.29,.24))+.46*(field.r-.5);
 vec3 base=diffuseColor.rgb;
 ${
   stone
     ? `
 float seam=abs(fract(surface.y*3.2+surface.x*.3+field.r*.54+fleck.g*.13)-.5);
 float moss=smoothstep(.72,1.09,up*.72+field.g*.5+fleck.r*.36+mottling*.44);
 vec3 slate=base*vec3(.84,.86,1.06)*(1.+mottling*.81-.23*(1.-smoothstep(.0,.06,seam)));
 diffuseColor.rgb=mix(slate,vec3(.19,.32,.054)*(1.+mottling),moss*.89);
 `
     : `
 float trail=smoothstep(-.09,.14,base.r-base.g+mottling*.34);
 vec3 turf=base*vec3(.67,.89,.84);
 vec3 earth=mix(base*vec3(.94,.87,1.05),vec3(.39,.205,.106),.26);
 vec3 tint=mix(turf,earth,trail)*(1.+mottling*.78);
 tint+=vec3(.105,.081,.048)*smoothstep(.79,.96,fleck.a)*trail;
 diffuseColor.rgb=mix(tint,base,smoothstep(58.,70.,max(abs(surface.x),abs(surface.z))));
 `
 }
 `,
      )
  }
  return material
}

// Bake soft, local contact colour under trunks into the render copy only.
export function forestFloor(soil: T.BufferGeometry) {
  const pos = soil.getAttribute('position'),
    color = soil.getAttribute('color')
  const shade = new Float32Array(pos.count)
  const litter = new Shapes(),
    rand = randomStream(944)
  const bins = new Map<number, number[]>()
  const key = (x: number, z: number) => Math.floor(x / 6) * 100 + Math.floor(z / 6)
  for (let i = 0; i < pos.count; i++) {
    const k = key(pos.getX(i), pos.getZ(i))
    if (!bins.has(k)) bins.set(k, [])
    bins.get(k)!.push(i)
  }
  for (const group of grove)
    for (const { x, z, size } of group) {
      for (const dx of [-6, 0, 6])
        for (const dz of [-6, 0, 6]) {
          for (const i of bins.get(key(x + dx, z + dz)) ?? []) {
            const d = Math.hypot(pos.getX(i) - x, pos.getZ(i) - z) / size
            shade[i] = Math.max(shade[i], 1 - T.MathUtils.smoothstep(d, 0, 3.6))
          }
        }
      for (let j = 0; j < 48; j++) {
        const a = rand() * 6.28,
          d = (0.65 + rand() * 2.9) * size,
          u = x + Math.cos(a) * d,
          v = z + Math.sin(a) * d
        if (pathDistance(u, v) < 0.65) continue
        const tip = (t: number, w: number): Point => {
          const px = u + t * Math.cos(j) + w * Math.sin(j),
            pz = v + t * Math.sin(j) - w * Math.cos(j)
          return [px, ground(px, pz) + 0.018 + Math.abs(w) * 0.35, pz]
        }
        const tint = ['#ae6632', '#dca23b', '#85442f', '#bdbc50'][j % 4]
        for (const side of [-1, 1])
          litter.tri(tip(-0.08, 0), tip(0, 0.043 * side), tip(0.1, 0), tint)
      }
    }
  for (let i = 0; i < shade.length; i++) {
    const s = shade[i]
    color.setXYZ(
      i,
      color.getX(i) * (1 - s * 0.39),
      color.getY(i) * (1 - s * 0.8),
      color.getZ(i) * (1 - s * 0.55),
    )
  }
  return litter.geometry()
}
