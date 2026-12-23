// Player character: movement, animation, health, flashlight, grab struggle.
import * as THREE from 'three';
import { G, clamp, damp, dampAngle, angleDiff, rand } from '../globals.js';
import { buildHumanoid, rot, walkCycle } from '../models/humanoid.js';

export class Player {
  constructor() {
    this.rig = buildHumanoid({ kind: 'player', skin: '#c99e80', hair: '#2a1a12', pants: '#23262c', shoes: '#1a1510' });
    this.root = this.rig.root; this.pos = this.root.position;
    this.vel = new THREE.Vector3(); this.yaw = 0; this.radius = 0.3;
    this.maxHp = 100; this.hp = 100;
    this.flashOn = true;
    this.flash = new THREE.SpotLight(0xfff1d8, 60, 30, 0.52, 0.55, 1.4);
    this.flash.castShadow = true; this.flash.shadow.mapSize.set(1024, 1024); this.flash.shadow.camera.near = 0.3; this.flash.shadow.camera.far = 30; this.flash.shadow.bias = -0.0008; this.flash.shadow.normalBias = 0.03;
    this.fill = new THREE.PointLight(0x8090b0, 1.2, 4, 2);
    this.phase = 0; this.stepSide = 0; this.invuln = 0; this.dodgeT = 0; this.dodgeCd = 0; this.hurtT = 0; this.downT = 0; this.stunT = 0; this.aimBlend = 0;
    this.weaponMesh = null; this.anim = { recoil: 0, reload: 0, reloadKind: null, swing: 0, throwT: 0 };
    this.crouching = false; this.sprinting = false; this.aiming = false; this.dead = false;
  }
  place(x, z, yaw) { this.pos.set(x, 0, z); this.yaw = yaw; this.root.rotation.y = yaw; this.vel.set(0, 0, 0); if (G.cam) { G.cam.yaw = yaw; G.cam.pitch = -0.1; G.cam.snap(); } this.grabbed = null; this.dodgeT = 0; }
  forward() { return new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  camForward() { const y = G.cam.yaw; return new THREE.Vector3(Math.sin(y), 0, Math.cos(y)); }
  get inSafeRoom() { const r = G.world.roomAt(this.pos.x, this.pos.z); return r && G.world.room(r).safe; }
  clearOf(d) { const minX = d.horiz ? d.x : d.x, maxX = d.horiz ? d.x + d.len : d.x + 1, minZ = d.horiz ? d.z : d.z, maxZ = d.horiz ? d.z + 1 : d.z + d.len; const p = this.pos; return !(p.x + 0.3 > minX && p.x - 0.3 < maxX && p.z + 0.3 > minZ && p.z - 0.3 < maxZ); }

  setWeaponMesh(mesh) {
    if (this.weaponMesh) this.weaponMesh.parent.remove(this.weaponMesh);
    this.weaponMesh = mesh; if (!mesh) return;
    mesh.position.set(0, -0.08, 0.03); mesh.rotation.set(Math.PI / 2, 0, 0); // point along hand forward
    this.rig.rHand.add(mesh);
  }

  hurt(dmg, src, kind = 'hit') {
    if (this.dead || this.invuln > 0 || G.state === 'cutscene') return false;
    if (this.dodgeT > 0.05 && this.dodgeT < 0.4) { G.ui.flashText('DODGED'); return false; }
    this.hp -= dmg; G.save.stats.damage += dmg;
    this.invuln = kind === 'fire' ? 0.2 : 0.7; this.hurtT = 0.35;
    G.ui.damageFlash(Math.min(1, dmg / 30)); G.cam.shake(Math.min(0.6, dmg / 40));
    if (kind !== 'fire') G.audio.hurt(1);
    G.viewmodel && G.viewmodel.hurt(); G.input.rumble(Math.min(1, dmg / 25), 200);
    if (src && src.pos && kind !== 'fire') {
      const dx = this.pos.x - src.pos.x, dz = this.pos.z - src.pos.z, d = Math.hypot(dx, dz) || 1;
      this.knock = new THREE.Vector3(dx / d, 0, dz / d).multiplyScalar(kind === 'heavy' ? 5 : 2.2);
      G.effects.blood(new THREE.Vector3(this.pos.x, 1.3, this.pos.z), null, 0.6);
    }
    if (kind === 'heavy' && this.hp > 0) { this.downT = 1.3; G.weapons.cancel(); }
    if (this.hp <= 0) this.die();
    return true;
  }
  grab(z, dmg) {
    if (this.dead || this.invuln > 0 || this.grabbed) return;
    if (this.dodgeT > 0.05 && this.dodgeT < 0.4) { G.ui.flashText('DODGED'); return; }
    this.grabbed = { z, t: 0, dur: 1.6, dmg, mash: 0 }; z.setState('grabbing'); G.weapons.cancel();
    G.audio.attackGrunt(z.pos, z.t.pitch); G.ui.struggle(true);
  }
  updateGrab(dt) {
    const g = this.grabbed; g.t += dt;
    const I = G.input; if (I.actHit('interact') || I.actHit('dodge') || I.mouse.leftPressed) { g.mash++; g.t += 0.09; G.cam.shake(0.15); }
    const face = Math.atan2(g.z.pos.x - this.pos.x, g.z.pos.z - this.pos.z); this.yaw = dampAngle(this.yaw, face, 12, dt);
    G.ui.struggleProgress(g.t / g.dur);
    if (g.t >= g.dur) {
      const freed = g.mash >= 7;
      const dmg = freed ? g.dmg * 0.5 : g.dmg;
      this.grabbed = null; G.ui.struggle(false);
      G.audio.bite(this.pos); G.effects.blood(new THREE.Vector3(this.pos.x, 1.5, this.pos.z), null, 1.2);
      this.invuln = 0; this.hurt(dmg, g.z, 'bite'); this.invuln = 1.2;
      if (freed) G.ui.flashText('BROKE FREE');
      if (!g.z.dead) { g.z.setState('stagger'); g.z.stunT = 1.0; g.z.knock = new THREE.Vector3(Math.sin(face) * 2.5, 0, Math.cos(face) * 2.5); g.z.attackCd = 2; }
    }
  }
  // hiding in a locker: the player is sealed in, the camera looks out through the slats
  toggleHide(x, z, yaw) {
    if (this.dead || this.grabbed) return;
    if (!this.hidden) {
      this.hidden = { x, z, yaw, from: this.pos.clone() }; this.vel.set(0, 0, 0); this.crouching = false; G.weapons.cancel();
      this.pos.set(x, 0, z); this.yaw = yaw; this.root.rotation.y = yaw;
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      G.cam.setOverride({ pos: new THREE.Vector3(x + fx * 0.18, 1.6, z + fz * 0.18), look: new THREE.Vector3(x + fx * 5, 1.35, z + fz * 5), fov: 62, speed: 6 });
      G.audio.door(this.pos, 'close'); G.ui.hiding(true);
    } else {
      const h = this.hidden; this.hidden = null; G.cam.clearOverride(); G.ui.hiding(false);
      const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
      this.pos.set(h.x + fx * 0.85, 0, h.z + fz * 0.85); G.world.physics.resolve(this.pos, this.radius);
      G.cam.yaw = h.yaw; this.yaw = h.yaw; G.audio.door(this.pos, 'open');
    }
  }
  stun(t) { this.stunT = Math.max(this.stunT, t); G.cam.shake(0.4); }
  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }
  die() {
    if (this.dead) return; this.dead = true; this.hp = 0; this.deathT = 0; G.weapons.cancel(); G.ui.struggle(false); this.grabbed = null;
    G.audio.hurt(1.5); G.audio.stinger(1); G.save.stats.deaths++;
    setTimeout(() => G.game.gameOver(), 3200);
  }

