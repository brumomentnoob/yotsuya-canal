// Pillars 3, 4 and 5: night sky, layered mist, GPU particles.
import * as THREE from 'three';
import { U } from './materials.js';
import { W, H, CELL } from '../../shared/map.js';

export const FOG = new THREE.Color(.0105, .0175, .0185);
export const MOON_DIR = new THREE.Vector3(-.42, .62, -.66).normalize();
export const LIGHTS = 6, WAKE = 5;
export const L = { // lantern scatter + bodies that part the mist, shared by mist, volume and dust shaders
  uLP: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector3(0, -99, 0)) }, uLC: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector3()) },
  uWake: { value: Array.from({ length: WAKE }, () => new THREE.Vector3(0, 0, 0)) }, uCam: { value: new THREE.Vector3() },
};
const LIGHT_GLSL = `uniform vec3 uLP[${LIGHTS}]; uniform vec3 uLC[${LIGHTS}]; vec3 scat(vec3 p){ vec3 s=vec3(0.); for(int i=0;i<${LIGHTS};i++){ vec3 d=uLP[i]-p; float r=dot(d,d); s+=uLC[i]/(r+.35)*smoothstep(90.,20.,r); } return s; }`;

export function makeSky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, uMoon: { value: MOON_DIR }, uFog: { value: FOG } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uMoon,uFog; uniform float uTime; uniform sampler2D uNoise;
      void main(){ vec3 d=normalize(vD); float h=max(d.y,0.), mu=max(dot(d,uMoon),0.);
        vec3 air=mix(uFog*1.9,vec3(.004,.0075,.015),1.-exp(-h*3.4)); // thicker air near the horizon
        air+=vec3(.05,.07,.085)*pow(mu,7.)*.35+vec3(.16,.2,.22)*pow(mu,90.)*.5; // moonlight scattered forward
        vec2 p=d.xz/(h+.18); float c=texture2D(uNoise,p*.09+uTime*.0011).r*.65+texture2D(uNoise,p*.24-uTime*.0018).g*.35; c=smoothstep(.4,.68,c);
        float disc=smoothstep(.99915,.9993,dot(d,uMoon)); float mare=texture2D(uNoise,(d.xy-uMoon.xy)*9.).r; vec2 sp=d.xz/(h+.5)*90.; vec2 si=floor(sp); float st=fract(sin(dot(si,vec2(12.99,78.23)))*43758.5); float star=step(.993,st)*smoothstep(.35,.0,length(fract(sp)-.5))*h;
        vec3 col=air+(vec3(1.5,1.55,1.45)*(.55+.6*mare)*disc+vec3(.5,.55,.65)*star)*(1.-c*.93); vec3 cl=vec3(.011,.016,.022)+vec3(.15,.17,.18)*pow(mu,14.)*(1.-c*.55); col=mix(col,cl,c*.86*smoothstep(-.02,.22,h)); gl_FragColor=vec4(col,1.); }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

