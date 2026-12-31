import { chapter, goTo, following, alone } from './chapter.js'; // first, always
import * as THREE from 'three';
import { ranking } from './ranking.js';
import { makeTextures } from './textures.js';
import { makeMaterials, U } from './materials.js';
import { buildWorld } from './world.js';
import { newStage, freeStage } from './stage.js';
import { makeSky, makeMist, makeParticles, FOG, MOON_DIR, L, LIGHTS, WAKE } from './fx.js';
import { makeSpray, ripple, waterAt, BLOOD, SPARK, MUD } from './water.js';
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
import { Two, Lost, chapterMenu } from './two.js';
import { buildTwo, NOTHING } from './halls.js';
import { make as look2 } from './look2.js';
import * as PLAN from '../../shared/map.js';
import { INTRO } from '../../shared/tale.js';
import { makeKeepsake } from './keepsake.js';
import { STORY, relicPlaces } from '../../shared/story.js';
import { Wrung, RootPull, Dropped, clearLens, brush } from './kill.js';
import { speak, tr, language, missing } from './lang.js';
import { makeLantern, setFlame } from './lantern.js';
import { glowBlob } from './pictures.js';
import { Input, isTouch } from './input.js';
import { LocalSession, RemoteSession, Voice } from './net.js';
import { RULES } from '../../shared/sim.js';
import { PARTS } from '../../shared/story.js';
import kawaUrl from './voice/kawa.mp3?url';
import ushiroUrl from './voice/ushiro.mp3?url';
import dokoUrl from './voice/doko.mp3?url';
import matteUrl from './voice/matte.mp3?url';
import muiteUrl from './voice/muite.mp3?url';
import arigatoUrl from './voice/arigato.mp3?url';
import kazoeUrl from './voice/kazoe.mp3?url';
import { floorY, groundY, resolve, tileAt, isRoom, roofed, findPath, SPOTS, SHRINE, MOTHER, TEMPLES, STONE, EXIT, canStand, HIDES, lineOfSight } from '../../shared/map.js';

const $ = id => document.getElementById(id), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let mini = null;
let lead = null, two = null, menu2 = null; /** What is still lying about that the night cannot end without. */
const stillNeeded = () => two ? two.needed() : [...items.entries()].filter(([i]) => typeof i === 'string' || SPOTS[i].set < 4).map(([id, o]) => ({ id, x: o.position.x, y: o.position.y, z: o.position.z }));
const COLORS = ['#d9b04a', '#7f9fd6', '#93b87a', '#d67f6e'];
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('sk.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('ao.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const opt = { q: store.get('q', 'auto'), look: store.get('look', 1), vol: store.get('vol', .9), subs: store.get('subs', true), bright: store.get('bright', 1), jumps: store.get('jumps', true), map: store.get('map', true), calm: store.get('calm', matchMedia('(prefers-reduced-motion: reduce)').matches) };
/** What each graphics level pays for. lampEvery: frames between lantern-shadow redraws (0 = no lantern shadow). */
const TIERS = {
  high: { pr: 1.5, msaa: 4, vol: .5, steps: 16, lamp: 1024, lampEvery: 2, pool: 3, mist: 4, parts: 1, bounce: true, wood: 1 },
  medium: { pr: 1, msaa: 0, vol: .34, steps: 11, lamp: 512, lampEvery: 2, pool: 3, mist: 3, parts: .6, bounce: true, wood: .8 },
  mobile: { pr: 1, msaa: 0, vol: 0, lamp: 256, lampEvery: 3, pool: 2, mist: 2, parts: .38, bounce: true, wood: .5 },
  low: { pr: .8, msaa: 0, vol: 0, lamp: 256, lampEvery: 0, pool: 1, mist: 1, parts: .2, bounce: true, wood: .3 },
}, ORDER = ['high', 'medium', 'mobile', 'low'];
let auto = store.get('auto2', isTouch() || (navigator.hardwareConcurrency || 8) < 4 ? 'mobile' : 'medium'), resScale = store.get('res2', 1); if (!TIERS[auto]) auto = 'mobile';
const quality = () => opt.q === 'auto' ? auto : TIERS[opt.q] ? opt.q : 'mobile', tier = () => TIERS[quality()];

// ---------- engine ----------
let canvas = $('view'); const sound = new Sound();
let people = null, stage = null, hemi, bounceLight, renderer, scene, cam, post, world, T, M, ghost, hands, parts, mist, input, lamp, moon, pool = [], mates = new Map(), net = null, remote = null;
const items = new Map(), flares = new Map(); // what lies about, and what is burning
const me = { x: 28, z: 74, carry: -1, crouch: false, low: 0, flares: 0, rest: 0, y: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, stamina: 1, winded: false, lantern: true, bob: 0, speed: 0, dread: 0, state: 'up', step: 0, roll: 0, fall: 0, hide: -1, hideT: 0, air: 1 };
const fx = { dread: 0, near: 0, glitch: 0, blur: 1, trail: 0, flash: 0, eye: 1 };
let mode = 'boot', snap = null, buf = [], shake = 0, scare = 0, burnAge = 99, time = 0, sendIn = 0, sayT = 0, marks = [], frames = [], spect = 0, endT = 0, glitchT = 0, lastMoonX = 1e9, shadowTick = 0, doorSound = 0;

let legs, spray, bodyYaw = 0, herX = 0, herZ = 0; // your own lower half, and the water it kicks up
let cine = null, lensKit = null, myDrop = null, deadT = 0, ownEnd = false; const kills = new Map(), RIMC = new THREE.Color(0xc9552a), HOMEC = new THREE.Color(0xffb271); // cine: what is being done to you; kills: what you can see being done to others
const scares = new Scares({ me, sound, calm: () => opt.calm, stand: (x, z) => canStand(tileAt(x, z)), sees: (x, z) => lineOfSight(me.x, me.z, x, z), water: null, face: t => { scare = t; glitchT = .4; shake = opt.calm ? 0 : .8; ghost.strike(); }, kinds: ['rush', 'behind', 'dark', 'blink'], whisper: p => sound.ragged({ ...p, y: 1.6 }) });

/** Some devices refuse the first request for 3D (busy GPU, low memory, power saving). Ask again, more gently. */
async function openRenderer() {
  let last; for (const [i, powerPreference] of ['high-performance', 'default', 'low-power', 'default'].entries()) {
    if (i) { await new Promise(r => setTimeout(r, 350 * i)); const c = canvas.cloneNode(); canvas.replaceWith(c); canvas = c; } // a refused canvas cannot be reused
    try { const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference, failIfMajorPerformanceCaveat: false }); if (i) auto = 'mobile'; return r; } catch (e) { last = e; }
  }
  throw Object.assign(last, { no3d: true });
}
function cannotStart(e) {
  console.error(e); $('load').hidden = $('entry').hidden = true; $('fail').hidden = false; $('failWhy').textContent = e.no3d ? 'This browser has 3D graphics (WebGL 2) switched off or missing, so the game cannot draw.' : 'Something went wrong while the village was being built.'; $('failHelp').hidden = !e.no3d; $('failUrl').textContent = location.href; $('failDetail').textContent = e.message;
  $('retry').onclick = () => location.reload(); $('failCopy').onclick = async () => { try { await navigator.clipboard.writeText(location.href); $('failCopy').textContent = 'Copied'; } catch { getSelection().selectAllChildren($('failUrl')); } };
}
let A = null, built = false, wish = 1, begun = null, crowd = 0; // begun: a match that started before the scenery was ready for it
const breathe = (ms = 0) => new Promise(r => setTimeout(r, ms));
const tell = (k, t) => { $('loadBar').style.width = $('veilBar').style.width = Math.round(k * 100) + '%'; if (t) $('loadText').textContent = $('veilText').textContent = t; };
/** The menu first, in the time it takes to draw it. The street, the woman and the shaders are made behind it. */
async function boot() {
  speak();   renderer = await openRenderer(); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer.setAnimationLoop(null); input?.setActive(false); document.body.classList.remove('play'); $('hud').hidden = $('touch').hidden = true; show('title'); cannotStart(new Error('The graphics chip dropped the game. Try again to restart it.')); }); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  mini = new MiniMap(PLAN, { marks: () => two ? two.marks() : [...PLAN.TEMPLES.map((t, k) => ({ ...t, k: 'h' + k })), { ...PLAN.SHRINE, k: 'bell' }, { ...PLAN.STONE, k: 'god' }, { ...PLAN.EXIT, k: 'exit' }] }); mini.show(opt.map);
  input = new Input(canvas, { use: () => me.state === 'taken' ? spect++ : net?.act('use'), flare: () => throwIt('flare'), stone: () => throwIt('stone'), crouch: toggleCrouch, lamp: toggleLamp, ping: k => net?.act('ping', k), pause: () => mode === 'play' && pause(), talk, mode: touchUI });
  input.sens = opt.look; sound.vol = opt.vol; ui(); menu2 = chapterMenu(); touchUI(input.touch); $('entry').hidden = false; mode = 'title'; tell(.03, 'Lighting the lantern'); findServer(); performance.mark('menu'); await breathe();
  const figures = import('./figures.js'), light = ['mobile', 'low'].includes(quality()), sculpt = figures.then(A => A.loadHands([light ? '2/1' : '1/1', '0/1'])); let k = .05; T = makeTextures(['high', 'medium'].includes(quality()) ? 512 : 256); const pictures = T.need(1, d => tell(k += d * .35)); M = makeMaterials(T); U.uNoise.value = T.noise;
  scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(FOG, .041); scene.matrixWorldAutoUpdate = true;
  cam = new THREE.PerspectiveCamera(72, 1, .06, 60); cam.rotation.order = 'YXZ'; scene.add(cam);
  await breathe();
  const sky = makeSky(); scene.add(sky);
  { const s = new THREE.Scene(), k = makeSky(); s.add(k); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, .02).texture; scene.environmentIntensity = 1.15; pm.dispose(); }
  // moonlight through cloud: it fills, and throws no shadow. The only light on this mountain with a shadow is the lantern in your own hand
  moon = new THREE.DirectionalLight(0xa9d0cc, 1.6); moon.position.copy(MOON_DIR).multiplyScalar(40); scene.add(moon); scene.add(hemi = new THREE.HemisphereLight(0x5c8480, 0x243020, 3.1)); bounceLight = new THREE.DirectionalLight(0x3b5570, .22); bounceLight.position.copy(MOON_DIR).multiplyScalar(-1).setY(.5); scene.add(bounceLight);
  lamp = new THREE.PointLight(0xffb271, 0, 24, 1.35); lamp.castShadow = true; lamp.shadow.camera.near = .09; lamp.shadow.camera.far = 11; lamp.shadow.bias = -.004; lamp.shadow.normalBias = .03; lamp.shadow.radius = 3; scene.add(lamp);
  for (let i = 0; i < 5; i++) { const p = new THREE.PointLight(0xff9446, 0, 11, 1.8); pool.push(p); scene.add(p); }
  A = await figures; tell(k += .05, 'Climbing to the village'); await breathe(); setWorld();
  tell(k += .12, 'Someone is walking backwards'); await breathe(); await sculpt; ghost = A.makeKiller(T, quality()); scene.add(ghost.root, ghost.R.light); people = chapter === 2 ? NOTHING : A.makePeople(T, scene, quality()); world.grip = people.grip; world.people = people; // his light stays in the scene at zero, because adding or removing a light recompiles every shader
  await sculpt; hands = A.makeHands(T, light); cam.add(hands.root); hands.root.visible = false; legs = A.makeLegs(T); legs.root.visible = false; scene.add(legs.root); spray = makeSpray(scene); lensKit = { root: new THREE.Group() }; flareKit(); myDrop = makeDrop(); peek = makePeek(scene);
  lead = new Lead(scene, mini, say); menu2 = menu2 || null; post = new Post(renderer); applyQuality(); addEventListener('resize', resize); window.visualViewport?.addEventListener('resize', resize);
  tell(k += .1, 'Lighting the fire'); await breathe(); const k0 = k, compiled = shaders(q => tell(Math.max(k, k0 + q * .33))); await pictures; await compiled; warmUp(); performance.mark('scene');
  $('load').hidden = true; document.body.classList.remove('boot'); if (mode === 'title') showFigure(); lastT = performance.now(); built = true; renderer.setAnimationLoop(frame); ready(); if (!__STANDALONE__ && import.meta.env.PROD) navigator.serviceWorker?.register('/sw.js').catch(() => {});
  if (import.meta.env.DEV || location.search.includes('debug')) window.__sk = { get two() { return two; }, get people() { return people; }, language, get miss() { return [...missing]; }, tale, cut, start, opt, look: lookAround, get sight() { return sight; }, get input() { return input; }, hands: () => hands, relic: () => relicO, me, T, fx, scene, cam, lamp, moon, get world() { return world; }, ghost, get net() { return net; }, get snap() { return snap; }, get mode() { return mode; }, set: o => { opt.q = o; applyQuality(); }, renderer, frame, frames, post, mates, scares, sound, kills, get cine() { return cine; }, get built() { return built; }, items, flares, legs: () => legs, hands: () => hands, pack: () => A, get lit() { return lit; }, recover, get myDrop() { return myDrop; }, scareNow: () => { scare = 1.5; } };
}
/** Ask for every shader at once and let the driver build them side by side, instead of stopping at each one. */
async function shaders(tick) {
  cut.ready(scene);
  renderer.setRenderTarget(post.rtS); renderer.compile(scene, cam); post.compile(); const P = renderer.info.programs;
  for (let i = 0; i < 4000; i++) { let n = 0; for (const p of P) if (p.isReady()) n++; tick?.(n / P.length); if (n >= P.length) return; await breathe(16); }
}
/** The scenery stands. Start whatever was waiting for it. */
function ready() { $('veil').hidden = true; const s = begun; begun = null; if (s && net) return startPlay(s); if (alone && !net && !ready.went) { ready.went = 1; addEventListener('pointerdown', () => sound.start(), { once: true }); $('solo').click(); } }
/** Where the title screen looks: camera, turn (tall screens, wide screens), and where he stands. */
const TT = { x: 28.9, z: 25.4, y: 1.35, p: [-.36, -.10], w: [.10, -.03], her: [30.0, 22.7, -.32], near: [28, 26] };
function setTwo() {
  stage = newStage(scene); world = buildTwo(stage, M, T, look2); const a = world.look.air; Object.assign(TT, world.look.title); scene.fog.color.setHex(a.fog); scene.fog.density = a.dens; hemi.color.setHex(a.hemi[0]); hemi.groundColor.setHex(a.hemi[1]); hemi.intensity = a.hemi[2]; moon.intensity = a.moon; scene.environmentIntensity = a.env; bounceLight.intensity *= .3;
  sight = new Sight({ W: PLAN.W, H: PLAN.H, cell: 2, top: (x, z) => PLAN.tile(x, z) === '#' ? 9 : null, inside: () => false }); setTimeout(() => sight.take(stage), 0); mist = makeMist(stage, 2); parts = makeParticles(stage); me.x = TT.near[0]; me.z = TT.near[1];
  two = new Two({ scene, cam, me, mates, items, sound, M, world: () => world, net: () => net, snap: () => snap, say, jolt: k => { shake = Math.max(shake, k * (opt.calm ? .3 : 1)); }, took: m => m && scares.took(), relic: () => relicO, free: () => !cine && scare <= 0 });
}
function setWorld() {
  if (chapter === 2) return setTwo();
  stage = newStage(scene); world = buildWorld(stage, M, T); world.ch = 1; sight = new Sight({ W: PLAN.W, H: PLAN.H, cell: 2, top: (x, z) => { const t = PLAN.tile(x, z); return t === 'H' ? groundY(x * 2 + 1, z * 2 + 1) + 2.2 : null; }, inside: () => false /* half these roofs have fallen in */ }); setTimeout(() => sight.take(stage), 0); mist = makeMist(stage, 4); parts = makeParticles(stage); if (mode === 'title' || mode === 'boot') { me.x = TT.near[0]; me.z = TT.near[1]; }
}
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
  if (lamp.shadow.mapSize.x !== q.lamp) { lamp.shadow.mapSize.set(q.lamp, q.lamp); lamp.shadow.map?.dispose(); lamp.shadow.map = null; } lamp.shadow.autoUpdate = false; lamp.shadow.needsUpdate = true; for (const o of [...world.trees, ...world.reeds]) o.count = Math.ceil(o.userData.all * q.wood); resize(); { const a = ghost?.quality(quality()), b = people?.quality(quality()); if (a || b) relight(); }
}
/** Draw everything once, seen or not, so nothing has to be sent to the graphics chip in the middle of a walk. */
function warmUp() {
  const off = [], hid = []; hands.root.visible = true; scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; off.push(o); } if (!o.visible && !o.isLight) { o.visible = true; hid.push(o); } });
  lamp.shadow.needsUpdate = true; lamp.position.set(28, 3, 25); lamp.updateMatrixWorld(); const was = ghost.root.position.clone(); ghost.root.position.set(28.4, 1.6, 23); ghost.root.updateMatrixWorld(true); post.render(scene, cam, { ...fx, eye: .001 }, .016); for (const o of off) o.frustumCulled = true; for (const o of hid) o.visible = false; hands.root.visible = false; ghost.root.position.copy(was); post.fresh = true;
}
const baseFov = () => innerWidth < innerHeight ? 80 : 68;
function resize() { if (!post) return; const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, tier().pr) * resScale; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * pr), Math.round(h * pr), false); post.size(renderer.domElement.width, renderer.domElement.height); cam.aspect = w / h; if (!cine) cam.fov = baseFov(); cam.updateProjectionMatrix(); parts.px.value = renderer.domElement.height / 1000; const nar = clamp((1.25 - w / h) / .8, 0, 1); hands.root.position.set(-.13 * nar, .03 * nar, -.08 * nar); post.final.uniforms.uExp.value = 1.95 * opt.bright; }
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
  begin(s) { if (!net) return; rank.begin(net, s); if (built) return startPlay(s); begun = s; $('veil').hidden = false; }, snap(s) { if (!net) return; /* still in the air when you left */ if (built) onSnap(s); else if (begun) begun = s; }, event(e) { rank.event(net, e); if (built && net) onEvent(e); }, lobby(l) { drawLobby(l); },
  gone(id) { dropMate(id); }, idle() { toTitle(); note('You stood still for a while, so the others went on without you.'); }, link(ok, r) { if (ok) { say('Connection restored.'); if (r.playing) startPlay(r.playing); else if (mode === 'play' || mode === 'end') toRoom(); } else if (r) { toTitle(); note(r.error || 'The room is gone.', true); } else say('Connection lost. Trying again.', 8); },
};
function startPlay(s) {
  if (!built) { begun = s; $('veil').hidden = false; return; } gather(!net.solo); if (lit.n !== crowd) { lightJob++; setLights(tier(), crowd); }
  const p = s.p.find(q => q.id === net.id); Object.assign(me, { x: p.x, z: p.z, y: floorY(p.x, p.z), yaw: 0, pitch: 0, crouch: false, low: 0, vx: 0, vz: 0, stamina: 1, winded: false, lantern: true, dread: 0, state: 'up', fall: 0, speed: 0 });
  for (const id of [...mates.keys()]) dropMate(id); for (const [i, o] of items) { scene.remove(o); items.delete(i); } for (const id of [...flares.keys()]) dropFlare(id); thrown.length = 0; world.sign.say(0); resetPlace();
  lead?.reset(); buf = []; snap = null; scare = 0; fx.dread = fx.flash = fx.trail = 0; fx.eye = 0; world.doors.forEach(d => { d.open = d.want = 0; }); ghost.root.visible = false; endT = 0; marks = []; $('marks').textContent = '';
  scares.reset(); me.hide = -1; forgetDeaths(); hands.root.visible = true; hands.color(p.s); legs.color(p.s); places = relicPlaces(); relicI = -1; dropRelic(); outT = 9; me.do = null; me.aid = 0; world.lamps.forEach(HOME_LAMP); world.doors.forEach(d => { d.v = 0; d.slow = false; }); tale.begin(world.ch || 1, s.in); onSnap(s); mode = 'play'; { const p = s.p.find(q => q.id === net.id); Object.assign(start, { x: me.x, z: me.z, g: floorY(me.x, me.z), slot: p?.s || 0 }); if (tale.on) cut.begin(world.ch || 1, start, tale.left); } show(null); $('hud').hidden = false; document.body.classList.add('play'); touchUI(input.touch); input.setActive(true); sound.start(); sound.bell(.5); store.set('name', $('name').value);
  opener = () => two ? two.open() : say('Four wooden slips lie about the village. Take each one to the hall whose name is on it, and Kannon will turn round.', 9);
  if (!tale.on) opener();
}
function onSnap(s) {
  showRelic(s.rl ?? -1);
  s.at = performance.now(); buf.push(s); if (buf.length > 12) buf.shift(); snap = s; const my = s.p.find(p => p.id === net.id); if (my) { if (my.st === 'up' && (me.state !== 'up' || cine)) recover(); /* even if the message itself was lost */ me.state = my.st; me.target = my.d; me.bleed = my.b; me.air = my.a; me.gasping = my.gs; if (my.h < 0 && me.hide >= 0 && me.hideT > 1) me.hide = -1; me.rv = my.rv; me.held = my.k; me.flares = my.f; me.rest = my.sn; me.carry = my.c; }
  placeState(s);
  for (const i of s.it) if (!items.has(i)) { const o = world.item(i); scene.add(o); items.set(i, o); } for (const [i, o] of items) if (typeof i === 'number' && !s.it.includes(i)) { scene.remove(o); items.delete(i); }
  for (const f of s.fl) if (!flares.has(f[0])) lightFlare(f[0], f[1], f[2], f[3]); for (const id of flares.keys()) if (!s.fl.some(f => f[0] === id)) dropFlare(id);
  for (const p of s.p) if (p.id !== net.id) { if (!mates.has(p.id)) addMate(p); if (p.st === 'up') standUp(p.id); } hud();
}
function addMate(p) { const a = friend(p.s); a.root.position.set(p.x, floorY(p.x, p.z), p.z); a.root.visible = true; scene.add(a.root); a.drop.put(); mates.set(p.id, { a, at: new THREE.Vector3(p.x, 1, p.z), on: 0, lamp: { mate: true, x: 0, y: 0, z: 0, c: 0xffb271, i: 3.4, f: 1, d: 0 }, dir: [0, 0, -1], name: p.n, slot: p.s, x: p.x, z: p.z, yaw: p.yaw, pitch: 0, step: 0, speed: 0, drop: a.drop, act: {} }); }
function dropMate(id) { const m = mates.get(id); if (!m) return; scene.remove(m.a.root); m.drop.put(); kills.delete(id); mates.delete(id); }
const nameOf = id => id === net.id ? 'You' : mates.get(id)?.name || 'Someone';
const place = id => { const m = mates.get(id); return id === net.id || !m ? null : { x: m.x, y: 1.2, z: m.z }; };

