// Small tools for building something that only has to exist for a few seconds.
import * as THREE from 'three';
import { Batch } from './batch.js';
import { draw, blobTex } from './textures.js';
let halo; export const glowTex = () => halo ||= blobTex();

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, k) => a + (b - a) * k, rnd = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** A group that moves, built from boxes. */
export function part(M, fill, parent) { const b = new Batch(), g = new THREE.Group(); fill(b); b.build(M, g); g.traverse(o => { o.matrixAutoUpdate = true; }); parent?.add(g); return g; }
/** A material that belongs to the opening and goes with it. 'shared': its pictures belong to the game. */
export const mine = (m, shared) => { m.userData.mine = shared ? 'shared' : true; return m; };
export const basic = (color, o = {}) => mine(new THREE.MeshBasicMaterial({ color, ...o }));
/** Many copies of one thing. put(i, dummy) places number i; return false to hide it. */
export function flock(root, geo, mat, n, put) { const m = new THREE.InstancedMesh(geo, mat, n), D = new THREE.Object3D(); m.frustumCulled = false; root.add(m); const go = t => { for (let i = 0; i < n; i++) { D.scale.setScalar(1); D.rotation.set(0, 0, 0); if (put(i, D, t) === false) D.scale.setScalar(0); D.updateMatrix(); m.setMatrixAt(i, D.matrix); } m.instanceMatrix.needsUpdate = true; }; go(0); return { m, go }; }
/** When a rising track first passes v. */
export function when(track, i, v, along) { for (let t = track[0][0]; t < track.at(-1)[0]; t += .02) if (along(track, i, t) >= v) return t; return 99; }
/** Give a plain geometry the white vertex colours that the game's materials expect. */
export function white(g) { g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; }
/** A swing door or lid hit at t0: flies open, comes back, settles. */
export const swing = (t, t0, a = 1.7) => t < t0 ? 0 : a * (1 - Math.exp(-(t - t0) * 11)) * (t < t0 + .5 ? 1 : Math.cos((t - t0 - .5) * 3.4) * Math.exp(-(t - t0 - .5) * 1.1));