/** Sheets of mist that follow the slope, thick over the graves and the drowned foundation, parted by anyone who walks through. */
export function makeMist(scene, layers) {
  const g = new THREE.Group(), all = [], plane = new THREE.PlaneGeometry(W * CELL + 24, H * CELL + 24, 40, 60).rotateX(-Math.PI / 2);
  for (let i = 0; i < layers; i++) {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, ...L, uI: { value: i }, uK: { value: layers < 4 ? 1.5 : 1 }, uFog: { value: FOG } },
      vertexShader: 'varying vec3 vW; varying float vG; uniform sampler2D uMap; uniform vec2 uMapSize; uniform float uI; void main(){ vec4 w=modelMatrix*vec4(position,1.); vG=texture2D(uMap,w.xz/uMapSize).a*5.; w.y=vG+.2+uI*.3; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vW; varying float vG; uniform float uTime,uI,uK; uniform sampler2D uNoise,uMap; uniform vec2 uMapSize; uniform vec3 uWake[${WAKE}],uCam,uFog; ${LIGHT_GLSL}
        void main(){ vec2 p=vW.xz; float push=1.; for(int i=0;i<${WAKE};i++){ vec2 d=p-uWake[i].xy; float r=length(d); float k=exp(-r*r*.9)*uWake[i].z; push*=1.-k*.85; p-=normalize(d+1e-3)*k*.9; }
          vec4 mp=texture2D(uMap,vW.xz/uMapSize); float wat=mp.g, open=smoothstep(.55,1.,mp.b);
          float n=texture2D(uNoise,p*.055+vec2(uTime*.0052,uTime*.0071)+uI*.37).r*.6+texture2D(uNoise,p*.13-vec2(uTime*.009,-uTime*.006)+uI*.21).g*.4;
          float a=smoothstep(.36,.72,n)*mix(.2,.78,wat)*open*push*(1.-uI*.15); vec3 v=uCam-vW; float dist=length(v); a*=smoothstep(.02,.5,abs(v.y)/dist*2.2+.03*dist)*smoothstep(.5,2.6,dist)*exp(-dist*.035)*uK;
          if(a<.004) discard; vec3 c=vec3(.031,.043,.055)+scat(vec3(vW.x,vW.y+.25,vW.z))*.055; gl_FragColor=vec4(c,min(a,.72)); }` });
    const o = new THREE.Mesh(plane, m); o.position.set(W * CELL / 2, 0, H * CELL / 2); o.frustumCulled = false; o.renderOrder = 4 + i; g.add(o); all.push(o);
  }
  scene.add(g); return { group: g, set(n) { all.forEach((o, i) => { o.visible = i < n; o.material.uniforms.uK.value = n < 4 ? 1.5 : 1; }); } };
}
// ---- particles: positions live entirely in the vertex shader ----
const ROOF = 'uniform sampler2D uMap; uniform vec2 uMapSize; float roof(vec3 p){ vec4 m=texture2D(uMap,p.xz/uMapSize); return p.y<m.a*5.+3.4?m.r:0.; }';
const seeds = (n, k) => { const a = new Float32Array(n * k); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a; };
export const pointsMat = (vs, fs, extra = {}, add = true) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...U, ...L, uPx: PX, ...extra }, vertexShader: `attribute vec4 seed; uniform float uTime,uPx,uWater; uniform vec3 uCam; varying vec4 vC; ${LIGHT_GLSL} ${ROOF} ${vs}`, fragmentShader: `varying vec4 vC; uniform float uTime; ${fs}` });
const PX = { value: 1 };
const SOFT = 'void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d); gl_FragColor=vec4(vC.rgb,vC.a*a*a); }';
function points(scene, n, mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seeds(n, 4), 4)); const o = new THREE.Points(g, mat); o.frustumCulled = false; o.renderOrder = 6; scene.add(o); return o; }

export function makeParticles(scene) {
  const N = { snow: 2600, ash: 700, dust: 900 }, P = {};
  // fireflies. They go out when the birds do
  P.snow = points(scene, 150, pointsMat(`uniform float uHush; void main(){ vec3 box=vec3(26.,2.6,26.); vec3 p=seed.xyz*box; p.x+=sin(uTime*(.3+seed.w*.4)+seed.x*40.)*1.3; p.z+=cos(uTime*(.25+seed.w*.3)+seed.z*40.)*1.3; p.y+=sin(uTime*.7+seed.x*30.)*.3; p=vec3(mod(p.x-uCam.x+13.,26.)-13.+uCam.x,p.y,mod(p.z-uCam.z+13.,26.)-13.+uCam.z); p.y+=texture2D(uMap,p.xz/uMapSize).a*5.+.25; float d=distance(p,uCam), b=pow(max(0.,sin(uTime*(1.1+seed.w)+seed.y*50.)),4.); vC=vec4(vec3(.55,.95,.22)*2.2*b,(1.-roof(p))*(1.-uHush)*smoothstep(.8,2.,d)*smoothstep(13.,8.,d)); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=uPx*(26.+seed.w*20.)/-mv.z; gl_Position=projectionMatrix*mv; }`, SOFT));
  P.ash = points(scene, N.ash, pointsMat(`void main(){ vec3 box=vec3(20.,7.,20.); vec3 p=seed.xyz*box+vec3(.55,-.24-seed.w*.2,.3)*uTime; p.x+=sin(uTime*.7+seed.w*20.)*.6; p.z+=cos(uTime*.5+seed.x*20.)*.6; p=mod(p-uCam+box*.5,box)-box*.5+uCam; float d=distance(p,uCam); float tw=.5+.5*sin(uTime*(3.+seed.w*5.)+seed.x*40.); vC=vec4(vec3(.05,.055,.06)+scat(p)*.10,.55*smoothstep(.5,1.5,d)*smoothstep(10.,5.,d)*tw); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=uPx*(9.+seed.w*13.)/-mv.z; gl_Position=projectionMatrix*mv; }`, SOFT, {}, false));
  P.dust = points(scene, N.dust, pointsMat(`uniform vec3 uHand; void main(){ vec3 b=vec3(4.6); vec3 p=seed.xyz*b+vec3(.05,.03,.04)*uTime+.2*vec3(sin(uTime*.3+seed.w*30.),cos(uTime*.4+seed.x*30.),sin(uTime*.35+seed.y*30.)); p=mod(p-uHand+b*.5,b)-b*.5+uHand; float d=distance(p,uCam); vec3 s=scat(p); vC=vec4(s*.17,min(1.,.15+.75*texture2D(uMap,p.xz/uMapSize).r)*smoothstep(.25,.9,d)); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=uPx*(2.6+seed.w*4.5)/-mv.z; gl_Position=projectionMatrix*mv; }`, SOFT, { uHand: { value: new THREE.Vector3() } }));
  // your own breath, in the cold
  P.breath = points(scene, 46, pointsMat(`uniform vec3 uAt,uDir; uniform float uAge,uAmt; void main(){ float a=uAge-seed.w*.38; float k=clamp(a/1.5,0.,1.); vec3 p=uAt+uDir*(1.-exp(-a*2.1))*(.34+seed.x*.3)+(seed.xyz-.5)*vec3(.1,.08,.1)*(.35+k*3.)+vec3(.05,.13,0.)*k; vC=vec4(vec3(.05,.06,.07)+min(scat(p)*.05,vec3(.06)),step(0.,a)*sin(3.1416*pow(k,.45))*(1.-k)*.032*uAmt); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=uPx*(110.+420.*k)/max(.3,-mv.z); gl_Position=projectionMatrix*mv; }`, SOFT, { uAt: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3() }, uAge: { value: 9 }, uAmt: { value: 1 } }, false));
  P.sparks = points(scene, 260, pointsMat(`uniform vec3 uAt; uniform float uAmt; void main(){ float r=8.+seed.w*9.; float t=uTime*r*.45+seed.x*9.; float k=floor(t),f=fract(t); vec3 h=fract(sin(vec3(k*1.3+seed.x*91.,k*2.1+seed.y*57.,k*3.7+seed.z*33.))*43758.5)-.5; vec3 p=uAt+h*vec3(1.1,1.9,1.1)+vec3(0.,1.,0.)+h.zxy*f*.7; vC=vec4(mix(vec3(.6,.9,1.),vec3(1.),seed.y)*2.4,step(fract(seed.z*7.+k*.37),uAmt)*(1.-f)); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=uPx*(4.+seed.w*7.)/-mv.z; gl_Position=projectionMatrix*mv; }`, 'void main(){ vec2 p=abs(gl_PointCoord-.5); float a=step(p.x,.5)*step(p.y,.12+.1*vC.g); gl_FragColor=vec4(vC.rgb,vC.a*a); }', { uAt: { value: new THREE.Vector3(0, -50, 0) }, uAmt: { value: 0 } }));
  // burning paper: embers
  P.burn = points(scene, 420, pointsMat(`uniform vec3 uAt; uniform float uAge,uCold; void main(){ float a=uAge*(.6+seed.w*.5); float an=seed.x*6.283; vec3 p=uAt+vec3(cos(an),0.,sin(an))*(a*(1.2+seed.y*3.4))*exp(-a*.35)+vec3(0.,1.1+a*(.5+seed.z*1.6),0.); p.xz+=sin(uTime*2.+seed.yx*20.)*.12; vC=vec4(mix(mix(vec3(3.,1.1,.25),vec3(1.4,.2,.03),seed.y),mix(vec3(.5,1.7,2.6),vec3(.12,.16,.2),step(.45,seed.y)),uCold)*max(0.,1.-a/2.6),1.); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=uPx*(5.+seed.z*10.)/-mv.z; gl_Position=projectionMatrix*mv; }`, SOFT, { uAt: { value: new THREE.Vector3(0, -50, 0) }, uAge: { value: 99 }, uCold: { value: 0 } }));
  P.px = PX;
  P.scale = k => { for (const n in N) P[n].geometry.setDrawRange(0, Math.floor(N[n] * k)); };
  return P;
}
