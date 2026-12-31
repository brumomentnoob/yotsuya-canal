// Times and accounts for this game. Nothing here is needed to play: if the ranking service is asleep or gone, the night goes on without it.
import { Fastest } from './fastest.js';
const API = location.hostname === 'localhost' ? 'http://localhost:4620' : 'https://haunted-japan-ranking.onrender.com', $ = id => document.getElementById(id);
export function ranking(show, back) {
  if (__STANDALONE__) return { begin() {}, event() {} }; // a single file has no server to ask
  const f = new Fastest({ api: API, game: 'okiku', games: [{ id: 'okiku', ja: '播州皿屋敷', en: 'Okiku and the Nine Plates', ch: 1 }] }), load = f.board($('fastest'), () => show(back())), see = () => { show('fastest'); load(); }; f.ending($('endRun'), see); $('fast').hidden = false; $('fast').onclick = see; f.open().then(came => { if ((came || f.note) && !document.body.classList.contains('play')) see(); });
  return {
    begin(net, s) { f.begin(); f.draw(); if (net.solo) { const sim = net.sim; f.start(s.ch || 1, () => sim.t * 1000); } },
    event(net, e) { if (e.type === 'won' && net?.solo) f.done(net.sim.t * 1000); else if (e.type === 'run') f.together(e); },
  };
}