/** White water, seen close: torn streaks and clots of bubbles. Tiles. */
const churn = () => draw(256, 256, (g, w) => { g.fillStyle = '#3c4a4c'; g.fillRect(0, 0, w, w); g.lineCap = 'round'; for (let i = 0; i < 1500; i++) { const x = rnd(i) * w, y = rnd(i, 1) * w, l = 3 + rnd(i, 2) ** 3 * 34, a = 1.57 + (rnd(i, 3) - .5) * 1.7, v = rnd(i, 4); g.strokeStyle = v < .4 ? `rgba(14,24,28,${.16 + v * .5})` : `rgba(${205 + v * 50 | 0},${214 + v * 40 | 0},${214 + v * 40 | 0},${.08 + rnd(i, 5) * .34})`; g.lineWidth = .6 + rnd(i, 6) ** 2 * 5; for (const ox of [-w, 0, w]) for (const oy of [-w, 0]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l * .5 + 5, y + oy + Math.sin(a) * l * .5, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } } for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(236,242,240,${.12 + rnd(i, 9) * .5})`; g.beginPath(); g.arc(rnd(i, 7) * w, rnd(i, 8) * w, .5 + rnd(i, 3) ** 3 * 3.4, 0, 7); g.fill(); } });
/** A wall of water. It runs along its own +z; put(front) says where its foot is. */
export class Bore {
  constructor(root, wide, h, { n = 34, m = 26, len = 9, spray = 220, taper = 0, mist = 0x73868a } = {}) {
    Object.assign(this, { wide, h, n, m, len, taper }); this.g = new THREE.Group(); root.add(this.g); const geo = this.geo = new THREE.PlaneGeometry(wide, len, n, m); geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)); this.tex = churn(); this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.tex.repeat.set(wide / 1.5, len / 1.5); this.mesh = new THREE.Mesh(geo, mine(new THREE.MeshStandardMaterial({ map: this.tex, vertexColors: true, roughness: .55, emissive: 0x111a1d, side: THREE.DoubleSide }))); this.puffs = Array.from({ length: Math.round(wide * 2.2) }, (_, i) => { const p = new THREE.Sprite(mine(new THREE.SpriteMaterial({ map: glowTex(), color: mist, transparent: true, opacity: .2, depthWrite: false }), true)); this.g.add(p); return p; }); this.mesh.frustumCulled = false; this.g.add(this.mesh);
    this.drops = flock(this.g, new THREE.PlaneGeometry(1, 1), basic(0x5f7174, { side: THREE.DoubleSide }), spray, () => {}); this.spray = spray;
  }
  /** k: how much of its height it has; t: seconds */
  shape(t, k = 1) {
    const { wide, h, n, m, len } = this, p = this.geo.attributes.position, c = this.geo.attributes.color; let i = 0;
    for (let b = 0; b <= m; b++) for (let a = 0; a <= n; a++, i++) { const u = a / n - .5, q = Math.pow(b / m, 1.5) * len, x = u * wide, w = Math.sin(x * 1.3 + t * 5 + q * 2.1) * .4 + Math.sin(x * 3.1 - t * 8 + q * 3.7) * .32 + Math.sin(x * 6.7 + q * 7.9 - t * 13) * .28, front = w * .5 + Math.cos(u * 3.1) * .5, rise = sm(0, .55, q), edge = 1 - this.taper * sm(.22, .5, Math.abs(u)), y = h * k * rise * edge * (.42 + .58 * Math.exp(-q * .42)) * (1 + w * .24) + (Math.sin(q * 4 - t * 9 + x * 1.3) * .1 + Math.sin(q * 11 + x * 7 - t * 15) * .06) * k * rise, lip = Math.exp(-(((q - .5) / .3) ** 2)) * .7 * k * h * .5; p.setXYZ(i, x, y, front - q + lip); const f = clamp(.12 + .75 * Math.exp(-q * .7) * (.55 + .6 * Math.sin(x * 11 + q * 9 - t * 17) * Math.sin(x * 5 - t * 7)) + .25 * w, .02, .9); c.setXYZ(i, .09 + f * .62, .13 + f * .66, .14 + f * .66); }
    p.needsUpdate = c.needsUpdate = true; this.tex.offset.set(Math.sin(t * 3) * .03, -t * 1.9); this.puffs.forEach((s, j) => { const L = .7 + rnd(j) * .5, q = ((t + rnd(j, 1) * L) % L) / L, z = 1.1 + rnd(j, 2) * 1.6; s.position.set((rnd(j, 3) - .5) * wide, h * k * (.25 + q * .75) + rnd(j, 4) * .3, .5 + q * 1.3); s.scale.setScalar(z * (.6 + q)); s.material.opacity = .3 * Math.sin(q * 3.14) * Math.min(1, k * 1.5); }); this.geo.computeVertexNormals();
    this.drops.m.count = Math.round(this.spray * clamp(k, 0, 1)); const D = this.D ||= new THREE.Object3D(); for (i = 0; i < this.drops.m.count; i++) { const L = .5 + rnd(i) * .6, q = ((t + rnd(i, 1) * L) % L) / L, s = (.008 + rnd(i, 2) ** 2 * .022) * (1 - q * .4), vy = 3 + rnd(i, 3) * 4.5; D.position.set((rnd(i, 4) - .5) * wide + (rnd(i, 5) - .5) * q * 1.6, h * k * .6 + vy * q * L - 5.5 * (q * L) ** 2, rnd(i, 6) * .8 + q * L * (1 + rnd(i, 7) * 5)); D.rotation.set(0, rnd(i, 9) * 3, (rnd(i, 8) - .5) * 1.2); D.scale.set(s, s * (2 + Math.abs(vy - 11 * q * L) * .8), s); D.updateMatrix(); this.drops.m.setMatrixAt(i, D.matrix); } this.drops.m.instanceMatrix.needsUpdate = true;
  }
}
/** Shader variants these sets use, for the loading screen to build. */
export const variants = () => { const g = white(new THREE.BoxGeometry(.01, .01, .01)); return [new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true })), new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })), new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide }), 1), new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0 })), new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: draw(4, 4, () => {}), vertexColors: true, side: THREE.DoubleSide }))]; };
