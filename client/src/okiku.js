// Okiku. One sculpted body (okiku.mesh.js, made by tools/sculpt) on one skeleton. She has cracked along the same lines as the plate, a piece of her cheek is gone, and she has nine fingers.
// She is only ever where the picture needs her; the rules know nothing about her.
import * as THREE from 'three';
import { makeHand } from './hand.js';
import { G, unpack, skinned, rig, handOf, hairOn, hide, levelOf, vec, EASE } from './sculpt.js';
import { U } from './materials.js';
import * as MESH from './okiku.mesh.js';
const clamp = THREE.MathUtils.clamp, K = MESH.HEADER;
const TOP = 'vec3 N0=normalize(vRN),aN=abs(N0); float ao=vMa.x; vec3 c; float rgh=.5;';
const GLAZE = `${TOP} vec3 hp=vRP-${vec(K.HEAD)}; vec2 P=vec2(atan(vRP.x,vRP.z-.012)*.12,vRP.y); vec4 n1=nz(P*3.1),n2=nz(P*11.+.3),n3=nz(P*40.+.7); float crk=smoothstep(.30,.90,vMa.y), bn=smoothstep(.3,.42,vMa.z), bone=smoothstep(.72,.9,vMa.z);
  if(vMb.x>.99&&ao<.01){ c=vec3(.01); }
  c=mix(vec3(.47,.49,.485),vec3(.36,.40,.42),smoothstep(.35,.65,n1.r)); c=mix(c,vec3(.33,.36,.33),smoothstep(.52,.70,n1.g)*.6); c*=.93+.14*n3.r;
  float eL=length((hp-${vec(K.EYE[0])})*vec3(1.,1.15,.7)), eR=length((hp-${vec(K.EYE[1])})*vec3(1.,1.15,.7)), ring=max(smoothstep(.030,.012,eL),smoothstep(.030,.012,eR)); c*=mix(vec3(1.),vec3(.25,.24,.31),ring*.92); // she has not slept since the well
  float vein=ln(nz(P*2.3+.2).g-.5,.016)*smoothstep(.40,.60,n1.b)+.6*ln(nz(P*5.7+.6).r-.5,.013)*smoothstep(.5,.62,n1.g); c=mix(c,vec3(.055,.10,.23),clamp(vein,0.,1.)*.62*(1.-ring)); // the blue of the plate
  float lip=smoothstep(.1,.42,vMa.w), inn=smoothstep(.6,.85,vMa.w); c=mix(c,mix(vec3(.10,.085,.16),vec3(.045,.035,.075),n2.r),lip*.85);
  float wetrun=smoothstep(.52,.66,nz(vec2(P.x*11.,vRP.y*.55)).g); c*=mix(vec3(1.),vec3(.50,.53,.50),wetrun*.55); c=mix(c,vec3(.10,.11,.075),smoothstep(.52,.70,nz(P*vec2(9.,1.3)).b)*smoothstep(-.02,-.16,hp.y)*.75); // the well has left a tidemark
  c=mix(c,vec3(.011,.010,.012),crk*.95); float halo=ln(vMa.y-.10,.16)*(1.-crk); c=mix(c,vec3(.17,.12,.09),halo*.35);
  vec3 un=mix(vec3(.085,.022,.020),vec3(.030,.012,.013),n2.g); vec3 bo=mix(vec3(.43,.375,.27),vec3(.17,.11,.065),smoothstep(.40,.64,n2.r+(.55-ao)*.5)); un=mix(un,bo,bone); c=mix(c,un,bn);
  float root=smoothstep(.18,.52,vMb.x+(nz(vec2(P.x*70.,vRP.y*1.1)).b-.5)*.55)*step(.02,vMb.x); c=mix(c,vec3(.010,.0105,.0125),root); c=mix(c,vec3(.020,.006,.010),inn*(1.-bone));
  c*=mix(vec3(.22,.20,.25),vec3(1.),smoothstep(.0,.85,ao)); diffuseColor.rgb=c;
  float wet=smoothstep(.40,.60,n1.b+.1); rgh=mix(.34,.20,wet); rgh=mix(rgh,.55,bone); rgh=mix(rgh,.95,root); rgh=mix(rgh,.9,crk); gRough=rgh; gCoat=(.55+.45*wet)*(1.-root)*(1.-crk)*(1.-bn*.6); gRim=(1.-root); gThin=.45*(1.-bn)*(1.-inn); gSoak=vec3(.30,.24,.22); gH=(n3.g*.00022-crk*.0016+n2.r*.0002)*(1.-root)+bn*n3.b*.0007;`;
