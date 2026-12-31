// Which chapter's map is in use. Written by a tool: chapter 1 is in map1.js, chapter 2 in map2.js, and everybody else reads this.
import * as A from './map1.js';
import * as B from './map2.js';
export const CELL = 2;
export let chapter = 0, CAR, DOORS, FLOOR, GRAVES, H, HIDES, HOME, HOUSES, LAW, LOOP_Z, MAP, NICHES, PHONE, PILLARS, POOL, POSTS, SIGN, SPOTS, START, TUNNEL, W, WELL, WIRES, brush, canStand, centre, findPath, floorY, groundY, inTunnel, isMass, isRoom, lineOfSight, resolve, rounds, tile, tileAt, walkCells, whereIs, BLOCKS, EXIT, FIN, FIRES, FOXES, GATE, MOUTHS, PILES, STATIONS, TEMPLES, TORII, mouthAt, roofY, roofed;
const FAR = { x: -999, z: -999 }, blank = v => typeof v === 'function' ? v : Array.isArray(v) ? [] : v && typeof v === 'object' ? { ...v, ...FAR } : v, only = { CAR: blank(A.CAR), LAW: blank(A.LAW), PHONE: blank(A.PHONE), PILLARS: blank(A.PILLARS), SIGN: blank(A.SIGN), TUNNEL: blank(A.TUNNEL), WELL: blank(A.WELL) };
const TWO = { ...B, ...only };
/** Make chapter n the current map. Costs nothing: both are always ready. */
export function useChapter(n) { n = n === 2 ? 2 : 1; if (n === chapter) return; chapter = n; const c = n === 2 ? TWO : A; ({ CAR, DOORS, FLOOR, GRAVES, H, HIDES, HOME, HOUSES, LAW, LOOP_Z, MAP, NICHES, PHONE, PILLARS, POOL, POSTS, SIGN, SPOTS, START, TUNNEL, W, WELL, WIRES, brush, canStand, centre, findPath, floorY, groundY, inTunnel, isMass, isRoom, lineOfSight, resolve, rounds, tile, tileAt, walkCells, whereIs, BLOCKS, EXIT, FIN, FIRES, FOXES, GATE, MOUTHS, PILES, STATIONS, TEMPLES, TORII, mouthAt, roofY, roofed } = c); }
useChapter(1);