const HAND = ['Awakening', 'Discipline', 'Enlightenment', 'Nirvana'];
function onEvent(e) {
  const mine = e.id === net.id, who = nameOf(e.id), at = e.x === undefined ? null : { x: e.x, y: floorY(e.x, e.z) + 1.3, z: e.z }, far = at ? Math.hypot(e.x - me.x, e.z - me.z) : 99;
  if (e.type === 'pickup' || e.type === 'relic') gest(e.id, 'take'); else if (e.type === 'flare' || e.type === 'stone' || e.type === 'candy') gest(e.id, e.type);
  if (two?.event(e, mine, who, at)) return;
  switch (e.type) {
    case 'intro_vote': tale.wait.textContent = `${e.n} of ${e.of} want to skip`; break;
    case 'intro_start': break;
    case 'intro_skip': cut.skipped = true; // one blink, then the same as when it ends by itself
    case 'intro_complete': tale.end(); me.pitch = 0; opener?.(); break;
    case 'beat': storyBeat(e); break;
    case 'relic': { const q = STORY[world.ch || 1].relic; (sound.relic || sound.coin).call(sound, e.id === net.id ? null : { x: e.x, y: 1, z: e.z }); tale.say(e.id === net.id ? q.name : `${nameOf(e.id)} found something: ${q.name}`, q.text, 9); break; }
    case 'correct': if (me.hide < 0) { me.x = e.x; me.z = e.z; } break;
    case 'hide': sound.hideDoor(mine ? null : at, spotOf(e.i).kind); if (mine) goIn(e); break;
    case 'unhide': { const k = HIDES.find(h => Math.hypot(h.x - e.hx, h.z - e.hz) < .1)?.kind; if (e.how === 'pulled') { sound.rip(mine ? null : at, k); if (mine) { shake = 1; if (!opt.calm) glitchT = .25; } } else sound.hideDoor(mine ? null : at, k, true); if (mine) comeOut(e); break; }
    case 'gasp': sound.gasp(mine ? null : at); break;
    case 'search': if (mine && !e.sure) say('She is looking for you.', 2.5); break;
    case 'listen': nailT = .5; if (mine) sound.thump(1); break;
    case 'tell': say(e.msg, 4.5); break;
    case 'first': sound.suzu({ x: e.x, y: 1.5, z: e.z }, 1.2); say('A pilgrim\'s bell, a long way off. Then again, nearer. Whoever it is, they are walking backwards.', 5); break;
    case 'pickup': if (mine) scares.took(); if (e.kind === 'part') { sound.relic(mine ? null : at); say(mine ? `You have ${PARTS[e.k]}. ${WHERE[e.k]}` : `${who} has ${PARTS[e.k]}.`, 5); } else { sound.hideDoor(mine ? null : at, 'closet'); if (mine) say('A flare. It still looks dry.'); } break;
    case 'drop': sound.rustle(at); if (!mine) say(`${who} put down ${PARTS[e.k]}.`, 4); break;
    case 'fit': sound.relic(mine ? null : at); sound.grind({ x: TEMPLES[e.k].x, y: 1, z: TEMPLES[e.k].z }); if (far < 7) shake = Math.max(shake, opt.calm ? .1 : .35); say(e.n >= RULES.parts ? 'All four are looking out of their doors. Ring the bell beside her mother.' : `Stone grinds. Kannon turns round to look at you. ${e.n} of ${RULES.parts}.`, 5.5); break;
    case 'crank': sound.bell(1, { x: 30.5, y: 2, z: 17.2 }); break;
    case 'open': tenT = 0; seenT = 0; { const way = findPath(SHRINE.x + 2, SHRINE.z + 3, EXIT.x, EXIT.z); if (way) world.fire.line(way, (x, z) => floorY(x, z)); } people.say(4); people.turnHead(1); say('She is behind you now. Walk down to the river. Do not run, and do not look back.', 7); setTimeout(() => net && mode !== 'title' && playLine(kawaUrl, { x: MOTHER.x, y: 1.4, z: MOTHER.z }, 3), 900); break;
    case 'mama': { const l = [[dokoUrl, 'お母さん、どこ。|Mother, where are you?'], [matteUrl, '待って。|Wait for me.'], [muiteUrl, 'こっちを、向いて。|Look at me.']][mamaN++ % 3]; playLine(l[0], { x: e.x, y: floorY(e.x, e.z) + 1.5, z: e.z }, 2.4); say(l[1], 3); break; }
    case 'quiet': hushT = -e.s; hushed(1); people.pass(me.x, me.z, me.yaw); for (let i = 0; i < 6; i++) setTimeout(() => net && mode !== 'title' && sound.suzu({ x: me.x + (Math.random() - .5) * 16, y: 1, z: me.z + (Math.random() - .5) * 16 }, .5), i * 260); say(roofed(tileAt(me.x, me.z)) || me.hide >= 0 ? 'The dead are going by. They do not come in here.' : 'The dead are going by. Walk backwards, as they do.', 3.5); if (Math.random() < .6) setTimeout(() => net && playLine(ushiroUrl, null, .9), 250); break;
    case 'still': hushT = 0; hushed(2); break;
    case 'sing': hushT = 99; hushed(0); sound.dawn(); break;
    case 'ring': if (Math.hypot(STONE.x - me.x, STONE.z - me.z) < 30) say('A light has come on by the wayside god.', 3.5); break;
    case 'call': sound.suzu(mine ? null : at, .4); if (e.k >= 0) { const way = findPath(STONE.x, STONE.z, e.tx, e.tz); if (way) world.fire.go([{ x: STONE.x, z: STONE.z }, ...way, { x: e.tx, z: e.tz }], (x, z) => floorY(x, z)); setTimeout(() => net && mode !== 'title' && tale.say('A small fire', `It is going to ${PARTS[e.k]}, ${e.w}. Follow it.`, 7), 500); } break;
    case 'hush': break;
    case 'loop': if (mine) { me.x = e.x; me.z = e.z; me.y = floorY(e.x, e.z); me.yaw = e.yaw; me.pitch = 0; me.vx = me.vz = 0; fx.eye = .001; glitchT = .5; post.fresh = true; sound.sting(.5); say(e.n === 1 ? 'The road goes out at one side of the village and comes in at another.' : 'You have been round once already.', 5); world.sign.say(Math.min(3, e.n)); } break;
    case 'cans': sound.crunch(mine ? null : { x: e.x, y: floorY(e.x, e.z) + .2, z: e.z }); if (mine) say('Dead branches. Crouch to cross them without a sound.', 3.5); break;
    case 'heard': if (far < 26) sound.grunt({ x: e.x, y: at.y, z: e.z }, .8); break;
    case 'hunt': sound.roar(at, mine ? 1 : .7); if (mine) { sound.sting(.8); shake = 1; say('She has seen you. She is coming, back first.', 3); setTimeout(() => net && mode === 'play' && playLine(Math.random() < .5 ? dokoUrl : matteUrl, { x: e.x, y: 1.5, z: e.z }, 2), 700); } break;
    case 'lostTrail': if (mine) say('She has lost you, for now.'); break;
    case 'lured': break;
    case 'panic': sound.gasp(mine ? null : at); if (mine) { say('Your nerve goes, and you cry out.', 3); shake = .4; } break;
    case 'windup': sound.windup(at); break;
    case 'swing': sound.swing(at); break;
    case 'miss': { const y = floorY(e.x, e.z); sound.chop(at, false); spray.throw(e.x, y + .06, e.z, .9, 0, 0, tier().parts, SPARK, 1.7); spray.throw(e.x, y + .03, e.z, .7, 0, 0, tier().parts, MUD, 1.2); if (far < 9) shake = Math.max(shake, .8 * (1 - far / 9) * (opt.calm ? .3 : 1)); break; }
    case 'flare': sound.flareUp(mine ? null : { x: e.fx, y: 1.4, z: e.fz }); toss('flare', e); break;
    case 'stone': sound.swish(mine ? null : { x: e.fx, y: 1.4, z: e.fz }); toss('stone', e); break;
    case 'player_downed': case 'player_killed': if (mine) lastWhy = e.why; seized(e); break;
    case 'player_revived': if (mine) recover(); else standUp(e.id); sound.bell(.3); say(mine ? `${nameOf(e.by)} pulls you to your feet.` : e.by === net.id ? `You pull ${who} up.` : `${who} is up again.`); break;
    case 'taken': if (!mine) { say(e.why === 'bled' ? `Nobody reached ${who} in time.` : `${who} is gone.`, 5); } else if (e.why === 'bled') { ownEnd = true; sound.sting(.7); showDeath('bled'); } break;
    case 'lantern': if (!mine) sound.flame(at, e.on); break;
    case 'ping': { const label = { here: 'Over here', run: 'Run', quiet: 'Quiet' }[e.kind]; sound.ping(e.kind, mine ? null : at); const el = document.createElement('span'); el.textContent = mine ? label : `${who}: ${label}`; $('marks').append(el); marks.push({ el, id: e.id, x: e.x, z: e.z, t: 3.4, mine }); break; }
    case 'won': if (ending === null || true) playLine(arigatoUrl, { x: me.x, y: .5, z: me.z + 5 }, 2.2); case 'lost': endT = e.type === 'won' ? 1.6 : ownEnd ? .05 : 3.4; ending = e; break;
  }
}
let ending = null; const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** Whatever happened tonight, the office has no record of it. */
function showEnd() {
  $('curse').hidden = $('spirit').hidden = true; document.body.classList.remove('fallen', 'gone'); fx.spirit = 0; const w = ending.type === 'won', e = ending; mode = 'end'; input.setActive(false); document.body.classList.remove('play'); $('hud').hidden = true; $('touch').hidden = true; document.body.classList.add('over');
  void w; tale.hush(); tale.debrief(e, two ? two.tally(e) : [['Halls put right', `${e.pages} of ${RULES.parts}`], ['Asked the way', String(e.calls || 0)], ...(e.loops ? [['Went round', e.loops > 1 ? `${e.loops} times` : 'Once']] : [])]);
  menu2?.won(w && net.solo); const host = net.solo || net.lobby?.host === net.id; $('again').hidden = !host; $('endWait').hidden = host; show('end');
}
function toggleLamp() { if (me.state !== 'up' || me.hide >= 0 || mode !== 'play') return; me.lantern = !me.lantern; sound.flame(null, me.lantern, true); $('bLamp').classList.toggle('hot', me.lantern); }
function toggleCrouch() { if (me.state !== 'up' || me.hide >= 0 || mode !== 'play') return; me.crouch = !me.crouch; sound.rustle(null, true); $('bCrouch').classList.toggle('hot', me.crouch); }
function throwIt(k) { if (mode !== 'play' || me.state !== 'up' || me.hide >= 0 || cine) return; if (k === 'stone' && me.rest > 0) return; net?.act(k); }

