import { both as _ } from './say.js';
export const TEXT2 = {
  name: _('Chapter 2: Under the Dam', '第二章　ダムの底'), card: _('Four valve wheels, and a siren. When it sounds, get up off the floor.', '失われたハンドル四つと、サイレン。鳴ったら、高いところへ。'), first: _('Chapter 1: The Tunnel', '第一章　隧道'), firstCard: _('Your car is in pieces, and the pieces are on the far side.', '車は部品にされ、部品は隧道の向こうにある。'),
  opener: _('The way out is under water. Find the four valve wheels and open the four valves.', '出口は水の下だ。四つのハンドルを見つけて、四つの弁を開けよう。'),
  parts: [_('valve wheel number one', '一番のハンドル'), _('valve wheel number two', '二番のハンドル'), _('valve wheel number three', '三番のハンドル'), _('valve wheel number four', '四番のハンドル')], tags: ['壱', '弐', '参', '肆'],
  goal: _('valves still shut', 'か所の弁が、まだ閉じている'), carry: _('Fit it to the valve with the same number', '同じ番号の弁に取り付ける'), put: _('Fit the wheel and open the valve', 'ハンドルを付けて、弁を開ける'), wrong: _('It does not fit. Look for the same number.', '合わない。同じ番号の弁を探そう。'), full: _('These are cast iron. One at a time.', '鋳物で重い。運べるのは一度にひとつだけ。'),
  fitted: _('The pipe shakes, and water runs somewhere below.', '管が震え、足の下で水が走りだした。'), ready: _('All four are open. Pull the lever in the control room, in the north.', '四つとも開いた。北の操作室で、レバーを引こう。'), finGoal: _('Pull the lever in the control room', '北の操作室でレバーを引く'), finUse: _('Pull the lever', 'レバーを引く'), finEarly: _('Nothing. The valves have to be open first.', '動かない。先に弁を開けなければ。'),
  opened: _('The gate in the east is up. Get out before the water comes back.', '東の水門が上がった。水が戻る前に出よう。'), exitGoal: _('Get out by the east gate, all of you', '全員で東の水門から外へ'),
  siren: _('The siren. Climb onto a platform or into a room, now.', 'サイレンだ。台の上か、部屋の中へ。急いで。'), flood: _('The water is here. Stay up.', '水が来た。上から下りないで。'), drain: _('It is going down.', '水が引いていく。'), mark: ['警', '水'], away: _('You are high enough here', 'ここなら水は届かない'), low: _('Get higher', 'もっと高いところへ'),
  death: { flood: ['水', _('The water took you', '水にのまれた'), _('Down here nobody hears a siren stop.', 'ここでは、サイレンの終わりを誰も聞かない。')] }, tally: null, found: _('Valves opened', '開けた弁'),
};
export const STORY2 = {
  hint: _('It only ends if the inspector\'s letter leaves with you, and everybody walks out.', '検査員の手紙を持ち、全員で外へ出なければ、終わらない。'),
  kanji: '犬鳴堰堤', place: _('Inunaki dam, inspection gallery', '犬鳴ダム　監査廊'), record: _('Works record', '工事記録'),
  intro: [[.5, 5.4, '村は、ダムの底に沈んだことになっている。|On paper, the village is at the bottom of the reservoir.'], [5.9, 10.2, '水をためる前に、誰もいないか確かめる係がいた。|Before they let the water in, one man had to make sure nobody was left.'], [10.7, 14.2, '彼は「無人」と書いた。犬が鳴いていた。|He wrote "nobody". The dogs were still barking.'], [15, 17.8, '放流します。ただちに、離れてください。|Water will be released. Leave at once.']],
  relic: { take: _('Take the letter', '手紙を取る'), name: _('The inspector\'s letter', '検査員の手紙'), text: _('"I heard them and I signed. If anybody reads this, open the gate and let them go down the river with the rest of us."', '「聞こえていたのに、判を押した。これを読む人へ。水門を開けて、あの人たちも川へ行かせてやってください」'), kind: 'letter' },
  beats: [
    { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 1, from: _('Painted on the wall', '壁の文字'), text: _('Height marks, one a year. Children\'s names beside them, and then only water levels.', '年ごとの背くらべの跡。子どもの名前が並び、途中からは水位だけになる。'), fx: 'lamps' },
    { on: (e, s) => e.type === 'fit' && s.set >= 2, from: _('Works log', '作業日誌'), text: _('"Knocking from inside the wall, east gallery. Foreman says pipes. We poured the next section."', '「東の廊下、壁の中から叩く音。監督は配管だと言う。次の区画を打設した」'), fx: 'dark' },
    { on: (e, s) => e.type === 'fit' && s.set >= 3, from: _('In the pipe', '管の中'), text: _('A dog, a long way off. Then another, answering.', '遠くで犬が鳴いた。別の犬が、それに答えた。'), fx: 'lamps' },
    { on: e => e.type === 'open', from: _('The gate', '水門'), text: _('It has not been opened since the day it was finished.', '完成した日から、一度も開いたことがない。'), fx: 'bell' },
  ],
  ends: { true: [_('The gate is open', '開門'), _('You walk out onto the riverbank with the water round your ankles. Behind you, for a long time, people come out one after another, and none of them leave footprints.', '足首まで水につかって、河原へ出た。後ろから、長いあいだ、ひとりまたひとりと誰かが出てくる。足跡は、ひとつも残らない。'), _('Drained', '排水完了')], cursed: [_('The gate is open', '開門'), _('You are on the road before it is light. All the way home there is a dog behind you, and you never once see it.', '夜が明ける前に道へ出た。家までずっと、後ろに犬がいる。一度も、姿は見えない。'), _('Leaking', '漏水あり')], lost: [_('Nobody inside', '無人'), _('The morning inspection finds a lantern in the drain. In the log, somebody writes "nobody".', '朝の点検で、排水溝から提灯が見つかった。日誌には「無人」と書かれた。'), _('Filling', '貯水中')] },
};
