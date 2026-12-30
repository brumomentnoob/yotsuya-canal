// One intent, three bodies: mouse + keyboard, drag-look mouse (when pointer lock is refused), and thumbs.
const $ = id => document.getElementById(id);
export const isTouch = () => matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);

export class Input {
  constructor(canvas, on) { // on: {use, lamp, flare, stone, crouch, ping, pause, talk, wheel}
    this.c = canvas; this.on = on; this.keys = new Set(); this.mx = this.my = 0; this.dx = this.dy = 0; this.run = false; this.hold = false; this.breath = false; this.active = false; this.sens = 1; this.locked = false; this.wheel = null; this.touch = isTouch(); this.look = null; this.stick = null; this.runLock = false;
    const K = { KeyF: 'lamp', KeyQ: 'flare', KeyG: 'stone', KeyC: 'crouch' };
    addEventListener('keydown', e => {
      if (!this.active || /INPUT|SELECT/.test(e.target.tagName)) return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); this.setTouch(false); if (e.repeat) return; this.keys.add(e.code);
      if (e.code === 'KeyE') { this.hold = true; on.use(); } else if (K[e.code]) on[K[e.code]](); else if (e.code === 'KeyV') on.talk(true); else if (e.code === 'KeyT') this.openWheel(); else if (/^Digit[123]$/.test(e.code)) on.ping(['here', 'run', 'quiet'][e.code[5] - 1]); else if (e.code === 'KeyP' || (e.code === 'Escape' && !this.locked)) on.pause();
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (e.code === 'KeyE') this.hold = false; if (e.code === 'KeyV') on.talk(false); if (e.code === 'KeyT') this.closeWheel(true); });
    addEventListener('blur', () => this.release());
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === canvas; if (was && !this.locked && this.active) on.pause(); });
    addEventListener('mousemove', e => { if (!this.active || !this.locked) return; if (this.wheel) { this.wheel.x += e.movementX; this.wheel.y += e.movementY; this.pickWheel(); return; } this.turn(e.movementX * .0021, e.movementY * .0021); });
    canvas.addEventListener('pointerdown', e => {
      if (!this.active) return; if (e.pointerType === 'touch') { this.setTouch(true); this.down(e); return; }
      this.setTouch(false); if (!this.locked && e.button === 0) { this.lock(); this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; }
    });
    addEventListener('pointermove', e => this.move(e)); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => this.up(e));
    const press = (id, down, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { /* already released */ } b.classList.add('on'); down(); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { b.classList.remove('on'); up?.(); }); };
    press('bUse', () => { this.hold = true; on.use(); }, () => { this.hold = false; }); press('bLamp', on.lamp); press('bBreath', () => { this.breath = true; }, () => { this.breath = false; }); press('bFlare', on.flare); press('bStone', on.stone); press('bCrouch', on.crouch); press('bTalk', () => on.talk(true), () => on.talk(false)); press('bMenu', on.pause);
    press('bPing', () => { $('wheel').hidden = !$('wheel').hidden; }); press('bRun', () => { this.runLock = !this.runLock; }, () => $('bRun').classList.toggle('on', this.runLock));
    $('wheel').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { $('wheel').hidden = true; on.ping(b.dataset.p); }));
    document.addEventListener('contextmenu', e => this.active && e.preventDefault()); document.addEventListener('gesturestart', e => e.preventDefault());
  }
  setTouch(t) { if (this.touch === t) return; this.touch = t; this.on.mode?.(t); }
  lock() { if (this.touch) return; try { const p = this.c.requestPointerLock(); p?.catch?.(() => {}); } catch { /* sandboxed page: drag to look instead */ } }
  turn(x, y) { this.dx -= x * this.sens; this.dy -= y * this.sens; }
  down(e) {
    if (e.clientX < innerWidth * .42 && e.clientY > innerHeight * .3 && !this.stick) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = $('stick'); s.style.left = e.clientX - 62 + 'px'; s.style.top = e.clientY - 62 + 'px'; s.style.bottom = 'auto'; }
    else if (!this.look) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  move(e) {
    if (this.stick?.id === e.pointerId) { let x = (e.clientX - this.stick.x) / 52, y = (e.clientY - this.stick.y) / 52; const l = Math.hypot(x, y); this.push = l > 1.55; if (l > 1) { x /= l; y /= l; } this.mx = x; this.my = y; $('stick').firstElementChild.style.transform = `translate(${x * 42}px,${y * 42}px)`; }
    else if (this.look?.id === e.pointerId && !this.locked && this.active) { const k = e.pointerType === 'touch' ? .0062 : .004; this.turn((e.clientX - this.look.x) * k, (e.clientY - this.look.y) * k); this.look.x = e.clientX; this.look.y = e.clientY; }
  }
  up(e) { if (this.stick?.id === e.pointerId) { this.stick = null; this.push = false; this.mx = this.my = 0; const s = $('stick'); s.style = ''; s.firstElementChild.style.transform = ''; } if (this.look?.id === e.pointerId) this.look = null; }
  openWheel() { this.wheel = { x: 0, y: 0, pick: null }; $('wheel').hidden = false; }
  pickWheel() { const w = this.wheel, l = Math.hypot(w.x, w.y); if (l > 90) { w.x *= 90 / l; w.y *= 90 / l; } w.pick = l < 22 ? null : w.y < 0 && Math.abs(w.x) < -w.y * 1.4 ? 'here' : w.x < 0 ? 'run' : 'quiet'; $('wheel').querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.p === w.pick)); }
  closeWheel(send) { if (!this.wheel) return; const p = this.wheel.pick; this.wheel = null; $('wheel').hidden = true; $('wheel').querySelectorAll('.sel').forEach(b => b.classList.remove('sel')); if (send && p) this.on.ping(p); }
  release() { this.keys.clear(); this.hold = this.breath = false; this.mx = this.my = 0; this.stick = this.look = null; this.push = false; this.closeWheel(false); this.on.talk(false); }
  setActive(a) { this.active = a; if (a) this.lock(); else { this.release(); if (this.locked) document.exitPointerLock(); } }
  read() {
    const k = this.keys, h = (...c) => c.some(x => k.has(x)) ? 1 : 0; let x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft') + this.mx, y = h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp') + this.my; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .12) x = y = 0;
    if (!l) { this.runLock = false; if (this.touch) $('bRun').classList.remove('on'); } const o = { x, y, dx: this.dx, dy: this.dy, run: !!(h('ShiftLeft', 'ShiftRight') || this.runLock || this.push), hold: this.hold, breath: this.breath || k.has('Space') }; this.dx = this.dy = 0; return o;
  }
}
