// What you see once the last chapter is won: she comes for him, the lights go out to sea, and she goes with them.
import { key, cutTo } from './cutscene.js';
import { sm, clamp, lerp } from './setkit.js';
import { ripple } from './water.js';
import omukae from './voice/omukae.mp3?url';
import held from './voice/ie4.mp3?url';
import thanks from './voice/arigatou5.mp3?url';
import child from './voice/bou.mp3?url';
const WY = -1.15, look = (t, x, y, z, tx, ty, tz, fov = 0, roll = 0) => key(t, x, y, z, Math.atan2(-(tx - x), -(tz - z)), Math.atan2(ty - y, Math.hypot(tx - x, tz - z)), fov, roll), A = 8, B = 15, LEN = 20.6;
/** end: 'true' or 'cursed'. A reel for the same projector that shows the openings. */
export const closing = end => ({ world, lamp, sfx }) => {
  const S = sfx.o.sound, home = end === 'true', film = { boat: { x: 24, z: 1, lit: 1, small: home ? 1 : 0, off: .8 }, dawn: 0, open: true }, wife = { on: false, x: 24, y: -3, z: 8, yaw: 0, mode: 'wander', rx: 0 }, face = lamp({ x: 22.8, y: 1.2, z: 6.6, c: 0xffb070, i: 0 }), cold = lamp({ x: 24, y: 1, z: 8, c: 0x9fc4ff, i: 0 }), tiny = lamp({ x: 24, y: 0, z: -12, c: 0xffb468, i: 0 }); let hum = null, wet = 0;
  world.setFilm(film); for (const u of [omukae, held, thanks, child]) sfx.fetch(u);
  const K = [look(0, 24.3, .75, 7.0, 21.4, 1.45, 9.6, -12), look(2.6, 24.0, .5, 7.3, 21.9, 1.15, 9.6, -16), look(3.8, 23.9, .45, 7.3, 22.2, .85, 9.6, -12), look(5.4, 24.2, .3, 7.0, 23, -.1, 9.6, -8), cutTo(look(A - .02, 24.5, .1, 6.8, 23.1, -1.1, 9.5, -8)),
    look(A, 24.3, -.35, 3.2, 24, -.75, -6, -10), look(A + 3, 24.2, .9, .6, 24, -.7, -12, -4), cutTo(look(B - .02, 24, 2.9, -3.4, 24, -.6, -20, 4)), look(B, 24.8, .55, -6.2, 24, .25, -12.5, -16), look(LEN, 24.4, .8, -7.2, 24, .15, -14, -20)];
  return {
    home: 1e9, len: LEN, keys: K, wife, ground: () => 0,
    mate(i, t, m) { const o = [[21.6, 3.4, .1], [26.6, 3.2, -.1], [20.6, 4.4, 0]][i] || [20, 5, 0]; m.x = o[0]; m.z = o[1]; m.yaw = o[2]; },
    frame(t, dt, P, her, cut) {
      const b = film.boat, one = t < A, two = t >= A && t < B; film.eye = { x: P.x, z: P.z }; film.dawn = t > A - 1 ? (t > B ? .72 : .5) : 0; b.z = one ? 2.4 - t * .1 : home ? 0 - (t - A) * 1.05 : -Math.min(5.4, (t - A) * 1.05); b.off = .8 + Math.sin(t * .4) * .08; if (t >= B) b.z = home ? -16 - (t - B) * .5 : -9.4;
      if (one) { // the edge of the canal, just inside the shore gates
        const go = sm(3.9, 5.1, t), sink = sm(4.5, 6.6, t); her.rx = -.35 * go * (1 - sink) + .1 * sink; her.rz = 0; her.x = lerp(21.35, 22.95, go); her.z = 9.6 - sm(0, 2, t) * .1; her.y = -sink * 3.1; her.yaw = Math.atan2(24 - her.x, 7.2 - her.z) * (1 - go) + Math.PI / 2 * go; her.mode = t < 2.6 ? 'stalk' : 'held'; cut.her = sink < .98 ? her : null;
        const up = sm(1.0, 2.7, t), dn = sm(4.7, 6.9, t); Object.assign(wife, { on: t > .9, x: lerp(23.5, 23.75, go), z: 9.7, y: -3.1 + up * 1.95 - dn * 2.0, yaw: Math.atan2(-1, -.02), mode: t > 3.3 ? 'scare' : 'stalk', rx: 0 }); if (t > 1 && t < 7 && (wet -= dt) < 0) { wet = t > 4 ? .16 : .5; ripple(lerp(23.6, 23, Math.random()), 9.6 + (Math.random() - .5), t > 4 ? 1 : .6); }
      } else { cut.her = null; const s = t - B, turn = sm(2.7, 4.1, s), bow = sm(.7, 1.6, s) * (1 - sm(2.2, 3.0, s)); Object.assign(wife, { on: t >= B, x: 24, y: WY + .06, z: -12.4 - Math.max(0, s - 3.6) * .85, yaw: turn * Math.PI, mode: 'wander', rx: bow * .62 }); }
      face.i = one ? 26 * (1 - .75 * sm(5.6, 7.4, t)) : 0; face.x = 23; face.y = 1.5; face.z = 7.9; cold.i = one ? 13 * sm(.8, 2.4, t) * (1 - sm(5, 6.6, t)) : t >= B ? 3 : 0; cold.x = one ? 24.4 : 25.4; cold.y = one ? .9 : 1.4; cold.z = one ? 8.6 : -10.8; tiny.i = t >= B ? 5 : 0; tiny.x = 23.3; tiny.y = -.35; tiny.z = wife.z + .3; if (t >= B) { b.x = home ? 23.35 : 25.6; b.z = wife.z - (home ? .25 : 1.6); } else b.x = 24; void two;
      P.gait = 0; P.hands = P.body = false; P.light = 0; P.blur = .25; P.dread = one ? .3 : 0; P.glitch = t > 3.8 && t < 4 ? .3 : 0; P.eye = 1; P.black = Math.max(1 - sm(.1, .8, t), ...[A, B].map(c => t < c ? sm(c - .3, c - .04, t) : 1 - sm(c + .05, c + .7, t)), sm(LEN - 1.3, LEN - .15, t)); if (hum) { hum.at(P.x, P.y, P.z); hum.set(one ? .13 : .05); }
    },
    cues: S.ctx ? [[.02, () => { hum = sfx.loop(S.brown, 'lowpass', 260, 1); }], [1.0, () => sfx.say(omukae, { x: 23.6, y: 0, z: 9.4 }, 2.4, .6)], [2.7, () => S.sting(.5)], [3.95, () => sfx.say(held, { x: 22, y: 1.5, z: 9.6 }, 2, .5)], [4.7, () => S.splash({ x: 23, y: -1, z: 9.5 })], [5.6, () => S.splash({ x: 23.4, y: -1, z: 9.5 })], [A + .3, () => S.bell(.6)], [B + .3, () => S.bell(.35)], [B + .8, () => sfx.say(home ? thanks : child, { x: 24, y: .3, z: -10 }, 2.6, .7)]] : [],
    done() { world.setFilm(null); }, clamp,
  };
};
