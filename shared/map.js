// Which chapter's map is in use. Written by a tool: chapter 1 is in map1.js, chapter 2 in map2.js, and everybody else reads this.
import * as A from './map1.js';
import * as B from './map2.js';
export const CELL = 2;
export let chapter = 0, DOORS, FLOOR, GATE, GRAVES, H, HIDES, HOME, HOUSES, LOOP_Z, MAP, PLUM, POOL, POSTS, SIGN, SPOTS, START, W, WELL, WIRES, brush, canStand, centre, findPath, floorY, groundY, inTunnel, isMass, isRoom, lineOfSight, resolve, roofed, rounds, tile, tileAt, walkCells, whereIs, BLOCKS, EXIT, FIN, FIRES, FOXES, MOUTHS, NICHES, PILES, STATIONS, TEMPLES, TORII, mouthAt, roofY;
const FAR = { x: -999, z: -999 }, blank = v => typeof v === 'function' ? v : Array.isArray(v) ? [] : v && typeof v === 'object' ? { ...v, ...FAR } : v, only = { PLUM: blank(A.PLUM), SIGN: blank(A.SIGN), WELL: blank(A.WELL) };
const TWO = { ...B, ...only };
/** Make chapter n the current map. Costs nothing: both are always ready. */
export function useChapter(n) { n = n === 2 ? 2 : 1; if (n === chapter) return; chapter = n; const c = n === 2 ? TWO : A; ({ DOORS, FLOOR, GATE, GRAVES, H, HIDES, HOME, HOUSES, LOOP_Z, MAP, PLUM, POOL, POSTS, SIGN, SPOTS, START, W, WELL, WIRES, brush, canStand, centre, findPath, floorY, groundY, inTunnel, isMass, isRoom, lineOfSight, resolve, roofed, rounds, tile, tileAt, walkCells, whereIs, BLOCKS, EXIT, FIN, FIRES, FOXES, MOUTHS, NICHES, PILES, STATIONS, TEMPLES, TORII, mouthAt, roofY } = c); }
useChapter(1);
