import * as THREE from 'three';
import { ranking } from './ranking.js';
import { makeTextures } from './textures.js';
import { makeMaterials, U } from './materials.js';
import { buildWorld } from './world.js';
import { buildManor } from './manor.js';
import { newStage, freeStage } from './stage.js';
import { FLOOD, HEIRLOOMS, wade } from '../../shared/flood.js';
import { makeSky, makeMist, makeWisps, makeParticles, FOG, MOON_DIR, L, LIGHTS, WAKE } from './fx.js';
import { makeSpray, ripple, waterAt } from './water.js';
import { Post } from './post.js';
import { Sound } from './audio.js';
import { Scares } from './scares.js';
import { makePeek, eyeOf } from './hideaway.js';
import { before, HIDE } from '../../shared/hide.js';
import { Telling } from './telling.js';
import { Cutscene } from './cutscene.js';
import { Sight } from './sight.js';
import { Lead } from './lead.js';
import { MiniMap } from './minimap.js';
import { buildTheatre } from './playhouse.js';
import { buildHermitage, hai } from './hermitage.js';
import { buildQuay, openSea, lookFrom } from './quay.js';
import { HIS, SLUICES, CRANK, BOAT } from '../../shared/lanterns.js';
import { closing } from './finale.js';
import itte from './voice/itte.mp3?url';
import { THINGS } from '../../shared/mountain.js';
import { both, pick } from '../../shared/say.js';
import { keep, shelf, onward } from './thread.js';
import * as PLAN from '../../shared/map.js';
import { INTRO } from '../../shared/tale.js';
import { makeKeepsake } from './keepsake.js';
import { STORY, relicPlaces } from '../../shared/story.js';
import { Kill, Dropped, clearLens, brush } from './kill.js';
import { makeChochin, setFlame } from './lantern.js';
import { Input, isTouch } from './input.js';
import { LocalSession, RemoteSession, Voice } from './net.js';
import { LINES } from '../../shared/voice.js';
import { RULES } from '../../shared/sim.js';
import { floorY, resolve, tileAt, ofudaPose, SEALS_NEEDED, GATE_X, GATE_Z, DOORS, canStand, HIDES, lineOfSight, useChapter, BRAZIERS, BELL, ALTAR, WELL, setTurn } from '../../shared/map.js';

const $ = id => document.getElementById(id), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let mini = null;
let lead = null; /** What is still lying about that the night cannot end without. */
const stillNeeded = () => [...ofuda.entries()].map(([id, o]) => ({ id, x: o.position.x, y: o.position.y, z: o.position.z }));
const COLORS = ['#7f9fd6', '#d67f6e', '#93b87a', '#b896c9'];
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('yc.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('yc.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const opt = { q: store.get('q', 'auto'), look: store.get('look', 1), vol: store.get('vol', .9), subs: store.get('subs', true), bright: store.get('bright', 1), jumps: store.get('jumps', true), map: store.get('map', true), calm: store.get('calm', matchMedia('(prefers-reduced-motion: reduce)').matches) };
/** What each graphics level pays for. lampEvery: frames between lantern-shadow redraws (0 = no lantern shadow). */
const TIERS = {
  high: { pr: 1.5, msaa: 4, vol: .5, steps: 16, lamp: 1024, lampEvery: 2, pool: 4, mist: 4, parts: 1, bounce: true },
  medium: { pr: 1, msaa: 0, vol: .34, steps: 11, lamp: 512, lampEvery: 2, pool: 3, mist: 3, parts: .6, bounce: true },
  mobile: { pr: 1, msaa: 0, vol: 0, lamp: 256, lampEvery: 3, pool: 2, mist: 2, parts: .38, bounce: false },
  low: { pr: .8, msaa: 0, vol: 0, lamp: 256, lampEvery: 0, pool: 1, mist: 1, parts: .2, bounce: false },
}, ORDER = ['high', 'medium', 'mobile', 'low'];
let auto = store.get('auto2', isTouch() || (navigator.hardwareConcurrency || 8) < 4 ? 'mobile' : 'medium'), resScale = store.get('res2', 1); if (!TIERS[auto]) auto = 'mobile';
const quality = () => opt.q === 'auto' ? auto : TIERS[opt.q] ? opt.q : 'mobile', LITE = { ...TIERS.mobile, lamp: 192, mist: 2 }, LITER = { ...TIERS.low, mist: 1 }, tier = () => world?.ch > 1 && !TIERS[quality()].vol ? (quality() === 'low' ? LITER : LITE) : TIERS[quality()];

// ---------- engine ----------
let canvas = $('view'); const sound = new Sound();
let stage = null, chap = [2, 3, 4, 5].includes(store.get('ch', 1)) ? store.get('ch', 1) : 1, hemi, wisps, emergeT = 0, emergeY = 0, tollT = 99, burstAt = null, bounceLight, renderer, scene, cam, post, world, T, M, ghost, hands, parts, mist, input, lamp, moon, pool = [], mates = new Map(), net = null, remote = null;
const ofuda = new Map();
const me = { x: 24, z: 33, y: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, stamina: 1, winded: false, lantern: true, bob: 0, speed: 0, dread: 0, state: 'up', step: 0, roll: 0, fall: 0, hide: -1, hideT: 0, air: 1 };
const fx = { dread: 0, near: 0, glitch: 0, blur: 1, trail: 0, flash: 0, eye: 1 };
let mode = 'boot', snap = null, buf = [], shake = 0, scare = 0, beto = null, burnAge = 99, time = 0, sendIn = 0, sayT = 0, marks = [], frames = [], spect = 0, endT = 0, glitchT = 0, lastMoonX = 1e9, shadowTick = 0, doorSound = 0;

let legs, spray, bodyYaw = 0, herX = 0, herZ = 0; // your own lower half, and the water it kicks up
let cine = null, lensKit = null, myDrop = null, deadT = 0, ownEnd = false; const kills = new Map(), RIMC = new THREE.Color(0xff5a2a), HOMEC = new THREE.Color(0xffb271); // cine: what is being done to you; kills: what you can see being done to others
const scares = new Scares({ me, sound, calm: () => opt.calm, stand: (x, z) => canStand(tileAt(x, z), false), sees: (x, z) => lineOfSight(me.x, me.z, x, z), water: (x, z) => tileAt(x, z) === '~' || (world?.ch === 2 && tileAt(x, z) === ','), face: t => { scare = t; glitchT = .4; shake = opt.calm ? 0 : .8; ghost.strike(); }, kinds: ['rush', 'behind', 'dark', 'canal'], whisper: p => sound.croak({ ...p, y: 1.6 }, 22) });

/** Some devices refuse the first request for 3D (busy GPU, low memory, power saving). Ask again, more gently. */
async function openRenderer() {
  let last; for (const [i, powerPreference] of ['high-performance', 'default', 'low-power', 'default'].entries()) {
    if (i) { await new Promise(r => setTimeout(r, 350 * i)); const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; } // a refused canvas cannot be reused
    try { const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference, failIfMajorPerformanceCaveat: false }); if (i) auto = 'mobile'; return r; } catch (e) { last = e; }
  }
  throw Object.assign(last, { no3d: true });
}
function cannotStart(e) {
  console.error(e); $('load').hidden = $('entry').hidden = true; $('fail').hidden = false; $('failWhy').textContent = e.no3d ? 'This browser has 3D graphics (WebGL 2) switched off or missing, so the game cannot draw.' : 'Something went wrong while the district was being built.'; $('failHelp').hidden = !e.no3d; $('failUrl').textContent = location.href; $('failDetail').textContent = e.message;
  $('retry').onclick = () => location.reload(); $('failCopy').onclick = async () => { try { await navigator.clipboard.writeText(location.href); $('failCopy').textContent = 'Copied'; } catch { getSelection().selectAllChildren($('failUrl')); } };
}
let A = null, built = false, wish = chap, begun = null, crowd = 0; // begun: a match that started before the scenery was ready for it
const breathe = (ms = 0) => new Promise(r => setTimeout(r, ms));
const tell = (k, t) => { $('loadBar').style.width = $('veilBar').style.width = Math.round(k * 100) + '%'; if (t) $('loadText').textContent = $('veilText').textContent = t; };
/** The menu first, in the time it takes to draw it. The street, the woman and the shaders are made behind it. */
async function boot() {
  renderer = await openRenderer(); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer.setAnimationLoop(null); input?.setActive(false); document.body.classList.remove('play'); $('hud').hidden = $('touch').hidden = true; show('title'); cannotStart(new Error('The graphics chip dropped the game. Try again to restart it.')); }); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  mini = new MiniMap(PLAN, { wet: true, moving: () => PLAN.pieces(), marks: ch => ch === 5 ? [{ x: 18, z: PLAN.GATE_Z - 1.6, k: 'exit' }, { x: 30, z: PLAN.GATE_Z - 1.6, k: 'exit' }, ...SLUICES.map(q => ({ ...q, k: 'sluice' }))] : ch === 4 ? [{ x: PLAN.GATE_X, z: PLAN.GATE_Z - 2, k: 'exit' }, { ...PLAN.ALTAR, k: 'grave' }] : ch === 3 ? [{ x: PLAN.GATE_X, z: PLAN.GATE_Z - 2, k: 'exit' }, { ...PLAN.ALTAR, k: 'fire' }] : ch === 2 ? [{ x: PLAN.GATE_X, z: PLAN.GATE_Z - 2, k: 'torii' }, { ...PLAN.ALTAR, k: 'fire' }, { ...PLAN.BELL, k: 'bell' }, { ...PLAN.WELL, k: 'well' }] : [{ x: PLAN.GATE_X, z: PLAN.GATE_Z, k: 'torii' }, { ...PLAN.WELL, k: 'well' }] }); mini.show(opt.map);
  input = new Input(canvas, { use: () => me.state === 'taken' ? spect++ : net?.act('use'), burn: () => net?.act('burn'), lamp: toggleLamp, ping: k => net?.act('ping', k), pause: () => mode === 'play' && pause(), talk, mode: touchUI });
  input.sens = opt.look; sound.vol = opt.vol; ui(); drawChapters(chap); touchUI(input.touch); $('entry').hidden = false; mode = 'title'; tell(.03, 'Lighting the lantern'); findServer(); performance.mark('menu'); await breathe();
  const figures = import('./actors.js'), light = ['mobile', 'low'].includes(quality()), sculpt = figures.then(A => A.loadHands([light ? '2/1' : '1/1', '0/1'])); let k = .05; T = makeTextures(['high', 'medium'].includes(quality()) ? 512 : 256); const pictures = T.need(chap, d => tell(k += d * .35)); M = makeMaterials(T); U.uNoise.value = T.noise;
  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(FOG, .043); scene.matrixWorldAutoUpdate = true;
  cam = new THREE.PerspectiveCamera(72, 1, .06, 52); cam.rotation.order = 'YXZ'; scene.add(cam);
  await breathe();
  const sky = makeSky(); scene.add(sky);
  { const s = new THREE.Scene(), k = makeSky(); s.add(k); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, .02).texture; scene.environmentIntensity = 1.15; pm.dispose(); }
  // moonlight, its bounce off wet roofs, and the lanterns
  moon = new THREE.DirectionalLight(0xa9cde0, 2.2); moon.castShadow = true; const sc = moon.shadow.camera; sc.left = -40; sc.right = 40; sc.bottom = -40; sc.top = 40; sc.near = 1; sc.far = 110; moon.shadow.bias = -.0015; moon.shadow.normalBias = .06; moon.target.position.set(24, 0, 32); moon.position.copy(MOON_DIR).multiplyScalar(55).add(moon.target.position); moon.shadow.mapSize.set(2048, 2048); // the houses never move, so this one is drawn once moon.shadow.autoUpdate = false; scene.add(moon, moon.target);
  scene.add(hemi = new THREE.HemisphereLight(0x4a6b7d, 0x1a201c, 1.25)); const bounce = new THREE.DirectionalLight(0x3b5a70, .3); bounce.position.copy(MOON_DIR).multiplyScalar(-1).setY(.5); bounceLight = bounce; scene.add(bounce);
  lamp = new THREE.PointLight(0xffb271, 0, 20, 1.55); lamp.castShadow = true; lamp.shadow.camera.near = .09; lamp.shadow.camera.far = 11; lamp.shadow.bias = -.004; lamp.shadow.normalBias = .03; lamp.shadow.radius = 3; scene.add(lamp);
  for (let i = 0; i < 5; i++) { const p = new THREE.PointLight(0xff9446, 0, 11, 1.8); pool.push(p); scene.add(p); }
  A = await figures; tell(k += .05, 'Raising the houses'); await breathe(); await himFor(chap); setWorld(chap);
  tell(k += .12, 'She is waking'); await breathe(); oiwa = A.makeOnryo(T, quality()); scene.add(oiwa.root, oiwa.R.light); cast(chap); // her light stays in the scene at zero, because adding or removing a light recompiles every shader
  await sculpt; hands = A.makeHands(T, light); cam.add(hands.root); hands.root.visible = false; legs = A.makeLegs(T); legs.root.visible = false; scene.add(legs.root); spray = makeSpray(scene); lensKit = A.makeLens(oiwa); cam.add(lensKit.root); myDrop = makeDrop(); peek = makePeek(scene);
  lead = new Lead(scene, mini, say); post = new Post(renderer); applyQuality(); addEventListener('resize', resize); window.visualViewport?.addEventListener('resize', resize);
  tell(k += .1, 'Waiting for the rain'); await breathe(); const k0 = k, compiled = shaders(q => tell(Math.max(k, k0 + q * .33))); await pictures; await compiled; warmUp(); performance.mark('scene');
  $('load').hidden = true; document.body.classList.remove('boot'); if (mode === 'title') showFigure(); lastT = performance.now(); built = true; renderer.setAnimationLoop(frame); ready(); if (!__STANDALONE__ && import.meta.env.PROD) navigator.serviceWorker?.register('/sw.js').catch(() => {});
  if (import.meta.env.DEV || location.search.includes('debug')) window.__yc = { tale, cut, start, opt, look: lookAround, get sight() { return sight; }, get input() { return input; }, hands: () => hands, relic: () => relicO, me, fx, scene, cam, lamp, moon, get world() { return world; }, setWorld: pickWorld, ghost, get net() { return net; }, get snap() { return snap; }, get mode() { return mode; }, set: o => { opt.q = o; applyQuality(); }, renderer, frame, frames, post, mates, scares, sound, kills, get cine() { return cine; }, get built() { return built; }, wet: (x, z) => ({ ...waterAt(world, T.noise, x, z) }), get lit() { return lit; }, recover, get myDrop() { return myDrop; }, scareNow: () => { scare = 1.5; } };
}
/** Ask for every shader at once and let the driver build them side by side, instead of stopping at each one. */
async function shaders(tick) {
  cut.ready(scene);
  renderer.setRenderTarget(post.rtS); renderer.compile(scene, cam); post.compile(); const P = renderer.info.programs;
  for (let i = 0; i < 4000; i++) { let n = 0; for (const p of P) if (p.isReady()) n++; tick?.(n / P.length); if (n >= P.length) return; await breathe(16); }
}
/** The scenery stands. Start whatever was waiting for it. */
function ready() { if (wish !== world.ch) return raise(wish); $('veil').hidden = true; const s = begun; begun = null; if (s && net) startPlay(s); }
/** Change chapters behind the veil. The last wish wins. */
async function raise(ch) {
  wish = ch; if (!built) return; built = false; $('veil').hidden = false; tell(.05, $('veil').dataset.t); await breathe(60);
  try { while (world.ch !== wish) { const c = wish; await T.need(c, d => tell(.05 + d)); await himFor(c); setWorld(c); cast(c); tell(.5); await breathe(); await shaders(q => tell(.5 + q * .5)); warmUp(); } } finally { built = true; lastT = performance.now(); } ready();
}
/** Who walks the night. In the last chapter it is not her: it is the man, and she is in the water. */
let oiwa = null, iemon = null;
async function himFor(ch) { if (ch !== 5 || iemon) return; const [m, body] = await Promise.all([import('./man.js'), import('./iemon.mesh.js')]); await breathe(); iemon = m.makeMan(T, body, 'iemon', quality()); }
function cast(ch) { if (!oiwa) return; const five = ch === 5; if (iemon) { iemon.R.light = oiwa.R.light; if (five && !iemon.root.parent) scene.add(iemon.root); if (!five) iemon.root.removeFromParent(); } ghost = five ? iemon : oiwa; ghost.quality(quality()); (five ? oiwa : ghost).root.visible = false; for (const o of [oiwa, iemon]) if (o) o.root.rotation.set(0, 0, 0); }
/** Where the title screen looks, per chapter: camera, turn (tall screens, wide screens), and where she stands. */
const TITLE = { 1: { x: 24, y: .55, z: 35.6, p: [-.09, 0], w: [.05, .2], her: [24.35, 28.75, .12], near: [24, 34] }, 2: { x: 21.7, y: 1.05, z: 25.8, p: [-.1, 0], w: [.02, .2], her: [21.95, 19.9, .08], near: [21.8, 26] }, 3: { x: 34.9, y: 1.62, z: 25.4, p: [-.06, .06], w: [.02, .3], her: [34.95, 19.3, .05], near: [34.9, 25.6] }, 4: { x: 24.2, y: 2.5, z: 25.6, p: [-.1, .02], w: [.0, .24], her: [24.4, 20.4, .06], near: [24, 25.4] }, 5: { x: 21.5, y: 1.35, z: 47.4, p: [-.07, -.02], w: [-.02, .22], her: [21.55, 43.9, .06], near: [21, 47] } };
/** Take down one chapter's scenery, put up the other's. Only one is ever in memory. */
function setWorld(ch) {
  if (world?.ch === ch) return; if (stage) { for (const o of ofuda.values()) scene.remove(o); ofuda.clear(); freeStage(stage, M, T, [T.noise]); renderer.renderLists.dispose(); U.uMap.value?.dispose(); }
  useChapter(ch); stage = newStage(scene); const two = ch === 2, three = ch === 3, four = ch === 4, five = ch === 5; world = five ? buildQuay(stage, M, T) : four ? buildHermitage(stage, M, T) : three ? buildTheatre(stage, M, T) : two ? buildManor(stage, M, T) : buildWorld(stage, M, T); world.ch = ch; sight = new Sight({ W: PLAN.W, H: PLAN.H, cell: 2, top: (x, z) => five && openSea(x, z) ? null : '#%'.includes(PLAN.tile(x, z)) ? four ? 1.6 : 2.5 : null, inside: (x, z) => 'rd'.includes(PLAN.tile(x, z)) || (PLAN.chapter === 3 && 'hns'.includes(PLAN.tile(x, z))) || (PLAN.chapter === 2 && PLAN.tile(x, z) === ',' && z > 13 && z < 25) }); setTimeout(() => sight.take(stage), 0); U.uRoof.value = three ? 7.4 : four ? 2.75 : 3.2; U.uWater.value = two ? .07 : three || four ? -3 : -1.1;
  mist = makeMist(stage, 5); if (two) mist.float(.07); if (three) mist.float(-.12); if (four) mist.float(.05); if (five) mist.float(-1.02);
  makeWisps(stage, five ? [[24, -.9, 50, .2], [22.6, -.9, 36, .5], [25.4, -.9, 24, .7], [9, .2, 33, .9], [39, .2, 33, .33], [13, .3, 57, .6], [35, .3, 57, .15], [24, -.8, 5, .8]] : four ? [[24, -1.4, 57, .2], [12, .1, 52, .5], [36, .1, 52, .7], [8, .1, 38, .9], [40, .1, 38, .33], [18, 1, 18, .6], [30, 1, 18, .15], [24, 1.1, 12, .8]] : three ? [[14, .1, 17, .2], [22, .1, 22, .5], [29, .1, 15, .7], [34.8, .6, 21, .9], [12, .6, 35, .33], [24, .6, 35, .6], [37, .6, 35, .15], [5, -1.1, 36, .8], [43, -1.1, 36, .42], [24, 0, 59.5, .1], [13, .3, 45, .55]] : two ? [...DOORS.map((d, i) => [d.x + d.dx * .8, .1, d.z + d.dz * .8, i * .13]), [21, 0, 22, .2], [24, 0, 11, .5], [24, 0, 7.6, .7], [12, 0, 39, .9], [30, 0, 39, .33], [21, 0, 31, .6], [35, .1, 57, .15], [38, 0, 45, .8], [10, 0, 15, .42]] : [...DOORS.map((d, i) => [d.x + d.dx * .8, .2, d.z + d.dz * .8, i * .13]), [24, 0, 9, .2], [17, 0, 58, .5], [5, 0, 15, .7], [31, 0, 33, .9], [43, 0, 37, .33], [24, -.9, 22, .6], [21, -.9, 38, .15], [17, -.9, 47, .8], [24, 0, 5, .42]]);
  parts = makeParticles(stage, five ? [[24, 2.6, 52.8], [24, 2.6, 38], [24, 2.6, 21], [10, 1.4, 30], [38, 1.4, 30]] : four ? [[20, 2.6, 17], [28, 2.4, 19], [9, 1.4, 26], [39, 1.4, 26], [24, 2.6, 13]] : three ? [[24, 1.7, 33], [14, 1.6, 20], [30, 1.5, 24], [35, 1.8, 15], [5, .1, 38], [24, 1.6, 8], [43, .1, 35]] : two ? [[35, 1.3, 57], [34, .8, 58.4], [36.4, 1.7, 56], [35.4, 2.2, 57.6], [19, .7, 15], [28, .9, 9], [14, 1, 22]] : [[24, .6, 20], [18, .5, 46], [37, 1.4, 22], [22, .4, 38], [40, 1.3, 40], [6, 1.5, 28], [24, 2, 4]]);
  moon.color.setHex(two ? 0x8d9cff : 0xa9cde0); moon.intensity = two ? 1.75 : 2.2; hemi.color.setHex(two ? 0x3f4f8a : 0x4a6b7d); hemi.groundColor.setHex(two ? 0x1d1a18 : 0x1a201c); hemi.intensity = two ? 1.05 : 1.25; scene.fog.density = two ? .038 : .043; $('seals').textContent = ''; $('fires').hidden = !two; document.body.dataset.ch = ch;
  const t = TITLE[ch]; if (mode === 'title' || mode === 'boot') { me.x = t.near[0]; me.z = t.near[1]; } emergeT = 0; burstAt = null; tollT = 99;
  if (four) { parts.rain.visible = parts.splash.visible = false; moon.color.setHex(0xaec6f0); moon.intensity = 2.3; hemi.color.setHex(0x5f7598); hemi.groundColor.setHex(0x4a5468); hemi.intensity = 1.7; scene.fog.density = .024; }
  if (five) { parts.rain.visible = parts.splash.visible = false; moon.color.setHex(0xa8c0ee); moon.intensity = 2.3; hemi.color.setHex(0x54708c); hemi.groundColor.setHex(0x3a2a1c); hemi.intensity = 1.9; scene.fog.density = .030; }
  if (three) { moon.color.setHex(0x9fb2dc); moon.intensity = .5; hemi.color.setHex(0x86705c); hemi.groundColor.setHex(0x2c1d14); hemi.intensity = 3.5; scene.fog.density = .02; }
  if (post) applyQuality();
}
/** The same, from a button. */
function pickWorld(ch, save = true) { chap = ch; if (save) { store.set('ch', ch); drawChapters(ch); } if (mode === 'title') return raise(ch); }
const CHAP = { 5: both('The night of the lanterns. Walk her light down the canal to the sea, through three sluices. This time it is Iemon who hunts you, and she is on your side.', '灯籠流しの夜。三つの水門を開け、彼女の灯を海まで送ること。今夜追ってくるのは伊右衛門。彼女は、あなたの味方だ。'), 1: 'Five ofuda, one sealed gate, and the canal between you and her.', 2: 'A drowned manor. Four of her heirlooms belong in the shrine fire, and the water is rising.', 4: both('Snake Mountain, in deep snow. Four things for one grave, and a name to call three times. She follows footprints.', '雪の蛇山。ひとつの墓に、四つの品。そして名を三度呼ぶ。彼女は、足跡を辿ってくる。'), 3: both('A burned theatre, still playing her death. Light five candles on the stage. When the clappers beat, the scenery moves.', '焼けた芝居小屋が、今夜も彼女の死を演じている。舞台に蝋燭を五本ともすこと。柝が鳴ると、道具が動く。') };
function drawChapters(ch, open = true) { for (const f of document.querySelectorAll('.chap')) { const lock = f.dataset.room && !open; f.classList.toggle('lock', !!lock); for (const b of f.querySelectorAll('button')) { const on = +b.dataset.ch === ch; b.setAttribute('aria-pressed', on); b.disabled = !!lock; } f.querySelector('p').textContent = pick(CHAP[ch]); } shelf(store); }
/** How many lights there are is fixed for a whole match: one with a shadow (yours), a few without. Friends who come and go borrow from those, because every change in the number of lights rebuilds every shader. */
let lit = { q: null, n: 0 };
function setLights(q, n) { lit = { q, n }; lamp.castShadow = !!q.lampEvery; bounceLight.visible = q.bounce; pool.forEach((p, i) => { p.visible = i < q.pool + n; }); }
let lightJob = 0;
/** Build the shaders for other lights first, while the old ones go on drawing; then switch. */
async function relight(then) { const id = ++lightJob, was = lit; setLights(tier(), crowd); const p = shaders(); setLights(was.q, was.n); renderer.setRenderTarget(null); await p; if (id !== lightJob) return; setLights(tier(), crowd); then?.(); }
/** With company there is one light more, and a friend's figure ready before the first of them arrives. */
function gather(on) { const n = on ? 1 : 0; if (n === crowd) return Promise.resolve(); crowd = n; if (!post || !A) return Promise.resolve(); if (n) { const a = friend(1); if (!a.root.parent) { a.root.visible = false; scene.add(a.root); } } return relight(); }
const friend = slot => { const a = A.avatarOf(T, slot); a.drop ||= makeDrop(); return a; };
function applyQuality() {
  if (!post) return; lightJob++; const q = tier(), hi = !!q.vol; post.configure(q); mist.set(q.mist); parts.scale(q.parts); U.uFine.value = hi ? 1 : 0; setLights(q, crowd);
  if (lamp.shadow.mapSize.x !== q.lamp) { lamp.shadow.mapSize.set(q.lamp, q.lamp); lamp.shadow.map?.dispose(); lamp.shadow.map = null; } lamp.shadow.autoUpdate = false; lamp.shadow.needsUpdate = moon.shadow.needsUpdate = true; { const s = world.ch > 1 && !hi ? 1024 : 2048; if (moon.shadow.mapSize.x !== s) { moon.shadow.mapSize.set(s, s); moon.shadow.map?.dispose(); moon.shadow.map = null; } } oiwa?.quality(quality()); if (ghost?.quality(quality())) getReady(); resize();
}
/** Draw everything once, seen or not, so nothing has to be sent to the graphics chip in the middle of a walk. */
function warmUp() {
  const off = [], hid = []; hands.root.visible = true; scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; off.push(o); } if (!o.visible && !o.isLight) { o.visible = true; hid.push(o); } });
  lamp.shadow.needsUpdate = moon.shadow.needsUpdate = true; lamp.position.set(18, 1.2, 60); lamp.updateMatrixWorld(); const was = ghost.root.position.clone(); ghost.root.position.set(18.4, 0, 59); ghost.root.updateMatrixWorld(true); post.render(scene, cam, { ...fx, eye: .001 }, .016); for (const o of off) o.frustumCulled = true; for (const o of hid) o.visible = false; hands.root.visible = false; ghost.root.position.copy(was); post.fresh = true;
}
let readyT = 0;
/** New materials: have their shaders built before she is an inch from your face. */
function getReady() { clearTimeout(readyT); readyT = setTimeout(() => { if (!built) return; renderer.setRenderTarget(post.rtS); renderer.compile(scene, cam); renderer.setRenderTarget(null); }, 30); }
const baseFov = () => innerWidth < innerHeight ? 80 : 68;
function resize() { if (!post) return; const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, tier().pr) * resScale; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * pr), Math.round(h * pr), false); post.size(renderer.domElement.width, renderer.domElement.height); cam.aspect = w / h; if (!cine) cam.fov = baseFov(); cam.updateProjectionMatrix(); parts.px.value = renderer.domElement.height / 1000; const nar = clamp((1.25 - w / h) / .8, 0, 1); hands.root.position.set(-.13 * nar, .03 * nar, -.08 * nar); post.final.uniforms.uExp.value = 1.65 * opt.bright; }
/** Walls hide things. Rebuilt with each stage, asked before each picture, and set aside for title shots, openings, kills and the moon's own shadow. */
let sight = null;
function lookAround() { if (!sight) return; if (mode !== 'play' || cine || cut.on || staged() || (moon.parent && moon.visible && moon.castShadow && moon.shadow.needsUpdate) || opt.see) sight.show(); else sight.look(cam.position.x, cam.position.y, cam.position.z, tier().vol ? 10 : 6.5); }
let settle = 1.5;
function watchSpeed(dt) { // automatic: shave resolution a little, then drop a level, until it runs at about 50 frames or better
  if (opt.q !== 'auto' || document.hidden) return; if (me.hide >= 0) { frames.length = 0; settle = Math.max(settle, 1.2); return; } if ((settle -= dt) > 0) return; frames.push(dt); if (frames.length < 50) return; const mid = frames.slice().sort((a, b) => a - b)[25]; frames = []; if (mid <= .0205) return;
  const slow = mid > .036, i = ORDER.indexOf(auto); if (!slow && resScale > .75) resScale *= .86; else if (i < 3) { auto = ORDER[i + 1]; resScale = 1; } else if (resScale > .55) resScale *= .85; else return;
  settle = 3; store.set('auto2', auto); store.set('res2', resScale); if (lit.q === tier()) resize(); else relight(applyQuality); // the next level's shaders are built before it is used
}

