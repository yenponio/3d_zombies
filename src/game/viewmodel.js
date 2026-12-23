// First-person viewmodel: arms + weapon rendered in an overlay pass with full procedural animation set.
import * as THREE from 'three';
import { G, clamp, damp, lerp } from '../globals.js';
import { makeItemMesh } from '../models/items.js';
import { simpleMat, detailNormal } from '../core/textures.js';
import { buildHand } from '../models/anatomy.js';

// per-weapon hand/weapon placement (camera space, -Z forward)
const POSE = {
  knife: { hip: [0.19, -0.18, -0.4], ads: [0.16, -0.2, -0.4], rot: [-0.3, 0.2, 0.25], left: null, len: 0.2 },
  handgun: { hip: [0.15, -0.135, -0.38], ads: [0.0, -0.088, -0.33], rot: [0, 0, 0], left: [-0.025, -0.06, 0.02], len: 0.2 },
  revolver: { hip: [0.15, -0.135, -0.4], ads: [0.0, -0.1, -0.36], rot: [0, 0, 0], left: [-0.025, -0.06, 0.02], len: 0.25 },
  shotgun: { hip: [0.15, -0.165, -0.34], ads: [0.0, -0.085, -0.26], rot: [0, 0, 0], left: [0.0, -0.02, -0.3], len: 0.6 },
  smg: { hip: [0.15, -0.155, -0.34], ads: [0.0, -0.095, -0.28], rot: [0, 0, 0], left: [0.0, -0.06, -0.12], len: 0.4 },
  grenade: { hip: [0.18, -0.2, -0.4], ads: [0.2, -0.05, -0.35], rot: [0, 0, 0], left: null, len: 0.1 },
  molotov: { hip: [0.18, -0.2, -0.4], ads: [0.2, -0.05, -0.35], rot: [0, 0, 0], left: null, len: 0.1 },
};
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

function limb(r, len, mat) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat); m.geometry.rotateX(Math.PI / 2); m.geometry.translate(0, 0, len / 2 + r * 0.5); return m; }

