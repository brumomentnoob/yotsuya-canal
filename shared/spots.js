const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Pick places against walls: well apart, clear of anything already standing there, and never blocking the way past. */
export function chooseHides({ cells: walkCells, centre, ok, wall, kind, avoid, gap, max, off = .66, r = .34 }) {
  const out = []; const mixed = [...walkCells].sort(([a, b], [c, d]) => (a * 37 + b * 91) % 101 - (c * 37 + d * 91) % 101); // spread over the whole map, the same way on every machine
  for (const pass of [0, 1]) for (const [cx, cz] of pass ? mixed : walkCells) {
    if (out.length >= max || !ok(cx, cz, pass)) continue; const c = centre(cx, cz);
    for (const [a, b] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { if (!wall(cx + a, cz + b)) continue; const h = { x: c.x + a * off, z: c.z + b * off, dx: -a, dz: -b, r, kind: kind(cx, cz) }; if (out.some(q => dist(q, h) < gap) || avoid.some(q => dist(q, h) < (q.d || 1.2))) continue; out.push(h); break; }
  } return out;
}
