// Which rules a night is played by.
import { Sim } from './sim.js';
import { chapterTwo } from './two.js';
import { useChapter } from './map.js';
const Two = chapterTwo(Sim);
/** Chapter 1's rules do not know that there is another chapter, so they are told which map is theirs before every question. */
class One extends Sim { constructor(o) { useChapter(1); super(o); this.ch = 1; } }
for (const k of ['addPlayer', 'removePlayer', 'input', 'act', 'skip', 'tick', 'snapshot']) { const f = Sim.prototype[k]; One.prototype[k] = function (...a) { useChapter(1); return f.apply(this, a); }; }
export const makeSim = ({ chapter = 1, ...o } = {}) => chapter === 2 ? new Two(o) : new One(o);
