// What happened here, in the order you are likely to find it out.
import { SPOTS, floorY } from './map.js';
import { STORY2 } from './text2.js';
import { live } from './say.js';
export const relicPlaces = () => SPOTS.map(s => ({ x: s.x, z: s.z, y: s.y ?? floorY(s.x, s.z) + .02, ry: (s.ry || 0) + .6 }));
export const STORY = {
  1: {
    kanji: '杉澤村', place: 'Aomori, a road that is not on the map', record: 'Registry status',
    // from, to (seconds into the opening), words; anything after | is the translation
    intro: [[0.4, 3.2, "Aomori, before the war. One man, one axe, one night. The village was struck off every map."], [3.4, 6.7, "この先に、地図にない村があります。車を止めないでください。|There is a village ahead that is not on the map. Do not stop the car."], [11.6, 14.0, "ここから先へ立ち入る者、命の保証はない。|Go past this point, and your life is not guaranteed."], [15.6, 18.2, "He hears running. He walks past a dark lantern in tall grass."]],
    relic: { take: 'Take the name tablet', name: 'His name tablet', text: 'A mortuary tablet, carved but never placed. It has his name on it. Nobody would carry it down.', kind: 'tablet' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && e.kind === 'page' && s.pages >= 1, from: 'The first page', text: 'Eleven households. One steady line through each. The clerk did not lift his pen.', fx: 'lamps' },
      { on: (e, s) => e.type === 'pickup' && e.kind === 'page' && s.pages >= 2, from: "In a child's writing", text: '"Father has been sharpening since noon." He was never given a grave. His name tablet is still up here somewhere.', fx: 'doors' },
      { on: e => e.type === 'pickup' && e.kind === 'key', from: 'Paper wrapped round the key', text: '"I have locked the road so that he stays with us. Forgive me. The priest."', fx: 'dark' },
      { on: e => e.type === 'open', from: 'The last line of the register', text: 'His own name, at the bottom. It is the only one nobody crossed out.', fx: 'bell' },
    ],
    ends: { true: ['You came back down the mountain', 'You lay the pages and the tablet on the counter in Aomori. The clerk reads every name aloud, the last one too, and stamps it.', 'Entered: 11 households'], cursed: ['You came back down the mountain', 'The clerk looks through the pages twice and hands you back four blank sheets. At night you hear iron on your stairs.', 'Still erased'], lost: ['Nobody came back down', 'In spring a forester finds a lantern on a path that is not on his map.', 'Still erased'] },
  },
};
STORY[2] = live(STORY2);
