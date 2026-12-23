// DOM user interface: HUD, menus, settings, inventory, map, files, puzzles, save/load, extras, endings.
import * as THREE from 'three';
import { G, clamp, rand, wait } from '../globals.js';
import { ITEMS, makeItemMesh } from '../models/items.js';
import { WEAPONS, WEAPON_ORDER } from '../game/weapons.js';
import * as story from '../game/story.js';
import * as SAVE from '../game/save.js';
import { ACTION_LABELS, DEFAULT_KEYS } from '../core/input.js';
import { ZONES } from '../levels/index.js';
import { Grid } from '../game/world.js';
import { buildHumanoid } from '../models/humanoid.js';
import { Horror } from '../game/cutscene.js';

const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nl = s => esc(s).replace(/\n/g, '<br>');
export const keyName = c => !c ? '—' : c.replace(/^Key/, '').replace(/^Digit/, '').replace(/Left$/, '').replace(/Right$/, ' R').replace('Control', 'Ctrl').replace('Escape', 'Esc').replace('Arrow', '');
const fmtTime = s => { s = Math.floor(s || 0); const hh = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60; return (hh ? hh + ':' : '') + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0'); };
const fmtDate = t => t ? new Date(t).toLocaleString() : '';
const PERSP = { fps: { name: 'FIRST-PERSON', short: 'First-Person' }, tps: { name: 'THIRD-PERSON', short: 'Third-Person' } };
const isRoomCh = c => c >= 'a' && c <= 'z';
const isDoorCh = c => c === 'D' || (c >= '0' && c <= '9');

export class UI {
  constructor() {
    this.root = document.getElementById('ui');
    this.stack = [];
    const R = this.root;
    // ---- HUD
    this.hud = h('div', 'hud hidden'); R.appendChild(this.hud);
    this.hpBox = h('div', 'hp', '<canvas width="220" height="64"></canvas><div class="hp-label">FINE</div>'); this.hud.appendChild(this.hpBox);
    this.ecg = this.hpBox.querySelector('canvas').getContext('2d'); this.ecgX = 0; this.ecgPts = []; this.ecgPhase = 0;
    this.wpn = h('div', 'wpn', '<img><div><div class="wname"></div><div class="ammo"><b></b><span></span></div></div>'); this.hud.appendChild(this.wpn);
    this.xh = h('div', 'xhair', '<i class="t"></i><i class="b"></i><i class="l"></i><i class="r"></i><i class="dot"></i>'); this.hud.appendChild(this.xh);
    this.promptEl = h('div', 'prompt'); this.hud.appendChild(this.promptEl);
    this.objEl = h('div', 'obj'); this.hud.appendChild(this.objEl);
    this.msgs = h('div', 'msgs'); this.hud.appendChild(this.msgs);
    this.hintEl = h('div', 'hintbox'); this.hud.appendChild(this.hintEl);
    this.roomEl = h('div', 'roomname'); this.hud.appendChild(this.roomEl);
    this.bossEl = h('div', 'boss hidden', '<div class="bname"></div><div class="bbar"><i></i></div>'); this.hud.appendChild(this.bossEl);
    this.timerEl = h('div', 'timer hidden'); this.hud.appendChild(this.timerEl);
    this.flashEl = h('div', 'flashtext'); this.hud.appendChild(this.flashEl);
    this.struggleEl = h('div', 'struggle hidden', '<div>STRUGGLE! — mash <b>E</b> / <b>Space</b> / <b>LMB</b></div><div class="sbar"><i></i></div>'); this.hud.appendChild(this.struggleEl);
    this.pnote = h('div', 'pnote'); this.hud.appendChild(this.pnote);
    this.saveEl = h('div', 'saveicon', '● CHECKPOINT'); this.hud.appendChild(this.saveEl);
    this.hideEl = h('div', 'hiding hidden', '<span>HIDING — press E or Space to leave</span>'); R.appendChild(this.hideEl);
    this.lockEl = h('div', 'lockhint hidden', 'Click to control the camera'); this.hud.appendChild(this.lockEl);
    this.dmgEl = h('div', 'dmgflash'); R.appendChild(this.dmgEl);
    // ---- cinematic layers
    this.lbT = h('div', 'lb top'); this.lbB = h('div', 'lb bottom'); R.appendChild(this.lbT); R.appendChild(this.lbB);
    this.subs = h('div', 'subs'); R.appendChild(this.subs);
    this.dline = h('div', 'dline hidden'); R.appendChild(this.dline);
    this.card = h('div', 'card'); R.appendChild(this.card);
    this.toasts = h('div', 'toasts'); R.appendChild(this.toasts);
    this.fadeEl = h('div', 'fade'); R.appendChild(this.fadeEl);
    // ---- screens
    this.layer = h('div', 'layer hidden'); R.appendChild(this.layer);
    this.layer.appendChild(h('div', 'navhint', '↑ ↓ ← → / WASD  select &nbsp;·&nbsp; Enter / Space  confirm &nbsp;·&nbsp; Esc  back'));
    addEventListener('keydown', e => this.onKey(e));
    this.hoverSound = e => { if (e.target.classList && e.target.classList.contains('btn') && !e.target.disabled) G.audio.ui('move'); };
    this.root.addEventListener('mouseover', this.hoverSound);
    this.snapCache = {};
  }

  // =============================================================== screen stack
  push(el, onBack) {
    this.layer.classList.remove('hidden');
    for (const s of this.stack) s.el.classList.add('hidden');
    this.layer.appendChild(el); this.stack.push({ el, onBack });
    el.classList.add('enter'); requestAnimationFrame(() => el.classList.remove('enter'));
    this.autoFocus(el);
    return el;
  }
  pop(silent) {
    const s = this.stack.pop(); if (s) s.el.remove();
    if (!silent) G.audio.ui('back');
    const top = this.stack[this.stack.length - 1];
    if (top) { top.el.classList.remove('hidden'); if (top.refresh) top.refresh(); const f = top.el.querySelector('.btn:not([disabled])'); if (f) f.focus({ preventScroll: true }); }
    else { this.layer.classList.add('hidden'); this.onEmpty(); }
  }
  onEmpty() {
    if (G.save && ['paused', 'inventory', 'modal'].includes(G.state)) { G.state = this.resumeState || 'play'; this.resumeState = null; if (G.state === 'play') G.input.lock(); }
  }
  back() { const top = this.stack[this.stack.length - 1]; if (!top) return; if (top.onBack === false) return; if (top.onBack) top.onBack(); else this.pop(); }
  closeAll() { while (this.stack.length) this.stack.pop().el.remove(); this.layer.classList.add('hidden'); }
  // enter a modal from gameplay (freezes the world)
  beginModal() { if (G.state === 'play' || G.state === 'cutscene') { this.resumeState = G.state === 'cutscene' ? 'cutscene' : 'play'; G.state = 'modal'; G.input.unlock(); } }
  panel(title, cls = '') {
    const p = h('div', 'panel ' + cls); if (title) p.appendChild(h('h2', '', esc(title))); return p;
  }
  btn(label, fn, cls = '', disabled = false) {
    const b = h('button', 'btn ' + cls, label); b.disabled = disabled;
    b.onclick = e => { e.stopPropagation(); if (b.disabled) return; G.audio.init(); G.audio.ui('select'); fn(b); }; return b;
  }
  onKey(e) {
    if (G.input.capture) return;
    const consumed = this.handleKey(e);
    // keys handled by the UI must not also reach gameplay on the next frame
    if (consumed || this.stack.length) G.input.pressed.delete(G.input.norm(e.code));
  }
  handleKey(e) {
    if (this.dlineWait && ['KeyE', 'Space', 'Enter', G.settings.keys.interact].includes(e.code)) { e.preventDefault(); const f = this.dlineWait; this.dlineWait = null; f(); return true; }
    if (this.docWait && ['KeyE', 'Space', 'Enter', 'Escape', G.settings.keys.interact].includes(e.code)) { e.preventDefault(); const f = this.docWait; this.docWait = null; f(); return true; }
    if (!this.stack.length) return;
    const top = this.stack[this.stack.length - 1];
    if (top.keys && top.keys(e) === true) { e.preventDefault(); return true; }
    if (e.code === 'Escape' || (e.code === 'Tab' && top.tabClose) || (e.code === G.settings.keys.map && top.mapClose)) { e.preventDefault(); this.back(); return true; }
    const ae = document.activeElement, inTop = ae && top.el.contains(ae) && ae !== top.el;
    const dirs = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
    const dir = dirs[e.code];
    if (dir) {
      // sliders and dropdowns: Left/Right change the value, Up/Down move on
      if (inTop && (dir === 'left' || dir === 'right') && ae.tagName === 'INPUT' && ae.type === 'range') {
        e.preventDefault(); const st = +ae.step || 1; ae.value = clamp(+ae.value + (dir === 'right' ? st : -st), +ae.min, +ae.max);
        ae.dispatchEvent(new Event('input', { bubbles: true })); ae.dispatchEvent(new Event('change', { bubbles: true })); G.audio.ui('move'); return true;
      }
      if (inTop && (dir === 'left' || dir === 'right') && ae.tagName === 'SELECT') {
        e.preventDefault(); const n = ae.options.length; ae.selectedIndex = (ae.selectedIndex + (dir === 'right' ? 1 : -1) + n) % n;
        ae.dispatchEvent(new Event('change', { bubbles: true })); G.audio.ui('move'); return true;
      }
      if (e.code.startsWith('Key') && ae && ae.tagName === 'INPUT' && ae.type === 'text') return;
      e.preventDefault(); this.moveFocus(dir); return true;
    }
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') {
      if (inTop && (ae.tagName === 'BUTTON' || ae.type === 'checkbox')) {
        e.preventDefault(); if (e.repeat) return true;
        this.lastFocusRect = ae.getBoundingClientRect(); this.lastFocusTop = top; ae.click();
        requestAnimationFrame(() => this.refocus()); return true;
      }
      if (!inTop) { e.preventDefault(); this.refocus(); return true; }
    }
  }
  focusables(top) {
    return [...top.el.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]')].filter(x => x.offsetParent && !x.closest('.hidden'));
  }
  // spatial navigation: pick the nearest focusable element in the pressed direction
  moveFocus(d) {
    const top = this.stack[this.stack.length - 1]; if (!top) return;
    if (typeof d === 'number') d = d > 0 ? 'down' : 'up';
    const list = this.focusables(top); if (!list.length) return;
    const ae = document.activeElement;
    // focus lost (e.g. the screen re-rendered): continue from where the highlight last was
    if (!list.includes(ae)) { this.refocus(); G.audio.ui('move'); return; }
    const from = ae.getBoundingClientRect();
    const cx = from.left + from.width / 2, cy = from.top + from.height / 2;
    let best = null, bestScore = Infinity;
    for (const el of list) {
      if (el === ae) continue;
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const dx = x - cx, dy = y - cy;
      let main, cross;
      // cross distance = gap between the two boxes on the other axis (0 when they overlap)
      const gapX = Math.max(0, r.left - from.right, from.left - r.right), gapY = Math.max(0, r.top - from.bottom, from.top - r.bottom);
      if (d === 'down') { main = r.top - (from.bottom - 2); cross = gapX; if (y <= cy + 2) continue; }
      else if (d === 'up') { main = (from.top + 2) - r.bottom; cross = gapX; if (y >= cy - 2) continue; }
      else if (d === 'right') { main = r.left - (from.right - 2); cross = gapY; if (x <= cx + 2) continue; }
      else { main = (from.left + 2) - r.right; cross = gapY; if (x >= cx - 2) continue; }
      // vertical moves prefer the next row first; small tie-break on centre offset
      const score = Math.max(0, main) * (d === 'up' || d === 'down' ? 3 : 1) + cross * 2 + Math.abs(d === 'up' || d === 'down' ? dx : dy) * 0.05;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    // nothing further that way: wrap vertical movement around to the other end
    if (!best && d === 'down') best = list[0];
    if (!best && d === 'up') best = list[list.length - 1];
    if (best) this.setFocus(best);
  }
  setFocus(el) {
    if (this.kbEl && this.kbEl !== el) this.kbEl.classList.remove('kbfocus');
    el.focus({ preventScroll: false }); el.classList.add('kbfocus'); this.kbEl = el;
    if (!el._kbBlur) { el._kbBlur = true; el.addEventListener('blur', () => el.classList.remove('kbfocus')); }
    this.lastFocusRect = el.getBoundingClientRect(); this.lastFocusTop = this.stack[this.stack.length - 1];
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); G.audio.ui('move');
  }
  padNav() {
    const I = G.input, p = I.pad; if (!p || !this.stack.length) return;
    const hit = i => (p.buttons[i]?.pressed) && !I.padPrev[i];
    if (hit(13)) this.moveFocus('down'); if (hit(12)) this.moveFocus('up'); if (hit(14)) this.moveFocus('left'); if (hit(15)) this.moveFocus('right');
    if (hit(0) && document.activeElement && document.activeElement.click) document.activeElement.click();
    if (hit(1)) this.back();
  }

  // =============================================================== HUD
  showHUD(on) { this.hud.classList.toggle('hidden', !on); }
  frame(dt) {
    if (!G.save) return;
    const P = G.player, frac = clamp(P.hp / P.maxHp, 0, 1);
    const st = P.dead ? 'DEAD' : frac > 0.66 ? 'FINE' : frac > 0.3 ? 'CAUTION' : 'DANGER';
    const lbl = this.hpBox.querySelector('.hp-label'); if (lbl.textContent !== st) { lbl.textContent = st; this.hpBox.dataset.st = st.toLowerCase(); }
    this.drawECG(dt, frac, P.dead);
    // crosshair
    const W = G.weapons, aim = P.aiming && G.state === 'play';
    const w = W.current; const spread = w && w.spread != null ? (w.spread + W.bloom) * (1.6 - W.focus * 0.9) : 0.02;
    const px = clamp(spread * 700, 4, 60);
    this.xh.style.setProperty('--gap', px + 'px');
    this.xh.classList.toggle('on', aim && w.type !== 'throw');
    this.xh.classList.toggle('dotonly', !aim && G.cam.blend > 0.6 && G.state === 'play');
    this.lockEl.classList.toggle('hidden', !(G.state === 'play' && !G.input.locked));
    this.hud.classList.toggle('cine', G.state === 'cutscene');
  }
  drawECG(dt, frac, dead) {
    const c = this.ecg, W = 220, H = 64; const col = dead ? '#555' : frac > 0.66 ? getComputedStyle(this.hpBox).getPropertyValue('--fine') : frac > 0.3 ? getComputedStyle(this.hpBox).getPropertyValue('--caution') : getComputedStyle(this.hpBox).getPropertyValue('--danger');
    const bpm = dead ? 0 : 60 + (1 - frac) * 70; this.ecgPhase += dt * bpm / 60;
    const ph = this.ecgPhase % 1; let y = 0;
    if (!dead) { if (ph < 0.08) y = Math.sin(ph / 0.08 * Math.PI) * 4; else if (ph > 0.14 && ph < 0.17) y = -5; else if (ph >= 0.17 && ph < 0.21) y = 26 * (frac < 0.3 ? 0.7 : 1); else if (ph >= 0.21 && ph < 0.24) y = -9; else if (ph > 0.4 && ph < 0.55) y = Math.sin((ph - 0.4) / 0.15 * Math.PI) * 6; }
    this.ecgX = (this.ecgX + dt * 90) % W;
    this.ecgPts.push([this.ecgX, H / 2 - y]); if (this.ecgPts.length > 400) this.ecgPts.shift();
    c.clearRect(0, 0, W, H); c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 1;
    for (let x = 0; x < W; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    c.strokeStyle = col.trim() || '#5f5'; c.lineWidth = 2; c.shadowColor = c.strokeStyle; c.shadowBlur = 6; c.beginPath();
    let prev = null; for (const p of this.ecgPts) { if (prev && p[0] < prev[0]) { c.stroke(); c.beginPath(); c.moveTo(p[0], p[1]); } else if (!prev) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); prev = p; }
    c.stroke(); c.shadowBlur = 0;
    // erase gap ahead of the pen
    c.clearRect(this.ecgX + 2, 0, 18, H);
  }
  updateHUD() {
    if (!G.save || !G.weapons) return;
    const W = G.weapons, w = W.current; if (!w) return;
    const img = this.wpn.querySelector('img'); const src = G.icons && G.icons[w.item || w.id];
    if (src) { if (img.getAttribute('src') !== src) img.src = src; img.style.visibility = 'visible'; } else img.style.visibility = 'hidden';
    this.wpn.querySelector('.wname').textContent = w.name;
    const b = this.wpn.querySelector('.ammo b'), s = this.wpn.querySelector('.ammo span');
    if (w.type === 'gun') { const m = W.mag(w.id); b.textContent = m; b.className = m === 0 ? 'empty' : m <= Math.ceil(w.mag / 4) ? 'low' : ''; s.textContent = ' / ' + W.reserve(w); }
    else if (w.type === 'throw') { b.textContent = W.reserve(w); b.className = ''; s.textContent = ''; }
    else { b.textContent = '∞'; b.className = ''; s.textContent = ''; }
  }
  prompt(label) {
    if (label === this.lastPrompt) return; this.lastPrompt = label;
    if (!label) { this.promptEl.classList.remove('on'); return; }
    this.promptEl.innerHTML = `<kbd>${esc(keyName(G.settings.keys.interact))}</kbd> ${esc(label)}`; this.promptEl.classList.add('on');
  }
  msg(text) {
    const m = h('div', 'msg', esc(text)); this.msgs.appendChild(m);
    while (this.msgs.children.length > 4) this.msgs.firstChild.remove();
    setTimeout(() => m.classList.add('out'), 4200); setTimeout(() => m.remove(), 5000);
  }
  hint(text) {
    if (!G.settings.hints) return;
    this.hintEl.innerHTML = '<b>HINT</b> ' + esc(text); this.hintEl.classList.add('on'); clearTimeout(this.hintT); this.hintT = setTimeout(() => this.hintEl.classList.remove('on'), 8000);
  }
  flashText(t) { this.flashEl.textContent = t; this.flashEl.classList.remove('on'); void this.flashEl.offsetWidth; this.flashEl.classList.add('on'); }
  roomName(n) { this.roomEl.textContent = n; this.roomEl.classList.remove('on'); void this.roomEl.offsetWidth; this.roomEl.classList.add('on'); }
  pickupBanner(id, qty) {
    const d = ITEMS[id]; if (!d) return; if (G.save) G.save.stats.items++;
    const b = h('div', 'msg pick', `<img src="${G.icons?.[id] || ''}"><span>Obtained <b>${esc(d.name)}</b>${qty > 1 ? ' ×' + qty : ''}</span>`);
    this.msgs.appendChild(b); while (this.msgs.children.length > 4) this.msgs.firstChild.remove();
    setTimeout(() => b.classList.add('out'), 4200); setTimeout(() => b.remove(), 5000);
  }
  objective(text, optional) {
    this.objEl.innerHTML = `<small>${optional ? 'OPTIONAL OBJECTIVE' : 'NEW OBJECTIVE'}</small>${esc(text)}`;
    this.objEl.classList.remove('on'); void this.objEl.offsetWidth; this.objEl.classList.add('on'); G.audio.ui('beep');
    clearTimeout(this.objT); this.objT = setTimeout(() => this.objEl.classList.remove('on'), 7000);
  }
  damageFlash(a) { G.flashDamage && G.flashDamage(a); if (G.settings.damageInd === false) return; this.dmgEl.style.opacity = Math.min(0.7, a * (G.settings.reduceFlash ? 0.25 : 0.7)); clearTimeout(this.dmgT); this.dmgT = setTimeout(() => this.dmgEl.style.opacity = 0, 90); }
  struggle(on) { this.struggleEl.classList.toggle('hidden', !on); if (on) this.struggleEl.querySelector('b').textContent = keyName(G.settings.keys.interact); }
  struggleProgress(p) { this.struggleEl.querySelector('i').style.width = clamp(p, 0, 1) * 100 + '%'; }
  bossBar(frac, name) {
    if (frac == null) { this.bossEl.classList.add('hidden'); return; }
    this.bossEl.classList.remove('hidden'); if (name) this.bossEl.querySelector('.bname').textContent = name;
    this.bossEl.querySelector('i').style.width = clamp(frac, 0, 1) * 100 + '%';
  }
  timer(sec, label) {
    if (sec == null) { this.timerEl.classList.add('hidden'); return; }
    this.timerEl.classList.remove('hidden'); this.timerEl.innerHTML = `<small>${esc(label || '')}</small>${fmtTime(sec)}.${String(Math.floor((sec % 1) * 10))}`; this.timerEl.classList.toggle('urgent', sec < 30);
  }
  letterbox(on) { this.lbT.classList.toggle('on', on); this.lbB.classList.toggle('on', on); this.hud.classList.toggle('cine', on); }
  subtitle(name, text) {
    if (!name && !text) { this.subs.classList.remove('on'); return; }
    if (!G.settings.subtitles) { this.subs.classList.remove('on'); return; }
    const S = G.settings; const lab = name && S.speakerLabels !== false ? `<b>${esc(name)}</b>` : '';
    this.subs.innerHTML = `<span>${lab}${nl(text)}</span>`; this.subs.classList.add('on');
  }
  fade(out, t = 0.8) { this.fadeEl.style.transition = `opacity ${t}s ease`; this.fadeEl.style.opacity = out ? 1 : 0; }
  chapterCard(t, sub) {
    this.card.innerHTML = `<div class="ct">${esc(t)}</div><div class="cs">${esc(sub || '')}</div>`;
    this.card.classList.remove('on'); void this.card.offsetWidth; this.card.classList.add('on');
    clearTimeout(this.cardT); this.cardT = setTimeout(() => this.card.classList.remove('on'), 4200);
  }
  chapterDone(n, title) {
    const s = G.save.stats;
    this.card.innerHTML = `<div class="cs">CHAPTER ${n} COMPLETE</div><div class="ct">${esc(title.toUpperCase())}</div><div class="cstats">Time ${fmtTime(s.time)} · Kills ${s.kills} · Accuracy ${s.shots ? Math.round(s.hits / s.shots * 100) : 0}% · Files ${G.save.files.length}</div>`;
    this.card.classList.remove('on'); void this.card.offsetWidth; this.card.classList.add('on');
    clearTimeout(this.cardT); this.cardT = setTimeout(() => this.card.classList.remove('on'), 4500);
  }
  achievement(a) {
    const t = h('div', 'toast', `<div class="ti">🏆</div><div><small>ACHIEVEMENT UNLOCKED</small><b>${esc(a.name)}</b><span>${esc(a.desc)}</span></div>`);
    this.toasts.appendChild(t); G.audio.ui('success'); setTimeout(() => t.classList.add('out'), 5000); setTimeout(() => t.remove(), 6000);
  }
  perspectiveNote(p) {
    this.pnote.textContent = PERSP[p].name + ' MODE'; this.pnote.classList.remove('on'); void this.pnote.offsetWidth; this.pnote.classList.add('on');
    clearTimeout(this.pnT); this.pnT = setTimeout(() => this.pnote.classList.remove('on'), 1800);
  }
  saveIcon(text = '● CHECKPOINT') { this.saveEl.textContent = text; this.saveEl.classList.remove('on'); void this.saveEl.offsetWidth; this.saveEl.classList.add('on'); }
  hiding(on) { this.hideEl.classList.toggle('hidden', !on); }
  // radio lines don't block; regular dialogue freezes the world and waits for a key
  dialogLine(name, text, radio = false) {
    const S = G.settings, lab = name && S.speakerLabels !== false ? `<b>${esc(name)}</b>` : '';
    this.dline.innerHTML = `${lab}<p>${nl(text)}</p>` + (radio ? '<small class="radio">📻 radio</small>' : `<small>▶ ${esc(keyName(S.keys.interact))} / Space</small>`);
    this.dline.classList.remove('hidden'); this.dline.classList.toggle('radio', radio);
    if (radio) return new Promise(res => { clearTimeout(this.dlT); this.dlT = setTimeout(() => { this.dline.classList.add('hidden'); res(); }, Math.max(2600, text.length * 60)); });
    const prev = G.state; if (prev === 'play') G.state = 'modal';
    return new Promise(res => {
      const done = () => { removeEventListener('mousedown', click); this.dline.classList.add('hidden'); if (G.state === 'modal' && prev === 'play' && !this.stack.length) G.state = 'play'; G.audio.ui('move'); setTimeout(res, 60); };
      const click = e => { if (e.button === 0 && this.dlineWait) { const f = this.dlineWait; this.dlineWait = null; f(); } };
      setTimeout(() => { this.dlineWait = done; addEventListener('mousedown', click); }, 250);
    });
  }

  // =============================================================== boot + main menu
  boot() {
    G.state = 'menu';
    const el = h('div', 'splash', `<div class="logo">CINDER</div><div class="tag">A Halvern survival horror</div>
      <div class="warn">This game contains graphic violence, gore, and sudden frightening sequences.<br>Headphones are recommended — sound tells you where they are.</div>
      <div class="press">CLICK OR PRESS ANY KEY</div>`);
    this.push(el, false);
    const go = () => { removeEventListener('keydown', go); el.removeEventListener('click', go); G.audio.init(); G.audio.setMusic('menu'); G.audio.setEnvironment(true, true, 0); this.pop(true); this.mainMenu(); };
    el.addEventListener('click', go); setTimeout(() => addEventListener('keydown', go), 300);
  }
  mainMenu() {
    this.closeAll(); this.showHUD(false); this.fade(false, 1.2); G.state = 'menu';
    const latest = SAVE.latestSave();
    const p = h('div', 'mainmenu');
    p.appendChild(h('div', 'logo', 'CINDER')); p.appendChild(h('div', 'tag', 'A Halvern survival horror'));
    const list = h('div', 'mm-list'); p.appendChild(list);
    list.append(
      this.btn('New Game', () => this.newGameScreen()),
      this.btn('Continue', () => G.game.loadData(SAVE.latestSave()?.data), '', !latest),
      this.btn('Load Game', () => this.loadScreen()),
      this.btn('Game Mode', () => this.perspectiveScreen()),
      this.btn('Difficulty', () => this.difficultyScreen()),
      this.btn('Settings', () => this.settingsScreen()),
      this.btn('Extras', () => this.extrasScreen()),
      this.btn('Credits', () => this.credits()),
      this.btn('Exit Game', () => this.exitGame()),
    );
    if (latest) p.appendChild(h('div', 'mm-last', `Last save: ${esc(latest.data.zoneName || '')} — ${esc(SAVE.DIFF[latest.data.difficulty]?.short || '')} — ${fmtDate(latest.data.savedAt)}`));
    p.appendChild(h('div', 'mm-foot', 'v1.0 · Built with three.js · All characters, places and events are fictional'));
    this.push(p, false);
  }
  exitGame() {
    this.confirm('Exit the game?', () => {
      window.close();
      setTimeout(() => { this.closeAll(); const p = this.panel('Goodbye'); p.appendChild(h('p', '', 'You can now close this browser tab or window.<br>(Browsers do not allow a page to close a tab it did not open itself.)')); p.appendChild(this.btn('Back to menu', () => this.mainMenu())); this.push(p, false); }, 200);
    });
  }
  confirm(text, yes, no) {
    const p = this.panel('', 'confirm'); p.appendChild(h('p', 'q', esc(text)));
    const row = h('div', 'row'); row.append(this.btn('Yes', () => { this.pop(true); yes(); }), this.btn('No', () => { this.pop(); no && no(); })); p.appendChild(row);
    this.push(p);
  }

  // =============================================================== new game
  newGameScreen() {
    const S = G.settings; const cfg = { perspective: S.perspective || 'tps', difficulty: S.defaultDiff || 'normal', subtitles: S.subtitles !== false, assist: true, extended: false };
    const p = this.panel('New Game', 'wide newgame');
    const grid = h('div', 'ng-grid'); p.appendChild(grid);
    const col1 = h('div', 'ng-col'); col1.appendChild(h('h3', '', 'Camera Perspective'));
    const pcards = h('div', 'pcards'); col1.appendChild(pcards);
    const renderP = () => { pcards.innerHTML = ''; for (const k of ['tps', 'fps']) { const c = this.perspCard(k, cfg.perspective === k, () => { cfg.perspective = k; renderP(); }); pcards.appendChild(c); } };
    renderP();
    col1.appendChild(h('p', 'note', 'You can switch at any time during play with <kbd>V</kbd> or in Settings → Camera. Your campaign keeps everything.'));
    const col2 = h('div', 'ng-col'); col2.appendChild(h('h3', '', 'Difficulty'));
    const dl = h('div', 'difflist'); col2.appendChild(dl); const dd = h('p', 'ddesc'); col2.appendChild(dd);
    const renderD = () => { dl.innerHTML = ''; for (const k of Object.keys(SAVE.DIFF)) { const b = this.btn(SAVE.DIFF[k].label, () => { cfg.difficulty = k; renderD(); }, cfg.difficulty === k ? 'sel' : ''); b.onmouseenter = () => dd.textContent = SAVE.DIFF[k].desc; dl.appendChild(b); } dd.textContent = SAVE.DIFF[cfg.difficulty].desc; };
    renderD();
    col2.appendChild(h('h3', '', 'Options'));
    col2.appendChild(this.toggleRow('Subtitles', () => cfg.subtitles, v => cfg.subtitles = v));
    col2.appendChild(this.toggleRow('Gameplay assistance (aim assist + hints)', () => cfg.assist, v => cfg.assist = v));
    col2.appendChild(this.toggleRow('Extended exploration (+30% supplies, take your time)', () => cfg.extended, v => cfg.extended = v));
    grid.append(col1, col2);
    const row = h('div', 'row end');
    row.append(this.btn('Back', () => this.pop()), this.btn('Begin', () => {
      const go = () => { this.closeAll(); G.game.newGame(cfg); };
      if (SAVE.readSlot('auto')) this.confirm('Starting a new game replaces the current checkpoint (your manual save slots are kept). Continue?', go); else go();
    }, 'primary'));
    p.appendChild(row);
    this.push(p);
  }
  // highlight the first (or currently selected) choice so menus work without a mouse
  autoFocus(el) {
    requestAnimationFrame(() => {
      const top = this.stack[this.stack.length - 1]; if (!top || top.el !== el) return;
      const list = this.focusables(top); const f = list.find(x => x.classList.contains('sel')) || list.find(x => x.classList.contains('btn')) || list[0];
      if (!f) return; if (this.kbEl) this.kbEl.classList.remove('kbfocus');
      f.focus({ preventScroll: true }); f.classList.add('kbfocus'); this.kbEl = f;
      if (!f._kbBlur) { f._kbBlur = true; f.addEventListener('blur', () => f.classList.remove('kbfocus')); }
      this.lastFocusRect = f.getBoundingClientRect(); this.lastFocusTop = top;
    });
  }
  // after a click re-renders a screen, keep the highlight on whatever now sits in the same spot
  refocus() {
    const top = this.stack[this.stack.length - 1]; if (!top) return false;
    const ae = document.activeElement; if (ae && top.el.contains(ae) && ae !== top.el && ae.offsetParent) return true;
    const list = this.focusables(top); if (!list.length) return false;
    let f = null;
    if (this.lastFocusTop === top && this.lastFocusRect) {
      const R = this.lastFocusRect, cx = R.left + R.width / 2, cy = R.top + R.height / 2; let bd = Infinity;
      for (const el of list) { const r = el.getBoundingClientRect(); const d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy); if (d < bd) { bd = d; f = el; } }
    }
    f = f || list[0];
    if (this.kbEl) this.kbEl.classList.remove('kbfocus');
    f.focus({ preventScroll: true }); f.classList.add('kbfocus'); this.kbEl = f;
    if (!f._kbBlur) { f._kbBlur = true; f.addEventListener('blur', () => f.classList.remove('kbfocus')); }
    this.lastFocusRect = f.getBoundingClientRect(); this.lastFocusTop = top; return true;
  }
  perspCard(k, sel, fn) {
    const c = h('button', 'btn pcard' + (sel ? ' sel' : ''));
    const info = k === 'fps'
      ? 'See through Nadia\'s eyes. Full arms and weapon animations, head bob, maximum immersion.<br><small>Mouse: look · RMB: aim down sights · LMB: fire · E: interact</small>'
      : 'Over-the-shoulder camera with the full character visible, camera collision, shoulder swap and adjustable zoom.<br><small>Mouse: orbit · RMB: aim · Q: swap shoulder · LMB: fire</small>';
    c.innerHTML = `<div class="pimg"><img src="${this.perspPreview(k)}"></div><b>${PERSP[k].name}</b><span>${info}</span>`;
    c.onclick = () => { G.audio.ui('select'); fn(); }; return c;
  }
  // rendered preview of each perspective (real 3D render of the game's assets)
  perspPreview(k) {
    if (this.snapCache['p' + k]) return this.snapCache['p' + k];
    try {
      const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0c10); scene.fog = new THREE.FogExp2(0x0a0c10, 0.12);
      scene.add(new THREE.HemisphereLight(0x8090b0, 0x201010, 0.8)); const sl = new THREE.SpotLight(0xfff0d0, 60, 20, 0.6, 0.5, 1.2); sl.position.set(0.3, 1.8, 0.5); sl.target.position.set(0, 1, -6); scene.add(sl, sl.target);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 20), new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.9 })); fl.rotation.x = -Math.PI / 2; fl.position.z = -6; scene.add(fl);
      for (const x of [-1.6, 1.6]) { const wl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 20), new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.9 })); wl.position.set(x, 1.5, -6); scene.add(wl); }
      const z = buildHumanoid({ kind: 'zombie', variant: 2, bloody: 1 }); z.root.position.set(0.3, 0, -4.5); scene.add(z.root); z.lUp.rotation.x = -1.3; z.rUp.rotation.x = -1.2;
      const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.01, 50);
      let extra = null;
      if (k === 'tps') { const p = buildHumanoid({ kind: 'player', skin: '#c99e80', hair: '#2a1a12', pants: '#23262c' }); p.root.rotation.y = Math.PI; scene.add(p.root); p.rUp.rotation.x = -1.5; p.lUp.rotation.x = -1.5; p.lUp.rotation.y = -0.4; const g = makeItemMesh('handgun'); g.rotation.x = Math.PI / 2; g.position.set(0, -0.08, 0.03); p.rHand.add(g); cam.position.set(0.55, 1.6, 1.9); cam.lookAt(0.2, 1.3, -4); }
      else { cam.position.set(0, 1.62, 0.5); cam.lookAt(0.2, 1.45, -4); extra = makeItemMesh('handgun'); extra.position.set(0.12, -0.13, -0.32); extra.rotation.y = Math.PI; cam.add(extra); scene.add(cam); const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.3, 4, 8), new THREE.MeshStandardMaterial({ color: 0x7a2a22 })); arm.rotation.x = Math.PI / 2 - 0.2; arm.position.set(0.14, -0.2, -0.1); cam.add(arm); const arm2 = arm.clone(); arm2.position.x = 0.06; arm2.rotation.z = 0.5; cam.add(arm2); }
      this.snapCache['p' + k] = this.snapshot(scene, cam, 320, 180);
    } catch (e) { console.warn(e); this.snapCache['p' + k] = ''; }
    return this.snapCache['p' + k];
  }
  snapshot(scene, cam, w, hgt) {
    const r = G.renderer; const rt = new THREE.WebGLRenderTarget(w, hgt); rt.texture.colorSpace = THREE.SRGBColorSpace;
    cam.aspect = w / hgt; cam.updateProjectionMatrix(); r.setRenderTarget(rt); r.render(scene, cam);
    const px = new Uint8Array(w * hgt * 4); r.readRenderTargetPixels(rt, 0, 0, w, hgt, px); r.setRenderTarget(null); rt.dispose();
    const c = document.createElement('canvas'); c.width = w; c.height = hgt; const x = c.getContext('2d'); const img = x.createImageData(w, hgt);
    for (let y = 0; y < hgt; y++) img.data.set(px.subarray((hgt - 1 - y) * w * 4, (hgt - y) * w * 4), y * w * 4);
    x.putImageData(img, 0, 0); return c.toDataURL('image/jpeg', 0.85);
  }
  toggleRow(label, get, set) {
    const r = h('label', 'trow'); const cb = h('input'); cb.type = 'checkbox'; cb.checked = !!get(); cb.onchange = () => { set(cb.checked); G.audio.ui('move'); };
    r.append(cb, h('span', '', esc(label))); return r;
  }
  perspectiveScreen() {
    const p = this.panel('Game Mode — Camera Perspective', 'wide');
    p.appendChild(h('p', 'note', 'CINDER is fully 3D. Choose how you see it. Both perspectives share the same campaign, weapons, enemies, puzzles and saves — switch any time with <kbd>' + esc(keyName(G.settings.keys.perspective)) + '</kbd>.'));
    const cards = h('div', 'pcards big'); p.appendChild(cards);
    const cur = h('p', 'cur'); p.appendChild(cur);
    const render = () => { cards.innerHTML = ''; for (const k of ['tps', 'fps']) cards.appendChild(this.perspCard(k, G.settings.perspective === k, () => { G.game.setPerspective(k); render(); })); cur.innerHTML = 'Current perspective: <b>' + PERSP[G.settings.perspective].short + '</b>'; };
    render();
    p.appendChild(h('div', 'row end')).appendChild(this.btn('Back', () => this.pop()));
    this.push(p);
  }
  difficultyScreen() {
    const p = this.panel('Difficulty', 'wide');
    if (G.save) p.appendChild(h('p', 'note', `Current campaign: <b>${esc(SAVE.DIFF[G.save.difficulty].label)}</b> — difficulty is fixed for a campaign and saved with it.`));
    p.appendChild(h('p', 'note', 'Default difficulty for your next New Game:'));
    const dl = h('div', 'difflist'); p.appendChild(dl); const dd = h('div', 'dtable'); p.appendChild(dd);
    const render = () => {
      dl.innerHTML = ''; const cur = G.settings.defaultDiff || 'normal';
      for (const k of Object.keys(SAVE.DIFF)) dl.appendChild(this.btn(SAVE.DIFF[k].label, () => { G.settings.defaultDiff = k; SAVE.saveSettings(); render(); }, cur === k ? 'sel' : ''));
      const D = SAVE.DIFF[cur];
      dd.innerHTML = `<p>${esc(D.desc)}</p><table><tr><td>Enemy health</td><td>×${D.hp}</td><td>Enemy damage</td><td>×${D.dmg}</td></tr><tr><td>Ammunition found</td><td>×${D.ammo}</td><td>Healing power</td><td>×${D.heal}</td></tr><tr><td>Enemy speed</td><td>×${D.speed}</td><td>Enemy perception</td><td>×${D.view}</td></tr><tr><td>Boss health</td><td>×${D.boss}</td><td>Saving</td><td>${D.tapes ? 'Costs a Recorder Tape' : 'Free at recorders'}</td></tr></table>`;
    };
    render(); p.appendChild(h('div', 'row end')).appendChild(this.btn('Back', () => this.pop()));
    this.push(p);
  }

  // =============================================================== save / load
  slotLabel(d) {
    if (!d) return '<i>— Empty —</i>';
    const ch = story.CHAPTERS[d.chapter] || {}; const D = SAVE.DIFF[d.difficulty] || {};
    return `<b>Ch.${d.chapter} ${esc(ch.title || '')}</b> — ${esc(d.zoneName || d.zone)}<br><small>${esc(D.short || '')} · ${esc(PERSP[d.perspective]?.short || '')} · Playtime ${fmtTime(d.stats?.time)} · ${fmtDate(d.savedAt)}${d.completed ? ' · ★ Completed' : ''}</small>`;
  }
  loadScreen() {
    const p = this.panel('Load Game', 'wide slots');
    const list = h('div', 'slotlist'); p.appendChild(list);
    const render = () => {
      list.innerHTML = '';
      const auto = SAVE.readSlot('auto');
      const add = (n, d) => {
        const row = h('div', 'slot'); const b = this.btn(`<span class="sn">${n === 'auto' ? 'AUTO' : n}</span><span class="si">${this.slotLabel(d)}</span>`, () => {
          const go = () => G.game.loadData(d);
          if (G.save && G.state !== 'dead') this.confirm('Load this save? Unsaved progress will be lost.', go); else go();
        }, 'slotbtn', !d);
        row.appendChild(b);
        if (d && n !== 'auto') row.appendChild(this.btn('✕', () => this.confirm(`Delete save slot ${n}?`, () => { SAVE.deleteSlot(n); render(); }), 'small danger'));
        list.appendChild(row);
      };
      add('auto', auto); for (const s of SAVE.allSlots()) add(s.n, s.data);
    };
    render();
    p.appendChild(h('div', 'row end')).appendChild(this.btn('Back', () => this.pop()));
    this.push(p);
  }
  saveMenu() {
    if (!G.save) return;
    this.beginModal();
    const hard = SAVE.DIFF[G.save.difficulty].tapes;
    const p = this.panel('Recorder — Save Game', 'wide slots');
    if (hard) p.appendChild(h('p', 'note', `Hardcore: saving uses one Recorder Tape. Tapes: <b>${G.inv.count('tape')}</b>`));
    const list = h('div', 'slotlist'); p.appendChild(list);
    const render = () => {
      list.innerHTML = '';
      for (const s of SAVE.allSlots()) {
        const row = h('div', 'slot');
        row.appendChild(this.btn(`<span class="sn">${s.n}</span><span class="si">${this.slotLabel(s.data)}</span>`, () => {
          if (hard && !G.inv.has('tape')) { this.msg('You need a Recorder Tape to save.'); G.audio.ui('error'); return; }
          const doSave = () => {
            if (hard) G.inv.remove('tape', 1);
            G.save.stats.saves++;
            const ok = SAVE.writeSlot(s.n, SAVE.snapshot(true));
            G.audio.ui('type'); this.saveIcon(ok ? '● SAVED' : '✕ SAVE FAILED'); this.msg(ok ? `Game saved to slot ${s.n}.` : 'Save failed — storage unavailable.');
            render();
          };
          if (s.data) this.confirm(`Overwrite slot ${s.n}?\n${s.data.zoneName || ''} — ${fmtDate(s.data.savedAt)}`, doSave); else doSave();
        }, 'slotbtn'));
        list.appendChild(row);
      }
    };
    render();
    p.appendChild(h('div', 'row end')).appendChild(this.btn('Done', () => this.pop()));
    this.push(p);
  }

  // =============================================================== pause
  pauseMenu() {
    const p = h('div', 'pause');
    const left = h('div', 'p-left'); p.appendChild(left);
    left.appendChild(h('h2', '', 'Paused'));
    const right = h('div', 'p-right'); p.appendChild(right);
    const canSave = () => { const D = G.save.difficulty; if (D === 'hard' || D === 'hardcore') return [false, 'On Hard and Hardcore you can only save at a recorder.']; const threat = G.world.zombies.some(z => !z.dead && (z.state === 'chase' || z.state === 'attack' || z.state === 'lunge') && z.pos.distanceTo(G.player.pos) < 14); if (threat || G.world.boss) return [false, 'You can\'t save while enemies are hunting you.']; return [true]; };
    left.append(
      this.btn('Resume', () => this.resume()),
      this.btn('Inventory', () => this.inventory(true)),
      this.btn('Map', () => this.mapScreen()),
      this.btn('Objectives', () => this.objectivesScreen()),
      this.btn('Documents', () => this.filesScreen()),
      this.btn('Settings', () => this.settingsScreen()),
      this.btn('Save Game', () => { const [ok, why] = canSave(); if (!ok) { this.msg(why); G.audio.ui('error'); return; } this.saveMenu(); }),
      this.btn('Load Game', () => this.loadScreen()),
      this.btn('Restart Checkpoint', () => this.confirm('Restart from the last checkpoint? Progress since then will be lost.', () => G.game.restartCheckpoint())),
      this.btn('Return to Main Menu', () => this.confirm('Return to the main menu? Unsaved progress will be lost.', () => G.game.quitToMenu())),
    );
    const refresh = () => {
      const s = G.save, ch = story.CHAPTERS[s.chapter] || {};
      right.innerHTML = `<div class="pi"><small>CHAPTER ${s.chapter}</small><b>${esc(ch.title || '')}</b><span>${esc(G.world.def.name)}</span></div>
        <div class="pi"><small>CURRENT OBJECTIVE</small><span>${esc(story.OBJECTIVES[s.objectives.current[0]] || '—')}</span></div>
        <div class="pi"><small>CAMPAIGN</small><span>${esc(SAVE.DIFF[s.difficulty].label)}<br>Perspective: ${PERSP[G.settings.perspective].short}<br>Playtime ${fmtTime(s.stats.time)}</span></div>
        <div class="pi"><small>RECORDS</small><span>Kills ${s.stats.kills} · Files ${s.files.length}/${Object.keys(story.DOCS).length} · Tags ${s.tags || 0}/12</span></div>`;
    };
    refresh();
    this.push(p, () => this.resume()); this.stack[this.stack.length - 1].refresh = refresh;
  }
  resume() { this.closeAll(); G.state = 'play'; G.input.lock(); }

  // =============================================================== inventory
  inventory(fromPause) {
    if (!fromPause) { /* opened via hotkey: state already 'inventory' */ }
    const p = h('div', 'inv');
    p.innerHTML = `<div class="inv-head"><h2>Inventory</h2><div class="inv-tabs"></div></div><div class="inv-body"><div class="inv-left"><div class="inv-status"></div><div class="inv-equip"></div></div><div class="inv-grid"></div><div class="inv-detail"></div></div><div class="inv-foot"></div>`;
    const tabs = p.querySelector('.inv-tabs');
    tabs.append(this.btn('Map', () => this.mapScreen()), this.btn('Files', () => this.filesScreen()), this.btn('Objectives', () => this.objectivesScreen()));
    const grid = p.querySelector('.inv-grid'), det = p.querySelector('.inv-detail'), status = p.querySelector('.inv-status'), equip = p.querySelector('.inv-equip'), foot = p.querySelector('.inv-foot');
    let sel = -1, mode = null; // mode: 'combine' | 'move'
    const say = t => { foot.textContent = t || ''; };
    const render = () => {
      const P = G.player, frac = P.hp / P.maxHp;
      status.innerHTML = `<small>CONDITION</small><b class="st-${frac > 0.66 ? 'fine' : frac > 0.3 ? 'caution' : 'danger'}">${frac > 0.66 ? 'FINE' : frac > 0.3 ? 'CAUTION' : 'DANGER'}</b><div class="hpbar"><i style="width:${frac * 100}%"></i></div>`;
      const w = G.weapons.current; equip.innerHTML = `<small>EQUIPPED</small><b>${esc(w.name)}</b>` + (w.type === 'gun' ? `<span>${G.weapons.mag(w.id)} / ${w.mag} loaded</span>` : '');
      grid.innerHTML = '';
      for (let i = 0; i < 20; i++) {
        const s = G.inv.slots[i]; const locked = i >= G.inv.size;
        const c = h('button', 'cell' + (locked ? ' locked' : '') + (i === sel ? ' sel' : '') + (s && s.id === G.weapons.curId ? ' eq' : ''));
        if (s) { const d = ITEMS[s.id]; c.innerHTML = `<img src="${G.icons[s.id] || ''}">` + (d.stack || s.qty > 1 ? `<span class="q">${s.qty}</span>` : '') + (d.type === 'weapon' && G.save.mags[d.weapon] != null ? `<span class="m">${G.save.mags[d.weapon]}</span>` : ''); c.title = d.name; }
        if (!locked) c.onclick = () => click(i);
        grid.appendChild(c);
      }
      det.innerHTML = '';
      const s = G.inv.slots[sel];
      if (sel >= 0 && s) {
        const d = ITEMS[s.id];
        det.appendChild(h('div', 'dt', `<img src="${G.icons[s.id] || ''}"><b>${esc(d.name)}</b>${s.qty > 1 || d.stack ? ` ×${s.qty}` : ''}`));
        det.appendChild(h('p', '', esc(d.desc)));
        const acts = h('div', 'acts'); det.appendChild(acts);
        const usable = ['heal', 'pouch', 'weapon', 'throw', 'ammo'].includes(d.type);
        if (usable) acts.appendChild(this.btn(d.type === 'weapon' || d.type === 'throw' ? 'Equip' : d.type === 'ammo' ? 'Reload' : 'Use', () => { const m = G.inv.use(sel); if (m) say(m); if (!G.inv.slots[sel]) sel = -1; render(); this.updateHUD(); }));
        acts.appendChild(this.btn('Examine', () => this.examine(s.id)));
        acts.appendChild(this.btn('Combine', () => { mode = 'combine'; say('Select an item to combine with ' + d.name + '.'); }));
        acts.appendChild(this.btn('Move', () => { mode = 'move'; say('Select a slot to move ' + d.name + ' to.'); }));
        if (d.type !== 'key') acts.appendChild(this.btn('Discard', () => this.confirm(`Discard ${d.name}${s.qty > 1 ? ' ×' + s.qty : ''}? It will be dropped on the floor.`, () => { G.world.dropItem(s.id, s.qty); G.inv.removeAt(sel); sel = -1; render(); say('Dropped.'); }), 'danger'));
      } else det.appendChild(h('p', 'muted', 'Select an item.<br><br>Mouse: click to select · Combine and Move act on the next slot you click.<br><kbd>Tab</kbd> / <kbd>Esc</kbd> to close.'));
    };
    const click = i => {
      G.audio.ui('move');
      if (mode === 'combine' && sel >= 0) { const m = G.inv.combine(sel, i); say(m); mode = null; sel = -1; render(); this.updateHUD(); return; }
      if (mode === 'move' && sel >= 0) { G.inv.swap(sel, i); mode = null; sel = i; render(); say(''); return; }
      sel = i === sel ? -1 : i; mode = null; say(''); render();
    };
    render();
    const close = () => {
      this.pop();
      // a rare jump scare when you close the case
      const s = G.save;
      if (!fromPause && s && !s.flags.inv_scare && s.chapter >= 2 && !G.player.inSafeRoom && !G.world.boss && Math.random() < 0.2) { s.flags.inv_scare = true; setTimeout(() => G.state === 'play' && Horror.behind('walker', 2.4), 500); }
    };
    this.push(p, close); const top = this.stack[this.stack.length - 1]; top.tabClose = true; top.refresh = render;
  }
  examine(id) {
    const d = ITEMS[id]; const p = this.panel(d.name, 'examine');
    const cv = h('canvas'); cv.width = 420; cv.height = 300; p.appendChild(cv);
    p.appendChild(h('p', '', nl(d.examine || d.desc)));
    if (d.examineFlag && G.save) G.save.flags[d.examineFlag] = true;
    p.appendChild(h('p', 'muted', 'Drag to rotate · scroll to zoom'));
    p.appendChild(h('div', 'row end')).appendChild(this.btn('Back', () => { stop = true; this.pop(); }));
    let stop = false;
    if (!this.exR) { this.exR = new THREE.WebGLRenderer({ antialias: true, alpha: true }); this.exR.outputColorSpace = THREE.SRGBColorSpace; this.exR.toneMapping = THREE.ACESFilmicToneMapping; }
    const r = this.exR; r.setSize(420, 300, false);
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x303030, 2)); const dl = new THREE.DirectionalLight(0xffffff, 2.5); dl.position.set(1, 2, 2); sc.add(dl);
    const m = makeItemMesh(id); const box = new THREE.Box3().setFromObject(m); const size = box.getSize(new THREE.Vector3()).length(); const ctr = box.getCenter(new THREE.Vector3()); m.position.sub(ctr);
    const piv = new THREE.Group(); piv.add(m); sc.add(piv);
    const cam = new THREE.PerspectiveCamera(35, 420 / 300, 0.001, 10); let dist = size * 1.8; cam.position.set(0, 0, dist);
    let rx = 0.4, ry = 0, drag = null;
    cv.onmousedown = e => drag = [e.clientX, e.clientY]; addEventListener('mouseup', () => drag = null);
    cv.onmousemove = e => { if (!drag) return; ry += (e.clientX - drag[0]) * 0.01; rx += (e.clientY - drag[1]) * 0.01; drag = [e.clientX, e.clientY]; };
    cv.onwheel = e => { dist = clamp(dist * (1 + Math.sign(e.deltaY) * 0.1), size * 0.6, size * 4); };
    const tick = () => { if (stop || !cv.isConnected) return; if (!drag) ry += 0.006; piv.rotation.set(rx, ry, 0); cam.position.set(0, 0, dist); cam.lookAt(0, 0, 0); r.render(sc, cam); const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, 420, 300); ctx.drawImage(r.domElement, 0, 0); requestAnimationFrame(tick); };
    this.push(p, () => { stop = true; this.pop(); }); tick();
  }
  itemBox() {
    this.beginModal();
    const p = this.panel('Item Box', 'wide box');
    p.appendChild(h('p', 'note', 'Items stored here are available from every item box.'));
    const cols = h('div', 'boxcols'); p.appendChild(cols);
    const a = h('div', 'boxcol'), b = h('div', 'boxcol'); cols.append(a, b);
    const render = () => {
      a.innerHTML = '<h3>Inventory</h3>'; b.innerHTML = '<h3>Item Box</h3>';
      const g = h('div', 'inv-grid small'); a.appendChild(g);
      for (let i = 0; i < G.inv.size; i++) { const s = G.inv.slots[i]; const c = h('button', 'cell'); if (s) { c.innerHTML = `<img src="${G.icons[s.id] || ''}"><span class="q">${s.qty > 1 || ITEMS[s.id].stack ? s.qty : ''}</span>`; c.title = ITEMS[s.id].name + ' — click to store'; c.onclick = () => { G.inv.toBox(i); G.audio.ui('move'); render(); this.updateHUD(); }; } g.appendChild(c); }
      const l = h('div', 'boxlist'); b.appendChild(l);
      if (!G.save.box.length) l.appendChild(h('p', 'muted', 'Empty.'));
      G.save.box.forEach((it, j) => { const r = this.btn(`<img src="${G.icons[it.id] || ''}"> ${esc(ITEMS[it.id].name)} ${it.qty > 1 ? '×' + it.qty : ''}`, () => { if (!G.inv.fromBox(j)) { this.msg('Inventory full.'); G.audio.ui('error'); } render(); this.updateHUD(); }, 'boxitem'); l.appendChild(r); });
    };
    render();
    p.appendChild(h('div', 'row end')).appendChild(this.btn('Close', () => this.pop()));
    this.push(p);
  }

  // =============================================================== files / objectives
  filesScreen(profileMode = false) {
    const p = this.panel(profileMode ? 'Collected Documents' : 'Documents', 'wide files');
    const cols = h('div', 'filecols'); p.appendChild(cols);
    const list = h('div', 'filelist'), view = h('div', 'fileview'); cols.append(list, view);
    const have = profileMode ? G.profile.docs : G.save.files;
    const all = Object.keys(story.DOCS);
    list.appendChild(h('small', 'muted', `${have.length} / ${all.length} found`));
    for (const k of all) {
      const D = story.DOCS[k]; const got = have.includes(k);
      const b = this.btn(got ? esc(D.title) : '??????', () => { view.innerHTML = `<h3>${esc(D.title)}</h3><pre>${esc(D.text)}</pre>`; }, (D.black ? 'black ' : '') + 'fileitem', !got);
      list.appendChild(b);
    }
    view.innerHTML = '<p class="muted">Select a document.</p>';
    p.appendChild(h('div', 'row end')).appendChild(this.btn('Back', () => this.pop()));
    this.push(p);
  }
  readDoc(doc) {
    const D = story.DOCS[doc]; if (!D) return;
    const prev = G.state; if (prev === 'play') { G.state = 'modal'; }
    const p = h('div', 'docview' + (D.black ? ' black' : ''), `<h3>${esc(D.title)}</h3><pre>${esc(D.text)}</pre><small>Added to Documents · <kbd>E</kbd> / <kbd>Esc</kbd> to close</small>`);
    this.root.appendChild(p); G.audio.ui('pickup');
    const close = () => { p.remove(); removeEventListener('mousedown', mclick); if (G.state === 'modal' && prev === 'play' && !this.stack.length) G.state = 'play'; };
    const mclick = e => { if (e.button === 0 && this.docWait) { const f = this.docWait; this.docWait = null; f(); } };
    setTimeout(() => { this.docWait = close; addEventListener('mousedown', mclick); }, 300);
  }
  objectivesScreen() {
    const s = G.save, o = s.objectives;
    const p = this.panel('Objectives', 'wide objs');
    const cur = o.current.map(id => `<li class="cur">◆ ${esc(story.OBJECTIVES[id] || id)}</li>`).join('');
    const bf = story.BLACK_FILES.filter(f => s.files.includes(f)).length;
    const optl = { opt_tags: ` (${s.tags || 0}/12)`, opt_black: ` (${bf}/5)` };
    const opt = ['opt_tags', ...o.optional.filter(x => x !== 'opt_tags')].map(id => `<li>○ ${esc(story.OBJECTIVES[id] || id)}${optl[id] || ''}</li>`).join('');
    const done = [...o.done].reverse().map(id => `<li class="done">✓ ${esc(story.OBJECTIVES[id] || id)}</li>`).join('');
    p.innerHTML += `<h3>Current</h3><ul>${cur || '<li>—</li>'}</ul><h3>Optional</h3><ul>${opt}</ul><h3>Completed</h3><ul class="donelist">${done || '<li class="muted">None yet.</li>'}</ul>`;
    p.appendChild(h('div', 'row end')).appendChild(this.btn('Back', () => this.pop()));
    this.push(p);
  }

  // =============================================================== map
  zoneGrid(id) { const def = ZONES[id]; const g = new Grid(def.W, def.H); def.carve(g); return g; }
  mapScreen(direct) {
    const p = this.panel('Map', 'wide map');
    const tabs = h('div', 'maptabs'); p.appendChild(tabs);
    const body = h('div', 'mapbody'); p.appendChild(body);
    const cv = h('canvas'); cv.width = 900; cv.height = 560; body.appendChild(cv);
    const legend = h('div', 'legend', `<div><i style="background:#3a4a5c"></i>Explored</div><div><i style="background:#2a5a34"></i>Safe room</div><div><i style="background:#c8a040"></i>Current room</div><div><i class="dr" style="background:#d03030"></i>Locked door</div><div><i class="dr" style="background:#4a8ad0"></i>Unlocked door</div><div><i class="dr" style="background:#e0c040"></i>Exit to area</div><div>▲ You</div><div>★ Objective / chapter exit</div><div>✎ Recorder (save) · ▣ Item box</div><div><i class="dot" style="background:#50e070"></i>First aid</div><div><i class="dot" style="background:#f0c040"></i>Ammo / gunpowder</div><div><i class="dot" style="background:#ff8840"></i>Weapon / throwable</div><div><i class="dot" style="background:#80c0ff"></i>Key item</div><div><i class="dot" style="background:#e8e8f0"></i>Unread file</div>`);
    body.appendChild(legend);
    const zones = Object.keys(ZONES).filter(z => G.save.zones[z] && Object.keys(G.save.zones[z].visited || {}).length || z === G.world.def.id);
    let cur = G.world.def.id;
    const draw = () => {
      tabs.innerHTML = '';
      for (const z of zones) tabs.appendChild(this.btn(esc(ZONES[z].name), () => { cur = z; draw(); }, z === cur ? 'sel' : ''));
      this.drawMap(cv, cur);
    };
    draw();
    p.appendChild(h('div', 'row end')).appendChild(this.btn('Close', () => this.pop()));
    const onBack = () => this.pop();
    this.push(p, onBack); const top = this.stack[this.stack.length - 1]; top.mapClose = true; top.tabClose = !!direct;
  }
  drawMap(cv, zid) {
    const def = ZONES[zid], g = zid === G.world.def.id ? G.world.grid : this.zoneGrid(zid), zs = G.save.zones[zid] || { visited: {}, doors: {} };
    const visited = zid === G.world.def.id ? G.world.visited : (zs.visited || {});
    const c = cv.getContext('2d'); const W = cv.width, H = cv.height; c.fillStyle = '#07080a'; c.fillRect(0, 0, W, H);
    const s = Math.floor(Math.min((W - 40) / g.W, (H - 40) / g.H)); const ox = Math.floor((W - g.W * s) / 2), oz = Math.floor((H - g.H * s) / 2);
    // cell → room letter (doors adopt neighbours)
    const roomOf = (x, z) => { const ch = g.get(x, z); if (isRoomCh(ch)) return ch; return null; };
    const curRoom = zid === G.world.def.id ? G.world.roomAt(G.player.pos.x, G.player.pos.z) : null;
    const bounds = {};
    for (let z = 0; z < g.H; z++) for (let x = 0; x < g.W; x++) {
      const r = roomOf(x, z); if (!r || !visited[r]) continue; const R = def.rooms[r] || {};
      c.fillStyle = r === curRoom ? '#5a4c26' : R.safe ? '#22482a' : R.outdoor ? '#2c343c' : '#3a4a5c'; c.fillRect(ox + x * s, oz + z * s, s, s);
      const b = bounds[r] || (bounds[r] = [x, z, x, z]); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z);
    }
    // outlines
    c.strokeStyle = '#8a9aaa'; c.lineWidth = 1.5;
    for (let z = 0; z < g.H; z++) for (let x = 0; x < g.W; x++) { const r = roomOf(x, z); if (!r || !visited[r]) continue; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = roomOf(x + dx, z + dz); if (n === r) continue; const n2 = g.get(x + dx, z + dz); if (isDoorCh(n2) || n2 === '=') continue; c.beginPath(); if (dx) { const xx = ox + (x + (dx > 0 ? 1 : 0)) * s; c.moveTo(xx, oz + z * s); c.lineTo(xx, oz + (z + 1) * s); } else { const zz = oz + (z + (dz > 0 ? 1 : 0)) * s; c.moveTo(ox + x * s, zz); c.lineTo(ox + (x + 1) * s, zz); } c.stroke(); } }
    // doors (runs)
    const seen = new Set();
    for (let z = 0; z < g.H; z++) for (let x = 0; x < g.W; x++) {
      const ch = g.c[z][x]; if (!isDoorCh(ch) || seen.has(z * g.W + x)) continue;
      const horiz = g.get(x + 1, z) === ch || (g.get(x - 1, z) === '#' && g.get(x, z - 1) !== '#');
      let len = 0; while (g.get(horiz ? x + len : x, horiz ? z : z + len) === ch) { seen.add((horiz ? z : z + len) * g.W + (horiz ? x + len : x)); len++; }
      const adj = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dz]) => roomOf(x + dx, z + dz)).filter(Boolean);
      if (!adj.some(r => visited[r])) continue;
      const cfg = ch === 'D' ? {} : (def.doors?.[ch] || {}); const st = zs.doors?.[`${x},${z}`] || {};
      const locked = !st.unlocked && !st.open && !st.broken && (cfg.lock || cfg.code || cfg.locked || (cfg.needFlag && !G.save.flags[cfg.needFlag]) || cfg.oneWaySide);
      c.fillStyle = cfg.transition ? '#e0c040' : locked ? '#d03030' : '#4a8ad0';
      const w = horiz ? len * s : s, hh = horiz ? s : len * s; c.fillRect(ox + x * s + (horiz ? 0 : s * 0.25), oz + z * s + (horiz ? s * 0.25 : 0), horiz ? w : s * 0.5, horiz ? s * 0.5 : hh);
      if (cfg.transition) { c.fillStyle = '#e0c040'; c.font = `bold ${Math.max(10, s * 0.6)}px sans-serif`; c.textAlign = 'center'; const tx = ox + (x + (horiz ? len / 2 : 0.5)) * s, tz = oz + (z + (horiz ? 0.5 : len / 2)) * s; const lbl = (cfg.before ? '★ ' : '→ ') + (ZONES[cfg.transition.zone]?.name || ''); c.fillText(lbl, clamp(tx, 60, W - 60), clamp(tz + (z < g.H / 2 ? s * 1.6 : -s * 1.1), 14, H - 6)); }
    }
    // saves / boxes
    c.font = `bold ${Math.max(11, s * 0.9)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [x, z] of def.saves || []) { const r = roomOf(Math.floor(x), Math.floor(z)) || g.get(Math.floor(x), Math.floor(z)); if (visited[r] || visited[roomOfNear(g, x, z)]) { c.fillStyle = '#9fe0a0'; c.fillText('✎', ox + x * s, oz + z * s); } }
    for (const [x, z] of def.boxes || []) { if (visited[roomOfNear(g, x, z)]) { c.fillStyle = '#9fe0a0'; c.fillText('▣', ox + x * s, oz + z * s); } }
    // items seen in explored rooms (snapshot kept per zone so other areas' maps remember them)
    let seenItems;
    if (zid === G.world.def.id) {
      seenItems = G.world.items.filter(it => visited[G.world.roomAt(it.pos.x, it.pos.z)]).map(it => [it.id, +it.pos.x.toFixed(2), +it.pos.z.toFixed(2)]);
      G.world.zs.mapItems = seenItems;
    } else seenItems = zs.mapItems || [];
    const cat = id => { const T = ITEMS[id]?.type; return id === 'doc' ? 'doc' : T === 'heal' ? 'heal' : (T === 'ammo' || id === 'gunpowder') ? 'ammo' : T === 'key' ? 'key' : (T === 'weapon' || T === 'throw') ? 'weapon' : 'other'; };
    const counts = { heal: 0, ammo: 0, weapon: 0, key: 0, doc: 0, other: 0 };
    const r0 = Math.max(3, s * 0.3);
    for (const [id, x, z] of seenItems) {
      const k = cat(id); counts[k]++; const px = ox + x * s, pz = oz + z * s;
      c.save(); c.translate(px, pz); c.strokeStyle = 'rgba(0,0,0,.8)'; c.lineWidth = 2;
      if (k === 'heal') { c.fillStyle = '#50e070'; const a = r0 * 1.1, b = r0 * 0.38; c.beginPath(); c.rect(-a, -b, a * 2, b * 2); c.rect(-b, -a, b * 2, a * 2); c.stroke(); c.fill(); }
      else if (k === 'ammo') { c.fillStyle = '#f0c040'; c.beginPath(); c.rect(-r0 * 0.45, -r0, r0 * 0.9, r0 * 2); c.stroke(); c.fill(); c.fillStyle = '#a06a10'; c.fillRect(-r0 * 0.45, -r0, r0 * 0.9, r0 * 0.6); }
      else if (k === 'key') { c.fillStyle = '#80c0ff'; c.beginPath(); c.moveTo(0, -r0 * 1.2); c.lineTo(r0, 0); c.lineTo(0, r0 * 1.2); c.lineTo(-r0, 0); c.closePath(); c.stroke(); c.fill(); }
      else if (k === 'weapon') { c.fillStyle = '#ff8840'; c.beginPath(); c.moveTo(0, -r0 * 1.2); c.lineTo(r0 * 1.1, r0 * 0.9); c.lineTo(-r0 * 1.1, r0 * 0.9); c.closePath(); c.stroke(); c.fill(); }
      else if (k === 'doc') { c.fillStyle = '#e8e8f0'; c.beginPath(); c.rect(-r0 * 0.7, -r0 * 0.9, r0 * 1.4, r0 * 1.8); c.stroke(); c.fill(); c.fillStyle = '#556'; c.fillRect(-r0 * 0.45, -r0 * 0.4, r0 * 0.9, r0 * 0.15); c.fillRect(-r0 * 0.45, r0 * 0.1, r0 * 0.9, r0 * 0.15); }
      else { c.fillStyle = '#d0c8b0'; c.beginPath(); c.arc(0, 0, r0 * 0.7, 0, 7); c.stroke(); c.fill(); }
      c.restore();
    }
    // supply summary for this area
    c.font = '13px sans-serif'; c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillStyle = '#c8c2b0';
    c.fillText(`Known supplies here — First aid: ${counts.heal}   Ammo: ${counts.ammo}   Weapons: ${counts.weapon}   Keys: ${counts.key}   Files: ${counts.doc}`, cv.width - 12, cv.height - 8);
    // room names
    c.textBaseline = 'middle';
    for (const [r, b] of Object.entries(bounds)) { const R = def.rooms[r]; if (!R || !R.name) continue; const cx = ox + (b[0] + b[2] + 1) / 2 * s, cz = oz + (b[1] + b[3] + 1) / 2 * s; const fs = clamp(Math.min((b[2] - b[0] + 1) * s / Math.max(6, R.name.length) * 1.6, 15), 9, 15); c.font = `${fs}px sans-serif`; c.fillStyle = 'rgba(230,230,220,0.85)'; c.fillText(R.name, cx, cz); }
    // player
    if (zid === G.world.def.id) {
      const P = G.player, px = ox + P.pos.x * s, pz = oz + P.pos.z * s, yaw = G.cam.yaw;
      c.save(); c.translate(px, pz); c.rotate(-yaw + Math.PI); c.fillStyle = '#ff5040'; c.beginPath(); c.moveTo(0, -s * 0.9 - 4); c.lineTo(s * 0.55 + 3, s * 0.6 + 3); c.lineTo(-s * 0.55 - 3, s * 0.6 + 3); c.closePath(); c.fill(); c.restore();
    }
    c.fillStyle = '#c8c2b0'; c.font = 'bold 16px serif'; c.textAlign = 'left'; c.fillText(def.name.toUpperCase(), 14, 18);
    function roomOfNear(g, x, z) { for (const [dx, dz] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) { const ch = g.get(Math.floor(x + dx), Math.floor(z + dz)); if (isRoomCh(ch)) return ch; } return null; }
  }

  // =============================================================== puzzles
  codeLock(type, code, hint) {
    this.beginModal();
    return new Promise(res => {
      const p = this.panel(type === 'dial' ? 'Padlock' : 'Keypad', 'lock ' + type);
      p.appendChild(h('p', 'note', esc(hint)));
      let done = false; const finish = ok => { if (done) return; done = true; this.pop(true); res(ok); };
      if (type === 'dial') {
        const vals = [0, 0, 0, 0]; const wheels = h('div', 'wheels'); p.appendChild(wheels);
        const render = () => { wheels.innerHTML = ''; vals.forEach((v, i) => { const w = h('div', 'wheel'); const up = this.btn('▲', () => { vals[i] = (vals[i] + 1) % 10; G.audio.ui('move'); render(); }, 'small'); const dn = this.btn('▼', () => { vals[i] = (vals[i] + 9) % 10; G.audio.ui('move'); render(); }, 'small'); w.append(up, h('div', 'wv', `<span class="dim">${(v + 9) % 10}</span><b>${v}</b><span class="dim">${(v + 1) % 10}</span>`), dn); wheels.appendChild(w); }); };
        render();
        const row = h('div', 'row'); p.appendChild(row);
        row.append(this.btn('Try to open', () => { if (vals.join('') === code) { G.audio.ui('success'); setTimeout(() => finish(true), 200); } else { G.audio.door(G.player.pos, 'locked'); p.classList.add('shake'); setTimeout(() => p.classList.remove('shake'), 400); } }, 'primary'), this.btn('Leave', () => finish(false)));
        this.push(p, () => finish(false));
        this.stack[this.stack.length - 1].keys = e => { const d = e.code.match(/^(Digit|Numpad)(\d)$/); if (d) { vals.shift(); vals.push(+d[2]); render(); G.audio.ui('move'); return true; } return false; };
      } else {
        let entry = ''; const disp = h('div', 'kdisp'); p.appendChild(disp);
        const upd = (cls) => { disp.textContent = entry.padEnd(code.length, '_').split('').join(' '); disp.className = 'kdisp ' + (cls || ''); };
        const press = d => { if (entry.length >= code.length) return; entry += d; G.audio.ui('beep'); upd(); if (entry.length === code.length) setTimeout(check, 250); };
        const check = () => { if (entry === code) { upd('ok'); G.audio.ui('success'); setTimeout(() => finish(true), 450); } else { upd('bad'); G.audio.ui('error'); setTimeout(() => { entry = ''; upd(); }, 650); } };
        const pad = h('div', 'kpad'); p.appendChild(pad);
        for (const d of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⏎']) pad.appendChild(this.btn(d, () => { if (d === 'C') { entry = ''; upd(); G.audio.ui('back'); } else if (d === '⏎') check(); else press(d); }, 'key'));
        upd();
        p.appendChild(h('div', 'row end')).appendChild(this.btn('Leave', () => finish(false)));
        this.push(p, () => finish(false));
        this.stack[this.stack.length - 1].keys = e => { const d = e.code.match(/^(Digit|Numpad)(\d)$/); if (d) { press(d[2]); return true; } if (e.code === 'Backspace') { entry = entry.slice(0, -1); upd(); return true; } if (e.code === 'Enter' || e.code === 'NumpadEnter') { check(); return true; } return false; };
      }
    });
  }
  breakerPanel(circuits, max, required) {
    this.beginModal();
    return new Promise(res => {
      const on = {}; const p = this.panel('Breaker Panel — KG-75 Generator', 'breaker');
      p.appendChild(h('p', 'note', `Rated output: <b>${max} kW</b>. Select circuits, then engage.`));
      const list = h('div', 'circuits'); p.appendChild(list); const meter = h('div', 'kw'); p.appendChild(meter); const out = h('p', 'bout'); p.appendChild(out);
      let done = false; const finish = ok => { if (done) return; done = true; this.pop(true); res(ok); };
      const render = () => {
        list.innerHTML = ''; let sum = 0;
        for (const c of circuits) { if (on[c.id]) sum += c.kw; const b = this.btn(`<span class="sw ${on[c.id] ? 'on' : ''}"></span>${esc(c.name)} <small>${c.kw} kW</small>`, () => { on[c.id] = !on[c.id]; G.audio.ui('switch'); render(); }, 'circ'); list.appendChild(b); }
        meter.innerHTML = `<div class="kbar"><i style="width:${Math.min(100, sum / max * 100)}%" class="${sum > max ? 'over' : ''}"></i></div><span>${sum} / ${max} kW</span>`;
      };
      render();
      const row = h('div', 'row'); p.appendChild(row);
      row.append(this.btn('Engage', () => {
        const sum = circuits.reduce((s, c) => s + (on[c.id] ? c.kw : 0), 0);
        if (sum > max) { out.textContent = 'OVERLOAD — the generator trips and spins down. Reduce the load.'; G.audio.ui('error'); G.audio.door(G.player.pos, 'metal'); return; }
        const miss = required.filter(r => !on[r]); if (miss.length) { out.textContent = 'The generator runs, but ' + miss.map(r => circuits.find(c => c.id === r).name).join(' and ') + ' remain dark. That\'s where you need power.'; G.audio.ui('error'); return; }
        finish(true);
      }, 'primary'), this.btn('Leave', () => finish(false)));
      this.push(p, () => finish(false));
    });
  }
  vialPuzzle(order) {
    this.beginModal();
    return new Promise(res => {
      const COL = { amber: '#d89a20', blue: '#3070e0', red: '#c02020', green: '#30b050' };
      const p = this.panel('Antiviral Synthesizer', 'vials');
      p.appendChild(h('p', 'note', 'Load the four reagent vials into the chamber, left to right.'));
      const rack = h('div', 'rack'), chamber = h('div', 'chamber'), out = h('p', 'bout'); p.append(h('small', 'muted', 'REAGENTS'), rack, h('small', 'muted', 'CHAMBER'), chamber, out);
      const shuffled = [...order].sort(() => Math.random() - 0.5); let loaded = [];
      let done = false; const finish = ok => { if (done) return; done = true; this.pop(true); res(ok); };
      const render = () => {
        rack.innerHTML = ''; chamber.innerHTML = '';
        for (const c of shuffled) { const b = this.btn(`<i style="background:${COL[c]}"></i>${c.toUpperCase()}`, () => { loaded.push(c); G.audio.ui('move'); render(); if (loaded.length === order.length) setTimeout(check, 300); }, 'vial', loaded.includes(c)); rack.appendChild(b); }
        for (let i = 0; i < order.length; i++) chamber.appendChild(h('div', 'slotv', loaded[i] ? `<i style="background:${COL[loaded[i]]}"></i>` : `<span>${i + 1}</span>`));
      };
      const check = () => {
        if (loaded.join() === order.join()) { out.textContent = 'SYNTHESIS COMPLETE.'; G.audio.ui('success'); setTimeout(() => finish(true), 900); }
        else { out.textContent = 'SEQUENCE ERROR — chamber flushed. Check the loading protocol.'; G.audio.ui('error'); loaded = []; setTimeout(render, 500); }
      };
      render();
      const row = h('div', 'row'); p.appendChild(row); row.append(this.btn('Reset', () => { loaded = []; render(); }), this.btn('Leave', () => finish(false)));
      this.push(p, () => finish(false));
    });
  }
  choice(title, text, opts) {
    this.beginModal();
    return new Promise(res => {
      const p = this.panel(title, 'choice'); p.appendChild(h('p', 'q', esc(text)));
      const list = h('div', 'clist'); p.appendChild(list);
      opts.forEach((o, i) => list.appendChild(this.btn(esc(o), () => { this.pop(true); res(i); })));
      this.push(p, false);
    });
  }

  // =============================================================== settings
  settingsScreen() {
    const S = G.settings; const W = JSON.parse(JSON.stringify(S)); let tab = this.lastTab || 'Camera';
    const p = this.panel('Settings', 'wide settings');
    const tabs = h('div', 'stabs'), body = h('div', 'sbody'); p.append(tabs, body);
    const ingame = !!G.save;
    const sl = (k, label, min, max, step, fmt) => ({ k, label, type: 'slider', min, max, step, fmt });
    const tg = (k, label, desc) => ({ k, label, type: 'toggle', desc });
    const se = (k, label, options, desc) => ({ k, label, type: 'select', options, desc });
    const pct = v => Math.round(v * 100) + '%';
    const SCHEMA = {
      Display: [tg('fullscreen', 'Fullscreen', 'Off = windowed in the browser. (Browsers do not expose exclusive or borderless modes.)'), sl('renderScale', 'Resolution (render scale)', 0.5, 1.5, 0.05, v => Math.round(v * 100) + '%'), se('fpsLimit', 'Frame rate limit', [[0, 'V-Sync (display rate)'], [30, '30 FPS'], [60, '60 FPS'], [120, '120 FPS']]), sl('brightness', 'Brightness', 0.5, 1.8, 0.05, pct), sl('gamma', 'Gamma', 0.6, 1.6, 0.05, v => v.toFixed(2)), sl('uiScale', 'UI scale', 0.75, 1.5, 0.05, pct), { type: 'preview' }],
      Graphics: [se('preset', 'Quality preset', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra'], ['custom', 'Custom']]), se('shadows', 'Shadow quality', [[0, 'Off'], [1, 'Low'], [2, 'High'], [3, 'Ultra']]), se('texQuality', 'Texture quality (filtering)', [[0, 'Low'], [1, 'Medium'], [2, 'High'], [3, 'Ultra']]), tg('aa', 'Anti-aliasing (MSAA 4×)'), tg('post', 'Post-processing', 'Tone mapping, vignette, grain, bloom, damage effects.'), tg('bloom', 'Bloom'), tg('grain', 'Film grain'), se('effects', 'Effects quality (particles)', [[0, 'Low'], [1, 'Medium'], [2, 'High']]), sl('viewDist', 'View distance', 0.5, 1.5, 0.1, v => v.toFixed(1)), sl('flash', 'Flashlight intensity', 0.6, 1.4, 0.05, pct)],
      Audio: [sl('master', 'Master volume', 0, 1, 0.05, pct), sl('music', 'Music', 0, 1, 0.05, pct), sl('sfx', 'Sound effects', 0, 1, 0.05, pct), sl('ambient', 'Ambience', 0, 1, 0.05, pct), sl('voice', 'Voice / radio', 0, 1, 0.05, pct), sl('horror', 'Horror stingers & distant terrors', 0, 1, 0.05, pct), tg('muteUnfocused', 'Mute when the window is unfocused'), tg('dynamicAudio', 'Dynamic audio (sound occlusion through walls)'), { type: 'info', text: 'Audio output device: uses your system default output (browsers do not allow choosing a device).' }],
      Gameplay: [{ type: 'info', text: ingame ? `Campaign difficulty: ${SAVE.DIFF[G.save.difficulty].label}` : `Default difficulty: ${SAVE.DIFF[S.defaultDiff || 'normal'].label} (change it in Difficulty)` }, sl('aimAssist', 'Aim assistance', 0, 1, 0.05, pct), tg('interactAssist', 'Interaction assistance (larger interaction range)'), tg('hints', 'Tutorial and gameplay hints'), tg('autoReload', 'Auto-reload on empty'), tg('sprintToggle', 'Sprint: toggle (off = hold)'), tg('aimToggle', 'Aim: toggle (off = hold)'), tg('damageInd', 'Damage indicators'), tg('screenFx', 'Low-health screen effects')],
      Camera: [{ type: 'perspective' }, sl('fov', 'Field of view', 55, 95, 1, v => v + '°'), sl('camDist', 'Third-person camera distance (zoom)', 0.7, 1.4, 0.05, pct), sl('sens', 'Mouse sensitivity', 0.2, 3, 0.05, v => v.toFixed(2)), sl('aimSens', 'Aiming sensitivity', 0.2, 1.5, 0.05, pct), tg('invertY', 'Invert vertical camera'), sl('camSmooth', 'Camera smoothing (third-person)', 0, 1, 0.05, pct), sl('shake', 'Camera shake', 0, 1, 0.05, pct), tg('cinematicCams', 'Cinematic horror camera focus', 'Briefly turns the camera toward scripted scares and story moments'), sl('headBob', 'Head bob (first-person)', 0, 1.5, 0.05, pct), tg('motionReduce', 'Reduce camera motion')],
      Controls: [{ type: 'keys' }, sl('padSens', 'Controller sensitivity', 0.3, 2.5, 0.05, v => v.toFixed(2)), tg('vibration', 'Controller vibration'), tg('invertY', 'Invert vertical camera'), { type: 'pad' }],
      Accessibility: [tg('subtitles', 'Subtitles', 'There is no voice acting: dialogue is shown as subtitles.'), sl('subSize', 'Subtitle size', 0.8, 1.8, 0.05, pct), sl('subBg', 'Subtitle background', 0, 1, 0.05, pct), tg('speakerLabels', 'Speaker names in subtitles'), se('colorblind', 'Colorblind-friendly interface', [['off', 'Off'], ['protan', 'Protanopia'], ['deutan', 'Deuteranopia'], ['tritan', 'Tritanopia']]), tg('reduceFlash', 'Reduce flashing effects'), sl('shake', 'Screen shake', 0, 1, 0.05, pct), tg('motionReduce', 'Reduce camera motion'), sl('uiScale', 'UI size', 0.75, 1.5, 0.05, pct), tg('highContrast', 'High-contrast interaction prompts'), tg('hints', 'Gameplay hints')],
    };
    const PRESETS = { low: { shadows: 0, texQuality: 0, aa: false, bloom: false, effects: 0, renderScale: 0.75 }, medium: { shadows: 1, texQuality: 1, aa: false, bloom: true, effects: 1, renderScale: 0.9 }, high: { shadows: 2, texQuality: 2, aa: true, bloom: true, effects: 2, renderScale: 1 }, ultra: { shadows: 3, texQuality: 3, aa: true, bloom: true, effects: 2, renderScale: 1.25 } };
    const render = () => {
      tabs.innerHTML = '';
      for (const t of Object.keys(SCHEMA)) tabs.appendChild(this.btn(t, () => { tab = t; this.lastTab = t; render(); }, t === tab ? 'sel' : ''));
      body.innerHTML = '';
      for (const it of SCHEMA[tab]) {
        if (it.type === 'info') { body.appendChild(h('p', 'note', esc(it.text))); continue; }
        if (it.type === 'preview') { const pv = h('div', 'dpreview', '<div class="g1"></div><div class="g2"></div><div class="g3"></div><span>The middle square should be barely visible.</span>'); pv.style.filter = `brightness(${W.brightness}) contrast(${1 / W.gamma})`; body.appendChild(pv); continue; }
        if (it.type === 'perspective') {
          const box = h('div', 'persp'); box.appendChild(h('h3', '', 'Camera Perspective'));
          const row = h('div', 'row'); box.appendChild(row);
          for (const k of ['fps', 'tps']) row.appendChild(this.btn((G.settings.perspective === k ? '● ' : '○ ') + PERSP[k].short, () => { if (G.game.setPerspective(k)) { W.perspective = k; } render(); }, G.settings.perspective === k ? 'sel' : ''));
          box.appendChild(h('p', 'note', `Current: <b>${PERSP[G.settings.perspective].short}</b> — applies immediately, no restart. In-game hotkey: <kbd>${esc(keyName(W.keys.perspective))}</kbd>`));
          body.appendChild(box); continue;
        }
        if (it.type === 'keys') {
          const kl = h('div', 'keylist');
          for (const a of Object.keys(ACTION_LABELS)) {
            const r = h('div', 'krow'); r.appendChild(h('span', '', esc(ACTION_LABELS[a])));
            const b = this.btn(esc(keyName(W.keys[a])), () => {
              b.textContent = 'Press a key… (Esc cancels)'; b.classList.add('wait');
              G.input.capture = code => {
                b.classList.remove('wait');
                if (code !== 'Escape' || a === 'pause') {
                  const other = Object.keys(W.keys).find(x => x !== a && W.keys[x] === code);
                  if (other) W.keys[other] = W.keys[a];
                  W.keys[a] = code;
                }
                render();
              };
            }, 'small keybtn');
            r.appendChild(b); kl.appendChild(r);
          }
          kl.appendChild(h('div', 'krow fixed', '<span>Fire / Aim</span><span class="muted">Left / Right mouse button</span>'));
          body.appendChild(kl);
          body.appendChild(this.btn('Restore default controls', () => { W.keys = { ...DEFAULT_KEYS }; render(); }, 'small'));
          continue;
        }
        if (it.type === 'pad') { body.appendChild(h('p', 'note', 'Gamepad (standard layout): Left stick move · Right stick look · LT aim · RT fire · A dodge · X interact · B reload · Y swap shoulder · LB next weapon · RB quick knife · L3 sprint · R3 crouch · D-pad ↑ flashlight · D-pad ↓ map · Back inventory · Start pause. ' + (G.input.pad ? `<br>Connected: <b>${esc(G.input.pad.id)}</b>` : '<br>No controller detected.'))); continue; }
        const row = h('div', 'srow'); row.appendChild(h('span', 'sl', esc(it.label) + (it.desc ? `<small>${esc(it.desc)}</small>` : '')));
        if (it.type === 'slider') {
          const inp = h('input'); inp.type = 'range'; inp.min = it.min; inp.max = it.max; inp.step = it.step; inp.value = W[it.k] ?? it.min;
          const v = h('span', 'sv', it.fmt(+inp.value)); inp.oninput = () => { W[it.k] = +inp.value; v.textContent = it.fmt(+inp.value); if (tab === 'Graphics' && it.k !== 'flash') W.preset = 'custom'; if (it.k === 'brightness' || it.k === 'gamma') { const pv = body.querySelector('.dpreview'); if (pv) pv.style.filter = `brightness(${W.brightness}) contrast(${1 / W.gamma})`; } };
          row.append(inp, v);
        } else if (it.type === 'toggle') {
          const b = this.btn(W[it.k] ? 'ON' : 'OFF', () => { W[it.k] = !W[it.k]; if (tab === 'Graphics') W.preset = 'custom'; render(); }, 'tog ' + (W[it.k] ? 'on' : ''));
          row.appendChild(b);
        } else if (it.type === 'select') {
          const s = h('select'); for (const [val, lab] of it.options) { const o = h('option', '', esc(lab)); o.value = val; if (String(W[it.k]) === String(val)) o.selected = true; s.appendChild(o); }
          s.onchange = () => { const raw = s.value; W[it.k] = isNaN(+raw) ? raw : +raw; if (it.k === 'preset' && PRESETS[raw]) Object.assign(W, PRESETS[raw]); else if (tab === 'Graphics' && it.k !== 'preset') W.preset = 'custom'; G.audio.ui('move'); render(); };
          row.appendChild(s);
        }
        body.appendChild(row);
      }
    };
    render();
    const row = h('div', 'row end'); p.appendChild(row);
    row.append(
      this.btn('Restore Defaults', () => this.confirm('Restore all settings to their defaults? (Your camera perspective is kept.)', () => { const persp = G.settings.perspective; Object.assign(W, JSON.parse(JSON.stringify(SAVE.DEFAULT_SETTINGS)), { perspective: persp, defaultDiff: W.defaultDiff }); render(); })),
      this.btn('Cancel', () => { G.input.capture = null; this.pop(); }),
      this.btn('Apply', () => {
        G.input.capture = null;
        const persp = G.settings.perspective;
        const fsChange = !!W.fullscreen !== !!document.fullscreenElement;
        Object.assign(G.settings, W); G.settings.perspective = persp; SAVE.saveSettings(); G.applySettings();
        if (fsChange) { if (W.fullscreen) document.documentElement.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.().catch(() => {}); }
        this.updateHUD(); this.msg('Settings applied.'); this.pop(true);
      }, 'primary'),
    );
    this.push(p, () => { G.input.capture = null; this.pop(); });
  }

  // =============================================================== extras
  charSnap(key, opts) {
    if (this.snapCache[key] !== undefined) return this.snapCache[key];
    try {
      const sc = new THREE.Scene(); sc.background = new THREE.Color(0x101216); sc.add(new THREE.HemisphereLight(0xc0c8e0, 0x302020, 1.4)); const dl = new THREE.DirectionalLight(0xfff0e0, 2.2); dl.position.set(1, 2, 2); sc.add(dl);
      const r = buildHumanoid(opts); r.root.rotation.y = 0.35; sc.add(r.root); if (opts.scale) r.root.scale.setScalar(opts.scale);
      const H = (opts.scale || 1) * 1.8; const cam = new THREE.PerspectiveCamera(32, 0.75, 0.05, 20); cam.position.set(0, H * 0.55, H * 2.0); cam.lookAt(0, H * 0.5, 0);
      if (opts.kind === 'crawler') { cam.position.set(0, 1.2, 2.6); cam.lookAt(0, 0.3, 0); }
      this.snapCache[key] = this.snapshot(sc, cam, 240, 320);
    } catch (e) { console.warn(e); this.snapCache[key] = ''; }
    return this.snapCache[key];
  }
  extrasScreen() {
    const P = G.profile; const p = this.panel('Extras', 'wide extras');
    const tabs = h('div', 'stabs'), body = h('div', 'xbody'); p.append(tabs, body);
    let tab = 'Achievements';
    const CH_LOOK = { nadia: { kind: 'player', skin: '#c99e80', hair: '#2a1a12', pants: '#23262c' }, hale: { kind: 'cop' }, sato: { kind: 'doctor', skin: '#d4b090', hair: '#1a1a1a' }, eli: { kind: 'eli' }, ambrose: { kind: 'npc', shirt: '#3a3e44', pants: '#202226' } };
    const BE_LOOK = { walker: { kind: 'zombie', variant: 1, bloody: 1 }, runner: { kind: 'runner', variant: 2, bloody: 1 }, crawler: { kind: 'crawler', variant: 3, bloody: 1 }, brute: { kind: 'brute', variant: 1, bloody: 1, scale: 1.25 }, shrieker: { kind: 'shrieker', variant: 2, bloody: 1.2 }, collector: { kind: 'npc', shirt: '#14161a', pants: '#121314', skin: '#5a5e58', scale: 1.32 } };
    const render = () => {
      tabs.innerHTML = '';
      for (const t of ['Achievements', 'Documents', 'Bestiary', 'Characters', 'Gallery', 'Statistics']) tabs.appendChild(this.btn(t, () => { tab = t; render(); }, t === tab ? 'sel' : ''));
      body.innerHTML = '';
      if (tab === 'Achievements') {
        const n = Object.keys(P.achievements).length, all = Object.keys(story.ACHIEVEMENTS).length; body.appendChild(h('p', 'note', `${n} / ${all} unlocked`));
        const g = h('div', 'achgrid'); body.appendChild(g);
        for (const [k, a] of Object.entries(story.ACHIEVEMENTS)) g.appendChild(h('div', 'ach ' + (P.achievements[k] ? 'got' : ''), `<b>${P.achievements[k] ? '🏆' : '🔒'} ${esc(a.name)}</b><span>${esc(a.desc)}</span>${P.achievements[k] ? `<small>${fmtDate(P.achievements[k])}</small>` : ''}`));
      } else if (tab === 'Documents') { this.filesScreen(true); tab = 'Achievements'; return; }
      else if (tab === 'Bestiary' || tab === 'Characters') {
        const src = tab === 'Bestiary' ? story.BESTIARY : story.CHARACTERS; const got = k => tab === 'Bestiary' ? P.bestiary[k] : (P.chars || []).includes(k);
        const g = h('div', 'cards'); body.appendChild(g);
        for (const [k, d] of Object.entries(src)) {
          const look = tab === 'Bestiary' ? BE_LOOK[k] : CH_LOOK[k]; const img = got(k) && look ? this.charSnap(tab + k, look) : '';
          g.appendChild(h('div', 'xcard ' + (got(k) ? '' : 'locked'), got(k) ? `${img ? `<img src="${img}">` : '<div class="noimg">' + (k === 'host' ? '☣' : '✚') + '</div>'}<b>${esc(d.name)}</b>${d.role ? `<small>${esc(d.role)}</small>` : ''}<p>${esc(d.desc || d.bio)}</p>` : '<div class="noimg">?</div><b>???</b><p>Not yet encountered.</p>'));
        }
      } else if (tab === 'Gallery') {
        body.appendChild(h('p', 'note', 'Model renders unlock as you meet characters and creatures. Endings unlock their title cards.'));
        const g = h('div', 'cards gal'); body.appendChild(g);
        for (const [k, look] of Object.entries(CH_LOOK)) if ((P.chars || []).includes(k)) g.appendChild(h('div', 'xcard', `<img src="${this.charSnap('Characters' + k, look)}"><b>${esc(story.CHARACTERS[k].name)}</b>`));
        for (const [k, look] of Object.entries(BE_LOOK)) if (P.bestiary[k]) g.appendChild(h('div', 'xcard', `<img src="${this.charSnap('Bestiary' + k, look)}"><b>${esc(story.BESTIARY[k].name)}</b>`));
        const EN = { A: 'Ending A — Ashes', B: 'Ending B — Ember', C: 'Ending C — Daylight' };
        for (const e of ['A', 'B', 'C']) g.appendChild(h('div', 'xcard ending ' + ((P.endings || []).includes(e) ? '' : 'locked'), `<div class="noimg">${(P.endings || []).includes(e) ? e : '?'}</div><b>${(P.endings || []).includes(e) ? EN[e] : 'Locked ending'}</b>`));
      } else if (tab === 'Statistics') {
        const T = P.totals || {};
        body.innerHTML = `<table class="stats"><tr><td>Total playtime</td><td>${fmtTime(T.time)}</td></tr><tr><td>Infected defeated</td><td>${T.kills || 0}</td></tr><tr><td>Chapters completed</td><td>${T.chapters || 0}</td></tr><tr><td>Documents discovered</td><td>${P.docs.length} / ${Object.keys(story.DOCS).length}</td></tr><tr><td>Endings unlocked</td><td>${(P.endings || []).join(', ') || '—'}</td></tr><tr><td>Difficulties completed</td><td>${(P.cleared || []).map(d => SAVE.DIFF[d]?.short).join(', ') || '—'}</td></tr><tr><td>Achievements</td><td>${Object.keys(P.achievements).length} / ${Object.keys(story.ACHIEVEMENTS).length}</td></tr><tr><td>Bestiary entries</td><td>${Object.keys(P.bestiary).length} / ${Object.keys(story.BESTIARY).length}</td></tr></table>`;
      }
    };
    render();
    p.appendChild(h('div', 'row end')).appendChild(this.btn('Back', () => this.pop()));
    this.push(p);
  }
  credits(onDone) {
    const p = h('div', 'credits');
    p.innerHTML = `<div class="roll">
      <div class="logo">CINDER</div><p>A Halvern survival horror</p>
      <h4>Design, Programming, Story</h4><p>Developed with Claude Code (Anthropic)</p>
      <h4>Engine</h4><p>three.js (MIT License) · Vite</p>
      <h4>Art</h4><p>All 3D models, textures, decals and item icons are generated procedurally in code at runtime.<br>No third-party art assets are used.</p>
      <h4>Music & Sound</h4><p>All music and sound effects are synthesized live with the Web Audio API.<br>Original compositions — no samples.</p>
      <h4>Cast</h4><p>Nadia Kerr · Sgt. Marcus Hale · Dr. Ingrid Sato · Eli Kerr · "Overwatch"<br>and the citizens of Halvern</p>
      <h4>Special Thanks</h4><p>To everyone who ever held their breath in a dark corridor with two bullets left.</p>
      <p class="muted">All characters, places, organizations and events are fictional.</p>
      <p class="end">Thank you for playing.</p></div>`;
    const done = () => { clearTimeout(t); this.pop(true); if (onDone) onDone(); };
    p.appendChild(this.btn('Skip', done, 'skipbtn'));
    const t = setTimeout(done, 42000);
    this.push(p, done);
  }

  // =============================================================== game over / endings
  gameOver() {
    const msgs = ['Halvern claims another.', 'The city keeps its dead.', 'Nobody is coming.', 'They were always hungrier than you.', 'Ember goes out.'];
    const p = h('div', 'gameover', `<div class="gt">YOU DIED</div><div class="gs">${msgs[Math.floor(Math.random() * msgs.length)]}</div>`);
    const list = h('div', 'mm-list'); p.appendChild(list);
    list.append(
      this.btn('Restart Checkpoint', () => G.game.restartCheckpoint()),
      this.btn('Load Game', () => this.loadScreen()),
      this.btn('Main Menu', () => G.game.quitToMenu()),
    );
    p.appendChild(h('div', 'muted', `Deaths this campaign: ${G.save.stats.deaths}`));
    setTimeout(() => { this.closeAll(); this.push(p, false); }, 50);
  }
  async endingSequence(kind) {
    const E = {
      A: { title: 'ENDING A — ASHES', slides: [
        'You lower your hands. Sato takes the antiviral case and doesn\'t look back.',
        'The helicopter lifts her out of the shaft. The cart carries you east through the dark.',
        'At 05:30 the sky over Halvern turns white. You feel the heat through fourteen kilometres of rock.',
        'Three weeks later, Veyra Biotech announces a miracle: a cure for "the Halvern pathogen." Governments line up to buy it.',
        'Nobody asks where it came from. Nobody asks about Eli. The truth burned with the city.',
        'You are alive. Some nights you wish that felt like winning.'] },
      B: { title: 'ENDING B — EMBER', slides: [
        'The valve wheel is cold. You put your weight on it and do not let go.',
        'Through the vents, a pale mist rolls into every drain, every tunnel, every street of Halvern.',
        'Above you, the infected slow. Stop. Some of them sit down in the rain and cry like people waking from a long sleep.',
        'The first bomber wave turns back when the survivor beacons start lighting up across the city — hundreds of them.',
        'The last bomber does not get the message in time.',
        'They name the cure after the woman who held the valve. Ember. Eli would have liked that.'] },
      C: { title: 'ENDING C — DAYLIGHT', slides: [
        'You key the radio and read. Marlowe\'s prospectus. Ambrose\'s timeline. The acquisition memo with your name on it.',
        'Somewhere above, a news helicopter is listening on the emergency band. Then another. Then everyone.',
        'At 05:24 the strike is called off by someone very frightened in a very high office.',
        'Sato lowers the gun. "Do you know what you\'ve done?" — "Yes. I told the truth."',
        'The cart carries you, the antiviral and the evidence out of Halvern as the sun comes up.',
        'The trials last two years. Veyra\'s board is convicted. Ambrose is never found.',
        'In the last Black File, one line no one could explain: "HALVERN: PROOF OF MARKET. PHASE TWO — PENDING."',
        'Halvern was never the target. It was the product demonstration. And now the whole world has seen the receipt.'] },
    }[kind];
    this.closeAll(); this.showHUD(false); this.letterbox(false); this.subtitle(null);
    this.fade(true, 1.5); await wait(1.6);
    const p = h('div', 'ending'); this.push(p, false);
    for (const s of E.slides) { p.innerHTML = `<p class="es">${esc(s)}</p>`; this.fade(false, 1); await wait(Math.max(4, s.length * 0.06)); this.fade(true, 0.8); await wait(0.9); }
    p.innerHTML = `<div class="et">${E.title}</div>`; this.fade(false, 1.2); await wait(3.5);
    const s = G.save.stats;
    const rank = s.time < 3600 && s.deaths <= 2 ? 'S' : s.deaths <= 5 ? 'A' : s.deaths <= 10 ? 'B' : 'C';
    p.innerHTML = `<div class="et">${E.title}</div><table class="stats"><tr><td>Difficulty</td><td>${esc(SAVE.DIFF[G.save.difficulty].label)}</td></tr><tr><td>Perspective</td><td>${PERSP[G.settings.perspective].short}</td></tr><tr><td>Clear time</td><td>${fmtTime(s.time)}</td></tr><tr><td>Infected defeated</td><td>${s.kills}</td></tr><tr><td>Accuracy</td><td>${s.shots ? Math.round(s.hits / s.shots * 100) : 0}% (${s.headshots || 0} headshots)</td></tr><tr><td>Deaths</td><td>${s.deaths}</td></tr><tr><td>Saves</td><td>${s.saves}</td></tr><tr><td>Documents</td><td>${G.save.files.length} / ${Object.keys(story.DOCS).length} (Black Files ${story.BLACK_FILES.filter(f => G.save.files.includes(f)).length}/5)</td></tr><tr><td>Survivor Tags</td><td>${G.save.tags || 0} / 12</td></tr><tr><td>Rank</td><td class="rank">${rank}</td></tr></table>${kind !== 'C' ? '<p class="note">There is more to this story. Some files were never meant to be found…</p>' : ''}`;
    const row = h('div', 'row'); p.appendChild(row);
    await new Promise(res => row.appendChild(this.btn('Continue', res, 'primary')));
    this.pop(true);
    await new Promise(res => this.credits(res));
    G.game.quitToMenu();
  }
}
