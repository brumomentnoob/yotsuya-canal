import { both as _ } from './say.js';
export const TEXT2 = {
  name: _('Chapter 2: The Branch School', '第二章　分校'), card: _('Four name tags, four classrooms. When the voice stops singing, do not move.', '名札を四つ、四つの教室へ。歌がやんだら、動いてはいけない。'), first: _('Chapter 1: The Village', '第一章　村'), firstCard: _('Four torn pages, one key, and the way back out.', '破れた帳面四枚と鍵ひとつ。そして、帰り道。'),
  opener: _('Four name tags are lost in this school. Pin each one to the desk of its own class.', '校舎のどこかに、名札が四つ落ちている。それぞれの組の教卓へ返そう。'),
  parts: [_('the first-year name tag', '一年生の名札'), _('the second-year name tag', '二年生の名札'), _('the third-year name tag', '三年生の名札'), _('the fourth-year name tag', '四年生の名札')], tags: ['一', '二', '三', '四'],
  goal: _('name tags still lost', '枚の名札が、まだ見つからない'), carry: _('Take it to the desk with the same number', '同じ数字の教室の、教卓へ返す'), put: _('Pin the tag to the desk', '名札を返す'), wrong: _('This is not their classroom. Look for the same number.', 'この組の子ではない。同じ数字の教室を探そう。'), full: _('One name at a time. Take this one back first.', '一度に持てるのはひとり分だけ。先にこれを返そう。'),
  fitted: _('A chair is pulled in, by nobody.', 'だれもいない席で、椅子を引く音がした。'), ready: _('Everybody is here. Ring the bell in the staff room.', '全員そろった。職員室の鐘を鳴らそう。'), finGoal: _('Ring the bell in the staff room', '職員室の鐘を鳴らす'), finUse: _('Ring the bell', '鐘を鳴らす'), finEarly: _('It is not time to go home. Somebody is still missing.', 'まだ帰る時間ではない。足りない子がいる。'),
  opened: _('School is over. The front door is open. Run.', '下校の時間。昇降口が開いた。走れ。'), exitGoal: _('Get out by the front door, all of you', '全員で昇降口から外へ'),
  sing: _('Someone is singing. Get ready to stop.', '歌が始まった。止まる用意を。'), look: _('Do not move', '動くな'), safe: _('It has turned away again.', 'また、向こうを向いた。'), caught: _('It saw you move.', '動いたのを、見られた。'), mark: ['歌', '止'],
  death: {}, tally: _('Seen moving', '動いたのを見られた'), found: _('Names returned', '返した名札'),
};
export const STORY2 = {
  hint: _('It only ends if the class photograph leaves with you, and everybody walks out.', '学級写真を持ち、全員で外へ出なければ、終わらない。'),
  kanji: '分校', place: _('Sugisawa branch school, closed 1938', '杉澤村分校　昭和十三年閉校'), record: _('Attendance book', '出席簿'),
  intro: [[.5, 5.6, '村の下に、分校がひとつあった。|Below the village there was a branch school.'], [6, 10.4, 'あの夜、先生は子どもたちに言った。声が聞こえたら、動いてはいけない。|That night the teacher told the children: when you hear the voice, do not move.'], [10.9, 14.2, 'だれも、もういいと言わなかった。|Nobody ever told them they could stop.'], [15, 17.8, '出席を、とります。|I will now call the names.']],
  relic: { take: _('Take the photograph', '写真を取る'), name: _('The class photograph', '学級写真'), text: _('Nineteen children and a teacher. On the back: "All present." The date is the day after.', '子どもが十九人と、先生がひとり。裏に「全員出席」。日付は、事件の翌日。'), kind: 'photo' },
  beats: [
    { on: (e, s) => e.type === 'pickup' && e.kind === 'part' && s.did >= 1, from: _('Attendance book', '出席簿'), text: _('Every box is filled in, for every day since. In the same hand.', 'あの日からずっと、毎日の欄が埋まっている。すべて同じ筆跡で。'), fx: 'lamps' },
    { on: (e, s) => e.type === 'fit' && s.set >= 2, from: _('On the blackboard', '黒板'), text: _('"He looks for whatever moves. So we do not move." The chalk is new.', '「動くものを さがしにくる。だから うごかない」　白墨は、まだ新しい。'), fx: 'dark' },
    { on: (e, s) => e.type === 'fit' && s.set >= 3, from: _('Teacher\'s diary', '先生の日誌'), text: _('"I locked the front door from outside, and I lay down against it. He will have to move me first."', '「昇降口に外から鍵をかけ、その前に横になった。通るなら、私をどけてからだ」'), fx: 'lamps' },
    { on: e => e.type === 'open', from: _('The corridor', '廊下'), text: _('Nineteen pairs of feet are running the same way as you.', '十九人分の足音が、同じ方へ走っていく。'), fx: 'bell' },
  ],
  ends: { true: [_('School is over', '下校'), _('Small feet run past you, out of the door and down the hill. You put the photograph on the step. In the morning there is nobody in it but the teacher, and she is smiling.', '小さな足音が、あなたを追い越して坂を下りていく。写真を石段に置いた。朝になると、写っているのは先生だけで、先生は笑っていた。'), _('Closed', '閉校')], cursed: [_('School is over', '下校'), _('You are down the hill before you count. There is one name tag pinned to your coat, and it is yours.', '坂を下りきって、ふと気づく。上着に名札がひとつ付いている。あなたの名前だ。'), _('One absent', '欠席一名')], lost: [_('All present', '全員出席'), _('In the morning the attendance book has been filled in again. There are more names than there were.', '翌朝、出席簿はまた埋まっていた。名前が、増えている。'), _('Still open', '開校中')] },
};
