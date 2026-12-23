// Keyboard / mouse / gamepad input with remappable actions and pointer lock.
import { G } from '../globals.js';

export const DEFAULT_KEYS = {
  fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft', crouch: 'ControlLeft', dodge: 'Space',
  reload: 'KeyR', interact: 'KeyE', inventory: 'Tab', map: 'KeyM', flashlight: 'KeyF', pause: 'Escape',
  knife: 'KeyB', perspective: 'KeyV', inspect: 'KeyI', heal: 'KeyH', shoulder: 'KeyQ', next: 'KeyX', w1: 'Digit1', w2: 'Digit2', w3: 'Digit3', w4: 'Digit4', w5: 'Digit5', w6: 'Digit6', w7: 'Digit7', crouch2: 'KeyC',
};
export const ACTION_LABELS = {
  fwd: 'Move forward', back: 'Move back', left: 'Move left', right: 'Move right', sprint: 'Sprint', crouch: 'Crouch', crouch2: 'Crouch (alt)', dodge: 'Dodge',
  reload: 'Reload', interact: 'Interact', inventory: 'Inventory', map: 'Map', flashlight: 'Flashlight', pause: 'Pause', knife: 'Quick knife', perspective: 'Toggle first/third person', inspect: 'Inspect weapon', heal: 'Quick heal', shoulder: 'Swap shoulder', next: 'Next weapon',
  w1: 'Weapon slot 1', w2: 'Weapon slot 2', w3: 'Weapon slot 3', w4: 'Weapon slot 4', w5: 'Weapon slot 5', w6: 'Weapon slot 6', w7: 'Weapon slot 7',
};

export class Input {
  constructor(el) {
    this.el = el;
    this.keys = new Set(); this.pressed = new Set();
    this.mouse = { dx: 0, dy: 0, left: false, right: false, leftPressed: false, rightPressed: false, wheel: 0, x: innerWidth / 2, y: innerHeight / 2 };
    this.locked = false; this.enabled = true; this.capture = null;
    this.pad = null; this.padPrev = []; this.padState = { lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0 };
    this.toggles = { aim: false, sprint: false };
    addEventListener('keydown', e => {
      if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code); return; }
      const k = this.norm(e.code);
      if (['Tab', 'Space', 'ControlLeft', 'Escape', 'AltLeft', 'Quote', 'Slash', 'F1'].includes(k) || (e.ctrlKey && this.locked) || Object.values(G.settings?.keys || {}).includes(k)) { if (!(e.ctrlKey && (k === 'KeyR' || k === 'KeyI') && !this.locked)) e.preventDefault(); }
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
    });
    addEventListener('keyup', e => this.keys.delete(this.norm(e.code)));
    addEventListener('blur', () => { this.keys.clear(); this.mouse.left = this.mouse.right = false; if (this.onBlur) this.onBlur(); });
    addEventListener('mousedown', e => {
      if (e.button === 0) { this.mouse.left = true; this.mouse.leftPressed = true; }
      if (e.button === 2) { this.mouse.right = true; this.mouse.rightPressed = true; }
    });
    addEventListener('mouseup', e => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
    addEventListener('mousemove', e => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (this.locked) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } });
    addEventListener('wheel', e => { this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.el;
      if (!this.locked && this.onUnlock) this.onUnlock();
    });
  }
  norm(c) { return c === 'ControlRight' ? 'ControlLeft' : c === 'ShiftRight' ? 'ShiftLeft' : c; }
  lock() {
    if (this.locked) return;
    try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(() => { try { this.el.requestPointerLock(); } catch (e) {} }); }
    catch (e) { try { this.el.requestPointerLock(); } catch (e2) {} }
    if (document.fullscreenElement && navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock().catch(() => {});
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  key(a) { return (G.settings?.keys || DEFAULT_KEYS)[a] || DEFAULT_KEYS[a]; }
  // --- action layer (keyboard + gamepad) ---
  act(a) { if (!this.enabled) return false; return this.keys.has(this.key(a)) || this.padDown(a); }
  actHit(a) { if (!this.enabled) return false; return this.pressed.has(this.key(a)) || this.padHit(a); }
  take(a) { const k = this.key(a); const h = this.pressed.has(k) || this.padHit(a); this.pressed.delete(k); if (this.padTaken) this.padTaken.add(a); return h; }
  // raw key helpers (menus)
  down(code) { return this.enabled && this.keys.has(code); }
  hit(code) { return this.enabled && this.pressed.has(code); }
  takeKey(code) { const h = this.pressed.has(code); this.pressed.delete(code); return h; }
  aimHeld() { return this.mouse.right || this.padState.lt > 0.4; }
  fireHeld() { return this.mouse.left || this.padState.rt > 0.4; }
  firePressed() { return this.mouse.leftPressed || this.padHit('fire'); }
  // gamepad mapping (standard layout)
  static PADMAP = { dodge: 0, interact: 2, reload: 1, crouch: 11, sprint: 10, flashlight: 12, inventory: 8, pause: 9, knife: 5, next: 4, map: 13, shoulder: 3, fire: -7, aim: -6, confirm: 0, back: 1 };
  padDown(a) { const p = this.pad; if (!p) return false; const i = Input.PADMAP[a]; if (i == null) return false; if (i < 0) return (p.buttons[-i]?.value || 0) > 0.4; return !!p.buttons[i]?.pressed; }
  padHit(a) { const p = this.pad; if (!p || (this.padTaken && this.padTaken.has(a))) return false; const i = Input.PADMAP[a]; if (i == null) return false; const idx = i < 0 ? -i : i; const now = (p.buttons[idx]?.value || 0) > 0.4; return now && !this.padPrev[idx]; }
  pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; this.pad = null;
    for (const p of pads) if (p && p.connected) { this.pad = p; break; }
    const s = this.padState; if (!this.pad) { s.lx = s.ly = s.rx = s.ry = s.lt = s.rt = 0; return; }
    const dz = v => Math.abs(v) < 0.18 ? 0 : v;
    s.lx = dz(this.pad.axes[0] || 0); s.ly = dz(this.pad.axes[1] || 0); s.rx = dz(this.pad.axes[2] || 0); s.ry = dz(this.pad.axes[3] || 0);
    s.lt = this.pad.buttons[6]?.value || 0; s.rt = this.pad.buttons[7]?.value || 0;
  }
  rumble(strong = 0.5, ms = 120) {
    if (!G.settings?.vibration || !this.pad || !this.pad.vibrationActuator) return;
    try { this.pad.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 }); } catch (e) {}
  }
  endFrame() {
    this.pressed.clear();
    this.mouse.dx = this.mouse.dy = 0; this.mouse.wheel = 0;
    this.mouse.leftPressed = this.mouse.rightPressed = false;
    if (this.pad) this.padPrev = this.pad.buttons.map(b => (b.value || 0) > 0.4);
    this.padTaken = new Set();
  }
}
