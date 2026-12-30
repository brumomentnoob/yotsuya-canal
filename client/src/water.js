// What a foot does to water, what an axe does to a stone, and what else flies: one pool of drops for all of it.
import * as THREE from 'three';
import { U } from './materials.js';
import { pointsMat } from './fx.js';
import { floorY, tileAt } from '../../shared/map.js';
const N = 520, drops = U.uDrop.value; let turn = 0;
/** One ring, spreading over whatever water is there. */
export function ripple(x, z, k) { drops[turn].set(x, z, U.uTime.value, k); turn = (turn + 1) % drops.length; }
function puddle(noise, x, z) { // the same sum the ground shader does, so the splash is where the puddle is
  const d = noise.image?.data, n = noise.image?.width; if (!d) return 0; const at = (s, c) => { const u = x * s, v = z * s; return d[(Math.min(n - 1, (1 - (v - Math.floor(v))) * n | 0) * n + ((u - Math.floor(u)) * n | 0)) * 4 + c] / 255; }; return THREE.MathUtils.smoothstep(at(.043, 0) * .75 + at(.19, 1) * .3, .5, .585);
}
const W = { y: 0, k: 0, deep: 0 };
/** y: the surface; k: how much there is to splash, 0..1; deep: metres of water. Reuses one object. */
export function waterAt(noise, x, z) { const f = floorY(x, z), t = tileAt(x, z); W.y = f + .012; W.k = W.deep = 0; if (t === '~') { W.y = U.uWater.value; W.deep = Math.max(0, W.y - f); W.k = W.deep > .03 ? .95 : 0; } else if (t === '.' || t === 'X' || t === 'c') W.k = Math.max(.12, t === 'c' ? 0 : puddle(noise, x, z) * .8); return W; }

export const WATER = 0, BLOOD = 1, SPARK = 2, MUD = 3;
export function makeSpray(scene) {
  const g = new THREE.BufferGeometry(), from = new THREE.BufferAttribute(new Float32Array(N * 3), 3), vel = new THREE.BufferAttribute(new Float32Array(N * 4).fill(-99), 4), kind = new THREE.BufferAttribute(new Float32Array(N), 1), seed = new Float32Array(N * 4).map(Math.random);
  for (const a of [from, vel, kind]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', from); g.setAttribute('vel', vel); g.setAttribute('kind', kind); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const m = pointsMat(`attribute vec4 vel; attribute float kind; void main(){ float a=uTime-vel.w; vec3 p=position+vel.xyz*a; p.y-=(kind>1.5&&kind<2.5?3.2:4.9)*a*a; float life=kind>1.5&&kind<2.5?.55:1.2; float up=step(position.y-(kind<.5?.004:1.7),p.y)*step(0.,a)*step(a,life); vec4 mv=viewMatrix*vec4(p,1.); vec3 lit=scat(p);
      vC=kind<.5?vec4(vec3(.05,.065,.075)+lit*.3,up*.85):kind<1.5?vec4(vec3(.05,.004,.003)+lit*vec3(.34,.03,.02),up):kind<2.5?vec4(vec3(7.,2.6,.6)*(1.-a/life),up):vec4(vec3(.03,.024,.017)+lit*vec3(.16,.11,.07),up);
      gl_PointSize=up*clamp(uPx*(kind>1.5&&kind<2.5?5.+seed.x*6.:8.+seed.x*seed.x*17.)/max(.25,-mv.z),1.5,60.); gl_Position=projectionMatrix*mv; }`,
    'void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.28,d); gl_FragColor=vec4(vC.rgb*(.65+1.3*smoothstep(.22,.0,length(gl_PointCoord-vec2(.4,.36)))),vC.a*a); }');
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; scene.add(o); let i = 0;
  return {
    /** share: how many drops this graphics level can afford. vx, vz: the way the foot was going. */
    throw(x, y, z, k, vx, vz, share, sort = WATER, wide = 1) {
      const n = Math.round((6 + 34 * k) * (.45 + .55 * share)), t = U.uTime.value;
      for (let j = 0; j < n; j++) {
        const a = Math.random() * 6.283, s = (.35 + Math.random() * .85) * (.45 + k * .75) * wide, r = .05 + Math.random() * .07, kick = Math.random() < .45, f = kick ? 1.1 + Math.random() * 1.1 : .6, up = (kick ? 1.5 + Math.random() * 1.9 : .8 + Math.random() * 2) * (sort === SPARK ? 1.5 : 1);
        from.setXYZ(i, x + Math.cos(a) * r, y, z + Math.sin(a) * r); vel.setXYZW(i, Math.cos(a) * s + vx * f, up * (.45 + k * .7), Math.sin(a) * s + vz * f, t); kind.setX(i, sort); i = (i + 1) % N;
      } from.needsUpdate = vel.needsUpdate = kind.needsUpdate = true;
    },
  };
}
