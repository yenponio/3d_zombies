// Stalker (Collector) and boss encounters (Butcher, Host).
import * as THREE from 'three';
import { G, rand, clamp, damp, dampAngle, angleDiff, pick } from '../globals.js';
import { buildHumanoid, rot, walkCycle, rayHitRig } from '../models/humanoid.js';
import { simpleMat } from '../core/textures.js';
import { Zombie } from './zombie.js';

const _v = new THREE.Vector3();
function raySphere(o, d, c, r) { const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z; const b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - cc; if (disc < 0) return -1; return -b - Math.sqrt(disc); }
function warnRing(x, z, r, t) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.9, r, 40), new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z); G.scene.add(m);
  const fill = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0.15, depthWrite: false })); fill.rotation.x = -Math.PI / 2; fill.position.set(x, 0.025, z); fill.scale.setScalar(0.01); G.scene.add(fill);
  const o = { m, fill, t, max: t }; return o;
}
function updRing(o, dt) { o.t -= dt; const p = 1 - o.t / o.max; o.fill.scale.setScalar(Math.max(0.01, p)); o.m.material.opacity = 0.4 + Math.sin(G.time * 20) * 0.3; if (o.t <= 0) { G.scene.remove(o.m); G.scene.remove(o.fill); return true; } return false; }

// ======================================================= COLLECTOR (stalker)
export class Collector extends Zombie {
  constructor(x, z, o = {}) {
    super('walker', x, z, { ...o, look: { kind: 'npc', shirt: '#14161a', pants: '#121314', skin: '#5a5e58', height: 1.0 } });
    this.type = 'collector'; this.t = { ...this.t, dmg: 32, range: 1.7, view: 26, turn: 3.2, heavy: true, grab: false, pitch: 0.5 };
    this.root.scale.setScalar(1.32); this.radius = 0.45; this.maxHp = this.hp = 700 * (G.save.diffMul?.boss || 1);
    this.walkSpeed = 1.1; this.chaseSpeed = 2.45 * (G.save.diffMul?.speed || 1);
    // long coat, gas-mask face, hat
    const coat = simpleMat('#16181c', 0.85), mask = simpleMat('#3a3c38', 0.4, 0.5), lens = simpleMat('#ff3010', 0.2, 0, { emissive: 0xaa1000, emissiveIntensity: 2 });
    const b = this.rig;
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.42, 0.95, 14, 1, true), coat); tail.position.y = -0.4; tail.material.side = THREE.DoubleSide; b.hips.add(tail);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.2, 12), coat); collar.position.y = 0.35; b.chest.add(collar);
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), mask); m.position.set(0, 0.08, 0.06); m.scale.set(1, 1, 0.9); b.head.add(m);
    for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.028, 12), lens); l.position.set(s * 0.04, 0.12, 0.155); b.head.add(l); }
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.07, 10), mask); can.rotation.x = Math.PI / 2; can.position.set(0, 0.04, 0.17); b.head.add(can);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16), coat); hat.position.y = 0.21; b.head.add(hat);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.14, 14), coat); crown.position.y = 0.28; b.head.add(crown);
    this.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.owner = this.root; } });
    this.state = o.state || 'hunt'; this.downT = 0; this.stepT = 0; this.lostT = 0;
  }
  hear(pos) { if (this.state === 'down' || this.state === 'attack') return; this.lastKnown.copy(pos); if (this.state !== 'chase') this.setState('alert'); }
  canSee() {
    const P = G.player; if (P.hidden || P.inSafeRoom) return false;
    return super.canSee();
  }
  damage(amount, part, dir, point) {
    if (this.state === 'down' || this.dead) return;
    this.hp -= amount * (part === 'head' ? 1.8 : 1);
    if (point) G.effects.blood(point, dir, 0.6);
    G.audio.impact(point || this.pos, 'flesh');
    if (amount > 60 && this.state !== 'stagger') { this.prevState = 'chase'; this.setState('stagger'); this.stunT = 0.5; }
    if (this.hp <= 0) { this.setState('down'); this.downT = 9; this.hp = this.maxHp * 0.8; G.audio.roar(this.pos, 0.8); G.ui.msg('The Collector is down... for now. RUN.'); G.save.stats.collectorDowns = (G.save.stats.collectorDowns || 0) + 1; this.fallDir = -1; }
    if (this.state !== 'down' && this.state !== 'chase' && this.state !== 'attack' && this.state !== 'stagger') { this.lastKnown.copy(G.player.pos); this.setState('chase'); }
  }
  update(dt) {
    const P = G.player;
    this.stepT -= dt;
    const moving = ['chase', 'alert', 'hunt', 'wander'].includes(this.state);
    if (moving && this.stepT <= 0) { this.stepT = this.state === 'chase' ? 0.42 : 0.6; G.audio.step(this.pos, 'hard', 0.9, 2); }
    if (this.state === 'down') {
      this.timer += dt; this.downT -= dt; this.animate(dt, 0, 99);
      if (this.downT <= 0) { this.setState('getup2'); G.audio.roar(this.pos, 0.9); }
      return;
    }
    // hunting: if no target known, drift toward the player's rough area (it tracks by scent)
    if (this.state === 'hunt' || this.state === 'idle' || this.state === 'wander') {
      this.timer += dt; this.senseT -= dt;
      if (this.senseT <= 0) { this.senseT = 0.25; if (this.canSee()) { this.setState('chase'); G.audio.roar(this.pos, 1); G.audio.stinger(0.7); return; } }
      if (!this.huntTo || this.timer > 10) { this.timer = 0; const a = rand(0, 6.28), r = P.hidden ? rand(4, 9) : rand(1, 5); const x = P.pos.x + Math.cos(a) * r, z = P.pos.z + Math.sin(a) * r; this.huntTo = G.world.nav.walkable(x, z) && !P.inSafeRoom ? new THREE.Vector3(x, 0, z) : null; }
      if (this.huntTo) { const r = this.followPath(this.huntTo, this.walkSpeed * 1.3, dt, true); if (r !== 'moving') this.huntTo = null; }
      this.phase += dt * 5; this.root.rotation.y = this.yaw; this.animate(dt, this.walkSpeed * 1.3, 99); return;
    }
    // safe room: give up and leave
    if (P.inSafeRoom || P.hidden) {
      if (this.state === 'chase') { this.setState('search'); this.lostT = 0; if (P.hidden && !this.sawHide) { G.game.achieve('ghost'); } }
    }
    if (this.state === 'search') { this.lostT += dt; if (this.lostT > 7) { this.setState('hunt'); this.timer = 0; } }
    super.update(dt);
  }
}

