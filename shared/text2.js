import { both as _ } from './say.js';
export const TEXT2 = {
  name: _('Chapter 2: The Bottom of the Well', '第二章　井戸の底'), card: _('Four candles to carry, burning, to one altar. Do not run. Mind the wind.', '蝋燭を四本、火を消さずに祭壇へ。走らない。風に気をつける。'), first: _('Chapter 1: The Castle', '第一章　城'), firstCard: _('A plate in four pieces, and a woman who counts to nine.', '四つに割れた皿と、九つまで数える女。'),
  opener: _('Find four candles. Light them at an iron basket, and carry them burning to the altar in the middle.', '蝋燭を四本探そう。鉄の篝火で火をつけ、燃えたまま中央の祭壇へ運ぶ。'),
  parts: [_('a candle for Ume', '梅の蝋燭'), _('a candle for Haru', '春の蝋燭'), _('a candle for Sato', '里の蝋燭'), _('a candle for Kiku', '菊の蝋燭')], tags: ['梅', '春', '里', '菊'],
  goal: _('candles still to burn on the altar', '本の蝋燭が、まだ祭壇にない'), carry: _('Light it at a fire basket', '篝火で火をつける'), carryLit: _('Carry it to the altar. Do not run', '走らずに、中央の祭壇へ'), put: _('Set the candle on the altar', '蝋燭を供える'), light: _('Light the candle', '蝋燭に火をつける'), wrong: _('It has to be burning. Light it at a fire basket first.', '火がついていない。先に篝火でともそう。'), full: _('One candle at a time. A flame needs a hand round it.', '一度に一本だけ。火には、かざす手がいる。'),
  fitted: _('The dark steps back a little.', '暗闇が、少しだけ下がった。'), ready: _('Four flames. Something is coming up through the water.', '四つの火がともった。水の底から、何かが上がってくる。'), finGoal: _('Stay near the altar', '祭壇のそばで待つ'), finUse: '', finEarly: '',
  opened: _('She has let down the rope. Go back to the shaft.', '縄が下りてきた。井戸の真下へ戻ろう。'), exitGoal: _('Climb out by the well, all of you', '全員で井戸の縄へ'),
  draft: _('Wind in the tunnels. Crouch, and keep a hand round the flame.', '風が来る。しゃがんで、火を手で囲って。'), lit: _('It burns. Walk, keep out of the water, and crouch when the wind comes.', '火がついた。走らず、水を避けて。風が来たら、しゃがむ。'), out: { run: _('You ran, and the flame went out.', '走ったので、火が消えた。'), water: _('The water put it out.', '水で、火が消えた。'), wind: _('The wind took the flame.', '風に、火を消された。'), hide: _('No room for a flame in here. It is out.', '狭くて、火が消えた。') }, mark: ['風', '風'],
  death: {}, tally: null, found: _('Candles offered', '供えた蝋燭'),
};
export const STORY2 = {
  hint: _('It only ends if the steward\'s receipt leaves with you, and everybody walks out.', '用人の受取を持ち、全員で外へ出なければ、終わらない。'),
  kanji: '井戸の底', place: _('Himeji, under the castle well', '姫路　城の井戸の下'), record: _('Case file', '調書'),
  intro: [[.5, 5.4, '井戸の底は、行き止まりではなかった。|The bottom of the well was not the end of it.'], [5.9, 10.3, '菊より前にも、いなくなった女中がいた。|There were maids who went missing before Kiku did.'], [10.8, 14.2, '梅。春。里。帳面には「暇をやった」とある。|Ume. Haru. Sato. "Dismissed," says the ledger.'], [15, 17.8, '灯りを、ください。|Please. A light.']],
  relic: { take: _('Take the letter', '手紙を取る'), name: _('The steward\'s receipt', '用人の受取'), text: _('Payment for four maids "sent home", signed for by the man who dug these tunnels. The ink has run, but the seal is his.', '「暇をやった」女中四人分の支払い。この坑を掘らせた男の判がある。墨は流れても、判は読める。'), kind: 'letter' },
  beats: [
    { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 1, from: _('Scratched in the rock', '岩の引っかき傷'), text: _('Strokes in fives, the way you count plates. They stop at nine.', '皿を数えるときの、五つずつの線。九つで、途切れている。'), fx: 'lamps' },
    { on: (e, s) => e.type === 'fit' && s.set >= 2, from: _('Behind the altar', '祭壇の裏'), text: _('Three combs, side by side, washed clean. Somebody down here has been looking after them.', '洗い清められた櫛が三つ、並べてある。ここで、誰かが守ってきたのだ。'), fx: 'dark' },
    { on: (e, s) => e.type === 'fit' && s.set >= 3, from: _('From the shaft', '井戸の上から'), text: _('"One. Two. Three." She is not counting plates. She is counting them.', '「いちまい、にまい」ではない。「ひとり、ふたり、さんにん」と聞こえる。'), fx: 'lamps' },
    { on: e => e.type === 'open', from: _('Kiku', '菊'), text: _('"Four. All of them." The rope is new, and it is dry.', '「よにん。みんな、いる」　縄は新しく、乾いている。'), fx: 'bell' },
  ],
  ends: { true: [_('Four lights', '四つの灯'), _('You climb, and there are hands under your feet. You give the receipt to the temple, and four names are cut in one stone. The well is only a well now.', '縄を上る足を、いくつもの手が支えてくれた。受取は寺に納め、四つの名がひとつの石に刻まれた。井戸はもう、ただの井戸だ。'), _('Closed', '落着')], cursed: [_('Four lights', '四つの灯'), _('You climb out into the yard. In the ledger it still says they were sent home, and somebody at the bottom has blown the candles out.', '庭へ上がった。帳面には今も「暇をやった」とある。底で、誰かが火を吹き消した。'), _('Reopened', '再吟味')], lost: [_('Dark', '闇'), _('They lower a lantern the next day, and it goes out before it touches the bottom.', '翌日、提灯を下ろしてみた。底に着く前に、火は消えた。'), _('Unlit', '灯なし')] },
};
