// What happened here, in the order you are likely to find it out.
import { SPOTS, floorY, chapter } from './map.js';
export const relicPlaces = () => SPOTS.map(s => ({ x: s.x, z: s.z, y: floorY(s.x, s.z) + (chapter === 2 ? .315 : .3), ry: s.ry + .4 }));
export const STORY = {
  1: {
    kanji: '口裂け女', place: 'Gifu, summer 1979', record: 'Police file 79-1206',
    intro: ['Gifu, 1979. The schools send children home in groups, because of a woman in a gauze mask.', 'She asks if she is pretty. The answer is what she is waiting for.', 'You missed the last train. Five ten-yen coins will bring a taxi to the phone box up the hill.', 'Yes is wrong. No is worse. Say "so-so", then walk. Never let anyone wait for the taxi alone.'],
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
    intro: ['Saeki Clinic closed in 1968, after one operation. Every night since, one lamp is on.', 'Dr Saeki cut a woman\'s face and wrote that the patient was satisfied.', 'The door locks behind visitors. Three keys and the power will open the fire escape.', 'She hunts by light and noise. In a blackout, stand still. Shut the fire doors behind each other, not on each other.'],
    relic: { take: 'Take the patient card', name: 'Patient card 0412', text: 'The real card. "Patient asked to stop. Continued." It has her name on it.', kind: 'card' },
    beats: [
      { on: (e, s) => e.type === 'pickup' && e.kind === 'key' && s.coins >= 1, from: 'A dictation tape', text: '"Patient 0412. She keeps asking for a mirror. I have had them all taken down."', fx: 'lamps' },
      { on: e => e.type === 'breaker', from: 'The intercom', text: '"Doctor, the patient in two is awake." The file they published was false. The real card is still in the building.', fx: 'doors' },
      { on: (e, s) => e.type === 'pickup' && e.kind === 'key' && s.coins >= 3, from: 'The waiting room', text: 'The number board clicks over by itself. Now serving: 0413. That is you.', fx: 'dark' },
      { on: e => e.type === 'exit', from: 'The intercom', text: '"Doctor? They are leaving before I have shown them."', fx: 'bell' },
    ],
    ends: { true: ['Up onto the roof', 'The card is in the morning paper, with her name. Below you, the one lit window goes dark.', 'Record: corrected'], cursed: ['Up onto the roof', 'You are out. A week later a letter comes: your appointment has been confirmed.', 'Record: falsified'], lost: ['The clinic is open', 'In the morning the door is locked, as it has been for eleven years. The chair is still warm.', 'Record: falsified'] },
  },
};
