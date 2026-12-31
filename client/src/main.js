import * as THREE from 'three';
import { ranking } from './ranking.js';
import { makeTextures, signAtlas, beamTex } from './textures.js';
import { makeMaterials, U } from './materials.js';
import { buildWorld, makeTaxi } from './world.js';
import { buildClinic } from './clinic.js';
import { newStage, freeStage } from './stage.js';
import { makeSky, makeMist, makeWisps, makeParticles, FOG, MOON_DIR, L, LIGHTS, WAKE } from './fx.js';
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
import { buildShop } from './shop.js';
import { both, pick } from '../../shared/say.js';
import { keep, shelf, onward } from './thread.js';
import { buildHouse, arigato } from './house.js';
import { buildHospital } from './hospital.js';
import { closing } from './finale.js';
import { HIS, HERS5, LEAD, TABLE } from '../../shared/ward.js';
import * as PLAN from '../../shared/map.js';
import { INTRO } from '../../shared/tale.js';
import { makeKeepsake } from './keepsake.js';
import { STORY, relicPlaces } from '../../shared/story.js';
import { Kill, Dropped, clearLens, brush } from './kill.js';
import { Input, isTouch } from './input.js';
import { LocalSession, RemoteSession, Voice } from './net.js';
import { LINES } from '../../shared/voice.js';
import { RULES } from '../../shared/sim.js';
import { floorY, resolve, tileAt, isMass, SPOTS, PHONE, TAXI, COINS_NEEDED, DOORS, canStand, HIDES, lineOfSight, trainAt, useChapter, BREAKERS, FIRE, EXIT, EXAM } from '../../shared/map.js';

