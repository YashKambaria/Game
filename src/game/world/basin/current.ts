import * as T from 'three'
import { uniforms } from '../../environment/climate'

export function current() {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...uniforms, density: { value: 0.003 } },
    vertexShader: `
 attribute float depth;
 varying vec3 p;
 varying float bed;
 void main(){
 bed=depth;p=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
    fragmentShader: `
 varying vec3 p;
 varying float bed;
 uniform float uTime,uRain,uCloud,uDay,density;
 uniform vec3 uFog,uSky,uSun;
 void main(){
 vec3 v=normalize(cameraPosition-p);
 float fall=1.-abs(normalize(cross(dFdx(p),dFdy(p))).y);
 float phase=p.z*1.68-p.y*1.83-uTime*(1.4+fall*6.)+sin(p.x*.34)+sin(p.z*.49);
 phase+=sin(p.z*.6+p.x*.41+uTime*.3);
 float wave=sin(phase+sin(p.x*.8+uTime))*cos(p.x*1.13+phase*.7);
 wave*=1.-smoothstep(75.,340.,distance(cameraPosition,p))*.72;
 float crest=sin(p.x*3.3+sin(phase*.6))*sin(phase*.71+p.x);
 vec3 n=normalize(vec3(.051*wave,1.,.042*crest));
 vec3 ref=reflect(-v,n);
 float spec=pow(max(0.,dot(ref,uSun)),150.);
 float rim=pow(1.-abs(v.y),3.);
 float light=(.24+.76*uDay)*(1.-.32*uCloud);
 vec3 color=mix(vec3(.13,.71,.57),vec3(.018,.255,.37),smoothstep(.05,3.8,bed))*light;
 float fen=smoothstep(860.,1320.,p.x);
 float salt=smoothstep(1150.,1460.,p.z);
 color=mix(color,mix(vec3(.20,.28,.105),vec3(.026,.118,.086),smoothstep(0.,1.6,bed))*light,fen);
 color=mix(color,mix(vec3(.22,.78,.72),vec3(.026,.232,.43),smoothstep(0.,4.,bed))*light,salt);
 color=mix(color,mix(uSky,uFog,.64),(.14+.59*rim+.045*wave)*(1.-.51*fen));
 float foam=1.-smoothstep(.04,.33,bed+.08*wave);
 color+=light*(foam*(.41-.39*fen+.11*salt)+spec*.65+.14*smoothstep(.8,1.,wave)+.023*crest*(1.+uRain));
 float ripple=sin(14.*bed+phase*1.6-uTime*1.8+wave*.77);
 color+=light*(.14*salt+.028)*smoothstep(.64,1.,ripple)*(1.-smoothstep(.0,1.2,bed));
 float lane=sin(p.x*2.3+sin(p.x*.78)+p.y*.08+uTime*.34);
 color=mix(color,vec3(.4,.79,.89)*(.88+lane*.19+crest*.082+wave*.13)*light,fall);
 color=mix(color,vec3(.04,.353,.397)*light,smoothstep(255.,424.,distance(cameraPosition,p)));
 gl_FragColor=vec4(mix(uFog,color,exp(-pow(density/gl_FragCoord.w,2.))),1.);
 #include <colorspace_fragment>
 }`,
  })
}
