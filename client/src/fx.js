// Pillars 3, 4 and 5: night sky, layered mist, GPU particles.
import * as THREE from 'three';
import { U } from './materials.js';
import { W, H, CELL } from './const.js';

export const FOG = new THREE.Color(.0125, .0172, .0185);
export const MOON_DIR = new THREE.Vector3(-.42, .62, -.66).normalize();
export const LIGHTS = 8, WAKE = 5;
export const L = { // lamp and torch scatter + bodies that part the mist, shared by mist, volume and dust shaders
  uLP: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector3(0, -99, 0)) }, uLC: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector3()) },
  uLD: { value: Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, -1, 0, -2)) }, // torch direction, cosine of its edge (-2: shines all round)
  uWake: { value: Array.from({ length: WAKE }, () => new THREE.Vector3(0, 0, 0)) }, uCam: { value: new THREE.Vector3() },
};
export const CONE = 'float cone(vec4 D,vec3 toP){ return D.w<-1.5?1.:smoothstep(D.w,D.w+.07,dot(normalize(toP),D.xyz))*3.4; }';
const LIGHT_GLSL = `uniform vec3 uLP[${LIGHTS}]; uniform vec3 uLC[${LIGHTS}]; uniform vec4 uLD[${LIGHTS}]; ${CONE} vec3 scat(vec3 p){ vec3 s=vec3(0.); for(int i=0;i<${LIGHTS};i++){ vec3 d=uLP[i]-p; float r=dot(d,d); s+=uLC[i]/(r+.35)*smoothstep(120.,20.,r)*cone(uLD[i],-d); } return s; }`;

export function makeSky() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, uMoon: { value: MOON_DIR }, uFog: { value: FOG } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uMoon,uFog; uniform float uTime; uniform sampler2D uNoise;
      void main(){ vec3 d=normalize(vD); float h=max(d.y,0.), mu=max(dot(d,uMoon),0.);
        vec3 air=mix(uFog*1.9,vec3(.004,.0075,.015),1.-exp(-h*3.4)); // thicker air near the horizon
        air+=vec3(.05,.07,.085)*pow(mu,7.)*.35+vec3(.16,.2,.22)*pow(mu,90.)*.5; // moonlight scattered forward
        vec2 p=d.xz/(h+.18); float c=texture2D(uNoise,p*.09+uTime*.0011).r*.65+texture2D(uNoise,p*.24-uTime*.0018).g*.35; c=smoothstep(.4,.68,c);
        float disc=smoothstep(.99915,.9993,dot(d,uMoon)); float mare=texture2D(uNoise,(d.xy-uMoon.xy)*9.).r; vec2 sp=d.xz/(h+.5)*90.; vec2 si=floor(sp); float st=fract(sin(dot(si,vec2(12.99,78.23)))*43758.5); float star=step(.993,st)*smoothstep(.35,.0,length(fract(sp)-.5))*h;
        air+=vec3(.052,.030,.013)*exp(-h*5.5)*(.6+.4*sin(atan(d.z,d.x)*2.+1.)); vec3 col=air+(vec3(1.5,1.55,1.45)*(.55+.6*mare)*disc+vec3(.5,.55,.65)*star)*(1.-c*.93); vec3 cl=vec3(.017,.017,.017)+vec3(.03,.016,.006)*exp(-h*3.)+vec3(.15,.17,.18)*pow(mu,14.)*(1.-c*.55); col=mix(col,cl,c*.86*smoothstep(-.02,.22,h)); gl_FragColor=vec4(col,1.); }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

