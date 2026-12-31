// What ties the chapters together for whoever plays them: the things carried home, and the way on to the next one.
import { STORY } from '../../shared/story.js';
import { both, pick } from '../../shared/say.js';
export const LAST = 5;
/** store: { get, set }. The shelf remembers, on this device only, what came home in a true ending. */
export const kept = store => new Set(store.get('kept', []));
export function keep(store, ch) { const k = kept(store); k.add(ch); store.set('kept', [...k]); }
export function shelf(store) {
  const k = [...kept(store)].filter(c => STORY[c]).sort(), names = k.map(c => pick(STORY[c].relic.name)).join(pick(both(', ', '、')));
  for (const f of document.querySelectorAll('.chap')) { let o = f.querySelector('.shelf'); if (!o) { o = document.createElement('p'); o.className = 'shelf'; f.append(o); } o.textContent = k.length ? pick(both(`Carried home, ${k.length} of ${LAST}: ${names}`, `持ち帰った品 ${k.length}／${LAST}：${names}`)) : pick(both('One story in five parts. Each chapter hides one thing to carry home.', '五章でひとつの物語。どの章にも、持ち帰るべき品がひとつ隠れている。')); }
}
/** The words on the button that goes on to the next chapter, or null when there is none to offer. */
export const onward = (e, ch) => e.type === 'won' && ch < LAST ? pick(e.end === 'true' ? both(`Follow it to Chapter ${ch + 1}`, `第${'一二三四五'[ch]}章へ、辿っていく`) : both(`Go on to Chapter ${ch + 1}`, `第${'一二三四五'[ch]}章へ進む`)) : null;
