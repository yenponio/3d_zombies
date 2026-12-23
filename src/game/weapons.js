// Weapon handling: firing, hit detection, reloads, melee, throwables, projectiles.
import * as THREE from 'three';
import { G, rand, clamp, damp } from '../globals.js';
import { makeItemMesh, ITEMS } from '../models/items.js';
import { rayHitRig } from '../models/humanoid.js';

export const WEAPONS = {
  knife: { id: 'knife', type: 'melee', name: 'Hunting Knife', dmg: 24, rate: 0.42, range: 1.7, noise: 0 },
  handgun: { id: 'handgun', type: 'gun', name: 'M19 Pistol', ammo: 'ammo_hg', mag: 12, dmg: 26, rate: 0.2, reload: 1.45, spread: 0.012, bloom: 0.025, kick: 0.028, noise: 22, sound: 'handgun', flash: 1 },
  revolver: { id: 'revolver', type: 'gun', name: '.44 Revolver', ammo: 'ammo_rv', mag: 6, dmg: 110, rate: 0.62, reload: 2.5, spread: 0.006, bloom: 0.06, kick: 0.09, noise: 30, sound: 'shotgun', flash: 1.6, pierce: 3 },
  shotgun: { id: 'shotgun', type: 'gun', name: 'R-870 Shotgun', ammo: 'ammo_sg', mag: 6, dmg: 15, pellets: 9, rate: 0.95, reload: 0.55, perShell: true, spread: 0.075, bloom: 0.02, kick: 0.08, noise: 30, sound: 'shotgun', flash: 1.8 },
  smg: { id: 'smg', type: 'gun', name: 'KV-9 SMG', ammo: 'ammo_smg', mag: 32, dmg: 15, rate: 0.072, reload: 2.0, auto: true, spread: 0.022, bloom: 0.012, kick: 0.016, noise: 24, sound: 'rifle', flash: 0.9 },
  grenade: { id: 'grenade', type: 'throw', name: 'Frag Grenade', item: 'grenade', rate: 1.0 },
  molotov: { id: 'molotov', type: 'throw', name: 'Molotov', item: 'molotov', rate: 1.0 },
};
export const WEAPON_ORDER = ['knife', 'handgun', 'revolver', 'shotgun', 'smg', 'grenade', 'molotov'];
const _o = new THREE.Vector3(), _d = new THREE.Vector3();

export class Weapons {
  constructor() {
    this.curId = 'knife'; this.cooldown = 0; this.reloading = false; this.reloadT = 0; this.reloadProgress = 0; this.switchT = 0;
    this.focus = 0; this.bloom = 0; this.firingHold = 0; this.projectiles = []; this.arcLine = null; this.inspectT = 0; this.lastShot = 0;
  }
  get current() { return WEAPONS[this.curId]; }
  owned() { return WEAPON_ORDER.filter(id => id === 'knife' || G.inv.has(id)); }
  mag(id) { return G.save.mags[id] ?? 0; }
  reserve(w = this.current) { if (w.type === 'throw') return G.inv.count(w.item); return w.ammo ? G.inv.count(w.ammo) : 0; }
  blocksAim() { return this.switchT > 0.2 || this.inspectT > 0; }
  canSprint() { return true; }
  equip(id, instant = false) {
    if (!WEAPONS[id] || (id !== 'knife' && !G.inv.has(id))) return;
    if (id === this.curId && !instant) return;
    this.cancel(); this.curId = id; G.save.equipped = id; this.switchT = instant ? 0 : 0.45;
    const m = id === 'knife' ? makeItemMesh('knife') : makeItemMesh(id);
    G.player.setWeaponMesh(m); this.mesh = m;
    G.viewmodel && G.viewmodel.setWeapon(id);
    if (!instant) G.audio.reload(null, 'out');
    G.ui.updateHUD();
  }
  validate() { if (this.curId !== 'knife' && !G.inv.has(this.curId)) this.equip('knife', true); }
  cancel() { this.reloading = false; this.reloadT = 0; this.inspectT = 0; if (this.arcLine) this.arcLine.visible = false; }

