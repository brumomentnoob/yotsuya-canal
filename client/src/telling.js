// The story as you see it: the opening over the first shots, small notes that never stop you walking, and what the record says afterwards.
import { STORY } from '../../shared/story.js';
import { INTRO } from '../../shared/tale.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
export class Telling {
  /** act: how to ask the rules for something. */
  constructor(act) {
    this.act = act; this.left = 0; this.on = false; this.noteT = 0; this.voted = false;
    const b = this.box = el('div'); b.id = 'opening'; b.hidden = true; this.kanji = el('p', 'k'); this.kanji.lang = 'ja'; this.place = el('p', 'where'); this.lines = el('div', 'lines'); this.skip = el('button', '', 'Skip intro'); this.skip.id = 'skip'; this.wait = el('p', 'wait'); b.append(this.kanji, this.place, this.lines, this.skip, this.wait); document.body.append(b);
    const n = this.note = el('aside'); n.id = 'note'; n.setAttribute('aria-live', 'polite'); this.from = el('p', 'from'); this.text = el('p', 'text'); n.append(this.from, this.text); document.body.append(n);
    const go = e => { e.preventDefault(); e.stopPropagation(); this.vote(); }; this.skip.addEventListener('click', go); this.skip.addEventListener('touchend', go);
    addEventListener('keydown', e => { if ((this.on || this.last) && ['Enter', 'Space', 'Escape'].includes(e.code)) { e.preventDefault(); this.vote(); } }, true);
  }
  /** What is said over the last film. done: what a skip does. */
  closing(end, done) { const L = this.story.outro?.[end] || this.story.outro?.cursed || []; this.last = { t: 0, L, done }; this.voted = false; this.skip.disabled = false; this.skip.textContent = 'Skip'; this.wait.textContent = ''; this.kanji.textContent = '終'; this.place.textContent = ''; this.write(L); this.box.hidden = false; document.body.classList.add('opening'); }
  shut() { if (!this.last) return; this.last = null; this.skip.textContent = 'Skip intro'; this.box.hidden = true; document.body.classList.remove('opening', 'titled'); }
  write(L) { this.lines.textContent = ''; for (const [, , t] of L) { const [a, b] = t.split('|'), p = el('p', b ? 'two' : ''); if (b) { const j = el('span', 'ja', a); j.lang = 'ja'; p.append(j, b); } else p.textContent = a; this.lines.append(p); } }
  vote() { if (this.last) return this.last.done(); if (!this.on || this.voted) return; this.voted = true; this.skip.disabled = true; this.act('skip'); }
  begin(ch, left) { this.story = STORY[ch] || STORY[1]; this.hush(); this.voted = false; this.skip.disabled = false; this.wait.textContent = ''; if (!(left > 0)) return this.end(); this.left = left; this.on = true; this.kanji.textContent = this.story.kanji; this.place.textContent = this.story.place; this.lines.textContent = ''; for (const [, , t] of this.story.intro) { const [a, b] = t.split('|'), p = el('p', b ? 'two' : ''); if (b) { const j = el('span', 'ja', a); j.lang = 'ja'; p.append(j, b); } else p.textContent = a; this.lines.append(p); } this.box.hidden = false; document.body.classList.add('opening'); }
  end() { const was = this.on; this.on = false; this.left = 0; this.box.hidden = true; document.body.classList.remove('opening', 'titled'); if (was) this.onEnd?.(); }
  hush() { this.noteT = 0; this.note.classList.remove('on'); }
  /** 0: somewhere else, looking on. 1: through your own eyes. -1: the night has begun. */
  get shot() { return !this.on ? -1 : this.left > INTRO * .3 ? 0 : 1; }
  /** How far into your own eyes the last shot is, 0 to 1. */
  get wake() { return this.on ? Math.min(1, 1 - this.left / (INTRO * .3)) : 1; }
  say(from, text, s = 0) { this.from.textContent = from; this.text.textContent = text; this.note.classList.add('on'); this.noteT = s || 4.5 + text.length * .055; }
  /** t: seconds into the last film */
  roll(t) { const q = this.last; if (!q) return; q.L.forEach((l, i) => this.lines.children[i].classList.toggle('on', t >= l[0] && t < l[1])); }
  update(dt, left) {
    if (this.on) { this.left = left === undefined ? this.left - dt : Math.min(this.left - dt, left + .4); if (left === 0) this.end(); const k = INTRO - this.left, L = this.story.intro; for (let i = 0; i < L.length; i++) this.lines.children[i].classList.toggle('on', k >= L[i][0] && k < L[i][1]); document.body.classList.toggle('titled', k > .2 && k < 4.4); }
    if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.note.classList.remove('on');
  }
  /** Who came back, who was pulled up by whom, and what the file says now. */
  debrief(e, extra = []) {
    const S = this.story, [title, text, status] = S.ends[e.end] || S.ends.lost, d = document, end = d.getElementById('end'); d.getElementById('endTitle').textContent = title; d.getElementById('endText').textContent = text; end.querySelector('.record')?.remove(); const r = el('div', 'record ' + e.end), stamp = el('p', 'stamp', { true: '了', cursed: '呪', lost: '消' }[e.end]); stamp.lang = 'ja'; stamp.setAttribute('aria-hidden', 'true');
    const st = el('p', 'status', S.record + ': '); st.append(el('b', '', status)); r.append(stamp, el('p', 'which', { true: 'True escape', cursed: 'Cursed exit', lost: 'Nobody returned' }[e.end]), st); const people = el('ul', 'team'); for (const [name, home, got, gave] of e.team || []) { const li = el('li', home ? 'home' : 'gone'); li.append(el('b', '', name), el('span', '', [home ? 'Survived' : 'Did not return', got && `revived ${got > 1 ? got + ' times' : 'once'}`, gave && `pulled ${gave > 1 ? gave + ' people' : 'somebody'} up`].filter(Boolean).join(', '))); people.append(li); } r.append(people);
    const t = el('table'); for (const [a, b] of [[S.relic.name, e.relic ? 'Carried out' : 'Left behind'].map((v, i) => i && e.end === 'lost' ? (e.relic ? 'Lost with you' : 'Never found') : v), ...extra, ['Time inside', `${Math.floor(e.t / 60)}:${String(e.t % 60).padStart(2, '0')}`]]) { const row = el('tr'); row.append(el('th', '', a), el('td', '', b)); t.append(row); } r.append(t); if (e.end === 'cursed') r.append(el('p', 'hint', S.hint ? S.hint : e.relic ? 'It only ends if everybody walks out.' : `It only ends if ${S.relic.name.replace(/^(His|Her|The)\b/, m => m.toLowerCase())} leaves with you.`)); d.getElementById('endText').after(r);
  }
}
