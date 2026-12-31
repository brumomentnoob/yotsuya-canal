// What happened here, in the order you are likely to find it out.
import { both as _, live } from './say.js';
import { SPOTS, floorY, chapter } from './map.js';
export const relicPlaces = () => SPOTS.map(s => ({ x: s.x, z: s.z, y: floorY(s.x, s.z) + (chapter > 1 ? .315 : .3), ry: s.ry + .4 }));
export const STORY = {
  1: {
    kanji: '口裂け女', place: 'Gifu, summer 1979', record: 'Police file 79-1206',
    // from, to (seconds into the opening), words; anything after | is the translation
    intro: [[0.3, 3.9, "Gifu, summer 1979. The last train home leaves in one minute."], [4.7, 8.0, "ドアが閉まります。ご注意ください。|The doors are closing. Please stand clear."], [8.6, 11.6, "Children here walk home in groups now, because of a woman in a gauze mask."], [12.0, 16.2, "If she asks whether she is pretty: never yes, never no. Say \"so-so\", and walk."]],
    relic: { take: 'Take the photograph', name: 'Her photograph', text: 'A young woman outside a clinic, laughing, no mask. On the back: "Before. I was, wasn\'t I?"', kind: 'photo' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && e.kind === 'coin' && s.coins >= 1, from: 'A transistor radio', text: '"...seen again tonight, near the crossing. Police ask that you do not speak to her."', fx: 'lamps' },
      { on: (e, s) => e.type === 'pickup' && e.kind === 'coin' && s.coins >= 3, from: 'A school notice', text: '"She was a patient. It was meant to make her beautiful." Somebody kept a photograph of her from before.', fx: 'doors' },
      { on: e => e.type === 'call', from: 'The operator', text: '"A taxi, yes. Is the lady behind you riding too?"', fx: 'dark' },
      { on: e => e.type === 'taxi', from: 'The car radio', text: '"...found at the crossing. The mask was folded beside the road." She is still behind you.', fx: 'bell' },
    ],
    ends: { true: ['You are driven home', 'You leave the photograph in the phone box, face up. In the mirror she stops, picks it up, and does not follow.', 'Case: closed'], cursed: ['The taxi pulls away', 'The driver asks if you want the heater on. Then he turns round. "Tell me honestly," he says.', 'Case: open'], lost: ['She walks home alone', 'In the morning there is a white gauze mask on the wet road, folded very neatly.', 'Case: open'] },
  },
  2: {
    kanji: '深夜診療所', place: 'Saeki Cosmetic Clinic', record: 'Patient record 0412',
    // from, to (seconds into the opening), words; anything after | is the translation
    intro: [[0.4, 3.3, "Saeki Clinic, 1968. One patient, one operation."], [3.5, 6.7, "佐伯先生、手術室へお急ぎください。|Dr. Saeki, please hurry to the operating theatre."], [11.2, 13.3, "It closed that night. Every night since, one lamp is on."], [13.6, 16.2, "Three keys and the power open the fire escape. She hunts by light and noise."]],
    relic: { take: 'Take the patient card', name: 'Patient card 0412', text: 'The real card. "Patient asked to stop. Continued." It has her name on it.', kind: 'card' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && e.kind === 'key' && s.coins >= 1, from: 'A dictation tape', text: '"Patient 0412. She keeps asking for a mirror. I have had them all taken down."', fx: 'lamps' },
      { on: e => e.type === 'breaker', from: 'The intercom', text: '"Doctor, the patient in two is awake." The file they published was false. The real card is still in the building.', fx: 'doors' },
      { on: (e, s) => e.type === 'pickup' && e.kind === 'key' && s.coins >= 3, from: 'The waiting room', text: 'The number board clicks over by itself. Now serving: 0413. That is you.', fx: 'dark' },
      { on: e => e.type === 'exit', from: 'The intercom', text: '"Doctor? They are leaving before I have shown them."', fx: 'bell' },
    ],
    ends: { true: ['Up onto the roof', 'The card is in the morning paper, with her name. Below you, the one lit window goes dark.', 'Record: corrected'], cursed: ['Up onto the roof', 'You are out. A week later a letter comes: your appointment has been confirmed.', 'Record: falsified'], lost: ['The clinic is open', 'In the morning the door is locked, as it has been for eleven years. The chair is still warm.', 'Record: falsified'] },
  },
  3: live({
    kanji: '閉店後', place: _('Kagamiya Department Store, Gifu', '鏡屋百貨店、岐阜'), record: _('Staff file 68-17', '従業員名簿 68-17'),
    intro: [[0.4, 3.2, _('Before the clinic, before the mask, she sold lipstick here.', '診療所より前、マスクより前、彼女はここで口紅を売っていた。')], [3.6, 8.6, _('本日は、ご来店ありがとうございました。間もなく閉店の時間です。|Thank you for visiting us today. The store will now close.', '本日は、ご来店ありがとうございました。間もなく閉店の時間です。')], [9.6, 13.4, _('A customer told her she would be pretty, if only she smiled more.', 'ある客が言った。もっと笑えば、きれいなのに。')], [14.6, 18.2, _('Put her four things back on her counter. When the lights come on again, count the dummies.', '四つの品を、彼女の売り場へ。明かりが戻ったら、マネキンを数えること。')]],
    relic: { take: _('Take the customer card', 'お客様カードを取る'), name: _('A customer card, 1968', '昭和四十三年のお客様カード'), text: _('"The young lady at cosmetics was very kind to my mother. Please tell her so." Stamped: received. Nobody told her.', '「化粧品売り場の方が、母にとても親切でした。どうかお伝えください」。受付印がある。誰も、伝えなかった。'), kind: 'card' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && s.coins >= 1 && !['candy', 'pomade'].includes(e.kind), from: _('A staff notice', '従業員への通知'), text: _('"Smile until the last customer has left the building."', '「最後のお客様が建物を出られるまで、笑顔で」'), fx: 'lamps' },
      { on: e => e.type === 'chime', from: _('The night watchman\'s book', '警備員の日誌'), text: _('"Twenty-four dummies on the plan. I counted twenty-five. I am not going to count again."', '「図面では二十四体。数えたら二十五体。もう数えない」'), fx: '' },
      { on: e => e.type === 'laid', from: _('Under the counter', '売り場の下'), text: _('Her place has been dusted every day for eleven years. A card with her name on it is still somewhere in the store.', '十一年間、毎日埃が払われていた。彼女の名を書いたカードが、まだ店のどこかにある。'), fx: 'doors' },
      { on: e => e.type === 'shutter', from: _('The loudspeaker', '館内放送'), text: _('"A customer is asking for a member of staff at cosmetics."', '「化粧品売り場の係の方、お客様がお呼びです」'), fx: 'dark' },
    ],
    hint: _('It only ends if the customer card leaves with you, and everybody walks out.', 'お客様カードを持って、全員で外へ出れば、終わる。'),
    ends: { true: [_('Somebody tells her', '伝えられた言葉'), _('You read the card aloud through the shutter. Inside, for the first time, she does not ask anything. The lights go out one floor at a time.', 'シャッター越しに、カードを読み上げる。彼女は初めて、何も尋ねなかった。一階ずつ、明かりが消えていく。'), _('Employee: thanked', '従業員：感謝')], cursed: [_('Out on the pavement', '歩道の上'), _('You are out. In the window behind you there is a new dummy, wearing your clothes.', '外へ出た。背後のショーウインドウに、新しいマネキンが一体。あなたの服を着ている。'), _('Employee: on duty', '従業員：勤務中')], lost: [_('The store opens at ten', '開店は十時'), _('In the morning the staff count the dummies, and order one more red coat.', '朝、店員がマネキンを数える。そして赤いコートを、もう一着注文する。'), _('Employee: on duty', '従業員：勤務中')] },
  }),
};