// ---------- session events ----------
const cut = new Cutscene({ sound, get M() { return M; }, get T() { return T; }, world: () => world, stage: () => stage, floor: (x, z) => floorY(x, z), calm: () => opt.calm, low: () => ['mobile', 'low'].includes(quality()) }), start = { x: 0, z: 0, g: 0, slot: 0 };
/** Whatever the opening did to you and the lens is undone here, in one place, however it ended. */
function handOff() {
  if (!cut.on) return; const early = cut.skipped; cut.skipped = false; cut.stop(); Object.assign(me, { x: start.x, z: start.z, y: start.g, yaw: 0, pitch: 0, vx: 0, vz: 0, speed: 0, step: 0, roll: 0, run: false, moving: false, dyaw: 0, dpitch: 0 }); fx.eye = 1; fx.trail = 0; fx.blur = 0; fx.flash = 0; fx.dread = fx.near = fx.glitch = fx.drown = fx.black = 0; shake = 0; glitchT = 0; outT = 9; if (ghost) { ghost.root.rotation.x = ghost.root.rotation.z = 0; ghost.root.visible = false; }
  if (cam) { cam.fov = baseFov(); cam.updateProjectionMatrix(); } if (post) post.fresh = true; if (lamp) lamp.shadow.needsUpdate = true; if (early) { const b = document.body; b.classList.remove('cutto'); void b.offsetWidth; b.classList.add('cutto'); setTimeout(() => b.classList.remove('cutto'), 700); }
}
/** Where a companion is: at their post, or wherever the opening has them. */
const mateX = (p, v) => cut.on && cut.mate(p.s) ? cut.M.x : v, mateZ = (p, v) => cut.on && cut.mate(p.s) ? cut.M.z : v, mateYaw = p => cut.on && cut.mate(p.s) ? cut.M.yaw : p.yaw, gy = (x, z) => cut.on ? cut.floor(x, z) : floorY(x, z);
const tale = new Telling(k => net?.act(k)), HOME_LAMP = l => { l.cut = false; if (l.candle?.isObject3D) l.candle.visible = true; };
let opener = null, relicI = -1, relicO = null, places = null, outT = 9, outHard = false;
function dropRelic() { if (!relicO) return; scene.remove(relicO); relicO.traverse(o => { if (o.isSprite) { o.material.map?.dispose(); return o.material.dispose(); } o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); relicO = null; }
/** The keepsake, lying wherever this night has put it. */
function showRelic(i) { if (i === relicI) return; relicI = i; dropRelic(); if (i < 0) return; const p = places[i]; relicO = makeKeepsake(STORY[world.ch || 1].relic.kind); relicO.position.set(p.x, p.y, p.z); relicO.rotation.y = p.ry; scene.add(relicO); }
/** Somebody's hands have something to do. */
function gest(id, k) { const o = id === net?.id ? me : mates.get(id); if (o) o.do = { k, t: 0 }; }
function tickGest(o, dt) { if (o.do && (o.do.t += dt) > 1.12) o.do = null; }
/** Every light in the place stutters, and for a moment is gone. 0 lit, 1 out. */
function gloom() { let k = 0; if (outT < 3.1) { const f = Math.sin(outT * 47) * Math.sin(outT * 31 + 1) > -.1 ? .75 : .1; k = outT < .8 || outT > 2.5 ? f * (outHard ? .8 : .55) : outHard ? 1 : .48; } return Math.max(scares.dark, k); }
/** A door with some weight to it: it drags, runs, and knocks against its stop. */
function slide(d, dt) { const k = Math.min(dt, .033); d.v = (d.v || 0) + ((d.want - d.open) * (d.slow ? 7 : 36) - (d.v || 0) * (d.slow ? 3.6 : 6.6)) * k; let o = d.open + d.v * k; if (o > 1) { o = 1; d.v *= -.2; } else if (o < 0) { o = 0; d.v *= -.2; } return o; }
/** Something the night tells you, and what it does to the place. */
function storyBeat(e) {
  const b = STORY[world.ch || 1].beats[e.k], at = { x: e.x, z: e.z }, far = (a, o) => Math.hypot(a.x - o.x, a.z - o.z); setTimeout(() => { if (net && mode !== 'title') tale.say(b.from, b.text); }, 1500); outT = b.fx === 'dark' || b.fx === 'lamps' ? 0 : outT; outHard = b.fx === 'dark'; if (outT === 0) sound.static?.(.5);
  if (b.fx === 'lamps') for (const l of [...world.lamps].filter(l => far(l, at) < 30).sort((p, q) => far(p, at) - far(q, at)).slice(0, 3)) { l.cut = true; if (l.candle?.isObject3D) l.candle.visible = false; }
  if (b.fx === 'doors') for (const d of [...world.doors].filter(d => !d.want && !d.main).sort((p, q) => far(p, at) - far(q, at)).slice(0, 3)) { d.want = 1; d.slow = true; sound.door({ x: d.x, y: 1.2, z: d.z }); }
  if (b.fx === 'bell') sound.bell?.(.55);
}
tale.onEnd = handOff;
const handlers = {
  begin(s) { if (!net) return; rank.begin(net, s); if (built) return startPlay(s); begun = s; wish = s.ch; $('veil').hidden = false; }, snap(s) { if (!net) return; /* still in the air when you left */ if (built) onSnap(s); else if (begun) begun = s; }, event(e) { rank.event(net, e); if (built && net) onEvent(e); }, lobby(l) { drawLobby(l); },
  gone(id) { dropMate(id); }, idle() { toTitle(); note('You stood still for a while, so the others went on without you.'); }, link(ok, r) { if (ok) { say('Connection restored.'); if (r.playing) startPlay(r.playing); else if (mode === 'play' || mode === 'end') toRoom(); } else if (r) { toTitle(); note(r.error || 'The room is gone.', true); } else say('Connection lost. Trying again.', 8); },
};
function startPlay(s) {
  dropFilm();
  if (!built || world.ch !== s.ch) { begun = s; $('veil').hidden = false; return raise(s.ch); } gather(!net.solo); if (lit.n !== crowd) { lightJob++; setLights(tier(), crowd); } emergeT = 0; burstAt = null; tollT = 99;
  const p = s.p.find(q => q.id === net.id); Object.assign(me, { x: p.x, z: p.z, y: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, stamina: 1, winded: false, lantern: true, dread: 0, state: 'up', fall: 0, speed: 0 });
  for (const id of [...mates.keys()]) dropMate(id); for (const id of [...ofuda.keys()]) { scene.remove(ofuda.get(id)); ofuda.delete(id); }
  her = null; $('her').classList.remove('on'); lead?.reset(); buf = []; snap = null; scare = 0; beto = null; fx.dread = fx.flash = fx.trail = 0; fx.eye = 0; world.gate.children.forEach(g => { g.rotation.y = 0; }); world.doors.forEach(d => { d.open = d.want = 0; }); ghost.root.visible = false; endT = 0; marks = []; $('marks').textContent = '';
  scares.reset(); me.hide = -1; forgetDeaths(); hands.root.visible = true; places = relicPlaces(); relicI = -1; dropRelic(); outT = 9; me.do = null; me.aid = 0; world.lamps.forEach(HOME_LAMP); world.doors.forEach(d => { d.v = 0; d.slow = false; }); tale.begin(world.ch || 1, s.in); onSnap(s); mode = 'play'; { const p = s.p.find(q => q.id === net.id); Object.assign(start, { x: me.x, z: me.z, g: floorY(me.x, me.z), slot: p?.s || 0 }); if (tale.on) cut.begin(world.ch || 1, start, tale.left); } show(null); $('hud').hidden = false; document.body.classList.add('play'); touchUI(input.touch); input.setActive(true); sound.start(); sound.bell(.5); store.set('name', $('name').value);
  opener = () => say(s.ch === 5 ? both('Walk beside her lantern: it only moves while you are near. Find a handle for each sluice. If he comes, stand by the water, with her light burning. She will do the rest.', '灯籠は、そばにいる間だけ進む。水門ごとに把手を探すこと。あの男が来たら、灯をともしたまま水際に立て。あとは、彼女がやる。') : s.ch === 4 ? both('Iemon has hidden four things of hers on this mountain. Carry them up to her grave, north of the house. Snow keeps your footprints; the wind wipes them away.', '伊右衛門が、彼女の品を四つ、この山に隠した。家の北にある墓へ運ぼう。雪には足跡が残る。風が吹けば、消える。') : s.ch === 3 ? both('Five candles are standing somewhere in this theatre. Set them along the front of the stage. If she comes close, hold one up to her.', 'この小屋のどこかに、蝋燭が五本ある。舞台の前に立てよう。彼女が近づいたら、一本かざすこと。') : s.ch === 2 ? 'Four heirlooms lie on red stands inside the manor. Burn them in the shrine fire, over the water to the north.' : 'Five ofuda are pasted somewhere in these alleys. Bring them to the torii in the north.', 8);
  if (!tale.on) opener();
}
function onSnap(s) {
  if (s.ch === 3) setTurn(s.tn);   showRelic(s.rl ?? -1);
  s.at = performance.now(); buf.push(s); if (buf.length > 12) buf.shift(); snap = s; const my = s.p.find(p => p.id === net.id); if (my) { if (my.st === 'up' && (me.state !== 'up' || cine)) recover(); /* even if the message itself was lost */ me.state = my.st; me.target = my.d; me.bleed = my.b; me.air = my.a; me.gasping = my.gs; if (my.h < 0 && me.hide >= 0 && me.hideT > 1) me.hide = -1; me.rv = my.rv; me.held = my.k; }
  for (const i of s.of) if (!ofuda.has(i)) { const o = world.item(i); scene.add(o); ofuda.set(i, o); } for (const [i, o] of ofuda) if (!s.of.includes(i)) { scene.remove(o); ofuda.delete(i); }
  for (const p of s.p) if (p.id !== net.id) { if (!mates.has(p.id)) addMate(p); if (p.st === 'up') standUp(p.id); } hud();
}
function addMate(p) { const a = friend(p.s); a.root.position.set(p.x, 0, p.z); a.root.visible = true; scene.add(a.root); a.drop.put(); mates.set(p.id, { a, at: new THREE.Vector3(p.x, 1, p.z), on: 0, lamp: { mate: true, x: 0, y: 0, z: 0, c: 0xffb271, i: 3.4, f: 1, d: 0 }, dir: [0, 0, -1], name: p.n, slot: p.s, x: p.x, z: p.z, yaw: p.yaw, pitch: 0, step: 0, speed: 0, drop: a.drop }); }
function dropMate(id) { const m = mates.get(id); if (!m) return; scene.remove(m.a.root); m.drop.put(); kills.delete(id); mates.delete(id); }
const nameOf = id => id === net.id ? 'You' : mates.get(id)?.name || 'Someone';
const place = id => { const m = mates.get(id); return id === net.id || !m ? null : { x: m.x, y: 1.2, z: m.z }; };
function onEvent(e) {
  const mine = e.id === net.id, who = nameOf(e.id), at = e.x === undefined ? null : { x: e.x, y: 1.3, z: e.z };
  if (e.type === 'pickup' || e.type === 'relic') gest(e.id, 'take'); else if (e.type === 'flare' || e.type === 'stone' || e.type === 'candy') gest(e.id, e.type);
  switch (e.type) {
    case 'intro_vote': tale.wait.textContent = `${e.n} of ${e.of} want to skip`; break;
    case 'intro_start': break;
    case 'intro_skip': cut.skipped = true; // one blink, then the same as when it ends by itself
    case 'intro_complete': tale.end(); me.pitch = 0; opener?.(); break;
    case 'beat': storyBeat(e); break;
    case 'relic': { const q = STORY[world.ch || 1].relic; (sound.relic || sound.coin).call(sound, e.id === net.id ? null : { x: e.x, y: 1, z: e.z }); tale.say(e.id === net.id ? q.name : `${nameOf(e.id)} found something: ${q.name}`, q.text, 9); break; }
    case 'voice': { // spoken aloud near her, or straight into the ear of whoever touched her things
      const inside = ['mind', 'seal', 'gate', 'first'].includes(e.kind); if (e.kind === 'mind' && !mine) break; const d = Math.hypot(e.x - me.x, e.z - me.z); if (!inside && d > 26) break;
      sound.speak(e.i, inside || (e.kind === 'caught' && mine) ? null : at, e.wait); if (opt.subs && (inside || d < 20)) her = { i: e.i, wait: e.wait + .35, t: LINES[e.i][3] + .3 }; break;
    }
    case 'correct': if (me.hide < 0) { me.x = e.x; me.z = e.z; } break;
    case 'hide': sound.hideDoor(mine ? null : at, spotOf(e.i).kind); if (mine) goIn(e); break;
    case 'unhide': { const k = HIDES.find(h => Math.hypot(h.x - e.hx, h.z - e.hz) < .1)?.kind; if (e.how === 'pulled') { sound.rip(mine ? null : at, k); if (mine) { shake = 1; if (!opt.calm) glitchT = .25; } } else sound.hideDoor(mine ? null : at, k, true); if (mine) comeOut(e); break; }
    case 'gasp': sound.gasp(mine ? null : at); break;
    case 'search': if (mine && !e.sure) say(world.ch === 5 ? both('He is looking for you.', 'あなたを探している。') : 'She is looking for you.', 2.5); break;
    case 'listen': nailT = .5; if (mine) sound.thump(1); break;
    case 'tell': say(e.msg); break;
    case 'his': { const [ja, t, en] = HIS[e.k][e.i], d = Math.hypot(e.x - me.x, e.z - me.z); if (d > 30) break; sound.answer(HISV[e.k][e.i], { x: e.x, y: 1.6, z: e.z }); if (opt.subs) her = { ja, en, wait: .05, t: t + .9 }; break; }
    case 'crank': { const p = { x: e.x, y: 1.2, z: e.z }; sound.lift(p); if (Math.hypot(e.x - me.x, e.z - me.z) < 4) shake = Math.max(shake, .12); break; }
    case 'fit': sound.knock(.5); say(both(`${mine ? 'The' : who + ': the'} handle fits. Now hold the use button and turn it. He will hear.`, '把手がはまった。長押しで巻き上げよう。音は、あの男にも聞こえる。'), 4.5); break;
    case 'sluice': sound.gateOpen(); sound.splash({ x: e.x, y: -1, z: e.z }); say(e.n < 3 ? both(`${e.n} of 3 sluices open. The lantern can go on.`, `三つのうち${e.n}つの水門が開いた。灯籠が、先へ進む。`) : both('The last sluice is open. Stay beside her light, down to the sea.', '最後の水門が開いた。灯のそばを離れず、海まで。'), 5); break;
    case 'snuffing': if (Math.hypot(e.x - me.x, e.z - me.z) < 22) say(both('He is leaning over her light.', 'あの男が、灯に手を伸ばしている。'), 2.5); break;
    case 'snuffed': sound.flame(null, false, true); sound.sting(.5); say(both('Her light is out. Relight it from the bank.', '灯が消された。岸から、もう一度ともすこと。'), 5); break;
    case 'relit': sound.flame(mine ? null : at, true); sound.bell(.35); say(both('Her light is burning again.', '灯が、またともった。'), 3); break;
    case 'hands': grab = 8; sound.splash({ x: e.x, y: -.4, z: e.z }); sound.scream({ x: e.x, y: 0, z: e.z }, .45); shake = Math.max(shake, .5); setTimeout(() => sound.answer(itte, null), 700); if (opt.subs) setTimeout(() => { her = { ja: '行きなさい。', en: 'Go.', wait: .05, t: 2.4 }; }, 700); say(both('She has him. Go!', '彼女が、あの男を捕まえた。今のうちに！'), 4); break;
    case 'sea': break;
    case 'called': sound.bell(.3 + e.n * .15); shake = Math.max(shake, .15 * e.n); say(e.n === 1 ? both('"Oiwa." Something stops walking. Stay where you are, and call again.', '「お岩さん」。何かが、足を止めた。その場で、もう一度。') : e.n === 2 ? both('"Oiwa." She is coming. Do not run. Once more.', '「お岩さん」。こちらへ来る。逃げないで。もう一度だけ。') : both('"Oiwa."', '「お岩さん」'), 4); break;
    case 'silent': say(both('You left the grave. She heard only half her name.', '墓を離れてしまった。彼女に届いたのは、名前の半分だけ。'), 4); break;
    case 'laid': sound.bell(.8); say(both('All four are on her grave. Now stand here and call her name, three times. She will come. Do not run.', '四つの品がそろった。ここに立ち、名を三度呼ぶこと。彼女が来ても、逃げてはいけない。'), 8); break;
    case 'named': sound.answer(hai, { x: e.x, y: 2.4, z: e.z }); setTimeout(() => say(both('She stops in front of you, and answers.', '彼女は目の前で立ち止まり、返事をした。'), 5), 900); break;
    case 'squall': sound.squall(e.s); say(both('Wind. It is covering your footprints. Move now.', '風だ。足跡が消える。今のうちに。'), 3.5); break;
    case 'tracks': if (mine) { sound.thump(.8); say(both('She has found your footprints.', '足跡を、見つけられた。'), 3); } break;
    case 'pickup': if (mine) scares.took(); if (world.ch === 5) { sound.relic(mine ? null : at); say(both(`${mine ? 'You take' : who + ' takes'} a windlass handle.`, `${mine ? '' : who + 'が、'}水門の把手を手に取った。`)); break; } if (world.ch === 4) { const t = THINGS[e.i % 4]; sound.relic(mine ? null : at); say(both(`${mine ? 'You find' : who + ' finds'} ${t.en}.`, `${mine ? '' : who + 'が、'}${t.ja}を見つけた。`)); break; } if (world.ch === 3) { sound.relic(mine ? null : at); say(both(`${mine ? 'You take' : who + ' takes'} a stage candle.`, `${mine ? '' : who + 'が、'}蝋燭を手に取った。`)); break; } if (world.ch === 2) { sound.relic(mine ? null : at); say(`${mine ? 'You take' : who + ' takes'} her ${HEIRLOOMS[e.i % 4]}.`); break; } sound.paper(mine ? null : at); say(`${mine ? 'You take' : who + ' takes'} an ofuda.`); break;
    case 'clappers': sound.clappers(null, e.s); say(both('The clappers. The scene is about to change.', '柝が鳴る。場が変わる。'), 3.5); break;
    case 'turn': sound.lift(null); setTimeout(() => { moon.shadow.needsUpdate = true; }, 1500); if ('kAB'.includes(tileAt(me.x, me.z))) shake = Math.max(shake, opt.calm ? .1 : .45); break;
    case 'brazier': sound.flame(mine ? null : at, true); say(e.n >= 4 ? 'All four fires are burning. Ring the temple bell.' : `${e.n} of 4 fires lit around the manor.`, 4); break;
    case 'gutter': say('One of the four fires has gone out.', 3); break;
    case 'toll': tollT = 0; sound.toll({ x: e.x, y: 1.6, z: e.z }); shake = Math.max(shake, .25); say(e.all ? 'The bell answers the fires.' : 'The bell stops her where she stands. Then she will come to see who rang it.', 5); break;
    case 'wellSealed': burnAge = 0; parts.burn.material.uniforms.uCold.value = 1; parts.burn.material.uniforms.uAt.value.set(e.x, 0, e.z); glitchT = .5; say('The well closes over her. It will not hold for ever, but she will be weaker.', 6); break;
    case 'emerge': emergeT = 1.6; emergeY = e.how === 'water' ? -1.75 : e.how === 'lift' ? -1.4 : 0; if (Math.hypot(e.x - me.x, e.z - me.z) < 24) { if (e.how === 'water') sound.splash({ x: e.x, y: .1, z: e.z }); else if (e.how === 'lift') sound.lift({ x: e.x, y: .5, z: e.z }); else { sound.door({ x: e.x, y: 1, z: e.z }); let b = null; for (const d of world.doors) if (!b || Math.hypot(d.x - e.x, d.z - e.z) < Math.hypot(b.x - e.x, b.z - e.z)) b = d; if (b) b.want = 1; } } break;
    case 'deep': say('The water has reached the lintels of the lower rooms. Do not stay in it.', 6); break;
    case 'seal': if (world.ch === 4) { sound.relic(mine ? null : at); if (e.seals < SEALS_NEEDED) say(both(`${e.seals} of 4 laid on her grave.`, `四つのうち${e.seals}つを、墓に供えた。`), 4); break; } if (world.ch === 3) { sound.flame(mine ? null : at, true); sound.bell(.35); say(e.seals >= SEALS_NEEDED ? both('Five flames. The whole house is watching.', '五つの火。客席じゅうが、こちらを見ている。') : both(`${e.seals} of ${SEALS_NEEDED} candles lit. Another row of seats has filled.`, `${SEALS_NEEDED}本のうち${e.seals}本。客席が、また埋まった。`), 4); break; } if (world.ch === 2) { sound.fire(mine ? null : at); burnAge = 0; parts.burn.material.uniforms.uCold.value = 0; parts.burn.material.uniforms.uAt.value.set(ALTAR.x, .3, ALTAR.z); say(e.seals >= SEALS_NEEDED ? 'The last of them burns.' : `${e.seals} of ${SEALS_NEEDED} given to the fire.`); break; } sound.bell(.45); say(e.seals >= SEALS_NEEDED ? 'The last seal is set.' : `${e.seals} of ${SEALS_NEEDED} seals set on the gate.`); break;
    case 'gate': setTimeout(() => { moon.shadow.needsUpdate = true; }, 3500); if (world.ch === 5) { sound.bell(.8); sound.gateOpen(); say(both('Her lantern has reached the sea. The shore gates are open. Go out to it, all of you.', '灯籠が、海へ出た。浜の木戸が開いた。全員で、浜へ。'), 7); break; } if (world.ch === 4) { setTimeout(() => { sound.gateOpen(); say(both('It is getting light. The gate at the pass is open. Go down, all of you together.', '空が白みはじめた。峠の門が開いた。全員で、山を下りよう。'), 7); }, 5200); break; } sound.gateOpen(); if (world.ch === 3) { say(both('The street doors are open. Down the flower walk and out, all of you together.', '木戸が開いた。花道を抜けて、全員で外へ。'), 7); break; } if (world.ch === 2) { sound.splash({ x: 24, y: 0, z: 14 }); say('The far gate is open, and the lake is pouring in. Cross the bridge, all of you, now.', 7); break; } say('The torii is open. Everyone through, together.', 6); break;
    case 'burn': case 'selfward': burnAge = 0; parts.burn.material.uniforms.uCold.value = 0; parts.burn.material.uniforms.uAt.value.set(e.x, floorY(e.x, e.z), e.z); if (Math.hypot(e.x - me.x, e.z - me.z) < 12) fx.flash = opt.calm ? .15 : .55; sound.fire(mine ? null : at); if (world.ch === 4) { scare = 0; say(both('One of her things slips from your hand and she lets go to reach for it. It is lost on the mountain again.', '手から品がひとつ滑り落ち、彼女はそれに手を伸ばして離れた。品は、また山のどこかへ。'), 5); break; } if (world.ch === 3) { scare = 0; say(e.type === 'burn' ? both(`${mine ? 'You hold' : who + ' holds'} the flame up to her face. She turns away. The candle is back somewhere in the building.`, `${mine ? '' : who + 'が'}彼女の顔に火をかざした。彼女は顔をそむけた。蝋燭は、また小屋のどこかへ。`) : both('The candle flares in your hand and she lets go. It is back somewhere in the building.', '手の中で火が燃え上がり、彼女は離れた。蝋燭は、また小屋のどこかへ。'), 5); break; } say(e.type === 'burn' ? `${mine ? 'You burn' : who + ' burns'} an ofuda. A new one waits elsewhere.` : 'An ofuda burns itself to ash and she lets go. A new one waits elsewhere.', 5); scare = 0; break;
    case 'banished': glitchT = .5; break;
    case 'vanish': glitchT = .35; break;
    case 'hunt': if (mine) { sound.sting(.8); sound.scream(at, .7); shake = 1; say(world.ch === 5 ? both('He has seen you. Get to the water, or put out your lantern.', '見つかった。水際へ走るか、提灯を消すこと。') : 'She has seen you.', 3); } else sound.scream(at, .6); break;
    case 'stalk': if (mine) sound.clap(at, 1, .5); break;
    case 'lostTrail': if (mine) say(world.ch === 5 ? both('He has lost you, for now.', '今は、見失ったようだ。') : 'She forgets you, for now.'); break;
    case 'bell': sound.bell(.7); if (world.ch === 4) { say(both('Somewhere in the house a man has started to pray.', '家の中で、男が念仏を唱えはじめた。'), 5); break; } if (world.ch === 3) { say(both('A drum behind the stage. The performance has begun.', '舞台裏で太鼓が鳴る。幕が開いた。'), 5); break; } say('A temple bell, though the temple burned years ago.', 5); break;
    case 'beto': if (mine) { beto = { t: 0, step: .4, back: 3.4, pass: 0 }; if (!store.get('beto', 0)) { say('Clogs, walking behind you.', 4); store.set('beto', 1); } } break;
    case 'betoLook': if (mine) { beto = null; sound.sting(.6); glitchT = .6; say('Nobody is there. You should not have looked.'); } break;
    case 'betoPass': if (mine && beto) { beto.pass = 1; say('The footsteps go around you, and on.'); } break;
    case 'betoEnd': if (mine) beto = null; break;
    case 'player_downed': case 'player_killed': if (mine) lastWhy = e.why; seized(e); break;
    case 'revive': if (mine) recover(); else standUp(e.id); sound.bell(.3); say(mine ? `${nameOf(e.by)} pulls you to your feet.` : e.by === net.id ? `You pull ${who} up.` : `${who} is up again.`); break;
    case 'taken': if (!mine) { say(e.why === 'bled' ? `Nobody reached ${who} in time.` : `${who} is gone.`, 5); sound.taken(place(e.id), 'oiwa'); } else if (e.why === 'bled') { ownEnd = true; sound.sting(.7); showDeath('bled'); } break;
    case 'lantern': if (!mine) sound.flame(at, e.on); break;
    case 'ping': { const label = { here: 'Over here', run: 'Run', quiet: 'Quiet' }[e.kind]; sound.ping(e.kind, mine ? null : { x: e.x, y: 1.5, z: e.z }); const el = document.createElement('span'); el.textContent = mine ? label : `${who}: ${label}`; $('marks').append(el); marks.push({ el, id: e.id, x: e.x, z: e.z, t: 3.4, mine }); break; }
    case 'won': case 'lost': endT = e.type === 'won' ? 2 : ownEnd ? .05 : 3.4; endGame(e); break;
  }
}
let her = null, ending = null; function endGame(e) { ending = e; }
const HISV = Object.fromEntries(Object.entries(HIS).map(([k]) => [k, []])); for (const [f, u] of Object.entries(import.meta.glob('./voice/ie*.mp3', { eager: true, query: '?url', import: 'default' }))) { const [k, i] = { ie0: ['first', 0], ie1: ['hunt', 0], ie2: ['hunt', 1], ie3: ['snuff', 0], ie4: ['held', 0], ie5: ['lost', 0], ie6: ['caught', 0] }[f.match(/ie\d/)[0]]; HISV[k][i] = u; }
/** After the last chapter is won: a short film, on this screen's own clock, and then the record. */
let fin = null, grab = 0;
function playEnding() { const e = ending; ending = null; tale.hush(); for (const m of mates.values()) m.drop?.put(); mode = 'end'; input.setActive(false); document.body.classList.remove('play'); $('hud').hidden = $('touch').hidden = true; her = null; $('her').classList.remove('on'); $('say').classList.remove('on'); scares.stop(); scare = 0; fin = { t: 0, e }; cut.begin(5, { x: me.x, z: me.z, slot: 0 }, INTRO, closing(e.end)); tale.closing(e.end, finish); }
function finish() { if (!fin) return; const e = fin.e; dropFilm(); ending = e; showEnd(); ending = null; }
function dropFilm() { if (!fin) return; fin = null; cut.stop(); tale.shut(); cam.fov = baseFov(); cam.updateProjectionMatrix(); post.fresh = true; Object.assign(fx, { trail: 0, flash: 0, near: 0, glitch: 0, black: 0, dread: 0 }); for (const o of [oiwa, ghost]) o.root.rotation.set(0, 0, 0); oiwa.root.visible = ghost === oiwa; }
function showEnd() {
  $('curse').hidden = $('spirit').hidden = true; document.body.classList.remove('fallen', 'gone'); fx.spirit = 0;
  const w = ending.type === 'won'; mode = 'end'; input.setActive(false); document.body.classList.remove('play'); $('hud').hidden = true; $('touch').hidden = true; document.body.classList.add('over');
  void w; tale.hush(); tale.debrief(ending); if (ending.end === 'true') { keep(store, world.ch); shelf(store); }
  { const n = $('next'), t = net.lobby?.open || !(net.solo || net.lobby?.host === net.id) ? null : onward(ending, world.ch), to = world.ch + 1; n.hidden = !t; n.textContent = t || ''; n.onclick = () => { document.body.classList.remove('over'); store.set('ch', to); chap = to; if (net.solo) { net = new LocalSession(net.name, to); drawChapters(to); net.begin(handlers); } else { net.chapter(to); net.start(); } }; }
  const host = net.solo || net.lobby?.host === net.id; $('again').hidden = !host; $('endWait').hidden = host; show('end');
}
function toggleLamp() { if (me.state !== 'up' || me.hide >= 0 || mode !== 'play') return; me.lantern = !me.lantern; sound.flame(null, me.lantern, true); $('bLamp').classList.toggle('hot', me.lantern); }
async function talk(on) { if (!net || net.solo || mode !== 'play') return; if (net.lobby?.open) return on && say('Voice is off among strangers. Use the calls instead.'); if (on) { try { net.v ||= new Voice(net, sound); const fresh = !net.v.stream; await net.v.enable(); if (fresh) say('Voice is on. Hold the talk control to speak.'); } catch (e) { return say(e.message, 6); } } net.v?.talk(on); $('talk').hidden = !(on && net.v?.stream); }

// ---------- hiding ----------
let peek = null, wasHolding = false, puffT = 0, beatT = 0, nailT = 0, pulledFrom = null, listenT = 0;
const spotOf = i => HIDES[i], outYaw = h => Math.atan2(-h.dx, -h.dz);
function goIn(e) { const h = spotOf(e.i); Object.assign(me, { hide: e.i, x: h.x, z: h.z, vx: 0, vz: 0, hideT: 0, yaw: outYaw(h), pitch: 0, speed: 0 }); pulledFrom = null; puffT = .4; say(world.ch === 5 ? (e.seen ? both('He saw you go in.', '隠れるところを、見られた。') : both('Quiet now.', '静かに。')) : e.seen ? 'She saw you go in.' : 'Quiet now.', 2.5); }
function comeOut(e) { const h = spotOf(me.hide); if (e.how === 'pulled' || e.how === 'fled') pulledFrom = { x: e.hx - e.x, z: e.hz - e.z }; Object.assign(me, { hide: -1, x: e.x, z: e.z, vx: 0, vz: 0 }); if (h) me.yaw = outYaw(h); sound.hush2(20000); wasHolding = false; }
/** Breath, heart, and what you can hear through the door. */
function tickHidden(dt) {
  const inside = me.hide >= 0 && me.state === 'up' && !cine, h = inside ? spotOf(me.hide) : null; fx.adapt = damp(fx.adapt || 1, inside ? 2.3 : 1, inside ? 1.6 : 6, dt); document.body.classList.toggle('hid', inside); $('bBreath').hidden = !inside; $('hidden').hidden = !inside; peek.show(h, h ? eyeOf(h, V) : null); if (!h) return; me.hideT += dt;
  const m = snap?.g?.tg === net.id ? snap.g.m : '', near = m === 'listen', holding = input.breath || input.keys.has('Space'), now = holding && !me.gasping;
  if (now !== wasHolding) { wasHolding = now; if (now) sound.gulp(); else if (!me.gasping) sound.puff(true, 1.3); puffT = 1; } if (!now && (puffT -= dt) <= 0) { me.inhale = !me.inhale; sound.puff(!me.inhale, near ? .75 : 1); puffT = me.inhale ? 1 : 1.35; }
  if ((beatT -= dt) <= 0) { const k = near ? 1 : m ? .7 : .35; beatT = 1.15 - .5 * k - (now ? .12 * (1 - me.air) : 0); sound.thump(.25 + .6 * k); } if (near && (nailT -= dt) <= 0) { nailT = 1.3 + Math.random() * 1.1; sound.nails({ x: h.x + h.dx * .5, y: 1.3, z: h.z + h.dz * .5 }, h.kind); }
  sound.hush2(now ? 900 : 2600); const e = $('hidden'), [a, b, c] = e.children; e.classList.toggle('near', !!m); e.classList.toggle('low', me.air < .3 || !!me.gasping); c.style.setProperty('--k', me.air * 100 + '%');
  $('bBreath').classList.toggle('hot', near && !now); put(a, me.gasping ? 'You had to breathe' : now ? 'Holding your breath' : near ? 'Hold your breath' : m ? (world.ch === 5 ? 'He is coming. Get ready' : 'She is coming. Get ready') : 'Hidden'); put(b, input.touch ? (near && !now ? 'Press and hold the button' : '') : now ? '' : 'Hold Space to hold your breath');
}

// ---------- being taken ----------
const openAt = (x, z) => canStand(tileAt(x, z), !!snap?.open), DEATH5 = { caught: ['斬', both('Cut down on the bank', '堀端で斬られた'), both('He never once looked at your face.', '男は最後まで、あなたの顔を見なかった。')], dread: ['狂', both('You looked too long', '見つめすぎた'), both('Behind the paper there is nothing to look at.', '札の裏には、何もなかった。')], pulled: ['斬', both('Pulled from your hiding place', '隠れ場所から引き出された'), both('He knows about hiding. He has done it for years.', '隠れることなら、あの男のほうがよく知っている。')], bled: ['絶', both('Nobody came in time', '間に合わなかった'), both('One more lantern on the water.', '水の上に、灯がひとつ増えた。')] }, DEATH2 = { caught: ['沈', 'Taken under the floor', 'The house has kept everyone she ever pulled down.'], dread: ['狂', 'You looked too long', 'Your mind went out before your lantern did.'], pulled: ['沈', 'Pulled from your hiding place', 'She heard you. Or she always knew.'], bled: ['絶', 'Nobody came in time', 'The water closed over the lantern.'] }, DEATH4 = { caught: ['雪', both('Taken in the snow', '雪の中に消えた'), both('She thought you were him.', '彼女は、あなたを夫だと思った。')], dread: ['狂', both('You looked too long', '見つめすぎた'), both('It is very quiet, under snow.', '雪の下は、とても静かだ。')], pulled: ['雪', both('Pulled from your hiding place', '隠れ場所から引き出された'), both('She heard you. Or she always knew.', '聞こえていたのか。それとも、初めから知っていたのか。')], bled: ['絶', both('Nobody came in time', '間に合わなかった'), both('The snow was faster.', '雪のほうが、早かった。')] }, DEATH3 = { caught: ['幕', both('Taken into the scene', '芝居の中へ'), both('Tomorrow night somebody will play you.', '明日の晩は、誰かがあなたを演じる。')], dread: ['狂', both('You looked too long', '見つめすぎた'), both('The house applauded.', '客席から、拍手が起きた。')], pulled: ['幕', both('Pulled from your hiding place', '隠れ場所から引き出された'), both('She heard you. Or she always knew.', '聞こえていたのか。それとも、初めから知っていたのか。')], bled: ['絶', both('Nobody came in time', '間に合わなかった'), both('They lowered the curtain over you.', 'あなたの上に、幕が下りた。')] }, DEATH = { caught: ['溺', 'Dragged into the canal', 'She drowned, so you drown.'], dread: ['狂', 'You looked too long', 'Your mind went out before your lantern did.'], pulled: ['溺', 'Pulled from your hiding place', 'She heard you. Or she always knew.'], bled: ['絶', 'Nobody came in time', 'The curse ran down like a candle.'] };
function makeDrop() { const o = new THREE.Group(), roll = new THREE.Group(); o.add(roll); const L = makeChochin('御用', { scale: .95 }); L.rotation.z = Math.PI / 2; L.position.x = -.256; roll.add(L); L.traverse(q => { q.castShadow = false; }); const D = new Dropped(o, scene, openAt, .115); D.L = L; return D; }
const shine = (D, k) => setFlame(D.L, k), WOOD = true;
/** One event from the server; the victim, and everyone within sight of it, each play their side of the same three and a bit seconds. */
function seized(e) {
  if (e.id === net.id) { scares.stop(); scare = 0; her = null; $('her').classList.remove('on'); quitCine(); Object.assign(me, { x: e.x, z: e.z, vx: 0, vz: 0, held: 1, state: 'down', hide: -1 }); ownEnd = e.type === 'player_killed'; ghost.strike(); const kk = world.ch === 5 ? 'blade' : world.ch === 2 ? 'drown' : 'oiwa'; cine = new Kill({ kind: kk, ev: e, me, cam, calm: opt.calm, from: e.why === 'pulled' ? pulledFrom : null, clear: openAt, water: kk === 'blade' ? null : (x, z) => tileAt(x, z) === '~' }); $('wheel').hidden = true; document.body.classList.add('cine'); sound.kill(kk, e.why === 'caught'); if (kk === 'drown') burstAt = { x: e.x - Math.sin(cine.yaw) * 1.5, z: e.z - Math.cos(cine.yaw) * 1.5, y: floorY(e.x, e.z), yaw: cine.yaw, t: 0 }; return; }
  const d = Math.hypot(e.x - me.x, e.z - me.z), who = nameOf(e.id); kills.set(e.id, { t: 0, ev: e }); if (world.ch === 2 && d < 34 && !cine) { const a = Math.atan2(e.gx - e.x, e.gz - e.z); burstAt = { x: e.x + Math.sin(a) * 1.4, z: e.z + Math.cos(a) * 1.4, y: floorY(e.x, e.z), yaw: a, t: 0 }; sound.burst({ x: e.x, y: 1.2, z: e.z }); } if (d < 34) sound.taken({ x: e.x, y: 1.4, z: e.z }, 'oiwa'); say(e.type === 'player_killed' ? (world.ch === 5 ? both(`He has killed ${who}.`, `${who}が斬られた。`) : `She has ${who}.`) : `${who} is down. You have ${RULES.bleedSeconds} seconds.`, 5);
}
function quitCine() { if (cine) { cine = null; cam.fov = baseFov(); cam.updateProjectionMatrix(); lamp.color.copy(HOMEC); ghost.R.hair.userData.jaw.value = 0; ghost.R.hair.userData.under.value = 0; } if (lensKit) clearLens(fx, lensKit); $('cineAsk').classList.remove('on'); document.body.classList.remove('cine'); }
/** Undo everything a kill, a curse, a crawl or a death screen can have changed. The only place that does it. */
function forgetDeaths() {
  me.hide = -1; me.air = 1; sound.hush2(20000); quitCine(); sound.unkill(); kills.clear(); myDrop?.put(); deadT = 0; ownEnd = false; pulledFrom = null; fx.spirit = 0; fx.adapt = 1;
  const d = $('dead'); d.hidden = true; d.classList.remove('out'); $('curse').hidden = $('spirit').hidden = true; document.body.classList.remove('fallen', 'gone', 'hid');
}
/** Saved. The server says you are standing, so you stand, whatever this screen was still in the middle of showing. */
function recover() {
  const others = new Map(kills); forgetDeaths(); for (const [id, K] of others) kills.set(id, K); scares.stop();
  Object.assign(me, { state: 'up', held: 0, rv: 0, bleed: 0, lantern: true, winded: false, stamina: Math.max(me.stamina, .6), vx: 0, vz: 0, roll: 0, pitch: clamp(me.pitch, -.6, .6), fall: Math.min(me.fall, .7) });
  Object.assign(fx, { eye: 1, glitch: 0, trail: 0, flash: 0, near: 0, blur: 1, dread: Math.min(fx.dread, .5) }); shake = scare = glitchT = 0; post.fresh = true; // and nothing of the old picture is carried into the next
  if (mode === 'play') { $('hud').hidden = false; input.active = true; touchUI(input.touch); }
}
function standUp(id) { const m = mates.get(id); if (!m) return; if (m.drop.on) m.drop.put(); kills.delete(id); }
function endCine() {
  if (me.state === 'up') return recover();
  const near = [...mates.values()].filter(m => m.st === 'up').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; // you come round facing whoever might help
  me.yaw = near ? Math.atan2(-(near.x - me.x), -(near.z - me.z)) : cine.yaw; me.pitch = 0; me.fall = 1; me.lantern = true; quitCine(); post.fresh = true; if (ownEnd) return showDeath(lastWhy); fx.eye = .001; say(world.ch === 5 ? both('He has walked on. You cannot stand.', '男は行ってしまった。立ち上がれない。') : 'She let go. You cannot stand.', 4);
}
let lastWhy = 'caught';
function showDeath(why) { const D = world.ch === 5 ? DEATH5 : world.ch === 4 ? DEATH4 : world.ch === 3 ? DEATH3 : world.ch === 2 ? DEATH2 : DEATH, [ch, a, b] = D[why] || D.caught; document.fonts?.load('40px Brush', ch).then(() => brush($('deadK'), ch), () => brush($('deadK'), ch)); brush($('deadK'), ch); $('deadWhy').textContent = pick(a); $('deadSub').textContent = pick(b); const e = $('dead'); e.classList.remove('out'); e.hidden = false; deadT = 3.1; }
/** Clocks for both sides, and any light left lying in the street. */
function tickDeaths(dt, real) { // real: time as the server counts it. A slow or sleeping screen skips ahead in the scene and never falls behind the rescue
  if (cine && (mode === 'play' || !net?.solo)) { const was = cine.t; cine.t += real; if (was < .42 && cine.t >= .42) myDrop.drop(V2.set(me.x - Math.sin(me.yaw) * .4, me.y + 1.1, me.z - Math.cos(me.yaw) * .4), cine.ev.yaw, floorY(me.x, me.z)); if (cine.done) endCine(); }
  if (deadT > 0) { deadT -= real; if (deadT < .8) $('dead').classList.add('out'); if (deadT <= 0) $('dead').hidden = true; }
  for (const [id, K] of kills) { const m = mates.get(id), was = K.t, e = K.ev; K.t += real; if (!m || K.t > 4.2) { kills.delete(id); continue; } const at = q => was < q && K.t >= q, d = Math.hypot(e.x - me.x, e.z - me.z), jolt = k => { if (d < 16 && !cine) shake = Math.max(shake, k * (1 - d / 16) * (opt.calm ? .3 : 1)); };
    if (at(.12)) jolt(1); if (at(.42)) m.drop.drop(m.a.lampPos, e.yaw, floorY(e.x, e.z)); if (at(2.1)) { jolt(.8); burnAge = 0; const u = parts.burn.material.uniforms; u.uCold.value = 1; u.uAt.value.set(e.x, floorY(e.x, e.z) - .7, e.z); } }
  roll(myDrop, dt); for (const m of mates.values()) roll(m.drop, dt);
}
function roll(D, dt) { if (!D?.on) return; if (D.update(dt)) sound.knockdown({ x: D.pos.x, y: .1, z: D.pos.z }, WOOD); shine(D, D.glow); }
const poseOf = p => { const K = kills.get(p.id); return K && K.t < .95 ? 'up' : p.st; }, LP = new THREE.Vector3(), lightOf = D => LP.copy(D.pos).setY(D.pos.y + .07);
const watched = () => { const l = [...mates.values()].filter(m => m.st !== 'taken').sort((a, b) => (b.st === 'up') - (a.st === 'up')); return l.length ? l[spect % l.length] : null; };

// ---------- screens ----------
let back = 'title';
const rank = ranking(show, () => back);
function show(id) { for (const s of $('menu').children) s.hidden = s.id !== id; $('menu').hidden = !id; if (id && !['rules', 'settings', 'fastest'].includes(id)) back = id; }
function note(t, bad) { $('note').textContent = t; $('note').classList.toggle('bad', !!bad); }
function say(t, s = 3.6) { const e = $('say'); if (!t) return; e.textContent = pick(t); e.classList.add('on'); sayT = s; }
function showFigure() { if (!ghost) return; me.yaw = .06; ghost.root.visible = true; }
function toTitle() { dropFilm(); tale.end(); tale.hush(); dropRelic(); relicI = -1; forgetDeaths(); net?.leave(); net = null; begun = null; gather(false); if (built) $('veil').hidden = true; mode = 'title'; for (const id of [...mates.keys()]) dropMate(id); $('hud').hidden = $('touch').hidden = true; input.setActive(false); document.body.classList.remove('play', 'over'); if (hands) hands.root.visible = false; Object.assign(me, { state: 'up', dread: 0, fall: 0 }); fx.eye = 1; scare = 0; if (location.search && !__STANDALONE__) history.replaceState(null, '', location.pathname); show('title'); showFigure(); note(''); changeOver(); }
function toRoom() { dropFilm(); forgetDeaths(); mode = 'title'; $('hud').hidden = $('touch').hidden = true; input.setActive(false); document.body.classList.remove('play', 'over'); if (hands) hands.root.visible = false; fx.eye = 1; scare = 0; Object.assign(me, { state: 'up', dread: 0, fall: 0 }); show('room'); showFigure(); }
function pause() { if (mode !== 'play') return; mode = 'pause'; input.setActive(false); $('touch').hidden = $('hud').hidden = true; $('pauseNote').textContent = net.solo ? '' : 'The others cannot pause. Neither can she.'; document.body.classList.add('over'); show('pause'); }
function touchUI(t) { document.body.classList.toggle('touch', t); $('touch').hidden = !(t && mode === 'play'); $('bTalk').hidden = !net || net.solo || !!net.lobby?.open || !Voice.possible; $('bPing').hidden = !!net?.solo; $('bLamp').classList.toggle('hot', me.lantern);
  $('keys').textContent = t ? 'Left thumb walks: push past the ring to run. Drag anywhere on the right to look.' : 'WASD or arrows to walk, mouse to look, Shift to run, F lantern, E use, hide or revive (hold), Space hold your breath while hidden, Q burn an ofuda, hold C for calls (or 1, 2, 3), hold V to talk, Esc to pause.'; }
function drawLobby(l) { if (mode === 'play' || mode === 'pause') { hud(); touchUI(input.touch); return; } $('rcode').textContent = l.code; const u = $('party'); u.textContent = ''; for (const p of l.players) { const li = document.createElement('li'), i = document.createElement('i'), s = document.createElement('span'); i.style.setProperty('--c', COLORS[p.slot]); s.textContent = [p.id === l.host && 'host', p.id === net?.id && 'you'].filter(Boolean).join(', '); li.append(i, p.name, s); u.append(li); } const host = l.host === net?.id; $('begin').hidden = !host; $('wait').hidden = host; drawChapters(l.chapter, host); if (mode === 'title' && l.chapter !== wish) pickWorld(l.chapter, false); if (mode === 'end') { $('again').hidden = !host; $('endWait').hidden = host; } }
async function openRoom(r, name) { if (!r.ok) { net = null; return note(r.error, true); } const extra = gather(true); if (r.playing) { begun = r.playing; wish = r.playing.ch; $('veil').hidden = false; if (!built) return; built = false; await extra; built = true; lastT = performance.now(); return ready(); } show('room'); if (remote.lobby) drawLobby(remote.lobby); let base = location.origin; if (/^(localhost|127\.|\[::1)/.test(location.hostname)) { try { base = (await (await fetch('/api/lan')).json()).urls[0] || base; } catch { /* keep localhost */ } } const local = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1)/.test(location.hostname); $('shareHow').textContent = local ? 'Others on the same Wi-Fi can scan this, or open:' : 'Friends anywhere can scan this, or open:'; const url = `${base}/?room=${r.code}`; $('link').textContent = url; $('qr').src = '/api/qr?text=' + encodeURIComponent(url); $('qr').hidden = false; history.replaceState(null, '', '?room=' + r.code); }
let stale = false;
/** The offline copy lets you in while the server sleeps, but it may be last week's game. Once the server answers, ask it which build is the newest and change over, never in the middle of a match. */
async function freshen() {
  if (__STANDALONE__ || !import.meta.env.PROD) return; const mine = [...document.scripts].map(x => x.src && new URL(x.src).pathname).find(u => u?.startsWith('/assets/'));
  try { const q = await fetch('/files.json', { cache: 'no-store' }); if (q.ok) stale = !(await q.json()).includes(mine); } catch { return; }
  if (stale) { try { if (sessionStorage.getItem('left') === mine) stale = false; } catch { /* private browsing */ } } changeOver(mine);
}
function changeOver(mine) { if (!stale || net || mode !== 'title') return; stale = false; try { if (mine) sessionStorage.setItem('left', mine); } catch { /* private browsing */ } location.reload(); }
document.addEventListener('visibilitychange', () => { if (!document.hidden && remote) freshen(); });
async function findServer() {
  $('online').hidden = $('quick').hidden = true; if (__STANDALONE__) { $('site').hidden = false; return note('This page is for playing alone.'); }
  note('Looking for the room server.'); remote = await RemoteSession.connect(handlers, () => { if (!remote && mode === 'title') note('The room server is waking up, which can take a minute. You can play alone meanwhile.'); }); if (!remote) return note('The room server did not answer, so only solo play is available. Reload to try again.'); freshen(); if (window.RTCPeerConnection) remote.v = new Voice(remote, sound); /* listen even before speaking */ $('online').hidden = $('quick').hidden = false; note(''); remote.ask('count', {}).then(c => { if (c.ok && c.n > 0 && !$('note').textContent) note(c.n === 1 ? 'One person is out there now.' : `${c.n} people are playing now.`); }); const c = new URLSearchParams(location.search).get('room'); if (c) { $('code').value = c.toUpperCase().slice(0, 4); note(`Press Join to enter room ${$('code').value}.`); }
}
const SITE = 'https://yotsuya-canal.onrender.com';
async function share(b) { // the phone's own share sheet where there is one, otherwise the clipboard
  const text = 'A ghost walks the canal at Yotsuya. Do not meet her eyes. Free in the browser.'; try { if (navigator.share) return await navigator.share({ title: document.title, text, url: SITE }); } catch (e) { if (e.name === 'AbortError') return; }
  const t = b.textContent; try { await navigator.clipboard.writeText(`${text} ${SITE}`); b.textContent = 'Link copied'; } catch { b.textContent = SITE.replace('https://', ''); } setTimeout(() => { b.textContent = t; }, 2600);
}
function ui() {
  $('name').value = store.get('name', ''); const nm = () => $('name').value.trim() || 'Traveller', busy = async f => { sound.start(); const b = document.querySelectorAll('#entry button'); b.forEach(x => { x.disabled = true; }); try { await f(); } finally { b.forEach(x => { x.disabled = false; }); } };
  $('solo').onclick = () => { sound.start(); net = new LocalSession(nm(), chap); gather(false); net.begin(handlers); }; $('quick').onclick = () => busy(async () => { net = remote; await openRoom(await remote.quick(chap)); }); $('shareIt').onclick = $('shareEnd').onclick = e => share(e.currentTarget); $('create').onclick = () => busy(async () => { net = remote; await openRoom(await remote.create(nm(), chap)); }); $('joinForm').onsubmit = e => { e.preventDefault(); const c = $('code').value.trim(); if (c.length !== 4) return note('A room code has four letters.', true); busy(async () => { net = remote; await openRoom(await remote.join(c, nm())); }); };
  $('begin').onclick = () => { sound.start(); net.start(); }; $('leave').onclick = $('home').onclick = toTitle; $('quit').onclick = toTitle; $('again').onclick = () => { document.body.classList.remove('over'); net.solo ? net.begin(handlers) : net.start(); };
  $('resume').onclick = () => { mode = 'play'; document.body.classList.remove('over'); show(null); $('hud').hidden = false; touchUI(input.touch); input.setActive(true); }; $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('link').textContent); $('copy').textContent = 'Copied'; } catch { getSelection().selectAllChildren($('link')); $('copy').textContent = 'Selected, now copy'; } setTimeout(() => { $('copy').textContent = 'Copy link'; }, 1800); };
  document.querySelectorAll('.chap button').forEach(b => { b.onclick = () => { const n = +b.dataset.ch; if (b.closest('.chap').dataset.room) { store.set('ch', n); net.chapter(n); } else pickWorld(n); }; });
  document.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => { const k = back; show(b.dataset.open); back = k; }; }); document.querySelectorAll('[data-back]').forEach(b => { b.onclick = () => show(back); });
  const bind = (id, k, get, after) => { const e = $(id); e.type === 'checkbox' ? e.checked = opt[k] : e.value = opt[k]; e.oninput = e.onchange = () => { opt[k] = get(e); store.set(k, opt[k]); after?.(); }; }; bind('sQ', 'q', e => e.value, () => { resScale = 1; if (opt.q === 'auto') { store.set('auto2', null); store.set('res2', 1); auto = isTouch() ? 'mobile' : 'medium'; } applyQuality(); }); bind('sLook', 'look', e => +e.value, () => { input.sens = opt.look; }); bind('sVol', 'vol', e => +e.value, () => { sound.vol = opt.vol; if (sound.out) sound.out.gain.value = opt.vol; }); bind('sBright', 'bright', e => +e.value, resize); bind('sJumps', 'jumps', e => e.checked); bind('sSubs', 'subs', e => e.checked); bind('sCalm', 'calm', e => e.checked); bind('sMap', 'map', e => e.checked, () => mini?.show(opt.map));
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
}
function hud() {
  if (!snap) return; const s = $('seals'); if (!s.children.length) for (let i = 0; i < SEALS_NEEDED; i++) s.append(document.createElement('i')); [...s.children].forEach((e, i) => { e.className = i < snap.seals ? 'set' : i < snap.seals + snap.held ? 'held' : ''; });
  const left = SEALS_NEEDED - snap.seals - snap.held; if (world.ch === 5) $('goal').textContent = pick(snap.open ? both('Out to the shore, north', '北の浜へ出る') : !snap.bl ? both('Relight her lantern', '灯籠の灯を、ともし直す') : snap.sl.some(k => k > 0 && k < 1) ? both('Turn the windlass, hold use', '長押しで、水門を巻き上げる') : snap.held && snap.sl.some(k => !k) ? both('Fit the handle to a sluice', '水門に把手をはめる') : snap.bw ? both(`Find a handle, ${left} left in the town`, `把手を探す。町にあと${left}本`) : snap.bm ? both('Stay beside her lantern', '灯籠のそばを歩く') : both('Go back to her lantern', '灯籠のそばへ戻る')); else if (world.ch === 4) $('goal').textContent = pick(snap.open ? both('Out through the pass, north', '北の峠から、山を下りる') : left > 0 ? both(`${left} of her things to find`, `彼女の品を、あと${left}つ探す`) : snap.seals < SEALS_NEEDED ? both('Lay them on her grave, north', '北の墓に供える') : both('Call her name at the grave', '墓の前で、名を呼ぶ')); else if (world.ch === 3) $('goal').textContent = pick(snap.open ? both('Out by the street doors, north', '木戸から外へ、北') : left > 0 ? both(`${left} candle${left > 1 ? 's' : ''} still to find`, `あと${left}本の蝋燭を探す`) : both('Light them at the front of the stage', '舞台の前に、蝋燭をともす')); else if (world.ch === 2) { $('goal').textContent = snap.open ? 'Cross the bridge, north' : left > 0 ? `${left} heirloom${left > 1 ? 's' : ''} still in the manor` : 'Burn them at the shrine, north'; [...$('fires').children].forEach((e, i) => { e.className = snap.ws ? 'sealed' : snap.br[i] > 0 ? snap.br[i] < 20 ? 'low' : 'on' : ''; }); } else $('goal').textContent = snap.open ? 'Leave through the torii' : left > 0 ? `${left} ofuda still hidden` : 'Carry them to the torii, north';
  const u = $('mates'), key = snap.p.map(p => p.id + p.st + p.b * (p.st === 'down')).join(); if (u.dataset.k !== key) { u.dataset.k = key; u.textContent = ''; for (const p of snap.p) if (p.id !== net.id) { const li = document.createElement('li'); li.style.setProperty('--c', COLORS[p.s]); li.className = p.st; li.textContent = p.n + (p.st === 'down' ? `, fallen, ${p.b}s` : ''); u.append(li); } }
}
function context() { // what would E do right now?
  if (!snap || me.state !== 'up') return null; if (me.hide >= 0) return { t: 'Climb out', b: 'Get out' }; const fallen = snap.p.find(p => p.st === 'down' && !p.k && Math.hypot(p.x - me.x, p.z - me.z) < RULES.reach); if (fallen) return { t: `Hold to revive ${fallen.n}`, b: 'Revive', p: fallen.rv };
  if (relicO && Math.hypot(relicO.position.x - me.x, relicO.position.z - me.z) < 1.8) return { t: STORY[world.ch || 1].relic.take, b: 'Take' };
  for (const i of snap.of) { const p = ofudaPose(i); if (Math.hypot(p.x - me.x, p.z - me.z) < RULES.reach) return { t: world.ch === 5 ? pick(both('Take the handle', '把手を取る')) : world.ch === 4 ? pick(both(`Take ${THINGS[i % 4].en}`, `${THINGS[i % 4].ja}を取る`)) : world.ch === 3 ? pick(both('Take the candle', '蝋燭を取る')) : world.ch === 2 ? `Take her ${HEIRLOOMS[i % 4]}` : 'Take the ofuda', b: 'Take' }; }
  if (world.ch === 2) {
    const at = (o, r) => Math.hypot(o.x - me.x, o.z - me.z) < r; if (at(ALTAR, 2.2) && !snap.open) return snap.held ? { t: snap.held > 1 ? `Give ${snap.held} to the fire` : 'Give it to the fire', b: 'Burn' } : { t: `The fire wants ${SEALS_NEEDED - snap.seals} more`, b: 'Use', idle: 1 };
    const i = BRAZIERS.findIndex(b => at(b, 1.9)); if (i >= 0 && !snap.ws && snap.br[i] < 8) return me.lantern ? { t: 'Light the fire pot', b: 'Light' } : { t: 'Relight your lantern first', b: 'Use', idle: 1 };
    if (at(BELL, 2.2)) return snap.bl > 0 ? { t: `The bell is still humming, ${snap.bl}s`, b: 'Use', idle: 1 } : { t: !snap.ws && snap.br.every(v => v > 0) ? 'Ring the bell and seal the well' : 'Ring the temple bell', b: 'Ring' };
  }
  if (world.ch === 5 && snap.sl) {
    if (!snap.bl && Math.hypot(BOAT.x - me.x, snap.bz - me.z) < BOAT.reach) return { t: pick(both('Relight her lantern', '灯籠に火をともす')), b: pick(both('Light', 'ともす')), hot: 1 };
    const i = SLUICES.findIndex(q => Math.hypot(q.x - me.x, q.z - me.z) < CRANK.reach); if (i >= 0 && snap.sl[i] < 1) return snap.sl[i] ? { t: pick(both('Hold to turn the windlass', '長押しで巻き上げる')), b: pick(both('Turn', '回す')), p: snap.sl[i], hot: 1 } : snap.held ? { t: pick(both('Fit the handle', '把手をはめる')), b: pick(both('Fit', 'はめる')), hot: 1 } : { t: pick(both('The windlass has no handle', '把手がない')), b: 'Use', idle: 1 };
  }
  if (world.ch === 4 && !snap.open && Math.hypot(ALTAR.x - me.x, ALTAR.z - me.z) < 2.5) return snap.held ? { t: pick(both('Lay it on her grave', '墓に供える')), b: 'Lay' } : snap.seals >= SEALS_NEEDED ? { t: pick(both(`Call her name (${snap.cl} of 3)`, `名を呼ぶ（${snap.cl}／3）`)), b: 'Call', hot: 1 } : { t: pick(both(`${SEALS_NEEDED - snap.seals} still missing`, `あと${SEALS_NEEDED - snap.seals}つ足りない`)), b: 'Use', idle: 1 };
  if (world.ch === 3 && !snap.open && Math.hypot(ALTAR.x - me.x, ALTAR.z - me.z) < 2.3) return snap.held ? { t: pick(snap.held > 1 ? both(`Light ${snap.held} candles`, `蝋燭を${snap.held}本ともす`) : both('Light the candle', '蝋燭をともす')), b: 'Light' } : { t: pick(both(`${SEALS_NEEDED - snap.seals} more to light`, `あと${SEALS_NEEDED - snap.seals}本`)), b: 'Use', idle: 1 };
  if (world.ch === 1 && Math.abs(me.x - GATE_X) < 4 && me.z < GATE_Z + 3 && !snap.open) return snap.held ? { t: `Set ${snap.held} on the gate`, b: 'Seal' } : { t: `Sealed. ${SEALS_NEEDED - snap.seals} ofuda needed`, b: 'Use', idle: 1 };
  { const i = HIDES.findIndex(h => { const f = before(h, .45); return Math.hypot(f.x - me.x, f.z - me.z) < HIDE.reach; }); if (i >= 0) return snap.p.some(p => p.h === i) ? { t: 'Someone is inside', b: 'Use', idle: 1 } : { t: 'Hide in the ' + ({ closet: 'wardrobe', tub: 'tub', locker: 'locker' })[HIDES[i].kind], b: 'Hide' }; }
  if (world.ch === 3 && snap.held && snap.g && Math.hypot(snap.g.x - me.x, snap.g.z - me.z) < RULES.wardRange) return { t: pick(both('Hold the flame up to her', '彼女に火をかざす')), b: 'Burn', hot: 1 };
  if (world.ch === 1 && snap.held && snap.g && Math.hypot(snap.g.x - me.x, snap.g.z - me.z) < RULES.wardRange) return { t: 'Burn an ofuda', b: 'Burn', hot: 1 }; return null;
}

