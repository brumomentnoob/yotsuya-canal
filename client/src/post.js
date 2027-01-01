// HDR street -> glow -> ACES, a cold grade that lets neon through, grain, and everything a blow does to the eye.
import * as THREE from 'three';
import { U } from './materials.js';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms, defines, depthTest: false, depthWrite: false });
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o }), T = () => ({ value: null }), v = x => ({ value: x });
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad);
    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(12.)); if(!(dot(c,vec3(1.))<1e5)) c=vec3(0.); return first>.5?c*smoothstep(.45,1.5,max(c.r,max(c.g,c.b))):c; } void main(){ gl_FragColor=vec4((s(vec2(0.))*4.+s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))/8.,1.); }`, { t: T(), px: v(new THREE.Vector2()), first: v(0) });
    this.up = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); c+=texture2D(t,vUv+px*vec2(-1.,0.)).rgb+texture2D(t,vUv+px*vec2(1.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.)).rgb+texture2D(t,vUv+px*vec2(0.,-1.)).rgb; c+=2.*(texture2D(t,vUv+px*.5).rgb+texture2D(t,vUv-px*.5).rgb+texture2D(t,vUv+px*vec2(.5,-.5)).rgb+texture2D(t,vUv+px*vec2(-.5,.5)).rgb); gl_FragColor=vec4(c/12.,1.); }`, { t: T(), px: v(new THREE.Vector2()) }); this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.final = pass(`uniform sampler2D tS,tB,tD,uNoise; uniform mat4 uInv; uniform vec3 uCam; uniform float uTime,uExp,uCa,uHurt,uFlash,uKick,uGrey,uSlow,uFear; uniform vec2 uRes; uniform vec4 uDir;
      float h1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=A*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(B*c,0.,1.); }
      void main(){ vec2 uv=vUv,c=uv-.5; float r2=dot(c,c); uv-=c*r2*.10*uKick; if(uFear>.001) uv+=.006*uFear*vec2(sin(uv.y*23.+uTime*7.),cos(uv.x*19.+uTime*6.)); float ca=(.0005+.010*uCa)*(r2*3.+.1); vec3 col;
        #ifdef HIGH
          col=vec3(0.); float j=h1(gl_FragCoord.xy+fract(uTime)*61.); if(uKick+uCa>.02){ for(int i=0;i<6;i++){ float t=(float(i)+j)/6.; vec2 o=uv-c*t*(.05*uKick); col+=vec3(texture2D(tS,o+c*ca*6.).r,texture2D(tS,o).g,texture2D(tS,o-c*ca*6.).b); } col/=6.; } else col=texture2D(tS,uv).rgb;
          float z=texture2D(tD,uv).r; vec4 q=uInv*vec4(uv*2.-1.,z*2.-1.,1.); vec3 w=q.xyz/q.w; vec3 dv=w-uCam; float L=min(length(dv),120.); dv=normalize(dv); float T0=1.; vec3 S=vec3(0.); vec3 bl=texture2D(tB,uv).rgb; for(int i=0;i<5;i++){ float t=(float(i)+j)/5.; t*=t*L; vec3 p=uCam+dv*t; float d=(.35+.9*smoothstep(.38,.66,texture2D(uNoise,p.xz*.021+vec2(uTime*.006,p.y*.05)).r))*exp(-max(p.y,0.)*.34)*.017; float a=1.-exp(-d*L*.25); S+=T0*a*(vec3(.020,.027,.037)+bl*.10); T0*=1.-a; } col=col*T0+S; col+=bl*.15;
        #else
          col=uCa>.02?vec3(texture2D(tS,uv+c*ca*6.).r,texture2D(tS,uv).g,texture2D(tS,uv-c*ca*6.).b):texture2D(tS,uv).rgb; 
          #ifdef GLOW
          col+=texture2D(tB,uv).rgb*.16;
          #endif
        #endif
        if(!(dot(col,vec3(1.))<1e5)) col=vec3(0.); col=aces(col*uExp); float l=dot(col,vec3(.2126,.7152,.0722)), sat=max(col.r,max(col.g,col.b))-min(col.r,min(col.g,col.b)); vec3 cold=mix(vec3(l),col,.72)*vec3(.86,1.,1.14); col=mix(cold,col*vec3(1.05,1.,.95),smoothstep(.04,.30,sat)); col=mix(col,col*col*(3.-2.*col),.30);
        col=mix(col,vec3(l)*vec3(.80,.95,1.05),uGrey); col=mix(col,vec3(l*1.1+.01,l*.25,l*.22),uFear*.55); float vig=smoothstep(.95,.12,r2*(1.5+uGrey)); col*=mix(.42,1.,vig);
        if(uHurt>.001){ float a=atan(c.y,c.x*uRes.x/uRes.y), q=smoothstep(.10,.42,r2+.05*sin(a*9.+uTime)*sin(a*4.)); col=mix(col,vec3(.30,.008,.006)*(.5+l),q*uHurt); }
        if(uDir.z>.001){ vec2 d=normalize(vec2(c.x*uRes.x/uRes.y,c.y)+1e-5); float k=smoothstep(.55,1.,dot(d,uDir.xy))*smoothstep(.07,.30,r2); col=mix(col,vec3(.62,.03,.02),k*uDir.z*.8); } // it came from over there
        col+=uFlash*vec3(.9,.95,1.)*(.55-r2); col=pow(max(col,0.),vec3(1./2.2)); float g=h1(gl_FragCoord.xy+vec2(uTime*91.7,uTime*37.3))+h1(gl_FragCoord.yx-uTime*53.)-1.; col+=g*.020*(1.-l*.6); gl_FragColor=vec4(col,1.); }`,
      { tS: T(), tB: T(), tD: T(), uNoise: U.uNoise, uInv: v(new THREE.Matrix4()), uCam: v(new THREE.Vector3()), uTime: U.uTime, uExp: v(1.9), uCa: v(0), uHurt: v(0), uFlash: v(0), uKick: v(0), uGrey: v(0), uSlow: v(0), uFear: v(0), uRes: v(new THREE.Vector2()), uDir: v(new THREE.Vector4()) });
  }
  /** q: { high, glow, msaa } */
  configure(q) { this.q = q; const d = this.final.defines; delete d.HIGH; delete d.GLOW; if (q.high) d.HIGH = 1; else if (q.glow) d.GLOW = 1; this.final.needsUpdate = true; if (this.w) this.size(this.w, this.h); }
  size(w, h) { this.w = w; this.h = h; for (const t of [this.rtS, ...(this.bl || [])]) { t?.depthTexture?.dispose(); t?.dispose(); } this.rtS = rt(w, h, { depthBuffer: true, samples: this.q.msaa }); if (this.q.high) this.rtS.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.bl = this.q.high || this.q.glow ? (this.q.high ? [1, 2, 3, 4, 5] : [2, 3, 4]).map(i => rt(w >> i, h >> i)) : null; this.final.uniforms.uRes.value.set(w, h); }
  draw(m, target, clear = true) { this.quad.material = m; this.r.setRenderTarget(target); const a = this.r.autoClear; this.r.autoClear = clear; this.r.render(this.scene, this.cam); this.r.autoClear = a; }
  render(scene, cam, fx) {
    const r = this.r, f = this.final.uniforms; r.setRenderTarget(this.rtS); r.render(scene, cam); const src = this.rtS.texture;
    if (this.bl) { let t = src; const d = this.down.uniforms; this.bl.forEach((b, i) => { d.t.value = t; d.first.value = i ? 0 : 1; const k = i ? this.bl[i - 1] : this.rtS; d.px.value.set(1 / k.width, 1 / k.height); this.draw(this.down, b); t = b.texture; }); for (let i = this.bl.length - 1; i > 0; i--) { this.up.uniforms.t.value = this.bl[i].texture; this.up.uniforms.px.value.set(1 / this.bl[i].width, 1 / this.bl[i].height); this.draw(this.up, this.bl[i - 1], false); } f.tB.value = this.bl[0].texture; }
    f.tS.value = src; if (this.q.high) { f.tD.value = this.rtS.depthTexture; f.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); f.uCam.value.setFromMatrixPosition(cam.matrixWorld); } f.uCa.value = fx.ca || 0; f.uHurt.value = fx.hurt || 0; f.uFlash.value = fx.flash || 0; f.uKick.value = fx.kick || 0; f.uGrey.value = fx.grey || 0; f.uFear.value = fx.fear || 0; f.uDir.value.set(fx.dx || 0, fx.dy || 0, fx.dk || 0, 0); f.uExp.value = fx.exp || 1.9; this.draw(this.final, null);
  }
}
