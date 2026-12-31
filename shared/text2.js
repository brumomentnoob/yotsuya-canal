import { both as _ } from './say.js';
export const TEXT2 = {
  name: _('Chapter 2: The Riverbed of the Dead', '第二章　賽の河原'), card: _('Four red bibs for four stone Jizo. When somebody calls you, do not turn round.', '赤い前掛けを、四体のお地蔵さまへ。呼ばれても、振り向かない。'), first: _('Chapter 1: The Village', '第一章　村'), firstCard: _('A mother is walking the temple road the wrong way round.', '母がひとり、札所を逆に回っている。'),
  opener: _('Find four red bibs, and tie one on each of the stone Jizo.', '赤い前掛けを四枚探し、お地蔵さまに一枚ずつ掛けよう。'),
  parts: [_('a red bib', '赤い前掛け'), _('a red bib', '赤い前掛け'), _('a red bib', '赤い前掛け'), _('a red bib', '赤い前掛け')], tags: ['地', '蔵', '菩', '薩'],
  goal: _('Jizo still have no bib', '体のお地蔵さまが、まだ前掛けをしていない'), carry: _('Tie it on a Jizo that has none', '前掛けのないお地蔵さまに掛ける'), put: _('Tie the bib', '前掛けを掛ける'), wrong: _('This one has a bib already.', 'もう前掛けをしている。'), full: _('You have a bib in your hands already.', 'もう一枚、手に持っている。'),
  fitted: _('A small stone is set on top of another, by nobody.', 'だれもいないのに、石がひとつ積まれた。'), ready: _('All four are dressed. Ring the bell at the bridge.', '四体とも前掛けをした。橋のたもとの鐘を鳴らそう。'), finGoal: _('Ring the bell at the bridge', '橋のたもとの鐘を鳴らす'), finUse: _('Ring the bell', '鐘を鳴らす'), finEarly: _('It makes no sound. The Jizo are not ready.', '音が出ない。お地蔵さまの支度が、まだだ。'),
  opened: _('You may cross. Go north over the bridge, to the gate. Do not look back.', '渡ってよい。橋を越え、北の鳥居へ。振り返らずに。'), exitGoal: _('Cross to the gate in the north, all of you', '全員で橋を渡り、北の鳥居へ'),
  name1: _('Somebody is calling you. Do not turn round.', '誰かが呼んでいる。振り向かないで。'), hush: _('It has stopped.', '声がやんだ。'), caught: _('You looked. She will not let you look twice.', '見てしまった。二度目は、許されない。'), mark: ['前', '前'],
  death: {}, tally: _('Turned round', '振り向いた'), found: _('Bibs tied', '掛けた前掛け'),
};
export const STORY2 = {
  hint: _('It only ends if the child\'s comb leaves with you, and everybody walks out.', '子どもの櫛を持ち、全員で外へ出なければ、終わらない。'),
  kanji: '賽の河原', place: _('Where the river comes out', '川の、行き着くところ'), record: _('Pilgrim\'s book', '納経帳'),
  intro: [[.5, 5.4, '川を下りつづけると、水のない河原に出る。|Follow the river down far enough and you come to a riverbed with no water in it.'], [5.9, 10.3, '子どもたちは、ここで石を積む。親のために。|Children pile stones here, one for each parent.'], [10.8, 14.2, '積み上がる前に、いつも誰かが崩しにくる。|Before the pile is finished, somebody always comes to knock it down.'], [15, 17.8, 'ねえ。こっちを、向いて。|Hey. Look at me.']],
  relic: { take: _('Take the comb', '櫛を取る'), name: _('A child\'s comb', '子どもの櫛'), text: _('Red lacquer, three teeth gone. Shino had one like it. So did everybody\'s daughter.', '朱塗りで、歯が三本ない。しのも、同じものを持っていた。どこの娘も、持っていた。'), kind: 'comb' },
  beats: [
    { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 1, from: _('Stitched inside', '裏の縫い取り'), text: _('A name, an age. The age is four.', '名前と、年。年は、四つ。'), fx: 'lamps' },
    { on: (e, s) => e.type === 'fit' && s.set >= 2, from: _('On a flat stone', '平たい石'), text: _('"One for my father. One for my mother." There is room for another line, and nothing in it.', '「一つ積んでは父のため、一つ積んでは母のため」。その下に一行分の余白があり、何も書かれていない。'), fx: 'dark' },
    { on: (e, s) => e.type === 'fit' && s.set >= 3, from: _('Toku', 'トク'), text: _('"I called her back because I could not bear it. She came because I called. Do not call anybody."', '「耐えられなくて、呼び戻した。呼んだから、あの子は来た。だれも、呼んではいけないよ」'), fx: 'lamps' },
    { on: e => e.type === 'open', from: _('The bell', '鐘'), text: _('All over the riverbed, the small sounds stop. They are listening.', '河原じゅうの小さな音がやんだ。みんな、聞いている。'), fx: 'bell' },
  ],
  ends: { true: [_('The far bank', '向こう岸'), _('You do not look back. Behind you a girl says a name, and it is not yours, and a woman answers. In the morning there is one pile of stones by the river, finished.', '振り返らなかった。後ろで娘が、あなたではない誰かの名を呼び、女の声が答えた。朝、川べりに石の塔がひとつ、積み上がっていた。'), _('Complete', '結願')], cursed: [_('The far bank', '向こう岸'), _('You are across. For years afterwards, in crowds, somebody says your name, and you do not turn round.', '渡りきった。それから何年も、人ごみで名前を呼ばれる。あなたは、振り向かない。'), _('Not finished', '未満')], lost: [_('One more stone', 'もうひとつの石'), _('There is a new pile by the river. It is already as high as a person\'s knee.', '川べりに、新しい石の塔がある。もう、膝の高さまで積まれている。'), _('Open', '巡拝中')] },
};
