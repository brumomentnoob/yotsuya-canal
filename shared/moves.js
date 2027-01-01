// Every fighter and every blow. The server uses this to decide what happens; the page uses the same numbers to start a move the moment a button goes down.
// w: wind-up, a: when it can hurt, r: recovery (seconds). po: poise damage. arc: half angle. step: [from, to, metres a second]. cut: how much of the recovery must pass before another move.
export const S = { FREE: 0, MOVE: 1, GUARD: 2, DODGE: 3, HURT: 4, KNOCK: 5, RISE: 6, STUN: 7, GRABBED: 8, DOWN: 9, DEAD: 10, CHAN: 11 };
export const B = { LIGHT: 1, HEAVY: 2, DODGE: 4, Q: 8, E: 16, F: 32, RUN: 64 };
export const PARRY = .2, DODGE_T = .52, IFRAME = [.03, .36];
const m = (w, a, r, dmg, po, reach, arc, o = {}) => ({ w, a, r, dmg, po, reach, arc, type: 'cone', kb: 3, cut: .25, ...o });
export const MOVES = {
  // Kuchisake-onna: two pairs of shears, never still
  kL1: m(.13, .09, .24, 46, 12, 2.5, 1.0, { step: [.02, .2, 6], next: 'kL2' }),
  kL2: m(.11, .09, .24, 46, 12, 2.5, 1.0, { step: [.02, .2, 6], next: 'kL3' }),
  kL3: m(.12, .16, .28, 36, 9, 2.6, 1.1, { step: [.02, .25, 7], next: 'kL4', every: .07 }),
  kL4: m(.20, .11, .42, 94, 26, 2.8, 1.4, { step: [.05, .3, 8], kb: 7, heavy: 1, cut: .5 }),
  kH: m(.38, .12, .46, 112, 34, 2.7, .8, { step: [.2, .48, 8], kb: 6, heavy: 1, bleed: 5, steal: .5, cut: .55, pierce: .25 }),
  kQ: m(.20, .20, .36, 96, 24, 2.1, 1.2, { step: [.18, .40, 34], kb: 5, heavy: 1, cd: 6, far: 11, ghost: 1 }),
  kE: m(.26, .06, .36, 50, 12, 0, 0, { type: 'proj', n: 3, fan: .16, speed: 27, rad: .35, life: 1.0, cd: 7, shot: 'shears' }),
  kF: m(.62, .12, .5, 20, 10, 10, 1.25, { type: 'flash', cd: 14, say: 'kirei', slow: .3 }),
  // Oiwa: reach, patience, and nowhere to stand
  oL1: m(.20, .12, .28, 62, 14, 4.6, .75, { next: 'oL2', whip: 1, step: [.1, .28, 3] }),
  oL2: m(.18, .12, .28, 62, 14, 4.6, .75, { next: 'oL3', whip: -1, step: [.1, .28, 3] }),
  oL3: m(.28, .14, .44, 100, 26, 5.2, .5, { whip: 2, kb: 7, heavy: 1, cut: .5 }),
  oH: m(.36, .14, .55, 24, 8, 7.2, .28, { type: 'grab', hold: 'oHold', cut: .7, cd: 3.2, whip: 3 }),
  oHold: m(.46, .1, .5, 140, 20, 3, 3.2, { type: 'throw', kb: 12, armor: 1 }),
  oQ: m(.22, .05, .22, 0, 0, 0, 0, { type: 'blink', far: 15, cd: 6, next: 'oQs', ghost: 1, cut: 0 }),
  oQs: m(.12, .12, .3, 88, 24, 3.2, 1.3, { kb: 4, heavy: 1, whip: 1 }),
  oE: m(.34, .06, .4, 92, 20, 0, 0, { type: 'proj', n: 1, speed: 15, rad: .9, life: 1.5, cd: 7, shot: 'grudge', low: 1, through: 1, slowed: 2.5 }),
  oF: m(.45, .1, .35, 0, 0, 0, 0, { type: 'aura', cd: 16, armor: .5 }),
  // The axe of Sugisawa: slow, and it does not stop
  aL1: m(.32, .14, .34, 56, 24, 3.1, 1.25, { step: [.1, .4, 4.5], next: 'aL2' }),
  aL2: m(.28, .14, .36, 56, 24, 3.1, 1.25, { step: [.1, .4, 4.5], next: 'aL3' }),
  aL3: m(.40, .14, .52, 84, 40, 3.2, .7, { step: [.15, .5, 5], kb: 7, heavy: 1, cut: .6, armor: .35 }),
  aH: m(.62, .14, .62, 118, 60, 3.4, .5, { step: [.3, .7, 4.5], kb: 5, heavy: 1, pierce: .5, armor: .6, cut: .7, cd: 2.4, quake: 1 }),
  aQ: m(.34, .62, .5, 84, 44, 1.9, 1.1, { step: [.34, .96, 14], kb: 13, heavy: 1, armor: 1, cd: 8, far: 9 }),
  aE: m(.38, .06, .4, 66, 30, 0, 0, { type: 'proj', n: 1, speed: 24, rad: .45, life: 1.3, cd: 7, shot: 'hatchet' }),
  aF: m(.66, .12, .6, 84, 48, 6, 3.2, { type: 'ring', kb: 8, heavy: 1, armor: 1, cd: 13, quake: 2 }),
  // The exorcist: a blessed blade, rock salt and paper
  eL1: m(.17, .10, .26, 54, 14, 3.0, 1.1, { step: [.04, .25, 5.5], next: 'eL2' }),
  eL2: m(.15, .10, .28, 54, 14, 3.0, 1.1, { step: [.04, .25, 5.5], next: 'eL3' }),
  eL3: m(.24, .12, .42, 92, 30, 3.5, .45, { step: [.1, .34, 9], kb: 7, heavy: 1, cut: .5 }),
  eH: m(.46, .12, .48, 118, 42, 3.4, 1.2, { step: [.28, .55, 9], kb: 7, heavy: 1, cut: .6, pierce: .2 }),
  eQ: m(.28, .05, .46, 118, 36, 11, .20, { type: 'salt', kb: 9, cd: 5, cut: .5 }),
  eE: m(.34, .05, .4, 96, 30, 0, 0, { type: 'proj', n: 1, speed: 26, rad: .45, life: 1.6, cd: 9, shot: 'flare', burst: 3.4, far: 30 }),
  eF: m(.32, .1, .4, 52, 40, 5.4, 3.2, { type: 'ring', kb: 11, heavy: 1, cd: 15, ward: 6 }),
  // the small dead
  hL: m(.62, .14, .6, 62, 14, 2.1, .9, { step: [.3, .7, 4], tele: .5 }),
  hG: m(.70, .3, .8, 30, 10, 1.7, .7, { step: [.55, .95, 9], type: 'grab', hold: 'hHold' }),
  hHold: m(.7, .1, .6, 90, 16, 3, 3.2, { type: 'throw', kb: 5 }),
  cL: m(.34, .12, .46, 44, 10, 1.9, .9, { step: [.1, .42, 7] }),
  cJ: m(.58, .34, .62, 70, 24, 1.6, 1.4, { step: [.58, .92, 15], kb: 6, heavy: 1, leap: 1 }),
  wP: m(.75, .06, .7, 62, 16, 0, 0, { type: 'proj', n: 1, speed: 11, rad: .5, life: 3, shot: 'ember', burst: 1.6, cd: 2.2 }),
  wB: m(.85, .12, .7, 74, 26, 3.6, 3.2, { type: 'ring', kb: 6, heavy: 1, cd: 7, tele: 1 }),
  // Twin-Blade Kuchisake
  bkL1: m(.46, .12, .22, 78, 18, 3.6, 1.1, { step: [.2, .55, 8], auto: 'bkL2', tele: 1, armor: .7 }), bkL2: m(.30, .12, .22, 78, 18, 3.6, 1.1, { step: [.1, .4, 8], auto: 'bkL3', tele: 1, armor: .7 }), bkL3: m(.52, .14, 1.1, 120, 36, 4.0, 1.3, { step: [.3, .62, 9], kb: 8, heavy: 1, tele: 1, weak: 1.0, armor: .7 }),
  bkD: m(.85, .30, .55, 120, 34, 2.6, 1.4, { step: [.85, 1.15, 46], kb: 8, heavy: 1, line: 14, wd: 1.7, tele: 1, armor: 1, ghost: 1 }), bkD2: m(.50, .30, .30, 110, 30, 2.6, 1.4, { step: [.50, .80, 46], kb: 7, heavy: 1, line: 14, wd: 1.7, tele: 1, armor: 1, ghost: 1, auto: 'bkD3' }), bkD3: m(.50, .30, 1.4, 120, 34, 2.6, 1.4, { step: [.50, .80, 46], kb: 8, heavy: 1, line: 14, wd: 1.7, tele: 1, armor: 1, ghost: 1, weak: 1.3 }),
  bkS: m(.90, .5, .9, 58, 16, 5, 3.2, { type: 'ring', every: .16, kb: 5, tele: 1, armor: 1, step: [.9, 1.4, 5], weak: .8 }),
  bkF: m(.55, .06, .7, 62, 16, 0, 0, { type: 'proj', n: 7, fan: .2, speed: 19, rad: .4, life: 1.6, shot: 'shears', armor: .8 }),
  bkA: m(1.5, .15, 1.2, 60, 30, 22, 3.2, { type: 'flash', say: 'kirei', armor: 1, weak: 1.2, stun: 1.8 }),
  // Oiwa, as she is when nobody is left to beg her pardon
  boW: m(.72, .16, .7, 98, 26, 8, .8, { whip: 1, kb: 7, heavy: 1, tele: 1, armor: .8 }), boW2: m(.5, .16, .9, 98, 26, 8, .8, { whip: -1, kb: 7, heavy: 1, tele: 1, armor: .8, weak: .7 }),
  boG: m(.95, .16, 1.0, 40, 10, 15, .12, { type: 'grab', hold: 'boH', whip: 3, tele: 1, line: 15, wd: 1.3, armor: 1, weak: .9 }), boH: m(.7, .1, .7, 190, 30, 4, 3.2, { type: 'throw', kb: 14, armor: 1 }),
  boP: m(1.15, .12, .8, 112, 34, 3, 3.2, { type: 'pools', kb: 7, heavy: 1, armor: .8 }), boB: m(.5, .05, .25, 0, 0, 0, 0, { type: 'blink', far: 40, armor: 1, ghost: 1, auto: 'boW' }),
  boS: m(1.25, .14, 1.3, 80, 70, 11, 3.2, { type: 'ring', kb: 10, heavy: 1, tele: 1, armor: 1, weak: 1.4, scream: 1 }), boE: m(.6, .06, .6, 90, 22, 0, 0, { type: 'proj', n: 5, fan: .32, speed: 12, rad: .9, life: 2, shot: 'grudge', low: 1, through: 1, armor: .8 }),
  // The Butcher of Sugisawa
  baL1: m(.75, .18, .3, 120, 36, 5, 1.3, { step: [.4, .9, 5], kb: 7, heavy: 1, tele: 1, armor: 1, auto: 'baL2' }), baL2: m(.55, .18, .8, 120, 36, 5, 1.3, { step: [.2, .7, 5], kb: 7, heavy: 1, tele: 1, armor: 1 }),
  baH: m(1.0, .14, 1.5, 200, 80, 6.5, .3, { kb: 6, heavy: 1, pierce: .7, armor: 1, tele: 1, line: 6.5, wd: 1.8, quake: 2, weak: 1.6, stuck: 1 }),
  baC: m(1.05, .85, .9, 150, 60, 2.6, 1.3, { step: [1.05, 1.9, 19], kb: 15, heavy: 1, armor: 1, tele: 1, line: 17, wd: 2, weak: 1.0, far: 17 }),
  baQ: m(1.15, .14, .9, 130, 60, 9, 3.2, { type: 'ring', kb: 10, heavy: 1, armor: 1, tele: 1, quake: 3 }), baT: m(.7, .06, .7, 110, 36, 0, 0, { type: 'proj', n: 3, fan: .3, speed: 20, rad: .55, life: 1.6, shot: 'hatchet', armor: 1 }),
  roar: m(1.0, .1, .9, 20, 40, 9, 3.2, { type: 'ring', kb: 14, heavy: 1, armor: 1, tele: 1, scream: 1 }),
};
for (const k in MOVES) { MOVES[k].id = k; MOVES[k].T = MOVES[k].w + MOVES[k].a + MOVES[k].r; }
export const MOVE_IDS = Object.keys(MOVES);

