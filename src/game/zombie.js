// Infected AI + procedural animation.
import * as THREE from 'three';
import { G, rand, clamp, angleDiff, damp, dampAngle, pick } from '../globals.js';
import { buildHumanoid, rot, walkCycle } from '../models/humanoid.js';

const T = {
  walker: { hp: [90, 130], walk: [0.4, 0.7], chase: [0.95, 1.4], dmg: 20, range: 1.15, view: 15, radius: 0.32, model: 'zombie', turn: 2.6, grab: true, pitch: 1 },
  cop: { hp: [110, 140], walk: [0.4, 0.6], chase: [1.0, 1.35], dmg: 20, range: 1.15, view: 15, radius: 0.32, model: 'cop', turn: 2.6, grab: true, pitch: 0.9 },
  runner: { hp: [60, 80], walk: [0.7, 1.0], chase: [3.7, 4.2], dmg: 13, range: 1.2, view: 22, radius: 0.3, model: 'runner', turn: 6, lunge: true, pitch: 1.4 },
  crawler: { hp: [50, 70], walk: [0.35, 0.5], chase: [0.9, 1.15], dmg: 11, range: 1.05, view: 10, radius: 0.36, model: 'crawler', turn: 2, low: true, pitch: 1.2 },
  brute: { hp: [700, 760], walk: [0.7, 0.8], chase: [1.75, 1.95], dmg: 34, range: 1.8, view: 20, radius: 0.55, model: 'brute', turn: 2.2, heavy: true, pitch: 0.55 },
  shrieker: { hp: [240, 270], walk: [0.9, 1.1], chase: [2.9, 3.3], dmg: 22, range: 1.7, view: 24, radius: 0.34, model: 'shrieker', turn: 5, spit: true, scream: true, lunge: true, pitch: 1.6 },
};
const _v = new THREE.Vector3();

export class Zombie {
  constructor(type, x, z, o = {}) {
    this.type = type; const t = this.t = T[type] || T.walker; this.o = o; this.uid = o.id || 'tmp' + Math.random();
    const diff = G.save.diffMul || { hp: 1, dmg: 1 };
    this.maxHp = this.hp = rand(...t.hp) * diff.hp * (o.hpMul || 1);
    this.walkSpeed = rand(...t.walk); this.chaseSpeed = rand(...t.chase) * (diff.speed || 1) * (G.save.extended ? 1.12 : 1);
    this.radius = t.radius;
    this.rig = buildHumanoid({ kind: t.model === 'cop' ? 'zombie' : t.model, zombieCop: t.model === 'cop', ...(o.look || {}) });
    this.root = this.rig.root;
    this.pos = this.root.position; this.pos.set(x, 0, z);
    this.yaw = o.yaw ?? rand(0, 6.28); this.root.rotation.y = this.yaw;
    this.state = o.state || 'idle'; this.home = new THREE.Vector3(x, 0, z);
    this.timer = rand(0, 2); this.phase = rand(0, 6.28); this.senseT = rand(0, 0.2);
    this.path = null; this.pathI = 0; this.repath = 0; this.target = new THREE.Vector3();
    this.lastKnown = new THREE.Vector3(); this.alertT = 0; this.legDmg = 0; this.legless = type === 'crawler';
    this.groanT = rand(2, 8); this.attackCd = 0; this.stunT = 0; this.spitCd = rand(2, 4); this.screamed = false; this.limp = rand(0, 0.25);
    this.sway = rand(0.5, 1.5); this.headTilt = rand(-0.4, 0.4); this.lastPos = new THREE.Vector3(x, 0, z); this.stuckT = 0;
    this.drop = o.drop; this.onDeath = o.onDeath;
    this.wanderR = o.wander ?? 4;
    if (this.state === 'dormant' || this.state === 'dead_pose') { this.rig.body.rotation.x = -Math.PI / 2; this.rig.body.position.y = 0.18; }
    if (this.legless) this.setLegless(true);
  }
  setLegless(v) { this.legless = v; this.rig.lShin.visible = this.rig.rShin.visible = !v; if (v) { this.rig.lTh.scale.y = this.rig.rTh.scale.y = 0.55; this.chaseSpeed = Math.min(this.chaseSpeed, 1.1); this.walkSpeed = 0.4; this.t = { ...this.t, low: true, range: 1.05, lunge: false }; } }
  get alive() { return !this.dead; }

