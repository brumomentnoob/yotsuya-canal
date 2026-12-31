// Who else is here: Toku at her fire, four stone Kannon, and the dead who go by. Sculpted by tools/sculpt (sakase.mesh.js). Loads behind the menu.
import * as THREE from 'three';
import { G, unpack, skinned, rig, handOf, hairOn, hide, levelOf } from './sculpt.js';
import { KIT } from './skinkit.js';
import { makeHand } from './hand.js';
import { U } from './materials.js';
import { TEMPLES, MOTHER, floorY, groundY, canStand, tileAt } from '../../shared/map.js';
import * as MESH from './sakase.mesh.js';
import * as SHE from './shino.mesh.js';
const E = (k, s) => KIT.replaceAll('EDGE', k) + s, DO = new THREE.Object3D(), rnd = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const TOKU = E('vMb.y', ` HIDE(1.) BONE(smoothstep(.4,.7,vMa.y)) { float th=cl.g; vec3 k=mix(vec3(.50,.50,.47),vec3(.30,.30,.265),smoothstep(.36,.62,n1.r)); k=mix(k,vec3(.10,.085,.06),smoothstep(.45,.0,vRP.y+n2.g*.2)*.75); k*=.55+.85*th; LAY(k,.93,0.,th*.001+n2.b*.0015,smoothstep(.4,.6,vMa.z)) } { vec3 k=mix(vec3(.060,.022,.012),vec3(.028,.012,.009),n2.r); LAY(k,.25,.7,0.,smoothstep(.4,.6,vMa.w)) } LAY(vec3(.16,.155,.14),.9,0.,0.,smoothstep(.3,.6,vMb.x+(nz(vec2(P.x*70.,vRP.y*2.)).b-.5)*.5)*step(.02,vMb.x)*.8) DONE`);
const STONE = E('vMa.y', ` { float d=nz(Pt*20.).r; vec3 k=mix(vec3(.30,.30,.275),vec3(.19,.195,.18),smoothstep(.35,.65,n1.r)); k*=.8+.4*d; k=mix(k,vec3(.13,.165,.075),smoothstep(.50,.66,n1.g+(.5-ao)*.3)*.8); k=mix(k,vec3(.40,.40,.36),smoothstep(.62,.72,n2.g)*.5+smoothstep(.4,.9,vMa.y)*.35); LAY(k,.92,0.,d*.0012,1.) } DONE gRim=.4;`);
/** pilgrims: seen through, and only while they are passing */
const GHOST = E('0.', ` vec3 k=vec3(.52,.60,.62)*(.5+cl.g); k=mix(k,vec3(.50,.47,.38),smoothstep(.4,.6,vMa.y)); k=mix(k,vec3(.42,.38,.26)*(.6+.4*sin(length(vRP.xz)*260.)),smoothstep(.4,.6,vMa.z)); k=mix(k,vec3(.26,.20,.13),smoothstep(.4,.6,vMa.w)); c=k*mix(.25,1.,ao); diffuseColor.rgb=c; diffuseColor.a*=uShow*smoothstep(-.02,.55,vRP.y+n2.r*.25-.1); gGlow=c*vec3(.055,.085,.10); gRough=.95; gRim=1.5;`);