  update(dt) {
    const I = G.input, P = G.player;
    this.cooldown -= dt; this.switchT = Math.max(0, this.switchT - dt); this.firingHold -= dt; this.inspectT = Math.max(0, this.inspectT - dt);
    this.bloom = damp(this.bloom, 0, 4, dt);
    const moving = P.vel.lengthSq() > 0.1;
    if (P.aiming) this.focus = Math.min(1, this.focus + dt * (moving ? 0.6 : 1.4)); else this.focus = 0;
    this.updateProjectiles(dt);
    if (G.state !== 'play' || P.dead || P.hidden || P.grabbed || P.downT > 0 || P.dodgeT > 0) { if (this.arcLine) this.arcLine.visible = false; return; }
    // weapon switching
    const own = this.owned();
    for (let i = 0; i < 7; i++) if (I.actHit('w' + (i + 1)) && own[i]) this.equip(own[i]);
    if (I.mouse.wheel || I.actHit('next')) { const k = own.indexOf(this.curId); const n = own[(k + (I.mouse.wheel < 0 ? -1 : 1) + own.length) % own.length]; this.equip(n); }
    if (I.actHit('inspect') && !P.aiming && !this.reloading) { this.inspectT = 2.4; G.audio.reload(null, 'out'); }
    // reload
    if (this.reloading) this.updateReload(dt);
    else if (I.actHit('reload')) this.startReload();
    const w = this.current;
    // quick knife
    if (I.actHit('knife') && this.cooldown <= 0) { this.melee(WEAPONS.knife); return; }
    if (this.switchT > 0) return;
    if (w.type === 'throw') { this.updateThrowAim(); if (P.aiming && I.firePressed() && this.cooldown <= 0) this.throwIt(w); return; }
    if (this.arcLine) this.arcLine.visible = false;
    if (w.type === 'melee') { if (I.firePressed() && this.cooldown <= 0) this.melee(w); return; }
    // guns
    const trigger = w.auto ? I.fireHeld() : I.firePressed();
    if (P.aiming && trigger && this.cooldown <= 0) {
      if (this.reloading) { if (w.perShell && this.mag(w.id) > 0) this.reloading = false; else return; }
      if (this.mag(w.id) <= 0) { if (I.firePressed()) { G.audio.gun('empty', P.pos); this.cooldown = 0.25; if (G.settings.autoReload) this.startReload(); } return; }
      this.fire(w);
    }
  }

