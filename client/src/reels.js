// Ten places on a mat, nine plates; a well, from the inside; and the gate you should not have come in by.
import { reelTwo } from './tworeel.js';
import * as THREE from 'three';
import { draw } from './textures.js';
import { key, cutTo } from './cutscene.js';
import { clamp, sm, rnd, part, mine, basic, flock, white, variants } from './setkit.js';
import { wholePlate, partOf } from './props.js';
import { groundY, WELL } from '../../shared/map.js';
import { COUNTS, tarinaiUrl } from './voices.js';

const OX = 28, OZ = 220, FIRST = .75, EACH = .78, LACK = 8.5, DOWN = 9.75, YARD = 11.7, GATE_IN = 14.6, X = i => -1.89 + i * .42;
function nine({ root, M, T, world, from: F, lamp, sfx }) {
  const S = sfx.o.sound, A = S.ctx, now = () => A.currentTime, K = world.okiku; for (const u of [...COUNTS, tarinaiUrl]) sfx.fetch(u); root.position.set(OX, 0, OZ);
  // ---- the room where the plates were counted ----
  part(M, b => {
    for (let i = -3; i < 4; i++) for (let j = -2; j < 3; j++) b.box('tatami', i * .92, -.03, j * 1.84, .9, .06, 1.82, { uv: 1, c: .55 }); for (let i = -4; i < 4; i++) b.box('dry', i * .92 + .46, .004, 0, .03, .008, 9, { tint: [.08, .1, .08] });
    b.box('cloth', 0, .012, .02, 4.5, .02, .62, { tint: [.32, .08, .08], grain: 'x' }); b.box('dry', 0, 2.55, 0, 7, .06, 7, { c: .3 }); for (let i = -3; i < 4; i++) b.box('dry', i * .95, 2.45, 0, .08, .1, 7, { grain: 'z', c: .4 });
    for (let i = -4; i < 4; i++) { b.box('paper', i * .92 + .46, 1.1, -2.3, .9, 1.9, .02, { uv: 1.9, c: .45 }); for (const q of [-.44, -.22, 0, .22, .44]) b.box('dry', i * .92 + .46 + q, 1.1, -2.28, q % .44 ? .014 : .04, 1.9, .03, { c: .5 }); for (let y = .3; y < 2.1; y += .27) b.box('dry', i * .92 + .46, y, -2.28, .9, .014, .03, { grain: 'x', c: .5 }); } b.box('beam', 0, 2.12, -2.28, 7.4, .12, .1, { grain: 'x', c: .6 }); b.box('wall', 0, 2.35, -2.32, 7.4, .4, .05, { c: .5 }); b.box('wall', 0, 1.2, 2.6, 8, 2.6, .05, { c: .4 }); for (const s of [-1, 1]) b.box('paper', s * 3.4, 1.1, 0, .03, 2.2, 5, { uv: 2, c: .4 });
    for (const s of [-1, 1]) { b.geo('black', new THREE.CylinderGeometry(.1, .13, .03, 18), s * 2.45, .015, -.35); b.geo('black', new THREE.CylinderGeometry(.012, .012, .62, 8), s * 2.45, .33, -.35); b.geo('black', new THREE.CylinderGeometry(.05, .03, .03, 14), s * 2.45, .64, -.35); b.geo('bone', new THREE.CylinderGeometry(.014, .016, .12, 10), s * 2.45, .71, -.35); }
  }, root);
  const plates = Array.from({ length: 9 }, (_, i) => { const p = wholePlate(); p.position.set(X(i), .03, .03); p.rotation.y = rnd(i) * .5; p.scale.setScalar(1.05); root.add(p); return p; }), ring = new THREE.Mesh(new THREE.RingGeometry(.075, .165, 40).rotateX(-Math.PI / 2), mine(new THREE.MeshStandardMaterial({ color: 0x3a0d0c, roughness: 1 }))); ring.position.set(X(9), .0245, .03); root.add(ring); // where one stood long enough to leave a mark
  const flames = [-1, 1].map(s => { const f = new THREE.Mesh(new THREE.SphereGeometry(.016, 10, 10).scale(1, 2.3, 1), basic(0xffc070)); f.position.set(s * 2.45, .8, -.35); root.add(f); return f; }), L = [-1, 1].map(s => lamp({ x: OX + s * 2.3, y: .95, z: OZ - .2, c: 0xff9a4a, i: 3 })), over = lamp({ x: OX, y: 1.5, z: OZ + 1, c: 0xffb070, i: 1.2 });
  // ---- the rest is the real place ----
  const g = (x, z) => groundY(x, z), wy = g(WELL.x, WELL.z), bits = [0, 1, 2, 3].map(k => { const p = partOf(T, k); p.scale.setScalar(1.1); root.add(p); p.visible = false; return p; }), drops = flock(root, new THREE.SphereGeometry(.012, 5, 4), basic(0x8fb0c0), 60, (i, D, t) => { const q = t - 11.1; if (q < 0 || q > .7) return false; const a = rnd(i) * 6.28, v = .4 + rnd(i, 1) * 1.1; D.position.set(WELL.x - OX + Math.cos(a) * v * q * .6, wy - 1.95 + (2.2 + rnd(i, 2) * 2) * q - 4.9 * q * q, WELL.z - OZ + Math.sin(a) * v * q * .6); });
  const rim = lamp({ x: WELL.x + .2, y: wy + 1.9, z: WELL.z - .3, c: 0xffa050, i: 0 }), cold = lamp({ x: WELL.x, y: wy + .7, z: WELL.z, c: 0x7fb4d8, i: 0 }), moon = lamp({ x: WELL.x - 2.6, y: wy + 3, z: WELL.z + 3.6, c: 0x9fb6d6, i: 0 }), door = lamp({ x: 28, y: g(28, 62) + 2.6, z: 60.8, c: 0x9fb6d6, i: 0 }); let hum = null;
  const at = (t, x, y, z, yaw, pitch, fov = 0, roll = 0) => key(t, OX + x, y, OZ + z, yaw, pitch, fov, roll), E = (t, x, z, yaw, pitch, fov = 0, h = 1.55) => key(t, x, g(x, z) + h, z, yaw, pitch, fov), to = (x, z, p) => Math.atan2(-(p.x - x), -(p.z - z)), a9 = FIRST + EACH * 8;
  return {
    home: 16.6,
    keys: [at(0, X(0) - .1, .62, 1.0, -.05, -.42, -16), at(FIRST, X(0) + .05, .56, .92, -.02, -.4, -18), at(a9, X(8), .56, .92, .04, -.4, -18), at(LACK - .1, X(9) - .05, .5, .74, .02, -.52, -22), at(LACK + .35, X(9) - .12, .62, .98, .12, -.02, -20), cutTo(at(DOWN - .02, X(9) - .14, .68, .86, .14, .12, -27)),
      key(DOWN, WELL.x + .1, wy - 1.75, WELL.z + .15, 0, 1.4, -8, 0), cutTo(key(YARD - .02, WELL.x + .05, wy - 1.85, WELL.z + .1, .5, 1.45, 4, .2)),
      E(YARD, 25, 46.6, to(25, 46.6, WELL), -.02, -4, 1.2), cutTo(E(GATE_IN - .02, 26.2, 43.2, to(26.2, 43.2, WELL), .04, -16, 1.3)),
      E(GATE_IN, 28.2, 66.6, .1, .02, 4), E(15.6, 28.1, 65.2, -.12, .03, 2), E(16.6, 28.05, 64.1, .06, .02, 0), E(17.3, F.x, F.z, .02, 0, 0), E(18, F.x, F.z, 0, 0, 0)],
    ground: (x, z, t) => t < DOWN ? 0 : sfx.o.floor(x, z),
    mate(i, t, m) { if (t < GATE_IN) { m.x = OX + 200 + i; m.z = OZ; m.yaw = 0; } else { const o = [[26.6, 64.6, -.2], [29.6, 65, .2], [27, 65.8, -.1]][i]; m.x = o[0]; m.z = o[1]; m.yaw = o[2]; } },
    frame(t, dt, P, her, cut) {
      const set = t < DOWN, well = t >= DOWN && t < YARD, yard = t >= YARD && t < GATE_IN, f = .8 + .2 * Math.sin(t * 11) * Math.sin(t * 7.3); for (const p of root.children) if (p !== drops.m && !bits.includes(p)) p.visible = set; drops.go(t);
      // she goes along the row on her knees, and does not look up until there is nothing left to count
      const i = clamp((t - FIRST) / EACH, 0, 8.4), step = Math.floor(i) + sm(.62, 1, i % 1), fall = t > LACK ? 1 - .9 * sm(LACK + .6, LACK + .75, t) : 1; for (const l of L) l.i = set ? 3.4 * f * fall : 0; over.i = set ? 1.5 * f * fall : 0; over.x = OX + X(step); for (const q of flames) q.scale.setScalar(f * fall); K.root.visible = set || (yard && t > 12.5);
      if (set) { K.root.position.set(OX + X(Math.min(9, step)), -.62, OZ - .42 + .08 * sm(LACK, LACK + 1, t)); K.root.rotation.set(.16, 0, 0, 'YXZ'); K.face(t > LACK - .1 ? .55 - .75 * sm(LACK, LACK + .5, t) : .55); K.update(dt || .016, t, .45 + .25 * Math.sin(clamp(i % 1, 0, 1) * Math.PI), t > LACK && t < LACK + 1 ? .9 : t > FIRST && t < LACK && (t - FIRST) % EACH < .42 ? .75 : 0); const k = Math.round(step); plates.forEach((p, n) => { p.position.y = .03 + (n === k && t > FIRST ? .018 * Math.max(0, Math.sin((i % 1) * 3.14)) : 0); }); }
      // from the bottom, looking up
      her.rx = her.rz = 0; if (well) { her.x = WELL.x - .1; her.z = WELL.z - .86; her.y = wy + .28; her.yaw = 0; her.mode = 'look'; cut.her = her; rim.i = 9 * f; cold.i = .7; const q = t - 10.35; bits.forEach((p, n) => { p.visible = q > 0 && q < .8; p.position.set(WELL.x - OX + (n % 2 - .5) * .35, wy + 1 - 4.6 * q * q - n * .12, WELL.z - OZ + (n > 1 ? .2 : -.2)); p.rotation.set(q * 7 + n, n * 2, q * 5); }); } else { rim.i = 0; for (const p of bits) p.visible = false; }
      if (yard) { const u = sm(12.5, 14.4, t); K.root.position.set(WELL.x, wy - 1.35 + u * 1.55, WELL.z); K.root.rotation.set(0, Math.atan2(P.x - WELL.x, P.z - WELL.z), 0, 'YXZ'); K.face(.5 - .5 * u); K.update(dt || .016, t, 0); cold.i = 2 + u * 11; cold.y = wy + .7 + u * 1.2; moon.i = 6; } else if (!well) cold.i = moon.i = 0; door.i = t >= GATE_IN ? 5 : 0; if (t >= GATE_IN) K.root.visible = false;
      P.gait = t > GATE_IN + .1 && t < 17.1 ? 1 : 0; P.hands = P.body = t > GATE_IN; P.light = t > GATE_IN ? 1 : 0; P.flash = 0; P.black = [DOWN, YARD, GATE_IN].reduce((m, c) => Math.max(m, t < c ? sm(c - .14, c - .03, t) : 1 - sm(c + .05, c + .32, t)), t < .5 ? 1 - sm(.1, .5, t) : 0); P.blur = .3; P.trail = well ? .3 : 0; P.drown = t > 11.15 && t < YARD ? sm(11.15, 11.4, t) * .8 : 0; P.dread = t > LACK && t < DOWN ? .45 : well ? .35 : yard ? .3 : t >= GATE_IN ? .2 * (1 - clamp((t - 16.5) / 1.5, 0, 1)) : .06; P.glitch = t > DOWN - .3 && t < DOWN - .08 ? .2 : 0; P.eye = 1; if (hum) { hum.at(P.x, 1, P.z); hum.set(set ? .1 : well ? .22 : .05); }
    },
    cues: A ? [[.02, () => { hum = sfx.loop(S.brown, 'lowpass', 180, 1.4); }], ...COUNTS.map((u, n) => [FIRST + EACH * n, () => { sfx.say(u, { x: OX + X(n), y: .9, z: OZ - .4 }, 2.1, .2); if (n) S.china({ x: OX + X(n), y: .1, z: OZ }, .5); }]), [LACK, () => sfx.say(tarinaiUrl, null, 1.5, .25)], [LACK + .5, () => S.sting(.7)], [LACK + .68, () => S.flame(null, false, true)], [DOWN + .15, () => S.scrape({ x: WELL.x, y: wy + 1, z: WELL.z - 1.5 }, .7, .8)], [10.4, () => S.china({ x: WELL.x, y: wy, z: WELL.z }, 1.4)], [11.1, () => S.splash(null, .9)], [YARD + .5, () => S.bell(.5)], [12.6, () => S.ragged({ x: WELL.x, y: wy + 1, z: WELL.z })], [14.2, () => S.sting(.6)],
      [GATE_IN + .35, () => { const b = sfx.bus({ x: 28, y: 2, z: 68 }, 1.8, 1), t = now(); S.tone(b, 74, t, .9, 1, { to: 34 }); S.noise(b, t, .12, .8, { f: 420, Q: .6 }); for (let k = 0; k < 7; k++) S.tone(b, 1500 + rnd(k) * 1200, t + .3 + k * .06, .05, .18); }], [16.2, () => sfx.say(COUNTS[0], { x: WELL.x, y: 1, z: WELL.z }, 4, .7)]] : [],
    done() { K.root.visible = false; K.root.rotation.set(0, 0, 0); },
  };
}
export const REELS = { 1: nine, 2: reelTwo }, samples = M => { const w = variants(), g = white(new THREE.BoxGeometry(.01, .01, .01)); return [...w, new THREE.InstancedMesh(new THREE.SphereGeometry(.01, 5, 4), new THREE.MeshBasicMaterial({ color: 0 }), 1), new THREE.Mesh(new THREE.BoxGeometry(.01, .01, .01), new THREE.MeshStandardMaterial({ color: 0x3a0d0c, roughness: 1 })), new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: draw(4, 4, () => {}) })), new THREE.Mesh(g, M.tatami)]; };