const put = (e, v) => { if (e.textContent !== v) e.textContent = v; };
const $ = id => document.getElementById(id), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let mini = null;
let lead = null; /** What is still lying about that the night cannot end without. */
const stillNeeded = () => [...[...items.entries()].filter(([k]) => /[cklmwngrtv]$/.test(k)).map(([id, o]) => ({ id, x: o.position.x, y: o.position.y, z: o.position.z })), ...(world.ch === 2 && snap?.bs ? snap.bs.flatMap((b, k) => snap.bk[k] ? [] : [{ id: 'b' + b, x: PLAN.BREAKERS[b].x - PLAN.BREAKERS[b].dx * .1, y: 1.4, z: PLAN.BREAKERS[b].z - PLAN.BREAKERS[b].dz * .1 }]) : [])];
const COLORS = ['#d9bb45', '#6f9bd8', '#7fb588', '#b9bdc0'];
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('aip.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('aip.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const opt = { q: store.get('q', 'auto'), look: store.get('look', 1), vol: store.get('vol', .9), subs: store.get('subs', true), bright: store.get('bright', 1), jumps: store.get('jumps', true), map: store.get('map', true), calm: store.get('calm', matchMedia('(prefers-reduced-motion: reduce)').matches) };
/** What each graphics level pays for. lampEvery: frames between torch-shadow redraws (0 = no torch shadow). */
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
let stage = null, chap = [2, 3, 4, 5].includes(store.get('ch', 1)) ? store.get('ch', 1) : 1, hemi, darkT = 9, poundT = 0, wasDark = false, near, bounceLight, renderer, scene, cam, post, world, T, M, ghost, hands, parts, mist, input, lamp, moon, pool = [], mates = new Map(), net = null, remote = null;
const items = new Map(); const beams = []; let atlas, taxi, train = { warn: false, pass: false, k: 0, dir: 1 }, taxiT = -1, candies = [], reachD = 5, dip = 0, handY = 0, bellT = 0, bellK = 0, heelD = 0, thud = 0, beamOn = 1;
const me = { x: 24, z: 33, y: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, stamina: 1, winded: false, light: true, bob: 0, speed: 0, dread: 0, state: 'up', step: 0, roll: 0, fall: 0, hide: -1, hideT: 0, air: 1 };
const fx = { dread: 0, near: 0, glitch: 0, blur: 1, trail: 0, flash: 0, eye: 1 };
let mode = 'boot', snap = null, buf = [], shake = 0, scare = 0, beto = null, burnAge = 99, time = 0, sendIn = 0, sayT = 0, marks = [], frames = [], spect = 0, endT = 0, glitchT = 0, lastMoonX = 1e9, shadowTick = 0, doorSound = 0;

let cine = null, lensKit = null, myDrop = null, deadT = 0, ownEnd = false; const kills = new Map(), RIMC = new THREE.Color(0xff2416), HOMEC = new THREE.Color(0xffdcae); // cine: what is being done to you; kills: what you can see being done to others
const scares = new Scares({ me, sound, calm: () => opt.calm, stand: (x, z) => canStand(tileAt(x, z), { train: true, shut: snap?.fd ? env().shut : 0 }), sees: (x, z) => lineOfSight(me.x, me.z, x, z, env()), water: null, face: t => { scare = t; glitchT = .4; shake = opt.calm ? 0 : .8; ghost.st.bare = 1; }, kinds: ['rush', 'behind', 'dark', 'blink'], whisper: p => sound.snip({ ...p, y: 1.6 }, 1.5) });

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
  renderer = await openRenderer(); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer.setAnimationLoop(null); input?.setActive(false); document.body.classList.remove('play'); $('hud').hidden = $('touch').hidden = $('ask').hidden = true; show('title'); cannotStart(new Error('The graphics chip dropped the game. Try again to restart it.')); }); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  mini = new MiniMap(PLAN, { marks: ch => ch === 5 ? [{ ...PLAN.EXIT, k: 'exit' }, { x: 24, z: 29.4, k: 'theatre' }] : ch === 4 ? [{ ...PLAN.EXIT, k: 'exit' }, { ...PLAN.DESK, k: 'table' }] : ch === 3 ? [{ ...PLAN.EXIT, k: 'exit' }, { ...PLAN.DESK, k: 'desk' }] : ch === 2 ? [{ ...PLAN.EXIT, k: 'exit' }] : [{ ...PLAN.PHONE, k: 'phone' }] }); mini.show(opt.map);
  input = new Input(canvas, { use: () => me.state === 'taken' ? spect++ : net?.act('use'), candy: () => net?.act('candy'), pomade: () => net?.act('pomade'), num: n => snap?.q?.id === net?.id ? reply(order[n - 1]) : net && !net.solo && net.act('ping', ['here', 'run', 'quiet'][n - 1]), lamp: toggleLamp, ping: k => net?.act('ping', k), pause: () => mode === 'play' && pause(), talk, mode: touchUI });
  input.sens = opt.look; sound.vol = opt.vol; ui(); drawChapters(chap); touchUI(input.touch); $('entry').hidden = false; mode = 'title'; tell(.03, 'Walking out of the station'); findServer(); performance.mark('menu'); await breathe();
  const figures = import('./actors.js'), light = ['mobile', 'low'].includes(quality()), sculpt = figures.then(A => A.loadHands([light ? '2/1' : '1/1', '0/1', '3/1.22'])); let k = .05; T = makeTextures(['high', 'medium'].includes(quality()) ? 512 : 256); const pictures = T.need(chap, d => tell(k += d * .35)); atlas = signAtlas(); M = makeMaterials(T, atlas); U.uNoise.value = T.noise;
  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(FOG, .036); scene.matrixWorldAutoUpdate = true;
  cam = new THREE.PerspectiveCamera(72, 1, .06, 52); cam.rotation.order = 'YXZ'; scene.add(cam);
  await breathe();
  const sky = makeSky(); scene.add(sky);
  { const s = new THREE.Scene(), k = makeSky(); s.add(k); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, .02).texture; scene.environmentIntensity = 1.15; pm.dispose(); }
  // moonlight, its bounce off wet roofs, and the torches
  moon = new THREE.DirectionalLight(0xa7c4c8, .85); moon.castShadow = true; const sc = moon.shadow.camera; sc.left = -40; sc.right = 40; sc.bottom = -40; sc.top = 40; sc.near = 1; sc.far = 110; moon.shadow.bias = -.0015; moon.shadow.normalBias = .06; moon.target.position.set(24, 0, 32); moon.position.copy(MOON_DIR).multiplyScalar(55).add(moon.target.position); moon.shadow.mapSize.set(2048, 2048); // the houses never move, so this one is drawn once moon.shadow.autoUpdate = false; scene.add(moon, moon.target);
  scene.add(hemi = new THREE.HemisphereLight(0x5f7476, 0x2f271d, 1.35)); const bounce = new THREE.DirectionalLight(0x3b5a70, .3); bounce.position.copy(MOON_DIR).multiplyScalar(-1).setY(.5); bounceLight = bounce; scene.add(bounce);
  lamp = new THREE.SpotLight(0xffeccb, 0, 30, .5, .35, 1.35); lamp.map = beamTex(); lamp.castShadow = true; lamp.shadow.camera.near = .12; lamp.shadow.bias = -.0012; lamp.shadow.normalBias = .02; near = new THREE.PointLight(0xffdcae, 0, 3.4, 1.6); scene.add(lamp, lamp.target, near);
  for (let i = 0; i < 5; i++) { const p = new THREE.PointLight(0xcdf2dc, 0, 13, 1.55); pool.push(p); scene.add(p); }
  for (let i = 0; i < 2; i++) { const b = new THREE.SpotLight(0xffeccb, 0, 24, .5, .6, 1.35); b.visible = false; beams.push(b); scene.add(b, b.target); } // for the torches of whoever is nearest: light, no shadows
  A = await figures; tell(k += .05, 'Raising the houses'); await breathe(); await castFor(chap); setWorld(chap);
  taxi = makeTaxi(T, atlas); scene.add(taxi); taxi.visible = true;
  tell(k += .12, 'She is putting on her mask'); await breathe(); await sculpt; sayo = A.makeWoman(T); scene.add(sayo.root, sayo.R.light); swapCast(chap); // her light stays in the scene at zero, because adding or removing a light recompiles every shader
  await sculpt; hands = A.makeHands(T, light); cam.add(hands.root); hands.root.visible = false; lensKit = A.makeLens(sayo); cam.add(lensKit.root); myDrop = makeDrop(); peek = makePeek(scene);
  lead = new Lead(scene, mini, say); post = new Post(renderer); applyQuality(); addEventListener('resize', resize); window.visualViewport?.addEventListener('resize', resize);
  tell(k += .1, 'Waiting for the last train'); await breathe(); const k0 = k, compiled = shaders(q => tell(Math.max(k, k0 + q * .33))); await pictures; await compiled; warmUp(); performance.mark('scene');
  $('load').hidden = true; document.body.classList.remove('boot'); if (mode === 'title') showFigure(); lastT = performance.now(); built = true; renderer.setAnimationLoop(frame); ready(); if (!__STANDALONE__ && import.meta.env.PROD) navigator.serviceWorker?.register('/sw.js').catch(() => {});
  if (import.meta.env.DEV || location.search.includes('debug')) window.__g = { PLAN, tale, cut, start, opt, look: lookAround, get sight() { return sight; }, get input() { return input; }, hands: () => hands, relic: () => relicO, me, fx, scene, cam, lamp, moon, get world() { return world; }, setWorld: pickWorld, ghost, get net() { return net; }, get snap() { return snap; }, get mode() { return mode; }, set: o => { opt.q = o; applyQuality(); }, renderer, frame, frames, post, mates, scares, sound, kills, get cine() { return cine; }, get built() { return built; }, get lit() { return lit; }, recover, get myDrop() { return myDrop; }, scareNow: () => { scare = 1.5; } };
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
  try { while (world.ch !== wish) { const c = wish; await T.need(c, d => tell(.05 + d)); await castFor(c); setWorld(c); swapCast(c); tell(.5); await breathe(); await shaders(q => tell(.5 + q * .5)); warmUp(); } } finally { built = true; lastT = performance.now(); } ready();
}
/** Who walks the night. In the last chapter it is the doctor; Sayo is there twice, before and after. */
let sayo = null, saeki = null, girl = null, mother = null, clerk = null;
async function castFor(ch) { if (ch !== 5 || saeki) return; const [m, body] = await Promise.all([import('./man.js'), import('./saeki.mesh.js')]); await breathe(); await A.loadHands([['mobile', 'low'].includes(quality()) ? '2/1' : '1/1', '0/1', '3/1.22']); saeki = m.makeMan(T, body, 'saeki', quality()); [girl, mother, clerk] = ['gown', 'mother', 'shop'].map(k => A.makeWoman(T, k)); girl.root.name = 'girl'; }
function swapCast(ch) { if (!sayo) return; const five = ch === 5; if (saeki) { saeki.R.light = sayo.R.light; for (const o of [saeki, girl, mother, clerk]) { if (five && !o.root.parent) scene.add(o.root); if (!five) o.root.removeFromParent(); o.root.visible = false; } } ghost = five ? saeki : sayo; sayo.root.visible = false; for (const o of [sayo, saeki]) if (o) o.root.rotation.set(0, 0, 0); saeki?.quality(quality()); }
/** Where the title screen looks, per chapter, and where she waits. */
const TITLE = { 1: { x: [13.5, 14.1], z: 29.1, her: [17.1, 28.9], near: [14, 29], lamp: [12.6, 29.6] }, 2: { x: [6.1, 6.7], z: 31.15, her: [9.75, 30.95], near: [6.6, 31], lamp: [5.2, 31.6] }, 3: { x: [13.3, 13.9], z: 40.9, y: -2.4, her: [17.1, 40.7], near: [14, 41], lamp: [12.4, 41.5] }, 4: { x: [26.3, 26.9], z: 21.1, y: .3, her: [30.1, 20.7], near: [27, 21], lamp: [25.4, 21.6] }, 5: { x: [13.3, 13.9], z: 37.0, her: [17.1, 36.9], near: [14, 37], lamp: [12.4, 37.5] } };
/** Take down one chapter's scenery, put up the other's. Only one is ever in memory. */
function setWorld(ch) {
  if (world?.ch === ch) return; if (stage) { for (const o of items.values()) scene.remove(o); items.clear(); for (const c of candies) scene.remove(c.o); candies = []; freeStage(stage, M, T, [T.noise]); renderer.renderLists.dispose(); U.uMap.value?.dispose(); }
  useChapter(ch); stage = newStage(scene); const two = ch === 2, three = ch === 3, four = ch === 4, five = ch === 5; world = five ? buildHospital(stage, M, T) : four ? buildHouse(stage, M, T) : three ? buildShop(stage, M, T) : two ? buildClinic(stage, M, T) : buildWorld(stage, M, T); world.ch = ch; sight = new Sight({ W: PLAN.W, H: PLAN.H, cell: 2, top: (x, z) => PLAN.tile(x, z) === '#' && !(five && z < 1) ? 2.5 : null, inside: (x, z) => (PLAN.chapter > 3 ? 'rdhD' : PLAN.chapter === 3 ? 'rdfs' : PLAN.chapter === 2 ? 'rdhu123' : 'rd').includes(PLAN.tile(x, z)) }); setTimeout(() => sight.take(stage), 0);
  mist = makeMist(stage, 5); if (two) mist.split(); if (three) mist.storeys();
  makeWisps(stage, five ? [[24, .1, 58, .2], [12, .1, 54, .5], [36, .1, 54, .7], [24, .1, 3, .9]] : four ? [[24, .1, 58, .2], [10, .1, 51, .5], [38, .1, 50.6, .7], [14, .1, 7.4, .9], [34, .1, 7.2, .33], [24, .4, 21, .6], [8, .4, 33, .15], [40, .4, 45, .8]] : three ? [[24, .1, 58.5, .2], [12, .1, 60, .5], [36, .1, 59, .7], [20, -3.6, 30, .9], [28, -3.6, 30, .33], [24, -1.4, 54, .6], [24, -4.7, 8, .15], [12, -2.3, 41, .8], [37, -4.7, 17, .42]] : two ? [[20, -2.3, 53, .2], [16, -2.3, 44, .5], [22, -2.3, 42.6, .7], [30, -2.3, 40, .9], [9.5, -2.3, 40, .33], [27, -2.3, 50, .6], [20, .1, 60, .15], [22, .1, 35.5, .8], [5, .1, 31, .42], [43, .1, 19, .1], [24, .1, 7, .55]] : [...DOORS.map((d, i) => [d.x + d.dx, .3, d.z + d.dz, i * .13]), [24, .2, 57, .2], [5, .2, 29, .5], [33, .2, 35, .7], [17, .2, 41, .9], [2, .4, 6, .33], [46, .4, 6, .6], [30, .3, 25, .15], [31, .2, 47, .8], [20, .1, 32, .42], [40, .1, 32, .1]]);
  parts = makeParticles(stage, world.lamps.filter(l => l.street)); hemi.color.setHex(two ? 0x4b6d66 : 0x5f7476); hemi.groundColor.setHex(two ? 0x1c2420 : 0x2f271d); hemi.intensity = two ? .8 : 1.35; moon.intensity = two ? .6 : .85; scene.fog.density = two ? .043 : .036;
  $('seals').textContent = ''; $('power').hidden = $('noise').hidden = !two; document.body.dataset.ch = ch; const t = TITLE[ch]; if (mode === 'title' || mode === 'boot') { me.x = t.near[0]; me.z = t.near[1]; } darkT = 9; wasDark = false;
  if (four) { hemi.color.setHex(0x6f7a80); hemi.groundColor.setHex(0x3d3020); hemi.intensity = 1.0; moon.intensity = .7; scene.fog.density = .032; }
  if (five) { hemi.color.setHex(0x9aa89a); hemi.groundColor.setHex(0x4a4a3c); hemi.intensity = .95; moon.intensity = .5; scene.fog.density = .024; }
  if (three) { hemi.color.setHex(0x8b9382); hemi.groundColor.setHex(0x3b3226); hemi.intensity = 1.25; moon.intensity = .35; scene.fog.density = .03; }
  if (post) applyQuality();
}
/** The same, from a button. */
function pickWorld(ch, save = true) { chap = ch; if (save) { store.set('ch', ch); drawChapters(ch); } if (mode === 'title') return raise(ch); }
const CHAP = { 5: both('The night of the operation, 1968. Find three pieces of a torn paper, open the theatre, and lead Sayo out by the hand. The doctor is the one who hunts you.', '昭和四十三年、手術の夜。破られた紙を三片集め、手術室を開け、小夜の手を引いて外へ。追ってくるのは、医者だ。'), 1: 'Five ten-yen coins, one telephone, and a woman walking the same streets.', 2: 'An underpass and a clinic that should be locked. Three keys, three breakers, one way out. Do not run on the tiles.', 3: both('A department store after closing time. Four of her things, one empty counter, and one shop dummy too many.', '閉店後の百貨店。彼女の四つの品と、空の売り場。マネキンが、一体だけ多い。'), 4: both('Her mother\'s house, where every mirror is covered. Keep them covered, and find out her name.', '母の家。鏡にはすべて布がかかっている。布を守り、彼女の名を見つけ出せ。') };
function drawChapters(ch, open = true) { for (const f of document.querySelectorAll('.chap')) { const lock = f.dataset.room && !open; f.classList.toggle('lock', !!lock); for (const b of f.querySelectorAll('button')) { const on = +b.dataset.ch === ch; b.setAttribute('aria-pressed', on); b.disabled = !!lock; } f.querySelector('p').textContent = pick(CHAP[ch]); } shelf(store); }
/** How many lights there are is fixed for a whole match: one with a shadow (yours), a few without. Friends who come and go borrow from those, because every change in the number of lights rebuilds every shader. */
let lit = { q: null, n: 0 };
function setLights(q, n) { lit = { q, n }; lamp.castShadow = !!q.lampEvery; bounceLight.visible = q.bounce; pool.forEach((p, i) => { p.visible = i < q.pool + n; }); beams.forEach((b, i) => { b.visible = !!n && i < (q.vol ? 2 : q.lampEvery ? 1 : 0); }); }
let lightJob = 0;
/** Build the shaders for other lights first, while the old ones go on drawing; then switch. */
async function relight(then) { const id = ++lightJob, was = lit; setLights(tier(), crowd); const p = shaders(); setLights(was.q, was.n); renderer.setRenderTarget(null); await p; if (id !== lightJob) return; setLights(tier(), crowd); then?.(); }
/** With company there is one light more, and a friend's figure ready before the first of them arrives. */
function gather(on) { const n = on ? 1 : 0; if (n === crowd) return Promise.resolve(); crowd = n; if (!post || !A) return Promise.resolve(); if (n) { const a = friend(1); if (!a.root.parent) { a.root.visible = false; scene.add(a.root); } } return relight(); }
const friend = slot => { const a = A.avatarOf(T, slot); a.drop ||= makeDrop(); return a; };
function applyQuality() {
  if (!post) return; lightJob++; const q = tier(), hi = !!q.vol; post.configure(q); mist.set(q.mist); parts.scale(q.parts); U.uFine.value = hi ? 1 : 0; setLights(q, crowd);
  if (lamp.shadow.mapSize.x !== q.lamp) { lamp.shadow.mapSize.set(q.lamp, q.lamp); lamp.shadow.map?.dispose(); lamp.shadow.map = null; } lamp.shadow.autoUpdate = false; lamp.shadow.needsUpdate = moon.shadow.needsUpdate = true; { const s = world.ch > 1 && !hi ? 1024 : 2048; if (moon.shadow.mapSize.x !== s) { moon.shadow.mapSize.set(s, s); moon.shadow.map?.dispose(); moon.shadow.map = null; } } resize();
}
/** Draw everything once, seen or not, so nothing has to be sent to the graphics chip in the middle of a walk. */
function warmUp() {
  const off = [], hid = []; hands.root.visible = true; scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; off.push(o); } if (!o.visible && !o.isLight) { o.visible = true; hid.push(o); } });
  lamp.shadow.needsUpdate = moon.shadow.needsUpdate = true; lamp.position.set(24, 1.2, 58); lamp.updateMatrixWorld(); taxi.visible = true; post.render(scene, cam, { ...fx, eye: .001 }, .016); for (const o of off) o.frustumCulled = true; for (const o of hid) o.visible = false; hands.root.visible = false; post.fresh = true;
}
let readyT = 0;
/** New materials: have their shaders built before she is an inch from your face. */
function getReady() { clearTimeout(readyT); readyT = setTimeout(() => { if (!built) return; renderer.setRenderTarget(post.rtS); renderer.compile(scene, cam); renderer.setRenderTarget(null); }, 30); }
const baseFov = () => innerWidth < innerHeight ? 78 : 66;
function resize() { if (!post) return; const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, tier().pr) * resScale; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * pr), Math.round(h * pr), false); post.size(renderer.domElement.width, renderer.domElement.height); cam.aspect = w / h; cam.fov = baseFov(); cam.updateProjectionMatrix(); parts.px.value = renderer.domElement.height / 1000; const nar = clamp((1.25 - w / h) / .8, 0, 1); handY = .03 * nar; hands.root.position.set(-.13 * nar, handY, -.08 * nar); post.final.uniforms.uExp.value = 2.35 * opt.bright; }
/** Walls hide things. Rebuilt with each stage, asked before each picture, and set aside for title shots, openings, kills and the moon's own shadow. */
let sight = null;
function lookAround() { if (!sight) return; if (mode !== 'play' || cine || cut.on || staged() || (moon.parent && moon.visible && moon.castShadow && moon.shadow.needsUpdate) || opt.see) sight.show(); else sight.look(cam.position.x, cam.position.y, cam.position.z, tier().vol ? 22 : 13); }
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
  if (b.fx === 'bell') sound.bell ? sound.bell(.55) : sound.sting(.5);
}
tale.onEnd = handOff;
const handlers = {
  begin(s) { if (!net) return; rank.begin(net, s); if (built) return startPlay(s); begun = s; wish = s.ch; $('veil').hidden = false; }, snap(s) { if (!net) return; /* still in the air when you left */ if (built) onSnap(s); else if (begun) begun = s; }, event(e) { rank.event(net, e); if (built && net) onEvent(e); }, lobby(l) { drawLobby(l); },
  gone(id) { dropMate(id); }, idle() { toTitle(); note('You stood still for a while, so the others went on without you.'); }, link(ok, r) { if (ok) { say('Connection restored.'); if (r.playing) startPlay(r.playing); else if (mode === 'play' || mode === 'end') toRoom(); } else if (r) { toTitle(); note(r.error || 'The room is gone.', true); } else say('Connection lost. Trying again.', 8); },
};
function startPlay(s) {
  dropFilm();
  if (!built || world.ch !== s.ch) { begun = s; $('veil').hidden = false; return raise(s.ch); } gather(!net.solo); if (lit.n !== crowd) { lightJob++; setLights(tier(), crowd); } darkT = 9; wasDark = false;
  const p = s.p.find(q => q.id === net.id); Object.assign(me, { x: p.x, z: p.z, y: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, stamina: 1, winded: false, light: true, dread: 0, state: 'up', fall: 0, speed: 0 });
  for (const id of [...mates.keys()]) dropMate(id); for (const o of items.values()) scene.remove(o); items.clear(); for (const c of candies) scene.remove(c.o); candies = [];
  her = null; $('her').classList.remove('on'); lead?.reset(); buf = []; snap = null; scare = 0; fx.dread = fx.flash = fx.trail = 0; fx.eye = 0; world.doors.forEach(d => { d.open = d.want = 0; }); ghost.root.visible = false; endT = 0; ending = null; marks = []; $('marks').textContent = ''; taxiT = s.taxi ? 9 : -1; hands.setColor(p.s); $('ask').hidden = true;
  scares.reset(); me.hide = -1; forgetDeaths(); hands.root.visible = true; places = relicPlaces(); relicI = -1; dropRelic(); outT = 9; me.do = null; me.aid = 0; world.lamps.forEach(HOME_LAMP); world.doors.forEach(d => { d.v = 0; d.slow = false; }); tale.begin(world.ch || 1, s.in); onSnap(s); mode = 'play'; { const p = s.p.find(q => q.id === net.id); Object.assign(start, { x: me.x, z: me.z, g: floorY(me.x, me.z), slot: p?.s || 0 }); if (tale.on) cut.begin(world.ch || 1, start, tale.left); } show(null); $('hud').hidden = false; document.body.classList.add('play'); document.body.classList.remove('over'); touchUI(input.touch); input.setActive(true); sound.start(); store.set('name', $('name').value);
  opener = () => say(s.ch === 5 ? both('Three torn pieces of her paper, one in each part of the clinic. Then the theatre, in the middle. If the doctor chases you, run past a wash-hand mirror. Somebody in there is waiting for him.', '破られた紙は三片。診療所の奥、中ほど、手前に一片ずつ。集めたら、中央の手術室へ。医者に追われたら、洗面台の鏡のそばへ逃げること。鏡の中で、待っている人がいる。') : s.ch === 4 ? both('Four papers are somewhere in this house. Lay them on her mother\'s dressing table, in the middle room. When a cloth slips off a mirror, go and cover it, or she will step out.', 'この家のどこかに、紙が四枚。真ん中の部屋、母の鏡台に並べよう。鏡の布が落ちたら、かけ直すこと。放っておくと、彼女が出てくる。') : s.ch === 3 ? both('Find her lipstick, hand mirror, compact and name badge, two on each floor. Put them on the cosmetics counter upstairs. Keep away from any dummy you have not counted.', '口紅、手鏡、白粉、名札。各階に二つずつある。上の階の化粧品売り場へ戻そう。数えていないマネキンには、近づかないこと。') : s.ch === 2 ? 'Three keys and three breakers open the emergency exit, at the far end of the clinic. Walk. The tiles carry every step.' : 'The last train has gone. Find five ten-yen coins and telephone for a taxi, north of the railway.', 9);
  if (!tale.on) opener();
}
function onSnap(s) {
  showRelic(s.rl ?? -1);
  s.at = performance.now(); buf.push(s); if (buf.length > 12) buf.shift(); snap = s; const my = s.p.find(p => p.id === net.id); if (my) { if (my.st === 'up' && (me.state !== 'up' || cine)) recover(); /* even if the message itself was lost */ me.state = my.st; me.target = my.d; me.bleed = my.b; me.air = my.a; me.gasping = my.gs; if (my.h < 0 && me.hide >= 0 && me.hideT > 1) me.hide = -1; me.held = my.k; me.rv = my.rv; me.rv = my.rv; me.candy = my.c; me.pomade = my.pm; me.marked = my.mk; }
  const live = new Set(s.it.map(([i, k]) => i + k)); for (const [i, k] of s.it) if (!items.has(i + k)) { const p = SPOTS[i], o = world.items[k].clone(); o.position.set(p.x, floorY(p.x, p.z) + .305, p.z); o.rotation.y = p.ry; scene.add(o); items.set(i + k, o); } for (const [k, o] of items) if (!live.has(k)) { scene.remove(o); items.delete(k); }
  for (const p of s.p) if (p.id !== net.id) { if (!mates.has(p.id)) addMate(p); if (p.st === 'up') standUp(p.id); } hud(); askUI(s.q);
}
function addMate(p) { const a = friend(p.s); a.root.position.set(p.x, 0, p.z); a.root.visible = true; scene.add(a.root); a.drop.put(); mates.set(p.id, { a, at: new THREE.Vector3(p.x, 1, p.z), on: 0, lamp: { mate: true, x: 0, y: 0, z: 0, c: 0xffdcae, i: 1.1, f: 1, d: 0 }, dir: [0, 0, -1], name: p.n, slot: p.s, x: p.x, z: p.z, yaw: p.yaw, pitch: 0, step: 0, speed: 0, drop: a.drop }); }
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
    case 'voice': { const d = Math.hypot(e.x - me.x, e.z - me.z), inside = e.kind === 'first' || (cine && mine); if (!inside && d > 26) break; sound.speak(e.i, inside ? null : at, e.wait); if (opt.subs && !(cine && e.kind === 'ask1') && (inside || d < 20)) her = { i: e.i, wait: e.wait + .2, t: LINES[e.i][3] + .4 }; break; }
    case 'correct': if (me.hide < 0) { me.x = e.x; me.z = e.z; } break;
    case 'hide': sound.hideDoor(mine ? null : at, spotOf(e.i).kind); if (mine) goIn(e); break;
    case 'unhide': { const k = HIDES.find(h => Math.hypot(h.x - e.hx, h.z - e.hz) < .1)?.kind; if (e.how === 'pulled') { sound.rip(mine ? null : at, k); if (mine) { shake = 1; if (!opt.calm) glitchT = .25; } } else sound.hideDoor(mine ? null : at, k, true); if (mine) comeOut(e); break; }
    case 'gasp': sound.gasp(mine ? null : at); break;
    case 'search': if (mine && !e.sure) say(world.ch === 5 ? both('He is looking for you.', '医者があなたを探している。') : both('She is looking for you.', '彼女があなたを探している。'), 2.5); break;
    case 'listen': nailT = .5; if (mine) sound.thump(1); break;
    case 'tell': say(e.msg); break;
    case 'line': { const L = e.w ? HERS5 : HIS, [ja, t, en] = L[e.k][0], d = Math.hypot(e.x - me.x, e.z - me.z); if (d > 26 && e.k !== 'mother') break; sound.answer(V5[(e.w ? 's' : 'd') + e.k], { x: e.x, y: 1.5, z: e.z }); if (opt.subs) { her = null; clearTimeout(lineT); $('herJp').textContent = ja; $('herEn').textContent = en; $('her').classList.add('on'); lineT = setTimeout(() => { if (!her) $('her').classList.remove('on'); }, t * 1000 + 900); } break; }
    case 'theatre': sound.breaker(mine ? null : at, false); sound.slam({ x: 24, y: 1.2, z: 35 }); say(both('The red lamp goes out, and the theatre doors open. She is on the table. Take her hand.', '赤い灯が消え、手術室の扉が開いた。彼女は、手術台の上だ。手を取ろう。'), 6); break;
    case 'hand': sound.rustle(mine ? null : at, mine); if (mine) { shake = Math.max(shake, .1); } say(e.first ? both(`${mine ? 'You have' : who + ' has'} her hand. Lead her north, to the front door. She cannot run as fast as you.`, `${mine ? '' : who + 'が、'}彼女の手を取った。北の玄関へ。彼女は、あなたほど速くは走れない。`) : both(`${mine ? 'You have' : who + ' has'} her hand again.`, `${mine ? '' : who + 'が、'}もう一度、手を取った。`), e.first ? 6 : 3); break;
    case 'slipped': if (e.why === 'far' || Math.hypot(e.x - me.x, e.z - me.z) < 20) say(both('Her hand has slipped. Go back for her before he does.', '手が離れた。あの男より先に、戻ること。'), 4); if (mine) sound.thump(1); break;
    case 'fetch': say(both('He is going back for her.', 'あの男が、彼女を連れ戻しに行く。'), 3); break;
    case 'taken5': sound.sting(.5); say(both('He is leading her back to the table. Take her hand from him, or meet them there.', '彼女が、手術台へ連れ戻されていく。追いついて、手を取り返すこと。'), 5); break;
    case 'table': say(both('She is on the table again.', '彼女は、また手術台の上だ。'), 4); break;
    case 'guard': guardT = 7; sound.snip({ x: e.x, y: 1.4, z: e.z }, 1.4); sound.sting(.45); if (!opt.calm) glitchT = Math.max(glitchT, .3); say(both('She has stepped out of the glass, and she is asking him. Go!', '彼女が鏡から出て、あの男に尋ねている。今のうちに！'), 4.5); break;
    case 'mother': say(both('Somebody is waiting outside the front door.', '玄関の外で、誰かが待っている。'), 4); break;
    case 'chime': darkT = 0; sound.chime(); setTimeout(() => sound.tubes?.(e.s), 1400); say(both('Closing time. The lights are going out.', '閉店の放送。明かりが落ちる。'), 3.5); break;
    case 'lightsOn': darkT = 0; say(both('The dummies have all turned round.', 'マネキンが、みんなこちらを向いている。'), 3.5); if (!opt.calm) glitchT = Math.max(glitchT, .2); break;
    case 'alive': sound.heel({ x: e.x, y: floorY(e.x, e.z), z: e.z }, 1.3); if (mine) { shake = Math.max(shake, .6); sound.sting(.5); say(both('That one is not a dummy.', 'それは、マネキンではない。'), 3); } break;
    case 'slip': sound.sheet({ x: e.x, y: 1.4, z: e.z }); if (Math.hypot(e.x - me.x, e.z - me.z) < 16) say(both('A cloth has slipped off a mirror. Cover it.', 'どこかの鏡の布が落ちた。かけ直そう。'), 3.5); break;
    case 'cover': sound.sheet({ x: e.x, y: 1.4, z: e.z }, true); if (mine) { say(e.in ? both('She was looking at you. Then there is only cotton.', '目が合った。そして、布だけになった。') : both('Covered.', '布をかけた。'), 3); if (e.in) shake = Math.max(shake, .3); } break;
    case 'inglass': if (Math.hypot(e.x - me.x, e.z - me.z) < 14) { sound.snip({ x: e.x, y: 1.4, z: e.z }, .8); say(both('Something is standing in the bare mirror.', '布のない鏡に、誰かが立っている。'), 3); } break;
    case 'stepout': sound.heel({ x: e.x, y: .4, z: e.z }, 1.5); if (Math.hypot(e.x - me.x, e.z - me.z) < 16) { if (!opt.calm) glitchT = Math.max(glitchT, .3); say(both('She has stepped out of the glass.', '彼女が、鏡から出てきた。'), 3.5); } break;
    case 'stepin': sound.heel({ x: e.x, y: .4, z: e.z }, .8); break;
    case 'unveil': for (let i = 0; i < 5; i++) setTimeout(() => sound.sheet({ x: me.x + Math.sin(i * 2.2) * 6, y: 1.4, z: me.z + Math.cos(i * 2.2) * 6 }), i * 130); sound.sting(.6); shake = Math.max(shake, .5); darkT = 0; say(both('Every cloth in the house has fallen. She is coming to ask once more. Do not run. You know her name now.', '家じゅうの布が落ちた。彼女が、最後に尋ねに来る。逃げないで。あなたはもう、名前を知っている。'), 8); break;
    case 'named': sound.answer(arigato, { x: e.x, y: 1.7, z: e.z }); if (opt.subs) { her = null; $('herJp').textContent = 'ありがとう。'; $('herEn').textContent = 'Thank you.'; setTimeout(() => $('her').classList.add('on'), 700); setTimeout(() => { if (!her) $('her').classList.remove('on'); }, 5200); } setTimeout(() => say(both('The back gate is open, and it is getting light. Go out through the garden, north, all of you together.', '裏木戸が開き、空が白んでいく。北の庭を抜けて、全員で外へ。'), 8), 5400); break;
    case 'laid': if (world.ch === 4) { sound.coin(mine ? null : at); if (e.n < 4) say(both(`${e.n} of 4 on the dressing table.`, `四枚のうち${e.n}枚、鏡台に並べた。`), 4); break; } sound.coin(mine ? null : at); say(both(`${e.n} of 4 back on her counter.`, `四つのうち${e.n}つ、売り場に戻った。`), 4); break;
    case 'shutter': sound.alarm(); sound.slam({ x: 24, y: -3, z: 6 }); say(both('The front shutter is going up. Down the escalator and out, all of you together.', '正面のシャッターが上がっていく。エスカレーターを下りて、全員で外へ。'), 7); break;
    case 'breaker': sound.breaker(mine ? null : at, true); say(e.n >= 3 ? 'All three breakers are on. The exit has power.' : `${e.n} of 3 breakers on.`, 3.5); break;
    case 'blackout': darkT = 0; sound.tubes(e.s); if (e.id) { sound.breaker(mine ? null : { x: me.x, y: 1.3, z: me.z }, false); say(mine ? 'You cut the lights. That breaker will have to go back on.' : `${who} cuts the lights. Move.`, 4); } break;
    case 'slam': sound.slam({ x: e.x, y: 1.2, z: e.z }); if (Math.hypot(e.x - me.x, e.z - me.z) < 8) shake = Math.max(shake, .5); if (e.caught) { poundT = 1; say('The fire door shuts on her. It will not hold for long.', 4); } break;
    case 'lockin': sound.slam({ x: e.x, y: 1.2, z: e.z }); shake = Math.max(shake, .7); if (!opt.calm) glitchT = .3; say('The door slams and locks behind you. The emergency exit is the only way out now.', 6); break;
    case 'unlatch': sound.door({ x: e.x, y: 1, z: e.z }); break;
    case 'heardYou': if (mine) { say('Your footsteps carry. She heard that.', 3); sound.thump(.8); } break;
    case 'exit': sound.alarm(); sound.gateOpen?.(); say('The emergency exit is open, and the alarm is telling her where you are. Go, together.', 7); break;
    case 'pickup': if (mine) scares.took(); if (e.kind === 'slip') { sound.sheet({ x: me.x, y: 1.2, z: me.z }, true); say(both(`${mine ? 'You find' : who + ' finds'} a torn piece of her paper. ${e.coins >= 3 ? 'That is all of it. To the theatre.' : `${3 - e.coins} to go.`}`, `${mine ? '' : who + 'が、'}破られた紙を見つけた。${e.coins >= 3 ? 'これで全部だ。手術室へ。' : `あと${3 - e.coins}片。`}`)); break; } if (THINGS[e.kind]) { sound.coin(mine ? null : at); const t = THINGS[e.kind]; say(both(`${mine ? 'You find' : who + ' finds'} her ${t.en}.${e.coins >= COINS_NEEDED ? ' That is all four.' : ''}`, `${mine ? '' : who + 'が、'}彼女の${t.ja}を見つけた。${e.coins >= COINS_NEEDED ? 'これで四つ。' : ''}`)); break; } if (e.kind === 'key') { sound.coin(mine ? null : at); say(`${mine ? 'You find' : who + ' finds'} a surgical key.${e.coins >= COINS_NEEDED ? ' That is all three.' : ''}`); break; } e.kind === 'coin' ? sound.coin(mine ? null : at) : sound.sweet(mine ? null : at); say(e.kind === 'coin' ? `${mine ? 'You find' : who + ' finds'} a ten-yen coin.` : mine ? (e.kind === 'candy' ? (input.touch ? both('Amber candy. Tap Candy when she comes close, and she will stop for it.', 'べっこう飴。彼女が近づいたら Candy を押すと、足を止める。') : both('Amber candy. Press Q when she comes close, and she will stop for it.', 'べっこう飴。彼女が近づいたら Q で投げると、足を止める。')) : both('A tin of pomade. She is said to hate the smell.', 'ポマードの缶。彼女はこの匂いを嫌うという。')) : ''); break;
    case 'call': sound.phone(); say('"A taxi? To Sakura-machi, at this hour? ...Wait on the main road. A minute or so."', 7); break;
    case 'taxi': taxiT = 0; sound.horn({ x: 40, y: 1, z: 5 }); say('Headlights. The taxi is here. Everyone in, together.', 6); break;
    case 'approach': if (mine) { sound.snip(at, .5); } break;
    case 'ask': if (mine) { shake = .4; if (e.stage === 2) { glitchT = .3; sound.sting(.55); } } break;
    case 'answer': break;
    case 'confused': if (mine) say(world.ch === 2 ? e.dark ? 'She cannot see you. Go.' : 'She has to think about that. Five seconds. Go.' : both('She has no answer to that. Walk away. Do not run yet.', '彼女は答えに困っている。歩いて離れよう。まだ走らないこと。'), 4); break;
    case 'heard': if (mine) say(both('She has heard that one before.', 'その答えは、もう聞かれている。'), 3); break;
    case 'marked': if (mine) say(both('She is pleased with you. She will see you home.', '気に入られてしまった。家まで、ついてくる。'), 5); break;
    case 'unmarked': if (mine) say(both('Nobody is walking behind you now.', 'もう、後ろには誰もいない。')); break;
    case 'ran': if (mine) say(both('You should not have run.', '走ってはいけなかった。'), 3); break;
    case 'silence': if (mine) say(both('You said nothing.', '何も答えられなかった。'), 3); break;
    case 'hunt': if (world.ch === 5) { if (mine) { sound.sting(.9); shake = 1; say(both('He has seen you. Get to a mirror, or put out your torch and hide.', '見つかった。鏡のそばへ走るか、灯を消して隠れること。'), 3.5); } break; } if (mine) { sound.sting(.9); sound.snip(at, 1.4); shake = 1; } else sound.snip(at, 1); break;
    case 'stand': if (Math.hypot(e.x - me.x, e.z - me.z) < 20) sound.heel(at, 1); break;
    case 'lostTrail': if (mine) say(world.ch === 5 ? both('You have lost him, for now.', 'なんとか、まいたようだ。') : both('You have lost her, for now.', 'なんとか、まいたようだ。')); break;
    case 'candy': { sound.sweet({ x: e.fx, y: 1, z: e.fz }); for (let i = 0; i < 4; i++) { const o = world.items.a.children[0].clone(); scene.add(o); candies.push({ o, t: 0, fx: e.fx, fz: e.fz, x: e.x + Math.sin(i * 2.4) * .22, z: e.z + Math.cos(i * 2.4) * .22, w: i * .06 }); } say(mine ? both('She stops for the candy. Go, now.', '彼女は飴に気を取られた。今のうちに。') : `${who} throws candy.`, 3); break; }
    case 'chant': sound.fizz(mine ? null : at); if (mine && e.n < 3) say(e.n === 1 ? 'Pomade.' : 'Pomade. Pomade.', 2); break;
    case 'pomade': burnAge = 0; parts.burn.material.uniforms.uCold.value = 0; parts.burn.material.uniforms.uAt.value.set(e.x, floorY(e.x, e.z), e.z); sound.spray(mine ? null : at); say(mine ? 'Pomade. Pomade. Pomade!' : `${who} says it three times. She is gone.`, 3.5); break;
    case 'selfward': scare = 0; if (e.k === 'pomade') { burnAge = 0; parts.burn.material.uniforms.uCold.value = 0; parts.burn.material.uniforms.uAt.value.set(e.x, floorY(e.x, e.z), e.z); sound.spray(null); } else sound.sweet(null); say(e.k === 'pomade' ? both('The pomade tin bursts in your pocket and she recoils.', 'ポケットのポマードがはじけ、彼女がひるんだ。') : both('Candy spills from your pocket, and she lets go to pick it up.', '飴がこぼれ、彼女は手を離して拾いはじめた。'), 5); break;
    case 'gust': if (mine) { shake = 1; say('The train throws you clear of the crossing.'); } break;
    case 'vanish': case 'ate': glitchT = Math.max(glitchT, .25); break;
    case 'first': if (world.ch === 5) { say(both('Leather shoes in the corridor. He is not in a hurry.', '廊下に、革靴の音。急いではいない。'), 4); break; } if (world.ch === 4) { say(both('Somewhere in the house, a hairbrush. Slow strokes.', '家のどこかで、髪を梳く音。ゆっくりと。'), 4); break; } if (world.ch === 3) { say(both('Someone in heels, on the floor below.', '下の階で、ハイヒールの音がする。'), 4); break; } say('Someone in heels, a few streets away.', 4); break;
    case 'player_downed': case 'player_killed': if (mine) lastWhy = e.why; seized(e); break;
    case 'revive': if (mine) recover(); else standUp(e.id); say(mine ? `${nameOf(e.by)} pulls you to your feet.` : e.by === net.id ? `You pull ${who} up.` : `${who} is up again.`); break;
    case 'taken': if (!mine) { say(e.why === 'bled' ? `Nobody reached ${who} in time.` : `${who} is gone.`, 5); sound.taken(place(e.id), 'kuchisake'); } else if (e.why === 'bled') { ownEnd = true; sound.sting(.7); showDeath('bled'); } break;
    case 'light': if (!mine) sound.click(at, e.on); break;
    case 'ping': { const label = { here: 'Over here', run: 'Run', quiet: 'Quiet' }[e.kind]; sound.ping(e.kind, mine ? null : { x: e.x, y: 1.5, z: e.z }); const el = document.createElement('span'); el.textContent = mine ? label : `${who}: ${label}`; $('marks').append(el); marks.push({ el, id: e.id, x: e.x, z: e.z, t: 3.4, mine }); break; }
    case 'won': case 'lost': endT = e.type === 'won' ? 2.4 : ownEnd ? .05 : 3.6; ending = e; break;
  }
}
// ---- the question ----
let order = ['yes', 'no', 'soso'], asked = '';
const ANSWER = { yes: both('Yes', 'はい'), no: both('No', 'いいえ'), soso: both('So-so', 'ふつう'), name: both('Say her name: Sayo', '「小夜さん」と呼ぶ') };
function askUI(q) {
  const box = $('ask'), on = q && q.id === net.id && mode === 'play'; if (!on) { if (!box.hidden) { box.hidden = true; asked = ''; } return; }
  const k = q.id + q.st; if (asked !== k) { asked = k; box.hidden = false; if (q.st === 2) order = [...order].sort(() => Math.random() - .5); else order = ['yes', 'no', 'soso']; order = [...order.filter(a => a !== 'name'), ...(snap.cd ? ['name'] : [])]; $('askJp').textContent = q.st === 1 ? 'わたし、きれい？' : 'これでも？'; $('askEn').textContent = q.st === 1 ? 'Am I pretty?' : 'Even now?'; box.classList.toggle('bare', q.st === 2); [...$('answers').children].forEach((b, i) => { b.hidden = !order[i]; if (b.hidden) return; b.lastChild.textContent = pick(ANSWER[order[i]]); b.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); reply(order[i]); }; }); }
  $('giveCandy').hidden = !me.candy; $('givePomade').hidden = !me.pomade; for (const [b, a] of [['giveCandy', 'candy'], ['givePomade', 'pomade']]) $(b).onpointerdown = e => { e.preventDefault(); e.stopPropagation(); net?.act(a); };
  $('askBar').style.transform = `scaleX(${clamp(q.l / q.of, 0, 1)})`;
}
function reply(a) { if (!snap?.q || snap.q.id !== net.id || $('ask').hidden) return; $('ask').hidden = true; net.act('answer', a); }
let her = null, ending = null, lineT = 0, guardT = 0;
const V5 = {}; for (const [f, u] of Object.entries(import.meta.glob(['./voice/dr*.mp3', './voice/sa*.mp3'], { eager: true, query: '?url', import: 'default' }))) { const k = { dr0: 'dfetch', dr1: 'dfirst', dr2: 'dhunt', dr3: 'dcaught', dr4: 'dheld', sa0: 'sfree', sa1: 'sslip', sa2: 'smother', sa3: 'sguard' }[f.match(/(dr|sa)\d/)?.[0]]; if (k) V5[k] = u; if (k === 'dfirst') V5.dlost = u; }
/** After the last chapter is won: a short film, on this screen's own clock, and then the record. */
let fin = null;
function playEnding() { const e = ending; ending = null; tale.hush(); for (const m of mates.values()) m.drop?.put(); mode = 'end'; input.setActive(false); document.body.classList.remove('play'); $('hud').hidden = $('touch').hidden = true; her = null; $('her').classList.remove('on'); $('say').classList.remove('on'); scares.stop(); scare = 0; fin = { t: 0, e }; parts.rain.visible = false; cut.begin(5, { x: me.x, z: me.z, slot: 0 }, INTRO, closing(e.end)); tale.closing(e.end, finish); }
function finish() { if (!fin) return; const e = fin.e; dropFilm(); ending = e; showEnd(); ending = null; }
function dropFilm() { if (!fin) return; fin = null; parts.rain.visible = true; cut.stop(); tale.shut(); cam.fov = baseFov(); cam.updateProjectionMatrix(); post.fresh = true; Object.assign(fx, { trail: 0, flash: 0, near: 0, glitch: 0, black: 0, dread: 0 }); for (const o of [girl, mother, clerk]) if (o) { o.root.visible = false; o.root.rotation.set(0, 0, 0); o.root.userData.cover = o.root.userData.barefaced = false; } }
function showEnd() {
  $('curse').hidden = $('spirit').hidden = true; document.body.classList.remove('fallen', 'gone'); fx.spirit = 0;
  const w = ending.type === 'won'; mode = 'end'; input.setActive(false); document.body.classList.remove('play'); $('hud').hidden = true; $('touch').hidden = true; document.body.classList.add('over');
  void w; tale.hush(); tale.debrief(ending); if (ending.end === 'true') { keep(store, world.ch); shelf(store); }
  { const n = $('next'), t = net.lobby?.open || !(net.solo || net.lobby?.host === net.id) ? null : onward(ending, world.ch), to = world.ch + 1; n.hidden = !t; n.textContent = t || ''; n.onclick = () => { document.body.classList.remove('over'); store.set('ch', to); chap = to; if (net.solo) { net = new LocalSession(net.name, to); drawChapters(to); net.begin(handlers); } else { net.chapter(to); net.start(); } }; }
  const host = net.solo || net.lobby?.host === net.id; $('again').hidden = !host; $('endWait').hidden = host; show('end');
}
function toggleLamp() { if (me.state !== 'up' || me.hide >= 0 || mode !== 'play') return; me.light = !me.light; sound.click(null, me.light, true); $('bLamp').classList.toggle('hot', me.light); }
async function talk(on) { if (!net || net.solo || mode !== 'play') return; if (net.lobby?.open) return on && say('Voice is off among strangers. Use the calls instead.'); if (on) { try { net.v ||= new Voice(net, sound); const fresh = !net.v.stream; await net.v.enable(); if (fresh) say('Voice is on. Hold the talk control to speak.'); } catch (e) { return say(e.message, 6); } } net.v?.talk(on); $('talk').hidden = !(on && net.v?.stream); }