  update(dt) {
    const I = G.input, b = this.rig;
    this.invuln -= dt; this.hurtT -= dt; this.dodgeCd -= dt; this.stunT -= dt;
    // low health feedback
    const frac = this.hp / this.maxHp;
    G.audio.lowHealth = frac < 0.3 && !this.dead ? 1 - frac / 0.3 : 0;
    if (this.dead) { this.animDeath(dt); this.updateLight(dt); return; }
    if (this.hidden) { this.vel.set(0, 0, 0); if (G.state === 'play' && (I.actHit('dodge') || I.actHit('fwd'))) this.toggleHide(); this.updateLight(dt); return; }
    if (this.grabbed) { this.updateGrab(dt); this.animate(dt, 0, 0); this.updateLight(dt); return; }
    if (this.knock) { G.world.physics.move(this.pos, this.knock.x * dt, this.knock.z * dt, this.radius); this.knock.multiplyScalar(Math.exp(-7 * dt)); if (this.knock.lengthSq() < 0.01) this.knock = null; }
    const canAct = G.state === 'play' && this.downT <= 0;
    if (this.downT > 0) this.downT -= dt;
    // input
    let ix = 0, iz = 0;
    if (canAct) { if (I.act('fwd')) iz += 1; if (I.act('back')) iz -= 1; if (I.act('right')) ix += 1; if (I.act('left')) ix -= 1; ix += I.padState.lx; iz -= I.padState.ly; }
    const il = Math.hypot(ix, iz); if (il > 0) { ix /= il; iz /= il; }
    if (canAct && (I.actHit('crouch') || I.actHit('crouch2'))) { this.crouching = !this.crouching; }
    if (canAct && I.actHit('flashlight')) { this.flashOn = !this.flashOn; G.audio.ui('switch'); }
    if (G.settings.aimToggle) { if (I.mouse.rightPressed || I.padHit('aim')) I.toggles.aim = !I.toggles.aim; } else I.toggles.aim = false;
    this.aiming = canAct && (G.settings.aimToggle ? I.toggles.aim : I.aimHeld()) && this.dodgeT <= 0 && !G.weapons.blocksAim();
    if (G.settings.sprintToggle) { if (I.actHit('sprint')) I.toggles.sprint = !I.toggles.sprint; if (il === 0) I.toggles.sprint = false; }
    this.sprinting = canAct && (G.settings.sprintToggle ? I.toggles.sprint : I.act('sprint')) && iz > 0.1 && !this.aiming && G.weapons.canSprint();
    if (this.sprinting) this.crouching = false;
    // camera-relative direction
    const fpsMode = G.cam.blend > 0.5, cy = fpsMode ? G.cam.yaw : G.cam.moveYaw, fx = Math.sin(cy), fz = Math.cos(cy), rx = -Math.cos(cy), rz = Math.sin(cy);
    let mx = fx * iz + rx * ix, mz = fz * iz + rz * ix;
    // dodge
    if (canAct && I.actHit('dodge') && this.dodgeCd <= 0 && this.dodgeT <= 0) {
      this.dodgeT = 0.5; this.dodgeCd = 0.85; G.weapons.cancel(); G.audio.whoosh();
      if (il > 0) this.dodgeDir = new THREE.Vector3(mx, 0, mz); else this.dodgeDir = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this.dodgeLocal = Math.atan2(this.dodgeDir.x, this.dodgeDir.z) - this.yaw;
    }
    let speed = 0; const hurtMul = frac < 0.3 ? 0.78 : 1, stunMul = this.stunT > 0 ? 0.45 : 1;
    if (this.dodgeT > 0) {
      this.dodgeT -= dt; const s = this.dodgeT > 0.15 ? 6.2 : 2;
      G.world.physics.move(this.pos, this.dodgeDir.x * s * dt, this.dodgeDir.z * s * dt, this.radius);
      speed = 0;
    } else if (il > 0) {
      speed = this.aiming ? 1.25 : this.crouching ? 1.3 : this.sprinting ? 4.6 : 2.35;
      if (iz < -0.1 && !this.aiming) speed *= 0.85;
      const fl = G.world.room(G.world.roomAt(this.pos.x, this.pos.z)).floor;
      speed *= hurtMul * stunMul * (G.weapons.reloading ? 0.75 : 1) * (fl === 'water' ? 0.72 : 1);
      this.vel.set(mx * speed, 0, mz * speed);
      G.world.physics.move(this.pos, this.vel.x * dt, this.vel.z * dt, this.radius);
      if (!this.aiming && !fpsMode) this.yaw = dampAngle(this.yaw, Math.atan2(mx, mz), this.sprinting ? 9 : 11, dt);
    } else this.vel.set(0, 0, 0);
    if (fpsMode) this.yaw = G.cam.yaw; else if (this.aiming || G.weapons.firingHold > 0) this.yaw = dampAngle(this.yaw, G.cam.yaw, 18, dt);
    this.root.rotation.y = this.yaw;
    // footsteps
    if (speed > 0) {
      const prev = this.phase; this.phase += dt * (speed * 3.1 + 1);
      if (Math.floor(prev / Math.PI) !== Math.floor(this.phase / Math.PI)) {
        const R = G.world.room(G.world.roomAt(this.pos.x, this.pos.z));
        const surface = R.floor === 'water' ? 'water' : 'hard';
        G.audio.step(this.pos, surface, this.crouching ? 0.08 : this.sprinting ? 0.35 : 0.2);
        if (!this.crouching) G.world.noise(this.pos, this.sprinting ? 9 : 3.5, 'step');
      }
    }
    this.animate(dt, speed, il);
    this.updateLight(dt);
  }
  updateLight(dt) {
    const f = this.flash;
    const ch = this.rig.chest.getWorldPosition(new THREE.Vector3());
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    f.position.copy(ch).addScaledVector(right, -0.15); f.position.y += 0.25;
    const aim = G.cam.aimPoint || ch.clone().add(this.forward().multiplyScalar(5));
    const wantDir = aim.clone().sub(f.position).normalize();
    if (!this.aiming) { // flashlight swings with body, follows camera loosely
      const cf = G.cam.dir(); wantDir.lerp(cf, 0.6).normalize();
    }
    this._ld = this._ld || wantDir.clone(); this._ld.lerp(wantDir, 1 - Math.exp(-12 * dt)).normalize();
    f.target.position.copy(f.position).addScaledVector(this._ld, 5);
    // auto-exposure: a flashlight pressed against a wall or a face shouldn't blow out to white
    let near = clamp(0.22 + f.position.distanceTo(aim) / 5, 0.25, 1);
    // ...and the same for a body standing in the beam (skin and pale clothing bloom to white up close)
    const bodies = G.world.boss ? [...G.world.zombies, G.world.boss] : G.world.zombies;
    for (const z of bodies) {
      if (!z.pos) continue;
      const dx = z.pos.x - f.position.x, dz = z.pos.z - f.position.z, d = Math.hypot(dx, dz); if (d > 5 || d < 0.01) continue;
      if ((dx * this._ld.x + dz * this._ld.z) / (d * Math.hypot(this._ld.x, this._ld.z) || 1) < 0.85) continue; // outside the cone
      near = Math.min(near, clamp(Math.pow(d / 4.5, 1.4), 0.14, 1));
    }
    this._near = this._near == null ? near : this._near + (near - this._near) * (1 - Math.exp(-6 * dt));
    f.intensity = this.flashOn && !this.dead ? 55 * (G.settings.flash ?? 1) * this._near : 0;
    this.fill.position.set(this.pos.x, 2.2, this.pos.z); this.fill.intensity = 0.8;
  }