const FLESH = `${TOP} vec2 P=aN.x>aN.z?vRP.zy:vRP.xy; vec4 n1=nz(P*4.1),n2=nz(P*17.+.3),n3=nz(P*52.+.7); float raw=vMa.y, nail=smoothstep(.35,.7,vMa.z);
  c=mix(vec3(.45,.46,.45),vec3(.33,.37,.38),smoothstep(.38,.62,n1.r)); c=mix(c,vec3(.055,.10,.23),ln(nz(P*5.3+.2).g-.5,.018)*smoothstep(-.10,.02,vRP.y)*.5); c*=.9+.2*n3.r; c=mix(c,vec3(.25,.23,.27),smoothstep(-.11,-.19,vRP.y)*.7);
  float r1=smoothstep(.25,.6,raw+(n2.r-.5)*.5); c=mix(c,mix(vec3(.19,.045,.045),vec3(.055,.018,.022),n2.g),r1); float bo=smoothstep(.85,1.,raw)*smoothstep(.35,.6,vMa.w+n2.b*.4); c=mix(c,vec3(.42,.36,.26)*(.6+.6*n3.g),bo); // worn through, from climbing
  c=mix(c,vec3(.12,.10,.075),nail*(1.-r1)); c*=mix(vec3(.24,.21,.25),vec3(1.),smoothstep(0.,.8,ao)); diffuseColor.rgb=c; float wet=smoothstep(.4,.6,n1.b); gRough=mix(.5,.24,max(wet,r1)); gCoat=.4+.5*max(wet,r1); gThin=.7*(1.-r1); gH=n3.g*.0004+sin(vRP.y*1500.+n2.r*9.)*.00012*smoothstep(-.06,-.10,vRP.y);`;
const SHROUD = `${TOP} vec2 P=aN.x>aN.z?vRP.zy:vRP.xy; vec4 wv=texture2D(tMap,P*5.2); vec3 n1=nz(vRP.xy*vec2(1.3,.55)+vRP.z*.7).rgb, n2=nz(vec2(vRP.x*2.4+vRP.z*1.9,vRP.y*.42)).rgb;
  float dn=nz(vec2(atan(vRP.x,vRP.z)*.5,vRP.y*.35-uTime*.05)).g*.8+nz(vRP.xz*3.+uTime*.02).b*.2, dk=smoothstep(-1.15,-.40,vRP.y); if(dn>dk+.18) discard; // the dead have no feet
  float tear=nz(vec2(atan(vRP.x,vRP.z)*1.6+vRP.x*2.,vRP.y*.8+.4)).r; if(vMa.y*.5+smoothstep(0.,1.,vMa.y)*.22>tear+.10) discard;
  float soak=clamp(smoothstep(.05,-.55,vRP.y+(n2.r-.5)*.5)*.8+smoothstep(.12,.32,vRP.y+(n2.g-.5)*.14)*.7,0.,1.); c=vec3(.345,.365,.372)*mix(vec3(1.),wv.rgb*1.7,.45); c=mix(c,vec3(.20,.215,.17),smoothstep(.42,.62,n1.r)*.7); c=mix(c,vec3(.075,.085,.055),smoothstep(.52,.66,n1.g+.12*soak)*.75*smoothstep(.1,-.5,vRP.y)); // moss and well water
  float obi=smoothstep(.052,.046,abs(vRP.y+.1)); c=mix(c,vec3(.050,.075,.155)*(.5+.9*wv.g),obi*.85); vec2 q=vec2(atan(vRP.x,vRP.z)*6.,(vRP.y+.62)*6.); float fl=length(fract(q)-.5), pet=smoothstep(.36,.32,fl*(1.+.16*sin(atan(fract(q).y-.5,fract(q).x-.5)*8.)))*step(.45,nz(floor(q)*.137).r); c=mix(c,vec3(.075,.115,.235),pet*(1.-obi)*.55*smoothstep(-.16,-.28,vRP.y)); // faded blue flowers
  c*=mix(vec3(1.),vec3(.46,.50,.54),soak*.75); c*=mix(.4,1.,dk); c*=mix(vec3(.13,.13,.16),vec3(1.),smoothstep(.05,.9,ao)); diffuseColor.rgb=c; float cr=nz(vec2(P.x*1.35+P.y*.5,P.y*.44-P.x*.26)).r+.5*nz(vec2(P.x*3.6+P.y*1.4,P.y*1.2)).g; gH=wv.g*.0006+cr*.012*soak; gRough=mix(.9,.36,soak*smoothstep(.35,.6,n1.b)); gCoat=soak*.35;`;