// ---------- things in the air, and flares on the ground ----------
let flareGeo, flareMat, stoneGeo, stoneMat; const thrown = [], FL = [];
function flareKit() { flareGeo = new THREE.CylinderGeometry(.021, .021, .24, 10).rotateZ(Math.PI / 2); flareMat = new THREE.MeshStandardMaterial({ color: 0x8f1c12, roughness: .6, emissive: 0x661008 }); stoneGeo = new THREE.IcosahedronGeometry(.05, 1); stoneMat = new THREE.MeshStandardMaterial({ color: 0x6a6a66, roughness: .9 }); for (let i = 0; i < 6; i++) { const g = new THREE.Group(), tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBlob(), color: 0xff4a26, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowBlob(), color: 0xffd0a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(new THREE.Mesh(flareGeo, flareMat), tip, core); tip.position.set(.14, .05, 0); core.position.copy(tip.position); g.visible = false; scene.add(g); FL.push({ g, tip, core, id: 0, spit: 0, l: { x: 0, y: 0, z: 0, c: 0xff4526, i: 0, k: 1, f: 1, d: 0, flare: true } }); } }
function toss(kind, e) { const o = new THREE.Mesh(kind === 'flare' ? flareGeo : stoneGeo, kind === 'flare' ? flareMat : stoneMat); scene.add(o); thrown.push({ o, kind, t: 0, x0: e.fx, z0: e.fz, y0: floorY(e.fx, e.fz) + 1.4, x: e.x, z: e.z, y: floorY(e.x, e.z) + .04, T: .5 }); }
function lightFlare(id, x, z, t) { const f = FL.find(q => !q.id) || FL[0]; if (f.id) flares.delete(f.id); f.id = id; f.t = t; f.born = time; f.g.position.set(x, floorY(x, z) + .04, z); f.g.rotation.y = id * 2.1; f.l.x = x; f.l.y = f.g.position.y + .45; f.l.z = z; flares.set(id, f); }
function dropFlare(id) { const f = flares.get(id); if (!f) return; f.id = 0; f.g.visible = false; flares.delete(id); }
function tickThrown(dt) {
  for (let i = thrown.length - 1; i >= 0; i--) { const q = thrown[i]; q.t += dt; const k = Math.min(1, q.t / q.T); q.o.position.set(lerp(q.x0, q.x, k), lerp(q.y0, q.y, k) + Math.sin(k * Math.PI) * 1.1, lerp(q.z0, q.z, k)); q.o.rotation.set(q.t * 14, q.t * 9, 0); if (k >= 1) { scene.remove(q.o); thrown.splice(i, 1); if (q.kind === 'stone') { V.set(q.x, q.y, q.z); sound.stone(V); spray.throw(q.x, q.y, q.z, .3, 0, 0, tier().parts, tileAt(q.x, q.z) === '~' ? 0 : MUD); if (tileAt(q.x, q.z) === '~') ripple(q.x, q.z, .8); } } }
  for (const f of flares.values()) { const a = time - f.born, on = a > .45 ? 1 : 0; f.g.visible = !!on; const left = snap?.fl.find(q => q[0] === f.id)?.[3] ?? 0, k = on * Math.min(1, left / 2) * (.82 + .18 * Math.sin(time * 41 + f.id) * Math.sin(time * 23)); f.l.i = 11 * k; f.l.k = on; f.tip.scale.setScalar(1.5 * k + .01); f.core.scale.setScalar(.4 * k + .01); if (on && (f.spit -= dt) < 0) { f.spit = .09 + Math.random() * .1; spray.throw(f.g.position.x, f.g.position.y + .06, f.g.position.z, .02, 0, 0, .3, SPARK, .8); if (Math.random() < .5) { V.set(f.l.x, f.l.y, f.l.z); sound.fizz(V); } } }
}
// ---------- the shrine, the silence and what is in your hands ----------
let glowT = 9, tenT = 99, hushT = 99, hushK = 0, dark = 0, held = null, heldK = -1, stirT = 0; const WHERE = ['Its hall is in the south-west.', 'Its hall is in the south-east.', 'Its hall is in the north-east.', 'Its hall is in the north-west.']; let mamaN = 0, seenT = 0, countT = 3, pushK = 0;
function resetPlace() { if (two) return two.reset(); glowT = 9; tenT = hushT = 99; hushed(0); dark = 0; U.uHush.value = 0; people.set('0000', true); people.turnHead(0); world.fire.stop(); world.grip.root.visible = false; mamaN = 0; seenT = 0; hold(-1); for (const m of mates.values()) load(m, -1); }
/** 0: nobody else is on the road. 1: they are coming. 2: they are here, and see how you walk. */
function hushed(k) { hushK = k; sound.quiet = k > 0; const c = $('count'), under = roofed(tileAt(me.x, me.z)) || me.hide >= 0; c.textContent = '逆'; c.className = k ? 'on' + (k === 2 ? under ? ' last' : ' out' : '') : ''; c.style.setProperty('--n', k === 2 ? .85 : 0); }
/** What the rules say about the place: things lying where someone fell, and what the foxes are holding. */
function placeState(s) { if (two) return two.snap(s);
  const key = s.dp.map(d => 'd' + d.join()); for (const [n, d] of s.dp.entries()) if (!items.has(key[n])) { const o = world.part(d[0]); o.position.set(d[1], floorY(d[1], d[2]) + .02, d[2]); o.rotation.y = d[1] * 3; o.scale.setScalar(1.4); scene.add(o); items.set(key[n], o); } for (const [k, o] of items) if (typeof k === 'string' && !key.includes(k)) { scene.remove(o); items.delete(k); }
  people.set(s.pg, mode !== 'play'); hold(me.state === 'up' ? me.carry : -1); for (const p of s.p) { const m = mates.get(p.id); if (m) load(m, p.st === 'up' ? p.c : -1); }
  if ((s.rd || 0) !== hushK && mode === 'play') hushed(s.rd || 0); // even if the message itself was lost
}
function hold(k) { if (k === heldK) return; heldK = k; if (held) cam.remove(held); held = null; if (k < 0) return; held = world.part(k); held.traverse(o => { o.castShadow = false; }); cam.add(held); }
function load(m, k) { if (m.loadK === k) return; m.loadK = k; if (m.load) m.a.root.remove(m.load); m.load = null; if (!(k >= 0)) return; m.load = world.part(k); m.load.position.set(-.2, .98, .26); m.a.root.add(m.load); }
const LINES = new Map();
async function playLine(url, pos, vol = 1.5) { const c = sound.ctx; if (!c) return; try { let b = LINES.get(url); if (!b) { const raw = url.startsWith('data:') ? Uint8Array.from(atob(url.split(',')[1]), q => q.charCodeAt(0)).buffer : await (await fetch(url)).arrayBuffer(); b = await new Promise((ok, no) => c.decodeAudioData(raw, ok, no)); LINES.set(url, b); } const n = c.createBufferSource(); n.buffer = b; n.connect(sound.bus(pos, vol, .5)); n.start(); } catch { /* the line is dead after all */ } }
for (const u of [kawaUrl, ushiroUrl, dokoUrl, matteUrl, muiteUrl, kazoeUrl]) if (!u.startsWith('data:')) fetch(u).catch(() => {});
function tickPlace(dt) { if (two) return two.tick(dt, time);
  glowT += dt; tenT += dt; if (hushT < 90) hushT += dt; world.god.tick(time, !cut.on && !!snap?.rg); if (cut.on) return; const q = hushK > 0; dark = damp(dark, q ? 1 : 0, q ? 3.2 : 1.2, dt); U.uHush.value = dark;
  world.fire.tick(dt, time, false); world.boats.tick(time, dt, snap?.open ? 1 : .22); if (cine?.ev?.why !== 'roots') world.grip.root.visible = false;
  // while they pass, the ground pulls at whoever is going the wrong way, or nowhere
  if (hushK === 2 && me.state === 'up' && me.hide < 0 && !roofed(tileAt(me.x, me.z))) { const f = -(Math.sin(me.yaw) * me.vx + Math.cos(me.yaw) * me.vz), wrong = f > .25 || me.speed < .25; stirT = clamp(stirT + (wrong ? dt * 1.5 : -dt * 3), 0, 1); if (wrong) { shake = Math.max(shake, .3 * stirT * (opt.calm ? .3 : 1)); if (Math.random() < dt * 7) sound.stir(null, .8); } $('count').classList.toggle('bad', wrong); } else { stirT = 0; $('count').classList.remove('bad'); }
  { const near = Math.hypot(MOTHER.x - me.x, MOTHER.z - me.z); if (near < 15 && !snap?.open && !q && (countT -= dt) < 0) { countT = 8.6; people.say(7); playLine(kazoeUrl, { x: MOTHER.x, y: floorY(MOTHER.x, MOTHER.z) + .9, z: MOTHER.z + .3 }, 1.5); } }
  // on the last walk: how much of her you have seen
  { const my = snap?.p.find(p => p.id === net?.id), k = snap?.open && my ? my.lk || 0 : 0; seenT = damp(seenT, k, k > seenT ? 14 : 4, dt); if (k > .06 && me.state === 'up' && !cine) { shake = Math.max(shake, k * (opt.calm ? .3 : 1)); glitchT = Math.max(glitchT, opt.calm ? 0 : k * .12); if (!pushK) { pushK = 1; sound.sting(.7); say('Do not look at her. Turn away.', 2); } } else if (k <= 0) pushK = 0; }
  world.bell.rotation.z = tenT < 6 ? Math.sin(tenT * 3.1) * .34 * Math.exp(-tenT * .55) : Math.sin(time * .5) * .006;
  if (held) { const nar = clamp((1.25 - innerWidth / innerHeight) / .8, 0, 1); held.position.set(-.24 + .1 * nar, -.23 + Math.abs(Math.sin(me.bob)) * .018 * Math.min(1, me.speed / 2), -.5); held.scale.setScalar(.86 * (1 - .25 * nar)); held.rotation.set(1.18 + (me.dpitch || 0) * 2, .22 + (me.dyaw || 0) * 2, .12); held.visible = me.hide < 0 && !cine && scare <= 0 && !(me.do && me.do.t < 1); }
}
async function talk(on) { if (!net || net.solo || mode !== 'play') return; if (net.lobby?.open) return on && say('Voice is off among strangers. Use the calls instead.'); if (on) { try { net.v ||= new Voice(net, sound); const fresh = !net.v.stream; await net.v.enable(); if (fresh) say('Voice is on. Hold the talk control to speak.'); } catch (e) { return say(e.message, 6); } } net.v?.talk(on); $('talk').hidden = !(on && net.v?.stream); }