// ---------- hiding ----------
let peek = null, wasHolding = false, puffT = 0, beatT = 0, nailT = 0, pulledFrom = null, listenT = 0;
const spotOf = i => HIDES[i], outYaw = h => Math.atan2(-h.dx, -h.dz);
function goIn(e) { const h = spotOf(e.i); Object.assign(me, { hide: e.i, x: h.x, z: h.z, vx: 0, vz: 0, hideT: 0, yaw: outYaw(h), pitch: 0, speed: 0 }); pulledFrom = null; puffT = .4; say(world.ch === 5 ? e.seen ? both('He saw you go in.', '隠れるところを、見られた。') : both('Quiet now.', '静かに。') : e.seen ? 'She saw you go in.' : 'Quiet now.', 2.5); }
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
const openAt = (x, z) => canStand(tileAt(x, z), env()), DEATH2 = { caught: ['診', 'She will see you now', 'There was no appointment, but she made time.'], answer: ['裂', 'You gave the wrong answer', 'Only one kind of answer makes her stop and think.'], dread: ['狂', 'Your nerve broke', 'You were still staring when she reached you.'], pulled: ['診', 'Pulled from your hiding place', 'Next patient, please.'], bled: ['絶', 'Nobody came in time', 'The hallway lights went off, one by one.'] }, DEATH = { caught: ['裂', 'Now you match', 'You could not outrun her.'], answer: ['裂', 'You gave the wrong answer', 'She asked twice. She does not ask three times.'], dread: ['狂', 'Your nerve broke', 'You were still staring when she reached you.'], pulled: ['裂', 'Pulled from your hiding place', 'She only wanted to see your face.'], bled: ['絶', 'Nobody came in time', 'The street was empty until morning.'] };
function makeDrop() { const o = new THREE.Group(), roll = new THREE.Group(), turn = new THREE.Group(); o.add(roll); roll.add(turn); turn.rotation.y = Math.PI / 2; const L = A.makeTorch(turn); const D = new Dropped(o, scene, openAt, .036); D.L = L; return D; }
const shine = (D, k) => D.L.userData.lens.color.setRGB(.1 + 5 * k, .1 + 4.6 * k, .09 + 3.8 * k), WOOD = false;
/** One event from the server; the victim, and everyone within sight of it, each play their side of the same three and a bit seconds. */
function seized(e) {
  if (e.id === net.id) { scares.stop(); scare = 0; her = null; $('her').classList.remove('on'); quitCine(); Object.assign(me, { x: e.x, z: e.z, vx: 0, vz: 0, held: 1, state: 'down', hide: -1 }); ownEnd = e.type === 'player_killed'; ghost.strike?.(); const kk = world.ch === 5 ? 'blade' : world.ch === 2 ? 'clinic' : 'kuchisake'; cine = new Kill({ kind: kk, seat: world.ch === 2 ? { x: EXAM.x, z: EXAM.z + .12, y: 1.14, yaw: EXAM.yaw } : null, ev: e, me, cam, calm: opt.calm, from: e.why === 'pulled' ? pulledFrom : null, clear: openAt, water: null }); $('wheel').hidden = true; document.body.classList.add('cine'); sound.kill(kk, e.why === 'caught'); return; }
  const d = Math.hypot(e.x - me.x, e.z - me.z), who = nameOf(e.id); kills.set(e.id, { t: 0, ev: e }); if (d < 34) sound.taken({ x: e.x, y: 1.4, z: e.z }, 'kuchisake'); say(e.type === 'player_killed' ? (world.ch === 5 ? both(`The doctor has ${who}.`, `${who}が、医者に捕まった。`) : `She has ${who}.`) : `${who} is down. You have ${RULES.bleedSeconds} seconds.`, 5);
}
function quitCine() { if (cine) { cine = null; cam.fov = baseFov(); cam.updateProjectionMatrix(); near.color.copy(HOMEC); if (world.surgical) world.surgical.k = .8; } if (lensKit) clearLens(fx, lensKit); $('cineAsk').classList.remove('on'); document.body.classList.remove('cine'); }
/** Undo everything a kill, a curse, a crawl or a death screen can have changed. The only place that does it. */
function forgetDeaths() {
  me.hide = -1; me.air = 1; sound.hush2(20000); quitCine(); sound.unkill(); kills.clear(); myDrop?.put(); deadT = 0; ownEnd = false; pulledFrom = null; fx.spirit = 0; fx.adapt = 1;
  const d = $('dead'); d.hidden = true; d.classList.remove('out'); $('curse').hidden = $('spirit').hidden = true; document.body.classList.remove('fallen', 'gone', 'hid');
}
/** Saved. The server says you are standing, so you stand, whatever this screen was still in the middle of showing. */
function recover() {
  const others = new Map(kills); forgetDeaths(); for (const [id, K] of others) kills.set(id, K); scares.stop();
  Object.assign(me, { state: 'up', held: 0, rv: 0, bleed: 0, light: true, winded: false, stamina: Math.max(me.stamina, .6), vx: 0, vz: 0, roll: 0, pitch: clamp(me.pitch, -.6, .6), fall: Math.min(me.fall, .7) });
  Object.assign(fx, { eye: 1, glitch: 0, trail: 0, flash: 0, near: 0, blur: 1, dread: Math.min(fx.dread, .5) }); shake = scare = glitchT = 0; post.fresh = true; // and nothing of the old picture is carried into the next
  if (mode === 'play') { $('hud').hidden = false; input.active = true; touchUI(input.touch); }
}
function standUp(id) { const m = mates.get(id); if (!m) return; if (m.drop.on) m.drop.put(); kills.delete(id); }
function endCine() {
  if (me.state === 'up') return recover();
  const near = [...mates.values()].filter(m => m.st === 'up').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; // you come round facing whoever might help
  me.yaw = near ? Math.atan2(-(near.x - me.x), -(near.z - me.z)) : cine.yaw; me.pitch = 0; me.fall = 1; me.light = true; quitCine(); post.fresh = true; if (ownEnd) return showDeath(lastWhy); fx.eye = .001; say('She let go. You cannot stand.', 4);
}
let lastWhy = 'caught';
const DEATH3 = { caught: ['裂', both('Taken off the shop floor', '売り場から消えた'), both('One more red coat for the window.', 'ショーウインドウに、赤いコートがもう一着。')], answer: ['裂', both('That was not the answer', '答えを間違えた'), both('She had only wanted somebody to be kind.', '優しくしてほしかった、それだけなのに。')], dread: ['狂', both('You looked too long', '見つめすぎた'), both('Your nerve went before your torch did.', '明かりより先に、心が消えた。')], pulled: ['裂', both('Pulled from your hiding place', '隠れ場所から引き出された'), both('She heard you. Or she always knew.', '聞こえていたのか。それとも、初めから知っていたのか。')], bled: ['絶', both('Nobody came in time', '間に合わなかった'), both('In the morning they set you upright.', '朝、店員があなたを立たせた。')] };
/** What was hers, by what the rules call it and by what the picture is called. */
const THINGS = { lip: { en: 'lipstick', ja: '口紅' }, mirror: { en: 'hand mirror', ja: '手鏡' }, powder: { en: 'compact', ja: '白粉' }, badge: { en: 'name badge', ja: '名札' }, snap: { en: 'photograph', ja: '写真' }, chart: { en: 'patient card', ja: '診療録' }, custom: { en: 'customer card', ja: 'お客様カード' }, strip: { en: 'strip of paper: 小夜, Sayo', ja: '切り取られた紙。「小夜」。名前' } }, SHORT = { l: 'lip', m: 'mirror', w: 'powder', n: 'badge', g: 'snap', r: 'chart', t: 'custom', v: 'strip' }; let stillAt = null;
const DEATH5 = { caught: ['術', both('You are the next patient', '次の患者は、あなた'), both('You will be beautiful.', 'きれいになりますよ。')], dread: ['狂', both('Your nerve broke', '心が折れた'), both('The tubes went on humming.', '蛍光灯が、鳴り続けている。')], pulled: ['術', both('Pulled from your hiding place', '隠れ場所から引き出された'), both('He has a very good ear for breathing.', '息の音を聞くのは、得意なのだ。')], bled: ['絶', both('Nobody came in time', '間に合わなかった'), both('Another lamp comes on over another door.', '別の扉の上に、赤い灯がともった。')] };
const DEATH4 = { caught: ['裂', both('Taken into the glass', '鏡の中へ'), both('One more of them has to be covered now.', '布をかける鏡が、一枚増えた。')], answer: ['裂', both('That was not the answer', '答えを間違えた'), both('Everybody in this house gave her that one.', 'この家では、誰もがそう答えた。')], dread: ['狂', both('You looked too long', '見つめすぎた'), both('You looked into the mirror until it looked back.', '鏡を見つめ、鏡に見つめ返された。')], pulled: ['裂', both('Pulled from your hiding place', '隠れ場所から引き出された'), both('She used to hide in there too, when she was small.', '幼いころ、彼女もそこに隠れていた。')], bled: ['絶', both('Nobody came in time', '間に合わなかった'), both('A white cloth is laid over your face, very gently.', '顔に、白い布がかけられた。とても優しく。')] };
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
function toTitle() { dropFilm(); tale.end(); tale.hush(); dropRelic(); relicI = -1; forgetDeaths(); net?.leave(); net = null; begun = null; gather(false); if (built) $('veil').hidden = true; mode = 'title'; for (const id of [...mates.keys()]) dropMate(id); $('hud').hidden = $('touch').hidden = $('ask').hidden = true; input.setActive(false); document.body.classList.remove('play', 'over'); if (hands) hands.root.visible = false; Object.assign(me, { state: 'up', dread: 0, fall: 0 }); fx.eye = 1; scare = 0; if (location.search && !__STANDALONE__) history.replaceState(null, '', location.pathname); show('title'); showFigure(); note(''); changeOver(); }
function toRoom() { dropFilm(); forgetDeaths(); mode = 'title'; $('hud').hidden = $('touch').hidden = $('ask').hidden = true; input.setActive(false); document.body.classList.remove('play', 'over'); if (hands) hands.root.visible = false; fx.eye = 1; scare = 0; Object.assign(me, { state: 'up', dread: 0, fall: 0 }); show('room'); showFigure(); }
function pause() { if (mode !== 'play') return; mode = 'pause'; input.setActive(false); $('touch').hidden = $('hud').hidden = true; $('pauseNote').textContent = net.solo ? '' : 'The others cannot pause. Neither can she.'; document.body.classList.add('over'); show('pause'); }
function touchUI(t) { document.body.classList.toggle('touch', t); $('touch').hidden = !(t && mode === 'play'); $('bTalk').hidden = !net || net.solo || !!net.lobby?.open || !Voice.possible; $('bPing').hidden = !!net?.solo; $('bLamp').classList.toggle('hot', me.light);
  $('keys').textContent = t ? 'Left thumb walks: push past the ring to run. Drag anywhere on the right to look.' : 'WASD or arrows to walk, mouse to look, Shift to run, F torch, E use, hide or revive (hold), Space hold your breath while hidden, 1 2 3 to answer her, Q throw candy, R say "pomade" (three times), hold C for calls, hold V to talk, Esc to pause.'; }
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
const SITE = 'https://am-i-pretty.onrender.com';
async function share(b) { // the phone's own share sheet where there is one, otherwise the clipboard
  const text = 'She will ask you one question. Be careful how you answer. Free in the browser.'; try { if (navigator.share) return await navigator.share({ title: document.title, text, url: SITE }); } catch (e) { if (e.name === 'AbortError') return; }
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
  if (!snap) return; const s = $('seals'); if (!s.children.length) for (let i = 0; i < COINS_NEEDED; i++) s.append(document.createElement('i')); [...s.children].forEach((e, i) => { e.className = snap.call >= 0 ? 'spent' : i < snap.coins ? 'held' : ''; });
  const left = COINS_NEEDED - snap.coins; put($('goal'), world.ch === 5 ? pick(!snap.op ? left > 0 ? both(`${left} torn piece${left > 1 ? 's' : ''} of paper to find`, `破られた紙を、あと${left}片探す`) : both('Open the theatre, in the middle', '中央の手術室を開ける') : snap.gh === net.id ? both('Lead her out by the front door, north', '彼女の手を引いて、北の玄関へ') : snap.gh ? both('Keep him away from them', 'あの男を、二人に近づけない') : snap.gt ? both('Take her hand, in the theatre', '手術室で、彼女の手を取る') : both('Go back and take her hand', '戻って、彼女の手を取る')) : world.ch === 4 ? pick(snap.ex ? both('Out by the back gate, north', '北の裏木戸から、外へ') : snap.cd ? both('Wait for her. Say her name.', '彼女を待ち、名前を呼ぶ') : left > 0 ? both(`${left} papers to find`, `紙を、あと${left}枚探す`) : both('Lay them on the dressing table, middle room', '真ん中の部屋、母の鏡台へ')) : world.ch === 3 ? pick(snap.ex ? both('Front shutter, ground floor, north', '一階、北の出口へ') : left > 0 ? both(`${left} of her things to find`, `彼女の品を、あと${left}つ探す`) : both('Put them on her counter, upper floor', '上の階、化粧品売り場へ戻す')) : world.ch === 2 ? (snap.ex ? 'Out through the exit, north' : left > 0 ? `${left} key${left > 1 ? 's' : ''} to find` : snap.bk.includes(0) ? 'Switch the breakers on' : 'Unlock the exit, north') : snap.taxi ? 'Get to the taxi, main road' : snap.call > 0 ? `Taxi in ${snap.call} s, main road` : left > 0 ? `${left} coin${left > 1 ? 's' : ''} to find` : 'Phone box, main road, north');
  if (world.ch === 2) [...$('power').children].forEach((e, i) => { e.className = snap.bk[i] ? 'on' : ''; });
  put($('candyN'), String(me.candy || 0)); put($('pomN'), String(me.pomade || 0)); $('pocket').classList.toggle('none', !me.candy && !me.pomade); $('pocket').hidden = world.ch === 5; $('marked').hidden = !me.marked; $('bCandy').hidden = !me.candy; $('bPomade').hidden = !me.pomade;
  const u = $('mates'), key = snap.p.map(p => p.id + p.st + p.mk + p.b * (p.st === 'down')).join(); if (u.dataset.k !== key) { u.dataset.k = key; u.textContent = ''; for (const p of snap.p) if (p.id !== net.id) { const li = document.createElement('li'); li.style.setProperty('--c', COLORS[p.s]); li.className = p.st; li.textContent = p.n + (p.st === 'down' ? `, fallen, ${p.b}s` : p.mk ? ', followed' : ''); u.append(li); } }
}
function context() { // what would E do right now?
  if (!snap || me.state !== 'up' || snap.q?.id === net.id) return null; if (me.hide >= 0) return { t: both('Climb out', '外に出る'), b: 'Get out' }; const f = snap.p.find(p => p.st === 'down' && !p.k && Math.hypot(p.x - me.x, p.z - me.z) < RULES.reach + .2); if (f) return { t: `Hold to revive ${f.n}`, b: 'Revive', p: f.rv };
  if (relicO && Math.hypot(relicO.position.x - me.x, relicO.position.z - me.z) < 1.8) return { t: STORY[world.ch || 1].relic.take, b: 'Take' };
  for (const [i, k] of snap.it) if (Math.hypot(SPOTS[i].x - me.x, SPOTS[i].z - me.z) < RULES.reach) return { t: k === 's' ? both('Take the torn paper', '破られた紙を取る') : k in SHORT ? pick(both(`Take the ${k === 'v' ? 'strip of paper' : THINGS[SHORT[k]].en}`, `${k === 'v' ? '切り取られた紙' : THINGS[SHORT[k]].ja}を取る`)) : { k: both('Take the key', '鍵を取る'), c: both('Take the coin', '十円玉を取る'), a: both('Take the candy', '飴を取る'), p: both('Take the pomade', 'ポマードを取る') }[k], b: 'Take' };
  if (world.ch === 5) { if (!snap.op && [23, 25].some(x => Math.hypot(x - me.x, 35 - me.z) < 2.75)) return snap.coins >= 3 ? { t: both('Show the paper and open the theatre', '中止願いをかざし、扉を開ける'), b: both('Open', '開ける'), hot: 1 } : { t: both(`In surgery. ${3 - snap.coins} pieces still missing`, `手術中。紙が、あと${3 - snap.coins}片足りない`), b: 'Use', idle: 1 }; if (snap.op && !snap.gh && Math.hypot(snap.gx - me.x, snap.gz - me.z) < LEAD.reach) return { t: both('Take her hand', '手を取る'), b: both('Hand', '手'), hot: 1 }; }
  if (world.ch === 4 && !snap.cd) { const i = PLAN.MIRRORS.findIndex((m, i) => snap.ub >> i & 1 && Math.hypot(m.x - m.dx * .5 - me.x, m.z - m.dz * .5 - me.z) < 1.9); if (i >= 0) return { t: both('Cover the mirror', '鏡に布をかける'), b: both('Cover', '布'), hot: 1 }; if (Math.hypot(PLAN.DESK.x - me.x, PLAN.DESK.z - me.z) < 2.1) { const n = [...(snap.gt || '')].filter(k => !snap.pt.includes(k)).length; return n ? { t: both(n > 1 ? `Lay ${n} papers down` : 'Lay it on the table', n > 1 ? `${n}枚、鏡台に並べる` : '鏡台に置く'), b: both('Lay', '置く') } : { t: both(`${4 - snap.pt.length} still missing`, `あと${4 - snap.pt.length}枚足りない`), b: 'Use', idle: 1 }; } }
  if (world.ch === 3 && !snap.ex && Math.hypot(PLAN.DESK.x - me.x, PLAN.DESK.z - me.z) < 2.4) { const n = [...(snap.gt || '')].filter(k => !snap.pt.includes(k)).length; return n ? { t: pick(both(n > 1 ? `Put ${n} things back` : 'Put it back on her counter', n > 1 ? `${n}つ、売り場へ戻す` : '売り場へ戻す')), b: 'Place' } : { t: pick(both(`${4 - snap.pt.length} still missing`, `あと${4 - snap.pt.length}つ足りない`)), b: 'Use', idle: 1 }; }
  if (world.ch === 2) {
    const at = (o, r) => Math.hypot(o.x - me.x, o.z - me.z) < r, i = snap.bs.findIndex(b => at(BREAKERS[b], 1.75)); if (snap.lk && at(world.front, 1.7)) return { t: 'Locked behind you', b: 'Use', idle: 1 }; if (i >= 0) return snap.bk[i] ? { t: 'Cut the lights', b: 'Cut', hot: 1 } : { t: 'Switch the breaker on', b: 'Switch' };
    const k = FIRE.findIndex(d => at(d, 2.1)); if (k >= 0) return snap.fd[k] === 1 ? { t: 'Latched, for now', b: 'Use', idle: 1 } : snap.fd[k] === 2 ? { t: 'The closer is winding back', b: 'Use', idle: 1 } : { t: 'Slam the fire door', b: 'Slam' };
    if (at(EXIT, 2.3) && !snap.ex) { const c = COINS_NEEDED - snap.coins, b = snap.bk.filter(v => !v).length; return c > 0 || b ? { t: [c > 0 && `${c} key${c > 1 ? 's' : ''}`, b && `${b} breaker${b > 1 ? 's' : ''}`].filter(Boolean).join(' and ') + ' to go', b: 'Use', idle: 1 } : { t: 'Unlock the emergency exit', b: 'Unlock' }; }
  }
  if (Math.hypot(PHONE.x - me.x, PHONE.z - me.z) < 2.1 && snap.call < 0) return snap.coins >= COINS_NEEDED ? { t: 'Telephone for a taxi', b: 'Call' } : { t: `${COINS_NEEDED - snap.coins} more coins needed`, b: 'Use', idle: 1 }; { const i = HIDES.findIndex(h => { const f = before(h, .45); return Math.hypot(f.x - me.x, f.z - me.z) < HIDE.reach; }); if (i >= 0) return snap.p.some(p => p.h === i) ? { t: both('Someone is inside', '誰かが入っている'), b: 'Use', idle: 1 } : { t: both('Hide in the ' + ({ closet: 'wardrobe', tub: 'tub', locker: 'locker' })[HIDES[i].kind], ({ closet: '戸棚', tub: '桶', locker: 'ロッカー' })[HIDES[i].kind] + 'に隠れる'), b: 'Hide' }; } return null;
}

