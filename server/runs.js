// Nights that somebody came back from, kept for an hour so that the ranking service can ask how long they took. The time is this server's own.
import { createHash, randomBytes } from 'node:crypto';
const runs = new Map(), key = n => randomBytes(n).toString('base64url');
/** A room has just finished. Everyone who walked out gets a claim of their own. */
export function finished(r, io, game) {
  if (r.sim?.phase !== 'won') return; const home = [...r.members.keys()].filter(id => r.sim.players.get(id)?.state === 'up'); if (!home.length) return;
  const id = key(12), ms = Math.round(r.sim.t * 1000), ch = r.sim.ch || 1, size = Math.max(r.sim.players.size, r.sim.stats?.entered || 0, home.length), claims = []; for (const m of home) { const claim = key(24); claims.push(createHash('sha256').update(claim).digest('hex')); io.to(m).emit('ev', { type: 'run', run: id, claim, ms, ch, size }); }
  runs.set(id, { game, ch, ms, size, claims }); setTimeout(() => runs.delete(id), 3600000).unref();
}
export const runsApi = app => app.get('/api/run/:id', (req, res) => { const r = runs.get(req.params.id); res.setHeader('Cache-Control', 'no-store'); r ? res.json(r) : res.sendStatus(404); });
