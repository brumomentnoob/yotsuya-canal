// What happened here, in the order you are likely to find it out.
import { SPOTS, floorY } from './map.js';
import { STORY2 } from './text2.js';
import { live } from './say.js';
export const relicPlaces = () => SPOTS.filter(s => s.z < 44).map(s => ({ x: s.x, z: s.z, y: s.y ?? floorY(s.x, s.z) + .02, ry: (s.ry || 0) + .6 }));
export const PARTS = ['the battery', 'the petrol', 'the spark plugs', 'the key'];
export const STORY = {
  1: {
    kanji: '犬鳴隧道', place: 'Fukuoka, the old pass road', record: 'Case file',
    // from, to (seconds into the opening), words; anything after | is the translation
    intro: [[0.4, 3.4, 'They built a new road and walled up the old tunnel. People say a village still lies past the far end.'], [4.2, 6.4, 'おかしいな、ナビが消えた。|Strange. The map has gone blank.'], [8.6, 10.6, '電話が、鳴っている。|The telephone is ringing.'], [12.2, 14.9, 'コノ先、日本國憲法 通用セズ|Beyond this point the laws of Japan do not apply.'], [15.7, 18.2, 'They have stripped the car. Go and get it back.']],
    relic: { take: 'Take the collar', name: "The dog's collar", text: 'Red leather, a small bell, a name scratched inside: シロ. Somebody here once kept a dog, and loved it.', kind: 'collar' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 1, from: 'Chalked on the wall', text: '"Whatever comes through the tunnel belongs to the village." Under it, tally marks. The last one is still wet.', fx: 'doors' },
      { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 2, from: 'A notebook, water-stained', text: '"When they closed the road we lost the post, then the doctor, then the dogs. He took the mask off the shrine wall and said he would keep watch."', fx: 'lamps' },
      { on: (e, s) => e.type === 'fit' && s.pages >= 3, from: 'On the inside of the windscreen', text: 'Small handprints, dozens of them, all on the inside. They were not there a minute ago.', fx: 'dark' },
      { on: e => e.type === 'crank', from: 'Far off', text: 'A dog howls in the village. Then another. There have been no dogs here for forty years.', fx: 'bell' },
    ],
    ends: { true: ['The engine caught', 'You drive down to the town without speaking. On the dashboard the collar rings once at every bend, and then, at the first streetlight, it stops.', 'Closed'], cursed: ['The engine caught', 'You reach the town before dawn. In the mirror, a white car keeps the same distance all the way home.', 'Still open'], lost: ['Nobody drove away', 'In the morning a road crew finds your car by the wall. The engine is running. There is nobody in it.', 'Still open'] },
  },
};
STORY[2] = live(STORY2);
