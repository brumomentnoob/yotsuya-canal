// Collects thousands of little boxes and quads into a few merged meshes (one per material per map chunk).
import * as THREE from 'three';
// Only big shapes throw shadows. Lattices, tile ribs and paper sit against a wall that already does.
const CASTERS = new Set(['cedar', 'beam', 'stone', 'plaster', 'wall', 'board', 'cloth']);
const CHUNK = 16, FACES = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]];
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), v = new THREE.Vector3(), nrm = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

export class Batch {
  constructor() { this.b = new Map(); }
  bin(mat, x, z) {
    const k = `${mat}|${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
    let b = this.b.get(k); if (!b) this.b.set(k, b = { mat, p: [], n: [], u: [], c: [], i: [] });
    return b;
  }
  /** uv: metres per texture repeat. grain:'x'|'y'|'z' lays the texture's long axis along that side. foot: darkens the base. */
  box(mat, x, y, z, sx, sy, sz, { ry = 0, rx = 0, rz = 0, uv = 1.6, c = 1, tint = null, grain = 'y', foot = 1, skip = '' } = {}) {
    const b = this.bin(mat, x, z), s = [sx, sy, sz], g = 'xyz'.indexOf(grain);
    e.set(rx, ry, rz); q.setFromEuler(e); m.compose(v.set(x, y, z), q, one);
    const ou = (x * .37 + z * .61) % 1, ov = (y * .23 + z * .17 + x * .11) % 1;
    for (const [ax, a1, a2, sg] of FACES) {
      if (skip.includes((sg > 0 ? 'XYZ' : 'xyz')[ax])) continue;
      const base = b.p.length / 3, long = a1 === g ? a1 : a2, short = long === a1 ? a2 : a1;
      for (let k = 0; k < 4; k++) {
        const l = [0, 0, 0]; l[ax] = sg * s[ax] / 2;
        l[a1] = ((k === 1 || k === 2) ? .5 : -.5) * s[a1]; l[a2] = (k > 1 ? .5 : -.5) * s[a2];
        v.set(...l).applyMatrix4(m); b.p.push(v.x, v.y, v.z);
        nrm.set(0, 0, 0).setComponent(ax, sg).applyQuaternion(q); b.n.push(nrm.x, nrm.y, nrm.z);
        b.u.push(l[short] / uv + ou, l[long] / uv + ov);
        const f = l[1] < 0 ? c * foot : c; tint ? b.c.push(tint[0] * f, tint[1] * f, tint[2] * f) : b.c.push(f, f, f);
      }
      sg > 0 ? b.i.push(base, base + 1, base + 2, base, base + 2, base + 3) : b.i.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
  /** Four corners, counter-clockwise from the visible side. */
  quad(mat, P, uvs, c = 1) {
    const b = this.bin(mat, P[0][0], P[0][2]), k = b.p.length / 3;
    const A = new THREE.Vector3(...P[0]), n = new THREE.Vector3(...P[1]).sub(A).cross(new THREE.Vector3(...P[2]).sub(A)).normalize();
    P.forEach((p, i) => { b.p.push(...p); b.n.push(n.x, n.y, n.z); b.u.push(...uvs[i]); const t = Array.isArray(c) ? c[i] : c; b.c.push(t, t, t); });
    b.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  geo(mat, g, x, y, z, { ry = 0, rx = 0, rz = 0, s = 1, tint = [1, 1, 1], uv = 1 } = {}) {
    const b = this.bin(mat, x, z), k = b.p.length / 3, P = g.attributes.position, N = g.attributes.normal, V = g.attributes.uv;
    e.set(rx, ry, rz); q.setFromEuler(e); m.compose(v.set(x, y, z), q, one.clone().multiplyScalar(s));
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); b.p.push(v.x, v.y, v.z);
      nrm.fromBufferAttribute(N, i).applyQuaternion(q); b.n.push(nrm.x, nrm.y, nrm.z);
      b.u.push(V.getX(i) * (uv[0] ?? uv), V.getY(i) * (uv[1] ?? uv)); b.c.push(...tint);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(g.index.getX(i) + k); else for (let i = 0; i < P.count; i++) b.i.push(k + i);
  }
  build(M, group) {
    for (const b of this.b.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
      const o = new THREE.Mesh(g, M[b.mat]), flat = ['contact', 'water'].includes(b.mat);
      o.castShadow = CASTERS.has(b.mat); o.receiveShadow = !flat; o.matrixAutoUpdate = false; group.add(o);
    }
  }
}
