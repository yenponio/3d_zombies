// Cutscene director + horror event toolkit.
import * as THREE from 'three';
import { G, rand, wait } from '../globals.js';
import { buildHumanoid, rot } from '../models/humanoid.js';
import { simpleMat } from '../core/textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const Cutscene = {
  active: false, skip: false,
  async run(fn, { skippable = true, keepState = false } = {}) {
    if (this.active) return; this.active = true; this.skip = false; this.skippable = skippable;
    const prev = G.state; G.state = 'cutscene'; G.ui.letterbox(true); G.weapons.cancel(); G.player.aimBlend = 0;
    G.player.vel.set(0, 0, 0);
    try { await fn(this); } catch (e) { console.error(e); }
    G.cam.clearOverride(); G.ui.letterbox(false); G.ui.subtitle(null);
    this.active = false; this.skip = false;
    if (G.state === 'cutscene') G.state = keepState ? prev : 'play';
    if (G.state === 'play') G.game.relock();
  },
  // directed camera; cut=true for hard cut
  cam(pos, look, o = {}) { G.cam.setOverride({ pos: pos.isVector3 ? pos : V(...pos), look: look.isVector3 ? look : V(...look), fov: o.fov, speed: this.skip ? 50 : o.speed ?? 2.2, cut: o.cut || this.skip }); },
  async wait(s) { const end = performance.now() + s * 1000; while (performance.now() < end && !this.skip) await new Promise(r => requestAnimationFrame(r)); },
  async say(name, text, dur) { if (this.skip) return; G.ui.subtitle(name, text); G.audio.radio && name === 'OVERWATCH' && G.audio.radio(); await this.wait(dur ?? Math.max(2.2, text.length * 0.055)); G.ui.subtitle(null); },
  async fade(out, t = 0.8) { G.ui.fade(out, this.skip ? 0.05 : t); await this.wait(t); },
  async title(t, sub, d = 3.5) { G.ui.chapterCard(t, sub); await this.wait(d); },
  requestSkip() { if (this.active && this.skippable) this.skip = true; },
};

// ---- NPC actor for cutscenes / scenes ----
export function makeActor(kind, x, z, yaw = 0, look = {}) {
  const rig = buildHumanoid({ kind, ...look }); rig.root.position.set(x, 0, z); rig.root.rotation.y = yaw; G.scene.add(rig.root);
  return {
    rig, root: rig.root, talkT: 0,
    sit() { rig.hips.position.y = 0.5; rot(rig.lTh, -1.5, 0, 0.1, 99, 1); rot(rig.rTh, -1.5, 0, -0.1, 99, 1); rot(rig.lShin, 1.5, 0, 0, 99, 1); rot(rig.rShin, 1.5, 0, 0, 99, 1); },
    update(dt) { this.talkT += dt; rig.jaw.rotation.x = this.talking ? 0.05 + Math.abs(Math.sin(this.talkT * 12)) * 0.12 : 0.02; rot(rig.chest, Math.sin(this.talkT * 1.2) * 0.03, 0, 0, 4, dt); rot(rig.head, 0, Math.sin(this.talkT * 0.6) * 0.15, 0, 3, dt); if (this.pose) this.pose(dt); },
    remove() { G.scene.remove(rig.root); },
  };
}

