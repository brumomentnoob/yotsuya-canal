import { both as _ } from './say.js';
export const TEXT2 = {
  name: _('Chapter 2: The Ice Cave', '第二章　氷穴'), card: _('Four dead hearths under the forest. The cold kills faster than the thing in the dark.', '森の下に、消えた炉が四つ。闇にいるものより、寒さの方が早い。'), first: _('Chapter 1: The Forest', '第一章　樹海'), firstCard: _('Four stone foxes, and paths that will not stay where they are.', '四匹の石の狐と、同じ場所にいてくれない道。'),
  opener: _('The way in has frozen shut. Find four bundles of wood and light the four hearths.', '入り口は凍りついた。薪を四束見つけて、四つの炉に火を入れよう。'),
  parts: [_('a bundle of cedar', '杉の薪'), _('a bundle of cypress', '檜の薪'), _('a bundle of pine', '松の薪'), _('a bundle of birch', '樺の薪')], tags: ['杉', '檜', '松', '樺'],
  goal: _('hearths still cold', 'つの炉が、まだ冷たい'), carry: _('Take it to any cold hearth', '火のない炉へ運ぶ'), put: _('Lay the wood and light it', '薪を組んで、火をつける'), wrong: _('This one is already burning.', 'ここはもう燃えている。'), full: _('You have an armful already. Burn this first.', '両腕がふさがっている。先にこれを燃やそう。'),
  fitted: _('The fire takes. You can stop and get warm at it.', '火がついた。寒くなったら、ここで温まれる。'), ready: _('All four are burning. The ice in the north is starting to run.', '四つとも燃えている。北の氷が、溶けはじめた。'), finGoal: _('The ice in the north is melting', '北の氷が溶けるのを待つ'), finUse: '', finEarly: '',
  opened: _('The ice wall in the north is down. Go.', '北の氷の壁が崩れた。行こう。'), exitGoal: _('Out through the north, all of you', '全員で北の出口へ'),
  chill: _('You are getting cold. Find a fire, or stand close together.', '体が冷えてきた。火のそばか、仲間のそばへ。'), freeze: _('You cannot feel your hands. Fire, now.', '手の感覚がない。すぐに火へ。'), warmth: _('Warmth', '体温'), mark: ['寒', '寒'],
  death: { cold: ['凍', _('You sat down for a moment', '少しだけ、座った'), _('It was almost warm, at the end.', '最後は、暖かい気さえした。')] }, tally: null, found: _('Hearths lit', '火を入れた炉'),
};
export const STORY2 = {
  hint: _('It only ends if the ice cutters\' tablet leaves with you, and everybody walks out.', '氷切りの木札を持ち、全員で外へ出なければ、終わらない。'),
  kanji: '氷穴', place: _('Aokigahara, under the lava', '青木ヶ原　溶岩の下'), record: _('Search report', '捜索記録'),
  intro: [[.5, 5.4, '樹海の下には、夏でも溶けない氷がある。|Under the forest there is ice that does not melt, even in summer.'], [5.9, 10.3, '昔、氷を切り出す人たちが、ここで冬を越した。|Men who cut the ice once spent a winter down here.'], [10.8, 14.2, '火が消えた夜に、木がひとつ、中へ入ってきた。|The night their fires went out, a tree came in.'], [15, 17.8, 'さむい。火を、ください。|Cold. Please, a fire.']],
  relic: { take: _('Take the tablet', '木札を取る'), name: _('The ice cutters\' tablet', '氷切りの木札'), text: _('Four names on one board, and under them: "Keep it burning for whoever is last."', '一枚の札に四人の名。その下に「最後のひとりのために、火を絶やすな」。'), kind: 'tablet' },
  beats: [
    { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 1, from: _('Tally marks', '数え書き'), text: _('Blocks cut, blocks sold. Then only days. Then only the word "cold", many times.', '切った数、売った数。やがて日数だけになり、最後は「寒い」の字ばかりになる。'), fx: 'lamps' },
    { on: (e, s) => e.type === 'fit' && s.set >= 2, from: _('In the ice', '氷の中'), text: _('A hand, a lamp, a face turned up. He has been looking at the ceiling for ninety years.', '手と、ランプと、上を向いた顔。九十年、天井を見ている。'), fx: 'dark' },
    { on: (e, s) => e.type === 'fit' && s.set >= 3, from: _('Roots', '根'), text: _('They have come down through the rock. They stop a little way short of the fire.', '岩を割って下りてきた根が、火の少し手前で止まっている。'), fx: 'lamps' },
    { on: e => e.type === 'open', from: _('The north wall', '北の壁'), text: _('Air. It smells of leaves.', '風だ。葉のにおいがする。'), fx: 'bell' },
  ],
  ends: { true: [_('Daylight', '日の光'), _('You come up among ferns, into a warm morning. You leave the tablet where the sun reaches it. Four thin smokes rise from the ground, and go out together.', '羊歯の間から、暖かい朝へ出た。木札は日の当たるところに置いた。地面から細い煙が四筋上がり、一緒に消えた。'), _('Closed', '捜索終了')], cursed: [_('Daylight', '日の光'), _('You come up into a warm morning, and you cannot get warm. It is July.', '暖かい朝へ出た。なのに、いつまでも体が温まらない。もう、七月なのに。'), _('Still cold', '冷却中')], lost: [_('The fires are out', '火は消えた'), _('The guide shows visitors the ice through a rail. He does not say why it is a different shape this year.', '案内人は、柵ごしに氷を見せる。今年は形が違うわけを、言わない。'), _('Frozen', '凍結')] },
};
