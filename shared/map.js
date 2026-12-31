// Which chapter's map is in use. Written by a tool: chapter 1 is in map1.js, chapter 2 in map2.js, and everybody else reads this.
import * as A from './map1.js';
import * as B from './map2.js';
export const CELL = 2;
export let chapter = 0, DOORS, EXIT, FLOOR, FOXES, GRAVES, H, HIDES, HOUSES, MAP, MOUTHS, POSTS, SHRINE, SIGN, SPOTS, START, STONE, TORII, W, WIRES, brush, canStand, centre, findPath, floorY, groundY, isMass, isRoom, lineOfSight, mouthAt, resolve, roofed, rounds, tile, tileAt, walkCells, whereIs, BLOCKS, FIN, FIRES, GATE, HOME, LOOP_Z, NICHES, PILES, POOL, STATIONS, TEMPLES, inTunnel, roofY;
const FAR = { x: -999, z: -999 }, blank = v => typeof v === 'function' ? v : Array.isArray(v) ? [] : v && typeof v === 'object' ? { ...v, ...FAR } : v, only = { SHRINE: blank(A.SHRINE), SIGN: blank(A.SIGN), STONE: blank(A.STONE) };
const TWO = { ...B, ...only };
/** Make chapter n the current map. Costs nothing: both are always ready. */
export function useChapter(n) { n = n === 2 ? 2 : 1; if (n === chapter) return; chapter = n; const c = n === 2 ? TWO : A; ({ DOORS, EXIT, FLOOR, FOXES, GRAVES, H, HIDES, HOUSES, MAP, MOUTHS, POSTS, SHRINE, SIGN, SPOTS, START, STONE, TORII, W, WIRES, brush, canStand, centre, findPath, floorY, groundY, isMass, isRoom, lineOfSight, mouthAt, resolve, roofed, rounds, tile, tileAt, walkCells, whereIs, BLOCKS, FIN, FIRES, GATE, HOME, LOOP_Z, NICHES, PILES, POOL, STATIONS, TEMPLES, inTunnel, roofY } = c); }
useChapter(1);
