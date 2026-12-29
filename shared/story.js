// What happened here, in the order you are likely to find it out.
import { OFUDA_CELLS, ofudaPose, floorY } from './map.js';
export const relicPlaces = () => OFUDA_CELLS.map((_, i) => { const p = ofudaPose(i), k = p.y - floorY(p.x, p.z) > 1 ? .34 : 0, x = p.x + Math.sin(p.ry) * k, z = p.z + Math.cos(p.ry) * k; return { x, z, y: k ? floorY(x, z) + .03 : p.y + .03, ry: p.ry + .5 }; });
export const STORY = {
  1: {
    kanji: '四谷怪談', place: 'Yotsuya, the canal quarter', record: 'Temple record',
    // from, to (seconds into the opening), words; anything after | is the translation
    intro: [[0.4, 3.9, "Her husband wanted a richer wife. The cream he sent Oiwa was poison, and he put her in this canal."], [4.2, 7.9, "The neighbours pasted five ofuda over their shame. Tonight the rain has taken the paper down."], [11.4, 13.9, "The gate is shut behind you. Seal hers again."], [14.0, 16.2, "Do not hold her gaze. When she hunts, put out your light."]],
    relic: { take: 'Take her comb', name: "Oiwa's comb", text: 'Her comb. The hair in the teeth is still wet. If it is buried at the temple, so is she.', kind: 'comb' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && s.held + s.seals >= 1, from: 'On the back of the ofuda', text: '"We heard her asking for a mirror. All night. We closed the shutters."', fx: 'lamps' },
      { on: (e, s) => e.type === 'pickup' && s.held + s.seals >= 3, from: "A pharmacist's receipt", text: '"One jar, for the complexion. Paid by the husband." Her comb is lying somewhere in the quarter. It should be with her.', fx: 'doors' },
      { on: e => e.type === 'seal', from: 'The gate', text: 'The ink runs as you press it down. She has started going back to the places you have been.', fx: 'bell' },
      { on: e => e.type === 'gate', from: 'A voice behind the rain', text: '"Iemon? Is that you, leaving?"', fx: 'dark' },
    ],
    ends: { true: ['The rain stops', 'You bury the comb at the temple before sunrise. Nobody in Yotsuya hears anyone asking for a mirror again.', 'Oiwa: at rest'], cursed: ['You reach the morning side', 'You are out. But at home, in your own comb, there is one long wet hair.', 'Oiwa: still walking'], lost: ['The canal keeps you', 'At dawn they find a paper lantern floating under the bridge, still lit.', 'Oiwa: still walking'] },
  },
  2: {
    kanji: '沈む屋敷', place: 'The flooded shrine manor', record: 'Shrine record',
    // from, to (seconds into the opening), words; anything after | is the translation
    intro: [[0.4, 3.9, "Iemon married again, into this house. On the wedding night he saw Oiwa under the veil, and used his sword."], [4.2, 7.9, "The family dammed the lake and gave her the house, with four of her things locked in it."], [11.4, 13.9, "The dam is failing. Burn what was hers at the altar."], [14.0, 16.2, "She comes up through the water. Listen before you wade."]],
    relic: { take: "Take the husband's letter", name: "Iemon's confession", text: 'A letter in his hand. "I did it for a house with a garden." Somebody ought to read this out loud.', kind: 'letter' },
    beats: [
      { on: e => e.type === 'pickup', from: 'Scratched inside the lid', text: '"She sold her mother\'s things to pay for his medicine. He sold hers to pay for the wedding."', fx: 'lamps' },
      { on: e => e.type === 'brazier', from: 'The first fire', text: 'The light finds a wall of names, all women of the house. Iemon wrote one letter before he died. It was never sent.', fx: 'doors' },
      { on: e => e.type === 'toll', from: 'Under the bell', text: 'It was cast from her mirror. That is why she turns her face away from it.', fx: 'bell' },
      { on: e => e.type === 'gate', from: 'The lake', text: 'The dam goes with a sound like a long breath out.', fx: 'dark' },
    ],
    ends: { true: ['The seal holds', 'You read the letter aloud on the far bank, to the water. It goes perfectly still.', 'The lake: quiet'], cursed: ['Across the bridge', 'By noon there is only a lake, and the top beam of a torii. That night your bath is full before you run it.', 'The lake: rising'], lost: ['The manor keeps you', 'When the water drops in spring they find a lantern in the lowest room, and wet footprints around it.', 'The lake: rising'] },
  },
};
