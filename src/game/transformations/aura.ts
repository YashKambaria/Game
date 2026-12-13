import * as T from 'three'
import { randomStream, smooth } from '../../utils/math'
import type { ShiftEngine } from './engine'

// Body, shadow pass and ribbons share one clock. A moving ragged edge hides the
// rig swap without touching the cached GLB materials used by wildlife and Studio.
export function createAura() {
  const clock = { value: 0 },
    cut = { value: -1 },
    light = { value: 0 },
    height = { value: 1 },
    reduced = { value: 0 }
  const uniforms = { phase: clock, cut, lightGain: light, extent: height, subtle: reduced }
  const group = new T.Group()
  const materials: T.Material[] = []
  const geometries: T.BufferGeometry[] = []
  const random = randomStream(9457)
  const declarations = 'uniform float phase, cut, lightGain, extent, subtle;'
  const skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  for (const material of [skin, depth]) {
    materials.push(material)
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader =
        'varying vec3 localP;\n' +
        shader.vertexShader.replace(
          '#include <skinning_vertex>',
          '#include <skinning_vertex>\nlocalP = transformed;',
        )
      shader.fragmentShader =
        declarations +
        '\nvarying vec3 localP;\n' +
        shader.fragmentShader
          .replace(
            '#include <clipping_planes_fragment>',
            `
        #include <clipping_planes_fragment>
        float edge = 2.;
        if(cut > -0.95) {
          vec3 p = localP / extent;
          float turbulence = .074*sin(p.x*29.+p.z*14.+phase*20.) + .06*sin(p.y*38.+p.z*29.-phase*17.);
          edge = p.y + turbulence - cut;
          if(edge<0.) discard;
        }`,
          )
          .replace(
            '#include <opaque_fragment>',
            `
         vec3 magic = mix(vec3(.04,1.,.57),vec3(1.,.7,.16),smoothstep(.16,.95,localP.y/extent));
         outgoingLight += lightGain*(magic*(.25+1.7*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.))+
                  (1.-smoothstep(0.,.14,edge))*vec3(3.,2.45,.9));
         #include <opaque_fragment>`,
          )
    }
  }
  function shader(vertex: string, fragment: string) {
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms,
      vertexShader: declarations + vertex,
      fragmentShader: declarations + fragment,
    })
    m.forceSinglePass = true
    materials.push(m)
    return m
  }
  function layer(mesh: T.Mesh | T.Points) {
    geometries.push(mesh.geometry)
    mesh.frustumCulled = false
    mesh.renderOrder = 4
    group.add(mesh)
  }
  // A pair of tapering spirals orbit the silhouette as the dissolve sweeps upwards.
  for (let i = 0; i < 2; i++) {
    layer(
      new T.Mesh(
        new T.PlaneGeometry(1, 1, 80, 1),
        shader(
          `
      varying vec2 v;
      void main(){
        v=uv;
        float u=uv.x;
        float a = phase*13.+u*6.9+${i ? '3.14159' : '0.'};
        float r = (.32+.17*extent+.12*sin(u*3.14))*(.96+.16*sin(phase*6.28));
        vec3 p = vec3(sin(a)*r, .035 + (u*.71+phase*.29)*extent +
          (uv.y-.5)*.087*sin(u*3.14),cos(a)*r);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
          `
      varying vec2 v;
      void main(){
        float k = sin(v.x*3.14159)*sin(v.y*3.14159);
        gl_FragColor=vec4(${i ? '1.,.71,.2' : '.12,1.,.66'},lightGain*k*(1.-subtle));
      }`,
        ),
      ),
    )
  }
  // Concentric wave, etched ticks and eight diamonds around the feet.
  layer(
    new T.Mesh(
      new T.PlaneGeometry(4.6, 4.6),
      shader(
        `
    varying vec2 p;
    void main(){
      p=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,.065,p.y,1.);
    }`,
        `
    varying vec2 p;
    void main(){
      float r=length(p), a=atan(p.y,p.x)+phase*.72;
      float wave=.38+1.65*smoothstep(.38,1.,phase);
      float band=abs(r-wave);
      float runes=abs(r-.78)+abs(sin(a*4.))*.24;
      float gold=1.-smoothstep(.006,.021,abs(runes-.085));
      gold+= (1.-smoothstep(.003,.015,abs(r-.89))) + step(.8,cos(48.*a))*(1.-smoothstep(.003,.026,abs(r-.94)));
      float tint=exp(-band*23.)+.2*exp(-r*2.)+.53*exp(-abs(r-.65)*56.);
      gl_FragColor=vec4(vec3(.14,1.,.65)*tint+vec3(1.,.77,.27)*gold,lightGain);
    }`,
      ),
    ),
  )
  // Billboard halo with a short, local flare. It never covers the whole screen.
  layer(
    new T.Mesh(
      new T.PlaneGeometry(1, 1),
      shader(
        `
    varying vec2 v;
    void main(){
      v=2.*(uv-.5);
      vec4 c=modelViewMatrix*vec4(0.,extent*.47,0.,1.);
      c.xy+=position.xy*vec2(1.85,1.6+extent);
      gl_Position=projectionMatrix*c;
    }`,
        `
    varying vec2 v;
    void main(){
      float burst=exp(-pow(abs(phase-.5)*15.,2.));
      float glow=pow(max(0.,1.-length(v)),2.);
      vec3 c=mix(vec3(.05,.91,.58),vec3(1.,.87,.44),burst);
      gl_FragColor=vec4(c,glow*lightGain*(.68+2.6*burst*(1.-subtle)));
    }`,
      ),
    ),
  )
  const sparks = new T.BufferGeometry()
  sparks.setAttribute(
    'position',
    new T.Float32BufferAttribute(Array.from({ length: 144 * 3 }, random), 3),
  )
  layer(
    new T.Points(
      sparks,
      shader(
        `
    varying float seed;
    void main(){
      seed=position.z;
      float a=position.x*6.283+phase*(5.+4.*seed);
      float r=(.25+.7*seed)*(1.26-.7*sin(phase*3.14)+smoothstep(.52,1.,phase));
      float y=(position.y*.8+.62*phase)*extent;
      vec4 p=modelViewMatrix*vec4(r*sin(a),y,r*cos(a),1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp((16.+38.*seed)/max(.2,-p.z),2.,22.);
    }`,
        `
    varying float seed;
    void main(){
      vec2 q=abs(gl_PointCoord-.5)*2.;
      float k=max(0.,1.-length(q))+.45*max(0.,1.-q.x*q.y*34.-length(q));
      gl_FragColor=vec4(mix(vec3(.17,1.,.53),vec3(1.,.68,.16),step(.39,seed)),k*lightGain);
    }`,
      ),
    ),
  )
  let warmed = false
  return {
    group,
    skin,
    depth,
    update(engine: ShiftEngine, h: number, envelope: number, density: number, quiet: boolean) {
      const p = engine.progress
      group.visible = !warmed || p > 0
      warmed = true
      clock.value = p
      reduced.value = Number(quiet)
      height.value = envelope
      sparks.setDrawRange(0, Math.ceil(144 * density * (quiet ? 0.2 : 1)))
      const strength = smooth(0, 0.3, p) * (1 - smooth(0.65, 1, p))
      light.value = strength * (quiet ? 0.32 : 1)
      cut.value =
        p === 0 ? -1 : ((smooth(0.18, 0.49, Math.min(p, 1 - p)) * 1.65 - 0.28) * h) / envelope
    },
    dispose() {
      for (const resource of [...materials, ...geometries]) resource.dispose()
    },
  }
}