// ---------- hiding ----------
let peek = null, wasHolding = false, puffT = 0, beatT = 0, nailT = 0, pulledFrom = null, listenT = 0;
const spotOf = i => HIDES[i], outYaw = h => Math.atan2(-h.dx, -h.dz);
function goIn(e) { const h = spotOf(e.i); Object.assign(me, { hide: e.i, x: h.x, z: h.z, vx: 0, vz: 0, hideT: 0, yaw: outYaw(h), pitch: 0, speed: 0 }); pulledFrom = null; puffT = .4; say(e.seen ? 'She saw you go in.' : 'Quiet now.', 2.5); }
function comeOut(e) { const h = spotOf(me.hide); if (e.how === 'pulled' || e.how === 'fled') pulledFrom = { x: e.hx - e.x, z: e.hz - e.z }; Object.assign(me, { hide: -1, x: e.x, z: e.z, vx: 0, vz: 0 }); if (h) me.yaw = outYaw(h); sound.hush2(20000); wasHolding = false; }
/** Breath, heart, and what you can hear through the door. */
function tickHidden(dt) {
  const inside = me.hide >= 0 && me.state === 'up' && !cine, h = inside ? spotOf(me.hide) : null; fx.adapt = damp(fx.adapt || 1, inside ? 2.3 : 1, inside ? 1.6 : 6, dt); document.body.classList.toggle('hid', inside); $('bBreath').hidden = !inside; $('hidden').hidden = !inside; peek.show(h, h ? eyeOf(h, V) : null); if (!h) return; me.hideT += dt;
  const m = snap?.g?.tg === net.id ? snap.g.m : '', near = m === 'listen', holding = input.breath || input.keys.has('Space'), now = holding && !me.gasping;
  if (now !== wasHolding) { wasHolding = now; if (now) sound.gulp(); else if (!me.gasping) sound.puff(true, 1.3); puffT = 1; } if (!now && (puffT -= dt) <= 0) { me.inhale = !me.inhale; sound.puff(!me.inhale, near ? .75 : 1); puffT = me.inhale ? 1 : 1.35; }
  if ((beatT -= dt) <= 0) { const k = near ? 1 : m ? .7 : .35; beatT = 1.15 - .5 * k - (now ? .12 * (1 - me.air) : 0); sound.thump(.25 + .6 * k); } if (near && (nailT -= dt) <= 0) { nailT = 1.3 + Math.random() * 1.1; sound.scratch({ x: h.x + h.dx * .5, y: 1.3, z: h.z + h.dz * .5 }, h.kind); }
  sound.hush2(now ? 900 : 2600); const e = $('hidden'), [a, b, c] = e.children; e.classList.toggle('near', !!m); e.classList.toggle('low', me.air < .3 || !!me.gasping); c.style.setProperty('--k', me.air * 100 + '%');
  $('bBreath').classList.toggle('hot', near && !now); put(a, me.gasping ? 'You had to breathe' : now ? 'Holding your breath' : near ? 'Hold your breath' : m ? 'She is coming. Get ready' : 'Hidden'); put(b, input.touch ? (near && !now ? 'Press and hold the button' : '') : now ? '' : 'Hold Space to hold your breath');
}

// ---------- being taken ----------
const openAt = (x, z) => canStand(tileAt(x, z)), DEATH = { axe: ['逆', 'She reached you', 'Now you can see where you have been.'], look: ['顧', 'You looked back', 'She saw it in your face.'], roots: ['連', 'You did not walk as they do', 'They took you with them.'], pulled: ['逆', 'Pulled out of the hollow', 'She heard you breathing.'], bled: ['絶', 'Nobody came in time', 'After a while the bells moved on.'] };
function makeDrop() { const o = new THREE.Group(), roll = new THREE.Group(); o.add(roll); const L = makeLantern({ scale: .95 }); L.rotation.z = Math.PI / 2; L.position.x = -.23; roll.add(L); L.traverse(q => { q.castShadow = false; }); const D = new Dropped(o, scene, openAt, .1); D.L = L; return D; }
const shine = (D, k) => setFlame(D.L, k), WOOD = false;
/** One event from the server; the victim, and everyone within sight of it, each play their side of the same three and a bit seconds. */
function seized(e) {
  if (e.id === net.id) { scares.stop(); scare = 0; quitCine(); Object.assign(me, { x: e.x, z: e.z, vx: 0, vz: 0, held: 1, state: 'down', hide: -1, crouch: false }); me.y = floorY(e.x, e.z); ownEnd = e.type === 'player_killed'; if (e.why !== 'roots') ghost.strike(); if (e.why !== 'roots') ghost.root.visible = true; cine = new (two && e.her === false ? Lost : (e.why === 'roots' ? RootPull : Wrung))({ ev: e, me, cam, calm: opt.calm, hold: ghost.hold, from: e.why === 'pulled' ? pulledFrom : null, clear: openAt, grip: world.grip }); $('wheel').hidden = true; document.body.classList.add('cine'); e.why === 'roots' ? sound.gripped() : sound.kill(); return; }
  const d = Math.hypot(e.x - me.x, e.z - me.z), who = nameOf(e.id); kills.set(e.id, { t: 0, ev: e }); if (d < 40 && e.why === 'roots') sound.crunch({ x: e.x, y: floorY(e.x, e.z) + 1, z: e.z }); else if (d < 40) sound.taken({ x: e.x, y: floorY(e.x, e.z) + 1.4, z: e.z }); say(e.type === 'player_killed' ? (e.why === 'roots' ? `The dead have taken ${who}.` : e.why === 'look' ? `${who} looked back.` : `She has taken ${who}.`) : `${who} is down. You have ${RULES.bleedSeconds} seconds.`, 5);
}
function quitCine() { if (cine) { cine = null; cam.fov = baseFov(); cam.updateProjectionMatrix(); lamp.color.copy(HOMEC); } if (lensKit) clearLens(fx, lensKit); document.body.classList.remove('cine'); }
/** Undo everything a kill, a curse, a crawl or a death screen can have changed. The only place that does it. */
function forgetDeaths() {
  me.hide = -1; me.air = 1; sound.hush2(20000); quitCine(); sound.unkill(); kills.clear(); myDrop?.put(); deadT = 0; ownEnd = false; pulledFrom = null; fx.spirit = 0; fx.adapt = 1;
  const d = $('dead'); d.hidden = true; d.classList.remove('out'); $('curse').hidden = $('spirit').hidden = true; document.body.classList.remove('fallen', 'gone', 'hid');
}
/** Saved. The server says you are standing, so you stand, whatever this screen was still in the middle of showing. */
function recover() {
  const others = new Map(kills); forgetDeaths(); for (const [id, K] of others) kills.set(id, K); scares.stop();
  Object.assign(me, { state: 'up', held: 0, rv: 0, bleed: 0, lantern: true, crouch: false, winded: false, stamina: Math.max(me.stamina, .6), vx: 0, vz: 0, roll: 0, pitch: clamp(me.pitch, -.6, .6), fall: Math.min(me.fall, .7) });
  Object.assign(fx, { eye: 1, glitch: 0, trail: 0, flash: 0, near: 0, blur: 1, dread: Math.min(fx.dread, .5) }); shake = scare = glitchT = 0; post.fresh = true; // and nothing of the old picture is carried into the next
  if (mode === 'play') { $('hud').hidden = false; input.active = true; touchUI(input.touch); }
}
function standUp(id) { const m = mates.get(id); if (!m) return; if (m.drop.on) m.drop.put(); kills.delete(id); }
function endCine() {
  if (me.state === 'up') return recover();
  const near = [...mates.values()].filter(m => m.st === 'up').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; // you come round facing whoever might help
  me.yaw = near ? Math.atan2(-(near.x - me.x), -(near.z - me.z)) : cine.yaw ?? cine.y0; me.pitch = 0; me.fall = 1; me.lantern = true; quitCine(); post.fresh = true; if (ownEnd) return showDeath(lastWhy); fx.eye = .001; say('You are still breathing. You cannot stand.', 4);
}
let lastWhy = 'caught';
function showDeath(why) { const [ch, a, b] = two?.death(why) || DEATH[why] || DEATH.axe; document.fonts?.load('40px Brush', ch).then(() => brush($('deadK'), ch), () => brush($('deadK'), ch)); brush($('deadK'), ch); $('deadWhy').textContent = a; $('deadSub').textContent = b; const e = $('dead'); e.classList.remove('out'); e.hidden = false; deadT = 3.1; }
/** Clocks for both sides, and any light left lying in the street. */
function tickDeaths(dt, real) { // real: time as the server counts it. A slow or sleeping screen skips ahead in the scene and never falls behind the rescue
  if (cine && (mode === 'play' || !net?.solo)) { const was = cine.t; cine.t += real; if (cine.ev.her !== false && cine.ev.why !== 'roots' && was < 1.33 && cine.t >= 1.33) { people.pass(me.x + Math.sin(cine.p?.base ?? 0) * 6, me.z + Math.cos(cine.p?.base ?? 0) * 6, (cine.p?.base ?? 0) + Math.PI); const y = cine.p?.yaw ?? me.yaw, X = me.x - Math.sin(y) * .5, Z = me.z - Math.cos(y) * .5; spray.throw(X, me.y + 1.25, Z, 1, Math.sin(y) * 1.2, Math.cos(y) * 1.2, tier().parts, BLOOD, 1.3); spray.throw(me.x, me.y + .05, me.z, .8, 0, 0, tier().parts, MUD, 1.2); } if (was < .3 && cine.t >= .3) myDrop.drop(V2.set(me.x - Math.sin(me.yaw) * .4, me.y + 1.1, me.z - Math.cos(me.yaw) * .4), cine.ev.yaw, floorY(me.x, me.z)); if (cine.done) endCine(); }
  if (deadT > 0) { deadT -= real; if (deadT < .8) $('dead').classList.add('out'); if (deadT <= 0) $('dead').hidden = true; }
  for (const [id, K] of kills) { const m = mates.get(id), was = K.t, e = K.ev; K.t += real; if (!m || K.t > 4.2) { kills.delete(id); continue; } const at = q => was < q && K.t >= q, d = Math.hypot(e.x - me.x, e.z - me.z), jolt = k => { if (d < 16 && !cine) shake = Math.max(shake, k * (1 - d / 16) * (opt.calm ? .3 : 1)); };
    if (at(.05)) jolt(.6); if (e.her !== false && e.why !== 'roots' && at(1.33)) { jolt(1); V.set(e.x, floorY(e.x, e.z) + 1, e.z); spray.throw(V.x, V.y, V.z, 1, 0, 0, tier().parts, BLOOD, 1.2); if (d < 14) { fx.trail = .6; glitchT = Math.max(glitchT, .3 * (1 - d / 14)); } } if (at(.3)) m.drop.drop(m.a.lampPos, e.yaw, floorY(e.x, e.z));  }
  roll(myDrop, dt); for (const m of mates.values()) roll(m.drop, dt);
}
function roll(D, dt) { if (!D?.on) return; if (D.update(dt)) sound.knockdown({ x: D.pos.x, y: .1, z: D.pos.z }, WOOD); shine(D, D.glow); }
const poseOf = p => { const K = kills.get(p.id); return K && K.ev.her !== false && K.ev.why !== 'roots' && K.t < 1.38 ? 'up' : p.st; }, LP = new THREE.Vector3(), lightOf = D => LP.copy(D.pos).setY(D.pos.y + .07);
const watched = () => { const l = [...mates.values()].filter(m => m.st !== 'taken').sort((a, b) => (b.st === 'up') - (a.st === 'up')); return l.length ? l[spect % l.length] : null; };

