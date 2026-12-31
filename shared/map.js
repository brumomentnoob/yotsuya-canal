// Which chapter's map is in use. Written by a tool: chapter 1 is in map1.js, chapter 2 in map2.js, and everybody else reads this.
import * as A from './map1.js';
import * as B from './map2.js';
export const CELL = 2;
export let chapter = 0, DOORS, FLOOR, GATE_X, GRAVES, H, HIDES, HOME, HOUSES, LOOP_Z, MAP, PILES, PILLARS, POOL, POSTS, SIGN, SPOTS, START, TORII_Z, W, WELL, brush, canStand, centre, findPath, floorY, groundY, isMass, isRoom, lineOfSight, resolve, tile, tileAt, walkCells, BLOCKS, EXIT, FIN, FIRES, FOXES, GATE, MOUTHS, NICHES, STATIONS, TEMPLES, TORII, WIRES, inTunnel, mouthAt, roofY, roofed, rounds, whereIs;
const FAR = { x: -999, z: -999 }, blank = v => typeof v === 'function' ? v : Array.isArray(v) ? [] : v && typeof v === 'object' ? { ...v, ...FAR } : v, only = { GATE_X: blank(A.GATE_X), PILLARS: blank(A.PILLARS), SIGN: blank(A.SIGN), TORII_Z: blank(A.TORII_Z), WELL: blank(A.WELL) };
const TWO = { ...B, ...only };
/** Make chapter n the current map. Costs nothing: both are always ready. */
export function useChapter(n) { n = n === 2 ? 2 : 1; if (n === chapter) return; chapter = n; const c = n === 2 ? TWO : A; ({ DOORS, FLOOR, GATE_X, GRAVES, H, HIDES, HOME, HOUSES, LOOP_Z, MAP, PILES, PILLARS, POOL, POSTS, SIGN, SPOTS, START, TORII_Z, W, WELL, brush, canStand, centre, findPath, floorY, groundY, isMass, isRoom, lineOfSight, resolve, tile, tileAt, walkCells, BLOCKS, EXIT, FIN, FIRES, FOXES, GATE, MOUTHS, NICHES, STATIONS, TEMPLES, TORII, WIRES, inTunnel, mouthAt, roofY, roofed, rounds, whereIs } = c); }
useChapter(1);
