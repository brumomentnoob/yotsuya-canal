// Pillars 3, 4 and 6: HDR scene -> ray-marched mist -> bloom -> afterimage -> motion blur, aberration, ACES, grade, grain.
import * as THREE from 'three';
import { U } from './materials.js';
import { L, LIGHTS, WAKE, MOON_DIR, CONE } from './fx.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms, defines, depthTest: false, depthWrite: false });
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
const DEPTH = 'uniform sampler2D tDepth; uniform mat4 uInvPV; vec3 world(vec2 uv,float d){ vec4 p=uInvPV*vec4(uv*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }';

export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad);
    const invPV = { value: new THREE.Matrix4() }, depth = { value: null }, T = () => ({ value: null });
    this.u = { invPV, depth, prevPV: { value: new THREE.Matrix4() } };
    this.vol = pass(`${DEPTH} uniform float uTime; uniform sampler2D uNoise,uMap; uniform vec2 uMapSize; uniform vec3 uCam,uMoon,uLP[${LIGHTS}],uLC[${LIGHTS}],uWake[${WAKE}]; uniform vec4 uLD[${LIGHTS}]; ${CONE}
      float dens(vec3 p){ vec4 m=texture2D(uMap,p.xz/uMapSize); vec2 q=p.xz; float push=1.; for(int i=0;i<${WAKE};i++){ vec2 d=q-uWake[i].xy; float k=exp(-dot(d,d)*.8)*uWake[i].z; push*=1.-.6*k; q-=d*k*.5; }
        float n=texture2D(uNoise,q*.05+vec2(uTime*.005,p.y*.07-uTime*.003)).r*.6+texture2D(uNoise,q*.15+vec2(p.y*.19-uTime*.011,uTime*.007)).g*.4; float base=smoothstep(.34,.74,n);
        float low=exp(-max(p.y,0.)*.62); return (.026+base*low*mix(.13,.2,m.g)*mix(1.,.35,step(.6,m.r)))*push; }
      void main(){ float z=texture2D(tDepth,vUv).r; vec3 e=world(vUv,min(z,.99995))-uCam; float len=min(length(e),30.); vec3 d=normalize(e); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float T=1.; vec3 S=vec3(0.); float pr=0.;
        float mu=dot(d,uMoon), hg=.25+.75*pow(max(mu,0.),6.); 
        for(int i=0;i<STEPS;i++){ float t=(float(i)+j)/float(STEPS); t=t*t*len; float dt=max(t-pr,.001); pr=t; vec3 p=uCam+d*t; if(p.y>9.) break; float s=dens(p); if(texture2D(uMap,p.xz/uMapSize).r>.9&&p.y>2.7) s*=.0; float a=1.-exp(-s*dt);
          vec3 li=vec3(.024,.030,.031)*(.45+hg*smoothstep(1.,4.5,p.y+1.6)); for(int k=0;k<${LIGHTS};k++){ if(uLC[k].x<.01) continue; vec3 q=uLP[k]-p; float r=dot(q,q); if(r<90.){ float ph=.45+.55*pow(max(dot(d,normalize(q)),0.),4.); li+=uLC[k]*ph*.085/(r+.5)*smoothstep(90.,30.,r)*cone(uLD[k],-q); } }
          S+=T*a*li; T*=1.-a; if(T<.03) break; }
        gl_FragColor=vec4(S,T); }`, { tDepth: depth, uInvPV: invPV, ...U, ...L, uMoon: { value: MOON_DIR } }, { STEPS: 20 });
    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(14.)); return first>.5?c*smoothstep(.35,1.6,max(c.r,max(c.g,c.b))):c; }
      void main(){ gl_FragColor=vec4((s(vec2(0.))*4.+s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))/8.,1.); }`, { t: T(), px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); c+=texture2D(t,vUv+px*vec2(-1.,0.)).rgb+texture2D(t,vUv+px*vec2(1.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.)).rgb+texture2D(t,vUv+px*vec2(0.,-1.)).rgb; c+=2.*(texture2D(t,vUv+px*.5).rgb+texture2D(t,vUv-px*.5).rgb+texture2D(t,vUv+px*vec2(.5,-.5)).rgb+texture2D(t,vUv+px*vec2(-.5,.5)).rgb); gl_FragColor=vec4(c/12.,1.); }`, { t: T(), px: { value: new THREE.Vector2() } });
    this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.comp = pass(`uniform sampler2D tS,tV,tH; uniform float uTrail; uniform vec2 pv; void main(){ vec3 c=texture2D(tS,vUv).rgb; vec4 v=.25*(texture2D(tV,vUv+pv*vec2(.7,.7))+texture2D(tV,vUv+pv*vec2(-.7,.7))+texture2D(tV,vUv+pv*vec2(.7,-.7))+texture2D(tV,vUv-pv*.7)); c=c*v.a+v.rgb; vec2 h=(vUv-.5)*.994+.5; vec3 o=texture2D(tH,h).rgb; if(!(dot(c,vec3(1.))<1e5)) c=vec3(0.); if(!(dot(o,vec3(1.))<1e5)) o=vec3(0.); /* one broken pixel would otherwise stay on the glass and spread */ gl_FragColor=vec4(mix(c,max(c*.6,o),uTrail),1.); }`, { tS: T(), tV: T(), tH: T(), uTrail: { value: 0 }, pv: { value: new THREE.Vector2() } });
    this.final = pass(`uniform sampler2D tS,tB; uniform mat4 uPrevPV; ${DEPTH} uniform float uTime,uDread,uNear,uGlitch,uBlur,uFlash,uEye,uExp,uKill,uDrown,uSlash,uSlashK,uStill,uBlack,uSpirit,uAdapt; uniform vec2 uRes;
      float h1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=A*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(B*c,0.,1.); }
      void main(){ vec2 uv=vUv, c=uv-.5; float r2=dot(c,c);
        if(uGlitch>.001){ float ln=floor(uv.y*34.+uTime*3.), k=h1(vec2(ln,floor(uTime*18.))); uv.x+=(k-.5)*.09*uGlitch*step(.86-uGlitch*.25,k); uv.y+=(h1(vec2(floor(uTime*21.),2.))-.5)*.012*uGlitch; }
        if(uKill>.001) uv-=c*r2*.42*uKill; if(uDrown>.001) uv+=.011*uDrown*vec2(sin(uv.y*19.+uTime*4.1),cos(uv.x*15.+uTime*3.3))*(1.-r2);
        uv+=c*sin(uTime*2.1)*.006*uDread*uDread; vec2 vel=vec2(0.);
        #ifdef HIGH
          float z=texture2D(tDepth,uv).r; vec3 w=world(uv,z); vec4 q=uPrevPV*vec4(w,1.); vec2 pu=q.xy/q.w*.5+.5; vel=(uv-pu)*uBlur*step(.93,z); float sp=length(vel); vel*=min(1.,(.045+.05*uKill)/max(sp,1e-5)); vel+=c*.085*uKill;
        #endif
        float ca=(.0007+.011*uNear*uNear+.006*uDread*uDread)*(r2*3.+.12*uNear)+.0075*uKill*(.35+r2*3.); vec3 col=vec3(0.); 
        #ifdef HIGH
          float j=h1(gl_FragCoord.xy+fract(uTime)*61.)-.5; for(int i=0;i<8;i++){ float t=(float(i)+j)/7.-.5; vec2 o=uv+vel*t; col+=vec3(texture2D(tS,o+c*ca*6.).r,texture2D(tS,o).g,texture2D(tS,o-c*ca*6.).b); } col/=8.;
          col+=texture2D(tB,uv).rgb*.16;
        #else
          col=vec3(texture2D(tS,uv+c*ca*6.).r,texture2D(tS,uv).g,texture2D(tS,uv-c*ca*6.).b);
        #endif
        col=aces(col*uExp*uAdapt);
        float l=dot(col,vec3(.2126,.7152,.0722)), warm=smoothstep(.02,.22,col.r-col.b); // late-seventies film stock: green-blue shadows, yellowed lights, and one red that never fades
        float red=smoothstep(.03,.16,col.r-max(col.g,col.b)*1.35); vec3 cold=mix(vec3(l),col,.62)*vec3(.84,1.05,1.08); vec3 sick=mix(vec3(l),col,.86)*vec3(1.04,1.,.80); col=mix(mix(cold,sick,warm),mix(vec3(l),col,.86)*vec3(1.05,.92,.92),red);
        vec3 char=vec3(.0065,.0085,.0115); col=char+max(col-.0035,0.)*(1.-char); col=mix(col,col*col*(3.-2.*col),.32);
        col=mix(col,vec3(dot(col,vec3(.3,.6,.1)))*vec3(.93,1.,1.03),uDread*uDread*.6);
        if(uDrown>.001){ float w=dot(col,vec3(.3,.6,.1)); vec3 mk=vec3(.004,.022,.026)+w*vec3(.16,.62,.62); float bb=0.; for(int i=0;i<3;i++){ float sc=7.+float(i)*6.; vec2 q=vec2(vUv.x*uRes.x/uRes.y,vUv.y-uTime*(.55+.22*float(i)))*sc, id=floor(q); float r=h1(id+float(i)*7.); vec2 o=fract(q)-.5-.28*vec2(sin(uTime*3.+r*30.),r-.5); float dd=length(o), ra=.07+.2*r*r; bb+=step(.62,r)*(smoothstep(ra,ra*.82,dd)-.8*smoothstep(ra*.84,ra*.55,dd)); } col=mix(col,mk+bb*vec3(.10,.2,.2),uDrown); }
        if(uSpirit>.001){ float w=dot(col,vec3(.3,.6,.1)); col=mix(col,w*vec3(.86,1.06,.98)*1.12,.78*uSpirit); col*=1.-uSpirit*(.10+.10*sin(vUv.y*uRes.y*1.9))-uSpirit*.12*step(.985,fract(vUv.y*.7-uTime*.11)); }
        float vig=1.-smoothstep(.10,.62+.1*(1.-uDread),r2*(1.35+uDread*1.5)); col*=mix(.16,1.,vig); 
        if(uDread>.55){ float a=atan(c.y,c.x); float ink=smoothstep(.17,.42,r2+.07*sin(a*7.+uTime*.5)*sin(a*3.-uTime*.37)); col*=1.-ink*(uDread-.55)*1.9; }
        float lid=smoothstep(uEye*.62-.12,uEye*.62,abs(c.y)+r2*.18); col*=1.-lid*step(uEye,.999);
        col+=uFlash*vec3(1.,.55,.22)*(.6-r2); 
        if(uSlash>0.){ vec2 p=vec2((vUv.x-.5)*uRes.x/uRes.y,vUv.y-.5); vec2 dr=normalize(vec2(-.86,.52)); float al=dot(p,dr), ac=dot(p,vec2(-dr.y,dr.x)), hd=mix(-.9,1.3,min(1.,uSlash*2.6)), ln=smoothstep(.10,0.,abs(ac)*(1.+9.*max(0.,abs(al)-.1)))*smoothstep(hd,hd-.12,al)*pow(1.-uSlash,2.); col+=uSlashK*(ln*ln*vec3(1.5,1.65,1.7)+exp(-pow((uSlash-.36)*15.,2.))*vec3(.46,.5,.52)); }
        col=pow(max(col,0.),vec3(1./2.2));
        float g=h1(gl_FragCoord.xy+vec2(uTime*91.7,uTime*37.3))+h1(gl_FragCoord.yx-uTime*53.)-1.; col+=g*(.026+.04*uDread+.12*uGlitch+.085*uSpirit)*(1.-l*.6); if(uStill>.001) col=mix(col,vec3(h1(floor(gl_FragCoord.xy*.5)+floor(uTime*30.)*3.7))*(.35+.65*step(.4,h1(vec2(floor(vUv.y*60.),floor(uTime*24.))))),uStill*.9); gl_FragColor=vec4(col*(1.-uBlack),1.); }`,
      { tS: T(), tB: T(), tDepth: depth, uInvPV: invPV, uPrevPV: this.u.prevPV, uTime: U.uTime, uDread: { value: 0 }, uNear: { value: 0 }, uGlitch: { value: 0 }, uBlur: { value: 1 }, uFlash: { value: 0 }, uEye: { value: 1 }, uExp: { value: 1.5 }, uKill: { value: 0 }, uDrown: { value: 0 }, uSlash: { value: 0 }, uSlashK: { value: 1 }, uStill: { value: 0 }, uBlack: { value: 0 }, uSpirit: { value: 0 }, uAdapt: { value: 1 }, uRes: { value: new THREE.Vector2() } });
    this.high = null;
  }
  /** Start building every pass's shader without waiting for any of them. */
  compile() { for (const m of [this.final, ...(this.high ? [this.vol, this.comp, this.down, this.up] : [])]) { this.quad.material = m; this.r.setRenderTarget(m === this.final ? null : m === this.vol ? this.rtV : this.hist[0]); this.r.compile(this.scene, this.cam); } this.r.setRenderTarget(null); }
  configure(q) { if (this.q === q) return; this.q = q; const high = this.high = !!q.vol; if (high) { this.vol.defines.STEPS = q.steps; this.vol.needsUpdate = true; } if (high) this.final.defines.HIGH = 1; else delete this.final.defines.HIGH; this.final.needsUpdate = true; if (this.w) this.size(this.w, this.h); }
  size(w, h) {
    this.w = w; this.h = h; this.dispose(); const hi = this.high;
    this.rtS = rt(w, h, { depthBuffer: true, samples: this.q.msaa }); this.rtS.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    if (hi) { this.rtV = rt(w * this.q.vol, h * this.q.vol); this.hist = [rt(w, h), rt(w, h)]; this.bl = [1, 2, 3, 4, 5].map(i => rt(w >> i, h >> i)); }
    this.final.uniforms.uRes.value.set(w, h); this.fresh = true;
  }
  dispose() { for (const t of [this.rtS, this.rtV, ...(this.hist || []), ...(this.bl || [])]) { t?.depthTexture?.dispose(); t?.dispose(); } this.hist = this.bl = this.rtV = null; }
  draw(mat, target, clear = true) { this.quad.material = mat; this.r.setRenderTarget(target); const a = this.r.autoClear; this.r.autoClear = clear; this.r.render(this.scene, this.cam); this.r.autoClear = a; }
  render(scene, camera, fx, dt) {
    const r = this.r, f = this.final.uniforms, pv = this.pv ||= new THREE.Matrix4();
    r.setRenderTarget(this.rtS); r.render(scene, camera);
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.u.invPV.value.copy(pv).invert(); this.u.depth.value = this.rtS.depthTexture; if (this.fresh) this.u.prevPV.value.copy(pv);
    let src = this.rtS.texture;
    if (this.high) {
      this.draw(this.vol, this.rtV); const c = this.comp.uniforms; c.tS.value = src; c.tV.value = this.rtV.texture; c.pv.value.set(2 / this.w, 2 / this.h); c.tH.value = this.hist[1].texture; c.uTrail.value = this.fresh ? 0 : Math.pow(Math.min(.86, fx.trail), Math.max(.25, dt * 60)); this.draw(this.comp, this.hist[0]); src = this.hist[0].texture; this.hist.reverse();
      let t = src; const d = this.down.uniforms; this.bl.forEach((b, i) => { d.t.value = t; d.first.value = i ? 0 : 1; const k = i ? this.bl[i - 1] : this.rtS; d.px.value.set(1 / k.width, 1 / k.height); this.draw(this.down, b); t = b.texture; });
      for (let i = this.bl.length - 1; i > 0; i--) { this.up.uniforms.t.value = this.bl[i].texture; this.up.uniforms.px.value.set(1 / this.bl[i].width, 1 / this.bl[i].height); this.draw(this.up, this.bl[i - 1], false); } f.tB.value = this.bl[0].texture;
    }
    f.tS.value = src; f.uDread.value = fx.dread; f.uNear.value = fx.near; f.uGlitch.value = fx.glitch; f.uFlash.value = fx.flash; f.uEye.value = fx.eye; f.uKill.value = fx.kill || 0; f.uDrown.value = fx.drown || 0; f.uSlash.value = fx.slash || 0; f.uSlashK.value = fx.slashK ?? 1; f.uStill.value = fx.still || 0; f.uBlack.value = fx.black || 0; f.uSpirit.value = fx.spirit || 0; f.uAdapt.value = fx.adapt || 1; f.uBlur.value = Math.min(1.6, .5 / 60 / Math.max(dt, .004)) * fx.blur;
    this.draw(this.final, null); this.u.prevPV.value.copy(pv); this.fresh = false;
  }
}