// ---------- screens ----------
let back = 'title';
const rank = ranking(show, () => back);
function show(id) { for (const s of $('menu').children) s.hidden = s.id !== id; $('menu').hidden = !id; if (id && !['rules', 'settings', 'fastest'].includes(id)) back = id; }
function note(t, bad) { $('note').textContent = t; $('note').classList.toggle('bad', !!bad); }
function say(t, s = 3.6) { const e = $('say'); if (!t) return; e.textContent = t; e.classList.add('on'); sayT = s; }
function showFigure() { if (!ghost) return; ghost.root.visible = true; }
function toTitle() { tale.end(); tale.hush(); dropRelic(); relicI = -1; forgetDeaths(); net?.leave(); net = null; begun = null; gather(false); if (built) $('veil').hidden = true; mode = 'title'; for (const id of [...mates.keys()]) dropMate(id); $('hud').hidden = $('touch').hidden = true; input.setActive(false); document.body.classList.remove('play', 'over'); if (hands) hands.root.visible = false; Object.assign(me, { state: 'up', dread: 0, fall: 0 }); fx.eye = 1; scare = 0; if (location.search && !__STANDALONE__) history.replaceState(null, '', location.pathname); show('title'); showFigure(); note(''); changeOver(); }
function toRoom() { forgetDeaths(); mode = 'title'; $('hud').hidden = $('touch').hidden = true; input.setActive(false); document.body.classList.remove('play', 'over'); if (hands) hands.root.visible = false; fx.eye = 1; scare = 0; Object.assign(me, { state: 'up', dread: 0, fall: 0 }); show('room'); showFigure(); }
function pause() { if (mode !== 'play') return; mode = 'pause'; input.setActive(false); $('touch').hidden = $('hud').hidden = true; $('pauseNote').textContent = net.solo ? '' : 'The others cannot pause. Neither can she.'; document.body.classList.add('over'); show('pause'); }
function touchUI(t) { document.body.classList.toggle('touch', t); $('touch').hidden = !(t && mode === 'play'); $('bTalk').hidden = !net || net.solo || !!net.lobby?.open || !Voice.possible; $('bPing').hidden = !!net?.solo; $('bLamp').classList.toggle('hot', me.lantern);
  $('keys').textContent = t ? 'Left thumb walks: push past the ring to run. Drag anywhere on the right to look. The buttons do the rest.' : 'WASD or arrows to walk, mouse to look, Shift to run, C to crouch, F lantern, E use, hide or revive (hold), Q throw a flare, G throw a stone, Space hold your breath while hidden, hold T for calls (or 1, 2, 3), hold V to talk, Esc to pause.'; }
function drawLobby(l) { if (mode === 'play' || mode === 'pause') { hud(); touchUI(input.touch); return; } $('rcode').textContent = l.code; const u = $('party'); u.textContent = ''; for (const p of l.players) { const li = document.createElement('li'), i = document.createElement('i'), s = document.createElement('span'); i.style.setProperty('--c', COLORS[p.slot]); s.textContent = [p.id === l.host && 'host', p.id === net?.id && 'you'].filter(Boolean).join(', '); li.append(i, p.name, s); u.append(li); } const host = l.host === net?.id; $('begin').hidden = !host; $('wait').hidden = host; if (mode === 'end') { $('again').hidden = !host; $('endWait').hidden = host; } }
async function openRoom(r, name) { if (!r.ok) { net = null; return note(r.error, true); } if (r.ch && r.ch !== chapter) return goTo(r.ch, `&room=${r.code}&go=1`); const extra = gather(true); if (r.playing) { begun = r.playing; $('veil').hidden = false; if (!built) return; built = false; await extra; built = true; lastT = performance.now(); return ready(); } show('room'); if (remote.lobby) drawLobby(remote.lobby); let base = location.origin; if (/^(localhost|127\.|\[::1)/.test(location.hostname)) { try { base = (await (await fetch('/api/lan')).json()).urls[0] || base; } catch { /* keep localhost */ } } const local = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1)/.test(location.hostname); $('shareHow').textContent = local ? 'Others on the same Wi-Fi can scan this, or open:' : 'Friends anywhere can scan this, or open:'; const url = `${base}/?room=${r.code}${chapter === 2 ? '&ch=2' : ''}`; $('link').textContent = url; $('qr').src = '/api/qr?text=' + encodeURIComponent(url); $('qr').hidden = false; history.replaceState(null, '', '?room=' + r.code); }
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
  note('Looking for the room server.'); remote = await RemoteSession.connect(handlers, () => { if (!remote && mode === 'title') note('The room server is waking up, which can take a minute. You can play alone meanwhile.'); }); if (!remote) return note('The room server did not answer, so only solo play is available. Reload to try again.'); freshen(); if (window.RTCPeerConnection) remote.v = new Voice(remote, sound); /* listen even before speaking */ $('online').hidden = $('quick').hidden = false; note(''); remote.ask('count', {}).then(c => { if (c.ok && c.n > 0 && !$('note').textContent) note(c.n === 1 ? 'One person is out there now.' : `${c.n} people are playing now.`); }); const c = new URLSearchParams(location.search).get('room'); if (c && following) { net = remote; await openRoom(await remote.join(c, $('name').value.trim() || 'Traveller')); addEventListener('pointerdown', () => sound.start(), { once: true }); return; } if (c) { $('code').value = c.toUpperCase().slice(0, 4); note(`Press Join to enter room ${$('code').value}.`); }
}
const SITE = 'https://sakauchi-pilgrimage.onrender.com';
async function share(b) { // the phone's own share sheet where there is one, otherwise the clipboard
  const text = tr('Walk backwards when the dead go by, and never look back. A horror game for one to four, free in the browser.'); try { if (navigator.share) return await navigator.share({ title: document.title, text, url: SITE }); } catch (e) { if (e.name === 'AbortError') return; }
  const t = b.textContent; try { await navigator.clipboard.writeText(`${text} ${SITE}`); b.textContent = 'Link copied'; } catch { b.textContent = SITE.replace('https://', ''); } setTimeout(() => { b.textContent = t; }, 2600);
}
function ui() {
  $('name').value = store.get('name', ''); const nm = () => $('name').value.trim() || 'Pilgrim', busy = async f => { sound.start(); const b = document.querySelectorAll('#entry button'); b.forEach(x => { x.disabled = true; }); try { await f(); } finally { b.forEach(x => { x.disabled = false; }); } };
  $('solo').onclick = () => { sound.start(); net = new LocalSession(nm()); gather(false); net.begin(handlers); }; $('quick').onclick = () => busy(async () => { net = remote; await openRoom(await remote.quick()); }); $('shareIt').onclick = $('shareEnd').onclick = e => share(e.currentTarget); $('create').onclick = () => busy(async () => { net = remote; await openRoom(await remote.create(nm())); }); $('joinForm').onsubmit = e => { e.preventDefault(); const c = $('code').value.trim(); if (c.length !== 4) return note('A room code has four letters.', true); busy(async () => { net = remote; await openRoom(await remote.join(c, nm())); }); };
  $('begin').onclick = () => { sound.start(); net.start(); }; $('leave').onclick = $('home').onclick = toTitle; $('quit').onclick = toTitle; $('again').onclick = () => { document.body.classList.remove('over'); net.solo ? net.begin(handlers) : net.start(); };
  $('resume').onclick = () => { mode = 'play'; document.body.classList.remove('over'); show(null); $('hud').hidden = false; touchUI(input.touch); input.setActive(true); }; $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('link').textContent); $('copy').textContent = 'Copied'; } catch { getSelection().selectAllChildren($('link')); $('copy').textContent = 'Selected, now copy'; } setTimeout(() => { $('copy').textContent = 'Copy link'; }, 1800); };
  document.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => { const k = back; show(b.dataset.open); back = k; }; }); document.querySelectorAll('[data-back]').forEach(b => { b.onclick = () => show(back); });
  const bind = (id, k, get, after) => { const e = $(id); e.type === 'checkbox' ? e.checked = opt[k] : e.value = opt[k]; e.oninput = e.onchange = () => { opt[k] = get(e); store.set(k, opt[k]); after?.(); }; }; bind('sQ', 'q', e => e.value, () => { resScale = 1; if (opt.q === 'auto') { store.set('auto2', null); store.set('res2', 1); auto = isTouch() ? 'mobile' : 'medium'; } applyQuality(); }); bind('sLook', 'look', e => +e.value, () => { input.sens = opt.look; }); bind('sVol', 'vol', e => +e.value, () => { sound.vol = opt.vol; if (sound.out) sound.out.gain.value = opt.vol; }); bind('sBright', 'bright', e => +e.value, resize); bind('sJumps', 'jumps', e => e.checked); bind('sCalm', 'calm', e => e.checked); bind('sMap', 'map', e => e.checked, () => mini?.show(opt.map));
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });
}
/** Chapter 1's own things to carry, and what to do next. */
function hudOne() { const s = $('seals'); if (!s.children.length) ['発', '修', '菩', '涅'].forEach((t, i) => { const e = document.createElement('i'); e.lang = 'ja'; e.textContent = t; e.setAttribute('aria-label', HAND[i]); s.append(e); }); const has = k => snap.p.some(p => p.c === k); [...s.children].forEach((e, i) => { e.className = snap.pg[i] === '1' ? 'set' : has(i) ? 'held' : ''; });
  const left = [0, 1, 2, 3].filter(i => snap.pg[i] !== '1').length; put($('goal'), snap.rd && !roofed(tileAt(me.x, me.z)) && me.hide < 0 ? 'Walk backwards' : snap.open ? 'Walk to the river. Do not look back' : me.carry >= 0 ? `Take it to the hall of ${HAND[me.carry]}` : left ? `${left} hall${left > 1 ? 's' : ''} still turned round` : 'Ring the bell beside her mother');
}
function hud() {
  if (!snap) return; two ? two.hud(snap) : hudOne();
  const u = $('mates'), key = snap.p.map(p => p.id + p.st + p.b * (p.st === 'down')).join(); if (u.dataset.k !== key) { u.dataset.k = key; u.textContent = ''; for (const p of snap.p) if (p.id !== net.id) { const li = document.createElement('li'); li.style.setProperty('--c', COLORS[p.s]); li.className = p.st; li.textContent = p.n + (p.st === 'down' ? `, fallen, ${p.b}s` : ''); u.append(li); } }
}
function context() { // what would E do right now?
  if (!snap || me.state !== 'up') return null; if (me.hide >= 0) return { t: 'Climb out', b: 'Get out' }; const f = snap.p.find(p => p.st === 'down' && !p.k && p.id !== net.id && Math.hypot(p.x - me.x, p.z - me.z) < RULES.reach); if (f) return { t: `Hold to revive ${f.n}`, b: 'Revive', p: f.rv };
  if (two) return two.context(snap);
  if (me.carry < 0) for (const d of snap.dp) if (Math.hypot(d[1] - me.x, d[2] - me.z) < RULES.reach) return { t: `Pick up ${PARTS[d[0]]}`, b: 'Take' };
  { const by = snap.it.some(i => Math.hypot(SPOTS[i].x - me.x, SPOTS[i].z - me.z) < RULES.reach), t = TEMPLES.find(q => Math.hypot(q.x - me.x, q.z - me.z) < q.reach); if (t && (me.carry >= 0 || !by)) return me.carry === t.k ? { t: `Lay down ${PARTS[t.k]}`, b: 'Offer' } : me.carry >= 0 ? { t: `This is the hall of ${HAND[t.k]}`, b: 'Use', idle: 1 } : { t: snap.pg[t.k] === '1' ? 'Kannon is looking at the door' : 'Kannon is facing the wall', b: 'Use', idle: 1 };
    if (Math.hypot(SHRINE.x - me.x, SHRINE.z - me.z) < SHRINE.reach && !snap.open && !by) return me.carry >= 0 ? { t: 'The slips do not belong here', b: 'Use', idle: 1 } : snap.pg !== '1111' ? { t: 'Speak to her mother', b: 'Speak' } : { t: 'Ring the bell', b: 'Ring' }; }
  if (snap.rg && Math.hypot(STONE.x - me.x, STONE.z - me.z) < 1.9) return { t: 'Ask the way', b: 'Ask' };
  if (relicO && Math.hypot(relicO.position.x - me.x, relicO.position.z - me.z) < 1.8) return { t: STORY[world.ch || 1].relic.take, b: 'Take' };
  for (const i of snap.it) if (Math.hypot(SPOTS[i].x - me.x, SPOTS[i].z - me.z) < RULES.reach) return { t: SPOTS[i].set > 3 ? 'Take the flare' : me.carry >= 0 ? 'Your hands are full' : `Take ${PARTS[SPOTS[i].set]}`, b: 'Take', idle: SPOTS[i].set < 4 && me.carry >= 0 ? 1 : 0 };
  for (const d of snap.dp) if (Math.hypot(d[1] - me.x, d[2] - me.z) < RULES.reach) return me.carry >= 0 ? { t: 'Your hands are full', b: 'Take', idle: 1 } : { t: `Pick up ${PARTS[d[0]]}`, b: 'Take' };
  { const i = HIDES.findIndex(h => { const q = before(h, .45); return Math.hypot(q.x - me.x, q.z - me.z) < HIDE.reach; }); if (i >= 0) return snap.p.some(p => p.h === i) ? { t: 'Someone is inside', b: 'Use', idle: 1 } : { t: HIDES[i].kind === 'tub' ? 'Hide in the stump' : 'Hide in the hollow tree', b: 'Hide' }; } if (me.carry >= 0) return { t: `Put down ${PARTS[me.carry]}`, b: 'Put down', idle: 2 }; return null;
}

