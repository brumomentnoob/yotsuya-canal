// What happened here, in the order you are likely to find it out.
import { both as _, live } from './say.js';
import { OFUDA_CELLS, ofudaPose, floorY } from './map.js';
export const relicPlaces = () => OFUDA_CELLS.map((_, i) => { const p = ofudaPose(i), k = p.y - floorY(p.x, p.z) > 1 ? .34 : 0, x = p.x + Math.sin(p.ry) * k, z = p.z + Math.cos(p.ry) * k; return { x, z, y: k ? floorY(x, z) + .03 : p.y + .03, ry: p.ry + .5 }; });
export const STORY = {
  // One errand, four nights. Each thing you carry out tells you where to go next.
  1: live({
    kanji: '四谷怪談', place: _('First night: the canal quarter, Yotsuya', '第一夜　四谷、堀端'), record: _('Temple record', '寺の記録'),
    // from, to (seconds into the opening), words; anything after | is the translation
    intro: [[0.4, 4.4, _('Iemon poisoned his wife Oiwa and gave her to this canal. The temple has sent you to lay her to rest.', '伊右衛門は妻のお岩に毒を盛り、この堀へ流した。あなたは寺の使いとして、彼女を弔いに来た。')], [10.6, 14.4, _('この恨み、晴らさでおくべきか|This grudge: how could I leave it unpaid?', 'この恨み、晴らさでおくべきか')], [15.6, 18.2, _('Five ofuda will open her gate. Do not hold her gaze.', '五枚の御札で、門が開く。彼女の目を見つめないこと。')]],
    relic: { take: _('Take her comb', '櫛を取る'), name: _("Oiwa's comb", 'お岩の櫛'), text: _('Her comb. The hair in the teeth is still wet. There is a crest on the back: a house, and a lake.', '彼女の櫛。歯に残る髪は、まだ濡れている。裏に紋がある。湖と、屋敷。'), kind: 'comb' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && s.held + s.seals >= 1, from: _('On the back of the ofuda', '御札の裏'), text: _('"We heard her asking for something. All night. We closed the shutters."', '「あの人は一晩じゅう、何かを尋ねていた。私たちは雨戸を閉めた」'), fx: 'lamps' },
      { on: (e, s) => e.type === 'pickup' && s.held + s.seals >= 3, from: _("A pharmacist's receipt", '薬屋の受取'), text: _('"One jar, for the complexion. Paid by the husband." Her comb is lying somewhere in the quarter. The temple will want to see it.', '「血の道の薬、一瓶。払いは夫」。彼女の櫛が、この町のどこかに落ちている。寺へ持ち帰ろう。'), fx: 'doors' },
      { on: e => e.type === 'seal', from: _('The gate', '門'), text: _('The ink runs as you press it down. She has started going back to the places you have been.', '押し当てると、墨がにじんだ。彼女は、あなたの通った場所を辿りはじめた。'), fx: 'bell' },
      { on: e => e.type === 'gate', from: _('A voice behind the rain', '雨の向こうの声'), text: _('"Iemon? Is that you, leaving?"', '「伊右衛門様。もう、お発ちですか」'), fx: 'dark' },
    ],
    hint: _('Bring her comb out, all of you together, and it will tell you where to go next.', '櫛を持って全員で帰れば、次に行くべき場所がわかる。'),
    ends: { true: [_('The first thing comes home', 'ひとつめの品'), _('The priest dries the comb and turns it over. He knows the crest. "The house by the lake. Iemon locked the rest of her things in there, and then he let the water in."', '住職は櫛を拭き、裏を返した。紋に見覚えがあるという。「湖の屋敷だ。伊右衛門は残りの品をそこに閉じ込め、水を入れた」'), _('Next: the house by the lake', '次は、湖の屋敷')], cursed: [_('You reach the morning side', '朝の側へ'), _('You are out, with nothing to show the priest. That night, in your own comb, there is one long wet hair.', '外へ出た。だが、寺へ見せるものがない。その夜、あなたの櫛に、長く濡れた髪が一本。'), _('Oiwa: still walking', 'お岩：まだ歩いている')], lost: [_('The canal keeps you', '堀に沈む'), _('At dawn they find a paper lantern floating under the bridge, still lit.', '夜明け、橋の下に提灯がひとつ浮いていた。まだ、灯っていた。'), _('Oiwa: still walking', 'お岩：まだ歩いている')] },
  }),
  2: live({
    kanji: '沈む屋敷', place: _('Second night: the house by the lake', '第二夜　湖の屋敷'), record: _('Temple record', '寺の記録'),
    intro: [[0.4, 2.8, _('The crest on her comb led you here.', '櫛の紋を辿って、ここへ来た。')], [2.9, 5.4, _('堤が切れるぞ！走れ！|The dam is going! Run!', '堤が切れるぞ！走れ！')], [10.0, 13.4, _('Iemon drowned the house so that nobody would find what he kept in it.', '伊右衛門は屋敷を沈めた。中の物を、誰にも見られないように。')], [14.4, 18.2, _('Burn her four heirlooms at the altar. She comes up through the water, so listen before you wade.', '四つの形見を祭壇で焚き上げる。彼女は水から来る。踏み込む前に、耳を澄ますこと。')]],
    relic: { take: _("Take the husband's letter", '夫の手紙を取る'), name: _("Iemon's confession", '伊右衛門の告白'), text: _('"I did it for a house with a garden. Now I have sold her story to the Kawabata-za. Let them pay to look at her."', '「庭のある家が欲しかった。今度は、あれの話を川端座に売った。金を払って見ればいい」'), kind: 'letter' },
    beats: [
      { on: e => e.type === 'pickup', from: _('Scratched inside the lid', '蓋の裏の引っかき傷'), text: _('"She sold her mother\'s things to pay for his medicine. He sold hers to pay for the wedding."', '「あの人は母の形見を売り、夫の薬を買った。夫はあの人の物を売り、婚礼の金にした」'), fx: 'lamps' },
      { on: e => e.type === 'brazier', from: _('The first fire', '最初の火'), text: _('The light finds a cradle, still in its wrapping. Iemon wrote one letter in this room. It is still here.', '灯りの中に、包みも解かれていない揺り籠。伊右衛門はこの家で手紙を一通書いた。まだ、ここにある。'), fx: 'doors' },
      { on: e => e.type === 'toll', from: _('Under the bell', '鐘の下'), text: _('It was cast from her mirror. That is why she turns her face away from it.', 'この鐘は、彼女の鏡を鋳つぶしたもの。だから彼女は、顔をそむける。'), fx: 'bell' },
      { on: e => e.type === 'gate', from: _('The lake', '湖'), text: _('The dam goes with a sound like a long breath out.', '堤が切れた。長く息を吐くような音だった。'), fx: 'dark' },
    ],
    hint: _('Bring the letter out, all of you together, and it will tell you where to go next.', '手紙を持って全員で帰れば、次に行くべき場所がわかる。'),
    ends: { true: [_('The second thing comes home', 'ふたつめの品'), _('You read the letter to the priest. He is quiet for a long time. "He sold her to a theatre," he says. "The last performance is tomorrow."', '手紙を読み上げると、住職は長く黙った。「芝居小屋に売ったのか。千秋楽は、明日だ」'), _('Next: the Kawabata-za', '次は、川端座')], cursed: [_('Across the bridge', '橋を渡る'), _('By noon there is only a lake, and the top beam of a torii. That night your bath is full before you run it.', '昼には湖と、鳥居の笠木だけが残った。その夜、風呂桶は、湯を張る前から満ちていた。'), _('The lake: rising', '湖：水位上昇')], lost: [_('The manor keeps you', '屋敷に残る'), _('When the water drops in spring they find a lantern in the lowest room, and wet footprints around it.', '春、水が引くと、一番低い部屋に提灯があった。まわりに、濡れた足跡。'), _('The lake: rising', '湖：水位上昇')] },
  }),
  3: live({
    kanji: '千秋楽', place: _('Third night: the Kawabata-za', '第三夜　川端座'), record: _('Temple record', '寺の記録'),
    intro: [[0.4, 3.0, _('Iemon sold her story to this theatre. Every night the house was full.', '伊右衛門は、彼女の話をこの小屋に売った。毎晩、満員だった。')], [3.4, 7.0, _('東西、東西。四谷怪談、千秋楽にござります。|Hear, hear! Tonight, the last night of the Yotsuya ghost story.', '東西、東西。四谷怪談、千秋楽にござります。')], [8.0, 10.6, _('It burned before the last scene. She has been waiting in the wings ever since.', '最後の場の前に、小屋は焼けた。彼女は今も、舞台袖で待っている。')], [14.6, 18.2, _('Light five candles at the front of the stage. When the clappers beat, the scenery moves.', '舞台の前に、蝋燭を五本ともすこと。柝が鳴れば、道具が動く。')]],
    relic: { take: _('Take the torn page', '破れた台本を取る'), name: _('The last page', '最後の一枚'), text: _('Torn out of the script. In it nobody screams. She only asks somebody to say her name. In the margin, in Iemon\'s hand: "Burn this. Send the money to Snake Mountain."', '台本から破り取られた頁。誰も悲鳴をあげない。彼女はただ、名前を呼んでほしいと言う。余白に伊右衛門の字。「焼き捨てよ。金は蛇山へ送れ」'), kind: 'letter' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && s.held + s.seals >= 1, from: _('A playbill', '芝居の番付'), text: _('"Thirty nights, and never an empty seat." Under it, in another hand: "Nobody went to her grave."', '「三十日、空席なし」。その下に、別の筆で。「誰も墓に参らなかった」'), fx: 'lamps' },
      { on: e => e.type === 'turn', from: _('The stage hand', '道具方'), text: _('"She was quicker than any of us. The scene changed, and she was already in the next one."', '「あの方は、誰より早かった。場が変わると、もう次の場に立っていた」'), fx: '' },
      { on: e => e.type === 'seal', from: _('The seats', '客席'), text: _('Somebody has come in and sat down. The script had one more page. It is still in the building.', '誰かが入ってきて、座った。台本には、もう一枚あった。まだこの小屋のどこかにある。'), fx: 'doors' },
      { on: e => e.type === 'gate', from: _('From the back row', '大向こうから'), text: _('Out of the dark, one voice, calling her name the way they call an actor\'s.', '暗闇から、ひと声。役者を呼ぶように、彼女の名を呼んだ。'), fx: 'bell' },
    ],
    hint: _('It only ends if the last page leaves with you, and everybody walks out.', '最後の一枚を持って、全員で外へ出れば、終わる。'),
    ends: { true: [_('The third thing comes home', 'みっつめの品'), _('Now the temple has the comb, the confession and the last page. All she needs is a grave with her name on it. Then, in the night, somebody breaks the temple door, and there are footprints in the snow, going up Snake Mountain.', '寺に、櫛と、告白と、最後の一枚がそろった。あとは、名を刻んだ墓だけ。だがその夜、寺の戸が破られた。雪の上に、蛇山へ登る足跡。'), _('Next: Snake Mountain', '次は、蛇山')], cursed: [_('Out by the little door', '木戸の外へ'), _('You are out. In the morning there is a playbill under your door. Your name is on it, third from the left.', '外へ出た。朝、戸口に番付が一枚落ちている。左から三番目に、あなたの名があった。'), _('The run: extended', '興行：日延べ')], lost: [_('A full house', '大入り'), _('In the morning somebody counts the seats. There is one more than yesterday, and it is warm.', '朝、誰かが席を数える。昨日よりひとつ多い。そして、まだ温かい。'), _('The run: extended', '興行：日延べ')] },
  }),
  4: live({
    kanji: '蛇山庵室', place: _('Last night: Snake Mountain', '最後の夜　蛇山'), record: _('Temple record', '寺の記録'),
    intro: [[0.4, 3.8, _('The temple was robbed tonight: her comb, his confession, the last page. Her name tablet too.', '今夜、寺が荒らされた。櫛、告白、最後の一枚。そして、彼女の位牌まで。')], [4.6, 8.2, _('来るな。来るな、お岩。|Stay away. Stay away from me, Oiwa.', '来るな。来るな、お岩。')], [9.4, 13.2, _('Iemon has been hiding up here for years. As long as she has no grave, she cannot tell him from anybody else.', '伊右衛門は、何年もここに隠れている。墓がないかぎり、彼女には誰が誰だかわからない。')], [14.6, 18.2, _('Lay all four on her grave, and call her name three times. In the snow, she follows footprints.', '四つの品を墓に供え、名を三度呼ぶこと。雪の上では、足跡を辿ってくる。')]],
    relic: { take: _('Take the small charm', '小さなお守りを取る'), name: _('A charm for a newborn', '赤子のお守り'), text: _('She sewed it before the medicine came. She was never asking for a mirror. All those nights, she was asking where the child was.', '薬が届く前に、縫ったもの。鏡を探していたのではない。あの夜ごと、彼女は我が子の居場所を尋ねていた。'), kind: 'charm' },
    beats: [
      { on: e => e.type === 'pickup', from: _('Behind the paper door', '障子の向こう'), text: _('A man is praying, very fast. When you slide the door there is only a robe, sitting up by itself.', '男が早口で念仏を唱えている。戸を引くと、着物だけが座っていた。'), fx: 'lamps' },
      { on: e => e.type === 'squall', from: _('On the wind', '風の中'), text: _('Not her voice. Something much smaller, crying. She sewed a charm for it once. It is somewhere on this mountain.', '彼女の声ではない。もっと小さな、泣き声。昔、そのために縫ったお守りが、この山のどこかにある。'), fx: '' },
      { on: e => e.type === 'laid', from: _('The stone', '墓石'), text: _('The snow slides off it. Somebody has cut one name there, very badly, and then stopped. お岩.', '雪が滑り落ちた。拙い字で、名前だけが彫られ、そこで終わっている。「お岩」'), fx: 'bell' },
      { on: e => e.type === 'named', from: _('From the hermitage', '庵室から'), text: _('The praying stops.', '念仏が、止んだ。'), fx: 'dark' },
    ],
    hint: _('She has her grave. But something small is still up there. Find the charm, and bring everybody down.', '墓はできた。だが、小さなものがまだ残っている。お守りを見つけ、全員で山を下りること。'),
    ends: { true: [_('The snow stops', '雪がやむ'), _('You leave the charm on the stone, beside her name. In the morning there are two sets of footprints going down the mountain together. One of them is very small.', '墓石の、名前の横にお守りを置いた。朝、山を下りてゆく足跡が二つ。並んでいて、ひとつは、とても小さい。'), _('Oiwa: at rest', 'お岩：成仏')], cursed: [_('Down the mountain', '山を下りる'), _('She has a grave now, and a name. But all the way down, behind you, something small is crying.', '彼女には墓があり、名前がある。だが下りる道のあいだずっと、背後で、小さな泣き声がしている。'), _('Oiwa: at rest. The child: not found', 'お岩：成仏。赤子：行方知れず')], lost: [_('Snake Mountain', '蛇山'), _('By morning the snow has filled every footprint, yours as well.', '朝までに、雪がすべての足跡を埋めた。あなたのものも。'), _('Oiwa: still walking', 'お岩：まだ歩いている')] },
  }),
};
