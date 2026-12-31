// The river, and who is on the road; a woman who has sat by a fire for sixteen years; who answered her; and you, wading ashore.
import { reelTwo } from './tworeel.js';
import * as THREE from 'three';
import { key, cutTo } from './cutscene.js';
import { clamp, sm, white, variants } from './setkit.js';
import { groundY, MOTHER, SHRINE } from '../../shared/map.js';
import okaeriUrl from './voice/okaeri.mp3?url';
import maeUrl from './voice/mae.mp3?url';
import kazoeUrl from './voice/kazoe.mp3?url';

const FIRE = 5.0, FACE = 9.1, HER = 12.5, HOME = 15.5;
function called({ world, from: F, lamp, sfx }) {
  const S = sfx.o.sound, A = S.ctx, W = world.people; for (const u of [okaeriUrl, maeUrl, kazoeUrl]) sfx.fetch(u); W.pass(28, 58, 0); W.film(0, 28, 60);
  const g = (x, z) => groundY(x, z), my = g(MOTHER.x, MOTHER.z), to = (x, z, X, Z) => Math.atan2(-(X - x), -(Z - z)), E = (t, x, y, z, yaw, pitch, fov = 0, roll = 0) => key(t, x, g(x, z) + y, z, yaw, pitch, fov, roll), SX = 28.7, SZ = 22.9;
  const moon = lamp({ x: 30, y: 7, z: 64, c: 0xa9c8d8, i: 0 }), back = lamp({ x: 26.4, y: g(26, 25) + 2.7, z: 25.2, c: 0x9cc6d6, i: 0 }), face = lamp({ x: SX - .7, y: my + 1.7, z: SZ - 1.7, c: 0xffb478, i: 0 }); let hum = null;
  return {
    home: 17,
    keys: [E(0, 25.6, .62, 71.6, -.34, .02, -8), E(2.6, 26.6, .8, 69.2, -.20, .03, -10), cutTo(E(FIRE - .02, 27.4, 1.15, 66.4, -.09, .05, -12)),
      E(FIRE, 32.0, 1.5, 23.6, to(32, 23.6, 28, 18.6), -.12, -4), E(7.2, 31.0, 1.25, 21.4, to(31, 21.4, 28, 18.6), -.16, -8), cutTo(E(FACE - .02, 30.3, 1.05, 19.4, to(30.3, 19.4, 27.9, 18.8), -.13, -12)),
      E(FACE, 27.42, .60, 18.25, to(27.42, 18.25, 28.16, 19.5), .16, -18), E(11.2, 27.50, .62, 18.36, to(27.5, 18.36, 28.22, 19.8), .19, -21), cutTo(E(HER - .02, 27.53, .63, 18.40, to(27.53, 18.4, 28.36, 20.6), .24, -24)),
      E(HER, SX - .30, 1.42, SZ - 2.25, to(SX - .3, SZ - 2.25, SX, SZ), -.10, -10), E(14.0, SX - .20, 1.46, SZ - 1.75, to(SX - .2, SZ - 1.75, SX, SZ), -.10, -16), cutTo(E(HOME - .02, SX - .08, 1.48, SZ - 1.0, to(SX - .08, SZ - 1.0, SX, SZ), -.10, -22)),
      E(HOME, 28.5, 1.5, 70.2, .05, -.02, 4), E(16.6, 28.1, 1.55, 67.4, -.04, .02, 0), E(17.3, F.x, 1.55, F.z + .1, .0, 0, 0), E(18, F.x, 1.55, F.z, 0, 0, 0)],
    ground: null, mate(i, t, m) { if (t < HOME) { m.x = 228 + i; m.z = 200; m.yaw = 0; } else { const o = [[26.9, 68.4, -.2], [29.8, 69, .2], [27.2, 70, -.1]][i]; m.x = o[0]; m.z = o[1]; m.yaw = o[2]; } },
    frame(t, dt, P, her, cut) {
      const river = t < FIRE, ours = t >= FIRE && t < FACE, close = t >= FACE && t < HER, she = t >= HER && t < HOME, home = t >= HOME; W.film(river ? (t < .5 ? 1 : 2) : home ? 1 : 0, P.x, P.z); if (home && t > 16.6) W.film(0, P.x, P.z);
      moon.i = river ? 16 : home ? 9 : 0; back.i = close ? 9 + 7 * sm(10.6, 11.6, t) : she ? 15 : 0; face.x = close ? 27.4 : SX - .7; face.z = close ? 18.6 : SZ - 1.5; face.y = my + (close ? .75 : 1.7); face.i = she ? 2 + 13 * sm(13.3, 14.4, t) : close ? 2.6 : 0; if (close) W.say(t > 9.3 && t < 11.7 ? .2 : 0); W.turnHead(close ? .35 * sm(10.4, 11.8, t) : 0);
      her.rx = her.rz = 0; if (close || she) { her.x = SX; her.z = SZ; her.y = g(SX, SZ); her.mode = 'cower'; her.yaw = she ? Math.PI * (1 - .97 * 0) * sm(13.1, 14.6, t) * -1 + .1 : .12; if (she && t > 14.4) her.mode = 'look'; cut.her = her; }
      const cuts = [FIRE, FACE, HER, HOME]; P.gait = home && t < 17.2 ? 1 : 0; P.hands = P.body = home; P.light = home ? 1 : 0; P.flash = 0; P.black = cuts.reduce((m, c) => Math.max(m, t < c ? sm(c - .14, c - .03, t) : 1 - sm(c + .04, c + .32, t)), t < .7 ? 1 - sm(.1, .7, t) : 0); P.blur = close ? .5 : .2; P.trail = 0; P.dread = she ? .12 + .4 * sm(13.6, 14.8, t) : close ? .12 : home ? .16 * (1 - clamp((t - 16.5) / 1.5, 0, 1)) : .04; P.glitch = t > HOME - .3 && t < HOME - .1 ? .16 : 0; P.eye = 1; if (hum) { hum.at(P.x, 2, P.z + 2); hum.set(river || home ? .34 : .06); } void dt; void SHRINE;
    },
    cues: A ? [[.02, () => { hum = sfx.loop(S.brown, 'bandpass', 520, .7); }], [.5, () => S.suzu({ x: 28, y: 1, z: 62 }, .8)], [2.0, () => S.suzu({ x: 26, y: 1, z: 58 }, .7)], [3.4, () => S.suzu({ x: 30, y: 1, z: 55 }, .6)], [5.1, () => sfx.say(kazoeUrl, { x: MOTHER.x, y: my + .9, z: MOTHER.z }, 3.2, .4)], [9.4, () => sfx.say(okaeriUrl, null, 1.1, .2)], [11.5, () => S.scrape({ x: SX, y: 1, z: SZ }, .5, 1)], [13.0, () => sfx.say(maeUrl, null, 1.05, .25)], [13.4, () => S.croak({ x: SX, y: 1.4, z: SZ }, 14)], [14.7, () => S.sting(.7)], [15.6, () => S.slosh(null, true, .8)], [16.2, () => S.slosh(null, true, .7)], [16.8, () => S.slosh(null, true, .4)]] : [],
    done() { W.film(null); W.turnHead(0); },
  };
}
export const REELS = { 1: called, 2: reelTwo }, samples = () => { const w = variants(), g = white(new THREE.BoxGeometry(.01, .01, .01)); return [...w, new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 1)]; };