// ---------- frame ----------
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), RIM = { position: new THREE.Vector3() }; let lastT = 0;
const SM = { a: null, b: null, k: 0 }; function sample(now) { // interpolate everyone else a moment in the past
  const t = now - (net?.solo ? 55 : 115); let a = buf[0], b = buf[buf.length - 1]; for (let i = 0; i < buf.length - 1; i++) if (buf[i].at <= t && buf[i + 1].at >= t) { a = buf[i]; b = buf[i + 1]; break; } if (t > b.at) a = b; const k = a === b ? 1 : clamp((t - a.at) / (b.at - a.at), 0, 1); SM.a = a; SM.b = b; SM.k = k; return SM;
}
/** A foot comes down. In water it throws drops, sends out a ring and is heard. foot: 1 left, -1 right. */
function tread(pos, x, z, vx, vz, yaw, foot, run) {
  if (world.print) { const l = Math.hypot(vx, vz) || 1; world.print(x - Math.cos(yaw) * .1 * foot, z + Math.sin(yaw) * .1 * foot, Math.atan2(-vx / l, -vz / l), foot); return; }
  const v = Math.hypot(vx, vz) || 1, fx2 = x + vx / v * .34 - Math.cos(yaw) * .095 * foot, fz = z + vz / v * .34 + Math.sin(yaw) * .095 * foot, w = waterAt(world, T.noise, fx2, fz); if (!w.k) return; const k = Math.min(1, w.k * (run ? 1.3 : .85));
  spray.throw(fx2, w.y, fz, k, vx, vz, tier().parts); if (w.k > .3) { ripple(fx2, fz, k); sound.slosh(pos, !pos, k, run); } if (w.deep > .2) sound.wade(pos, !pos, Math.min(1, w.deep));
}
/** Your own legs, only while they are yours to use and you are looking low enough to see them. */
function drawLegs(dt, playing) {
  const on = playing && (!cut.on || cut.P.body) && !cine && scare <= 0 && me.hide < 0 && me.state === 'up' && me.fall < .3, r = legs.root, d = wrap(me.yaw - bodyYaw); bodyYaw = on ? wrap(bodyYaw + (Math.abs(d) > 1 ? d - Math.sign(d) : 0) + (me.speed > .3 ? wrap(me.yaw - bodyYaw) * Math.min(1, dt * 10) : 0)) : me.yaw;
  r.visible = on && me.pitch < -.12; if (!r.visible) return; const s = Math.sin(me.yaw), c = Math.cos(me.yaw), v = Math.max(.6, Math.hypot(me.vx, me.vz)); r.position.set(me.x + s * .06, me.y, me.z + c * .06); r.rotation.y = bodyYaw + Math.PI; legs.update(dt, me.bob, me.speed, -(me.vx * s + me.vz * c) / v, (me.vx * c - me.vz * s) / v);
}
function movePlayer(dt) {
  if (cut.on) { input.read(); const ox = me.x, oz = me.z, P = (cut.update(fin ? (fin.t += dt) : INTRO - tale.left, dt), cut.P), k = 1 / Math.max(dt, .004), far = Math.hypot(P.x - ox, P.z - oz) > 1.5; me.dyaw = far ? 0 : clamp(wrap(P.yaw - me.yaw), -.08, .08); me.dpitch = far ? 0 : clamp(P.pitch - me.pitch, -.06, .06); me.vx = far ? 0 : (P.x - ox) * k; me.vz = far ? 0 : (P.z - oz) * k; me.x = P.x; me.z = P.z; me.y = P.g; me.yaw = P.yaw; me.pitch = P.pitch; me.speed = P.gait ? P.speed : 0; me.run = P.gait > 1; me.moving = false; me.fall = 0; me.accel = 0; if (P.gait) { me.bob = P.bob; me.step += P.speed * dt; const stride = me.run ? 1.15 : .78; if (me.step > stride) { me.step %= stride; sound.step(null, me.x, me.z, me.run, true); if (Math.random() < .5) sound.rustle(null, true); } } return; }
  if (tale.on) { input.read(); const w = tale.wake; me.vx = me.vz = me.speed = 0; me.moving = me.run = false; me.dyaw = me.dpitch = 0; me.pitch = tale.shot ? -.9 * (1 - w * w * (3 - 2 * w)) : 0; return; }
  const i = input.read(), fear = fx.dread; let dyaw = i.dx, dpitch = i.dy; if (mode !== 'play') dyaw = dpitch = 0; if (scare > 0 || cine) dyaw = dpitch = 0; me.yaw = wrap(me.yaw + dyaw); const p0 = me.pitch; me.pitch = clamp(me.pitch + dpitch, -1.45, 1.45);
  let ax = 0, az = 0, run = false; if (mode === 'play' && (me.state === 'up' || me.state === 'down' && !me.held) && scare <= 0 && me.hide < 0 && !cine) { run = me.state === 'up' && i.run && !me.winded && i.y < .3 && Math.hypot(i.x, i.y) > .5; const v = me.state !== 'up' ? RULES.crawl : run ? RULES.sprint : RULES.walk * (i.y > .3 ? .8 : 1), s = Math.sin(me.yaw), c = Math.cos(me.yaw), W = world.ch === 2 && snap ? wade(me.x, me.z, snap.w) : 1; me.wading = W < .97 ? 1 - W : 0; ax = (i.x * c + i.y * s) * v * W; az = (-i.x * s + i.y * c) * v * W; }
  me.stamina = clamp(me.stamina + (run ? -dt / 5.2 : dt / (me.speed < .3 ? 5 : 8)), 0, 1); if (me.stamina <= 0) me.winded = true; else if (me.stamina > .35) me.winded = false; const acc = Math.hypot(me.vx, me.vz); me.vx = damp(me.vx, ax, 9, dt); me.vz = damp(me.vz, az, 9, dt); const ox = me.x, oz = me.z; if (me.hide >= 0) me.vx = me.vz = 0; else [me.x, me.z] = resolve(me.x + me.vx * dt, me.z + me.vz * dt, RULES.radius, !!snap?.open);
  const real = Math.hypot(me.x - ox, me.z - oz) / Math.max(dt, .001); me.speed = damp(me.speed, real, 12, dt); me.run = run && real > 2.6; me.step += real * dt; const stride = me.run ? 1.15 : .78; if (me.step > stride) { me.step -= stride; me.foot = -(me.foot || 1); if (me.state === 'up') { sound.step(null, me.x, me.z, me.run, true); tread(null, me.x, me.z, me.vx, me.vz, me.yaw, me.foot, me.run); if (Math.random() < .5) sound.rustle(null, true); } else sound.rustle(null); } me.bob = (me.step / stride + (me.foot > 0 ? 1 : 0)) * Math.PI;
  me.y = damp(me.y, floorY(me.x, me.z), 14, dt); me.dyaw = dyaw; me.dpitch = me.pitch - p0; me.accel = (Math.hypot(me.vx, me.vz) - acc) / Math.max(dt, .004) * .05; me.fall = damp(me.fall, me.state === 'up' ? 0 : 1, 4, dt);
  me.moving = real > .5; if (net?.solo && (sendIn -= dt) <= 0 && (mode === 'play' || mode === 'pause')) { sendIn = 1 / 20; sendMe(); }
  void fear;
}
const DAWN = new THREE.Color(0xffb890), WHITE = new THREE.Color(0x3d4a5e), mateNear = d => { for (const m of mates.values()) if (Math.hypot(d.x - m.x, d.z - m.z) < 1.9) return true; return false; };
const NEAR = [], TWO = [null, null];
/** The nearest few lamps, in order, with at most two friends' lights among them. Reuses the same list every frame. */
function litLamps() {
  const most = lit.q.pool + lit.n + 1; NEAR.length = 0; TWO[0] = TWO[1] = null; let d0 = 99, d1 = 99;
  for (const m of mates.values()) { if (!(m.on > .02)) continue; const d = Math.hypot(m.x - cam.position.x, m.z - cam.position.z); if (d < d0) { TWO[1] = TWO[0]; d1 = d0; TWO[0] = m; d0 = d; } else if (d < d1) { TWO[1] = m; d1 = d; } }
  for (let i = 0; i < (most > 3 ? 2 : 1); i++) { const m = TWO[i]; if (!m) continue; const l = m.lamp; l.x = m.at.x; l.y = m.at.y; l.z = m.at.z; l.f = m.on; l.d = (i ? d1 : d0) * .5; if (l.d < 8.5) insert(l, most); }
  for (const l of world.lamps) { if (l.cut) continue; if (l.k === 0 || l.k < .03) continue; l.d = Math.hypot(l.x - cam.position.x, l.z - cam.position.z); insert(l, most); }
}
function insert(l, most) { let i = NEAR.length; if (i >= most && NEAR[i - 1].d <= l.d) return; if (i < most) NEAR.push(l); else i--; while (i > 0 && NEAR[i - 1].d > l.d) { NEAR[i] = NEAR[i - 1]; i--; } NEAR[i] = l; }
const r3 = v => Math.round(v * 1e3) / 1e3;
function sendMe() { net.send({ x: r3(me.x), z: r3(me.z), yaw: r3(me.yaw), pitch: r3(me.pitch), lantern: me.lantern, sprint: !!me.run, moving: !!me.moving, hold: input.hold, breath: input.breath || input.keys.has('Space') }); }
setInterval(() => { if (net && !net.solo && built && (mode === 'play' || mode === 'pause')) sendMe(); }, 60); // the network has its own clock: 16 a second at 20 frames or at 144
function frame(now) {
  if (!built) { lastT = now; return; }
  const real = Math.max(.001, (now - lastT) / 1000 || .016), raw = Math.min(.1, real); lastT = now; step(raw, now, real); lookAround(); post.render(scene, cam, fx, raw); if (mode === 'play' && !cine) watchSpeed(raw);
  lead?.update(raw, mode === 'play' && !tale.on && !cine ? stillNeeded() : null, cam.position);
  if (mode === 'play' && !tale.on) mini.draw(raw, world.ch || 1, { x: me.x, z: me.z, yaw: me.state === 'taken' ? cam.rotation.y : me.yaw }, [...(world.ch === 5 && snap?.bl ? [{ x: BOAT.x, z: Math.max(1, snap.bz), st: 'up', color: '#ffb347' }] : []), ...[...mates.values()].filter(m => m.st !== 'taken').map(m => ({ x: m.x, z: m.z, st: m.st, color: COLORS[m.slot % 4] }))]);
}
/** Oiwa, in the last chapter: up to her shoulders behind her own lantern, or with both hands on him. */
const OW = { x: 24, y: -2.6, z: 58, yaw: Math.PI, mode: 'wander' };
function herInTheWater(dt, g, playing) {
  const R = oiwa.root, f = fin && cut.reel?.wife; if (f) { R.visible = !!f.on; R.rotation.order = 'YXZ'; R.position.set(f.x, f.y, f.z); R.rotation.set(f.rx || 0, f.yaw, 0); if (f.on) oiwa.update(dt, time, f.mode, false); return; } if (fin) { R.visible = false; return; }
  grab = playing ? Math.max(0, grab - dt) : 0; const held = g && g.mode === 'held' && grab > 0, b = world.at, near = Math.hypot(me.x - 24, me.z - b.z), k = Math.min(1, dt * (held ? 6 : 1.6)); let y = b.k > .4 && !staged() && !cut.on ? (near < 4.2 ? -2.72 : -2.47) : -3.3;
  if (held) { const s = Math.sign(24 - g.x) || 1; if (OW.mode !== 'scare') { OW.x = g.x + s * 1.25; OW.z = g.z; OW.y = -2.6; } OW.x += (g.x + s * 1.02 - OW.x) * k; OW.z += (g.z - OW.z) * k; OW.yaw = Math.atan2(g.x - OW.x, g.z - OW.z); OW.mode = 'scare'; y = -.85; } else { if (OW.mode === 'scare') { OW.mode = 'wander'; OW.y = -3.3; } if (OW.y < -3) { OW.x = 24; OW.z = b.z + 2.1; } OW.x += (24 - OW.x) * k; OW.z += (b.z + 2.1 - OW.z) * k; OW.yaw = Math.PI; }
  OW.y += (y - OW.y) * k; R.visible = OW.y > -3.1; if (!R.visible) return; R.position.set(OW.x, OW.y + Math.sin(time * 1.1) * .02, OW.z); R.rotation.set(0, OW.yaw, 0); oiwa.update(dt, time, OW.mode, false);
}
const staged = () => mode === 'title' || (!cut.on && tale.shot === 0);
function step(dt, now, real = dt) {
  if (mode === 'play') tale.update(dt, snap?.in); outT += dt; tickGest(me, dt); { const d = me.state === 'up' && input.hold && snap && net ? snap.p.find(p => p.st === 'down' && !p.k && p.id !== net.id && Math.hypot(p.x - me.x, p.z - me.z) < RULES.reach) : null; me.aid = d && mode === 'play' ? 1 : 0; me.prog = d ? d.rv : 0; } if (relicO) relicO.userData.glint.material.opacity = .1 + .1 * Math.max(0, Math.sin(time * 1.7)) ** 6;
  time += dt; U.uTime.value = time; const playing = mode === 'play' || mode === 'pause' || mode === 'end'; if (net && (mode === 'play' || (!net.solo && playing))) net.update(dt); if (playing) movePlayer(dt);
  scare = Math.max(0, scare - dt); glitchT = Math.max(0, glitchT - dt); shake = Math.max(0, shake - dt * 1.6); burnAge += dt; fx.flash = damp(fx.flash, 0, 5, dt); if (fx.flash < .003) fx.flash = 0; tickDeaths(dt, real); if (endT > 0 && ending && !cine && deadT < .8 && (endT -= dt) <= 0) { if (world.ch === 5 && ending.type === 'won') playEnding(); else { showEnd(); ending = null; } } if (fin) { tale.roll(fin.t); if (fin.t >= cut.reel?.len) finish(); }

  // -- her
  let g = null; const R = ghost.root; if (playing && buf.length) { const { a, b, k } = sample(now); if (snap.g && b.g) { const f = a.g || b.g, jump = Math.hypot(b.g.x - f.x, b.g.z - f.z) > 3; g = { x: jump ? b.g.x : lerp(f.x, b.g.x, k), z: jump ? b.g.z : lerp(f.z, b.g.z, k), yaw: b.g.yaw, mode: { search: 'roam', listen: 'scare', come: 'stalk', rest: 'stalk' }[b.g.m] || b.g.m, tg: b.g.tg }; if (jump || !R.visible) { glitchT = Math.max(glitchT, .2); R.position.set(g.x, R.position.y, g.z); R.rotation.y = g.yaw; } }
    // teammates
    for (const p of b.p) { const m = mates.get(p.id); if (!m) continue; const f = a.p.find(q => q.id === p.id) || p, x = mateX(p, lerp(f.x, p.x, k)), z = mateZ(p, lerp(f.z, p.z, k)), sp = Math.hypot(x - m.x, z - m.z) / dt; m.speed = damp(m.speed, Math.min(sp, 5), 10, dt); m.x = x; m.z = z; m.yaw += wrap(mateYaw(p) - m.yaw) * Math.min(1, dt * 12); m.pitch = damp(m.pitch, p.pt, 12, dt); m.st = p.st; tickGest(m, dt); { let n = 0; if (p.st === 'up') for (const q of b.p) if (q.st === 'down' && q.rv > 0 && Math.hypot(q.x - p.x, q.z - p.z) < RULES.reach + .3) n = 1; m.aid = n; } const r = m.a.root; r.visible = p.st !== 'taken' && p.h < 0; m.a.R.lantern.visible = !m.drop.on; { const K = kills.get(p.id), sink = K?.ev.type === 'player_killed' ? Math.max(0, K.t - 2) * .6 : 0; r.position.set(x, gy(x, z) - sink, z); } r.rotation.y = m.yaw + Math.PI; const on = m.a.update(dt, time + p.s * 9, { speed: m.speed, pitch: m.pitch, lantern: !!p.l && !m.drop.on && p.h < 0, state: poseOf(p), act: m.do, aid: m.aid }), fl = m.drop.on ? m.drop.glow : on * (.88 + .12 * Math.sin(time * 10 + p.s * 3) * Math.sin(time * 6.7)), l = m.drop.on ? lightOf(m.drop) : m.a.lampPos; m.at.copy(l); m.on = fl;
      m.step += m.speed * dt; const st = p.sp ? 1.15 : .78; if (m.step > st) { m.step = 0; if (p.st === 'up') { sound.step({ x, y: .1, z }, x, z, p.sp); sound.rustle({ x, y: 1, z }); m.foot = -(m.foot || 1); tread({ x, y: .1, z }, x, z, -Math.sin(m.yaw) * m.speed, -Math.cos(m.yaw) * m.speed, m.yaw, m.foot, p.sp); } } const vc = sound.voices.get(p.id); if (vc) sound.place(vc.p, x, 1.5, z); } }
  const TT = TITLE[world.ch]; if (staged()) g = { x: TT.her[0] + Math.sin(time * .07) * .1, z: TT.her[1], yaw: TT.her[2], mode: 'stalk' };
  if (cut.on) { const h = cut.her; g = h ? { x: h.x, z: h.z, yaw: h.yaw, mode: h.mode, bare: h.bare } : null; if (h) { R.position.set(h.x, h.y, h.z); R.rotation.y = h.yaw; } }
  if (world.ch === 5) lookFrom(cam.position); let gd = g ? Math.hypot(g.x - me.x, g.z - me.z) : 99; R.visible = !!g; if (g) { const wet = tileAt(g.x, g.z) === '~'; if (emergeT > 0) { if (emergeT === 1.6 && emergeY < 0) R.position.y = emergeY; emergeT -= dt; } R.position.set(g.x, damp(R.position.y, wet ? (world.ch === 5 ? floorY(g.x, g.z) : world.ch === 2 ? -.62 : -.92) : floorY(g.x, g.z), emergeT > 0 ? 2.1 : 6, dt), g.z); R.rotation.y += wrap(g.yaw - R.rotation.y) * Math.min(1, dt * 7); }
  const seen = scares.update(dt, mode === 'play' && !tale.on && opt.jumps && me.state === 'up' && !cine && me.hide < 0 && scare <= 0 && gd > 13 && g?.mode !== 'hunt'); if (seen) { g = { x: seen.x, z: seen.z, yaw: seen.yaw, mode: seen.bare ? 'scare' : 'hunt' }; if (seen.bare) ghost.st.pose = 1; gd = Math.hypot(g.x - me.x, g.z - me.z); R.visible = true; R.position.set(g.x, (seen.water ? 0 : floorY(g.x, g.z)) + seen.lift, g.z); R.rotation.y = g.yaw; }
  if (!cine) for (const K of kills.values()) if (K.ev.her && K.t < 2.8) { const e = K.ev, k = clamp((K.t - .05) / .3, 0, 1), a = Math.atan2(e.gx - e.x, e.gz - e.z), d = g ? Math.hypot(g.x - e.x, g.z - e.z) : 9, tx = d < 1.3 ? g.x : e.x + Math.sin(a) * .7, tz = d < 1.3 ? g.z : e.z + Math.cos(a) * .7, near2 = K.t > .5 && K.t < 2.1 ? .3 : 0; g = { x: lerp(lerp(e.gx, tx, k), e.x, near2), z: lerp(lerp(e.gz, tz, k), e.z, near2), yaw: Math.atan2(e.x - tx, e.z - tz) || a + Math.PI, mode: K.t < 2.3 ? 'scare' : 'feast' }; gd = Math.hypot(g.x - me.x, g.z - me.z); R.visible = true; R.position.set(g.x, floorY(g.x, g.z), g.z); R.rotation.y = g.yaw; }

  // -- camera
  const bobY = Math.abs(Math.sin(me.bob)) * .055 * Math.min(1, me.speed / 2.4) * (me.run ? 1.5 : 1), bobX = Math.sin(me.bob) * .028 * Math.min(1, me.speed / 2.4) * (me.run ? 1.6 : 1), tr = opt.calm ? .25 : 1, d2 = fx.dread * fx.dread;
  if (staged()) { const p = innerWidth < innerHeight; const q = p ? TT.p : TT.w; cam.position.set(TT.x + Math.sin(time * .11) * .12, TT.y + Math.sin(time * .17) * .05, TT.z); cam.rotation.set(q[0], q[1], Math.sin(time * .13) * .008); if (mode === 'title') { me.x = TT.near[0]; me.z = TT.near[1]; me.y = 0; } }
  else {
    let watch = null; if (me.state === 'taken') { watch = watched(); if (watch) { me.x = watch.x; me.z = watch.z; } }
    if (watch) { V.set(watch.x + Math.sin(watch.yaw) * 1.5, floorY(watch.x, watch.z) + 1.95, watch.z + Math.cos(watch.yaw) * 1.5); [V.x, V.z] = resolve(V.x, V.z, .15, true); cam.position.lerp(V, Math.min(1, dt * 5)); cam.rotation.set(-.22, watch.yaw, 0); }
    else { const s = Math.sin(me.yaw), c = Math.cos(me.yaw), n = f => Math.sin(time * f) * Math.sin(time * f * .37 + 1), sh = (shake * .02 + d2 * .006 + (gd < 6 ? (1 - gd / 6) * .007 : 0)) * tr; me.roll = damp(me.roll, clamp(-me.dyaw * 1.3, -.05, .05) + (me.vx * c - me.vz * s) * -.0035, 7, dt); cam.position.set(me.x + c * bobX + n(33) * sh, me.y + lerp(1.55, .34, me.fall) + bobY - .02 + Math.sin(time * 1.4) * .006 * (1 + fx.dread * 2), me.z - s * bobX + n(39) * sh); cam.rotation.set(me.pitch + n(27) * sh * 1.2 + bobY * .08, me.yaw + n(21) * sh, me.roll + me.fall * .2 + d2 * Math.sin(time * .9) * .035 * tr); }
  }
  if (me.hide >= 0 && playing && !cine) { const h = spotOf(me.hide), y = outYaw(h), k = clamp(me.hideT / .45, 0, 1), q = k * k * (3 - 2 * k), br = wasHolding ? 0 : Math.sin(time * 2.7) * .004; me.yaw = y + clamp(wrap(me.yaw - y), -.62, .62); me.pitch = clamp(me.pitch, -.42, h.kind === 'tub' ? .5 : .42); eyeOf(h, V); cam.position.lerpVectors(V2.set(h.x + h.dx * .8, V.y + .25 * (1 - q), h.z + h.dz * .8), V, q); cam.position.y += br; cam.position.x += Math.sin(time * 41) * .0012 * fx.dread; cam.rotation.set(me.pitch, me.yaw, me.roll); }
  if (world.ch === 2 && playing && !cine && cam.position.y < world.water + .14) cam.position.y = world.water + .14;
  if (scare > 0) { const k = scare, y = cam.rotation.y; V.set(-Math.sin(y), 0, -Math.cos(y)); cam.rotation.x = damp(cam.rotation.x, 0, 20, .05); cam.rotation.z = 0; cam.position.y = me.y + 1.5; const ds = .74 + Math.max(0, k - 1.1) * 1.2; R.visible = true; R.position.set(cam.position.x + V.x * ds, me.y - .16, cam.position.z + V.z * ds); R.rotation.y = y; }
  if (staged()) ghost.R.light.distance = 9;
  if (cut.on) { cut.lens(cam, baseFov()); cut.place(R); }
  if (cine) cine.stage(R);
  drawLegs(dt, playing); if (g && playing && Math.hypot(g.x - herX, g.z - herZ) > .55) { herX = g.x; herZ = g.z; if (gd < 16 && (tileAt(g.x, g.z) === '~' || waterAt(world, T.noise, g.x, g.z).k > .3)) ripple(g.x, g.z, .45); } // the water knows where she is
  if (world.ch === 5) herInTheWater(dt, g, playing);
  ghost.update(dt, time, cine ? cine.p.mode : scare > 0 ? 'scare' : g?.mode, !!cine || scare > 0 || gd < 11 || staged());
  if (scare > 0) { const h = ghost.R.head; R.updateMatrixWorld(true); h.getWorldPosition(V2); V.multiplyScalar(.4 + Math.max(0, scare - 1.1) * 1.4).add(cam.position); R.position.add(V.sub(V2)); R.updateMatrixWorld(true); ghost.R.light.position.copy(cam.position).add(V2.set(.12, .22, 0)); } else ghost.R.light.position.set(R.position.x + Math.sin(R.rotation.y) * .5, R.position.y + 1.5, R.position.z + Math.cos(R.rotation.y) * .5);
  if (world.ch === 5 && grab > 0 && g?.mode === 'held') { ghost.R.light.position.set((g.x + OW.x) / 2, .9, g.z + 1.3); ghost.R.light.intensity = 3.4; }
  if (seen && gd < 2.2) ghost.R.light.position.copy(cam.position).add(V2.set(.1, .15, 0));
  if (me.hide >= 0 && !cine && snap?.g?.m === 'listen' && snap.g.tg === net.id && R.visible) { // she bends to the slits and looks along them
    const h = spotOf(me.hide), sway = Math.sin(time * .9) * .1 + Math.sin(time * .37) * .05, lean = 1 - Math.exp(-(listenT += dt) * 2.2); R.updateMatrixWorld(true); ghost.R.head.getWorldPosition(V2); V.set(h.x + h.dx * (1.12 - .22 * lean) + h.dz * sway, cam.position.y + .015 + Math.sin(time * 1.3) * .012, h.z + h.dz * (1.12 - .22 * lean) - h.dx * sway); R.position.add(V.sub(V2).multiplyScalar(lean)); R.updateMatrixWorld(true);
    ghost.R.light.position.set(h.x + h.dx * .52 - h.dz * .2, cam.position.y + .16, h.z + h.dz * .52 + h.dx * .2); ghost.R.light.intensity = .3 * lean;
  } else listenT = 0;
  let rimK = 0; if (cine) { rimK = cine.pin(ghost, RIM); cine.lens(lensKit); $('cineAsk').classList.toggle('on', !!cine.p.prompt); }
  if (!R.visible && !cine) ghost.R.light.intensity = 0;
  cam.updateMatrixWorld(true);

  if (playing) tickHidden(dt); else { peek.show(null); document.body.classList.remove('hid'); }
  // -- lights
  const fl = (hands.root.visible = mode !== 'title' && !staged() && (!cut.on || cut.P.hands)) ? hands.update(dt, time, { do: me.do, aid: me.aid, prog: me.prog || 0, run: me.run ? 1 : 0, bob: me.bob, low: ['mobile', 'low'].includes(quality()), dyaw: me.dyaw || 0, dpitch: me.dpitch || 0, bobX: bobX * 20, bobY: bobY * 14, accel: me.accel || 0, on: (!tale.on || (cut.on ? cut.P.light > 0 : tale.wake > .3)) && me.lantern && me.hide < 0 && (me.state === 'up' ? gloom() < .5 : cine?.p.lamp > .5), dread: fx.dread * 100, down: cine ? cine.t > .42 : me.aid || me.state !== 'up' || me.hide >= 0 || scare > 0 }) : 0; lamp.position.copy(hands.flamePos); if (staged()) lamp.position.set(TT.x, 1, TT.z + .4); lamp.intensity = 16 * fl * (gd < 9 ? 1 - .35 * (1 - gd / 9) * Math.abs(Math.sin(time * 19) * Math.sin(time * 7.3)) : 1); shadowTick++; if (tier().lampEvery && !(cine && !tier().vol) && shadowTick % tier().lampEvery === 0) lamp.shadow.needsUpdate = true;
  if (cine && cine.t > .42) { lamp.color.copy(RIMC); lamp.position.copy(RIM.position); lamp.intensity = rimK * 1.5; } else if (myDrop.on && !cine) { lamp.position.copy(lightOf(myDrop)); lamp.intensity = 10 * myDrop.glow; }
  litLamps(g); const act = lit.q.pool + lit.n, lim = NEAR.length > act ? NEAR[act].d : 99; for (let i = 0; i < pool.length; i++) { const p = pool[i], l = i < act ? NEAR[i] : null; if (!l) { p.intensity = 0; continue; } p.position.set(l.x, l.y, l.z); p.color.setHex(l.c); if (l.mate) { p.intensity = l.i * 2.3 * l.f * clamp((17 - l.d * 2) / 5, 0, 1); continue; } const n = l.x * 1.7 + l.z, gut = .82 + .18 * Math.sin(time * 9 + n) * Math.sin(time * 5.3 + n * 2), dead = g && !l.own && Math.hypot(l.x - g.x, l.z - g.z) < 5 ? .22 + .3 * Math.random() : 1; l.f = damp(l.f ?? 1, dead, 8, dt); p.intensity = l.i * (l.k ?? 1) * 2.3 * gut * l.f * (1 - gloom() * .9) * clamp((lim - l.d) / 2.5, 0, 1); if (l.L) l.L.userData.paper.emissiveIntensity = 2 * gut * l.f; }
  // the same lights drive mist, volume and dust
  let n = 0; const put = (p, c, i) => { if (n < LIGHTS) { L.uLP.value[n].copy(p); L.uLC.value[n].set(c.r, c.g, c.b).multiplyScalar(i); n++; } }; put(lamp.position, lamp.color, lamp.intensity * .2); for (const m of mates.values()) put(m.at, HOMEC, m.on * 3.9); for (const p of pool) if (p.visible) put(p.position, p.color, p.intensity * .5); while (n < LIGHTS) L.uLC.value[n++].set(0, 0, 0);
  const wk = L.uWake.value; n = 0; const wake = (x, z, k) => { if (n < WAKE) { const w = wk[n++]; w.x = damp(w.x, x, 3.5, dt); w.y = damp(w.y, z, 3.5, dt); w.z = damp(w.z, k, 2, dt); } }; wake(me.x, me.z, playing ? .35 + Math.min(.65, me.speed * .3) : 0); wake(g?.x ?? 0, g?.z ?? 0, g ? .5 : 0); for (const m of mates.values()) wake(m.x, m.z, .35 + Math.min(.65, m.speed * .3)); while (n < WAKE) wk[n++].z = 0;
  L.uCam.value.copy(cam.position); parts.dust.material.uniforms.uHand.value.copy(lamp.position).addScaledVector(V2.set(-Math.sin(cam.rotation.y), -.1, -Math.cos(cam.rotation.y)), 1.7);

  // -- doors, swaying things, gate
  if (world.live) { tollT += dt; const y = world.live(dt, time, playing ? snap : null, tollT, playing ? me : null); if (y !== undefined) mist.float(y); if (world.fog) { scene.fog.density = world.fog; scene.fog.color.setHex(FOG).lerp(WHITE, (world.blow || 0) * .8); hemi.intensity = (world.hemi || 1.7) + world.dawn * 3.2; hemi.color.setHex(world.hue || 0x5f7598).lerp(DAWN, world.dawn); moon.intensity = 2.3 * (1 - world.dawn * .5); } if (burstAt) { burstAt.t += dt; world.burst(burstAt, burstAt.yaw, burstAt.t); if (burstAt.t > 1.7) burstAt = null; } }
  for (const d of world.doors) { const near = Math.hypot(d.x - me.x, d.z - me.z) < 1.9 || (g && Math.hypot(d.x - g.x, d.z - g.z) < 2.2) || mateNear(d); if (near && !d.want) { d.want = 1; if (playing) { sound.door({ x: d.x, y: 1, z: d.z }); if (Math.hypot(d.x - me.x, d.z - me.z) < 1.95) scares.door(d); } } d.open = slide(d, dt); d.a.position.x = -.5 - d.open * .97; d.b.position.x = .5 + d.open * .97; }
  for (const s of world.sway) s.o.rotation[s.ax] = Math.sin(time * s.sp + s.ph) * s.amp * (.6 + .4 * Math.sin(time * .23 + s.ph));
  if (playing) for (const q of world.gate.children) q.rotation.y = damp(q.rotation.y, snap?.open ? q.userData.s * 1.5 : 0, 1.2, dt);

  // -- dread and the lens
  const dread = !playing || mode === 'end' || me.state === 'taken' ? 0 : me.state === 'down' ? .7 - .28 * clamp((me.bleed || 0) / RULES.bleedSeconds, 0, 1) + .05 * Math.sin(time * 5) : (me.target || 0) / 100; fx.spirit = damp(fx.spirit || 0, playing && mode !== 'end' && me.state === 'taken' && !cine ? 1 : 0, 4, dt); fx.dread = damp(fx.dread, dread, 3, dt); const vis = g && playing && gd < 12 && lineOfSight(me.x, me.z, g.x, g.z), near = g && playing ? clamp(1 - gd / 9, 0, 1) * (vis ? 1 : .45) : 0; fx.near = damp(fx.near, Math.max(near, scare > 0 ? 1 : 0), 5, dt); const burst = Math.sin(time * 3.1) * Math.sin(time * 1.9 + 2) > .55 ? near * .4 : 0; fx.glitch = (opt.calm ? .15 : 1) * clamp(Math.max(burst, glitchT > 0 && scare <= 0 ? .5 : 0, scare > 0 ? .16 : 0), 0, 1); fx.trail = opt.calm ? 0 : clamp(d2 * .62 + near * .35 + (scare > 0 ? .1 : 0), 0, .8); fx.blur = opt.calm ? 0 : 1 + near;
  const eye = mode === 'end' ? .001 : playing && scare > 0 ? 1.4 : playing && me.state === 'down' ? .5 + .45 * clamp((me.bleed || 0) / RULES.bleedSeconds, 0, 1) : 1; fx.eye = damp(fx.eye, eye, eye >= 1 ? scare > 0 ? 12 : 1.3 : 1.8, dt); if (fx.eye > .985) fx.eye = 1;
  if (cut.on) { const P = cut.P; fx.eye = P.eye; fx.blur = opt.calm ? 0 : P.blur; fx.trail = opt.calm ? 0 : P.trail; fx.dread = P.dread; fx.near = P.near; fx.glitch = opt.calm ? 0 : P.glitch; fx.flash = P.flash * (opt.calm ? .4 : 1); fx.drown = P.drown; fx.black = P.black; }
  if (cine) cine.grade(fx, dt);
  const sp = parts.sparks.material.uniforms; if (g) sp.uAt.value.copy(R.position); sp.uAmt.value = g && !opt.calm ? clamp((1 - gd / 11) * .16 + fx.glitch * .4, 0, .6) * (staged() ? 0 : 1) : 0; parts.sparks.visible = sp.uAmt.value > .005; parts.burn.material.uniforms.uAge.value = burnAge; parts.burn.visible = burnAge < 3;

  if (playing) { // -- footsteps that are nobody's
    if (beto && mode === 'play') { beto.t += dt; if ((me.speed > .4 || beto.pass) && (beto.step -= dt) < 0) { beto.step = beto.pass ? .46 : .5; if (beto.pass) beto.back -= .75; const b = beto.back, s = b > 0 ? .5 : .6, x = me.x + Math.sin(me.yaw) * b + Math.cos(me.yaw) * s, z = me.z + Math.cos(me.yaw) * b - Math.sin(me.yaw) * s; sound.step({ x, y: .1, z }, x, z, false); if (b < -7) beto = null; } }
    let canal = 0; for (const [ox, oz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) if ((world.ch === 5 ? '~b' : world.ch > 2 ? '' : world.ch === 2 ? '~,b' : '~=').includes(tileAt(me.x + ox, me.z + oz))) canal = 1; sound.update(dt, { x: cam.position.x, y: cam.position.y, z: cam.position.z, yaw: cam.rotation.y, dread: fx.dread, ghost: g, nearCanal: canal, dry: world.ch === 5, indoor: sound.indoorAt(me.x, me.z) });
    if (mode === 'play') drawHud(dt);
  } else if (sound.ctx) sound.update(dt, { x: 24, y: 1, z: 34, yaw: 0, dread: 0, ghost: null, nearCanal: world?.ch > 2 && world.ch < 5 ? 0 : 1, indoor: false });
}
const put = (e, v) => { if (e.textContent !== v) e.textContent = v; };
let ctxT = 0, ctx = null;
function drawHud(dt) {
  if (her) { if (her.wait > 0) { her.wait -= dt; if (her.wait <= 0) { $('herJp').textContent = her.ja || LINES[her.i][1]; $('herEn').textContent = her.en || LINES[her.i][4]; $('her').classList.add('on'); } } else if ((her.t -= dt) <= 0) { $('her').classList.remove('on'); her = null; } }
  { const down = me.state === 'down' && !cine && !me.held, gone = me.state === 'taken' && !cine, cl = document.body.classList; cl.toggle('fallen', down); cl.toggle('gone', gone); $('curse').hidden = !down; if (down) { const c = $('curse').children; put(c[0], String(Math.max(0, me.bleed || 0))); put(c[1], me.rv > 0 ? 'Someone has your hand' : 'Cursed. Crawl to the others.'); c[2].style.setProperty('--k', (me.rv || 0) * 100 + '%'); }
    const w = gone && deadT <= 0 ? watched() : null; $('spirit').hidden = !w; if (w) { const c = $('spirit').children; put(c[0], `Spirit lantern, following ${w.name}`); put(c[1], [...mates.values()].filter(m => m.st !== 'taken').length > 1 ? (input.touch ? 'Next: follow someone else' : 'E: follow someone else') : ''); } }
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').classList.remove('on'); if ((ctxT -= dt) <= 0) { ctxT = .08; ctx = context(); } const c = ctx, p = $('prompt'); p.hidden = !c; if (c) { put($('ptext'), c.t); $('pkey').hidden = !!c.idle; $('pbar').style.width = (c.p || 0) * 100 + '%'; } put($('bUse'), me.state === 'taken' ? 'Next' : c?.b || 'Use'); $('bUse').classList.toggle('hot', !!c && !c.idle); $('bBurn').hidden = world.ch === 2 || world.ch > 3 || !snap.held || me.state !== 'up'; $('bLamp').classList.toggle('hot', me.lantern);
  $('stamina').style.opacity = me.stamina < .99 ? .8 : 0; const st = $('stamina').firstElementChild; st.style.width = me.stamina * 100 + '%'; st.style.background = me.winded ? '#c4573f' : ''; const h = 8 + 52 * (1 - fx.dread), [b, f] = $('candle').children; b.style.height = h + 'px'; f.style.bottom = h - 2 + 'px'; f.style.transform = `scale(${1 + Math.sin(time * 13) * .07},${1 + Math.sin(time * 9) * .1}) rotate(${Math.sin(time * 7) * (3 + fx.dread * 16)}deg)`;
  for (const m of marks) { m.t -= dt; const q = m.mine ? null : mates.get(m.id); if (m.mine) { m.el.style.left = '50%'; m.el.style.top = '78%'; } else { V.set(q?.x ?? m.x, 2.05, q?.z ?? m.z).project(cam); let x = V.x, y = V.y; if (V.z > 1) { x = -Math.sign(x) * .9; y = -.1; } m.el.style.left = clamp((x * .5 + .5) * 100, 9, 91) + '%'; m.el.style.top = clamp((.5 - y * .5) * 100, 14, 80) + '%'; } m.el.style.opacity = Math.min(1, m.t); if (m.t <= 0) m.el.remove(); } marks = marks.filter(m => m.t > 0);
}
boot().catch(cannotStart);
