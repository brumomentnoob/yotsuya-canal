// Every word on the screen in English or Japanese. The game writes English; this watches the page and, in Japanese, says the same thing in Japanese. One switch, kept with the ranking's.
import { WORDS, SHAPES } from './words.js';
const KEY = 'hj.lang', get = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { try { return localStorage.getItem(KEY); } catch { return null; } } };
const first = () => { const g = get(); return g === 'ja' || g === 'en' ? g : (navigator.language || '').toLowerCase().startsWith('ja') ? 'ja' : 'en'; };
let lang = first(); const told = new Set(), src = new WeakMap(), out = new WeakMap(), ATTR = ['placeholder', 'aria-label', 'title', 'alt', 'data-t'], JA = /[\u3040-\u30ff\u4e00-\u9fff]/;
export const missing = new Set();
/** One string, in the language chosen. "日本語|English" is a line somebody speaks: heard in Japanese, with English under it if you need it. */
export function tr(s) {
  if (!s) return s; const cutAt = s.indexOf('|'); if (cutAt > 0 && JA.test(s.slice(0, cutAt))) return lang === 'ja' ? s.slice(0, cutAt) : `${s.slice(0, cutAt)}  ${s.slice(cutAt + 1)}`; if (lang !== 'ja') return s; const a = s.match(/^\s*/)[0], z = s.match(/\s*$/)[0], k = s.trim(); if (!k || !/[A-Za-z]/.test(k)) return s;
  const w = WORDS[k]; if (w !== undefined) return a + w + z; for (const [re, f] of SHAPES) { const m = k.match(re); if (m) return a + f(...m.slice(1).map(q => q === undefined ? q : WORDS[q] ?? q)) + z; } if (!/^[\w.:/?=-]+$/.test(k)) missing.add(k); return s;
}
export const language = () => lang;
const skip = n => { for (let e = n.nodeType === 1 ? n : n.parentElement; e; e = e.parentElement) if (e.dataset?.own !== undefined || e.tagName === 'SCRIPT' || e.tagName === 'STYLE') return true; return false; };
function text(n) { if (out.get(n) === n.data) return; if (skip(n)) return; src.set(n, n.data); put(n); }
function put(n) { const v = tr(src.get(n)); out.set(n, v); if (n.data !== v) n.data = v; }
function attrs(e) { for (const a of ATTR) { if (!e.hasAttribute?.(a)) continue; const k = '_' + a, now = e.getAttribute(a); if (e[k + 'o'] !== now) e[k] = now; const v = tr(e[k]); e[k + 'o'] = v; if (v !== now) e.setAttribute(a, v); } }
function walk(root) { if (root.nodeType === 3) return text(root); if (root.nodeType !== 1 || skip(root)) return; attrs(root); const w = document.createTreeWalker(root, 5); for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? text(n) : skip(n) || attrs(n); }
const title = document.title;
function all() { document.documentElement.lang = lang; document.title = tr(title); const w = document.createTreeWalker(document.body, 5); for (let n = w.nextNode(); n; n = w.nextNode()) if (!skip(n)) n.nodeType === 3 ? (src.has(n) ? put(n) : text(n)) : attrs(n); for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === lang); for (const f of told) f(lang); }
export function onLanguage(f) { told.add(f); }
export function setLanguage(l) { if (l !== 'ja' && l !== 'en' || l === lang) return; lang = l; try { localStorage.setItem(KEY, l); } catch { /* private browsing */ } all(); }
/** Start watching. Called once, before anything is written on the page by the game. */
export function speak() {
  new MutationObserver(l => { for (const m of l) if (m.type === 'characterData') text(m.target); else if (m.type === 'attributes') skip(m.target) || attrs(m.target); else for (const n of m.addedNodes) walk(n); }).observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTR });
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-lang]'); if (b) setLanguage(b.dataset.lang); setTimeout(() => { const g = get(); if (g !== lang && (g === 'ja' || g === 'en')) { lang = g; all(); } }, 0); }, true); all();
}
