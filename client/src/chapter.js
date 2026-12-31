// Which chapter this page is for. It is settled before anything else is loaded, so the map never changes under anybody's feet; to change chapters the page is opened again.
import { useChapter } from '../../shared/map.js';
const KEY = 'ok.ch', Q = new URLSearchParams(location.search); let n = Number(Q.get('ch')); const read = () => { try { return Number(localStorage.getItem(KEY)); } catch { return 1; } };
if (n !== 1 && n !== 2) n = read() === 2 ? 2 : 1; export const chapter = n; const keep = v => { try { localStorage.setItem(KEY, v); } catch { /* private mode */ } }; keep(n); useChapter(n);
/** Open the other chapter. more: what else the new page should know. */
export function goTo(ch, more = '') { keep(ch); location.href = `${location.pathname}?ch=${ch}${more}`; }
/** Somebody sent you to a room that is playing the other chapter. */
export const following = Q.get('go') === '1' && Q.get('room'), alone = Q.get('go') === 'solo';