// ---------- frame ----------
const DAWN = new THREE.Color(0xffc3a0), V = new THREE.Vector3(), V2 = new THREE.Vector3(), RIM = { position: new THREE.Vector3() }; let lastT = 0;
const SM = { a: null, b: null, k: 0 }; function sample(now) { // interpolate everyone else a moment in the past
  const t = now - (net?.solo ? 55 : 115); let a = buf[0], b = buf[buf.length - 1]; for (let i = 0; i < buf.length - 1; i++) if (buf[i].at <= t && buf[i + 1].at >= t) { a = buf[i]; b = buf[i + 1]; break; } if (t > b.at) a = b; const k = a === b ? 1 : clamp((t - a.at) / (b.at - a.at), 0, 1); SM.a = a; SM.b = b; SM.k = k; return SM;
}
const env = () => ({ train: train.pass, taxi: taxiT >= 0, shut: snap?.fd ? snap.fd.reduce((n, v, i) => n | (v === 1 ? 1 << i : 0), 0) : 0, exit: !!snap?.ex, lock: !!snap?.lk });
function movePlayer(dt) {
  if (cut.on) { input.read(); const ox = me.x, oz = me.z, P = (cut.update(fin ? (fin.t += dt) : INTRO - tale.left, dt), cut.P), k = 1 / Math.max(dt, .004), far = Math.hypot(P.x - ox, P.z - oz) > 1.5; me.dyaw = far ? 0 : clamp(wrap(P.yaw - me.yaw), -.08, .08); me.dpitch = far ? 0 : clamp(P.pitch - me.pitch, -.06, .06); me.vx = far ? 0 : (P.x - ox) * k; me.vz = far ? 0 : (P.z - oz) * k; me.x = P.x; me.z = P.z; me.y = P.g; me.yaw = P.yaw; me.pitch = P.pitch; me.speed = P.gait ? P.speed : 0; me.run = P.gait > 1; me.moving = false; me.fall = 0; me.accel = 0; if (P.gait) { me.bob = P.bob; me.step += P.speed * dt; const stride = me.run ? 1.15 : .78; if (me.step > stride) { me.step %= stride; sound.step(null, me.x, me.z, me.run, true); if (Math.random() < .5) sound.rustle(null, true); } } return; }
  if (tale.on) { input.read(); const w = tale.wake; me.vx = me.vz = me.speed = 0; me.moving = me.run = false; me.dyaw = me.dpitch = 0; me.pitch = tale.shot ? -.9 * (1 - w * w * (3 - 2 * w)) : 0; return; }
  const i = input.read(), fear = fx.dread; let dyaw = i.dx, dpitch = i.dy; if (mode !== 'play') dyaw = dpitch = 0; const held = snap?.q?.id === net?.id && !!snap?.q; if (scare > 0 || held || cine) dyaw = dpitch = 0; me.yaw = wrap(me.yaw + dyaw); const p0 = me.pitch; me.pitch = clamp(me.pitch + dpitch, -1.45, 1.45);
  let ax = 0, az = 0, run = false; if (mode === 'play' && (me.state === 'up' || me.state === 'down' && !me.held) && scare <= 0 && me.hide < 0 && !held && !cine) { run = me.state === 'up' && i.run && !me.winded && i.y < .3 && Math.hypot(i.x, i.y) > .5; const v = me.state !== 'up' ? RULES.crawl : run ? RULES.sprint : RULES.walk * (i.y > .3 ? .8 : 1), s = Math.sin(me.yaw), c = Math.cos(me.yaw); ax = (i.x * c + i.y * s) * v; az = (-i.x * s + i.y * c) * v; }
  me.stamina = clamp(me.stamina + (run ? -dt / 5.2 : dt / (me.speed < .3 ? 5 : 8)), 0, 1); if (me.stamina <= 0) me.winded = true; else if (me.stamina > .35) me.winded = false; const acc = Math.hypot(me.vx, me.vz); me.vx = damp(me.vx, ax, 9, dt); me.vz = damp(me.vz, az, 9, dt); const ox = me.x, oz = me.z; if (me.hide >= 0) me.vx = me.vz = 0; else [me.x, me.z] = resolve(me.x + me.vx * dt, me.z + me.vz * dt, RULES.radius, env());
  const real = Math.hypot(me.x - ox, me.z - oz) / Math.max(dt, .001); me.speed = damp(me.speed, real, 12, dt); me.run = run && real > 2.6; me.step += real * dt; const stride = me.run ? 1.15 : .78; if (me.step > stride) { me.step -= stride; me.foot = -(me.foot || 1); if (me.state === 'up') { sound.step(null, me.x, me.z, me.run, true); if (Math.random() < .5) sound.rustle(null, true); } else sound.rustle(null); } me.bob = (me.step / stride + (me.foot > 0 ? 1 : 0)) * Math.PI;
  me.y = damp(me.y, floorY(me.x, me.z), 14, dt); me.dyaw = dyaw; me.dpitch = me.pitch - p0; me.accel = (Math.hypot(me.vx, me.vz) - acc) / Math.max(dt, .004) * .05; me.fall = damp(me.fall, me.state === 'up' ? 0 : 1, 4, dt);
  me.moving = real > .5; if (net?.solo && (sendIn -= dt) <= 0 && (mode === 'play' || mode === 'pause')) { sendIn = 1 / 20; sendMe(); }
  void fear;
}
const mateNear = d => { for (const m of mates.values()) if (Math.hypot(d.x - m.x, d.z - m.z) < 1.9) return true; return false; };
const NEAR = [], TWO = [null, null];
/** The nearest few lamps, in order, with at most two friends' lights among them. Reuses the same list every frame. */
function litLamps() {
  const most = lit.q.pool + lit.n + 1; NEAR.length = 0; TWO[0] = TWO[1] = null; let d0 = 99, d1 = 99;
  for (const m of mates.values()) { if (!(m.on > .02)) continue; const d = Math.hypot(m.x - cam.position.x, m.z - cam.position.z); if (d < d0) { TWO[1] = TWO[0]; d1 = d0; TWO[0] = m; d0 = d; } else if (d < d1) { TWO[1] = m; d1 = d; } }
  for (let i = 0; i < (most > 3 ? 2 : 1); i++) { const m = TWO[i]; if (!m) continue; const l = m.lamp; l.x = m.at.x; l.y = m.at.y; l.z = m.at.z; l.f = m.on; l.d = (i ? d1 : d0) * .5; if (l.d < 8.5) insert(l, most); }
  for (const l of world.lamps) { if (l.cut) continue; l.d = Math.hypot(l.x - cam.position.x, l.z - cam.position.z) + (world.ch === 2 && (l.y < -.1) !== (cam.position.y < -.4) ? 9 : 0); insert(l, most); }
}
function insert(l, most) { let i = NEAR.length; if (i >= most && NEAR[i - 1].d <= l.d) return; if (i < most) NEAR.push(l); else i--; while (i > 0 && NEAR[i - 1].d > l.d) { NEAR[i] = NEAR[i - 1]; i--; } NEAR[i] = l; }
const r3 = v => Math.round(v * 1e3) / 1e3;
function sendMe() { net.send({ x: r3(me.x), z: r3(me.z), yaw: r3(me.yaw), pitch: r3(me.pitch), light: me.light, sprint: !!me.run, moving: !!me.moving, hold: input.hold, breath: input.breath || input.keys.has('Space') }); }
setInterval(() => { if (net && !net.solo && built && (mode === 'play' || mode === 'pause')) sendMe(); }, 60); // the network has its own clock: 16 a second at 20 frames or at 144
function frame(now) {
  if (!built) { lastT = now; return; }
  const real = Math.max(.001, (now - lastT) / 1000 || .016), raw = Math.min(.1, real); lastT = now; step(raw, now, real); lookAround(); post.render(scene, cam, fx, raw); if (mode === 'play' && !cine) watchSpeed(raw);
  lead?.update(raw, mode === 'play' && !tale.on && !cine ? stillNeeded() : null, cam.position);
  if (mode === 'play' && !tale.on) mini.draw(raw, world.ch || 1, { x: me.x, z: me.z, yaw: me.state === 'taken' ? cam.rotation.y : me.yaw }, [...(world.ch === 5 && snap?.op ? [{ x: snap.gx, z: snap.gz, st: 'up', color: '#ff6a5a' }] : []), ...[...mates.values()].filter(m => m.st !== 'taken').map(m => ({ x: m.x, z: m.z, st: m.st, color: COLORS[m.slot % 4] }))]);
}
/** Sayo in 1968, her mother at the door, and the one in the red coat, who only comes for him. */
const GP = { x: TABLE.x, z: TABLE.z, yaw: 0, init: false };
function companions(dt, g, playing) {
  const C = fin && cut.reel?.cast5; if (C) { sayo.root.visible = false; for (const [k, o] of [['girl', girl], ['mother', mother], ['clerk', clerk]]) { const c = C[k], r = o.root; r.visible = c.on; if (!c.on) continue; r.rotation.order = 'YXZ'; r.position.set(c.x, c.y, c.z); r.rotation.set(c.lean || 0, c.yaw, 0); r.userData.barefaced = true; r.userData.cover = !!c.cover; r.userData.offer = c.mode === 'offer'; o.update(dt, time, c.mode, {}); } return; }
  clerk.root.visible = false; if (fin) { girl.root.visible = mother.root.visible = sayo.root.visible = false; return; }
  const s = playing && !cut.on ? snap : null, lie = !s || s.gt, G = girl.root; G.userData.barefaced = false; G.rotation.order = 'YXZ';
  if (s && s.gi) G.visible = false; else { const tx = s ? s.gx : TABLE.x, tz = s ? s.gz : TABLE.z; if (Math.hypot(tx - GP.x, tz - GP.z) > 2.5) { GP.x = tx; GP.z = tz; } const k = Math.min(1, dt * 10); GP.x += (tx - GP.x) * k; GP.z += (tz - GP.z) * k; GP.yaw += wrap((s?.gw ?? 0) - GP.yaw) * Math.min(1, dt * 7); G.visible = staged() ? false : Math.hypot(GP.x - cam.position.x, GP.z - cam.position.z) > .3; if (lie) { G.position.set(TABLE.x + .82, .93, TABLE.z); G.rotation.set(-Math.PI / 2, -Math.PI / 2, 0); G.rotation.set(-Math.PI / 2, Math.PI / 2, 0); } else { G.position.set(GP.x, 0, GP.z); G.rotation.set(0, GP.yaw, 0); } girl.update(dt, time, !lie && s?.gh ? 'led' : 'wait', {}); }
  mother.root.visible = !!s && me.z < 22; if (mother.root.visible) { mother.root.position.set(24.2, 0, 1.7); mother.root.rotation.set(0, 0, 0); mother.update(dt, time, 'wait', {}); }
  guardT = playing ? Math.max(0, guardT - dt) : 0; const m = s && s.mi >= 0 && g?.mode === 'held' && guardT > 0 ? PLAN.MIRRORS[s.mi] : null, R = sayo.root; if (!m) { R.visible = false; return; } const k = clamp((7 - guardT) / .9, 0, 1), a = Math.atan2(g.x - m.x, g.z - m.z), far2 = Math.max(.5, Math.hypot(g.x - m.x, g.z - m.z) - .95); const was = R.visible; R.visible = true; const px = m.x + Math.sin(a) * (.15 + (far2 - .15) * k), pz = m.z + Math.cos(a) * (.15 + (far2 - .15) * k); R.position.set(px, 0, pz); R.rotation.y = a; if (!was) { sayo.st.x = px; sayo.st.z = pz; } sayo.update(dt, time, guardT < 4 ? 'ask' : 'wait', { bare: guardT < 3.6, near: true, stage: guardT < 3.6 ? 2 : 1 });
}
const staged = () => mode === 'title' || (!cut.on && tale.shot === 0);
function step(dt, now, real = dt) {
  if (mode === 'play') tale.update(dt, snap?.in); outT += dt; tickGest(me, dt); { const d = me.state === 'up' && input.hold && snap && net ? snap.p.find(p => p.st === 'down' && !p.k && p.id !== net.id && Math.hypot(p.x - me.x, p.z - me.z) < RULES.reach) : null; me.aid = d && mode === 'play' ? 1 : 0; me.prog = d ? d.rv : 0; } if (relicO) relicO.userData.glint.material.opacity = .1 + .1 * Math.max(0, Math.sin(time * 1.7)) ** 6;
  time += dt; U.uTime.value = time; const playing = mode === 'play' || mode === 'pause' || mode === 'end'; if (net && (mode === 'play' || (!net.solo && playing))) net.update(dt); if (playing) movePlayer(dt);
  scare = Math.max(0, scare - dt); glitchT = Math.max(0, glitchT - dt); shake = Math.max(0, shake - dt * 1.6); burnAge += dt; fx.flash = damp(fx.flash, 0, 5, dt); if (fx.flash < .003) fx.flash = 0; tickDeaths(dt, real); if (endT > 0 && ending && !cine && deadT < .8 && (endT -= dt) <= 0) { if (world.ch === 5 && ending.type === 'won') playEnding(); else { showEnd(); ending = null; } } if (fin) { tale.roll(fin.t); if (fin.t >= cut.reel?.len) finish(); }
  const simT = snap && playing ? snap.t + Math.min(.3, (now - snap.at) / 1000) : time * .8 + 26; Object.assign(train, trainAt(simT));

  // -- her
  let g = null; const R = ghost.root; if (playing && buf.length) { const { a, b, k } = sample(now); if (snap.g && b.g) { const f = a.g || b.g, jump = Math.hypot(b.g.x - f.x, b.g.z - f.z) > 3; g = { x: jump ? b.g.x : lerp(f.x, b.g.x, k), z: jump ? b.g.z : lerp(f.z, b.g.z, k), yaw: b.g.yaw, mode: world.ch === 5 ? { search: 'search', listen: 'search', wander: 'roam', lead: 'carry', fetch: 'fetch' }[b.g.m] || b.g.m : { search: 'wander', listen: 'wait', trapped: 'wait', pose: 'pose', glass: 'wait', rest: 'wait' }[b.g.m] || b.g.m, tg: b.g.tg, bare: !!b.g.bare }; if (jump || !R.visible) { R.position.set(g.x, floorY(g.x, g.z), g.z); R.rotation.y = g.yaw; } }
    for (const p of b.p) { const m = mates.get(p.id); if (!m) continue; const f = a.p.find(q => q.id === p.id) || p, x = mateX(p, lerp(f.x, p.x, k)), z = mateZ(p, lerp(f.z, p.z, k)), sp = Math.hypot(x - m.x, z - m.z) / dt; m.speed = damp(m.speed, Math.min(sp, 5), 10, dt); m.x = x; m.z = z; m.yaw += wrap(mateYaw(p) - m.yaw) * Math.min(1, dt * 12); m.pitch = damp(m.pitch, p.pt, 12, dt); m.st = p.st; tickGest(m, dt); { let n = 0; if (p.st === 'up') for (const q of b.p) if (q.st === 'down' && q.rv > 0 && Math.hypot(q.x - p.x, q.z - p.z) < RULES.reach + .3) n = 1; m.aid = n; } const r = m.a.root; r.visible = p.st !== 'taken' && p.h < 0; m.a.R.lantern.visible = !m.drop.on; { const K = kills.get(p.id), sink = 0; r.position.set(x, gy(x, z) - sink, z); } r.rotation.y = m.yaw + Math.PI; const own = m.a.update(dt, time + p.s * 9, { speed: m.speed, pitch: m.pitch, light: !!p.l && !m.drop.on && p.h < 0, state: poseOf(p), act: m.do, aid: m.aid }), D = m.drop.on ? m.drop : null, fl = D ? D.glow * .8 : own, l = D ? lightOf(D) : m.a.lampPos, cp = Math.cos(m.pitch), dx = D ? D.dir.x : -Math.sin(m.yaw) * cp, dy = D ? .02 : Math.sin(m.pitch) - .06, dz = D ? D.dir.z : -Math.cos(m.yaw) * cp; m.at.set(l.x + dx * .2, l.y, l.z + dz * .2); m.dir[0] = dx; m.dir[1] = dy; m.dir[2] = dz; m.on = fl;
      m.step += m.speed * dt; const st = p.sp ? 1.15 : .78; if (m.step > st) { m.step = 0; if (p.st === 'up') { sound.step({ x, y: .1, z }, x, z, p.sp); if (Math.random() < .4) sound.rustle({ x, y: 1, z }); } } const vc = sound.voices.get(p.id); if (vc) sound.place(vc.p, x, 1.5, z); } }
  const TT = TITLE[world.ch]; if (staged()) g = { x: TT.her[0], z: TT.her[1], yaw: -1.66, mode: world.ch === 5 ? 'stalk' : 'wait', bare: false };
  if (cut.on) { const h = cut.her; g = h ? { x: h.x, z: h.z, yaw: h.yaw, mode: h.mode, bare: h.bare } : null; if (h) { R.position.set(h.x, h.y, h.z); R.rotation.y = h.yaw; } }
  let gd = g ? Math.hypot(g.x - me.x, g.z - me.z) : 99; R.visible = !!g; if (g) { const mv = Math.hypot(g.x - R.position.x, g.z - R.position.z); R.position.set(g.x, floorY(g.x, g.z), g.z); R.rotation.y += wrap(g.yaw - R.rotation.y) * Math.min(1, dt * 8); if (mv < 1.5) heelD += mv; const st = g.mode === 'hunt' ? 1.05 : .66; if (heelD > st) { heelD = 0; world.ch === 5 ? sound.step({ x: g.x, y: .1, z: g.z }, g.x, g.z, g.mode === 'hunt') : sound.heel({ x: g.x, y: .1, z: g.z }, g.mode === 'hunt' ? 1.2 : 1); } }
  const seen = scares.update(dt, mode === 'play' && !tale.on && opt.jumps && me.state === 'up' && !cine && me.hide < 0 && scare <= 0 && gd > 13 && !(world.ch === 4 && (snap?.ex || snap?.cd)) && g?.mode !== 'hunt' && !snap?.q && taxiT < 0); if (seen) { g = { x: seen.x, z: seen.z, yaw: seen.yaw, mode: 'hunt', bare: seen.bare }; gd = Math.hypot(g.x - me.x, g.z - me.z); R.visible = true; R.position.set(g.x, floorY(g.x, g.z) + seen.lift, g.z); R.rotation.y = g.yaw; ghost.st.bare = seen.bare ? 1 : 0; }
  if (!cine) for (const K of kills.values()) if (K.ev.her && K.t < 2.8) { const e = K.ev, k = clamp((K.t - .05) / .3, 0, 1), a = Math.atan2(e.gx - e.x, e.gz - e.z), d = g ? Math.hypot(g.x - e.x, g.z - e.z) : 9, tx = d < 1.3 ? g.x : e.x + Math.sin(a) * .7, tz = d < 1.3 ? g.z : e.z + Math.cos(a) * .7, near2 = K.t > .5 && K.t < 2.1 ? .3 : 0; g = { x: lerp(lerp(e.gx, tx, k), e.x, near2), z: lerp(lerp(e.gz, tz, k), e.z, near2), yaw: Math.atan2(e.x - tx, e.z - tz) || a + Math.PI, mode: K.t < 2.3 ? 'hunt' : 'feast', bare: true }; gd = Math.hypot(g.x - me.x, g.z - me.z); R.visible = true; R.position.set(g.x, floorY(g.x, g.z), g.z); R.rotation.y = g.yaw; }

  // -- camera
  const asking = snap?.q?.id === net?.id && playing && g && snap.q ? snap.q : null; if (asking && scare <= 0) { const want = Math.atan2(-(g.x - me.x), -(g.z - me.z)), e = 1 - Math.exp(-dt * 5); me.yaw = wrap(me.yaw + wrap(want - me.yaw) * e); me.pitch = lerp(me.pitch, .05, e); }
  const fov = (innerWidth < innerHeight ? 78 : 66) - (asking ? (asking.st === 2 ? 22 : 15) : 0); if (Math.abs(cam.fov - fov) > .05) { cam.fov = damp(cam.fov, fov, 2.6, dt); cam.updateProjectionMatrix(); }
  const bobY = Math.abs(Math.sin(me.bob)) * .05 * Math.min(1, me.speed / 2.4) * (me.run ? 1.5 : 1), bobX = Math.sin(me.bob) * .026 * Math.min(1, me.speed / 2.4) * (me.run ? 1.6 : 1), tr = opt.calm ? .25 : 1, d2 = fx.dread * fx.dread;
  if (staged()) { const p = innerWidth < innerHeight; cam.position.set(TT.x[p ? 0 : 1] + Math.sin(time * .11) * .06, 1.42 + (TT.y || 0) + Math.sin(time * .17) * .03, TT.z); cam.rotation.set(p ? -.2 : .03, p ? -1.62 : -1.28, Math.sin(time * .13) * .006, 'YXZ'); if (mode === 'title') { me.x = TT.near[0]; me.z = TT.near[1]; me.y = TT.y || 0; } }
  else {
    let watch = null; if (me.state === 'taken') { watch = watched(); if (watch) { me.x = watch.x; me.z = watch.z; } }
    if (watch) { V.set(watch.x + Math.sin(watch.yaw) * 1.5, floorY(watch.x, watch.z) + 1.95, watch.z + Math.cos(watch.yaw) * 1.5); [V.x, V.z] = resolve(V.x, V.z, .15, env()); cam.position.lerp(V, Math.min(1, dt * 5)); cam.rotation.set(-.22, watch.yaw, 0); }
    else { const s = Math.sin(me.yaw), c = Math.cos(me.yaw), n = f => Math.sin(time * f) * Math.sin(time * f * .37 + 1), sh = (shake * .02 + d2 * .005 + (g?.mode === 'hunt' && gd < 6 ? (1 - gd / 6) * .007 : 0) + thud * .006) * tr; me.roll = damp(me.roll, clamp(-me.dyaw * 1.3, -.05, .05) + (me.vx * c - me.vz * s) * -.0035, 7, dt); cam.position.set(me.x + c * bobX + n(33) * sh, me.y + lerp(1.56, .34, me.fall) + bobY - .02 + Math.sin(time * 1.4) * .006 * (1 + fx.dread * 2), me.z - s * bobX + n(39) * sh); cam.rotation.set(me.pitch + n(27) * sh * 1.2 + bobY * .08, me.yaw + n(21) * sh, me.roll + me.fall * .2 + d2 * Math.sin(time * .9) * .03 * tr); }
  }
  if (me.hide >= 0 && playing && !cine) { const h = spotOf(me.hide), y = outYaw(h), k = clamp(me.hideT / .45, 0, 1), q = k * k * (3 - 2 * k), br = wasHolding ? 0 : Math.sin(time * 2.7) * .004; me.yaw = y + clamp(wrap(me.yaw - y), -.62, .62); me.pitch = clamp(me.pitch, -.42, h.kind === 'tub' ? .5 : .42); eyeOf(h, V); cam.position.lerpVectors(V2.set(h.x + h.dx * .8, V.y + .25 * (1 - q), h.z + h.dz * .8), V, q); cam.position.y += br; cam.position.x += Math.sin(time * 41) * .0012 * fx.dread; cam.rotation.set(me.pitch, me.yaw, me.roll); }
  if (scare > 0) { cam.rotation.x = 0; cam.rotation.z = 0; cam.position.y = me.y + 1.5; const y = cam.rotation.y; V.set(-Math.sin(y), 0, -Math.cos(y)); R.visible = true; R.position.set(cam.position.x + V.x * .7, me.y, cam.position.z + V.z * .7); R.rotation.y = y; }
  if (cut.on) { cut.lens(cam, baseFov()); cut.place(R); }
  if (cine) cine.stage(R); if (cine && !ghost.man) ghost.st.bare = cine.p.bare;
  const still = g?.mode === 'pose' && !cine && scare <= 0; if (still) { R.position.y += .055; stillAt ??= time; } else stillAt = null; // she stands as they stand: no breath, no sway
  if (world.ch === 5) companions(dt, g, playing);
  if (ghost.man) ghost.update(dt, time, cine ? cine.p.mode : scare > 0 ? 'scare' : g?.mode, gd < 12 || staged()); else ghost.update(still ? .0001 : dt, still ? stillAt : time, cine ? cine.p.mode : scare > 0 ? 'scare' : still ? 'wait' : g?.mode, { bare: cine ? cine.p.bare > .5 : scare > 0 || !!g?.bare, near: !still && (gd < 12 || staged()), stage: snap?.q?.st || 0 });
  if (scare > 0) { R.updateMatrixWorld(true); ghost.R.head.getWorldPosition(V2); V.multiplyScalar(.36 + Math.max(0, scare - 1.3) * 1.6).add(cam.position); R.position.add(V.sub(V2)); ghost.R.light.position.copy(cam.position).add(V2.set(.14, .2, 0)); ghost.R.light.intensity = 1.1; } else { const s = Math.sin(R.rotation.y), c = Math.cos(R.rotation.y); ghost.R.light.position.set(R.position.x + s * .8 + c * .4, R.position.y + 1.8, R.position.z + c * .8 - s * .4); }
  if (me.hide >= 0 && !cine && snap?.g?.m === 'listen' && snap.g.tg === net.id && R.visible) { // she bends to the slits and looks along them
    const h = spotOf(me.hide), sway = Math.sin(time * .9) * .1 + Math.sin(time * .37) * .05, lean = 1 - Math.exp(-(listenT += dt) * 2.2); R.updateMatrixWorld(true); ghost.R.head.getWorldPosition(V2); V.set(h.x + h.dx * (1.12 - .22 * lean) + h.dz * sway, cam.position.y + .015 + Math.sin(time * 1.3) * .012, h.z + h.dz * (1.12 - .22 * lean) - h.dx * sway); R.position.add(V.sub(V2).multiplyScalar(lean)); R.updateMatrixWorld(true);
    ghost.R.light.position.set(h.x + h.dx * .52 - h.dz * .2, cam.position.y + .16, h.z + h.dz * .52 + h.dx * .2); ghost.R.light.intensity = .3 * lean;
  } else listenT = 0;
  let rimK = 0; if (cine) { rimK = cine.pin(ghost, RIM); cine.lens(lensKit); $('cineAsk').classList.toggle('on', !!cine.p.prompt); }
  if (!R.visible && !cine) ghost.R.light.intensity = 0; cam.updateMatrixWorld(true);

  if (playing) tickHidden(dt); else { peek.show(null); document.body.classList.remove('hid'); }
  // -- torch and lamps
  dip = damp(dip, asking ? 1 : 0, 5, dt); hands.root.position.y = handY - dip * .2;
  const jam = playing && gd < 10 ? (1 - gd / 10) * Math.max(0, Math.sin(time * 19) * Math.sin(time * 7.3)) * .8 : 0, fl = (hands.root.visible = mode !== 'title' && !staged() && (!cut.on || cut.P.hands)) ? hands.update(dt, time, { do: me.do, aid: me.aid, prog: me.prog || 0, run: me.run ? 1 : 0, bob: me.bob, low: ['mobile', 'low'].includes(quality()), dyaw: me.dyaw || 0, dpitch: me.dpitch || 0, bobX: bobX * 20, bobY: bobY * 14, on: (!tale.on || (cut.on ? cut.P.light > 0 : tale.wake > .3)) && me.light && me.hide < 0 && (me.state === 'up' ? gloom() < .5 : cine?.p.lamp > .5), dread: fx.dread * 100, down: cine ? cine.t > .42 : me.aid || me.state !== 'up' || me.hide >= 0 || scare > 0, jam }) : 0; lamp.position.copy(hands.flamePos); V.copy(hands.aim); if (staged()) { lamp.position.set(TT.lamp[0], 1.5 + (TT.y || 0), TT.lamp[1]); V.set(1, -.06, -.13).normalize(); } lamp.target.position.copy(lamp.position).addScaledVector(V, 6); { let far = 5; for (let k = .4; k < 5; k += .3) if (isMass(tileAt(lamp.position.x + V.x * k, lamp.position.z + V.z * k))) { far = k; break; } if (g && gd < far) far = Math.max(.6, gd); reachD = damp(reachD, far, 6, dt); } // your eyes adapt when the beam lands on something close
  lamp.intensity = staged() ? 42 : 95 * fl * clamp(Math.pow(reachD / 5, 1.3), .1, 1); near.position.copy(lamp.position).addScaledVector(V, .25).setY(lamp.position.y + .12); near.intensity = 1.1 * fl; shadowTick++; if (tier().lampEvery && !(cine && !tier().vol) && shadowTick % tier().lampEvery === 0) lamp.shadow.needsUpdate = true; beamOn = fl;
  if (cine && cine.t > .42) { lamp.intensity = 0; near.color.copy(RIMC); near.position.copy(RIM.position); near.intensity = rimK * 1.7; } else if (myDrop.on && !cine) { V.copy(myDrop.dir).setY(.03); lamp.position.copy(lightOf(myDrop)).addScaledVector(V, .1); lamp.target.position.copy(lamp.position).addScaledVector(V, 6); lamp.intensity = 60 * myDrop.glow; near.position.copy(lamp.position).setY(lamp.position.y + .15); near.intensity = 1.1 * myDrop.glow; }
  if (cine?.p.bulb !== undefined && world.surgical) world.surgical.k = cine.p.bulb; darkT += dt; const dk = playing && snap?.dk > 0, buzz2 = darkT < .55 ? +(Math.sin(time * 70) * Math.sin(time * 23) > -.1) : dk ? (snap.dk < .5 ? +(Math.sin(time * 61) > .5) : 0) : 1;
  litLamps(g); const act = lit.q.pool + lit.n, lim = NEAR.length > act ? NEAR[act].d : 99; for (const l of world.lamps) { const d = l.d, n = l.x * 1.7 + l.z, dead = g && Math.hypot(l.x - g.x, l.z - g.z) < 5.5, buzz = l.bad ? (Math.sin(time * 3.1 + n) + Math.sin(time * 7.7 + n * 2) > 1.05 ? .15 : 1) : 1; l.f = damp(l.f ?? 1, (l.cut ? 0 : 1) * (dead ? .35 + .65 * (Math.random() > .4) : 1) * buzz * (l.tube || l === world.surgical && !cine ? buzz2 : 1), 30, dt); if (l.m && d < 45) { l.m.color.copy(l.on).multiplyScalar(2.2 * l.f); l.glow.material.opacity = .34 * l.f; } }
  for (let i = 0; i < pool.length; i++) { const p = pool[i], l = i < act ? NEAR[i] : null; if (!l) { p.intensity = 0; continue; } p.position.set(l.x, l.y, l.z); p.color.setHex(l.c); p.intensity = l.mate ? l.i * l.f * clamp((17 - l.d * 2) / 5, 0, 1) : l.i * (l.k ?? 1) * 1.35 * l.f * (1 - gloom() * .9) * clamp((lim - l.d) / 3, 0, 1); }
  { let i = 0; for (const b of beams) { b.intensity = 0; } for (const m of TWO) { const b = beams[i++]; if (!b?.visible || !m) continue; b.position.copy(m.at); b.target.position.set(m.at.x + m.dir[0] * 6, m.at.y + m.dir[1] * 6, m.at.z + m.dir[2] * 6); b.target.updateMatrixWorld(); b.intensity = 70 * m.on; } }

  if (world.dawn !== undefined) { const k = world.dawn, five = world.ch === 5; hemi.intensity = (five ? .95 : 1) + k * (five ? 1.2 : 2.6); scene.fog.density = (five ? .024 : .032) - k * .008; hemi.color.setHex(five ? 0x9aa89a : 0x6f7a80).lerp(DAWN, k); }
  // -- railway
  const { arms, eyes, train: car } = stage.userData.rail; for (const a of arms) a.rotation.z = damp(a.rotation.z, train.warn ? 0 : 1.42, 2.6, dt); const blink = Math.floor(time * 2.1) % 2; for (const e of eyes) e.m.color.setHex(train.warn && (e.k > 0) === !!blink ? 0xff2a12 : 0x1c0302); car.visible = train.k > -.12 && train.k < 1.02; car.position.x = 24 + train.dir * (train.k * 2 - 1) * 74; car.position.y = .12 + Math.sin(time * 23) * .008; thud = car.visible ? clamp(1 - Math.abs(me.z - 32) / 22, 0, 1) : 0;
  const cx = Math.abs(me.x - 9) < Math.abs(me.x - 33) ? 9 : 33; if (train.warn && playing && (bellT -= dt) < 0) { bellT = .42; bellK ^= 1; sound.crossing({ x: cx + 1.2, y: 2.8, z: 34.2 }, bellK); if (car.visible) sound.clack({ x: clamp(me.x, car.position.x - 22, car.position.x + 22), y: .3, z: 32 }); }

  // -- taxi
  if (taxiT >= 0) { taxiT += dt; const k = clamp(taxiT / 5, 0, 1), e = 1 - (1 - k) ** 3; taxi.position.set(lerp(66, TAXI.x, e), Math.abs(Math.sin(time * 26)) * .004, TAXI.z); taxi.userData.beam.intensity = 60; taxi.userData.inside.intensity = 5; } else { taxi.position.set(24, -40, 5); taxi.userData.beam.intensity = taxi.userData.inside.intensity = 0; }

  // the same lights drive mist, volume and dust
  let n = 0; const put3 = (p, c, i, dir, cos = -2) => { if (n < LIGHTS) { L.uLP.value[n].copy(p); L.uLC.value[n].set(c.r, c.g, c.b).multiplyScalar(i); L.uLD.value[n].set(dir ? dir[0] : 0, dir ? dir[1] : -1, dir ? dir[2] : 0, dir ? cos : -2); n++; } }; put3(lamp.position, lamp.color, lamp.intensity * .035, [V.x, V.y, V.z], .87); for (const m of mates.values()) put3(m.at, HOMEC, m.on * 3.15, m.dir, .87); if (taxiT >= 0) { V2.set(taxi.position.x - 2.3, .7, TAXI.z); put3(V2, lamp.color, 3.2, [-1, -.04, 0], .85); } for (const p of pool) if (p.visible) put3(p.position, p.color, p.intensity * .19); while (n < LIGHTS) L.uLC.value[n++].set(0, 0, 0);
  const wk = L.uWake.value; n = 0; const wake = (x, z, k) => { if (n < WAKE) { const w = wk[n++]; w.x = damp(w.x, x, 3.5, dt); w.y = damp(w.y, z, 3.5, dt); w.z = damp(w.z, k, 2, dt); } }; wake(me.x, me.z, playing ? .35 + Math.min(.65, me.speed * .3) : 0); wake(g?.x ?? 0, g?.z ?? 0, g ? .5 : 0); for (const m of mates.values()) wake(m.x, m.z, .35 + Math.min(.65, m.speed * .3)); while (n < WAKE) wk[n++].z = 0;
  L.uCam.value.copy(cam.position); parts.dust.material.uniforms.uHand.value.copy(lamp.position).addScaledVector(V, 2);

  // -- doors, swings, thrown candy
  if (world.live) world.live(dt, time, playing ? snap : null, playing ? me : null); if (playing && snap?.g?.m === 'trapped' && (poundT -= dt) <= 0) { poundT = .35 + Math.random() * .8; sound.pound({ x: snap.g.x, y: 1.2, z: snap.g.z }); }
  for (const d of world.doors) { if (d.main && playing && (snap?.lk || world.ch === 5 && snap && !snap.op)) { d.want = 0; d.open = damp(d.open, 0, 16, dt); d.a.position.x = -.5 - d.open * .97; d.b.position.x = .5 + d.open * .97; continue; } const nr = Math.hypot(d.x - me.x, d.z - me.z) < 1.9 || (g && Math.hypot(d.x - g.x, d.z - g.z) < 2.2) || mateNear(d); if (nr && !d.want) { d.want = 1; if (playing) { sound.door({ x: d.x, y: 1, z: d.z }); if (Math.hypot(d.x - me.x, d.z - me.z) < 1.95) scares.door(d); } } d.open = slide(d, dt); d.a.position.x = -.5 + (d.side ? d.side * (d.side < 0 ? .97 : 1.94) : -.97) * d.open; d.b.position.x = .5 + (d.side ? d.side * (d.side < 0 ? 1.94 : .97) : .97) * d.open; }
  world.park.swings.forEach((s, i) => { s.rotation.x = Math.sin(time * 2.05 + i * .4) * (i ? .035 : .15 + .1 * Math.sin(time * .13)); });
  for (const c of candies) { c.t += dt; const k = clamp((c.t - c.w) / .55, 0, 1); c.o.position.set(lerp(c.fx, c.x, k), floorY(c.x, c.z) + .02 + Math.sin(k * Math.PI) * .9 + (1 - k) * 1.1, lerp(c.fz, c.z, k)); c.o.rotation.set(1.5 * k + 6 * (1 - k), c.w * 40, 0); if (c.t > 9) scene.remove(c.o); } candies = candies.filter(c => c.t <= 9);

  // -- dread and the lens
  const dread = !playing || mode === 'end' || me.state === 'taken' ? 0 : me.state === 'down' ? .7 - .28 * clamp((me.bleed || 0) / RULES.bleedSeconds, 0, 1) + .05 * Math.sin(time * 5) : (me.target || 0) / 100; fx.spirit = damp(fx.spirit || 0, playing && mode !== 'end' && me.state === 'taken' && !cine ? 1 : 0, 4, dt); fx.dread = damp(fx.dread, dread, 3, dt); const vis = g && playing && gd < 12 && lineOfSight(me.x, me.z, g.x, g.z, env()), nr = g && playing ? clamp(1 - gd / 9, 0, 1) * (vis ? (g.mode === 'hunt' || g.bare ? 1 : .4) : .25) : 0; fx.near = damp(fx.near, scare > 0 ? .8 : asking ? (asking.st === 2 ? .45 : .15) : nr, 5, dt); const burst = g?.mode === 'hunt' && Math.sin(time * 3.1) * Math.sin(time * 1.9 + 2) > .55 ? nr * .35 : 0; fx.glitch = (opt.calm ? .15 : 1) * clamp(Math.max(burst, glitchT > 0 && scare <= 0 ? .35 : 0, scare > 0 ? .1 : 0), 0, 1); fx.trail = opt.calm ? 0 : clamp(d2 * .6 + (g?.mode === 'hunt' ? nr * .35 : 0), 0, .75); fx.blur = opt.calm ? 0 : 1;
  const eye = mode === 'end' ? .001 : scare > 0 ? 1.4 : playing && me.state === 'down' ? .5 + .45 * clamp((me.bleed || 0) / RULES.bleedSeconds, 0, 1) : 1; fx.eye = damp(fx.eye, eye, eye >= 1 ? scare > 0 ? 12 : 1.3 : 1.8, dt); if (fx.eye > .985) fx.eye = 1;
  if (cut.on) { const P = cut.P; fx.eye = P.eye; fx.blur = opt.calm ? 0 : P.blur; fx.trail = opt.calm ? 0 : P.trail; fx.dread = P.dread; fx.near = P.near; fx.glitch = opt.calm ? 0 : P.glitch; fx.flash = P.flash * (opt.calm ? .4 : 1); fx.drown = P.drown; fx.black = P.black; }
  if (cine) cine.grade(fx, dt);
  parts.sparks.visible = false; parts.burn.material.uniforms.uAge.value = burnAge; parts.burn.visible = burnAge < 3;

  if (playing) { let hl = null; for (const l of NEAR) if (!l.mate) { hl = l; break; } const hum = hl && hl.d < 5 ? (1 - hl.d / 5) * hl.f : 0; sound.update(dt, { x: cam.position.x, y: cam.position.y, z: cam.position.z, yaw: cam.rotation.y, dread: fx.dread, ghost: g, indoor: sound.indoorAt(me.x, me.z), hum, train: { on: car.visible, x: clamp(me.x, car.position.x - 22, car.position.x + 22) } }); if (mode === 'play') drawHud(dt); }
  else if (sound.ctx) sound.update(dt, { x: 24, y: 1, z: 58, yaw: 0, dread: 0, ghost: null, indoor: false, hum: .3, train: { on: car.visible, x: 24 } });
}
let ctxT = 0, ctx = null;
function drawHud(dt) {
  if (her) { if (her.wait > 0) { her.wait -= dt; if (her.wait <= 0) { $('herJp').textContent = LINES[her.i][1]; $('herEn').textContent = LINES[her.i][4]; $('her').classList.add('on'); } } else if ((her.t -= dt) <= 0) { $('her').classList.remove('on'); her = null; } }
  { const down = me.state === 'down' && !cine && !me.held, gone = me.state === 'taken' && !cine, cl = document.body.classList; cl.toggle('fallen', down); cl.toggle('gone', gone); $('curse').hidden = !down; if (down) { const c = $('curse').children; put(c[0], String(Math.max(0, me.bleed || 0))); put(c[1], me.rv > 0 ? 'Someone has your hand' : 'Cursed. Crawl to the others.'); c[2].style.setProperty('--k', (me.rv || 0) * 100 + '%'); }
    const w = gone && deadT <= 0 ? watched() : null; $('spirit').hidden = !w; if (w) { const c = $('spirit').children; put(c[0], `Spirit lantern, following ${w.name}`); put(c[1], [...mates.values()].filter(m => m.st !== 'taken').length > 1 ? (input.touch ? 'Next: follow someone else' : 'E: follow someone else') : ''); } }
  if (world.ch === 2) { const my = snap?.p.find(p => p.id === net.id), e = $('noise'); e.firstElementChild.style.transform = `scaleX(${clamp(me.nz = damp(me.nz || 0, my?.no || 0, 8, dt), .02, 1)})`; e.classList.toggle('loud', me.nz > .7); }
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').classList.remove('on'); if ((ctxT -= dt) <= 0) { ctxT = .08; ctx = context(); } const c = ctx, p = $('prompt'); p.hidden = !c; if (c) { put($('ptext'), pick(c.t)); $('pkey').hidden = !!c.idle; $('pbar').style.width = (c.p || 0) * 100 + '%'; } put($('bUse'), me.state === 'taken' ? 'Next' : pick(c?.b) || 'Use'); $('bUse').classList.toggle('hot', !!c && !c.idle); $('bLamp').classList.toggle('hot', me.light);
  $('stamina').style.opacity = me.stamina < .99 ? .8 : 0; const st = $('stamina').firstElementChild; st.style.width = me.stamina * 100 + '%'; st.style.background = me.winded ? '#c4573f' : ''; const h = 8 + 52 * (1 - fx.dread), [b, f] = $('candle').children; b.style.height = h + 'px'; f.style.bottom = h - 2 + 'px'; f.style.transform = `scale(${1 + Math.sin(time * 13) * .07},${1 + Math.sin(time * 9) * .1}) rotate(${Math.sin(time * 7) * (3 + fx.dread * 16)}deg)`;
  for (const m of marks) { m.t -= dt; const q = m.mine ? null : mates.get(m.id); if (m.mine) { m.el.style.left = '50%'; m.el.style.top = '78%'; } else { V.set(q?.x ?? m.x, 2.05, q?.z ?? m.z).project(cam); let x = V.x, y = V.y; if (V.z > 1) { x = -Math.sign(x) * .9; y = -.1; } m.el.style.left = clamp((x * .5 + .5) * 100, 9, 91) + '%'; m.el.style.top = clamp((.5 - y * .5) * 100, 14, 80) + '%'; } m.el.style.opacity = Math.min(1, m.t); if (m.t <= 0) m.el.remove(); } marks = marks.filter(m => m.t > 0);
}
boot().catch(cannotStart);