  // ---------- firing ----------
  aimRay() {
    // camera-centre ray with spread
    const cam = G.camera; const o = cam.position.clone(); const d = G.cam.dir();
    return { o, d };
  }
  fire(w) {
    const P = G.player;
    G.save.mags[w.id]--; this.cooldown = w.rate; this.firingHold = 0.7; this.lastShot = G.time;
    G.save.stats.shots++;
    const spreadBase = w.spread * (1.6 - this.focus * 1.2) + this.bloom + (P.vel.lengthSq() > 0.1 ? w.spread : 0);
    this.bloom = Math.min(0.08, this.bloom + w.bloom);
    const { o, d } = this.aimRay();
    // skip geometry between camera and player in third person
    const camToPlayer = G.cam.fps ? 0.1 : Math.max(0, o.distanceTo(P.pos.clone().setY(1.4)) - 0.3);
    const muzzle = this.muzzlePos();
    let anyHit = false;
    const n = w.pellets || 1;
    for (let i = 0; i < n; i++) {
      const dir = d.clone();
      const s = n > 1 ? w.spread : spreadBase;
      dir.x += (Math.random() - 0.5) * 2 * s; dir.y += (Math.random() - 0.5) * 2 * s; dir.z += (Math.random() - 0.5) * 2 * s; dir.normalize();
      const res = this.hitscan(o.clone().addScaledVector(dir, camToPlayer), dir, w, w.pierce || 1);
      if (res.hitEnemy) anyHit = true;
      if (i < 2) G.effects.tracer(muzzle, res.end);
    }
    if (anyHit) G.save.stats.hits++;
    G.effects.muzzle(muzzle, d, w.flash); G.effects.shell(muzzle, new THREE.Vector3(-Math.cos(P.yaw), 0, Math.sin(P.yaw)));
    G.audio.gun(w.sound, muzzle);
    G.world.noise(P.pos, w.noise, 'gun');
    G.cam.kick(w.kick); G.player.anim.recoil = 1; G.viewmodel && G.viewmodel.recoil(w);
    G.input.rumble(w.id === 'shotgun' || w.id === 'revolver' ? 0.8 : 0.35, 90);
    if (this.mag(w.id) === 0 && G.settings.autoReload) setTimeout(() => { if (this.curId === w.id) this.startReload(); }, 250);
    G.ui.updateHUD();
  }
  muzzlePos() {
    if (G.cam.fps && G.viewmodel) return G.viewmodel.muzzleWorld();
    const m = this.mesh; if (m && m.userData.muzzle) return m.localToWorld(m.userData.muzzle.clone());
    return G.player.pos.clone().setY(1.4);
  }
  // returns {end, hitEnemy}
  hitscan(o, d, w, pierce = 1) {
    const maxD = 80;
    const wall = G.world.physics.raycast(o, d, maxD, b => b.bullets && !b.floor || b.floor);
    let wallD = wall ? wall.dist : maxD;
    // windows: shatter if passed through
    const win = G.world.physics.raycast(o, d, wallD, b => b.window);
    if (win && win.box.glass && win.box.glass.visible) { win.box.glass.visible = false; G.audio.glass(win.point); G.effects.sparks(win.point, win.normal, 6); }
    // enemies sorted by distance
    const hits = [];
    for (const z of G.world.zombies) {
      if (z.dead) continue; const dx = z.pos.x - o.x, dz = z.pos.z - o.z;
      const along = dx * d.x + dz * d.z; if (along < -1 || along > wallD + 1) continue;
      const h = rayHitRig(z.rig, o, d, wallD); if (h) hits.push({ z, ...h });
    }
    if (G.world.boss) { const h = G.world.boss.rayHit(o, d, wallD); if (h) hits.push({ boss: G.world.boss, ...h }); }
    hits.sort((a, b) => a.t - b.t);
    let left = pierce, end = o.clone().addScaledVector(d, wallD), hitEnemy = false, dmgMul = 1;
    for (const h of hits) {
      if (left <= 0) break;
      hitEnemy = true;
      if (h.boss) h.boss.damage(w.dmg * dmgMul, h.part, d, h.point, w.id);
      else { h.z.damage(w.dmg * dmgMul, h.part, d, h.point, w.id); if (h.part === 'head') G.save.stats.headshots = (G.save.stats.headshots || 0) + 1; }
      left--; dmgMul *= 0.7; end = h.point;
      if (left <= 0) break;
    }
    if (left > 0 && wall && !wall.box.floor) {
      const mat = wall.box.mat;
      G.effects.sparks(wall.point, wall.normal, mat === 'metal' ? 10 : 4);
      G.effects.decal('hole', wall.point, wall.normal, 0.09, 0, true);
      G.audio.impact(wall.point, mat === 'metal' ? 'metal' : 'hard');
    } else if (left > 0 && wall && wall.box.floor) { G.effects.sparks(wall.point, wall.normal, 3); G.effects.decal('hole', wall.point, wall.normal, 0.08, 0, true); }
    return { end, hitEnemy };
  }

  // ---------- reload ----------
  startReload() {
    const w = this.current; if (w.type !== 'gun' || this.reloading) return;
    if (this.mag(w.id) >= w.mag) return;
    if (this.reserve(w) <= 0) { G.ui.msg('No ammunition.'); G.audio.ui('error'); return; }
    this.reloading = true; this.reloadT = 0; this.reloadProgress = 0; G.audio.reload(w.id, 'out');
    G.viewmodel && G.viewmodel.startReload(w);
  }
  updateReload(dt) {
    const w = this.current; this.reloadT += dt;
    const dur = w.perShell ? w.reload : w.reload * (G.save.difficulty === 'easy' ? 0.85 : 1);
    this.reloadProgress = clamp(this.reloadT / dur, 0, 1);
    if (this.reloadT >= dur) {
      if (w.perShell) {
        if (this.reserve(w) > 0 && this.mag(w.id) < w.mag) { G.inv.remove(w.ammo, 1); G.save.mags[w.id]++; G.audio.reload(w.id, 'shell'); this.reloadT = 0; }
        if (this.mag(w.id) >= w.mag || this.reserve(w) <= 0) { this.reloading = false; G.audio.reload(w.id, 'rack'); }
      } else {
        const need = w.mag - this.mag(w.id); const got = Math.min(need, this.reserve(w));
        G.inv.remove(w.ammo, got); G.save.mags[w.id] += got; this.reloading = false; G.audio.reload(w.id, 'in');
        if (w.id === 'smg' || w.id === 'revolver') setTimeout(() => G.audio.reload(w.id, 'rack'), 120);
      }
      G.ui.updateHUD();
    }
  }