// ======================================================= BUTCHER (boss 1)
export class Butcher {
  constructor(x, z, o = {}) {
    this.o = o; this.name = 'THE BUTCHER';
    this.rig = buildHumanoid({ kind: 'brute', variant: 2, bloody: 2, skin: '#7a7068', shirt: '#4a4a44' });
    this.root = this.rig.root; this.root.scale.setScalar(1.75); this.pos = this.root.position; this.pos.set(x, 0, z); this.yaw = o.yaw ?? Math.PI;
    this.maxHp = this.hp = 2600 * (G.save.diffMul?.boss || 1); this.radius = 0.85; this.phaseN = 1;
    const b = this.rig;
    // cleaver arm
    const steel = simpleMat('#8a8e90', 0.35, 0.85), rust = simpleMat('#4a2010', 0.7, 0.3);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.75, 0.32), steel); blade.position.set(0, -0.45, 0.08); b.rHand.add(blade);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.7, 0.05), rust); edge.position.set(0, -0.45, 0.25); b.rHand.add(edge);
    // sack hood with stitched face
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), simpleMat('#6a5a40', 1)); sack.scale.set(1, 1.25, 1.05); sack.position.y = 0.1; b.head.add(sack); this.sack = sack;
    for (let i = 0; i < 5; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.03, 0.01), simpleMat('#111', 1)); st.position.set(-0.04 + i * 0.02, 0.06, 0.15); b.head.add(st); }
    // exposed heart on the back
    this.heartM = simpleMat('#c01818', 0.3, 0, { emissive: 0x600000, emissiveIntensity: 1 });
    this.heart = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), this.heartM); this.heart.position.set(0, 0.18, -0.16); b.chest.add(this.heart);
    // meat hooks & chains on belt
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 6, 10, Math.PI * 1.4), steel); h.position.set(s * 0.18, -0.05, 0.1); b.hips.add(h); }
    this.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.state = 'intro'; this.timer = 0; this.cd = 2; this.phase = 0; this.rings = []; this.summons = 0;
  }
  get heartPos() { return this.heart.getWorldPosition(new THREE.Vector3()); }
  rayHit(o, d, maxT) {
    const hp = this.heartPos; const th = raySphere(o, d, hp, 0.24);
    const res = rayHitRig(this.rig, o, d, maxT);
    if (th > 0 && th < maxT && (!res || th <= res.t + 0.15)) return { t: th, part: 'heart', point: o.clone().addScaledVector(d, th) };
    return res;
  }
  damage(amount, part, dir, point, weapon) {
    if (this.dead || this.state === 'intro') return;
    let mul = part === 'heart' ? 3 : part === 'head' ? 1.4 : 0.5;
    if (this.state === 'stunned') mul *= 1.6;
    this.hp -= amount * mul; G.ui.bossBar(this.hp / this.maxHp, this.name);
    if (point) G.effects.blood(point, dir, part === 'heart' ? 2 : 0.8, true);
    G.audio.impact(point || this.pos, 'flesh');
    if (part === 'heart') { this.heartM.emissiveIntensity = 4; G.audio.groan(this.pos, 0.5, 0.8); }
    const f = this.hp / this.maxHp;
    if (this.phaseN === 1 && f < 0.6) { this.phaseN = 2; this.enterPhase2(); }
    if (this.phaseN === 2 && f < 0.28) { this.phaseN = 3; G.audio.roar(this.pos, 0.6); G.ui.msg('Its heart is swelling through its chest!'); this.heart.position.set(0, 0.18, 0.2); this.heart.scale.setScalar(1.5); }
    if (this.hp <= 0) this.die();
  }
  areaDamage(pos, r, dmg, kind) { if (Math.hypot(this.pos.x - pos.x, this.pos.z - pos.z) < r + 1) this.damage(dmg * 0.5, 'body', null, this.pos.clone().setY(1.5), kind); }
  meleeHit(p, f, dmg) { const dx = this.pos.x - p.x, dz = this.pos.z - p.z; if (Math.hypot(dx, dz) < 2.2) { this.damage(dmg, this.state === 'stunned' ? 'heart' : 'body', f, this.pos.clone().setY(1.4), 'knife'); return true; } return false; }
  enterPhase2() {
    this.sack.visible = false; G.audio.roar(this.pos, 0.55); G.cam.shake(0.6); G.ui.msg('The Butcher tears off its hood — it\'s enraged!');
    this.state = 'roar'; this.timer = 0;
  }
  summon() {
    const spots = this.o.bags || []; let n = 0;
    for (const s of spots) { if (n >= 2) break; if (Math.hypot(s[0] - G.player.pos.x, s[1] - G.player.pos.z) < 4) continue; const z = G.world.spawnZombie('crawler', s[0], s[1], { state: 'chase' }); if (z) { z.setState('chase'); n++; G.effects.blood(new THREE.Vector3(s[0], 0.3, s[1]), null, 2); } }
    if (n) G.ui.msg('The body bags are moving...');
  }
  die() {
    this.dead = true; this.state = 'dead'; this.timer = 0; G.audio.roar(this.pos, 0.45); G.audio.stinger(0.8); G.ui.bossBar(null);
    G.save.stats.kills++; if (this.o.onDefeat) this.o.onDefeat(this);
  }
  update(dt) {
    const P = G.player, b = this.rig; this.timer += dt; this.cd -= dt;
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; if (updRing(r, dt)) { this.rings.splice(i, 1); r.fn(); } }
    this.heartM.emissiveIntensity = damp(this.heartM.emissiveIntensity, 1 + Math.sin(G.time * (this.phaseN * 4)) * 0.6, 6, dt);
    if (this.dead) { b.body.rotation.x = damp(b.body.rotation.x, 1.5, 2, dt); b.body.position.y = damp(b.body.position.y, 0.15, 2, dt); rot(b.rUp, -2, 0, -0.5, 3, dt); return; }
    const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, dist = Math.hypot(dx, dz), face = Math.atan2(dx, dz);
    const speedMul = this.phaseN === 1 ? 1 : this.phaseN === 2 ? 1.25 : 1.5;
    let moving = 0;
    switch (this.state) {
      case 'intro': if (this.timer > 0.1 && this.o.introDone) this.state = 'stalk'; break;
      case 'roar': if (this.timer < 0.2) G.cam.shake(0.3); if (this.timer > 1.6) { this.state = 'stalk'; this.timer = 0; if (this.summons < 2) { this.summons++; this.summon(); } } break;
      case 'stalk': {
        this.yaw = dampAngle(this.yaw, face, 2.4 * speedMul, dt);
        if (dist > 2.6) { G.world.physics.move(this.pos, Math.sin(this.yaw) * 1.5 * speedMul * dt, Math.cos(this.yaw) * 1.5 * speedMul * dt, this.radius, 2.5); moving = 1.5 * speedMul; }
        if (this.cd <= 0) {
          if (dist < 3.4) { this.state = 'swing'; this.timer = 0; G.audio.attackGrunt(this.pos, 0.5); }
          else if (dist > 7 && Math.random() < 0.5) { this.state = 'charge_wind'; this.timer = 0; G.audio.roar(this.pos, 0.7); }
          else if (this.phaseN >= 2 && dist < 9 && Math.random() < 0.6) { this.state = 'slam'; this.timer = 0; const tx = P.pos.x, tz = P.pos.z; const ring = warnRing(tx, tz, 3.6, 1.1); ring.fn = () => this.slamHit(tx, tz); this.rings.push(ring); }
          this.cd = 0.6;
        }
        if (this.phaseN >= 2 && this.timer > 18 && this.summons < 3) { this.timer = 0; this.summons++; this.summon(); }
        break;
      }
      case 'swing': {
        if (this.timer < 0.65) this.yaw = dampAngle(this.yaw, face, 4, dt);
        if (this.timer > 0.75 && !this.hit) { this.hit = true; G.audio.gun('knife', this.pos); if (dist < 3.6 && Math.abs(angleDiff(this.yaw, face)) < 1.1) P.hurt(34 * (G.save.diffMul?.dmg || 1), this, 'heavy'); G.cam.shake(0.3); }
        if (this.timer > (this.phaseN === 3 ? 1.1 : 1.5)) { this.hit = false; this.state = this.phaseN === 3 && Math.random() < 0.5 && !this.combo ? 'swing' : 'stalk'; this.combo = this.state === 'swing'; this.timer = 0; this.cd = this.phaseN === 1 ? 1.4 : 0.9; }
        break;
      }
      case 'charge_wind': this.yaw = dampAngle(this.yaw, face, 5, dt); if (this.timer > 0.9) { this.state = 'charge'; this.timer = 0; } break;
      case 'charge': {
        const sp = 8.5; const before = this.pos.clone();
        const hitWall = G.world.physics.move(this.pos, Math.sin(this.yaw) * sp * dt, Math.cos(this.yaw) * sp * dt, this.radius, 2.5); moving = sp;
        if (this.timer % 0.25 < dt) G.audio.thud(this.pos, 1.6);
        if (dist < 1.6 && !this.hit) { this.hit = true; P.hurt(40 * (G.save.diffMul?.dmg || 1), this, 'heavy'); }
        const moved = before.distanceTo(this.pos);
        if (hitWall && moved < sp * dt * 0.5) { this.state = 'stunned'; this.timer = 0; this.hit = false; G.audio.thud(this.pos, 2.5); G.cam.shake(0.8, this.pos); G.effects.smoke(this.pos.clone().setY(1.5), 8, 1, 0.3); G.ui.msg('It\'s stunned — shoot the heart!'); }
        else if (this.timer > 2.4) { this.state = 'stalk'; this.timer = 0; this.hit = false; this.cd = 1; }
        break;
      }
      case 'stunned': if (this.timer > 3.2) { this.state = 'stalk'; this.timer = 0; this.cd = 1; } break;
      case 'slam': if (this.timer > 1.4) { this.state = 'stalk'; this.timer = 0; this.cd = 1.2; } break;
    }
    // animation
    this.root.rotation.y = this.yaw;
    if (moving) this.phase += dt * (moving * 2.2);
    walkCycle(b, this.phase, Math.min(1.4, moving / 1.5), 8, dt, { stride: 0.45 });
    const st = this.state;
    if (st === 'swing') { const p = this.timer; rot(b.rUp, p < 0.7 ? -2.9 : -0.3, 0, p < 0.7 ? -0.4 : 0.6, 14, dt); rot(b.rFo, p < 0.7 ? -1.2 : -0.1, 0, 0, 14, dt); rot(b.chest, 0, p < 0.7 ? 0.6 : -0.6, 0, 10, dt); }
    else if (st === 'charge' || st === 'charge_wind') { rot(b.spine, 0.6, 0, 0, 8, dt); rot(b.rUp, -0.6, 0, -0.3, 8, dt); rot(b.lUp, -0.6, 0, 0.3, 8, dt); rot(b.head, -0.4, 0, 0, 8, dt); }
    else if (st === 'stunned') { rot(b.spine, 0.9, 0, 0.3, 4, dt); rot(b.head, 0.6, 0, 0.4, 4, dt); rot(b.rUp, 0.2, 0, -0.4, 4, dt); rot(b.lUp, 0.2, 0, 0.4, 4, dt); b.hips.position.y = damp(b.hips.position.y, 0.6, 4, dt); }
    else if (st === 'slam') { const p = this.timer; rot(b.rUp, p < 1 ? -3 : -0.8, 0, -0.2, 12, dt); rot(b.lUp, p < 1 ? -3 : -0.8, 0, 0.2, 12, dt); rot(b.spine, p < 1 ? -0.3 : 0.7, 0, 0, 12, dt); }
    else if (st === 'roar' || st === 'intro') { rot(b.chest, -0.4, 0, 0, 6, dt); rot(b.head, -0.6, 0, 0, 6, dt); rot(b.rUp, -0.5, 0, -1.2, 6, dt); rot(b.lUp, -0.5, 0, 1.2, 6, dt); b.jaw.rotation.x = 0.8; }
    else { rot(b.spine, 0.25, 0, 0, 6, dt); rot(b.chest, 0.1, 0, 0, 6, dt); rot(b.rUp, -0.4 + Math.sin(this.phase) * 0.2, 0, -0.35, 6, dt); rot(b.lUp, Math.sin(this.phase) * 0.3, 0, 0.35, 6, dt); rot(b.head, 0, Math.sin(G.time) * 0.3, 0, 4, dt); }
  }
  slamHit(x, z) {
    G.audio.thud(new THREE.Vector3(x, 0, z), 2.5); G.cam.shake(0.7); G.effects.smoke(new THREE.Vector3(x, 0.2, z), 14, 1.4, 0.25); G.effects.sparks(new THREE.Vector3(x, 0.1, z), new THREE.Vector3(0, 1, 0), 20);
    if (Math.hypot(G.player.pos.x - x, G.player.pos.z - z) < 3.6) G.player.hurt(28 * (G.save.diffMul?.dmg || 1), { pos: new THREE.Vector3(x, 0, z) }, 'heavy');
  }
}

