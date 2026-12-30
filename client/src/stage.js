// One chapter's scenery at a time. Everything a chapter builds hangs from a single group, so leaving it frees every buffer it put on the graphics chip.
import * as THREE from 'three';
export const newStage = scene => { const g = new THREE.Group(); g.name = 'stage'; scene.add(g); return g; };
const maps = m => Object.values(m).filter(v => v?.isTexture);
/** M: materials both chapters share. T: baked surfaces; their picture stays in memory but the graphics copy goes, and comes back only if the next chapter uses it. */
export function freeStage(stage, M, T, keep = []) {
  const shared = new Set(Object.values(M)), kept = new Set(keep), geos = new Set(), mats = new Set(), tex = new Set();
  stage.traverse(o => { if (o.geometry) geos.add(o.geometry); for (const m of [o.material].flat()) if (m && !shared.has(m)) mats.add(m); if (o.isLight) { o.shadow?.map?.dispose(); o.dispose?.(); } });
  for (const m of mats) { for (const t of maps(m)) tex.add(t); m.dispose(); }
  for (const v of Object.values(T)) for (const t of v?.isTexture ? [v] : Object.values(v || {})) if (t?.isTexture) tex.add(t);
  geos.forEach(g => g.dispose()); tex.forEach(t => { if (!kept.has(t)) t.dispose(); }); stage.parent?.remove(stage); stage.clear();
}
