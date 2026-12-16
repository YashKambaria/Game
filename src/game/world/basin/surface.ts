import * as T from 'three'
import { mineralGrain } from '../patina'

// Absolute coordinates keep the grain continuous over signed chunk edges,
// including the transition to the backdrop. Never displace physical vertices.
export function basinSurface() {
  const grain = mineralGrain()
  const soil = new T.MeshLambertMaterial({ vertexColors: true })
  soil.addEventListener('dispose', () => grain.dispose())
  soil.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: grain }
    shader.vertexShader =
      'varying vec3 surface; varying float incline;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    surface=(modelMatrix*vec4(position,1.)).xyz;
    incline=normal.y;`,
      )
    shader.fragmentShader =
      'uniform sampler2D grain; varying vec3 surface; varying float incline;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
     vec2 p=surface.xz+surface.y*vec2(.41,.63);
     vec4 detail=texture2D(grain,p*.21);
     vec4 broad=texture2D(grain,p*.014);
     float weathering=dot(detail-.5,vec4(.37,.32,.28,.28))+dot(broad.rg-.5,vec2(.38,.3));
     vec3 base=diffuseColor.rgb;
     float road=smoothstep(-.045,.15,base.r-base.g+.21*weathering);
     float rock=1.-smoothstep(.54,.93,incline+.16*weathering);
     vec3 turf=base*mix(vec3(.61,.78,.84),vec3(.88,1.,.72),broad.g);
     vec3 loam=base*vec3(.96,.89,1.06)+vec3(.105,.084,.063)*smoothstep(.72,.94,detail.a);
     vec3 slate=mix(vec3(.19,.21,.24),vec3(.57,.55,.49),broad.b);
     float ledge=abs(fract(surface.y*.57+surface.x*.061+weathering*.27)-.5);
     slate*=.79+.21*smoothstep(.01,.11,ledge);
     vec3 tint=mix(mix(turf,loam,road),slate,rock)*(1.+weathering*.73);
     diffuseColor.rgb=mix(base,tint,smoothstep(72.,84.,max(abs(surface.x),abs(surface.z))));`,
      )
  }
  return soil
}