// ======================================================= HOST (final boss)
function blobGeo(r, seed) {
  const g = new THREE.IcosahedronGeometry(r, 4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + 0.18 * Math.sin(x * 3 + seed) * Math.sin(y * 2.3 + seed * 2) + 0.12 * Math.sin(z * 4.1 + y * 1.7); p.setXYZ(i, x * n, y * n, z * n); }
  g.computeVertexNormals(); return g;
}
export class Host {
  constructor(x, z, o = {}) {
    this.o = o; this.name = 'THE HOST'; this.c = new THREE.Vector3(x, 0, z);
    this.root = new THREE.Group(); this.root.position.copy(this.c); this.pos = this.root.position; this.radius = 3;
    const flesh = simpleMat('#5a2030', 0.35, 0, { emissive: 0x1a0408 }), vein = simpleMat('#2a0a20', 0.5);
    this.mass = new THREE.Group(); this.root.add(this.mass);
    const parts = [[0, 1.6, 0, 2.6], [1.2, 3.2, 0.3, 1.6], [-1.1, 2.8, -0.4, 1.7], [0, 4.4, 0, 1.3], [0.4, 0.7, 1.4, 1.3], [-0.8, 0.6, -1.2, 1.4]];
    parts.forEach(([px, py, pz, r], i) => { const m = new THREE.Mesh(blobGeo(r, i * 1.7), flesh); m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; this.mass.add(m); });
    for (let i = 0; i < 10; i++) { const v = new THREE.Mesh(new THREE.TorusGeometry(rand(1.2, 2.4), 0.06, 6, 20, rand(1, 2.5)), vein); v.position.set(0, rand(0.5, 4), 0); v.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3)); this.mass.add(v); }
    // ceiling stalk
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 4, 12), flesh); stalk.position.y = 6.5; this.mass.add(stalk);
    // pustules (weak points)
    this.pustules = [[1.9, 2.2, 1.3], [-1.8, 3.0, 1.0], [0.3, 4.6, 1.1]].map(p => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), simpleMat('#e0c040', 0.2, 0, { emissive: 0xc09010, emissiveIntensity: 1.5 })); m.material = m.material.clone();
      m.position.set(...p); this.mass.add(m); return { m, hp: 300 * (G.save.diffMul?.boss || 1), alive: true };
    });
    // tentacles
    this.tentacles = [];
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + 0.4; const base = new THREE.Group(); base.position.set(Math.cos(a) * 2, 1.2, Math.sin(a) * 2); this.root.add(base);
      const segs = []; let parent = base;
      for (let k = 0; k < 9; k++) { const j = new THREE.Group(); j.position.y = k ? 0.55 : 0; parent.add(j); const r = 0.28 - k * 0.025; const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, 0.4, 3, 8), flesh); m.position.y = 0.27; m.castShadow = true; j.add(m); segs.push(j); parent = j; }
      this.tentacles.push({ base, segs, a, state: 'idle', t: rand(0, 3), target: null });
    }
    // Eli — fused at the front of the mass
    this.eli = buildHumanoid({ kind: 'shrieker', skin: '#8a8078', shirt: '#b0b4b0', variant: 1, bloody: 1.5 });
    this.eli.root.position.set(0, 0.9, 2.3); this.eli.root.scale.setScalar(1.25); this.eli.body.rotation.x = -0.2; this.root.add(this.eli.root);
    this.phaseN = 1; this.eliHp = this.eliMax = 1700 * (G.save.diffMul?.boss || 1); this.timer = 0; this.rings = []; this.spawnT = 14; this.state = 'intro';
    this.coreGlow = new THREE.PointLight(0xff4060, 0, 14, 1.5); this.coreGlow.position.set(0, 2, 0); this.root.add(this.coreGlow);
  }
  get hpFrac() { if (this.phaseN === 1) return this.pustules.reduce((s, p) => s + Math.max(0, p.hp), 0) / (900 * (G.save.diffMul?.boss || 1)); if (this.phaseN === 2) return this.eliHp / this.eliMax; return 0; }
  rayHit(o, d, maxT) {
    let best = null;
    if (this.phaseN === 1) for (const p of this.pustules) { if (!p.alive) continue; const c = p.m.getWorldPosition(_v); const t = raySphere(o, d, c, 0.5); if (t > 0 && t < maxT && (!best || t < best.t)) best = { t, part: 'pustule', point: o.clone().addScaledVector(d, t), p }; }
    if (this.phaseN === 2 && this.eliFree) { const h = rayHitRig(this.eli, o, d, maxT); if (h && (!best || h.t < best.t)) best = h; }
    // mass blocks shots
    const t = raySphere(o, d, this.c.clone().setY(2), 2.6);
    if (t > 0 && t < maxT && (!best || t < best.t - 0.3)) best = { t, part: 'mass', point: o.clone().addScaledVector(d, t) };
    return best;
  }
  damage(amount, part, dir, point, weapon, extra) {
    if (this.state === 'intro' || this.dead) return;
    if (point) G.effects.blood(point, dir, 0.7);
    if (part === 'mass') { G.audio.impact(point, 'flesh'); return; }
    if (this.phaseN === 1 && part === 'pustule') {
      const p = this.pustules.find(q => q.alive && q.m.getWorldPosition(_v).distanceTo(point) < 0.8);
      if (!p) return; p.hp -= amount; p.m.material.emissiveIntensity = 4; G.audio.sizzle(point);
      if (p.hp <= 0) { p.alive = false; p.m.visible = false; G.effects.blood(point, null, 4, true); G.audio.roar(this.c, 1.3); G.cam.shake(0.4); if (this.pustules.every(q => !q.alive)) this.toPhase2(); }
    } else if (this.phaseN === 2 && this.eliFree) {
      const mul = part === 'head' ? 2 : part === 'body' ? 1 : 0.6; this.eliHp -= amount * mul; G.audio.impact(point || this.eliPos, 'flesh');
      if (amount * mul > 70 && this.eliState !== 'leap') { this.eliState = 'stagger'; this.eliT = 0; }
      if (this.eliHp <= 0) this.toPhase3();
    }
    G.ui.bossBar(this.hpFrac, this.name);
  }
  areaDamage(pos, r, dmg, kind) {
    if (this.phaseN === 1) for (const p of this.pustules) if (p.alive && p.m.getWorldPosition(_v).distanceTo(pos) < r + 1.5) this.damage(dmg * 0.5, 'pustule', null, p.m.getWorldPosition(new THREE.Vector3()));
    if (this.phaseN === 2 && this.eliFree && this.eliPos.distanceTo(pos) < r) this.damage(dmg, 'body', null, this.eliPos.clone().setY(1.2));
  }
  meleeHit(p, f, dmg) { if (this.phaseN === 2 && this.eliFree && this.eliPos.distanceTo(p) < 2.2) { this.damage(dmg, 'body', f, this.eliPos.clone().setY(1.3)); return true; } return false; }
  get eliPos() { return this.eli.root.getWorldPosition(new THREE.Vector3()); }
  toPhase2() {
    this.phaseN = 2; G.audio.roar(this.c, 0.8); G.cam.shake(1); G.ui.msg('Eli tears himself free of the mass!');
    // detach Eli into the world
    const wp = this.eliPos; this.root.remove(this.eli.root); G.scene.add(this.eli.root); this.eli.root.position.set(wp.x, 0, wp.z); this.eli.body.rotation.x = 0; this.eliFree = true; this.eliState = 'roar'; this.eliT = 0; this.eliYaw = 0; this.eliPhase = 0;
    G.ui.bossBar(1, 'ELI — THE HOST');
    if (this.o.onPhase2) this.o.onPhase2(this);
  }
  toPhase3() {
    this.phaseN = 3; this.eliState = 'collapse'; this.eliT = 0; G.audio.roar(this.c, 1.1); G.ui.bossBar(null);
    this.coreGlow.intensity = 30; this.mass.children[0].scale.set(1, 0.85, 1);
    if (this.o.onPhase3) this.o.onPhase3(this);
  }
  defeat() { this.dead = true; this.state = 'dead'; this.timer = 0; if (this.o.onDefeat) this.o.onDefeat(this); }
  tentacleAttack(t) {
    const P = G.player; const tx = P.pos.x + P.vel.x * 0.4, tz = P.pos.z + P.vel.z * 0.4;
    t.state = 'wind'; t.t = 0; t.target = new THREE.Vector3(tx, 0, tz);
    const ring = warnRing(tx, tz, 1.7, 1.15); ring.fn = () => { t.state = 'slam'; t.t = 0; G.audio.thud(t.target, 2); G.cam.shake(0.35, t.target); G.effects.smoke(t.target.clone().setY(0.2), 6, 0.8, 0.25); if (Math.hypot(P.pos.x - tx, P.pos.z - tz) < 1.8) P.hurt(26 * (G.save.diffMul?.dmg || 1), { pos: t.target }, 'heavy'); };
    this.rings.push(ring);
  }
  update(dt) {
    const P = G.player; this.timer += dt;
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; if (updRing(r, dt)) { this.rings.splice(i, 1); r.fn(); } }
    const pulse = 1 + Math.sin(G.time * 2.2) * 0.03; this.mass.scale.set(pulse, 1 / pulse, pulse);
    for (const p of this.pustules) if (p.alive) p.m.material.emissiveIntensity = damp(p.m.material.emissiveIntensity, 1.2 + Math.sin(G.time * 5 + p.m.position.x) * 0.5, 5, dt);
    if (this.dead) { this.mass.scale.multiplyScalar(1 - dt * 0.1); this.coreGlow.intensity = damp(this.coreGlow.intensity, 0, 1, dt); for (const t of this.tentacles) t.segs.forEach((s, k) => { s.rotation.x = damp(s.rotation.x, 0.4, 2, dt); }); return; }
    // tentacles
    const active = this.state !== 'intro';
    let attacking = this.tentacles.filter(t => t.state !== 'idle').length;
    for (const t of this.tentacles) {
      t.t += dt;
      const toP = Math.atan2(P.pos.x - (this.c.x + t.base.position.x), P.pos.z - (this.c.z + t.base.position.z));
      if (t.state === 'idle') {
        t.segs.forEach((s, k) => { s.rotation.x = Math.sin(G.time * 1.4 + k * 0.6 + t.a) * 0.18; s.rotation.z = Math.cos(G.time * 1.1 + k * 0.5 + t.a * 2) * 0.15; });
        const rate = this.phaseN === 3 ? 2.2 : this.phaseN === 2 ? 5.5 : 3.6;
        if (active && t.t > rate + rand(0, 1.5) && attacking < (this.phaseN === 2 ? 1 : 2) && P.pos.distanceTo(this.c) < 16) { this.tentacleAttack(t); attacking++; }
      } else if (t.state === 'wind') {
        t.base.rotation.y = damp(t.base.rotation.y, -toP + Math.PI / 2 + 1.57 * 0, 4, dt);
        t.segs.forEach((s, k) => { s.rotation.x = damp(s.rotation.x, -0.25, 4, dt); s.rotation.z = damp(s.rotation.z, 0, 4, dt); });
      } else if (t.state === 'slam') {
        // whip down toward target
        const d = Math.hypot(t.target.x - (this.c.x + t.base.position.x), t.target.z - (this.c.z + t.base.position.z));
        const lean = Math.min(1.5, d / 4.5);
        t.base.lookAt(t.target.x, 1.2, t.target.z); t.base.rotateX(Math.PI / 2 * lean);
        t.segs.forEach((s, k) => { s.rotation.x = damp(s.rotation.x, 0.08, 12, dt); s.rotation.z = 0; });
        if (t.t > 0.9) { t.state = 'recover'; t.t = 0; }
      } else if (t.state === 'recover') {
        t.base.rotation.x = damp(t.base.rotation.x, 0, 3, dt); t.base.rotation.z = damp(t.base.rotation.z, 0, 3, dt);
        if (t.t > 1) { t.state = 'idle'; t.t = 0; t.base.rotation.set(0, 0, 0); }
      }
    }
    // crawler spawns from vents
    if (active && this.phaseN < 3) { this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = this.phaseN === 1 ? 16 : 22; const live = G.world.zombies.filter(z => !z.dead).length; if (live < 4 && this.o.vents) G.world.spawnHidden(pick(['crawler', 'walker', 'crawler']), this.o.vents, { state: 'chase' })?.setState('chase'); } }
    // Eli fused: writhing
    const e = this.eli;
    if (!this.eliFree) { rot(e.chest, -0.2 + Math.sin(G.time * 1.5) * 0.15, Math.sin(G.time) * 0.3, 0, 4, dt); rot(e.head, -0.3, Math.sin(G.time * 0.7) * 0.5, 0, 4, dt); rot(e.lUp, -1 + Math.sin(G.time * 2) * 0.4, 0, 0.8, 4, dt); rot(e.rUp, -1.3 + Math.sin(G.time * 1.6) * 0.4, 0, -0.8, 4, dt); e.jaw.rotation.x = 0.4 + Math.sin(G.time * 3) * 0.2; return; }
    this.updateEli(dt);
  }
  updateEli(dt) {
    const e = this.eli, P = G.player; this.eliT += dt;
    const ep = e.root.position, dx = P.pos.x - ep.x, dz = P.pos.z - ep.z, dist = Math.hypot(dx, dz), face = Math.atan2(dx, dz);
    let moving = 0;
    switch (this.eliState) {
      case 'roar': rot(e.chest, -0.5, 0, 0, 6, dt); e.jaw.rotation.x = 1; if (this.eliT > 1.4) { this.eliState = 'stalk'; this.eliT = 0; this.cd = 1; } break;
      case 'stalk': {
        this.eliYaw = dampAngle(this.eliYaw, face, 5, dt); this.cd -= dt;
        if (dist > 2) { G.world.physics.move(ep, Math.sin(this.eliYaw) * 3.1 * dt, Math.cos(this.eliYaw) * 3.1 * dt, 0.45); moving = 3.1; }
        if (this.cd <= 0) {
          if (dist < 2.3) { this.eliState = 'claw'; this.eliT = 0; G.audio.attackGrunt(ep, 1.4); }
          else if (dist > 6 && Math.random() < 0.55) { this.eliState = 'leap'; this.eliT = 0; this.leapFrom = ep.clone(); this.leapTo = P.pos.clone(); G.audio.scream(ep, 1.1, 1); const r = warnRing(P.pos.x, P.pos.z, 2.4, 0.9); r.fn = () => {}; this.rings.push(r); }
          else if (dist > 4) { this.eliState = 'spit'; this.eliT = 0; }
          this.cd = 0.5;
        }
        break;
      }
      case 'claw': if (this.eliT < 0.45) this.eliYaw = dampAngle(this.eliYaw, face, 8, dt); if (this.eliT > 0.5 && !this.hit) { this.hit = true; if (dist < 2.6) P.hurt(24 * (G.save.diffMul?.dmg || 1), { pos: ep }, 'heavy'); } if (this.eliT > 1.1) { this.hit = false; this.eliState = 'stalk'; this.eliT = 0; this.cd = 0.9; } break;
      case 'leap': {
        const p = Math.min(1, this.eliT / 0.9); const pos = this.leapFrom.clone().lerp(this.leapTo, p); ep.x = pos.x; ep.z = pos.z; ep.y = Math.sin(p * Math.PI) * 2.5;
        G.world.physics.resolve(ep, 0.45);
        if (p >= 1) { ep.y = 0; G.audio.thud(ep, 2); G.cam.shake(0.6); G.effects.smoke(ep.clone().setY(0.2), 10, 1.2, 0.25); if (Math.hypot(P.pos.x - ep.x, P.pos.z - ep.z) < 2.4) P.hurt(30 * (G.save.diffMul?.dmg || 1), { pos: ep }, 'heavy'); this.eliState = 'stalk'; this.eliT = 0; this.cd = 1.2; }
        break;
      }
      case 'spit': this.eliYaw = dampAngle(this.eliYaw, face, 8, dt); if (this.eliT > 0.6 && !this.hit) { this.hit = true; G.audio.spit(ep); for (let i = -1; i <= 1; i++) { const from = ep.clone().setY(2); const a = face + i * 0.2; const flat = Math.min(dist, 14), spd = 12, tf = flat / spd; G.weapons.addProjectile({ kind: 'bile', pos: from, vel: new THREE.Vector3(Math.sin(a) * spd, (1.2 - 2 + 0.5 * 9.8 * tf * tf) / tf, Math.cos(a) * spd), dmg: 16 }); } } if (this.eliT > 1.2) { this.hit = false; this.eliState = 'stalk'; this.eliT = 0; this.cd = 1; } break;
      case 'stagger': if (this.eliT > 0.7) { this.eliState = 'stalk'; this.eliT = 0; } break;
      case 'collapse': { e.body.rotation.x = damp(e.body.rotation.x, 0.9, 2, dt); e.hips.position.y = damp(e.hips.position.y, 0.5, 2, dt); break; }
    }
    e.root.rotation.y = this.eliYaw;
    if (moving) this.eliPhase += dt * 9;
    if (this.eliState !== 'collapse') {
      walkCycle(e, this.eliPhase, moving ? 1.2 : 0, 10, dt, { stride: 0.8, knee: 0.4, thighBias: -0.3, crouch: 0.15 });
      const st = this.eliState;
      if (st === 'claw') { const p = this.eliT; rot(e.rUp, p < 0.5 ? -2.6 : -0.6, 0, -0.5, 14, dt); rot(e.chest, 0, p < 0.5 ? 0.5 : -0.6, 0, 12, dt); }
      else if (st === 'leap') { rot(e.lUp, -2.8, 0, 0.4, 12, dt); rot(e.rUp, -2.8, 0, -0.4, 12, dt); rot(e.lTh, -1.2, 0, 0, 12, dt); rot(e.rTh, -1.2, 0, 0, 12, dt); }
      else if (st === 'spit') { rot(e.chest, -0.6, 0, 0, 10, dt); e.jaw.rotation.x = 1.1; }
      else if (st === 'stagger') { rot(e.chest, -0.5, 0.3, 0, 14, dt); rot(e.head, -0.7, 0, 0.3, 14, dt); }
      else { rot(e.spine, 0.5, 0, 0, 6, dt); rot(e.rUp, -1.2 + Math.sin(this.eliPhase) * 0.3, 0, -0.3, 6, dt); rot(e.lUp, -0.6 + Math.sin(this.eliPhase) * 0.4, 0, 0.5, 6, dt); }
    }
  }
}
