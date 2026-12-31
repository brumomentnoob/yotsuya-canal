// The opening of chapter 2, filmed in the place itself: two or three shots, a voice, and then your own eyes.
import * as THREE from 'three';
import { key, cutTo } from './cutscene.js';
import { variants, sm, clamp, basic } from './setkit.js';
import { floorY } from '../../shared/map.js';
import { VOICE } from './twovoice.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function reelTwo({ root, world, from: F, lamp, sfx }) {
  const S = sfx.o.sound, L = world.look, shots = L.shots(F), aim = (s, was) => { const [x, h, z, tx, ty, tz, fov = 0] = s, gy = floorY(x, z), dx = tx - x, dz = tz - z, y = Math.atan2(-dx, -dz); return [x, gy + h, z, was === undefined ? y : was + wrap(y - was), Math.atan2(floorY(tx, tz) + ty - gy - h, Math.hypot(dx, dz)), fov]; }, K = [], END = 14.4, voices = [];
  for (const s of shots) { const a = aim(s.a), b = aim(s.b, a[3]); K.push(key(s.t0, ...a), cutTo(key(s.t1 - .02, ...b))); }
  const y1 = floorY(F.x, F.z) + 1.55; K.push(key(END, F.x, y1 - .5, F.z, -.55, -.35, 4), key(15.4, F.x, y1, F.z, -.42, .05, 0), key(16.7, F.x, y1, F.z, .34, .02, 0), key(17.6, F.x, y1, F.z, .02, 0, 0), key(18, F.x, y1, F.z, 0, 0, 0));
  for (let i = 0; i < L.say.length; i += 2) { const u = VOICE[L.say[i]]; if (u) { sfx.fetch(u); voices.push([L.say[i + 1], () => sfx.say(u, L.sayAt || null, 1.9, .5)]); } }
  const lights = shots.map(s => s.lamp ? lamp({ x: s.lamp[0], y: s.lamp[1], z: s.lamp[2], c: s.lamp[3] || 0xffa860, i: 0, own: true }) : null), hold = lamp({ x: F.x, y: y1 + .5, z: F.z - 1.5, c: 0xffb271, i: 0 }), dot = new THREE.Mesh(new THREE.SphereGeometry(.001, 4, 3), basic(0)); root.add(dot); let hum = null; const cuts = shots.map(s => s.t1);
  return {
    home: END, keys: K,
    mate(i, t, m) { const o = [[-1.1, .5, -.2], [1.1, .6, .2], [0, 1.2, 0]][i] || [0, 1, 0]; m.x = F.x + o[0]; m.z = F.z + o[1]; m.yaw = o[2]; },
    frame(t, dt, P, her, cut) {
      const i = shots.findIndex(s => t >= s.t0 && t < s.t1), s = shots[i], f = .82 + .18 * Math.sin(t * 11) * Math.sin(t * 7.3); lights.forEach((l, k) => { if (l) l.i = k === i ? (s.power || 9) * f * (s.out && t > s.out ? 0 : 1) : 0; }); hold.i = t > END ? 3 * f : 0;
      if (s?.her) { const h = s.her, u = sm(h.at ?? s.t0, s.t1, t); her.rx = her.rz = 0; her.x = h.x + ((h.to2?.[0] ?? h.x) - h.x) * u; her.z = h.z + ((h.to2?.[1] ?? h.z) - h.z) * u; her.y = floorY(her.x, her.z) + (h.y || 0); const face = Math.atan2(h.to[0] - her.x, h.to[1] - her.z); her.yaw = face + (h.turn ? h.turn * (1 - sm(h.at, h.at + 1.1, t)) : 0); her.mode = h.at && t > h.at ? h.mode : 'patrol'; cut.her = her; L.actor?.(t, s, world, her); }
      L.scene?.(t, dt, world, P); P.gait = 0; P.hands = P.body = t > END; P.light = t > END ? clamp((t - END) / .5, 0, 1) : 0; P.black = cuts.reduce((m, c) => Math.max(m, t < c ? sm(c - .16, c - .03, t) : 1 - sm(c + .05, c + .34, t)), t < .7 ? 1 - sm(.1, .7, t) : 0); P.blur = .3; P.dread = s?.her ? .4 : t > END ? .2 * (1 - clamp((t - 16.5) / 1.5, 0, 1)) : .1; P.glitch = s?.her && t > s.t1 - .3 && t < s.t1 - .08 ? .2 : 0; P.eye = t > END && t < END + .5 ? .3 + 1.4 * (t - END) : 1; if (hum) { hum.at(P.x, P.y, P.z); hum.set(t < END ? .12 : .05); }
    },
    cues: S.ctx ? [[.02, () => { hum = sfx.loop(S.brown, 'lowpass', 170, 1.3); }], [.4, () => S.bell(.35)], ...voices, ...shots.filter(s => s.her).flatMap(s => [[(s.her.at ?? s.t0) + .1, () => S.ragged({ x: s.her.x, y: 1.6, z: s.her.z })], [s.t1 - .35, () => S.sting(.7)]]), ...(L.cues?.(S, sfx) || []), [END + .1, () => S.flame(null, true, true)]] : [],
    done() { L.unscene?.(world); },
  };
}
export const samplesTwo = () => variants();
