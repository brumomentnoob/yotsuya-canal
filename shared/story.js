// What happened here, in the order you are likely to find it out. An original story. The custom is real: at the eighty-eight temples of Shikoku some people walk the round backwards.
import { SPOTS, floorY } from './map.js';
import { STORY2 } from './text2.js';
import { live } from './say.js';
export const relicPlaces = () => SPOTS.map(s => ({ x: s.x, z: s.z, y: s.y ?? floorY(s.x, s.z) + .02, ry: (s.ry || 0) + .6 }));
export const PARTS = ['the slip for Awakening', 'the slip for Discipline', 'the slip for Enlightenment', 'the slip for Nirvana'];
export const STORY = {
  1: {
    kanji: '逆打ち', place: 'Sakase, in the mountains of Kōchi', record: 'Pilgrim record',
    // from, to (seconds into the opening), words; anything after | is the translation
    intro: [[0.5, 4.5, 'Eighty-eight temples go round this island, and pilgrims walk them in order. The dead are walked the other way.'], [5.3, 8.6, 'Shino drowned at sixteen. Her mother has gone round backwards sixteen times, once for each year.'], [9.4, 12.0, 'おかえりなさい、しの。|Welcome home, Shino.'], [13.0, 15.2, 'お母さん。前が、見えないの。|Mother. I cannot see in front of me.'], [15.8, 18.0, 'What she called back has come back the way she called it.']],
    relic: { take: 'Take the bell', name: "Shino's bell", text: 'A pilgrim\'s bell on a red cord, small enough for a child. Scratched inside: "So that I can hear where you are. Mother."', kind: 'bell' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 1, from: "The mother's round-book", text: 'Eighty-eight red seals, and the first page is the last temple. Beside each one: "She was colder today. That means she is nearer."', fx: 'doors' },
      { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 2, from: 'A note at the wayside god', text: '"If the dead go by, walk as they walk, with your back to where you are going. They are not cruel. They think that you have lost your way."', fx: 'lamps' },
      { on: (e, s) => e.type === 'fit' && s.pages >= 3, from: 'Under the third Kannon', text: '"She does not know that she is dead. She cannot see her own feet. Please, whoever you are, do not let her see it in your face."', fx: 'dark' },
      { on: e => e.type === 'crank', from: 'Toku, her mother', text: '"She will follow the bell. Take her down to the river. Do not run, and do not look back. I looked back."', fx: 'bell' },
    ],
    ends: { true: ['The river', 'You stand in the water and do not turn round. Small wet footsteps go past you, facing the right way now. Downstream, a bell rings once, and somebody says thank you.', 'Taken home'], cursed: ['The river', 'She goes into the water, and it closes. But on the road home there is one more set of footprints than there should be, and the heels are in front.', 'Still walking'], lost: ['Nobody came down to the river', 'In the morning there are new pilgrims on the road, all in white. From a distance they seem to be coming towards you.', 'Still walking'] },
  },
};
STORY[2] = live(STORY2);
