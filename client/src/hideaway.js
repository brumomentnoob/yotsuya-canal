// Wardrobes, tubs and lockers from outside; and from inside, a few slits to look through.
import * as THREE from 'three';
import { floorY } from '../../shared/map.js';
export const EYE = { closet: 1.45, tub: 1.02, locker: 1.5 }, FACE = .37; // eye height, and how far the front stands from the middle

/** Add every hiding place to the world batch. frame: a wall's own coordinate frame. */
export function buildHides(B, frame, HIDES) {
  for (const h of HIDES) {
    const F = frame(h.x, h.z, h.dx, h.dz), y0 = floorY(h.x, h.z), b = (m, a, y, o, w, H, d, opt) => F.box(B, m, a, y0 + y, o, w, H, d, opt);
    if (h.kind === 'closet') { // two slatted doors in a dark frame
      for (const s of [-1, 1]) { b('dry', s * .43, .98, -.02, .05, 1.96, .64, { c: .5 }); b('dry', s * .22, .4, .31, .4, .74, .03, { c: .72 }); b('dry', s * .22, 1.84, .31, .4, .16, .03, { grain: 'x', c: .6 }); for (const e of [.03, .4]) b('dry', s * e, .98, .32, .05, 1.88, .035, { c: .55 }); b('iron', s * .06, 1.02, .345, .025, .1, .02, { c: .8 }); for (let i = 0; i < 17; i++) b('dry', s * .215, .8 + i * .058, .312, .33, .04, .02, { grain: 'x', rx: .45, c: .7 }); }
      b('dry', 0, 1.98, -.01, .94, .06, .7, { grain: 'x', c: .6 }); b('dry', 0, .03, -.01, .94, .07, .7, { grain: 'x', c: .4 }); b('dry', 0, 1.05, .24, .84, 1.8, .01, { c: .04 });
    } else if (h.kind === 'locker') { // grey-green steel, dented, with a louvre at the top
      const t = [.33, .42, .37], n = [.26, .34, .3]; b('iron', 0, .96, -.02, .78, 1.84, .64, { tint: t, uv: 2 }); for (const s of [-1, 1]) { b('iron', s * .19, .94, .315, .365, 1.76, .02, { tint: [.38, .48, .42], uv: 1.7 }); for (let i = 0; i < 7; i++) { b('black', s * .19, 1.38 + i * .045, .327, .24, .022, .004); b('iron', s * .19, 1.398 + i * .045, .334, .25, .008, .02, { tint: n, rx: .6 }); } b('steel', s * .045, .98, .335, .02, .13, .025); b('iron', s * .19, .2, .33, .28, .14, .006, { tint: n }); }
      b('iron', 0, 1.9, -.01, .82, .05, .69, { tint: n }); b('black', 0, .025, -.02, .74, .06, .58);
    } else { // a brewer's tub on its base, lid pushed a little askew
      const cyl = (m, y, r0, r1, H, opt) => { const [x, , z] = F.at(0, 0, 0); B.geo(m, new THREE.CylinderGeometry(r0, r1, H, 22, 1), x, y0 + y, z, { uv: [5, 1], ...opt }); };
      cyl('cedar', .56, .39, .35, 1.02, { tint: [.72, .68, .62] }); for (const y of [.2, .52, .9]) { const [x, , z] = F.at(0, 0, 0); B.geo('cloth', new THREE.TorusGeometry(.372 + y * .018, .017, 6, 26), x, y0 + y, z, { rx: Math.PI / 2, tint: [.3, .24, .12] }); }
      cyl('dry', 1.09, .36, .36, .04, { tint: [.02, .02, .02] }); cyl('cedar', 1.17, .43, .42, .055, { rz: .03, rx: .035, tint: [.6, .56, .5] }); b('dry', 0, 1.22, 0, .7, .05, .09, { grain: 'x', c: .5 }); for (const s of [-.2, .2]) b('dry', s, .035, 0, .09, .07, .74, { grain: 'z', c: .4 });
    }
  }
}

/** The inside. One set of boards for each kind, moved to wherever you are. */
export function makePeek(scene) {
  const root = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0x1a130d, roughness: .85, side: THREE.DoubleSide }), steel = new THREE.MeshStandardMaterial({ color: 0x20302a, roughness: .5, metalness: .5, side: THREE.DoubleSide }), kinds = {}; root.visible = false; scene.add(root);
  for (const [kind, half] of [['closet', .15], ['locker', .115], ['tub', .046]]) {
    const g = new THREE.Group(), m = kind === 'locker' ? steel : mat, box = (x, y, z, w, h, d, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); }, D = .17, S = .34; // camera sits at the origin and looks along -z
    box(0, half + .5, -D, 1.2, 1, .012); box(0, -half - .5, -D, 1.2, 1, .012); for (const s of [-1, 1]) { box(s * S, 0, 0, .012, 2, .8); if (kind !== 'tub') box(s * (S - .03), 0, -D, .07, 2, .02); } box(0, 0, .3, 1.2, 2, .012); box(0, .5, 0, 1.2, .012, .8);
    if (kind === 'closet') for (const y of [-.1, -.035, .035, .1]) box(0, y, -D, .7, .012, .012, .5); if (kind === 'locker') for (const y of [-.078, -.028, .028, .078]) box(0, y, -D, .7, .01, .01, .4);
    g.visible = false; root.add(g); kinds[kind] = g;
  }
  return { root, show(h, cam) { root.visible = !!h; for (const k in kinds) kinds[k].visible = !!h && h.kind === k; if (h) { root.position.copy(cam); root.rotation.y = Math.atan2(-h.dx, -h.dz); } } };
}
/** Where your eyes are when you are in h. */
export const eyeOf = (h, out) => out.set(h.x + h.dx * FACE, floorY(h.x, h.z) + EYE[h.kind], h.z + h.dz * FACE);