// ---------- frame ----------
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), RIM = { position: new THREE.Vector3() }; let lastT = 0;
const SM = { a: null, b: null, k: 0 }; function sample(now) { // interpolate everyone else a moment in the past
  const t = now - (net?.solo ? 55 : 115); let a = buf[0], b = buf[buf.length - 1]; for (let i = 0; i < buf.length - 1; i++) if (buf[i].at <= t && buf[i + 1].at >= t) { a = buf[i]; b = buf[i + 1]; break; } if (t > b.at) a = b; const k = a === b ? 1 : clamp((t - a.at) / (b.at - a.at), 0, 1); SM.a = a; SM.b = b; SM.k = k; return SM;
}
/** A foot comes down: mud, water, boards or straw. foot: 1 left, -1 right. */
function tread(pos, x, z, vx, vz, yaw, foot, run, low) {
  const v = Math.hypot(vx, vz) || 1, X = x + vx / v * .34 - Math.cos(yaw) * .095 * foot, Z = z + vz / v * .34 + Math.sin(yaw) * .095 * foot, w = waterAt(T.noise, X, Z), t = tileAt(X, Z), k = Math.min(1, w.k * (run ? 1.3 : low ? .4 : .85));
  sound.step(pos, t === 'r' || t === 'd' ? 's' : t, run, low, w.k); if (w.k > .3) { spray.throw(X, w.y, Z, k, vx, vz, tier().parts); ripple(X, Z, k); } else if (run && '.Xc,'.includes(t)) spray.throw(X, w.y, Z, .16, vx, vz, tier().parts, MUD);
}
/** Your own legs, only while they are yours to use and you are looking low enough to see them. */
function drawLegs(dt, playing) {
  const on = playing && (!cut.on || cut.P.body) && !cine && scare <= 0 && me.hide < 0 && me.state === 'up' && me.fall < .3 && me.low < .3, r = legs.root, d = wrap(me.yaw - bodyYaw); bodyYaw = on ? wrap(bodyYaw + (Math.abs(d) > 1 ? d - Math.sign(d) : 0) + (me.speed > .3 ? wrap(me.yaw - bodyYaw) * Math.min(1, dt * 10) : 0)) : me.yaw;
  r.visible = on && me.pitch < -.12; if (!r.visible) return; const s = Math.sin(me.yaw), c = Math.cos(me.yaw), v = Math.max(.6, Math.hypot(me.vx, me.vz)); r.position.set(me.x + s * .06, me.y, me.z + c * .06); r.rotation.y = bodyYaw + Math.PI; legs.update(dt, me.bob, me.speed, -(me.vx * s + me.vz * c) / v, (me.vx * c - me.vz * s) / v);
}
function movePlayer(dt) {
  if (cut.on) { input.read(); const ox = me.x, oz = me.z, P = (cut.update(INTRO - tale.left, dt), cut.P), k = 1 / Math.max(dt, .004), far = Math.hypot(P.x - ox, P.z - oz) > 1.5; me.dyaw = far ? 0 : clamp(wrap(P.yaw - me.yaw), -.08, .08); me.dpitch = far ? 0 : clamp(P.pitch - me.pitch, -.06, .06); me.vx = far ? 0 : (P.x - ox) * k; me.vz = far ? 0 : (P.z - oz) * k; me.x = P.x; me.z = P.z; me.y = P.g; me.yaw = P.yaw; me.pitch = P.pitch; me.speed = P.gait ? P.speed : 0; me.run = P.gait > 1; me.moving = false; me.fall = 0; me.accel = 0; if (P.gait) { me.bob = P.bob; me.step += P.speed * dt; const stride = me.run ? 1.15 : .78; if (me.step > stride) { me.step %= stride; sound.step(null, 'X', me.run, false, 0); if (Math.random() < .5) sound.rustle(null, true); } } return; }
  if (tale.on) { input.read(); const w = tale.wake; me.vx = me.vz = me.speed = 0; me.moving = me.run = false; me.dyaw = me.dpitch = 0; me.pitch = tale.shot ? -.9 * (1 - w * w * (3 - 2 * w)) : 0; return; }
  const i = input.read(); let dyaw = i.dx, dpitch = i.dy; if (mode !== 'play' || scare > 0 || cine) dyaw = dpitch = 0; me.yaw = wrap(me.yaw + dyaw); const p0 = me.pitch; me.pitch = clamp(me.pitch + dpitch, -1.45, 1.45);
  let ax = 0, az = 0, run = false; if (mode === 'play' && (me.state === 'up' || me.state === 'down' && !me.held) && scare <= 0 && me.hide < 0 && !cine) { run = me.state === 'up' && i.run && !me.winded && i.y < .3 && Math.hypot(i.x, i.y) > .5; if (run && me.crouch) toggleCrouch(); const v = me.state !== 'up' ? RULES.crawl : me.crouch ? RULES.crouch : run ? RULES.sprint : RULES.walk * (i.y > .3 ? .8 : 1), s = Math.sin(me.yaw), c = Math.cos(me.yaw), W = tileAt(me.x, me.z) === '~' ? .8 : tileAt(me.x, me.z) === ',' ? .9 : 1; ax = (i.x * c + i.y * s) * v * W; az = (-i.x * s + i.y * c) * v * W; }
  me.stamina = clamp(me.stamina + (run ? -dt / 5.2 : dt / (me.speed < .3 ? 5 : 8)), 0, 1); if (me.stamina <= 0) me.winded = true; else if (me.stamina > .35) me.winded = false; const acc = Math.hypot(me.vx, me.vz); me.vx = damp(me.vx, ax, 9, dt); me.vz = damp(me.vz, az, 9, dt); const ox = me.x, oz = me.z; if (me.hide >= 0) me.vx = me.vz = 0; else { const o = resolve(me.x + me.vx * dt, me.z + me.vz * dt, RULES.radius); me.x = o[0]; me.z = o[1]; }
  const real = Math.hypot(me.x - ox, me.z - oz) / Math.max(dt, .001); me.speed = damp(me.speed, real, 12, dt); me.run = run && real > 2.6; me.step += real * dt; const stride = me.run ? 1.15 : me.crouch ? .6 : .78; if (me.step > stride) { me.step -= stride; me.foot = -(me.foot || 1); if (me.state === 'up') { tread(null, me.x, me.z, me.vx, me.vz, me.yaw, me.foot, me.run, me.crouch); if (Math.random() < .5) sound.rustle(null, true); } else sound.rustle(null); } me.bob = (me.step / stride + (me.foot > 0 ? 1 : 0)) * Math.PI;
  me.y = damp(me.y, floorY(me.x, me.z), 14, dt); me.dyaw = dyaw; me.dpitch = me.pitch - p0; me.accel = (Math.hypot(me.vx, me.vz) - acc) / Math.max(dt, .004) * .05; me.fall = damp(me.fall, me.state === 'up' ? 0 : 1, 4, dt); me.low = damp(me.low, me.crouch && me.state === 'up' ? 1 : 0, 9, dt);
  me.moving = real > .4; if (net?.solo && (sendIn -= dt) <= 0 && (mode === 'play' || mode === 'pause')) { sendIn = 1 / 20; sendMe(); }
}
const mateNear = d => { for (const m of mates.values()) if (Math.hypot(d.x - m.x, d.z - m.z) < 1.9) return true; return false; };
const NEAR = [], TWO = [null, null];
/** The nearest few lamps, in order, with at most two friends' lights among them. Reuses the same list every frame. */
function litLamps() {
  const most = lit.q.pool + lit.n + 1; NEAR.length = 0; TWO[0] = TWO[1] = null; let d0 = 99, d1 = 99;
  for (const m of mates.values()) { if (!(m.on > .02)) continue; const d = Math.hypot(m.x - cam.position.x, m.z - cam.position.z); if (d < d0) { TWO[1] = TWO[0]; d1 = d0; TWO[0] = m; d0 = d; } else if (d < d1) { TWO[1] = m; d1 = d; } }
  for (let i = 0; i < (most > 3 ? 2 : 1); i++) { const m = TWO[i]; if (!m) continue; const l = m.lamp; l.x = m.at.x; l.y = m.at.y; l.z = m.at.z; l.f = m.on; l.d = (i ? d1 : d0) * .5; if (l.d < 8.5) insert(l, most); }
  for (const f of flares.values()) { const l = f.l; if (l.k < .1) continue; l.d = Math.hypot(l.x - cam.position.x, l.z - cam.position.z) * .45; insert(l, most); }
  for (const l of world.lamps) { if (l.cut) continue; if (l.k === 0 || l.k < .03) continue; l.d = Math.hypot(l.x - cam.position.x, l.z - cam.position.z); insert(l, most); }
}
function insert(l, most) { let i = NEAR.length; if (i >= most && NEAR[i - 1].d <= l.d) return; if (i < most) NEAR.push(l); else i--; while (i > 0 && NEAR[i - 1].d > l.d) { NEAR[i] = NEAR[i - 1]; i--; } NEAR[i] = l; }
const r3 = v => Math.round(v * 1e3) / 1e3;
function sendMe() { net.send({ x: r3(me.x), z: r3(me.z), yaw: r3(me.yaw), pitch: r3(me.pitch), lantern: me.lantern, sprint: !!me.run, crouch: !!me.crouch, moving: !!me.moving, hold: input.hold, breath: input.breath || input.keys.has('Space') }); }
setInterval(() => { if (net && !net.solo && built && (mode === 'play' || mode === 'pause')) sendMe(); }, 60); // the network has its own clock: 16 a second at 20 frames or at 144
function frame(now) {
  if (!built) { lastT = now; return; }
  const real = Math.max(.001, (now - lastT) / 1000 || .016), raw = Math.min(.1, real); lastT = now; step(raw, now, real); lookAround(); post.render(scene, cam, fx, raw); if (mode === 'play' && !cine) watchSpeed(raw);
  lead?.update(raw, mode === 'play' && !tale.on && !cine ? stillNeeded() : null, cam.position);
  if (mode === 'play' && !tale.on) two?.guide(mini);
  if (mode === 'play' && !tale.on) mini.draw(raw, world.ch || 1, { x: me.x, z: me.z, yaw: me.state === 'taken' ? cam.rotation.y : me.yaw }, [...mates.values()].filter(m => m.st !== 'taken').map(m => ({ x: m.x, z: m.z, st: m.st, color: COLORS[m.slot % 4] })));
}
const staged = () => mode === 'title' || (!cut.on && tale.shot === 0);
function step(dt, now, real = dt) {
  if (mode === 'play') tale.update(dt, snap?.in); outT += dt; tickGest(me, dt); { const d = me.state === 'up' && input.hold && snap && net ? snap.p.find(p => p.st === 'down' && !p.k && p.id !== net.id && Math.hypot(p.x - me.x, p.z - me.z) < RULES.reach) : null; me.aid = d && mode === 'play' ? 1 : 0; me.prog = d ? d.rv : 0; } if (relicO) relicO.userData.glint.material.opacity = .1 + .1 * Math.max(0, Math.sin(time * 1.7)) ** 6;
  time += dt; U.uTime.value = time; const playing = mode === 'play' || mode === 'pause' || mode === 'end'; if (net && (mode === 'play' || (!net.solo && playing))) net.update(dt); if (playing) movePlayer(dt);
  scare = Math.max(0, scare - dt); glitchT = Math.max(0, glitchT - dt); shake = Math.max(0, shake - dt * 1.6); burnAge += dt; fx.flash = damp(fx.flash, 0, 5, dt); if (fx.flash < .003) fx.flash = 0; tickDeaths(dt, real); tickThrown(dt); if (endT > 0 && ending && !cine && deadT < .8 && (endT -= dt) <= 0) { showEnd(); ending = null; }

  // -- him
  let g = null, act = null; const R = ghost.root; if (playing && buf.length) { const { a, b, k } = sample(now); if (snap.g && b.g) { const f = a.g || b.g, jump = Math.hypot(b.g.x - f.x, b.g.z - f.z) > 3; g = G0; g.x = jump ? b.g.x : lerp(f.x, b.g.x, k); g.z = jump ? b.g.z : lerp(f.z, b.g.z, k); g.yaw = b.g.yaw; act = b.g.m; g.mode = act; if (jump || !R.visible) { R.position.set(g.x, floorY(g.x, g.z), g.z); R.rotation.y = g.yaw; } }
    // teammates
    for (const p of b.p) { const m = mates.get(p.id); if (!m) continue; let f = p; for (const q of a.p) if (q.id === p.id) f = q; const hop = Math.hypot(p.x - f.x, p.z - f.z) > 4, x = mateX(p, hop ? p.x : lerp(f.x, p.x, k)), z = mateZ(p, hop ? p.z : lerp(f.z, p.z, k)), sp = Math.hypot(x - m.x, z - m.z) / dt; m.speed = damp(m.speed, Math.min(sp, 5), 10, dt); m.x = x; m.z = z; m.yaw += wrap(mateYaw(p) - m.yaw) * Math.min(1, dt * 12); m.pitch = damp(m.pitch, p.pt, 12, dt); m.st = p.st; tickGest(m, dt); { let n = 0; if (p.st === 'up') for (const q of b.p) if (q.st === 'down' && q.rv > 0 && Math.hypot(q.x - p.x, q.z - p.z) < RULES.reach + .3) n = 1; m.aid = n; } const r = m.a.root; r.visible = p.st !== 'taken' && p.h < 0; m.a.R.lantern.visible = !m.drop.on; const K = kills.get(p.id), sink = K?.ev.type === 'player_killed' ? Math.max(0, K.t - 2.6) * .5 : 0; r.position.set(x, gy(x, z) - sink, z); r.rotation.y = m.yaw + Math.PI; const A2 = m.act; A2.speed = m.speed; A2.pitch = m.pitch; A2.crouch = p.cr; A2.lantern = !!p.l && !m.drop.on && p.h < 0; A2.state = poseOf(p); A2.act = m.do; A2.aid = m.aid; const on = m.a.update(dt, time + p.s * 9, A2), fl = m.drop.on ? m.drop.glow : on * (.88 + .12 * Math.sin(time * 10 + p.s * 3) * Math.sin(time * 6.7)); m.at.copy(m.drop.on ? lightOf(m.drop) : m.a.lampPos); m.on = fl;
      m.step += m.speed * dt; if (m.step > (p.sp ? 1.15 : p.cr ? .6 : .78)) { m.step = 0; if (p.st === 'up') { SP.x = x; SP.y = r.position.y + .1; SP.z = z; m.foot = -(m.foot || 1); tread(SP, x, z, -Math.sin(m.yaw) * m.speed, -Math.cos(m.yaw) * m.speed, m.yaw, m.foot, p.sp, p.cr); if (!p.cr) sound.rustle(SP); } } const vc = sound.voices.get(p.id); if (vc) sound.place(vc.p, x, r.position.y + 1.5, z); } }
  if (staged()) { g = G0; g.x = TT.her[0]; g.z = TT.her[1]; g.yaw = TT.her[2]; g.mode = act = 'patrol'; }
  if (cut.on) { const h = cut.her; g = h ? G0 : null; if (h) { g.x = h.x; g.z = h.z; g.yaw = h.yaw; act = g.mode = h.mode; R.position.set(h.x, h.y, h.z); R.rotation.y = h.yaw; } }
  let gd = g ? Math.hypot(g.x - me.x, g.z - me.z) : 99; R.visible = !!g; if (g) { R.position.set(g.x, damp(R.position.y, floorY(g.x, g.z), 9, dt), g.z); R.rotation.y += wrap(g.yaw - R.rotation.y) * Math.min(1, dt * (act === 'lunge' ? 20 : 6)); }
  const seen = scares.update(dt, mode === 'play' && !tale.on && opt.jumps && me.state === 'up' && !cine && me.hide < 0 && scare <= 0 && gd > 15 && !snap?.open && !hushK && !['stalk', 'windup', 'lunge'].includes(act)); if (seen) { g = G0; g.x = seen.x; g.z = seen.z; g.yaw = seen.yaw; act = g.mode = seen.bare ? 'raise' : 'look'; if (seen.bare && ghost.st.now !== 'raise') ghost.strike(); gd = Math.hypot(g.x - me.x, g.z - me.z); R.visible = true; R.position.set(g.x, floorY(g.x, g.z), g.z); R.rotation.y = g.yaw; }
  if (!cine) for (const K of kills.values()) if (K.ev.her !== false && K.t < 2.8 && K.ev.why !== 'roots') { const e = K.ev, k = clamp((K.t - .02) / .3, 0, 1), a = Math.atan2(e.gx - e.x, e.gz - e.z), tx = e.x + Math.sin(a) * 1.12, tz = e.z + Math.cos(a) * 1.12; g = G0; g.x = lerp(e.gx, tx, k); g.z = lerp(e.gz, tz, k); act = g.mode = K.t < 1.2 ? 'raise' : K.t < 2 ? 'chop' : 'stuck'; gd = Math.hypot(g.x - me.x, g.z - me.z); R.visible = true; R.position.set(g.x, floorY(g.x, g.z), g.z); R.rotation.y = a + Math.PI; }

  // -- camera
  const calm = me.crouch ? .4 : 1, bobY = Math.abs(Math.sin(me.bob)) * .055 * Math.min(1, me.speed / 2.4) * (me.run ? 1.5 : 1) * calm, bobX = Math.sin(me.bob) * .028 * Math.min(1, me.speed / 2.4) * (me.run ? 1.6 : 1), tr = opt.calm ? .25 : 1, d2 = fx.dread * fx.dread;
  if (staged()) { const q = innerWidth < innerHeight ? TT.p : TT.w; cam.position.set(TT.x + Math.sin(time * .11) * .12, groundY(TT.x, TT.z) + TT.y + Math.sin(time * .17) * .05, TT.z); cam.rotation.set(q[0], q[1], Math.sin(time * .13) * .008); if (mode === 'title') { me.x = TT.near[0]; me.z = TT.near[1]; me.y = floorY(me.x, me.z); } }
  else {
    let watch = null; if (me.state === 'taken') { watch = watched(); if (watch) { me.x = watch.x; me.z = watch.z; } }
    if (watch) { const o = resolve(watch.x + Math.sin(watch.yaw) * 1.5, watch.z + Math.cos(watch.yaw) * 1.5, .15); V.set(o[0], floorY(watch.x, watch.z) + 1.95, o[1]); if (cam.position.distanceTo(V) > 9) cam.position.copy(V); cam.position.lerp(V, Math.min(1, dt * 5)); cam.rotation.set(-.22, watch.yaw, 0); }
    else { const s = Math.sin(me.yaw), c = Math.cos(me.yaw), n = f => Math.sin(time * f) * Math.sin(time * f * .37 + 1), sh = (shake * .02 + d2 * .006 + (gd < 6 ? (1 - gd / 6) * .007 : 0)) * tr; me.roll = damp(me.roll, clamp(-me.dyaw * 1.3, -.05, .05) + (me.vx * c - me.vz * s) * -.0035, 7, dt); cam.position.set(me.x + c * bobX + n(33) * sh, me.y + lerp(lerp(1.55, .86, me.low), .34, me.fall) + bobY - .02 + Math.sin(time * 1.4) * .006 * (1 + fx.dread * 2), me.z - s * bobX + n(39) * sh); cam.rotation.set(me.pitch + n(27) * sh * 1.2 + bobY * .08, me.yaw + n(21) * sh, me.roll + me.fall * .2 + d2 * Math.sin(time * .9) * .035 * tr); }
  }
  if (me.hide >= 0 && playing && !cine) { const h = spotOf(me.hide), y = outYaw(h), k = clamp(me.hideT / .45, 0, 1), q = k * k * (3 - 2 * k), br = wasHolding ? 0 : Math.sin(time * 2.7) * .004; me.yaw = y + clamp(wrap(me.yaw - y), -.62, .62); me.pitch = clamp(me.pitch, -.42, .42); eyeOf(h, V); cam.position.lerpVectors(V2.set(h.x + h.dx * .8, V.y + .25 * (1 - q), h.z + h.dz * .8), V, q); cam.position.y += br; cam.position.x += Math.sin(time * 41) * .0012 * fx.dread; cam.rotation.set(me.pitch, me.yaw, me.roll); }
  if (scare > 0) { const y = cam.rotation.y; cam.rotation.x = damp(cam.rotation.x, .08, 20, .05); cam.rotation.z = 0; R.visible = true; act = scare > .3 ? 'raise' : 'chop'; R.position.set(cam.position.x - Math.sin(y) * .92, me.y, cam.position.z - Math.cos(y) * .92); R.rotation.y = y; g = G0; gd = 1; }
  if (cut.on) { cut.lens(cam, baseFov()); cut.place(R); }
  if (cine) { cine.stage(R); act = cine.p.mode; } drawLegs(dt, playing);
  if (g && playing && Math.hypot(g.x - herX, g.z - herZ) > .6) { herX = g.x; herZ = g.z; if (gd < 18 && waterAt(T.noise, g.x, g.z).k > .3) ripple(g.x, g.z, .5); }
  if (me.hide >= 0 && !cine && snap?.g?.m === 'listen' && snap.g.tg === net.id && R.visible) { const h = spotOf(me.hide), sway = Math.sin(time * .9) * .1; listenT += dt; R.position.set(h.x + h.dx * 1.12 + h.dz * sway, floorY(h.x + h.dx, h.z + h.dz), h.z + h.dz * 1.12 - h.dx * sway); R.rotation.y = Math.atan2(-h.dx, -h.dz); } else listenT = 0; // he stops outside, and leans in
  ghost.update(dt, time, act, !!cine || scare > 0 || gd < 9 || staged()); const gl = ghost.R.light; if (!cine) { gl.position.set(R.position.x + Math.sin(R.rotation.y) * (staged() ? -1.5 : .7), R.position.y + 2.2, R.position.z + Math.cos(R.rotation.y) * (staged() ? -1.5 : .7)); if (staged()) gl.intensity = 26; if (scare > 0) { gl.position.copy(cam.position).add(V2.set(.1, .25, 0)); gl.intensity = 1.3; } if (listenT > 0) gl.intensity = .35; }
  world.hearth.tick(time); people.update(dt, time, { x: me.x, z: me.z, quiet: playing && !cut.on ? hushK || (cine?.ev?.why === 'roots' ? 2 : cine && cine.t > 1.3 ? 2 : 0) : 0, near: Math.hypot(MOTHER.x - cam.position.x, MOTHER.z - cam.position.z) < 20 }); if (cine?.ev?.why === 'roots') people.grip.move(dt); if (playing) tickPlace(dt); else { world.god.tick(time, false); world.boats.tick(time, dt, .3); world.grip.root.visible = false; world.fire.tick(dt, time, false); sound.quiet = false; U.uHush.value = damp(U.uHush.value, 0, 2, dt); }
  if (R.visible && act === 'patrol' && ghost.st.speed > .3 && (dragT -= dt) < 0) { dragT = .3 + Math.random() * .25; if (gd < 20) { sound.scrape(ghost.tip, .5, .5 + Math.random() * .5); if (tileAt(R.position.x, R.position.z) === 's' || Math.random() < .12) spray.throw(ghost.tip.x, ghost.tip.y + .03, ghost.tip.z, .02, 0, 0, .3, SPARK, .6); } }
  let rimK = 0; if (cine) { rimK = cine.pin(ghost, RIM); cine.lens(lensKit); } if (!R.visible && !cine) gl.intensity = 0; cam.updateMatrixWorld(true); if (playing) tickHidden(dt); else { peek.show(null); document.body.classList.remove('hid'); }

  // -- lights
  HD.dyaw = me.dyaw || 0; HD.dpitch = me.dpitch || 0; HD.pitch = me.pitch; HD.bobX = bobX * 20; HD.bobY = bobY * 14; HD.accel = me.accel || 0; HD.on = (!tale.on || (cut.on ? cut.P.light > 0 : tale.wake > .3)) && me.lantern && me.hide < 0 && (me.state === 'up' ? gloom() < .5 : cine?.p.lamp > .5); HD.dread = fx.dread * 100; HD.do = me.do; HD.aid = me.aid; HD.prog = me.prog || 0; HD.run = me.run ? 1 : 0; HD.bob = me.bob; HD.low = ['mobile', 'low'].includes(quality()); HD.down = cine ? cine.t > .3 : me.aid || me.state !== 'up' || me.hide >= 0 || scare > 0;
  const fl = (hands.root.visible = mode !== 'title' && !staged() && (!cut.on || cut.P.hands)) ? hands.update(dt, time, HD) : 0; lamp.position.copy(hands.flamePos); if (staged()) lamp.position.set(TT.x - .4, groundY(TT.x, TT.z) + 1, TT.z - 1.4); lamp.intensity = staged() ? 22 : 21 * (roomK = damp(roomK, two ? world.look.air.lamp || 1.7 : isRoom(tileAt(me.x, me.z)) ? .55 : 1, 3, dt)) * fl * (gd < 9 ? 1 - .35 * (1 - gd / 9) * Math.abs(Math.sin(time * 19) * Math.sin(time * 7.3)) : 1); shadowTick++; if (tier().lampEvery && !(cine && !tier().vol) && shadowTick % tier().lampEvery === 0) lamp.shadow.needsUpdate = true;
  if (cine && cine.t > .3) { lamp.color.copy(RIMC); lamp.position.copy(RIM.position); lamp.intensity = rimK * 1.2; } else if (myDrop.on && !cine) { lamp.position.copy(lightOf(myDrop)); lamp.intensity = 10 * myDrop.glow; }
  litLamps(); const act2 = lit.q.pool + lit.n, lim = NEAR.length > act2 ? NEAR[act2].d : 99; for (let i = 0; i < pool.length; i++) { const p = pool[i], l = i < act2 ? NEAR[i] : null; if (!l) { p.intensity = 0; continue; } p.position.set(l.x, l.y, l.z); p.color.setHex(l.c); if (l.mate) { p.intensity = l.i * 2.3 * l.f * clamp((17 - l.d * 2) / 5, 0, 1); continue; } if (l.flare || false) { p.intensity = l.i * 2.3; continue; } const n = l.x * 1.7 + l.z, gut = .82 + .18 * Math.sin(time * 9 + n) * Math.sin(time * 5.3 + n * 2), dead = g && !l.own && Math.hypot(l.x - g.x, l.z - g.z) < 5 ? .22 + .3 * Math.random() : 1; l.f = damp(l.f ?? 1, dead, 8, dt); p.intensity = l.i * 2.3 * gut * l.f * (1 - gloom() * .9) * clamp((lim - l.d) / 2.5, 0, 1); }
  // the same lights drive mist, volume and dust
  LN = 0; put3(lamp.position, lamp.color, lamp.intensity * .13); for (const m of mates.values()) put3(m.at, HOMEC, m.on * 3.9); for (const p of pool) if (p.visible) put3(p.position, p.color, p.intensity * .5); while (LN < LIGHTS) L.uLC.value[LN++].set(0, 0, 0);
  WN = 0; wake(me.x, me.z, playing ? .35 + Math.min(.65, me.speed * .3) : 0, dt); wake(g?.x ?? 0, g?.z ?? 0, g ? .6 : 0, dt); for (const m of mates.values()) wake(m.x, m.z, .35 + Math.min(.65, m.speed * .3), dt); while (WN < WAKE) L.uWake.value[WN++].z = 0;
  L.uCam.value.copy(cam.position); const sy = Math.sin(cam.rotation.y), cy = Math.cos(cam.rotation.y); parts.dust.material.uniforms.uHand.value.copy(lamp.position).addScaledVector(V2.set(-sy, -.1, -cy), 1.7);
  { const u = parts.breath.material.uniforms, hush = me.hide >= 0 && wasHolding; u.uAge.value += dt; if ((puff -= dt) < 0 && !hush) { puff = me.run ? 1.15 : fx.dread > .5 ? 1.7 : 3.1; u.uAge.value = 0; u.uAt.value.copy(cam.position).addScaledVector(V2.set(-sy, -.28, -cy), .3); u.uDir.value.set(-sy + me.vx * .6, -.1, -cy + me.vz * .6); u.uAmt.value = playing && !cine && me.state !== 'taken' ? .55 + fx.dread * .5 + (me.run ? .3 : 0) : 0; if (playing && (me.run || me.winded || fx.dread > .6) && me.hide < 0) sound.puff(true, .7); } }

  // -- doors and hanging things
  for (const d of world.doors) { const near = Math.hypot(d.x - me.x, d.z - me.z) < 1.9 || (g && Math.hypot(d.x - g.x, d.z - g.z) < 2.2) || mateNear(d); if (near && !d.want) { d.want = 1; if (playing) { SP.x = d.x; SP.y = 3; SP.z = d.z; sound.door(SP); if (Math.hypot(d.x - me.x, d.z - me.z) < 1.95) scares.door(d); } } d.open = slide(d, dt); d.a.position.x = -.5 - d.open * .97; d.b.position.x = .5 + d.open * .97; }
  for (const s of world.sway) s.o.rotation[s.ax] = Math.sin(time * s.sp + s.ph) * s.amp * (.6 + .4 * Math.sin(time * .23 + s.ph));

  // -- nerve and the lens
  const hunted = act === 'stalk' || act === 'windup' || act === 'lunge', dread = !playing || mode === 'end' || me.state === 'taken' ? 0 : me.state === 'down' ? .7 - .28 * clamp((me.bleed || 0) / RULES.bleedSeconds, 0, 1) + .05 * Math.sin(time * 5) : (me.target || 0) / 100; fx.spirit = damp(fx.spirit || 0, playing && mode !== 'end' && me.state === 'taken' && !cine ? 1 : 0, 4, dt); fx.dread = damp(fx.dread, dread, 3, dt); const vis = g && playing && gd < 12 && lineOfSight(me.x, me.z, g.x, g.z), near = g && playing ? clamp(1 - gd / 9, 0, 1) * (vis ? 1 : .45) : 0; fx.near = damp(fx.near, Math.max(near, scare > 0 ? 1 : 0), 5, dt); const burst = Math.sin(time * 3.1) * Math.sin(time * 1.9 + 2) > .55 ? near * .35 : 0; fx.glitch = (opt.calm ? .15 : 1) * clamp(Math.max(burst, glitchT > 0 && scare <= 0 ? .5 : 0, scare > 0 ? .16 : 0), 0, 1); fx.trail = opt.calm ? 0 : clamp(d2 * .5 + near * (hunted ? .55 : .25) + (scare > 0 ? .1 : 0), 0, .8); fx.blur = opt.calm ? 0 : 1 + near;
  const eye = mode === 'end' ? .001 : playing && scare > 0 ? 1.4 : playing && me.state === 'down' ? .5 + .45 * clamp((me.bleed || 0) / RULES.bleedSeconds, 0, 1) : 1; fx.eye = damp(fx.eye, eye, eye >= 1 ? scare > 0 ? 12 : 1.6 : 1.8, dt); if (fx.eye > .985) fx.eye = 1;
  if (cut.on) { const P = cut.P; fx.eye = P.eye; fx.blur = opt.calm ? 0 : P.blur; fx.trail = opt.calm ? 0 : P.trail; fx.dread = P.dread; fx.near = P.near; fx.glitch = opt.calm ? 0 : P.glitch; fx.flash = P.flash * (opt.calm ? .4 : 1); fx.drown = P.drown; fx.black = P.black; }
  if (cine) cine.grade(fx, dt); const sp = parts.sparks.material.uniforms; if (g) sp.uAt.value.copy(R.position).setY(R.position.y + .2); sp.uAmt.value = g && !opt.calm && mode !== 'title' ? clamp((1 - gd / 11) * .1 + fx.glitch * .35, 0, .5) : 0; parts.sparks.visible = sp.uAmt.value > .005; parts.burn.visible = burnAge < 3;

  if (playing) { HS.x = cam.position.x; HS.y = cam.position.y; HS.z = cam.position.z; HS.yaw = cam.rotation.y; HS.dread = fx.dread; HS.ghost = g && R.visible ? g : null; if (g) g.y = R.position.y; HS.indoor = roofed(tileAt(me.x, me.z)); HS.low = me.state === 'down' ? 2 : me.crouch ? 1 : 0; HS.water = clamp((me.z - 44) / 24, 0, 1) * 1.6; sound.update(dt, HS); if (mode === 'play') drawHud(dt); }
  else if (sound.ctx) { HS.x = 28; HS.y = 2; HS.z = 26; HS.yaw = 0; HS.dread = 0; HS.ghost = null; HS.indoor = false; HS.low = HS.water = 0; sound.update(dt, HS); }
}
// one of each, reused every frame
const G0 = { x: 0, y: 0, z: 0, yaw: 0, mode: 'patrol' }, SP = { x: 0, y: 0, z: 0 }, HD = {}, HS = {}; let LN = 0, WN = 0, dragT = 0, puff = 1, roomK = 1;
function put3(p, c, i) { if (LN < LIGHTS) { L.uLP.value[LN].copy(p); L.uLC.value[LN].set(c.r, c.g, c.b).multiplyScalar(i); LN++; } }
function wake(x, z, k, dt) { if (WN >= WAKE) return; const w = L.uWake.value[WN++]; if (Math.abs(w.x - x) + Math.abs(w.y - z) > 6) { w.x = x; w.y = z; } w.x = damp(w.x, x, 6, dt); w.y = damp(w.y, z, 6, dt); w.z = damp(w.z, k, 2, dt); }
const put = (e, v) => { if (e.textContent !== v) e.textContent = v; };
let ctxT = 0, ctx = null;
function drawHud(dt) {
  { const down = me.state === 'down' && !cine && !me.held, gone = me.state === 'taken' && !cine, cl = document.body.classList; cl.toggle('fallen', down); cl.toggle('gone', gone); $('curse').hidden = !down; if (down) { const c = $('curse').children; put(c[0], String(Math.max(0, me.bleed || 0))); put(c[1], me.rv > 0 ? 'Someone has your hand' : 'Crawl to the others.'); c[2].style.setProperty('--k', (me.rv || 0) * 100 + '%'); }
    const w = gone && deadT <= 0 ? watched() : null; $('spirit').hidden = !w; if (w) { const c = $('spirit').children; put(c[0], `Following ${w.name}`); put(c[1], [...mates.values()].filter(m => m.st !== 'taken').length > 1 ? (input.touch ? 'Next: follow someone else' : 'E: follow someone else') : ''); } }
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').classList.remove('on'); if ((ctxT -= dt) <= 0) { ctxT = .08; ctx = context(); } const c = ctx, p = $('prompt'); p.hidden = !c; if (c) { put($('ptext'), c.t); $('pkey').hidden = c.idle === 1; $('pbar').style.width = (c.p || 0) * 100 + '%'; } put($('bUse'), me.state === 'taken' ? 'Next' : c?.b || 'Use'); $('bUse').classList.toggle('hot', !!c && !c.idle); $('bLamp').classList.toggle('hot', me.lantern); $('bFlare').hidden = !me.flares; $('bStone').classList.toggle('rest', me.rest > 0); $('bCrouch').classList.toggle('hot', me.crouch); put($('flareN'), String(me.flares || 0)); put($('stoneN'), me.rest > 0 ? `${me.rest}s` : 'ready'); $('low').hidden = !me.crouch;
  $('stamina').style.opacity = me.stamina < .99 ? .8 : 0; const st = $('stamina').firstElementChild; st.style.width = me.stamina * 100 + '%'; st.style.background = me.winded ? '#c4573f' : ''; const h = 8 + 52 * (1 - fx.dread), [b, f] = $('candle').children; b.style.height = h + 'px'; f.style.bottom = h - 2 + 'px'; f.style.transform = `scale(${1 + Math.sin(time * 13) * .07},${1 + Math.sin(time * 9) * .1}) rotate(${Math.sin(time * 7) * (3 + fx.dread * 16)}deg)`;
  for (const m of marks) { m.t -= dt; const q = m.mine ? null : mates.get(m.id); if (m.mine) { m.el.style.left = '50%'; m.el.style.top = '78%'; } else { V.set(q?.x ?? m.x, floorY(q?.x ?? m.x, q?.z ?? m.z) + 2.05, q?.z ?? m.z).project(cam); let x = V.x, y = V.y; if (V.z > 1) { x = -Math.sign(x) * .9; y = -.1; } m.el.style.left = clamp((x * .5 + .5) * 100, 9, 91) + '%'; m.el.style.top = clamp((.5 - y * .5) * 100, 14, 80) + '%'; } m.el.style.opacity = Math.min(1, m.t); if (m.t <= 0) m.el.remove(); } marks = marks.filter(m => m.t > 0);
}
boot().catch(cannotStart);
