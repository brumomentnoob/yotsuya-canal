// The forest from above, where it looks like water; a path that is not where it was; four foxes; and one tree too many.
import { reelTwo } from './tworeel.js';
import * as THREE from 'three';
import { draw } from './textures.js';
import { U } from './materials.js';
import { key, cutTo } from './cutscene.js';
import { clamp, sm, rnd, mine, basic, flock, white, variants } from './setkit.js';
import { groundY, SHRINE, FOXES } from '../../shared/map.js';
import michiUrl from './voice/michi.mp3?url';
import toriUrl from './voice/tori.mp3?url';

const OX = 28, OZ = 230, PATH = 4.7, SWAP = 7.05, FOX = 8.6, FACE = 10.8, TREES = 12.7, HOME = 15.2;
function lost({ root, world, from: F, low, lamp, sfx }) {
  const S = sfx.o.sound, A = S.ctx; sfx.fetch(michiUrl); sfx.fetch(toriUrl); root.position.set(OX, 0, OZ);
  // ---- from above ----
  const crown = (() => { const g = new THREE.SphereGeometry(1, low ? 14 : 20, low ? 10 : 14), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .2 * Math.sin(x * 6 + z * 4) * Math.sin(z * 7 + y * 5) + .14 * Math.sin(x * 15 + y * 9) * Math.sin(z * 16 + x * 6); p.setXYZ(i, x * k, y * k * .85, z * k); const q = Math.max(0, y) * .75 + .16 + .3 * Math.sin(x * 15 + y * 9) * Math.sin(z * 16 + x * 6); c.set([.13 * q, .25 * q, .15 * q], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g; })(), leaf = mine(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, color: 0xffffff })), NX = low ? 22 : 34, NZ = low ? 20 : 30, N = NX * NZ;
  const sea = flock(root, crown, leaf, N, (i, D, t) => { const a = i % NX, b = i / NX | 0, x = (a - NX / 2 + (b % 2) * .5 + (rnd(i) - .5) * .7) * 2.1, z = 12 - b * 2 + (rnd(i, 1) - .5) * 1.2, w = Math.sin(x * .16 + t * .8) * Math.sin(z * .2 - t * .55) * .55 + Math.sin(x * .07 - z * .05 + t * .35) * .5; D.position.set(x, 1.2 + w + rnd(i, 2) * .9, z); D.rotation.y = rnd(i, 3) * 6; D.scale.set(.95 + rnd(i, 4) * .5, 1.3 + rnd(i, 5) * 1.1, .95 + rnd(i, 4) * .5); });
  const fuji = (() => { const s = new THREE.Shape(), L = [[-34, 0], [-22, 2.6], [-13, 6.4], [-7, 11], [-3.1, 15.4], [-1.9, 16.2], [-.8, 15.9], [.5, 16.3], [1.8, 15.9], [2.7, 15.2], [6.6, 10.8], [13, 6], [23, 2.4], [36, 0]]; s.moveTo(...L[0]); for (const p of L.slice(1)) s.lineTo(...p); s.lineTo(36, -6); s.lineTo(-34, -6); return new THREE.Mesh(new THREE.ShapeGeometry(s), basic(0x0a1016, { fog: false })); })(); fuji.position.set(5, 2.2, -43); fuji.renderOrder = -5; root.add(fuji); const rim = new THREE.Mesh(new THREE.PlaneGeometry(260, 26), mine(new THREE.MeshBasicMaterial({ map: draw(8, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#000'); q.addColorStop(.75, '#1a2a30'); q.addColorStop(1, '#2c4147'); g.fillStyle = q; g.fillRect(0, 0, w, h); }), fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); rim.position.set(0, 12, -46); rim.renderOrder = -6; root.add(rim);
  const moon = lamp({ x: OX - 6, y: 13, z: OZ - 4, c: 0xa9c8d8, i: 0 }), moon2 = lamp({ x: OX + 9, y: 12, z: OZ - 14, c: 0xa9c8d8, i: 0 });
  // ---- the rest is the real place ----
  const g = (x, z) => groundY(x, z), f0 = FOXES[0], fx = f0.x + Math.sin(f0.ry) * 1.0, fz = f0.z + Math.cos(f0.ry) * 1.0, blue = lamp({ x: SHRINE.x, y: g(SHRINE.x, SHRINE.z) + 2, z: SHRINE.z + 2.4, c: 0x7fb0d8, i: 0 }), warm = lamp({ x: 0, y: 0, z: 0, c: 0xffb070, i: 0 }), back = lamp({ x: 33.6, y: g(36, 33) + 2.9, z: 32, c: 0x9fc4c0, i: 0 });
  const at = (t, x, y, z, yaw, pitch, fov = 0, roll = 0) => key(t, OX + x, y, OZ + z, yaw, pitch, fov, roll), E = (t, x, z, yaw, pitch, fov = 0, h = 1.55) => key(t, x, g(x, z) + h, z, yaw, pitch, fov), to = (x, z, p) => Math.atan2(-(p.x - x), -(p.z - z)), OLD = { x: 36.5, z: 32.6 }; let hum = null;
  return {
    home: 17,
    keys: [at(0, -1.5, 8.6, 13, -.08, -.1, -6), at(2.4, 0, 7.4, 6, -.1, -.13, -8), cutTo(at(PATH - .02, 1.2, 5.4, -1, -.13, -.06, -10)),
      E(PATH, 29, 64.6, .02, -.04, 2), E(5.7, 28.9, 62.4, .05, 0, 0), E(6.15, 28.9, 61.9, 1.3, .02, 0), E(6.6, 28.9, 61.8, 3.05, -.02, -2), cutTo(E(SWAP - .02, 28.9, 61.8, 3.12, 0, -4)), E(SWAP, 44.4, 31, 1.62, .0, -4), E(7.6, 44.3, 31, 1.9, .02, 0), cutTo(E(FOX - .02, 44, 31.2, 1.1, .05, 0)),
      E(FOX, 28.3, 38.2, .03, -.0, 0, 1.25), cutTo(E(FACE - .02, 28.1, 35.2, .02, .01, -12, 1.2)), E(FACE, fx + .35, fz + .35, to(fx + .35, fz + .35, f0), .06, -24, 1.28), cutTo(E(TREES - .02, fx + .1, fz + .1, to(fx + .1, fz + .1, f0), .08, -30, 1.29)),
      E(TREES, 32.4, 36.6, to(32.4, 36.6, OLD) + .16, .05, -4), E(13.9, 32.5, 36.4, to(32.5, 36.4, OLD) + .05, .09, -10), cutTo(E(HOME - .02, 32.6, 36.2, to(32.6, 36.2, OLD), .12, -26)),
      E(HOME, 28.6, 77.4, .05, .0, 4), E(16.2, 28.2, 75.9, -.08, .02, 0), E(17.2, F.x, F.z, .02, 0, 0), E(18, F.x, F.z, 0, 0, 0)],
    ground: (x, z, t) => t < PATH ? 0 : sfx.o.floor(x, z),
    mate(i, t, m) { if (t < HOME) { m.x = OX + 200 + i; m.z = OZ; m.yaw = 0; } else { const o = [[26.8, 75.6, -.2], [29.4, 76.2, .2], [27, 77, -.1]][i]; m.x = o[0]; m.z = o[1]; m.yaw = o[2]; } },
    frame(t, dt, P, her, cut) {
      const set = t < PATH, foxes = t >= FOX && t < TREES, trees = t >= TREES && t < HOME; root.visible = set; if (set) sea.go(t); moon.i = set ? 46 : 0; moon2.i = set ? 40 : 0;
      const q = sm(12.95, 13.35, t) * (1 - sm(15.9, 16.6, t)); U.uHush.value = q; S.quiet = t > 13 && t < 16.1; blue.i = foxes ? 5 : 0; world.fox.wake(t > FACE + 1.1 && t < TREES ? sm(FACE + 1.1, FACE + 1.5, t) : 0); if (foxes && t > FACE) { warm.x = P.x + .4; warm.y = P.y + .25; warm.z = P.z + .3; warm.i = 2.6; } else if (t >= PATH && t < FOX) { warm.i = 0; } else warm.i = trees ? 0 : 0;
      her.rx = her.rz = 0; if (trees) { back.i = 34; her.x = OLD.x; her.z = OLD.z; her.y = g(OLD.x, OLD.z) + .1; const k = sm(14.15, 14.75, t); her.yaw = to(OLD.x, OLD.z, P) + Math.PI + 2.5 * (1 - k); her.mode = 'cower'; cut.her = her; } else back.i = 0;
      const cuts = [PATH, FOX, FACE, TREES, HOME]; P.gait = (t > PATH + .1 && t < 6.1) || (t > HOME + .1 && t < 17.1) ? 1 : 0; P.hands = P.body = (t > PATH && t < FOX) || t > HOME; P.light = P.hands ? 1 : 0; P.flash = 0; P.black = cuts.reduce((m, c) => Math.max(m, t < c ? sm(c - .13, c - .03, t) : 1 - sm(c + .04, c + .3, t)), t < .6 ? 1 - sm(.1, .6, t) : 0); P.blur = set ? .1 : .3; P.trail = 0; P.dread = trees ? .15 + .35 * sm(14.1, 14.8, t) : t > SWAP && t < FOX ? .2 : t >= HOME ? .16 * (1 - clamp((t - 16.5) / 1.5, 0, 1)) : .04; P.glitch = Math.abs(t - SWAP) < .09 ? .3 : t > HOME - .3 && t < HOME - .1 ? .16 : 0; P.eye = 1; if (hum) { hum.at(P.x, 4, P.z - 3); hum.set(set ? .22 : trees ? .02 : .05); } void dt;
    },
    cues: A ? [[.02, () => { hum = sfx.loop(S.brown, 'lowpass', 420, .8); }], [SWAP - .02, () => S.fizz(null)], [7.25, () => sfx.say(michiUrl, null, 1, .2)], [FACE + 1.15, () => S.yelp({ x: 24, y: 2, z: 22 }, .6)], [13.0, () => S.stir(null, .5)], [13.35, () => sfx.say(toriUrl, null, 1, .2)], [14.2, () => S.creak({ x: OLD.x, y: 2, z: OLD.z }, 1.2, .5)], [14.75, () => S.sting(.6)], [16.15, () => S.dawn()]] : [],
    done() { U.uHush.value = 0; S.quiet = false; world.fox.wake(0); },
  };
}
export const REELS = { 1: lost, 2: reelTwo }, samples = () => { const w = variants(), g = white(new THREE.BoxGeometry(.01, .01, .01)); return [...w, new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 1), new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0, fog: false })), new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: draw(4, 4, () => {}), fog: false, transparent: true }))]; };