  // ---------- perception ----------
  hear(pos, kind) {
    if (this.dead || ['chase', 'attack', 'stagger', 'down', 'getup', 'grabbing'].includes(this.state)) return;
    if (this.state === 'dormant') { this.wake(); }
    this.lastKnown.copy(pos); this.setState('alert');
    if (Math.random() < 0.5) G.audio.groan(this.pos, this.t.pitch);
  }
  wake() { if (this.state !== 'dormant') return; this.setState('getup'); this.timer = 1.4; G.audio.groan(this.pos, this.t.pitch, 0.8); }
  canSee() {
    const P = G.player; if (P.dead) return false;
    const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    if (P.hidden) return false;
    let range = this.t.view * (G.save.diffMul?.view || 1) * (P.crouching ? 0.6 : 1) * (P.flashOn ? 1.25 : 0.8) * (this.state === 'feed' ? 0.3 : 1);
    if (d > range) return false;
    if (d > 2.2) { const fa = Math.atan2(dx, dz); if (Math.abs(angleDiff(this.yaw, fa)) > (this.state === 'chase' ? 2 : 1.15)) return false; }
    return G.world.losPoint({ x: this.pos.x, y: this.t.low || this.legless ? 0.5 : 1.6, z: this.pos.z }, { x: P.pos.x, y: P.crouching ? 1.0 : 1.4, z: P.pos.z });
  }
  setState(s) {
    if (this.state === s) return; this.state = s; this.timer = 0; this.path = null; this.repath = 0;
    if (s === 'chase' && G.player) { this.lastKnown.copy(G.player.pos); this.seenT = 0; } // scripted/heard chases know where you are
    if (s === 'chase' && !this.screamed && this.t.scream) { this.screamed = true; this.doScream(); }
  }
  doScream() {
    G.audio.scream(this.pos, 1.3, 1.1); this.setState('scream'); this.timer = 1.2;
    G.world.noise(this.pos, 25, 'scream');
    if (G.player.pos.distanceTo(this.pos) < 7) G.player.stun(0.8);
  }

  // ---------- damage ----------
  damage(amount, part, dir, point, weapon) {
    if (this.dead) return;
    if (this.state === 'dormant') this.wake();
    let mul = part === 'head' ? 2.6 : part === 'leg' ? 0.8 : part === 'arm' ? 0.6 : 1;
    if (this.type === 'brute' && part !== 'head') mul *= 0.7;
    let dmg = amount * mul;
    // occasional critical headshot with the handgun (as in classic survival horror)
    if (part === 'head' && weapon === 'handgun' && Math.random() < 0.12 && this.type !== 'brute') dmg = this.hp + 1;
    this.hp -= dmg;
    if (part === 'leg') this.legDmg += dmg;
    if (point) G.effects.blood(point, dir, part === 'head' ? 1.4 : 1, weapon === 'shotgun');
    if (point && Math.random() < 0.5) { G.effects.decal('blood', new THREE.Vector3(this.pos.x + rand(-0.6, 0.6), 0.012, this.pos.z + rand(-0.6, 0.6)), new THREE.Vector3(0, 1, 0), rand(0.4, 0.9)); }
    if (weapon !== 'fire') G.audio.impact(point || this.pos, 'flesh');
    // aggro
    if (!['chase', 'attack', 'grabbing'].includes(this.state)) { this.lastKnown.copy(G.player.pos); }
    if (this.hp <= 0) { this.die(part, dir, weapon); return; }
    // limb loss: walker becomes a crawler
    if (!this.legless && this.legDmg > this.maxHp * 0.55 && ['walker', 'cop', 'runner'].includes(this.type)) {
      this.setLegless(true); this.setState('down'); this.timer = 0.01; G.effects.blood(this.rig.lShin.getWorldPosition(_v), null, 2, true); return;
    }
    // reactions
    const heavy = this.t.heavy;
    if ((weapon === 'shotgun' && !heavy) || weapon === 'explosion' || (weapon === 'shotgun' && heavy && dmg > 80 && Math.random() < 0.35)) {
      if (!this.legless) { this.setState('down'); this.timer = 0; this.fallDir = -1; this.knock = dir ? dir.clone().setY(0).normalize().multiplyScalar(heavy ? 1.5 : 3.5) : null; return; }
    }
    const stagThresh = heavy ? 60 : this.type === 'shrieker' ? 40 : 14;
    if (dmg >= stagThresh || (part === 'head' && !heavy) || weapon === 'knife') {
      if (this.state !== 'down' && this.state !== 'getup') { this.prevState = this.state; this.setState('stagger'); this.stunT = heavy ? 0.5 : part === 'head' ? rand(0.6, 0.9) : rand(0.35, 0.6); this.hitDir = dir ? dir.clone() : null; this.hitPart = part; }
    }
    if (weapon !== 'fire' && Math.random() < 0.3) G.audio.groan(this.pos, this.t.pitch * 1.2, 0.6);
  }
  die(part, dir, weapon) {
    this.dead = true; this.state = 'dead'; this.timer = 0; this.deathDir = Math.random() < 0.5 ? -1 : 1;
    if (dir) { const local = Math.atan2(dir.x, dir.z); this.deathDir = Math.cos(angleDiff(this.yaw, local)) > 0 ? 1 : -1; }
    if (part === 'head' && (weapon === 'shotgun' || weapon === 'rifle' || Math.random() < 0.35)) {
      this.rig.head.visible = false; G.effects.blood(this.rig.neck.getWorldPosition(_v), dir, 3, true); G.audio.impact(this.pos, 'flesh');
    }
    G.audio.groan(this.pos, this.t.pitch * 0.8, 0.7);
    G.world.zombieDied(this);
    if (this.drop) { const [id, qty] = this.drop; G.world.after(1.2, w => w.addItem(id, this.pos.x + 0.3, this.pos.z + 0.3, qty, { id: this.uid + '_drop' })); }
    if (this.onDeath) this.onDeath(G.world, this);
    if (this.type === 'crawler' || this.legless) { /* already low */ }
  }

