// What happened here, in the order you are likely to find it out.
import { SPOTS, floorY } from './map.js';
import { STORY2 } from './text2.js';
import { live } from './say.js';
export const relicPlaces = () => SPOTS.map(s => ({ x: s.x, z: s.z, y: s.y ?? floorY(s.x, s.z) + .02, ry: (s.ry || 0) + .6 }));
export const PARTS = ['the piece with the flower', 'the piece with the bird', 'the piece with the moon', 'the piece with the maker\'s mark'];
export const STORY = {
  1: {
    kanji: '播州皿屋敷', place: 'Himeji, the castle well', record: 'Case file',
    // from, to (seconds into the opening), words; anything after | is the translation
    intro: [[0.5, 8.2, 'Ten plates belonged to the lord of the castle. A maid named Okiku was made to count them.'], [8.5, 10.4, '一枚、足りない。|One is missing.'], [11.0, 13.4, 'It was hidden, so that she would be blamed. The well is still here.'], [15.0, 17.8, 'She counts to nine every night. Nobody has ever told her ten.']],
    relic: { take: 'Take the comb', name: "Okiku's comb", text: 'Boxwood, worn thin on one side. A little hair is caught in it. She had put it away in a sleeve, so that it would not be broken.', kind: 'comb' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 1, from: 'A household ledger', text: '"Plates, blue and white, a set of ten. Counted by Kiku. Nine." The word nine has been written over another word.', fx: 'doors' },
      { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 2, from: 'A letter, never sent', text: '"The steward says he will find the tenth plate if I say nothing about what I heard. I will not say nothing."', fx: 'lamps' },
      { on: (e, s) => e.type === 'fit' && s.pages >= 3, from: 'The rope of the well', text: 'It is swinging, and it is wet to a hand\'s breadth from the top.', fx: 'dark' },
      { on: e => e.type === 'crank', from: 'From the well', text: 'She has stopped in the middle of a number. She knows that somebody is standing here.', fx: 'bell' },
    ],
    ends: { true: ['Ten', 'She says that she is glad. You set the comb on the rim of the well, and it is gone when you look again. In the morning the plum tree is in flower, two months early.', 'Closed'], cursed: ['Ten', 'She says that she is glad. All the way down the hill you hear somebody behind you, counting your steps. She stops at nine.', 'Still open'], lost: ['Nobody said it', 'The caretaker finds a lantern by the well. That night the counting begins again, and there are more voices in it.', 'Still open'] },
  },
};
STORY[2] = live(STORY2);
