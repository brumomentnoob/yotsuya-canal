// What a foot does to water: rings that spread, drops that fly, and knowing where the puddles are.
import * as THREE from 'three';
import { U } from './materials.js';
import { pointsMat } from './fx.js';
import { floorY, tileAt } from '../../shared/map.js';

const N = 420, drops = U.uDrop.value; let turn = 0;
/** One ring, spreading over whatever water is there. */
export function ripple(x, z, k) { drops[turn].set(x, z, U.uTime.value, k); turn = (turn + 1) % drops.length; }

/** The same sum the ground shader does, so the splash is where the puddle is. */
function puddle(noise, x, z) {
  const d = noise.image?.data, n = noise.image?.width; if (!d) return 0;
  const at = (s, c) => { const u = x * s, v = z * s; return d[(Math.min(n - 1, (1 - (v - Math.floor(v))) * n | 0) * n + ((u - Math.floor(u)) * n | 0)) * 4 + c] / 255; };
  return THREE.MathUtils.smoothstep(at(.043, 0) * .75 + at(.19, 1) * .3, .5, .585);
}
const W = { y: 0, k: 0, deep: 0 };
/** y: the surface; k: how much there is to splash, 0..1; deep: metres of water. Reuses one object. */
export function waterAt(world, noise, x, z) {
  const f = floorY(x, z), t = tileAt(x, z); W.y = f + .012; W.k = W.deep = 0;
  if (world.ch === 2 && world.water > f + .015) { W.deep = world.water - f; W.y = world.water; W.k = Math.min(1, .55 + W.deep * 3) * (W.deep > .45 ? .75 : 1); }
  else if (t === '.' || t === 'X') W.k = Math.max(.16, puddle(noise, x, z) * .8); // everything out here is wet
  return W;
}

export function makeSpray(scene) {
  const g = new THREE.BufferGeometry(), from = new THREE.BufferAttribute(new Float32Array(N * 3), 3), vel = new THREE.BufferAttribute(new Float32Array(N * 4).fill(-99), 4), seed = new Float32Array(N * 4).map(Math.random);
  from.setUsage(THREE.DynamicDrawUsage); vel.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', from); g.setAttribute('vel', vel); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const m = pointsMat(`attribute vec4 vel; void main(){ float a=uTime-vel.w; vec3 p=position+vel.xyz*a; p.y-=4.9*a*a; float up=step(position.y-.004,p.y)*step(0.,a)*step(a,1.2); vec4 mv=viewMatrix*vec4(p,1.); vC=vec4(vec3(.05,.065,.075)+scat(p)*.3,up*.85); gl_PointSize=up*clamp(uPx*(8.+seed.x*seed.x*17.)/max(.25,-mv.z),1.5,60.); gl_Position=projectionMatrix*mv; }`,
    'void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.28,d); gl_FragColor=vec4(vC.rgb*(.65+1.3*smoothstep(.22,.0,length(gl_PointCoord-vec2(.4,.36)))),vC.a*a); }');
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; scene.add(o); let i = 0;
  return {
    /** share: how many drops this graphics level can afford. vx, vz: the way the foot was going. */
    throw(x, y, z, k, vx, vz, share) {
      const n = Math.round((6 + 34 * k) * (.45 + .55 * share)), t = U.uTime.value;
      for (let j = 0; j < n; j++) {
        const a = Math.random() * 6.283, s = (.35 + Math.random() * .85) * (.45 + k * .75), r = .05 + Math.random() * .07, kick = Math.random() < .45; // kick: what the swinging foot throws out ahead of you
        const f = kick ? 1.1 + Math.random() * 1.1 : .6, up = kick ? 1.5 + Math.random() * 1.9 : .8 + Math.random() * 2;
        from.setXYZ(i, x + Math.cos(a) * r, y, z + Math.sin(a) * r); vel.setXYZW(i, Math.cos(a) * s + vx * f, up * (.45 + k * .7), Math.sin(a) * s + vz * f, t); i = (i + 1) % N;
      }
      from.needsUpdate = vel.needsUpdate = true;
    },
  };
}