  // ---------- movement ----------
  moveToward(tx, tz, speed, dt) {
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz); if (d < 0.05) return true;
    const want = Math.atan2(dx, dz);
    this.yaw = dampAngle(this.yaw, want, this.t.turn, dt);
    const align = Math.max(0, Math.cos(angleDiff(this.yaw, want)));
    const step = Math.min(d, speed * dt * (0.25 + 0.75 * align));
    let mx = Math.sin(this.yaw) * step, mz = Math.cos(this.yaw) * step;
    // shamble sway
    if (!this.t.lunge && !this.legless) { const s = Math.sin(this.phase * 0.5) * 0.15 * speed * dt * this.sway; mx += Math.cos(this.yaw) * s; mz -= Math.sin(this.yaw) * s; }
    G.world.physics.move(this.pos, mx, mz, this.radius, this.t.low ? 0.6 : 1.7);
    return d < 0.4;
  }
  followPath(goal, speed, dt, canBash = false) {
    this.repath -= dt;
    if (!this.path || this.repath <= 0 || (this.pathGoal && this.pathGoal.distanceToSquared(goal) > 1.5)) {
      this.repath = rand(0.5, 0.9);
      // direct if visible & clear
      if (G.world.nav.lineClear(this.pos.x * 2, this.pos.z * 2, goal.x * 2, goal.z * 2, false)) this.path = [{ x: goal.x, z: goal.z }];
      else this.path = G.world.nav.find(this.pos.x, this.pos.z, goal.x, goal.z, canBash);
      this.pathI = 0; this.pathGoal = (this.pathGoal || new THREE.Vector3()).copy(goal);
    }
    if (!this.path || !this.path.length) return 'none';
    const wp = this.path[this.pathI];
    // closed door ahead?
    const door = this.doorAhead(wp);
    if (door) { if (canBash && door.breakable) { this.bashing = door; this.setState('bash'); return 'bash'; } this.path = null; return 'blocked'; }
    if (this.moveToward(wp.x, wp.z, speed, dt)) { this.pathI++; if (this.pathI >= this.path.length) { this.path = null; return 'arrived'; } }
    return 'moving';
  }
  doorAhead(wp) {
    for (const d of G.world.doors) {
      if (d.open || d.broken) continue;
      if (Math.abs(d.pos.x - this.pos.x) > 1.6 || Math.abs(d.pos.z - this.pos.z) > 1.6) continue;
      // is the door between us and the waypoint?
      const c = d.col; const dx = wp.x - this.pos.x, dz = wp.z - this.pos.z, len = Math.hypot(dx, dz) || 1;
      const r = G.world.physics.raycast({ x: this.pos.x, y: 1, z: this.pos.z }, { x: dx / len, y: 0, z: dz / len }, Math.min(len, 1.4), b => b === c);
      if (r) return d;
    }
    return null;
  }

  // ---------- update ----------
  update(dt) {
    const P = G.player, b = this.rig, k = 10;
    if (this.dead) { this.animDeath(dt); return; }
    const dist = Math.hypot(P.pos.x - this.pos.x, P.pos.z - this.pos.z);
    this.timer += dt; this.attackCd -= dt; this.spitCd -= dt;
    // sensing
    this.senseT -= dt;
    if (this.senseT <= 0) {
      this.senseT = 0.2;
      this.sees = this.canSee();
      if (this.sees) { this.lastKnown.copy(P.pos); this.seenT = 0; }
      if (['idle', 'wander', 'alert', 'search', 'feed'].includes(this.state) && (this.sees || dist < 1.6)) { this.setState('chase'); G.audio.groan(this.pos, this.t.pitch, 0.9); }
      if (this.state === 'dormant' && dist < (this.o.wakeDist || 3.0)) this.wake();
    }
    // groans
    this.groanT -= dt; if (this.groanT <= 0) { this.groanT = this.state === 'chase' ? rand(2, 4.5) : rand(5, 12); if (this.state !== 'dormant') (this.type === 'shrieker' && Math.random() < 0.4 ? G.audio.scream(this.pos, 1.6, 0.3) : G.audio.groan(this.pos, this.t.pitch, this.state === 'chase' ? 0.7 : 0.45)); }
    if (this.knock) { G.world.physics.move(this.pos, this.knock.x * dt, this.knock.z * dt, this.radius); this.knock.multiplyScalar(Math.exp(-6 * dt)); if (this.knock.lengthSq() < 0.01) this.knock = null; }

    let moving = 0, speed = 0;
    switch (this.state) {
      case 'idle': {
        if (this.timer > rand(3, 6) && this.wanderR > 0) this.setState('wander');
        break;
      }
      case 'wander': {
        if (!this.wanderTo) { for (let i = 0; i < 8; i++) { const a = rand(0, 6.28), r = rand(1, this.wanderR); const x = this.home.x + Math.cos(a) * r, z = this.home.z + Math.sin(a) * r; if (G.world.nav.walkable(x, z)) { this.wanderTo = new THREE.Vector3(x, 0, z); break; } } if (!this.wanderTo) { this.setState('idle'); break; } }
        const r = this.followPath(this.wanderTo, this.walkSpeed, dt); moving = 1; speed = this.walkSpeed;
        if (r === 'arrived' || r === 'none' || r === 'blocked' || this.timer > 12) { this.wanderTo = null; this.setState('idle'); }
        break;
      }
      case 'feed': break;
      case 'dormant': break;
      case 'getup': if (this.timer > 1.4) this.setState(dist < 14 ? 'chase' : 'alert'); break;
      case 'alert': {
        const r = this.followPath(this.lastKnown, this.walkSpeed * 1.6, dt, this.t.heavy); moving = 1; speed = this.walkSpeed * 1.6;
        if (r === 'arrived' || r === 'none' || r === 'blocked' || this.timer > 15) { this.setState('search'); }
        break;
      }
      case 'search': {
        // look around at last known position
        this.yaw += Math.sin(this.timer * 1.3) * dt * 1.2;
        if (this.timer > 5) { this.home.copy(this.pos); this.setState('wander'); }
        break;
      }
      case 'chase': {
        if (!this.sees) { this.seenT = (this.seenT || 0) + dt; if (this.seenT > 6 && dist > 4) { this.setState('search'); break; } }
        const goal = this.sees ? P.pos : this.lastKnown;
        speed = this.chaseSpeed * (this.legless ? 1 : 1) * (P.inSafeRoom ? 0.5 : 1);
        // shrieker spit at range
        if (this.t.spit && this.sees && dist > 4.5 && dist < 13 && this.spitCd <= 0) { this.setState('spit'); this.spitCd = rand(3.5, 5.5); break; }
        // lunge
        if (this.t.lunge && this.sees && dist < 4.2 && dist > 1.8 && this.attackCd <= 0) { this.setState('lunge'); this.attackCd = 2.2; G.audio.attackGrunt(this.pos, this.t.pitch); break; }
        if (dist < this.t.range + 0.15 && this.attackCd <= 0 && !P.dead) { this.setState('attack'); break; }
        if (this.sees && dist < 2.5) { moving = 1; this.moveToward(P.pos.x, P.pos.z, speed, dt); }
        else {
          const r = this.followPath(goal, speed, dt, true); moving = 1;
          if ((r === 'arrived' || r === 'none') && !this.sees) this.setState('search');
        }
        // stuck detection
        this.stuckT += dt; if (this.stuckT > 1) { if (this.pos.distanceTo(this.lastPos) < 0.15) this.path = null; this.lastPos.copy(this.pos); this.stuckT = 0; }
        break;
      }
      case 'bash': {
        const d = this.bashing; if (!d || d.open || d.broken) { this.setState('chase'); break; }
        const want = Math.atan2(d.pos.x - this.pos.x, d.pos.z - this.pos.z); this.yaw = dampAngle(this.yaw, want, 4, dt);
        if (this.timer > (this.t.heavy ? 0.7 : 1.1)) { this.timer = 0; if (G.world.bashDoor(d, this.t.heavy ? 70 : rand(8, 16))) this.setState('chase'); }
        if (dist < this.t.range + 0.2) this.setState('attack');
        break;
      }
      case 'attack': {
        const want = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z);
        if (this.timer < 0.45) this.yaw = dampAngle(this.yaw, want, 6, dt);
        if (this.timer > 0.15 && !this.grunted) { this.grunted = true; G.audio.attackGrunt(this.pos, this.t.pitch); }
        if (this.timer > 0.55 && !this.hitDone) {
          this.hitDone = true;
          const fa = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z);
          if (dist < this.t.range + 0.45 && Math.abs(angleDiff(this.yaw, fa)) < 0.9) {
            const dmg = this.t.dmg * (G.save.diffMul?.dmg || 1);
            if (this.t.grab && !this.legless && Math.random() < 0.65) P.grab(this, dmg); else P.hurt(dmg, this, this.t.heavy ? 'heavy' : 'hit');
          }
        }
        if (this.timer > (this.t.heavy ? 1.5 : 1.25)) { this.hitDone = this.grunted = false; this.attackCd = rand(0.6, 1.2); this.setState('chase'); }
        break;
      }
      case 'grabbing': {
        // the player struggles; animation handled by player.grab
        const want = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z); this.yaw = dampAngle(this.yaw, want, 10, dt);
        if (!P.grabbed || P.grabbed.z !== this) { this.setState('stagger'); this.stunT = 0.8; this.knock = new THREE.Vector3(-Math.sin(this.yaw) * 2, 0, -Math.cos(this.yaw) * 2); }
        break;
      }
      case 'lunge': {
        if (this.timer < 0.35) { const want = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z); this.yaw = dampAngle(this.yaw, want, 8, dt); }
        else if (this.timer < 0.8) {
          G.world.physics.move(this.pos, Math.sin(this.yaw) * 7 * dt, Math.cos(this.yaw) * 7 * dt, this.radius);
          if (!this.hitDone && dist < 1.3) { this.hitDone = true; P.hurt(this.t.dmg * (G.save.diffMul?.dmg || 1), this, this.type === 'shrieker' ? 'heavy' : 'hit'); }
        }
        else if (this.timer > 1.3) { this.hitDone = false; this.setState('chase'); }
        break;
      }
      case 'spit': {
        const want = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z); this.yaw = dampAngle(this.yaw, want, 8, dt);
        if (this.timer > 0.6 && !this.hitDone) {
          this.hitDone = true; G.audio.spit(this.pos);
          const from = this.rig.head.getWorldPosition(new THREE.Vector3());
          const to = P.pos.clone(); to.y = 1.2; to.x += P.vel.x * 0.4; to.z += P.vel.z * 0.4;
          const dir = to.sub(from); const flat = Math.hypot(dir.x, dir.z); const spd = 13, tFlight = flat / spd;
          G.weapons.addProjectile({ kind: 'acid', pos: from, vel: new THREE.Vector3(dir.x / flat * spd, (dir.y + 0.5 * 9.8 * tFlight * tFlight) / tFlight, dir.z / flat * spd), dmg: 14 });
        }
        if (this.timer > 1.1) { this.hitDone = false; this.setState('chase'); }
        break;
      }
      case 'scream': if (this.timer > 1.3) this.setState('chase'); break;
      case 'stagger': if (this.timer > this.stunT) { this.setState(this.prevState === 'chase' || this.prevState === 'attack' || true ? 'chase' : this.prevState); } break;
      case 'down': if (this.timer > (this.legless ? 0.8 : rand(1.8, 2.6))) { this.setState(this.legless ? 'chase' : 'getup2'); } break;
      case 'getup2': if (this.timer > 1.1) this.setState('chase'); break;
    }
    if (moving) this.phase += dt * (speed * (this.t.lunge ? 2.6 : this.legless ? 3.5 : 4.2) + 0.5);
    this.root.rotation.y = this.yaw;
    this.animate(dt, moving ? speed : 0, dist);
  }

  // ---------- animation ----------
  animate(dt, speed, dist) {
    const b = this.rig, k = 9, st = this.state, ph = this.phase, t = G.time;
    // ground body pose
    const lying = st === 'dormant' || st === 'down';
    const crawl = this.legless || this.type === 'crawler';
    let bodyX = 0, bodyY = 0;
    if (crawl && !lying) { bodyX = 1.35; bodyY = 0.28; }
    if (st === 'dormant') { bodyX = -1.5; bodyY = 0.18; }
    if (st === 'down') { bodyX = crawl ? 1.45 : (this.fallDir || -1) * 1.5; bodyY = 0.2; }
    if (st === 'getup' || st === 'getup2') { const p = Math.min(1, this.timer / 1.3); bodyX = (st === 'getup' ? -1.5 : (this.fallDir || -1) * 1.5) * (1 - p * p); bodyY = 0.2 * (1 - p); }
    b.body.rotation.x = damp(b.body.rotation.x, bodyX, lying ? 7 : 6, dt); b.body.position.y = damp(b.body.position.y, bodyY, 6, dt);
    b.body.position.z = damp(b.body.position.z, crawl && !lying ? -0.7 : 0, 6, dt);
    if (st === 'feed') {
      // kneeling over a body, tearing at it
      b.hips.position.y = damp(b.hips.position.y, 0.5 * b.H, k, dt);
      rot(b.lTh, -1.6, 0, 0.2, k, dt); rot(b.rTh, -1.6, 0, -0.2, k, dt); rot(b.lShin, 2.6, 0, 0, k, dt); rot(b.rShin, 2.6, 0, 0, k, dt);
      rot(b.spine, 0.7, 0, 0, k, dt); rot(b.chest, 0.4 + Math.sin(t * 6) * 0.1, 0, 0, k, dt); rot(b.head, 0.5 + Math.sin(t * 9) * 0.15, Math.sin(t * 3) * 0.3, 0, k, dt);
      rot(b.lUp, -0.8 + Math.sin(t * 5) * 0.3, 0, 0.2, k, dt); rot(b.rUp, -0.8 - Math.sin(t * 5) * 0.3, 0, -0.2, k, dt); rot(b.lFo, -0.8, 0, 0, k, dt); rot(b.rFo, -0.9, 0, 0, k, dt);
      b.jaw.rotation.x = 0.3 + Math.abs(Math.sin(t * 9)) * 0.3; return;
    }
    if (lying) {
      rot(b.lTh, -0.1, 0, 0.2, k, dt); rot(b.rTh, 0.1, 0, -0.15, k, dt); rot(b.lShin, 0.2, 0, 0, k, dt); rot(b.rShin, 0.4, 0, 0, k, dt);
      rot(b.lUp, 0.2, 0, 0.9, k, dt); rot(b.rUp, -0.3, 0, -1.1, k, dt); rot(b.lFo, -0.3, 0, 0, k, dt); rot(b.rFo, -0.6, 0, 0, k, dt); rot(b.head, 0, 0.6, 0, k, dt); rot(b.spine, 0, 0, 0, k, dt); rot(b.chest, 0, 0, 0, k, dt);
      if (st === 'down' && crawl) { rot(b.lUp, -2.6, 0, 0.3, k, dt); rot(b.rUp, -2.6, 0, -0.3, k, dt); }
      return;
    }
    if (crawl) {
      // pulling itself along with the arms; chest raised (body rotated prone)
      const s = Math.sin(ph), c = Math.cos(ph);
      rot(b.lUp, -2.6 + s * 0.6, 0, 0.35, k, dt); rot(b.rUp, -2.6 - s * 0.6, 0, -0.35, k, dt);
      rot(b.lFo, -0.3 - Math.max(0, c) * 0.9, 0, 0, k, dt); rot(b.rFo, -0.3 - Math.max(0, -c) * 0.9, 0, 0, k, dt);
      rot(b.chest, -0.5, s * 0.15, 0, k, dt); rot(b.spine, -0.2, 0, 0, k, dt); rot(b.head, -0.9, Math.sin(t * 2) * 0.2, 0, k, dt);
      rot(b.lTh, 0.2 + s * 0.2, 0, 0.2, k, dt); rot(b.rTh, 0.2 - s * 0.2, 0, -0.2, k, dt);
      if (st === 'attack' || st === 'grabbing') { rot(b.rUp, -2.8, 0, -0.1, 14, dt); rot(b.lUp, -2.8, 0, 0.1, 14, dt); b.jaw.rotation.x = 0.6; }
      return;
    }
    const amt = clamp(speed / 1.2, 0, 1.4), runner = this.t.lunge && speed > 2;
    walkCycle(b, ph, amt, k, dt, { stride: runner ? 0.9 : this.type === 'brute' ? 0.45 : 0.5, knee: this.type === 'shrieker' ? 0.5 : 0.05 + this.limp * 0.3, thighBias: this.type === 'shrieker' ? -0.4 : 0, crouch: this.type === 'shrieker' ? 0.2 : 0 });
    const lean = runner ? 0.45 : this.type === 'brute' ? 0.3 : this.type === 'shrieker' ? 0.55 : 0.15;
    rot(b.spine, lean * 0.5, 0, Math.sin(ph * 0.5) * 0.08 * this.sway, k, dt);
    rot(b.chest, lean * 0.5, Math.sin(ph) * 0.15, 0, k, dt);
    rot(b.head, -lean * 0.6 + Math.sin(t * 1.7 + this.phase) * 0.1, Math.sin(t * 0.9) * 0.3, this.headTilt, 4, dt);
    b.jaw.rotation.x = damp(b.jaw.rotation.x, 0.2 + (st === 'chase' ? Math.abs(Math.sin(t * 5)) * 0.35 : 0.1), 8, dt);
    // arms
    if (st === 'attack') {
      const p = this.timer; const reach = p < 0.5 ? p / 0.5 : 1;
      rot(b.lUp, -1.6 * reach - 0.2, 0, 0.25, 14, dt); rot(b.rUp, -1.6 * reach - 0.2, 0, -0.25, 14, dt); rot(b.lFo, -0.3, 0, 0, 14, dt); rot(b.rFo, -0.3, 0, 0, 14, dt);
      rot(b.spine, p > 0.5 && p < 0.8 ? 0.5 : 0.1, 0, 0, 12, dt); b.jaw.rotation.x = 0.7;
      if (this.type === 'brute') { rot(b.rUp, p < 0.5 ? -2.8 : -0.6, 0, -0.3, 12, dt); rot(b.lUp, p < 0.5 ? -2.8 : -0.6, 0, 0.3, 12, dt); }
    } else if (st === 'lunge' || st === 'grabbing') {
      rot(b.lUp, -1.7, 0, 0.2, 14, dt); rot(b.rUp, -1.7, 0, -0.2, 14, dt); rot(b.lFo, -0.2, 0, 0, 14, dt); rot(b.rFo, -0.2, 0, 0, 14, dt); b.jaw.rotation.x = 0.8; rot(b.head, 0.3, 0, 0, 10, dt);
    } else if (st === 'bash') {
      const s = Math.sin(this.timer * 7);
      rot(b.lUp, -1.8 - s * 0.5, 0, 0.2, 14, dt); rot(b.rUp, -1.8 + s * 0.5, 0, -0.2, 14, dt); rot(b.lFo, -0.5, 0, 0, 14, dt); rot(b.rFo, -0.5, 0, 0, 14, dt);
    } else if (st === 'stagger') {
      const p = this.timer / this.stunT;
      rot(b.spine, -0.4 * (1 - p), 0, 0, 14, dt); rot(b.chest, -0.3 * (1 - p), this.hitPart === 'arm' ? 0.4 : 0, 0, 14, dt);
      rot(b.head, this.hitPart === 'head' ? -0.9 * (1 - p) : 0, 0, 0.3, 16, dt);
      rot(b.lUp, 0.2, 0, 0.6, 12, dt); rot(b.rUp, 0.2, 0, -0.6, 12, dt);
      if (this.timer < 0.25) G.world.physics.move(this.pos, -Math.sin(this.yaw) * dt * 1.2, -Math.cos(this.yaw) * dt * 1.2, this.radius);
    } else if (st === 'spit' || st === 'scream') {
      rot(b.chest, -0.5, 0, 0, 10, dt); rot(b.head, -0.6, 0, 0, 10, dt); b.jaw.rotation.x = 1.0; rot(b.lUp, 0.3, 0, 0.8, 10, dt); rot(b.rUp, 0.3, 0, -0.8, 10, dt);
    } else if (this.type === 'brute') {
      rot(b.lUp, Math.sin(ph) * 0.3, 0, 0.35, k, dt); rot(b.rUp, -Math.sin(ph) * 0.3, 0, -0.35, k, dt); rot(b.lFo, -0.4, 0, 0, k, dt); rot(b.rFo, -0.4, 0, 0, k, dt);
    } else if (runner) {
      rot(b.lUp, Math.sin(ph) * 1.0 - 0.3, 0, 0.3, k, dt); rot(b.rUp, -Math.sin(ph) * 1.0 - 0.3, 0, -0.3, k, dt); rot(b.lFo, -1.1, 0, 0, k, dt); rot(b.rFo, -1.1, 0, 0, k, dt);
    } else if (this.type === 'shrieker') {
      rot(b.rUp, -1.0 + Math.sin(ph) * 0.3, 0, -0.3, k, dt); rot(b.lUp, -0.4 + Math.sin(ph) * 0.4, 0, 0.5, k, dt); rot(b.rFo, -0.5, 0, 0, k, dt); rot(b.lFo, -0.8, 0, 0, k, dt);
    } else {
      // classic reaching shamble; idle zombies let arms hang
      const reach = st === 'chase' ? 1 : st === 'idle' || st === 'search' ? 0.1 : 0.4;
      rot(b.lUp, -1.3 * reach + Math.sin(t * 1.3 + this.phase) * 0.12, 0, 0.15, 5, dt); rot(b.rUp, -1.1 * reach + Math.sin(t * 1.1 + this.phase * 2) * 0.12, 0, -0.15, 5, dt);
      rot(b.lFo, -0.3 - reach * 0.2, 0, 0, 5, dt); rot(b.rFo, -0.2 - reach * 0.3, 0, 0, 5, dt);
    }
  }
  animDeath(dt) {
    const b = this.rig; this.timer += dt;
    const crawl = this.legless || this.type === 'crawler';
    const target = crawl ? 1.5 : this.deathDir * 1.5;
    const p = Math.min(1, this.timer / (this.type === 'brute' ? 1.4 : 0.9));
    const e = p < 1 ? p * p : 1;
    b.body.rotation.x = b.body.rotation.x + (target - b.body.rotation.x) * Math.min(1, dt * 6 * (0.3 + e));
    b.body.position.y = damp(b.body.position.y, 0.2, 5, dt);
    if (this.timer < 0.4 && !crawl) { b.hips.position.y = damp(b.hips.position.y, 0.6 * b.H, 6, dt); rot(b.lTh, -0.8, 0, 0.1, 6, dt); rot(b.rTh, -0.5, 0, -0.1, 6, dt); rot(b.lShin, 1.2, 0, 0, 6, dt); rot(b.rShin, 1.0, 0, 0, 6, dt); }
    else { b.hips.position.y = damp(b.hips.position.y, 0.98 * b.H, 5, dt); rot(b.lTh, 0.05, 0, 0.25, 4, dt); rot(b.rTh, -0.1, 0, -0.2, 4, dt); rot(b.lShin, 0.15, 0, 0, 4, dt); rot(b.rShin, 0.3, 0, 0, 4, dt); }
    rot(b.lUp, -0.3, 0, 1.2, 4, dt); rot(b.rUp, 0.2, 0, -1.0, 4, dt); rot(b.lFo, -0.4, 0, 0, 4, dt); rot(b.rFo, -0.2, 0, 0, 4, dt);
    rot(b.spine, 0, 0, 0, 4, dt); rot(b.chest, 0, 0.2, 0, 4, dt); rot(b.head, 0, 0.9, 0.2, 4, dt);
    if (this.timer > 1 && !this.pooled) { this.pooled = true; G.effects.decal('blood', new THREE.Vector3(this.pos.x, 0.013, this.pos.z), new THREE.Vector3(0, 1, 0), rand(1, 1.6)); }
    if (this.timer > 1.5 && this.type !== 'brute') { this.root.matrixAutoUpdate = this.timer < 1.6; }
  }
}
export const ZTYPES = T;
