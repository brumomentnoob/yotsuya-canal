// Words that exist in English and Japanese. The choice is shared with the ranking and the map site.
const get = () => { try { const v = localStorage.getItem('hj.lang'); return v === 'ja' || v === '"ja"' ? 'ja' : v ? 'en' : null; } catch { return null; } };
export const isJa = () => (get() || ((typeof navigator !== 'undefined' && navigator.language) || '').toLowerCase().slice(0, 2)) === 'ja';
export const both = (en, ja) => ({ en, ja, two: true });
export const pick = v => v?.two ? (isJa() ? v.ja : v.en) : v;
/** The same thing, but every pair in it answers in the language chosen at the moment it is read. */
export function live(o) { if (!o || typeof o !== 'object') return o; if (Array.isArray(o)) return Object.defineProperties([], Object.fromEntries([...o.map((v, i) => [i, { enumerable: true, get: v?.two ? () => pick(v) : (w => () => w)(live(v)) }]), ['length', { value: o.length }]])); const q = {}; for (const [k, v] of Object.entries(o)) v?.two ? Object.defineProperty(q, k, { enumerable: true, get: () => pick(v) }) : q[k] = live(v); return q; }