// ---- Horror event toolkit ----
export const Horror = {
  // dark figure that stands still and vanishes when the player approaches or after dur
  silhouette(x, z, { yaw, dur = 6, vanishDist = 7, kind = 'npc', look = { shirt: '#0a0a0a', pants: '#0a0a0a', skin: '#141414', hair: '#050505' }, onVanish } = {}) {
    const rig = buildHumanoid({ kind, ...look }); rig.root.position.set(x, 0, z);
    rig.root.rotation.y = yaw ?? Math.atan2(G.player.pos.x - x, G.player.pos.z - z);
    rig.root.traverse(o => { if (o.isMesh) { o.material = simpleMat('#050505', 1); } });
    G.scene.add(rig.root);
    const ev = { t: 0, update(dt) { this.t += dt; const d = Math.hypot(G.player.pos.x - x, G.player.pos.z - z); if (this.t > dur || d < vanishDist) { G.scene.remove(rig.root); G.audio.ui('back'); if (onVanish) onVanish(); return true; } return false; } };
    Horror.events.push(ev); return ev;
  },
  knock(pos, n = 3, gap = 0.6) { for (let i = 0; i < n; i++) setTimeout(() => G.state === 'play' && G.audio.door(pos, 'bang'), i * gap * 1000); },
  // phone rings until picked up (adds interaction)
  phone(x, z, { label = 'Answer the phone', lines = [], onAnswer } = {}) {
    const pos = V(x, 1, z); let ringing = true;
    const loop = setInterval(() => { if (!ringing) return clearInterval(loop); if (G.state !== 'play' || !G.world) return; const t = G.audio.ctx?.currentTime; if (!t) return; const o = G.audio.out(pos, { vol: 0.5 }); for (let i = 0; i < 6; i++) { G.audio.tone(o, { t: t + i * 0.08, type: 'square', f: 900 + (i % 2) * 300, dur: 0.07, vol: 0.12 }); } }, 2200);
    G.world.addInteract({ id: 'phone_' + x, x, z, y: 1, r: 1.6, label, fn: async () => { ringing = false; G.world.removeInteract('phone_' + x); G.audio.radio(); for (const [n, l] of lines) await G.ui.dialogLine(n, l); if (onAnswer) onAnswer(); } });
    return { stop() { ringing = false; G.world.removeInteract('phone_' + x); } };
  },
  footsteps(from, to, n = 8, heavy = 1.4) { for (let i = 0; i < n; i++) setTimeout(() => { if (G.state !== 'play') return; const p = from.clone().lerp(to, i / (n - 1)); G.audio.step(p, 'hard', 0.6, heavy); }, i * 480); },
  openDoor(d, delay = 0) { setTimeout(() => { if (!d || d.open || d.broken) return; d.swing = 1; d.open = d.st.open = true; d.col.enabled = false; d.st.unlocked = true; G.audio.door(d.pos, 'open'); }, delay * 1000); },
  radioStatic(lines = []) { G.audio.radio(); (async () => { for (const [n, l] of lines) { G.audio.radio(); await G.ui.dialogLine(n, l, true); } })(); },
  flicker(dur = 2) { const defs = G.world.lightDefs; const saved = defs.map(d => d.flicker); defs.forEach(d => d.flicker = 1.4); setTimeout(() => defs.forEach((d, i) => d.flicker = saved[i]), dur * 1000); },
  blackout(dur = 2.5) { const defs = G.world.lightDefs; defs.forEach(d => { d._on = d.on; d.on = false; }); G.audio.door(G.player.pos, 'metal'); setTimeout(() => defs.forEach(d => d.on = d._on ?? true), dur * 1000); },
  // something appears behind the player; camera whips around
  behind(type = 'walker', dist = 2.2) {
    const P = G.player, f = G.cam.dir(); const x = P.pos.x - f.x * dist, z = P.pos.z - f.z * dist;
    if (!G.world.nav.walkable(x, z)) return null;
    const zb = G.world.spawnZombie(type, x, z, { state: 'chase', yaw: Math.atan2(P.pos.x - x, P.pos.z - z) }); if (!zb) return null;
    zb.setState('chase'); G.audio.stinger(1); G.audio.attackGrunt(zb.pos, 1);
    if (G.settings.cinematicCams) G.cam.focus(new THREE.Vector3(x, 1.5, z), 1.2);
    return zb;
  },
  // corpse that suddenly grabs when approached
  fakeCorpse(x, z, yaw = 0, wake = 1.8) { return G.world.spawnZombie('walker', x, z, { state: 'dormant', yaw, wakeDist: wake }); },
  // zombie crashes through a window
  windowCrash(x, z, tx, tz, type = 'runner') {
    const win = G.world.physics.boxes.find(b => b.window && x >= b.minX - 0.6 && x <= b.maxX + 0.6 && z >= b.minZ - 0.6 && z <= b.maxZ + 0.6);
    if (win) { if (win.glass) win.glass.visible = false; win.enabled = false; G.audio.glass(V(x, 1.4, z)); G.effects.sparks(V(x, 1.4, z), V(0, 0, 1), 16); }
    const zb = G.world.spawnZombie(type, tx, tz, { state: 'chase' }); zb && zb.setState('chase'); G.audio.stinger(1); G.cam.shake(0.3);
    if (win) setTimeout(() => { win.enabled = true; }, 1500);
    return zb;
  },
  events: [],
  update(dt) { for (let i = this.events.length - 1; i >= 0; i--) if (this.events[i].update(dt)) this.events.splice(i, 1); },
  clear() { this.events.length = 0; },
};