  animate(dt, speed, il) {
    const b = this.rig, k = 12, W = G.weapons, aim = this.aiming || W.firingHold > 0;
    this.aimBlend = damp(this.aimBlend, aim ? 1 : 0, 14, dt);
    // lower body
    if (this.dodgeT > 0) {
      const p = 1 - this.dodgeT / 0.5; const crouch = Math.sin(p * Math.PI) * 0.45;
      b.hips.position.y = damp(b.hips.position.y, 0.98 - crouch, 20, dt);
      rot(b.lTh, -1.0, 0, 0.2, 16, dt); rot(b.rTh, -0.4, 0, -0.2, 16, dt); rot(b.lShin, 1.6, 0, 0, 16, dt); rot(b.rShin, 1.2, 0, 0, 16, dt);
      rot(b.spine, 0.6, 0, Math.sin(this.dodgeLocal) * 0.4, 16, dt);
    } else if (this.downT > 0) {
      b.hips.position.y = damp(b.hips.position.y, 0.45, 10, dt); rot(b.lTh, -1.4, 0, 0.2, 10, dt); rot(b.rTh, -0.5, 0, -0.1, 10, dt); rot(b.lShin, 2.2, 0, 0, 10, dt); rot(b.rShin, 1.8, 0, 0, 10, dt); rot(b.spine, 0.6, 0, 0.2, 10, dt);
    } else {
      // local movement direction for strafe/backpedal when aiming
      let back = 1; if (aim && speed > 0) { const md = Math.atan2(this.vel.x, this.vel.z); back = Math.cos(angleDiff(this.yaw, md)) < -0.3 ? -1 : 1; }
      const amt = clamp(speed / 2.35, 0, 1.6);
      walkCycle(b, this.phase * back, amt, k, dt, { stride: this.sprinting ? 0.8 : 0.5, crouch: this.crouching ? 0.32 : 0, knee: this.crouching ? 0.7 : 0, thighBias: this.crouching ? -0.5 : 0 });
      rot(b.spine, (this.sprinting ? 0.22 : this.crouching ? 0.3 : 0.04) + (this.hurtT > 0 ? -0.25 : 0), 0, 0, 8, dt);
      if (this.hp / this.maxHp < 0.3) b.spine.rotation.z = Math.sin(this.phase) * 0.06 + 0.08; // limp
    }
    const pitch = G.cam.pitch;
    // upper body / arms
    const swing = Math.sin(this.phase) * clamp(speed / 2.35, 0, 1.4);
    const wpn = W.current, twoHand = wpn && (wpn.id === 'shotgun' || wpn.id === 'rifle');
    if (this.grabbed) {
      rot(b.lUp, -1.6, 0, 0.6, 14, dt); rot(b.rUp, -1.6, 0, -0.6, 14, dt); rot(b.lFo, -1.4, 0, 0, 14, dt); rot(b.rFo, -1.4, 0, 0, 14, dt);
      rot(b.chest, -0.3 + Math.sin(G.time * 20) * 0.05, Math.sin(G.time * 13) * 0.15, 0, 14, dt); rot(b.head, -0.2, 0.3, 0, 10, dt); return;
    }
    const ab = this.aimBlend, A = this.anim;
    A.recoil = damp(A.recoil, 0, 14, dt);
    if (A.swing > 0) A.swing -= dt; if (A.throwT > 0) A.throwT -= dt;
    // chest twist toward aim pitch
    rot(b.chest, -pitch * 0.35 * ab - A.recoil * 0.1, 0, 0, 14, dt);
    rot(b.head, -pitch * 0.4 * ab, 0, 0, 10, dt);
    if (A.swing > 0) {
      // knife slash: right arm sweeps across
      const p = 1 - A.swing / 0.35;
      rot(b.rUp, -1.4, 0, -1.2 + p * 2.2, 30, dt); rot(b.rFo, -0.5, 0, 0, 30, dt); rot(b.chest, 0, 0.6 - p * 1.2, 0, 30, dt);
      rot(b.lUp, -0.4, 0, 0.3, 10, dt); rot(b.lFo, -0.8, 0, 0, 10, dt);
    } else if (A.throwT > 0) {
      const p = 1 - A.throwT / 0.5;
      rot(b.rUp, p < 0.5 ? -2.8 : -1.2, 0, -0.2, 18, dt); rot(b.rFo, p < 0.5 ? -1.2 : -0.1, 0, 0, 18, dt); rot(b.lUp, -1.2, 0, 0.3, 10, dt);
    } else if (ab > 0.05 && wpn && wpn.id !== 'knife') {
      const up = -Math.PI / 2 - pitch - A.recoil * 0.35;
      if (wpn.type === 'throw') { rot(b.rUp, -2.5, 0, -0.2, 14, dt); rot(b.rFo, -1.2, 0, 0, 14, dt); rot(b.lUp, up * 0.9, 0, 0.3, 14, dt); rot(b.lFo, -0.2, 0, 0, 14, dt); }
      else if (twoHand) {
        rot(b.rUp, up + 0.35, 0.15, -0.1, 18, dt); rot(b.rFo, -1.3, 0, 0, 18, dt);
        rot(b.lUp, up + 0.05, -0.55, 0.15, 18, dt); rot(b.lFo, -0.35, 0, 0, 18, dt);
        rot(b.rHand, 1.2 + A.recoil * 0.3, 0, 0, 18, dt);
      } else {
        rot(b.rUp, up, 0.25, 0, 18, dt); rot(b.rFo, -0.05, 0, 0, 18, dt);
        rot(b.lUp, up + 0.05, -0.45, 0.05, 18, dt); rot(b.lFo, -0.25, 0, 0, 18, dt); rot(b.rHand, A.recoil * 0.4, 0, 0, 18, dt);
      }
    } else {
      // relaxed / low ready, natural swing
      const r = W.reloading ? 1 : 0;
      if (r) {
        const p = W.reloadProgress;
        rot(b.rUp, -0.9, 0.3, 0, 12, dt); rot(b.rFo, -1.1, 0, 0, 12, dt);
        rot(b.lUp, -0.7 + Math.sin(p * Math.PI * 2) * 0.3, -0.2, 0.2, 12, dt); rot(b.lFo, -1.5 + Math.sin(p * Math.PI) * 0.4, 0, 0, 12, dt);
        rot(b.rHand, twoHand ? 1.2 : 0.4, 0, -0.3, 12, dt); rot(b.head, 0.45, 0, 0, 8, dt);
      } else if (twoHand) {
        rot(b.rUp, -0.5 + swing * 0.1, 0.2, -0.1, 8, dt); rot(b.rFo, -1.2, 0, 0, 8, dt); rot(b.lUp, -0.7 - swing * 0.1, -0.5, 0.2, 8, dt); rot(b.lFo, -1.1, 0, 0, 8, dt); rot(b.rHand, 1.4, 0, 0, 8, dt);
      } else {
        rot(b.rUp, swing * 0.4 - (wpn && wpn.id !== 'knife' ? 0.3 : 0), 0, -0.08, 8, dt); rot(b.rFo, -0.3 - (wpn && wpn.id !== 'knife' ? 0.4 : 0), 0, 0, 8, dt); rot(b.rHand, 0, 0, 0, 8, dt);
        rot(b.lUp, -swing * 0.4, 0, 0.08, 8, dt); rot(b.lFo, -0.3, 0, 0, 8, dt);
      }
    }
    if (A.interactT > 0) { A.interactT -= dt; const s = Math.sin((1 - A.interactT / 0.6) * Math.PI); rot(b.lUp, -1.3 * s - 0.2, 0, 0.1, 20, dt); rot(b.lFo, -0.3, 0, 0, 20, dt); rot(b.head, 0.3 * s, 0, 0, 10, dt); }
    if (A.healT > 0) { A.healT -= dt; const s = Math.sin((1 - A.healT / 1.1) * Math.PI); rot(b.lUp, -0.9 * s, 0, 0.3, 14, dt); rot(b.lFo, -1.8 * s, 0, 0, 14, dt); rot(b.rUp, -0.6 * s, 0, -0.3, 14, dt); rot(b.rFo, -1.6 * s, 0, 0, 14, dt); rot(b.head, 0.4 * s, 0, 0, 10, dt); }
    if (this.hurtT > 0) { b.chest.rotation.x -= 0.2 * this.hurtT; b.head.rotation.x -= 0.4 * this.hurtT; }
    if (b.pony) b.pony.rotation.x = damp(b.pony.rotation.x, 0.3 + speed * 0.12 + Math.sin(this.phase * 2) * 0.1, 6, dt);
  }
  animDeath(dt) {
    const b = this.rig; this.deathT += dt;
    b.body.rotation.x = damp(b.body.rotation.x, -1.45, 3.5, dt); b.body.position.y = damp(b.body.position.y, 0.18, 4, dt);
    rot(b.lUp, 0.2, 0, 1.2, 4, dt); rot(b.rUp, -0.2, 0, -1.0, 4, dt); rot(b.lTh, -0.2, 0, 0.2, 4, dt); rot(b.rTh, 0.1, 0, -0.2, 4, dt); rot(b.lShin, 0.4, 0, 0, 4, dt); rot(b.head, 0, 0.8, 0, 4, dt);
  }
  revive() { if (this.hidden) this.toggleHide(); this.dead = false; this.hp = this.maxHp; this.rig.body.rotation.set(0, 0, 0); this.rig.body.position.set(0, 0, 0); this.downT = 0; this.knock = null; this.grabbed = null; this.stunT = 0; }
}