/** Horizontal mist sheets: ground-hugging, stirred by anyone who walks through. */
export function makeMist(scene, layers) {
  const g = new THREE.Group(), all = [];
  for (let i = 0; i < layers; i++) {
    const y = i === 0 ? .1 : .3 + (i - 1) * .33, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, ...L, uI: { value: i }, uK: { value: layers < 4 ? 1.5 : 1 }, uFog: { value: FOG } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vW; uniform float uTime,uI,uK; uniform sampler2D uNoise,uMap; uniform vec2 uMapSize; uniform vec3 uWake[${WAKE}],uCam,uFog; ${LIGHT_GLSL}
        void main(){ vec2 p=vW.xz; float push=1.; for(int i=0;i<${WAKE};i++){ vec2 d=p-uWake[i].xy; float r=length(d); float k=exp(-r*r*.9)*uWake[i].z; push*=1.-k*.85; p-=normalize(d+1e-3)*k*.9; }
          vec4 mp=texture2D(uMap,vW.xz/uMapSize); float wat=mp.g, open=smoothstep(.55,1.,mp.b); 
          float n=texture2D(uNoise,p*.055+vec2(uTime*.0052,uTime*.0031)+uI*.37).r*.6+texture2D(uNoise,p*.13-vec2(uTime*.009,-uTime*.004)+uI*.21).g*.4;
          float a=smoothstep(.36,.72,n)*mix(.26,.5,wat)*open*push*(1.-uI*.13); vec3 v=uCam-vW; float dist=length(v); a*=smoothstep(.02,.5,abs(v.y)/dist*2.2+.03*dist)*smoothstep(.5,2.6,dist)*exp(-dist*.035)*uK;
          if(a<.004) discard; vec3 c=vec3(.03,.044,.054)+scat(vec3(vW.x,vW.y+.25,vW.z))*.055; gl_FragColor=vec4(c,min(a,.72)); }` });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(W * CELL, H * CELL).rotateX(-Math.PI / 2), m); o.position.set(W * CELL / 2, y, H * CELL / 2); o.renderOrder = 4 + i; g.add(o); all.push(o);
  }
  scene.add(g); return { group: g, set(n) { all.forEach((o, i) => { o.visible = i < n; o.material.uniforms.uK.value = n < 4 ? 1.5 : 1; }); },
    /** chapter three: a little on every floor */ storeys() { [-4.66, -2.24, .12, -4.3, -1.86].forEach((y, i) => { all[i].position.y = y; }); },
    /** chapter two: some sheets lie in the underpass, some along the clinic floor */ split() { [-2.22, .14, -1.85, .5, -1.45].forEach((y, i) => { all[i].position.y = y; }); } };
}
/** Upright wisps that hang in doorways and at alley mouths, always turning to face you. */
export function makeWisps(scene, spots) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(spots.flat()), 4)); g.instanceCount = spots.length;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, ...L },
    vertexShader: `attribute vec4 at; varying vec2 vUv; varying vec3 vW; varying float vS; uniform float uTime; void main(){ vUv=uv; vS=at.w; vec3 c=at.xyz+vec3(sin(uTime*.13+at.w*9.)*.5,0.,cos(uTime*.11+at.w*7.)*.5); vec3 r=normalize(cross(vec3(0.,1.,0.),cameraPosition-c)); vW=c+r*position.x*3.2+vec3(0.,1.,0.)*(position.y*1.7+.65); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vW; varying float vS; uniform float uTime; uniform sampler2D uNoise; uniform vec3 uWake[${WAKE}],uCam; ${LIGHT_GLSL} void main(){ vec2 p=vUv-.5; float e=smoothstep(.5,.1,length(p*vec2(1.,1.05))); float n=texture2D(uNoise,vUv*vec2(.3,.2)+vec2(uTime*.011,-uTime*.004)+vS).r*.6+texture2D(uNoise,vUv*vec2(.7,.45)-vec2(uTime*.016,uTime*.005)+vS).g*.4; float a=e*smoothstep(.38,.7,n)*.5; float d=distance(uCam,vW); a*=smoothstep(.7,3.4,d)*exp(-d*.04); for(int i=0;i<${WAKE};i++){ a*=1.-exp(-dot(vW.xz-uWake[i].xy,vW.xz-uWake[i].xy))*uWake[i].z*.7; } if(a<.004) discard; gl_FragColor=vec4(vec3(.028,.041,.05)+scat(vW)*.05,a); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; scene.add(o); return o;
}

// ---- particles: positions live entirely in the vertex shader ----
const ROOF = 'uniform sampler2D uMap; uniform vec2 uMapSize; float roof(vec3 p){ return p.y<3.2?texture2D(uMap,p.xz/uMapSize).r:0.; }';
const seeds = (n, k) => { const a = new Float32Array(n * k); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a; };
const pointsMat = (vs, fs, extra = {}, add = true) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...U, ...L, uPx: PX, ...extra }, vertexShader: `attribute vec4 seed; uniform float uTime,uPx; uniform vec3 uCam; varying vec4 vC; ${LIGHT_GLSL} ${ROOF} ${vs}`, fragmentShader: `varying vec4 vC; uniform float uTime; ${fs}` });
const PX = { value: 1 };
const SOFT = 'void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d); gl_FragColor=vec4(vC.rgb,vC.a*a*a); }';
function points(scene, n, mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seeds(n, 4), 4)); const o = new THREE.Points(g, mat); o.frustumCulled = false; o.renderOrder = 6; scene.add(o); return o; }