function eye() {
  const m = new THREE.MeshPhysicalMaterial({ roughness: .16, clearcoat: 1, clearcoatRoughness: .03, emissive: 0x0b1216, emissiveIntensity: .6 });
  m.onBeforeCompile = s => { s.uniforms.uNoise = U.uNoise; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE=normalize(position);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vE; uniform sampler2D uNoise;').replace('#include <map_fragment>', `float r=acos(clamp(vE.z,-1.,1.)),a=atan(vE.y,vE.x); vec3 n=texture2D(uNoise,vec2(a*.6366,r*.35)).rgb; float vein=smoothstep(.03,.0,abs(n.r-.5))*smoothstep(.40,.95,r);
      vec3 c=mix(vec3(.40,.43,.43),vec3(.16,.15,.17),smoothstep(.5,1.1,r+(n.g-.5)*.5)); c=mix(c,vec3(.10,.03,.04),vein*.7); float iris=smoothstep(.47,.44,r); c=mix(c,mix(vec3(.060,.075,.095),vec3(.008,.009,.012),smoothstep(.32,.46,r))+n.b*.02,iris); c=mix(c,vec3(.0015),smoothstep(.235,.21,r)); c=mix(c,vec3(.20,.24,.26),smoothstep(.55,.75,n.g)*iris*.35); diffuseColor.rgb=c;`).replace('#include <opaque_fragment>', EASE); };
  m.customProgramCacheKey = () => 'okikuEye'; return m;
}
/** scene: where she waits, hidden, until somebody shows her. */
export function makeOkiku(T, scene, q = 'high') {
  const D = unpack(MESH), root = new THREE.Group(), body = G(root), chest = G(body, 0, 1.05, 0), neck = G(chest, ...K.NECK), head = G(neck, ...K.HEAD.map((v, i) => v - K.NECK[i])), jaw = G(head, ...K.HINGE), sets = {}, M = []; let now = levelOf(q);
  const arms = [-1, 1].map(s => { const sh = G(chest, s * K.SH[0], K.SH[1], K.SH[2]), el = G(sh, 0, -K.UP, 0), wr = G(el, 0, -K.FO, 0); sh.rotation.z = s * K.ARM; return { s, sh, el, wr }; }), [r, l] = arms, B = [chest, chest, neck, head, jaw, l.sh, l.el, r.sh, r.el]; B[0] = G(body, 0, 1.05, 0);
  const mats = v => sets[v] ||= { bust: hide('okGlaze', GLAZE, v), robe: hide('okCloth', SHROUD, v, { uniforms: { tMap: { value: T.cloth.map } }, side: THREE.DoubleSide, rim: .7 }), hand: hide('okHand', FLESH, v) }, put = (o, mat) => { o.userData.mat = mat; o.material = mats(now)[mat]; M.push(o); return o; };
  const at = G(root, 0, 1.05, 0); for (const p of ['bust', 'robe']) put(rig(at, skinned(D[p]), null, B), p); for (const a of arms) { a.sh.rotation.z = 0; const w = G(a.wr); w.rotation.y = Math.PI; a.hand = makeHand(w, mats(now).hand, { side: a.s, shape: handOf(D, a.s > 0 ? 'left' : 'right', K.joints, a.s), pose: 'claw' }); a.hand.h.castShadow = true; put(a.hand.h, 'hand'); }
  const E0 = eye(), eyes = K.EYE.map(e => { const g = G(head, ...e), m = new THREE.Mesh(new THREE.SphereGeometry(K.ER, 28, 20), E0); g.add(m); return g; }), hair = hairOn(head, D, now, { color: 0x07080a, key: 'okHair' });
  root.traverse(o => { if (o.isMesh) o.frustumCulled = false; }); root.visible = false; scene.add(root); let k = 0, tilt = .3, open = 0;
  const quality = v => { const n = levelOf(v); for (const m of M) m.geometry.setIndex(m.geometry.userData.lod[n < 2 ? 1 : 0]); if (n === now) return; now = n; for (const m of M) m.material = mats(n)[m.userData.mat]; hair.dress(n); }; quality(q);
  return { root, head, quality, face(v) { tilt = v; }, /** reach: 0 hands hang, 1 both held out in front, 2 up to her face. mouth: 0 shut, 1 a word, 2 a scream */
    update(dt, time, reach = 0, mouth = 0) {
      if (!root.visible) return; k += (reach - k) * Math.min(1, dt * 5); open += (mouth - open) * Math.min(1, dt * 14); const f = clamp(k, 0, 1), u = clamp(k - 1, 0, 1), s = (w, p = 0) => Math.sin(time * w + p);
      body.position.y = s(1.1) * .012; chest.rotation.set(.10 + f * .10 + s(.9) * .02, s(.6) * .04, .04 + s(.7) * .03); B[0].rotation.set(.02, 0, s(.5) * .02); neck.rotation.set(tilt * .4, 0, .05 + s(.7) * .03); head.rotation.set(tilt * .6 - chest.rotation.x + s(.9) * .03, s(.6) * .08, .08 + s(.7, 1) * .05); jaw.rotation.x = open * .30 + .02; jaw.position.z = K.HINGE[2] - open * .003; hair.un.uPart.value = .55 + open * .55;
      for (const a of arms) { const o = a.s > 0 ? 1.3 : 0; a.sh.rotation.set(-.32 - f * 1.12 + u * .18 + s(1.1, o) * .05, 0, a.s * (.14 - f * .06)); a.el.rotation.set(-.62 + f * .38 - u * 1.75 + s(1.4, o) * .05, 0, -a.s * u * .35); a.wr.rotation.set(.85 - f * .72 + u * .3 + s(1.9, o) * .07, 0, a.s * .08); a.hand.to(f > .5 ? 'claw' : 'rest'); a.hand.update(dt, .2 + f * .5, 5); }
      for (const e of eyes) e.rotation.set(-tilt * .5 + s(3.1) * .02, s(.8) * .10, 0); hair.update(dt, root, .9);
    } };
}
