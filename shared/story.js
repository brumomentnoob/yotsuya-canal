// What happened here, in the order you are likely to find it out.
import { SPOTS, floorY } from './map.js';
import { STORY2 } from './text2.js';
import { live } from './say.js';
export const relicPlaces = () => SPOTS.map(s => ({ x: s.x, z: s.z, y: s.y ?? floorY(s.x, s.z) + .02, ry: (s.ry || 0) + .6 }));
export const PARTS = ['the jewel', 'the key', 'the scroll', 'the rice'];
export const STORY = {
  1: {
    kanji: '青木ヶ原樹海', place: 'North of Mount Fuji', record: 'Case file',
    // from, to (seconds into the opening), words; anything after | is the translation
    intro: [[0.5, 4.4, 'A forest grows on the cold lava north of Mount Fuji. From above it moves like water, so they call it the sea of trees.'], [5.6, 7.9, '道が、変わってる。|The path has changed.'], [8.9, 12.3, 'Four stone foxes used to keep the paths in their places. Somebody took what they were holding.'], [13.2, 15.0, '鳥の声が、止まった。|The birds have stopped.'], [15.6, 18.0, 'If the birds stop, stop.']],
    relic: { take: 'Take the bell', name: "The pilgrim's bell", text: 'A small brass bell from a walking stick, green with age. Pilgrims rang it so that the forest would know that they were only passing.', kind: 'bell' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 1, from: 'Cut into a cedar', text: '"I have passed this tree four times." Below it, in another hand: "Five."', fx: 'doors' },
      { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 2, from: "A woodcutter's rule", text: '"Take one tree in ten. Leave the oldest its name. When it is quiet, put down the axe." The last line has been crossed out.', fx: 'lamps' },
      { on: (e, s) => e.type === 'fit' && s.pages >= 3, from: 'The three foxes', text: 'They were looking at each other when you came. Now all of them are looking behind you.', fx: 'dark' },
      { on: e => e.type === 'crank', from: 'The bell', text: 'Four small flames, blue. Then a line of them, going south. Something very old has turned its head.', fx: 'bell' },
    ],
    ends: { true: ['The way out', 'The last flame goes out at the edge of the road, and it is morning, and every bird in the forest is singing. In your hand the little bell rings once by itself, to say that you have passed.', 'Closed'], cursed: ['The way out', 'You reach the road at dawn. On the way home the trees along it are always the same trees, in the same order.', 'Still open'], lost: ['Nobody came out', 'The paths have closed over. On the oldest trees there are some new marks, about as high as a hand can reach.', 'Still open'] },
  },
};
STORY[2] = live(STORY2);
