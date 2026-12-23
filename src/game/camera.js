// Camera rig: third-person (over-the-shoulder + optional fixed cinematic shots), first-person, cutscene overrides.
import * as THREE from 'three';
import { G, clamp, damp, lerp, angleDiff, rand } from '../globals.js';
import { rayHitRig } from '../models/humanoid.js';

const UP = new THREE.Vector3(0, 1, 0);
export class CameraRig {
  constructor(cam) {
    this.cam = cam; this.yaw = 0; this.pitch = -0.1; this.blend = G.settings.perspective === 'fps' ? 1 : 0; this.shoulder = 1;
    this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.override = null; this.ovBlend = 0;
    this.trauma = 0; this.kickP = 0; this.fixedBlend = 0; this.moveYaw = 0; this.aimPoint = new THREE.Vector3(); this.fovCur = 70;
    this.focusT = 0; this.bobT = 0; this.tilt = 0; this.dist = 2.4;
  }
  get fps() { return this.blend > 0.5; }
  wantFps() { return G.settings.perspective === 'fps'; }
  dir() { const cp = Math.cos(this.pitch); return new THREE.Vector3(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp); }
  snap() { this.snapNext = true; }
  shake(a, from) { if (from && G.player) { const d = from.distanceTo ? Math.hypot(from.x - G.player.pos.x, from.z - G.player.pos.z) : 0; a *= clamp(1 - d / 25, 0, 1); } this.trauma = Math.min(1, this.trauma + a * (G.settings.shake ?? 1)); }
  kick(a) { this.kickP += a; this.pitch += a * 0.55; }
  // cutscene: set a directed camera. {pos, look, fov, speed}
  setOverride(o) { this.override = o; if (o && o.cut) { this.ovPos = o.pos.clone(); this.ovLook = o.look.clone(); this.ovBlend = 1; } }
  clearOverride() { this.override = null; }
  // brief horror focus: swing camera to look at a point
  focus(point, dur = 1.5) { this.focusPoint = point.clone(); this.focusT = dur; }

