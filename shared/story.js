// What happened here, in the order you are likely to find it out.
import { both as _, live } from './say.js';
import { OFUDA_CELLS, ofudaPose, floorY } from './map.js';
export const relicPlaces = () => OFUDA_CELLS.map((_, i) => { const p = ofudaPose(i), k = p.y - floorY(p.x, p.z) > 1 ? .34 : 0, x = p.x + Math.sin(p.ry) * k, z = p.z + Math.cos(p.ry) * k; return { x, z, y: k ? floorY(x, z) + .03 : p.y + .03, ry: p.ry + .5 }; });
export const STORY = {
  1: {
    kanji: '四谷怪談', place: 'Yotsuya, the canal quarter', record: 'Temple record',
    // from, to (seconds into the opening), words; anything after | is the translation
    intro: [[0.4, 3.4, "Iemon poisoned Oiwa for a richer wife, nailed her to a door and gave her to this canal."], [10.6, 14.4, "この恨み、晴らさでおくべきか|This grudge: how could I leave it unpaid?"], [15.6, 18.2, "Five ofuda will seal her gate again. Do not hold her gaze."]],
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
    intro: [[0.4, 2.7, "The family dammed the lake and gave Oiwa the house."], [2.9, 5.4, "堤が切れるぞ！走れ！|The dam is going! Run!"], [10.9, 13.0, "Four of her things are still locked inside."], [14.4, 18.2, "Burn them at the altar. She comes up through the water, so listen before you wade."]],
    relic: { take: "Take the husband's letter", name: "Iemon's confession", text: 'A letter in his hand. "I did it for a house with a garden." Somebody ought to read this out loud.', kind: 'letter' },
    beats: [
      { on: e => e.type === 'pickup', from: 'Scratched inside the lid', text: '"She sold her mother\'s things to pay for his medicine. He sold hers to pay for the wedding."', fx: 'lamps' },
      { on: e => e.type === 'brazier', from: 'The first fire', text: 'The light finds a wall of names, all women of the house. Iemon wrote one letter before he died. It was never sent.', fx: 'doors' },
      { on: e => e.type === 'toll', from: 'Under the bell', text: 'It was cast from her mirror. That is why she turns her face away from it.', fx: 'bell' },
      { on: e => e.type === 'gate', from: 'The lake', text: 'The dam goes with a sound like a long breath out.', fx: 'dark' },
    ],
    ends: { true: ['The seal holds', 'You read the letter aloud on the far bank, to the water. It goes perfectly still.', 'The lake: quiet'], cursed: ['Across the bridge', 'By noon there is only a lake, and the top beam of a torii. That night your bath is full before you run it.', 'The lake: rising'], lost: ['The manor keeps you', 'When the water drops in spring they find a lantern in the lowest room, and wet footprints around it.', 'The lake: rising'] },
  },
  3: live({
    kanji: '千秋楽', place: _('Kawabata-za, a burned theatre', '川端座、焼けた芝居小屋'), record: _('Theatre ledger', '芝居小屋の帳面'),
    intro: [[0.4, 3.0, _('They made a play of her death, and every night the house was full.', '人は彼女の死を芝居にした。小屋は毎晩、満員だった。')], [3.4, 7.0, _('東西、東西。四谷怪談、千秋楽にござります。|Hear, hear! Tonight, the last night of the Yotsuya ghost story.', '東西、東西。四谷怪談、千秋楽にござります。')], [8.0, 10.6, _('It burned before the last scene. She has been waiting in the wings ever since.', '最後の場の前に、小屋は焼けた。彼女は今も、舞台袖で待っている。')], [14.6, 18.2, _('Light five candles at the front of the stage. When the clappers beat, the scenery moves.', '舞台の前に、蝋燭を五本ともすこと。柝が鳴れば、道具が動く。')]],
    relic: { take: _('Take the torn page', '破れた台本を取る'), name: _('The last page', '最後の一枚'), text: _('Torn out of the script. In it nobody screams. She only asks somebody to say her name.', '台本から破り取られた頁。誰も悲鳴をあげない。彼女はただ、名前を呼んでほしいと言う。'), kind: 'letter' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && s.held + s.seals >= 1, from: _('A playbill', '芝居の番付'), text: _('"Thirty nights, and never an empty seat." Under it, in another hand: "Nobody went to her grave."', '「三十日、空席なし」。その下に、別の筆で。「誰も墓に参らなかった」'), fx: 'lamps' },
      { on: e => e.type === 'turn', from: _('The stage hand', '道具方'), text: _('"She was quicker than any of us. The scene changed, and she was already in the next one."', '「あの方は、誰より早かった。場が変わると、もう次の場に立っていた」'), fx: '' },
      { on: e => e.type === 'seal', from: _('The seats', '客席'), text: _('Somebody has come in and sat down. The script had one more page. It is still in the building.', '誰かが入ってきて、座った。台本には、もう一枚あった。まだこの小屋のどこかにある。'), fx: 'doors' },
      { on: e => e.type === 'gate', from: _('From the back row', '大向こうから'), text: _('Out of the dark, one voice, calling her name the way they call an actor\'s.', '暗闇から、ひと声。役者を呼ぶように、彼女の名を呼んだ。'), fx: 'bell' },
    ],
    hint: _('It only ends if the last page leaves with you, and everybody walks out.', '最後の一枚を持って、全員で外へ出れば、終わる。'),
    ends: { true: [_('The curtain falls', '幕が下りる'), _('You read the last page aloud from the street, and say her name. Behind you the whole house claps, once, and is empty.', '通りから最後の一枚を読み上げ、彼女の名を呼ぶ。背後で客席がひとつ手を打ち、そして誰もいなくなった。'), _('The run: ended', '興行：終わり')], cursed: [_('Out by the little door', '木戸の外へ'), _('You are out. In the morning there is a playbill under your door. Your name is on it, third from the left.', '外へ出た。朝、戸口に番付が一枚落ちている。左から三番目に、あなたの名があった。'), _('The run: extended', '興行：日延べ')], lost: [_('A full house', '大入り'), _('In the morning somebody counts the seats. There is one more than yesterday, and it is warm.', '朝、誰かが席を数える。昨日よりひとつ多い。そして、まだ温かい。'), _('The run: extended', '興行：日延べ')] },
  }),
};
