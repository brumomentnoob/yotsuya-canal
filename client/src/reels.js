// Up the road on foot, past the sign, and the way back closing.
import { key } from './cutscene.js';
import { groundY, SIGN, TORII_Z, GATE_X } from '../../shared/map.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), SHUT = 9.35;
function mountainRoad({ world, from: F, sfx, lamp }) {
  // one bulb still burns over the sign, and something is behind him
  const bulb = lamp({ x: SIGN.x + .9, y: groundY(SIGN.x, SIGN.z) + 2.5, z: SIGN.z + 1.5, c: 0xffc98a, i: 5 }), back = lamp({ x: 27.2, y: groundY(27, 83.4) + 2.3, z: 83.3, c: 0xb4c8e2, i: 0 }), road = lamp({ x: 26.6, y: groundY(26, 87) + 2.6, z: 87, c: 0x9fb6d6, i: 5 });
  const S = sfx.o.sound, A = S.ctx, now = () => A.currentTime, bound = world.bound, E = (t, x, z, yaw, pitch, fov = 0, h = 1.55) => key(t, x, groundY(x, z) + h, z, yaw, pitch, fov), to = (x, z) => Math.atan2(-(SIGN.x - x), -(SIGN.z - z));
  return {
    home: 11.6,
    keys: [E(0, 26.6, 94.6, .1, -.16), E(1.6, 26.3, 91.6, -.12, -.1), E(3.2, 25.9, 88.6, .16, -.06), E(4.4, 25.5, 84.2, .22, 0, -2), E(5.4, 24.9, 82.0, to(24.9, 82) - .06, .0, -8), E(6.8, 24.6, 81.75, to(24.6, 81.75), -.02, -20), E(7.7, 25.5, 80.9, .1, -.08, -4), E(8.7, 26, 79.9, 0, -.06, 0), E(9.4, 26, 79.6, .1, -.04, 3), E(9.95, 26, 79.0, Math.PI * .98, -.02, 7), E(11.3, 26, 78.8, Math.PI, .02, -3), E(12.6, 26 + (F.x - 26) * .5, 78.2, Math.PI * .97, .05, -9), E(14.2, F.x, F.z, .5, .0, 0), E(16, F.x, F.z, 0, 0, 0)],
    mate(i, t, m, P) { const o = [[-.8, -2.1], [.85, -3.2], [-.2, 1.9]][i], z = Math.min(93.5, Math.max(78.2 + i * .5, P.z + o[1])); m.x = 26 + clamp(P.x - 26 + o[0], -1.4, 1.4); m.z = z; m.yaw = t > 9.7 ? Math.PI : .05; },
    frame(t, dt, P, her, cut) {
      P.gait = t < 9.6 || t > 12.8 && t < 14.2 ? 1 : 0; P.light = 1; P.blur = .3; const k = clamp((t - SHUT) / .38, 0, 1), after = t - SHUT - .38; bound.visible = true; bound.position.y = 3.4 * (1 - k * k) + (k >= 1 ? .09 * Math.abs(Math.sin(after * 17)) * Math.exp(-after * 5) : 0); bound.rotation.x = k >= 1 ? .05 * Math.sin(after * 13) * Math.exp(-after * 3) : 0; if (t < 1) bound.position.y = 3.4;
      const j = k >= 1 && !cut.o.calm() ? Math.exp(-after * 4) : 0; P.roll += Math.sin(t * 41) * .012 * j; P.y += Math.sin(t * 37) * .014 * j; P.dread = t > SHUT ? .32 * (1 - clamp((t - 14) / 2, 0, 1)) : 0;
      if (t > 11.7 && t < 13.5) { her.x = 25.8; her.z = 84.3; her.y = groundY(25.8, 84.3); her.yaw = Math.PI; her.mode = 'look'; back.i = 26; if (t > 12.9 && Math.sin(t * 46) > .1) back.i = 0; else cut.her = her; } else back.i = 0; bulb.i = 5 * (Math.sin(t * 13) * Math.sin(t * 7.3) > .8 ? .3 : 1) * (t > SHUT ? 0 : 1); road.i = t > SHUT + .4 ? 0 : 5; void dt;
    },
    cues: A ? [
      [.4, () => S.bell(.16, { x: 24, y: 9, z: 52 })], [5.6, () => S.ragged({ x: 20, y: 1.6, z: 74 })], [6.6, () => S.scrape({ x: 22, y: .5, z: 70 }, .9, .5)], [SHUT - .5, () => { const b = sfx.bus({ x: GATE_X, y: 4, z: TORII_Z }, 1.8, .5), t = now(); for (let i = 0; i < 8; i++) S.noise(b, t + i * .06, .05, .5, { f: 500 + i * 40, Q: 8 }); }],
      [SHUT + .38, () => { S.chop({ x: GATE_X, y: .6, z: TORII_Z }); const b = sfx.bus({ x: GATE_X, y: 1, z: TORII_Z }, 2.4, 1), t = now(); S.tone(b, 70, t, .6, 1, { to: 30 }); for (const d of [.16, .3, .39]) S.tone(b, 120, t + d, .1, .5, { to: 60 }); S.noise(b, t, .5, .7, { f: 420, to: 150, Q: .6 }); }], [9.9, () => S.gasp?.(null)],
      [11.7, () => S.grunt({ x: 25.75, y: 1.6, z: 84 }, .8)], [12.9, () => S.static?.(.3)], [13.4, () => S.scrape({ x: 28, y: .5, z: 60 }, 1.4, .8)],
    ] : [],
    done() { bound.position.y = 0; bound.rotation.x = 0; bound.visible = true; },
  };
}
export const REELS = { 1: mountainRoad };
export const samples = () => [];