export class Viewmodel {
  constructor() {
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(58, 1, 0.01, 10);
    this.hemi = new THREE.HemisphereLight(0x8090a8, 0x201814, 0.6); this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xfff0d8, 1.2); this.key.position.set(0.3, 1, 0.6); this.scene.add(this.key);
    this.fill = new THREE.PointLight(0xffe0b0, 0, 3, 2); this.fill.position.set(0, 0.1, -0.3); this.scene.add(this.fill);
    this.flashP = new THREE.PointLight(0xffd090, 0, 3, 2); this.flashP.position.set(0, 0, -0.6); this.scene.add(this.flashP);
    const jacket = simpleMat('#7a2a22', 0.7), skin = simpleMat('#c99e80', 0.6), refl = simpleMat('#d8d8c0', 0.3, 0.2, { emissive: 0x222218 }), glove = new THREE.MeshStandardMaterial({ color: '#1c1a18', roughness: 0.55, normalMap: detailNormal('leather'), normalScale: new THREE.Vector2(0.8, 0.8) });
    const mkArm = () => {
      const g = new THREE.Group();
      const fore = limb(0.042, 0.3, jacket); g.add(fore);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.03, 12), refl); stripe.rotation.x = Math.PI / 2; stripe.position.z = 0.14; fore.add(stripe);
      const hand = new THREE.Group(); g.add(hand);
      // five-finger gloved hand (same anatomy as the third-person model), re-oriented for camera space:
      // fingers along -Z, palm facing down, thumb toward +X
      const hb = buildHand(glove, 1, { curl: 0.75 });
      hb.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
      hb.position.set(0, 0.004, 0.046); hb.scale.setScalar(1.05); hand.add(hb);

      const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.04, 10), skin); wrist.rotation.x = Math.PI / 2; wrist.position.z = 0.05; hand.add(wrist);
      return { g, fore, hand };
    };
    this.R = mkArm(); this.L = mkArm(); this.scene.add(this.R.g, this.L.g);
    this.holder = new THREE.Group(); this.scene.add(this.holder);
    this.item = null; // held item for heal/interact
    this.t = { recoil: 0, recoilRot: 0, reload: 0, slash: 0, throw: 0, reach: 0, heal: 0, hurt: 0, swayX: 0, swayY: 0, lower: 1 };
    this.id = 'knife'; this.setWeapon('knife');
    this.cur = new THREE.Vector3(); this.curRot = new THREE.Euler();
  }
  setWeapon(id) {
    this.id = id; if (this.weapon) this.holder.remove(this.weapon);
    const m = makeItemMesh(id); m.traverse(o => { if (o.isMesh) { o.castShadow = false; } });
    if (id === 'grenade' || id === 'molotov') m.scale.setScalar(1.1);
    m.rotation.y = Math.PI; this.weapon = m; this.holder.add(m);
    this.muzzleLocal = m.userData.muzzle ? m.userData.muzzle.clone() : new THREE.Vector3(0, 0.05, 0.3);
    this.t.lower = 1;
  }
  recoil(w) { this.t.recoil = Math.min(1.5, this.t.recoil + (w.id === 'shotgun' || w.id === 'revolver' ? 1.3 : w.id === 'smg' ? 0.35 : 0.7)); }
  startReload(w) { this.t.reload = 0.0001; }
  slash() { this.t.slash = 0.35; }
  throwAnim() { this.t.throw = 0.55; }
  reach() { this.t.reach = 0.6; }
  heal(id) { this.t.heal = 1.1; if (this.item) this.scene.remove(this.item); this.item = makeItemMesh(id); this.item.scale.setScalar(1.3); this.scene.add(this.item); }
  hurt() { this.t.hurt = 0.3; }
  muzzleWorld() {
    const p = this.weapon.localToWorld(this.muzzleLocal.clone()); // in vm camera space (camera at origin)
    return G.camera.localToWorld(p.multiplyScalar(1));
  }
  // orient a forearm from elbow to wrist
  placeArm(arm, wrist, elbow, handRot) {
    arm.fore.position.copy(elbow); arm.fore.lookAt(wrist); const len = elbow.distanceTo(wrist); arm.fore.scale.set(1, 1, len / 0.34);
    arm.hand.position.copy(wrist); arm.hand.rotation.copy(handRot);
  }
  update(dt) {
    const P = G.player, W = G.weapons, I = G.input, T = this.t, S = G.settings;
    const vis = G.cam.blend > 0.6 && !G.cam.override && G.state !== 'cutscene' && !P.dead;
    this.visible = vis; if (!vis) return;
    this.cam.aspect = G.camera.aspect; this.cam.fov = clamp(G.camera.fov * 0.85, 40, 70); this.cam.updateProjectionMatrix();
    const pose = POSE[this.id] || POSE.handgun;
    const aim = P.aimBlend * (W.current.type === 'gun' ? 1 : W.current.type === 'throw' ? 0.6 : 0.3);
    const base = v3(pose.hip).lerp(v3(pose.ads), aim);
    const rot = new THREE.Euler(pose.rot[0], pose.rot[1], pose.rot[2]);
    // sway from look + move bob
    T.swayX = damp(T.swayX, clamp(-I.mouse.dx * 0.0006, -0.05, 0.05), 8, dt); T.swayY = damp(T.swayY, clamp(I.mouse.dy * 0.0006, -0.05, 0.05), 8, dt);
    const spd = P.vel.length(), bob = G.cam.bobT, ba = (S.headBob ?? 1) * (1 - aim * 0.85) * clamp(spd / 3, 0, 1.4);
    base.x += T.swayX + Math.sin(bob) * 0.012 * ba; base.y += T.swayY - Math.abs(Math.cos(bob)) * 0.01 * ba + Math.sin(G.time * 1.6) * 0.002 * (1 - aim);
    rot.z += T.swayX * 2; rot.x += T.swayY;
    // sprint: lower and cant
    const spr = P.sprinting ? 1 : 0; this.spr = damp(this.spr || 0, spr, 8, dt);
    base.y -= 0.06 * this.spr; base.x -= 0.03 * this.spr; rot.x += 0.5 * this.spr; rot.y += 0.6 * this.spr;
    // recoil
    T.recoil = damp(T.recoil, 0, 12, dt); base.z += T.recoil * 0.06; rot.x += T.recoil * 0.25; base.y += T.recoil * 0.01;
    // switching / lowering
    T.lower = damp(T.lower, W.switchT > 0.2 ? 1 : 0, 10, dt); base.y -= T.lower * 0.25; rot.x -= T.lower * 0.6;
    // reload choreography
    let leftOff = null, magDrop = 0;
    if (W.reloading) {
      const p = W.reloadProgress, w = W.current;
      if (w.perShell) { rot.z += 0.5; rot.x += 0.15; base.x -= 0.04; const s = Math.sin(p * Math.PI); leftOff = new THREE.Vector3(0.02, -0.08 - s * 0.06, -0.12 + s * 0.05); }
      else if (w.id === 'revolver') { rot.z += 1.0 * Math.sin(p * Math.PI); base.x -= 0.06 * Math.sin(p * Math.PI); leftOff = new THREE.Vector3(0.0, -0.06 - Math.sin(p * Math.PI * 2) * 0.05, 0.0); }
      else { const s = Math.sin(p * Math.PI); rot.x += 0.35 * s; rot.z += 0.35 * s; base.y -= 0.02 * s; magDrop = p < 0.5 ? p * 2 : (1 - p) * 2; leftOff = new THREE.Vector3(-0.02, -0.08 - magDrop * 0.12, 0.05); }
    }
    // inspect
    if (W.inspectT > 0) { const p = 1 - W.inspectT / 2.4, s = Math.sin(p * Math.PI); rot.y += s * 1.1; rot.z += Math.sin(p * Math.PI * 2) * 0.6; base.x -= s * 0.1; base.y += s * 0.05; }
    // knife slash
    if (T.slash > 0) { T.slash -= dt; const p = 1 - T.slash / 0.35; base.x += lerp(0.18, -0.2, p); base.y += Math.sin(p * Math.PI) * 0.06; base.z -= Math.sin(p * Math.PI) * 0.15; rot.z += lerp(0.9, -0.6, p); rot.y += lerp(-0.5, 0.5, p); }
    // throw
    if (T.throw > 0) { T.throw -= dt; const p = 1 - T.throw / 0.55; if (p < 0.4) { base.y += p * 0.3; base.z += p * 0.25; rot.x -= p * 2; } else { const q = (p - 0.4) / 0.6; base.y += 0.12 - q * 0.3; base.z += 0.1 - q * 0.5; rot.x -= 0.8 - q * 1.6; } }
    // hurt jolt
    if (T.hurt > 0) { T.hurt -= dt; base.y -= T.hurt * 0.2; rot.z += T.hurt * 0.5; }
    // grabbed: shove arms forward
    if (P.grabbed) { base.set(0.12 + Math.sin(G.time * 30) * 0.01, -0.12, -0.3); rot.set(0.6, 0, 0.3); leftOff = new THREE.Vector3(-0.24, 0.02, 0.02); }
    this.cur.lerp(base, 1 - Math.exp(-22 * dt));
    this.curRot.x = damp(this.curRot.x, rot.x, 18, dt); this.curRot.y = damp(this.curRot.y, rot.y, 18, dt); this.curRot.z = damp(this.curRot.z, rot.z, 18, dt);
    this.holder.position.copy(this.cur); this.holder.rotation.copy(this.curRot);
    this.holder.updateMatrixWorld(true);
    // right hand on grip
    const grip = this.holder.localToWorld(new THREE.Vector3(0, -0.035, 0.0));
    const rElbow = new THREE.Vector3(0.28, -0.42, 0.1).lerp(new THREE.Vector3(0.12, -0.38, 0.05), aim);
    const rRot = new THREE.Euler(this.curRot.x - 0.15, this.curRot.y, this.curRot.z);
    this.placeArm(this.R, grip, rElbow, rRot);
    // left hand: support grip / reload / interact / heal
    let lw; const lElbow = new THREE.Vector3(-0.3, -0.42, 0.1);
    if (pose.left && !leftOff) lw = this.holder.localToWorld(v3(pose.left).multiply(new THREE.Vector3(-1, 1, -1)));
    else if (leftOff) lw = this.holder.localToWorld(leftOff.clone());
    else lw = new THREE.Vector3(-0.22, -0.32, -0.3);
    if (T.reach > 0) { T.reach -= dt; const s = Math.sin((1 - T.reach / 0.6) * Math.PI); lw = new THREE.Vector3(-0.12, -0.12 + s * 0.04, -0.3 - s * 0.25); }
    if (T.heal > 0) { T.heal -= dt; const p = 1 - T.heal / 1.1, s = Math.sin(p * Math.PI); lw = new THREE.Vector3(-0.15 + s * 0.05, -0.32 + s * 0.2, -0.32); if (this.item) { this.item.visible = true; this.item.position.copy(lw).add(new THREE.Vector3(0, 0.04, -0.02)); this.item.rotation.set(0.3, 0.4, 0); } }
    else if (this.item) { this.item.visible = false; }
    this.placeArm(this.L, lw, lElbow, new THREE.Euler(0.2, 0, -0.4));
    this.L.g.visible = true;
    // lighting follows environment brightness
    const fl = P.flashOn ? 1 : 0;
    this.flashP.intensity = fl * 0.6; this.key.intensity = 0.5 + fl * 0.4; this.hemi.intensity = 0.35;
    this.fill.intensity = G.effects.flash.intensity * 0.06;
  }
  render(renderer) {
    if (!this.visible) return;
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(this.scene, this.cam); renderer.autoClear = true;
  }
}
