// What you see once the last chapter is won: she goes home in 1968, and in 1979 there is nobody to be afraid of.
import * as THREE from 'three';
import { key, cutTo } from './cutscene.js';
import { sm, lerp, part, mine, basic, rnd } from './setkit.js';
import { draw } from './textures.js';
import okaeri from './voice/kaasan.mp3?url';
import nice from './voice/mise.mp3?url';
import asks from './voice/sa3.mp3?url';
const look = (t, x, y, z, tx, ty, tz, fov = 0, roll = 0) => key(t, x, y, z, Math.atan2(-(tx - x), -(tz - z)), Math.atan2(ty - y, Math.hypot(tx - x, tz - z)), fov, roll), A = 8.2, LEN = 20, OX = 24, OZ = 150, JP = '"Noto Sans JP","Yu Gothic",sans-serif', MIN = '"Noto Serif JP","Yu Mincho",serif';
/** end: 'true' or 'cursed'. */
export const closing = end => ({ root, M: own, world, lamp, sfx }) => {
  const S = sfx.o.sound, home = end === 'true', film = { dawn: .6, exit: 1, open: true }; world.setFilm(film); for (const u of [okaeri, nice, asks]) sfx.fetch(u);
  // ---- the cosmetics counter at Kagamiya, open for business ----
  const M = { ...own, paint: mine(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4 })) }, shop = part(M, b => {
    b.box('paint', 0, -.05, 0, 12, .1, 9, { tint: [.62, .56, .46] }); b.box('paint', 0, 3.2, 0, 12, .1, 9, { tint: [.5, .48, .42] }); b.box('paint', 0, 1.6, -3.1, 12, 3.3, .1, { tint: [.62, .50, .40] }); for (const s of [-1, 1]) b.box('paint', s * 5.6, 1.6, 0, .1, 3.3, 9, { tint: [.56, .46, .38] });
    b.box('paint', 0, .5, .1, 4.2, 1.0, .7, { tint: [.80, .74, .62] }); b.box('steel', 0, 1.03, .1, 4.3, .05, .78); b.box('glass', 0, .72, .47, 4.0, .5, .02); for (const x of [-2.1, 2.1]) b.box('paint', x, .55, .1, .1, 1.1, .8, { tint: [.36, .14, .12] });
    for (const x of [-2.4, 0, 2.4]) { b.box('paint', x, 1.6, -2.95, 2.1, 2.4, .1, { tint: [.86, .80, .68] }); for (let r = 0; r < 4; r++) { b.box('steel', x, .75 + r * .52, -2.78, 2.0, .025, .3); for (let i = 0; i < 9; i++) { const h = .1 + rnd(i + x * 9, r) * .16, t = [[.7, .16, .2], [.82, .7, .5], [.9, .86, .84], [.72, .4, .5], [.2, .3, .42]][Math.floor(rnd(i * 3 + x, r + 5) * 5)]; b.geo('paint', new THREE.CylinderGeometry(.03, .038, h, 12), x - .85 + i * .21, .765 + r * .52 + h / 2, -2.76, { tint: t }); } } }
    for (let i = 0; i < 16; i++) { const t = [[.62, .06, .1], [.7, .2, .2], [.5, .05, .16], [.76, .3, .32]][i % 4], x = -1.7 + (i % 8) * .2 + (i > 7 ? 1.9 : 0), z = .22; if (Math.abs(x) < .42) continue; b.geo('steel', new THREE.CylinderGeometry(.012, .012, .05, 12), x, 1.08, z); b.geo('paint', new THREE.CylinderGeometry(.009, .009, .03, 12), x, 1.12, z, { tint: t }); }
    b.geo('steel', new THREE.CylinderGeometry(.1, .12, .02, 24), 1.05, 1.07, .1); b.geo('steel', new THREE.CylinderGeometry(.01, .01, .2, 8), 1.05, 1.16, .1); b.geo('steel', new THREE.TorusGeometry(.15, .012, 8, 36), 1.05, 1.4, .1); b.geo('glass', new THREE.CircleGeometry(.145, 32), 1.05, 1.4, .1);
  }, root); shop.position.set(OX, 0, OZ);
  const plate = (w, h, x, y, z, px, fn, k = 1) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic(new THREE.Color(k, k, k), { map: draw(px, Math.round(px * h / w), fn) })); o.position.set(OX + x, y, OZ + z); root.add(o); return o; };
  plate(3.6, .55, 0, 2.92, -2.86, 1024, (g, w, h) => { g.fillStyle = '#7c1a1c'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4e6c4'; g.textAlign = 'center'; g.font = `900 96px ${MIN}`; g.fillText('鏡屋　化粧品売り場', w / 2, 116); }, .8); plate(.62, .86, -3.9, 1.95, -3.03, 360, (g, w, h) => { g.fillStyle = '#e8e2cc'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f6d78'; g.fillRect(0, 0, w, 190); g.fillStyle = '#f2ead0'; g.textAlign = 'center'; g.font = `800 34px ${JP}`; g.fillText('昭和五十四年', w / 2, 84); g.font = `900 58px ${JP}`; g.fillText('八月', w / 2, 156); g.fillStyle = '#2a2520'; g.font = `700 24px ${JP}`; for (let i = 0; i < 31; i++) g.fillText(String(i + 1), 36 + (i + 3) % 7 * 48, 240 + Math.floor((i + 3) / 7) * 46); }, .7);
  const stick = part(M, b => { b.geo('steel', new THREE.CylinderGeometry(.0125, .0125, .045, 20), 0, 0, 0); b.geo('paint', new THREE.CylinderGeometry(.009, .0095, .028, 20), 0, .035, 0, { tint: [.72, .05, .1] }); }, root); stick.visible = false;
  const L = [lamp({ x: OX + .7, y: 2.7, z: OZ + 1.2, c: 0xfff0d2, i: 0 }), lamp({ x: OX - 1.6, y: 2.5, z: OZ - 1.6, c: 0xffe2b8, i: 0 }), lamp({ x: OX + 1.9, y: 2.4, z: OZ - 1.4, c: 0xffe2b8, i: 0 })], warm = lamp({ x: 24.6, y: 2.0, z: 3.4, c: 0xffcf9a, i: 0 }); let hum = null;
  const cast5 = { girl: { on: true, x: 24, z: 5, yaw: Math.PI, mode: 'wander', y: 0 }, mother: { on: true, x: 24.2, z: 1.7, yaw: 0, mode: 'wander', y: 0 }, clerk: { on: false, x: OX, z: OZ - .55, yaw: 0, mode: 'wander', y: 0 } };
  const K = [look(0, 21.5, 1.6, 5.3, 24.3, 1.2, 2.6, 6), look(3.6, 21.8, 1.4, 4.6, 24.3, 1.25, 2.4, -8), look(6.2, 21.9, 1.38, 3.9, 24.2, 1.25, 2.2, -16), cutTo(look(A - .02, 21.9, 1.38, 3.7, 24.2, 1.28, 2.2, -20)), look(A, OX - 1.9, 1.6, OZ + 3.0, OX, 1.25, OZ - .6, 4), look(A + 4, OX - .2, 1.56, OZ + 1.9, OX, 1.36, OZ - .6, -8), look(15.4, OX + .02, 1.54, OZ + 1.3, OX, 1.42, OZ - .6, -14), look(LEN, OX, 1.53, OZ + 1.1, OX, 1.43, OZ - .6, -20)];
  return {
    home: 1e9, len: LEN, keys: K, cast5, ground: (x, z) => 0 * (x + z),
    mate(i, t, m) { const o = t < A ? [[20.9, 5.0, -1], [26.8, 5.2, .9], [21.4, 6.6, -.7]][i] : [[OX - 1.5, OZ + 1.7, .4], [OX + 1.4, OZ + 1.8, -.4], [OX + 2.2, OZ + 2.2, -.6]][i]; [m.x, m.z, m.yaw] = o || [0, 0, 0]; },
    frame(t, dt, P, her, cut) {
      cut.her = null; const { girl, mother, clerk } = cast5, one = t < A, near = sm(1.2, 4.4, t); girl.on = mother.on = one; clerk.on = !one; if (one) { girl.z = lerp(5.2, 2.62, near); girl.x = lerp(23.9, 24.1, near); girl.mode = t > 3.2 ? 'led' : 'wander'; mother.mode = t > 2.6 ? 'led' : 'wander'; mother.z = 1.62 + sm(3, 4.6, t) * .22; mother.x = 24.15; girl.lean = sm(5, 7, t) * .10; mother.lean = sm(5, 7, t) * .10; }
      else { const s = t - A; clerk.cover = !home && s > 1.2; clerk.mode = home && s > 4.6 ? 'offer' : 'wander'; clerk.yaw = Math.sin(t * .4) * .05; stick.visible = home && s > 5.1; stick.position.set(OX + .02, 1.19 + .01 * Math.sin(t * 1.4), OZ - .13); stick.rotation.set(.25, t * .3, .1); }
      warm.i = one ? 7 : 0; L.forEach((l, i) => { l.i = one ? 0 : [6, 2.6, 2.6][i]; }); shop.visible = !one; film.dawn = one ? .6 : 0;
      P.gait = 0; P.hands = P.body = false; P.light = 0; P.blur = .2; P.dread = !home && t > 14.4 ? .35 : 0; P.glitch = !home && t > 16.6 && t < 16.8 ? .3 : 0; P.eye = 1; P.black = Math.max(1 - sm(.1, .9, t), t < A ? sm(A - .5, A - .04, t) : 1 - sm(A + .1, A + 1.1, t), sm(LEN - 1.2, LEN - .15, t)); if (hum) { hum.at(P.x, P.y, P.z); hum.set(one ? .06 : .025); }
    },
    cues: S.ctx ? [[.02, () => { hum = sfx.loop(S.brown, 'lowpass', 300, 1); }], [1.8, () => sfx.say(okaeri, { x: 24.2, y: 1.4, z: 1.8 }, 2.4, .3)], [A + .4, () => S.coin?.(null)], [14.7, () => sfx.say(home ? nice : asks, { x: OX, y: 1.5, z: OZ - .5 }, 2.4, home ? .15 : .5)], ...(home ? [] : [[16.6, () => S.snip?.({ x: OX, y: 1.4, z: OZ }, .8)]])] : [],
    done() { world.setFilm(null); },
  };
};
