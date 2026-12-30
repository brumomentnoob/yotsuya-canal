// What the walls hide is not drawn. The town is one mesh per material per 16 m block, and a camera frustum alone lets a whole
// district through a bedroom wall, so from where you stand rays are walked over the tile map, and blocks nothing reaches are left out.
import * as THREE from 'three';

// LINTEL: how far above your eyes a doorway ends. From inside a room nothing higher than that can be seen through it.
const RAYS = 288, FAR = 66, OUT = 7, LINTEL = .95, B = new THREE.Box3();
export class Sight {
  /** top(cx, cz): how high that tile stands in absolute metres, or null if you can see through it. inside(cx, cz): has it a ceiling? */
  constructor({ W, H, cell, top, inside }) { Object.assign(this, { W, H, cell, top, inside, low: new Float32Array(W * H), list: [], x: 1e9, z: 0, y: 0, all: true }); }
  /** Collect the still parts of a freshly built stage. Anything that moves or is small enough not to matter is left alone. */
  take(stage) {
    this.list.length = 0; this.x = 1e9; this.all = true; stage.updateMatrixWorld(true);
    stage.traverse(o => { if (!o.isMesh || (o.matrixAutoUpdate && !(o.isInstancedMesh && o.frustumCulled && !o.position.lengthSq()))) return; for (let q = o; q; q = q.parent) if (q !== o && q !== stage && q.matrixAutoUpdate && (q.position.lengthSq() || q.rotation.x || q.rotation.y || q.rotation.z)) return;
      if (o.isInstancedMesh) { o.computeBoundingBox(); B.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); B.copy(o.geometry.boundingBox); } B.applyMatrix4(o.matrixWorld); if (B.isEmpty() || (B.max.x - B.min.x > 44 && B.max.z - B.min.z > 44)) return;
      const c = this.cell, t = v => Math.floor(v / c); this.list.push({ o, c: o.castShadow, b: [B.min.x, B.max.x, B.min.z, B.max.z], m: o.matrixWorld.elements[12] + o.matrixWorld.elements[14] * 3, y: B.max.y, x0: t(B.min.x - .7), x1: t(B.max.x + .7), z0: t(B.min.z - .7), z1: t(B.max.z + .7) }); });
  }
  show() { if (this.all) return; this.all = true; this.x = 1e9; for (const e of this.list) { e.o.layers.set(0); e.o.castShadow = e.c; } }
  /** Call before drawing, with the eye. Does nothing until you have moved a little. */
  look(x, y, z, reach = 99) { // reach: how far the light in your hand throws a shadow worth drawing
    if (!this.all && Math.abs(x - this.x) + Math.abs(z - this.z) < .2 && Math.abs(y - this.y) < .15) return; const { W, H, cell, low } = this; this.x = x; this.y = y; this.z = z; this.all = false; low.fill(1e9);
    const sx = Math.floor(x / cell), sz = Math.floor(z / cell), mark = (cx, cz, v) => { if (cx >= 0 && cz >= 0 && cx < W && cz < H) { const i = cz * W + cx; if (v < low[i]) low[i] = v; } }; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) mark(sx + a, sz + b, -1e9); const home = this.inside(sx, sz);
    for (let r = 0; r < RAYS; r++) {
      const a = r / RAYS * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), ix = dx > 0 ? 1 : -1, iz = dz > 0 ? 1 : -1, tx = Math.abs(cell / dx), tz = Math.abs(cell / dz); let cx = sx, cz = sz, nx = Math.abs(((dx > 0 ? cx + 1 : cx) * cell - x) / dx), nz = Math.abs(((dz > 0 ? cz + 1 : cz) * cell - z) / dz), slope = -1e9, d = 0, under = home, cap = 1e9;
      while (d < FAR) { const e = Math.min(nx, nz); if (nx < nz) { cx += ix; d = nx; nx += tx; } else { cz += iz; d = nz; nz += tz; } void e; if (cx < 0 || cz < 0 || cx >= W || cz >= H) break; mark(cx, cz, slope < -1e8 ? -1e9 : y + slope * Math.max(d, .5));
        const h = this.top(cx, cz); if (h === null) { if (under && !this.inside(cx, cz)) { under = false; cap = LINTEL / Math.max(d, .4); } continue; } if (under) break; const f = Math.min(nx, nz), s = (h - y) / Math.max(f, .5); if (s > slope) slope = s; if (slope > cap) break; }
    }
    for (const e of this.list) { const w = e.o.matrixWorld.elements; if (Math.abs(w[12] + w[14] * 3 - e.m) > .4) e.far = true; /* a train, not a wall */ const x0 = Math.max(0, e.x0), x1 = Math.min(W - 1, e.x1), z0 = Math.max(0, e.z0), z1 = Math.min(H - 1, e.z1); let seen = e.far || x0 > x1 || z0 > z1; for (let cz = z0; cz <= z1 && !seen; cz++) for (let cx = x0; cx <= x1; cx++) if (low[cz * W + cx] < e.y) { seen = true; break; } e.o.layers.set(seen ? 0 : OUT); if (e.c) e.o.castShadow = seen && Math.hypot(Math.max(0, e.b[0] - x, x - e.b[1]), Math.max(0, e.b[2] - z, z - e.b[3])) < reach; }
  }
}