/** rad: how wide the body is. regen: poise back per second once left alone. */
export const KINDS = {
  kuchi: { play: 1, hp: 940, po: 90, rad: .42, run: 6.1, L: 'kL1', H: 'kH', Q: 'kQ', E: 'kE', F: 'kF', en: 'Kuchisake-onna', ja: '口裂け女', aim: 9 },
  oiwa: { play: 1, hp: 1120, po: 110, rad: .42, run: 5.3, L: 'oL1', H: 'oH', Q: 'oQ', E: 'oE', F: 'oF', en: 'Oiwa', ja: 'お岩', aim: 11 },
  axe: { play: 1, hp: 1030, po: 105, rad: .52, run: 4.9, L: 'aL1', H: 'aH', Q: 'aQ', E: 'aE', F: 'aF', wind: 1, en: 'The Axe of Sugisawa', ja: '杉沢の斧男', aim: 8 },
  exo: { play: 1, hp: 1000, po: 100, rad: .42, run: 5.6, L: 'eL1', H: 'eH', Q: 'eQ', E: 'eE', F: 'eF', en: 'The Exorcist', ja: '祓い師', aim: 16 },
  dummy: { hp: 2000, po: 120, rad: .45, run: 0, en: 'Straw man', ja: '藁人形' },
  husk: { hp: 210, po: 46, rad: .42, run: 2.9, en: 'Husk', ja: '亡者' }, crawl: { hp: 140, po: 30, rad: .5, run: 6.4, en: 'Crawler', ja: '這う女' }, wraith: { hp: 160, po: 36, rad: .45, run: 2.6, en: 'Lantern wraith', ja: '提灯お化け' },
  b_kuchi: { boss: 1, like: 'kuchi', hp: 4300, po: 330, rad: .65, run: 6.4, scale: 1.35, en: 'Twin-Blade Kuchisake', ja: '二刀の口裂け女' },
  b_oiwa: { boss: 1, like: 'oiwa', hp: 4700, po: 340, rad: .65, run: 4.0, scale: 1.5, en: 'Oiwa Enraged', ja: '怨霊お岩' },
  b_axe: { boss: 1, like: 'axe', hp: 5600, po: 420, rad: .85, run: 4.4, scale: 1.5, en: 'The Butcher of Sugisawa', ja: '杉沢の屠殺人' },
};
for (const k in KINDS) KINDS[k].id = k;
export const KIND_IDS = Object.keys(KINDS), PLAYABLE = KIND_IDS.filter(k => KINDS[k].play);