  update(dt) {
    const I = G.input, P = G.player, S = G.settings;
    const playing = G.state === 'play';
    // look input
    if (playing && !P.dead) {
      const sens = (S.sens ?? 1) * 0.0022 * (P.aiming ? (S.aimSens ?? 0.75) : 1);
      const inv = S.invertY ? -1 : 1;
      this.yaw -= I.mouse.dx * sens; this.pitch -= I.mouse.dy * sens * inv;
      const ps = I.padState, gs = (S.padSens ?? 1) * 2.6 * dt * (P.aiming ? 0.6 : 1);
      this.yaw -= ps.rx * gs; this.pitch -= ps.ry * gs * 0.7 * inv;
      if (I.actHit('shoulder')) this.shoulder *= -1;
      this.aimAssist(dt);
    }
    // recoil recovery
    const rec = this.kickP * Math.min(1, dt * 7); this.kickP -= rec; this.pitch -= rec * 0.4;
    const fpsWant = this.wantFps() ? 1 : 0;
    this.blend = damp(this.blend, fpsWant, 6, dt); if (Math.abs(this.blend - fpsWant) < 0.01) this.blend = fpsWant;
    this.pitch = clamp(this.pitch, -1.25, this.blend > 0.5 ? 1.35 : 1.0);
    P.root.visible = !P.hidden && (this.blend < 0.6 || !!this.override || G.state === 'cutscene');

    // ---------- third-person ----------
    const crouch = P.crouching ? 0.42 : 0, aim = P.aimBlend;
    const pivot = new THREE.Vector3(P.pos.x, 1.58 - crouch + P.rig.body.position.y * 0.5, P.pos.z);
    if (P.dead) pivot.y = 0.8;
    const f = this.dir(), right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const dist = lerp(2.5 * (S.camDist ?? 1), 1.2, aim), side = lerp(0.52, 0.62, aim) * this.shoulder;
    const shoulderPt = pivot.clone().addScaledVector(right, side);
    // keep shoulder point out of walls
    const sh = G.world.physics.raycast(pivot, right.clone().multiplyScalar(Math.sign(side)), Math.abs(side) + 0.2, b => b.walk && !b.floor);
    if (sh) shoulderPt.copy(pivot).addScaledVector(right, Math.sign(side) * Math.max(0, sh.dist - 0.25));
    const back = f.clone().negate();
    let tpsPos = shoulderPt.clone().addScaledVector(back, dist);
    const hit = G.world.physics.raycast(shoulderPt, back, dist + 0.25, b => (b.walk || b.wall) && !b.floor && !b.window);
    if (hit) tpsPos = shoulderPt.clone().addScaledVector(back, Math.max(0.25, hit.dist - 0.25));
    if (tpsPos.y < 0.3) tpsPos.y = 0.3;
    const ceil = G.world.room(G.world.roomAt(P.pos.x, P.pos.z)); if (!ceil.outdoor) tpsPos.y = Math.min(tpsPos.y, (ceil.h || G.world.def.wallH || 3.2) - 0.2);
    let tpsLook = tpsPos.clone().add(f);
    // fixed cinematic shots in selected rooms (third-person only, not while aiming)
    const room = G.world.room(G.world.roomAt(P.pos.x, P.pos.z));
    // fixed room cameras removed: third-person always stays over the shoulder
    const useFixed = false;
    this.fixedBlend = damp(this.fixedBlend, useFixed ? 1 : 0, 3, dt);
    if (this.fixedBlend > 0.001 && room.fixedCam) {
      const fc = new THREE.Vector3(...room.fixedCam), lk = pivot.clone(); lk.y -= 0.3;
      this.lastFixed = { fc, lk };
    }
    if (this.fixedBlend > 0.001 && this.lastFixed) {
      tpsPos.lerp(this.lastFixed.fc, this.fixedBlend); tpsLook.lerp(this.lastFixed.lk, this.fixedBlend);
    }
    // movement yaw: camera-relative; locked while keys held through camera cuts
    const moving = I.act('fwd') || I.act('back') || I.act('left') || I.act('right') || Math.hypot(I.padState.lx, I.padState.ly) > 0.2;
    const curYaw = this.fixedBlend > 0.5 && this.lastFixed ? Math.atan2(this.lastFixed.lk.x - this.lastFixed.fc.x, this.lastFixed.lk.z - this.lastFixed.fc.z) : this.yaw;
    if (!moving || this.fixedBlend < 0.05 || this.fixedBlend > 0.95 && Math.abs(angleDiff(this.moveYaw, curYaw)) < 0.01) this.moveYaw = curYaw;
    if (this.fixedBlend < 0.05) this.moveYaw = this.yaw;
    if (P.aiming && this.fixedBlend > 0.3) { this.yaw = P.yaw; }

    // ---------- first-person ----------
    const eye = (P.crouching ? 1.12 : 1.62) + (P.dodgeT > 0 ? -0.25 * Math.sin((1 - P.dodgeT / 0.5) * Math.PI) : 0);
    const fpsPos = new THREE.Vector3(P.pos.x, eye, P.pos.z).addScaledVector(new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 0.12);
    const spd = P.vel.length(); const reduce = S.motionReduce ? 0.3 : 1;
    this.bobT += dt * (spd > 0.1 ? spd * 2.2 : 0);
    const bobA = (S.headBob ?? 1) * reduce * (P.aiming ? 0.25 : 1) * clamp(spd / 3, 0, 1.4);
    fpsPos.y += Math.abs(Math.sin(this.bobT)) * 0.045 * bobA; fpsPos.addScaledVector(right, Math.sin(this.bobT) * 0.025 * bobA);
    if (P.dead) { fpsPos.y = lerp(eye, 0.25, clamp(P.deathT / 1.2, 0, 1)); }
    let fpsLook = fpsPos.clone().add(f);
    if (P.grabbed) { const z = P.grabbed.z.rig.head.getWorldPosition(new THREE.Vector3()); fpsLook = z; fpsPos.addScaledVector(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)), 0.01); }
    // ---------- blend perspectives ----------
    const b = this.blend; const e = b * b * (3 - 2 * b);
    const wantPos = tpsPos.clone().lerp(fpsPos, e), wantLook = tpsLook.clone().lerp(fpsLook, e);
    // horror focus
    if (this.focusT > 0) { this.focusT -= dt; const k = clamp(Math.min(this.focusT, 1.0), 0, 1) * 0.85; wantLook.lerp(this.focusPoint, k); }
    // cutscene override blending
    if (this.override) {
      const o = this.override; this.ovPos = this.ovPos || this.pos.clone(); this.ovLook = this.ovLook || this.look.clone();
      const sp = o.speed ?? 2.5;
      this.ovPos.lerp(o.pos, 1 - Math.exp(-sp * dt)); this.ovLook.lerp(o.look, 1 - Math.exp(-sp * 1.4 * dt));
      this.ovBlend = damp(this.ovBlend, 1, 4, dt);
    } else { this.ovBlend = damp(this.ovBlend, 0, 4, dt); if (this.ovBlend < 0.01) { this.ovPos = null; this.ovLook = null; } }
    let finalPos = wantPos, finalLook = wantLook;
    if (this.ovPos && this.ovBlend > 0.001) { finalPos = wantPos.clone().lerp(this.ovPos, this.ovBlend); finalLook = wantLook.clone().lerp(this.ovLook, this.ovBlend); }
    // smoothing (only third person; first person stays locked to the head)
    const sm = S.camSmooth ?? 0.5;
    if (this.snapNext || b > 0.98 && !this.ovPos) { this.pos.copy(finalPos); this.look.copy(finalLook); this.snapNext = false; }
    else { const k = lerp(40, 10, sm) * (this.ovPos ? 3 : 1); this.pos.lerp(finalPos, 1 - Math.exp(-k * dt)); this.look.lerp(finalLook, 1 - Math.exp(-k * 1.3 * dt)); }
    if (b > 0.98 && !this.ovPos) { this.pos.copy(finalPos); this.look.copy(finalLook); }
    this.cam.position.copy(this.pos); this.cam.up.copy(UP); this.cam.lookAt(this.look);
    // tilt (fps dodge / damage), shake
    const strafe = (I.act('right') ? 1 : 0) - (I.act('left') ? 1 : 0);
    this.tilt = damp(this.tilt, b > 0.5 && !S.motionReduce ? -strafe * 0.012 + (P.dodgeT > 0 ? 0.05 : 0) : 0, 6, dt);
    this.cam.rotateZ(this.tilt);
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const sh2 = this.trauma * this.trauma * (S.motionReduce ? 0.3 : 1);
    if (sh2 > 0) { const t = G.time * 40; this.cam.rotateX(Math.sin(t * 1.1) * 0.04 * sh2); this.cam.rotateY(Math.sin(t * 0.9 + 2) * 0.04 * sh2); this.cam.rotateZ(Math.sin(t * 1.3 + 4) * 0.05 * sh2); }
    // fov
    const base = S.fov ?? 70; const w = G.weapons.current;
    const adsZoom = w && w.id === 'revolver' ? 0.62 : 0.74;
    let fov = base * lerp(1, lerp(0.82, adsZoom, b), aim);
    if (this.override && this.override.fov) fov = lerp(fov, this.override.fov, this.ovBlend);
    if (P.sprinting && b > 0.5) fov *= 1.06;
    this.fovCur = damp(this.fovCur, fov, 10, dt);
    if (Math.abs(this.cam.fov - this.fovCur) > 0.01) { this.cam.fov = this.fovCur; this.cam.updateProjectionMatrix(); }
    // aim point (for flashlight + third-person arm aim)
    const ad = this.dir(); const o = this.cam.position;
    const r = G.world.physics.raycast(o, ad, 60, bx => bx.bullets || bx.floor);
    this.aimPoint.copy(o).addScaledVector(ad, r ? r.dist : 60);
  }
  aimAssist(dt) {
    const P = G.player, S = G.settings; const amt = S.aimAssist ?? 0; if (!P.aiming || amt <= 0) return;
    const o = this.cam.position, d = this.dir(); let best = null, ba = 0.07 * amt + 0.02;
    for (const z of G.world.zombies) {
      if (z.dead || z.pos.distanceTo(P.pos) > 18) continue;
      const tgt = (P.crouching || G.weapons.current.id === 'shotgun' ? z.rig.chest : z.rig.head).getWorldPosition(new THREE.Vector3());
      const v = tgt.clone().sub(o); const dist = v.length(); v.normalize(); const a = Math.acos(clamp(v.dot(d), -1, 1));
      if (a < ba && G.world.losPoint(o, tgt)) { ba = a; best = v; }
    }
    if (best) { const wy = Math.atan2(best.x, best.z), wp = Math.asin(clamp(best.y, -1, 1)); const k = 1 - Math.exp(-3 * amt * dt); this.yaw += angleDiff(this.yaw, wy) * k; this.pitch += (wp - this.pitch) * k; }
  }
}