  // ---------- melee ----------
  melee(w) {
    const P = G.player; this.cooldown = w.rate; P.anim.swing = 0.35; G.viewmodel && G.viewmodel.slash();
    G.audio.gun('knife', P.pos);
    const f = G.cam.fps ? G.player.camForward() : P.aiming ? P.camForward() : P.forward();
    if (!P.aiming && !G.cam.fps) { // auto-face nearest enemy in front
      let best = null, bd = 2.2;
      for (const z of G.world.zombies) { if (z.dead) continue; const d = z.pos.distanceTo(P.pos); if (d < bd) { bd = d; best = z; } }
      if (best) { P.yaw = Math.atan2(best.pos.x - P.pos.x, best.pos.z - P.pos.z); f.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)); }
    }
    setTimeout(() => {
      let hit = false;
      const targets = G.world.zombies.filter(z => !z.dead);
      for (const z of targets) {
        const dx = z.pos.x - P.pos.x, dz = z.pos.z - P.pos.z, d = Math.hypot(dx, dz);
        if (d > w.range + z.radius || (dx * f.x + dz * f.z) / (d || 1) < 0.45) continue;
        const pt = z.rig.chest.getWorldPosition(new THREE.Vector3());
        const part = z.legless || z.state === 'down' ? 'body' : (G.cam.pitch > 0.15 ? 'head' : 'body');
        z.damage(w.dmg, part, f, pt, 'knife'); hit = true;
      }
      if (G.world.boss && G.world.boss.meleeHit) hit = G.world.boss.meleeHit(P.pos, f, w.dmg) || hit;
      if (hit) { G.cam.shake(0.12); G.input.rumble(0.4, 60); }
    }, 120);
  }

  // ---------- throwables ----------
  throwVelocity() {
    const d = G.cam.dir(); const v = d.clone().multiplyScalar(11); v.y += 3.2; return v;
  }
  throwOrigin() { const P = G.player; const r = new THREE.Vector3(-Math.cos(P.yaw), 0, Math.sin(P.yaw)); return P.pos.clone().add(new THREE.Vector3(0, 1.6, 0)).addScaledVector(r, -0.25).addScaledVector(P.forward(), 0.3); }
  updateThrowAim() {
    if (!this.arcLine) { this.arcLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(new Array(40).fill(0).map(() => new THREE.Vector3())), new THREE.LineDashedMaterial({ color: 0xffd080, dashSize: 0.2, gapSize: 0.15, transparent: true, opacity: 0.8 })); this.arcLine.frustumCulled = false; }
    if (this.arcLine.parent !== G.scene) G.scene.add(this.arcLine);
    this.arcLine.visible = G.player.aiming && this.reserve() > 0;
    if (!this.arcLine.visible) return;
    const p = this.throwOrigin(), v = this.throwVelocity(), pts = this.arcLine.geometry.attributes.position;
    let x = p.x, y = p.y, z = p.z, vx = v.x, vy = v.y, vz = v.z, done = false;
    for (let i = 0; i < 40; i++) {
      pts.setXYZ(i, x, y, z);
      if (!done) { const dt = 0.05; const nx = x + vx * dt, ny = y + vy * dt, nz = z + vz * dt; vy -= 9.8 * dt; if (ny <= 0.05 || !G.world.physics.free(nx, nz, 0.05, Math.max(0, ny - 0.1), 0.2)) done = true; else { x = nx; y = ny; z = nz; } }
    }
    pts.needsUpdate = true; this.arcLine.computeLineDistances();
  }
  throwIt(w) {
    if (G.inv.count(w.item) <= 0) { G.ui.msg('None left.'); return; }
    G.inv.remove(w.item, 1); this.cooldown = w.rate; G.player.anim.throwT = 0.5; G.viewmodel && G.viewmodel.throwAnim(); G.audio.gun('throw', G.player.pos);
    const mesh = makeItemMesh(w.item); mesh.scale.setScalar(1.3); G.scene.add(mesh);
    this.addProjectile({ kind: w.id, pos: this.throwOrigin(), vel: this.throwVelocity(), mesh, fuse: 2.0 });
    if (G.inv.count(w.item) <= 0) setTimeout(() => this.validate(), 600);
    G.ui.updateHUD();
  }
  addProjectile(p) {
    if (p.kind === 'acid' && !p.mesh) { p.mesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9adf30 })); G.scene.add(p.mesh); }
    if (p.kind === 'bile' && !p.mesh) { p.mesh = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0x8a2040 })); G.scene.add(p.mesh); }
    p.t = 0; this.projectiles.push(p);
  }
  updateProjectiles(dt) {
    if (G.state !== 'play' && G.state !== 'cutscene') return;
    const P = G.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]; p.t += dt;
      p.vel.y -= 9.8 * dt; const np = p.pos.clone().addScaledVector(p.vel, dt);
      let hitWall = false;
      if (np.y <= 0.06) { np.y = 0.06; hitWall = true; if (p.kind === 'grenade') { p.vel.y *= -0.35; p.vel.x *= 0.6; p.vel.z *= 0.6; G.audio.impact(np, 'metal'); } }
      else if (!G.world.physics.free(np.x, np.z, 0.06, np.y - 0.1, 0.2)) { hitWall = true; if (p.kind === 'grenade') { p.vel.x *= -0.4; p.vel.z *= -0.4; np.x = p.pos.x; np.z = p.pos.z; } }
      p.pos.copy(np); if (p.mesh) { p.mesh.position.copy(p.pos); p.mesh.rotation.x += dt * 8; }
      let done = false;
      if (p.kind === 'grenade') { if (p.t >= p.fuse) { this.explode(p.pos); done = true; } }
      else if (p.kind === 'molotov') { if (hitWall || this.nearZombie(p.pos, 0.6)) { this.ignite(p.pos); done = true; } }
      else if (p.kind === 'acid' || p.kind === 'bile') {
        if (Math.hypot(P.pos.x - p.pos.x, P.pos.z - p.pos.z) < 0.6 && p.pos.y < 2) { P.hurt(p.dmg, null, 'hit'); G.audio.sizzle(p.pos); done = true; }
        else if (hitWall) { G.effects.acid(p.pos); G.audio.sizzle(p.pos); G.effects.decal('blood', new THREE.Vector3(p.pos.x, 0.013, p.pos.z), new THREE.Vector3(0, 1, 0), 0.6, 2); done = true; }
        if (p.t > 4) done = true;
      }
      if (done) { if (p.mesh) G.scene.remove(p.mesh); this.projectiles.splice(i, 1); }
    }
  }
  nearZombie(pos, r) { return G.world.zombies.some(z => !z.dead && Math.hypot(z.pos.x - pos.x, z.pos.z - pos.z) < r + z.radius && pos.y < 1.8); }
  explode(pos) {
    G.effects.explosion(pos); G.audio.explosion(pos); G.world.noise(pos, 35, 'gun'); G.input.rumble(1, 300);
    for (const z of G.world.zombies) { if (z.dead) continue; const d = z.pos.distanceTo(new THREE.Vector3(pos.x, 0, pos.z)); if (d < 5.5 && G.world.losPoint({ x: pos.x, y: 0.5, z: pos.z }, { x: z.pos.x, y: 0.8, z: z.pos.z })) { const dir = z.pos.clone().sub(pos).setY(0).normalize(); z.damage(320 * (1 - d / 6.5), 'body', dir, z.pos.clone().setY(1), 'explosion'); } }
    if (G.world.boss) G.world.boss.areaDamage(pos, 5.5, 280, 'explosion');
    const pd = G.player.pos.distanceTo(new THREE.Vector3(pos.x, 0, pos.z)); if (pd < 4.5) G.player.hurt(45 * (1 - pd / 5), { pos }, 'heavy');
    for (const d of G.world.doors) if (!d.broken && !d.open && d.breakable && d.pos.distanceTo(pos) < 3) G.world.bashDoor(d, 999);
  }
  ignite(pos) {
    G.audio.glass(pos); G.audio.sizzle(pos); G.audio.explosion && G.audio.burst && G.audio.burst(G.audio.out(pos, { vol: 0.6 }), { dur: 1.2, vol: 0.5, f: 800, brown: true });
    G.world.fires.push({ x: pos.x, z: pos.z, r: 2.6, t: 7, dps: 40, tick: 0 });
    G.effects.decal('scorch', new THREE.Vector3(pos.x, 0.013, pos.z), new THREE.Vector3(0, 1, 0), 5);
    G.world.noise(pos, 15, 'gun');
  }
  clear() { for (const p of this.projectiles) if (p.mesh) p.mesh.parent && p.mesh.parent.remove(p.mesh); this.projectiles = []; if (this.arcLine) { this.arcLine.parent && this.arcLine.parent.remove(this.arcLine); } }
}