export function makePeople(T, scene, q = 'high') {
  const D = unpack(MESH), K = D.K, lv = levelOf(q), M = [], add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; M.push(m); return m; }, cloth = { tMap: { value: T.cloth.map } }, sets = {};
  const mats = l => sets[l] ||= { toku: hide('toku', TOKU, l, { uniforms: cloth, side: THREE.DoubleSide }), stone: hide('kannon', STONE, l, { uniforms: cloth }) }; let now = lv;
  // Toku, on two joints: she rocks, and once she will turn her head
  const root = G(scene, MOTHER.x, groundY(MOTHER.x, MOTHER.z), MOTHER.z); root.rotation.y = Math.PI; const base = G(root), waist = G(base, ...K.WAIST), head = G(waist, ...K.HEAD.map((v, i) => v - K.WAIST[i])), jaw = G(head, K.HINGE[0], K.HINGE[1], K.HINGE[2] + .0), body = rig(root, skinned(D.toku), mats(now).toku, [base, waist, head, jaw]); body.userData.mat = 'toku'; M.push(body); const grey = hairOn(head, D, now, { color: 0x4a4843, key: 'tokuHair' });
  // Kannon
  const K0 = skinned(D.kannon), stones = TEMPLES.map(t => { const m = add(K0, mats(now).stone); m.userData.mat = 'stone'; m.position.set(t.x, floorY(t.x, t.z + .6) + .27, t.z); m.rotation.y = Math.PI; m.scale.setScalar(.96); scene.add(m); return { m, on: 0, k: 0, t: 9 }; });
  // the dead
  const show = { value: 0 }, N = lv > 1 ? 22 : lv ? 14 : 8, gm = hide('dead', GHOST, 0, { uniforms: { ...cloth, uShow: show }, head: 'uniform float uShow;', side: THREE.FrontSide, rim: 1.4 }); gm.transparent = true; gm.depthWrite = true; const gd = skinned(D.dead); gd.setIndex(gd.userData.lod[lv > 1 ? 0 : 1]); const dead = new THREE.InstancedMesh(gd, gm, N); dead.frustumCulled = false; dead.castShadow = false; dead.visible = false; dead.renderOrder = 4; scene.add(dead); const P = Array.from({ length: N }, () => ({ x: 0, z: 0, s: 1, ph: 0, v: 1 })); let dir = 0, wx = 0, wz = 0;
  // hands that come up for whoever walked the wrong way
  const HD = unpack(SHE), grip = G(scene), hm = hide('grip', E('0.', ` { vec3 k=mix(vec3(.40,.44,.44),vec3(.25,.30,.32),smoothstep(.36,.62,n1.r)); k=mix(k,vec3(.08,.11,.16),ln(nz(Pt*3.3+.2).g-.5,.022)*.6); k=mix(k,vec3(.05,.04,.03),smoothstep(.1,.5,n2.r*.4+vRP.y*1.5)); LAY(k,.34,.6,n3.g*.0006,1.) } LAY(vec3(.11,.04,.045),.3,.5,0.,smoothstep(.3,.7,vMa.y)) DONE gThin=.6;`), lv, { uniforms: cloth }), arms = []; grip.visible = false;
  const buildGrip = () => { if (arms.length) return; const tubeG = new THREE.CylinderGeometry(.027, .036, .75, 14, 6, true).translate(0, -.375 + .012, 0), flat = new Float32Array(tubeG.attributes.position.count * 4).fill(0).map((_, i) => i % 4 ? 0 : 1); tubeG.setAttribute('ma', new THREE.BufferAttribute(flat, 4)); tubeG.setAttribute('mb', new THREE.BufferAttribute(new Float32Array(flat.length), 4)); for (let i = 0; i < (lv ? 14 : 8); i++) { const a = i / (lv ? 14 : 8) * 6.283 + rnd(i) * .4, r = .30 + rnd(i, 1) * .42, g = G(grip, Math.sin(a) * r, 0, Math.cos(a) * r), h = G(g), s = i % 2 ? 1 : -1; g.rotation.y = a + Math.PI + (rnd(i, 2) - .5) * .7; const w = G(h); w.rotation.x = Math.PI; const hand = makeHand(w, hm, { side: s, shape: handOf(HD, 'hand', HD.K.joints, s), pose: 'open' }), arm = new THREE.Mesh(tubeG, hm); arm.position.y = -.14; h.add(arm); for (const o of [hand.h, arm]) { o.frustumCulled = false; o.castShadow = true; } arms.push({ g, h, hand, r: rnd(i, 3), top: .42 + rnd(i, 4) * .85 }); } };
  buildGrip(); grip.traverse(o => { o.frustumCulled = false; });
  const quality = v => { const n = levelOf(v); for (const m of M) m.geometry.setIndex(m.geometry.userData.lod[n < 2 ? 1 : 0]); if (n === now) return false; now = n; for (const m of M) m.material = mats(n)[m.userData.mat]; grey.dress(n); return true; }; quality(q); let nod = 0, turn = 0, talk = 0, shot = null;
  return {
    root, stones, dead, quality, turnHead(k) { turn = k; }, say(s) { talk = s; },
    /** the opening borrows the dead: how plainly they show (0..2), and round which point */
    film(k, x, z) { shot = k === null ? null : { quiet: k, x, z }; },
    /** pg: which halls have been put right. snap: at once, with no grinding. Returns the ones that have just begun to move. */
    set(pg, snap) { const out = []; stones.forEach((s, k) => { const on = pg[k] === '1' ? 1 : 0; if (on === s.on) return; s.on = on; s.t = snap || !on ? 9 : 0; if (snap || !on) { s.k = on; s.m.rotation.y = Math.PI * (1 - on); } else out.push(k); }); return out; },
    /** the dead come past (x, z), going backwards the way `yaw` faces */
    pass(x, z, yaw) { dir = yaw; wx = x; wz = z; dead.visible = true; P.forEach((p, i) => { p.x = x + (rnd(i, 11) - .5) * 26; p.z = z + (rnd(i, 12) - .5) * 26; p.s = .9 + rnd(i, 13) * .16; p.ph = rnd(i, 14) * 6; p.v = .95 + rnd(i, 15) * .35; }); },
    grip: { root: grip, grow(k, t) { arms.forEach((a, i) => { const q = Math.min(1, Math.max(0, k * 1.6 - a.r * .6)); a.h.position.y = -1.0 + (1.0 + a.top) * q; a.h.rotation.set(-.15 - q * (.12 + a.r * .35) + Math.sin(t * 9 + i) * .05, 0, Math.sin(t * 7 + i * 2) * .07); a.hand.to(q > .6 ? 'claw' : 'open'); }); }, move(dt) { for (const a of arms) a.hand.update(dt, .5, 9); } },
    update(dt, time, o) {
      if (shot) o = { near: true, ...shot };
      const near = o.near; nod += dt; if (near) { const b = Math.sin(nod * .9); waist.rotation.set(.05 + b * .045, 0, Math.sin(nod * .45) * .02); head.rotation.y += (turn * 1.15 - head.rotation.y) * Math.min(1, dt * 1.6); head.rotation.x = Math.sin(nod * .9 + .5) * .04 - Math.abs(head.rotation.y) * .15; talk = Math.max(0, talk - dt); jaw.rotation.x = .04 + (talk > 0 ? .12 + .10 * Math.sin(time * 15) * Math.sin(time * 6.3) : .035 * Math.max(0, Math.sin(nod * 5.2))); grey.update(dt, root, .4); }
      for (const s of stones) if (s.t < 4) { s.t += dt; const u = Math.min(1, s.t / 3.6), e = u * u * (3 - 2 * u), jerk = Math.floor(e * 14) / 14; s.k = e * .5 + jerk * .5; s.m.rotation.y = Math.PI * (1 - s.k); s.m.position.x += 0; }
      show.value += ((o.quiet === 2 ? .82 : o.quiet === 1 ? .34 : 0) - show.value) * Math.min(1, dt * (o.quiet ? 1.8 : 2.6)); if (!o.quiet && show.value < .01) dead.visible = false; if (dead.visible) { const sx = Math.sin(dir), sz = Math.cos(dir); P.forEach((p, i) => { p.x += sx * p.v * dt; p.z += sz * p.v * dt; const dx = p.x - o.x, dz = p.z - o.z; if (dx > 13) p.x -= 26; if (dx < -13) p.x += 26; if (dz > 13) p.z -= 26; if (dz < -13) p.z += 26; const d = Math.hypot(p.x - o.x, p.z - o.z) || 1, R0 = shot ? 2.3 : 1.1, k = d < R0 ? R0 - d : 0, ok = canStand(tileAt(p.x, p.z)) ? 1 : 0, w = Math.sin(time * 5 * p.v + p.ph); DO.position.set(p.x + (p.x - o.x) / d * k, floorY(p.x, p.z) + Math.abs(w) * .025, p.z + (p.z - o.z) / d * k); DO.rotation.set(w * .025, dir + Math.PI + Math.sin(p.ph) * .12, w * .03); DO.scale.setScalar(ok ? p.s : .0001); DO.updateMatrix(); dead.setMatrixAt(i, DO.matrix); }); dead.instanceMatrix.needsUpdate = true; }
      void wx; void wz; void U;
    },
  };
}
