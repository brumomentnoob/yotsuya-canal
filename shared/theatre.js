// Chapter three: a burned kabuki theatre, on the last night of its run. South to north: back alley, dressing rooms, stage, house, street.
//   h  passage   o  the house (seats)   k  stage and flower walk   n  cellar passage under the side of the stage   s  steps down to it
//   A B  painted set pieces that rise out of the stage floor by turns
import { walkCells, centre, tile, tileAt, canStand, resolve, setTurn, ALTAR } from './map.js';
export const THEATRE = {
  MAP: [
    '########################',
    '##########XXXX##########',
    '##########XXXX##########',
    '##hhhhhhhhhhhhhhhhhhhh##',
    '##hhhhhhhhhhhhhhhhhhhh##',
    '##d#####d####d###k###d##',
    '##rr#ooooooooooook#rrr##',
    '##rr#ooooooooooook#rrr##',
    '##rrdooo#oooo#oook#rrr##',
    '##rr#ooooooooooookdrrr##',
    '##d###oooooooooook###d##',
    '##rr#ooo#oooo#oook#rrr##',
    '##rrdooooooooooookdrrr##',
    '##rr#ooooooooooook#rrr##',
    '##s#kkkkkkkkkkkkkkkk#s##',
    '##n#kkkkkkkkkkkkkkkk#n##',
    '##n#AAABBBAAABBBAAAB#n##',
    '##n#kkkkkkkkkkkkkkkk#n##',
    '##n#BBAAABBBAAABBBAA#n##',
    '##n#kkkkkkkkkkkkkkkk#n##',
    '##n###d#####d#####d##n##',
    '##s#hhhhhhhhhhhhhhhh#s##',
    '##hhhhhhhhhhhhhhhhhhhh##',
    '###d####d#####d####d####',
    '##rrrr#rrrrr#rrrrr#rrr##',
    '##rrrr#rrrrrdrrrrr#rrr##',
    '##rrrrdrrrrr#rrrrrdrrr##',
    '##rrrr#rrrrr#rrrrr#rrr##',
    '####d######d#######d####',
    '###..................###',
    '####................####',
    '########################',
  ],
  GATE_Z: 6, GATE_X: 24, SEALS_NEEDED: 5, START: { x: 24, z: 60.6 }, WELL: { x: -60, z: -60, r: .1 }, POSTS: [], OFUDA_CELLS: [], BRAZIERS: [], BELL: null, ALTAR: { x: 24, z: 28.7, r: .42 },
  PROPS: [], hide: { gap: 5, max: 13, from: 2, out: 'h' },
};
/** Seconds between two changes of scene, and how long the clappers beat before one. */
export const TURN = { first: 34, every: 40, spread: 12, beat: 5.2, enters: .6 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = v => Math.round(v * 100) / 100;

/** Mixed into Sim; only ever called in chapter three. */
export const theatre = {
  freshStage() { return { turn: 0, next: TURN.first, beat: false }; },
  atCandles(p) { return dist(ALTAR, p) < 2.3; },
  tickStage(dt) {
    const s = this.stage; s.next -= dt; if (!s.beat && s.next < TURN.beat) { s.beat = true; this.emit('clappers', { s: r2(s.next) }); } if (s.next > 0) return;
    s.turn = 1 - s.turn; s.beat = false; s.next = TURN.every + this.rand() * TURN.spread - 8 * this.anger; setTurn(s.turn); this.emit('turn', { n: s.turn });
    for (const p of this.players.values()) if (p.state !== 'taken') { const q = this.clear(p); if (q !== p) { p.x = q.x; p.z = q.z; this.emit('correct', { id: p.id, x: q.x, z: q.z }); } }
    const g = this.ghost, q = this.clear(g); g.x = q.x; g.z = q.z; g.path = []; g.repath = 0;
    const up = this.up().filter(p => p.hide < 0); // the quick change: she goes down with one scene and comes up in the next
    if (g.mode === 'roam' && up.length && this.rand() < TURN.enters) { const who = up[Math.floor(this.rand() * up.length)]; if (this.manifest(who, 8, 19, true)) { Object.assign(g, { mode: 'stalk', timer: 9, target: who.id, notice: 0, lonely: 0 }); this.emit('stalk', { id: who.id, x: g.x, z: g.z }); this.speak('stalk', { wait: 1.1 }); } }
  },
  /** Where a piece of scenery coming up would leave o standing. */
  clear(o) { const [x, z] = resolve(o.x, o.z, .3, this.gateOpen); if (x === o.x && z === o.z) return o; if (canStand(tileAt(x, z), this.gateOpen)) return { x, z }; let b = null; for (const [cx, cz] of walkCells) { const c = centre(cx, cz); if (!b || dist(c, o) < dist(b, o)) b = c; } return b; },
  /** The stage lifts: boards of the stage and the flower walk. */
  lifts(cx, cz) { return tile(cx, cz) === 'k'; },
  stageState() { const s = this.stage; return { tn: s.turn, nx: s.beat ? r2(Math.max(0, s.next)) : -1 }; },
};