export function makeParticles(scene, lamps) {
  const N = { rain: 2600, splash: 900, ash: 700, dust: 900 }, P = {};
  { // rain: each streak is one line whose tail is drawn against the wind
    const n = N.rain, s = seeds(n, 4), S = new Float32Array(n * 8), T = new Float32Array(n * 2); for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { S.set(s.subarray(i * 4, i * 4 + 4), i * 8 + k * 4); T[i * 2 + k] = k; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('seed', new THREE.BufferAttribute(S, 4)); g.setAttribute('tail', new THREE.BufferAttribute(T, 1));
    const m = pointsMat(`attribute float tail; void main(){ vec3 box=vec3(18.,11.,18.); vec3 v=vec3(1.1,-9.5-seed.w*3.,.7); vec3 p=seed.xyz*box+v*uTime; p=mod(p-uCam+box*.5,box)-box*.5+uCam+vec3(0.,1.5,0.); p-=v*tail*.034; float r=roof(p); float d=distance(p,uCam); vC=vec4(vec3(.1,.13,.15)*.5+scat(p)*.12,(1.-tail)*.0+.34*(1.-r)*smoothstep(.4,1.4,d)*smoothstep(9.5,4.,d)*step(0.,p.y)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, 'void main(){ gl_FragColor=vC; }');
    P.rain = new THREE.LineSegments(g, m); P.rain.frustumCulled = false; P.rain.renderOrder = 6; scene.add(P.rain);
  }
  P.splash = points(scene, N.splash, pointsMat(`void main(){ float t=uTime*(1.8+seed.w)+seed.x*7.; float k=floor(t),f=fract(t); vec2 r=fract(sin(vec2(k*12.9+seed.x*311.,k*78.2+seed.y*173.))*43758.5); vec2 q=uCam.xz+(r-.5)*15.; float wat=texture2D(uMap,q/uMapSize).g; vec3 p=vec3(q.x,.02+f*(1.-f)*.32,q.y); float rf=texture2D(uMap,q/uMapSize).r; vC=vec4(vec3(.06,.08,.09)+scat(p)*.12,(1.-rf)*(1.-f)*.6); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=uPx*(5.+f*9.)/-mv.z; gl_Position=projectionMatrix*mv; }`, SOFT));
  P.ash = points(scene, N.ash, pointsMat(`void main(){ vec3 box=vec3(20.,7.,20.); vec3 p=seed.xyz*box+vec3(.55,-.24-seed.w*.2,.3)*uTime; p.x+=sin(uTime*.7+seed.w*20.)*.6; p.z+=cos(uTime*.5+seed.x*20.)*.6; p=mod(p-uCam+box*.5,box)-box*.5+uCam; float d=distance(p,uCam); float tw=.5+.5*sin(uTime*(3.+seed.w*5.)+seed.x*40.); vC=vec4(vec3(.05,.055,.06)+scat(p)*.10,.55*smoothstep(.5,1.5,d)*smoothstep(10.,5.,d)*tw); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=uPx*(9.+seed.w*13.)/-mv.z; gl_Position=projectionMatrix*mv; }`, SOFT, {}, false));
  P.dust = points(scene, N.dust, pointsMat(`uniform vec3 uHand; void main(){ vec3 b=vec3(4.6); vec3 p=seed.xyz*b+vec3(.05,.03,.04)*uTime+.2*vec3(sin(uTime*.3+seed.w*30.),cos(uTime*.4+seed.x*30.),sin(uTime*.35+seed.y*30.)); p=mod(p-uHand+b*.5,b)-b*.5+uHand; float d=distance(p,uCam); vec3 s=scat(p); vC=vec4(s*.17,min(1.,.15+.75*texture2D(uMap,p.xz/uMapSize).r)*smoothstep(.25,.9,d)); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=uPx*(2.6+seed.w*4.5)/-mv.z; gl_Position=projectionMatrix*mv; }`, SOFT, { uHand: { value: new THREE.Vector3() } }));
  { // moths, circling every lamp
    const K = 9, n = lamps.length * K, o = points(scene, n, pointsMat(`attribute vec4 home; void main(){ float t=uTime*(1.1+seed.y*1.6)+seed.x*40.; float r=.16+seed.z*.55; vec3 p=home.xyz+vec3(sin(t*1.7+seed.w*6.)*r,sin(t*2.9+seed.x*9.)*.24-.08,cos(t*1.3+seed.y*7.)*r)+.05*vec3(sin(t*13.),cos(t*17.),sin(t*11.)); float d=distance(p,uCam); vC=vec4(vec3(.8,.85,.75)*(.55+.45*sin(t*31.)),.8*smoothstep(16.,7.,d)*home.w); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=uPx*(15.+seed.w*13.)/-mv.z; gl_Position=projectionMatrix*mv; }`, SOFT)), h = new Float32Array(n * 4);
    lamps.forEach((p, i) => { for (let k = 0; k < K; k++) h.set([p.x, p.y, p.z, 1], (i * K + k) * 4); }); o.geometry.setAttribute('home', new THREE.BufferAttribute(h, 4)); P.moths = o;
  }
  P.sparks = points(scene, 260, pointsMat(`uniform vec3 uAt; uniform float uAmt; void main(){ float r=8.+seed.w*9.; float t=uTime*r*.45+seed.x*9.; float k=floor(t),f=fract(t); vec3 h=fract(sin(vec3(k*1.3+seed.x*91.,k*2.1+seed.y*57.,k*3.7+seed.z*33.))*43758.5)-.5; vec3 p=uAt+h*vec3(1.1,1.9,1.1)+vec3(0.,1.,0.)+h.zxy*f*.7; vC=vec4(mix(vec3(.6,.9,1.),vec3(1.),seed.y)*2.4,step(fract(seed.z*7.+k*.37),uAmt)*(1.-f)); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=uPx*(4.+seed.w*7.)/-mv.z; gl_Position=projectionMatrix*mv; }`, 'void main(){ vec2 p=abs(gl_PointCoord-.5); float a=step(p.x,.5)*step(p.y,.12+.1*vC.g); gl_FragColor=vec4(vC.rgb,vC.a*a); }', { uAt: { value: new THREE.Vector3(0, -50, 0) }, uAmt: { value: 0 } }));
  // pomade: a cloud of sharp-smelling vapour
  P.burn = points(scene, 420, pointsMat(`uniform vec3 uAt; uniform float uAge,uCold; void main(){ float a=uAge*(.6+seed.w*.5); float an=seed.x*6.283; vec3 p=uAt+vec3(cos(an),0.,sin(an))*(a*(1.2+seed.y*3.4))*exp(-a*.35)+vec3(0.,1.1+a*(.5+seed.z*1.6),0.); p.xz+=sin(uTime*2.+seed.yx*20.)*.12; vC=vec4(mix(mix(vec3(.75,.8,.7),vec3(.4,.55,.5),seed.y),mix(vec3(.4,1.3,1.9),vec3(.12,.15,.18),step(.45,seed.y)),uCold)*max(0.,1.-a/2.6),1.); vec4 mv=viewMatrix*vec4(p,1.); gl_PointSize=uPx*(5.+seed.z*10.)/-mv.z; gl_Position=projectionMatrix*mv; }`, SOFT, { uAt: { value: new THREE.Vector3(0, -50, 0) }, uAge: { value: 99 }, uCold: { value: 0 } }));
  P.px = PX;
  P.scale = k => { P.rain.geometry.setDrawRange(0, Math.floor(N.rain * k) * 2); for (const n of ['splash', 'ash', 'dust']) P[n].geometry.setDrawRange(0, Math.floor(N[n] * k)); };
  return P;
}
