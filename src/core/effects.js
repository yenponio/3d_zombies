// Particles, decals, tracers, muzzle flashes, rain.
import * as THREE from 'three';
import { G, rand } from '../globals.js';
import { decalTex } from './textures.js';

const VS = `attribute float size; attribute vec4 pcolor; varying vec4 vColor; uniform float scale;
void main(){ vColor = pcolor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`;
const FS = `varying vec4 vColor; uniform sampler2D map; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vColor.rgb, vColor.a * t.a); if(gl_FragColor.a < 0.01) discard; }`;

class ParticlePool {
  constructor(scene, max, additive) {
    this.max = max; this.n = 0;
    this.p = []; // particle state
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.size = new Float32Array(max); this.col = new Float32Array(max * 4);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: decalTex('puff') }, scale: { value: 400 } } });
    this.points = new THREE.Points(geo, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points); this.geo = geo;
  }
  spawn(o) { const q = G.settings?.effects ?? 2; if (q < 2 && Math.random() < (q === 0 ? 0.6 : 0.3)) return; if (this.p.length >= this.max) this.p.shift(); this.p.push(o); }
  update(dt) {
    const P = this.p; let w = 0;
    for (let i = 0; i < P.length; i++) {
      const q = P[i]; q.life -= dt; if (q.life <= 0) continue;
      q.vy -= (q.g ?? 9.8) * dt; const dr = Math.exp(-(q.drag ?? 0) * dt); q.vx *= dr; q.vy *= dr; q.vz *= dr;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < (q.floor ?? 0.02)) { q.y = q.floor ?? 0.02; q.vy *= -0.2; q.vx *= 0.5; q.vz *= 0.5; if (q.onFloor) { q.onFloor(q); q.onFloor = null; } }
      P[w++] = q;
    }
    P.length = w;
    for (let i = 0; i < w; i++) {
      const q = P[i], t = q.life / q.max;
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      this.size[i] = q.s0 + (q.s1 - q.s0) * (1 - t);
      this.col[i * 4] = q.r; this.col[i * 4 + 1] = q.gc; this.col[i * 4 + 2] = q.b; this.col[i * 4 + 3] = q.a * (q.fade === false ? 1 : Math.min(1, t * 2));
    }
    this.geo.setDrawRange(0, w);
    for (const k of ['position', 'size', 'pcolor']) this.geo.attributes[k].needsUpdate = true;
  }
  clear() { this.p.length = 0; }
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.norm = new ParticlePool(scene, 1500, false);
    this.add = new ParticlePool(scene, 1200, true);
    this.decals = []; this.maxDecals = 160;
    this.tracers = [];
    this.flash = new THREE.PointLight(0xffc070, 0, 9, 1.6); scene.add(this.flash); this.flashT = 0;
    this.decalGeo = new THREE.PlaneGeometry(1, 1);
    this.decalMats = {};
    // rain
    const N = 2400, rg = new THREE.BufferGeometry(), rp = new Float32Array(N * 6);
    this.rainData = []; for (let i = 0; i < N; i++) this.rainData.push({ x: rand(-20, 20), y: rand(0, 14), z: rand(-20, 20), v: rand(14, 20) });
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x8899aa, transparent: true, opacity: 0.28 }));
    this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);
    // dust motes
    this.dustOn = false;
    this.fires = [];
  }
  reset(scene) {
    // move persistent objects into new scene
    this.scene = scene;
    for (const o of [this.norm.points, this.add.points, this.flash, this.rain]) scene.add(o);
    for (const d of this.decals) d.parent && d.parent.remove(d); this.decals.length = 0;
    for (const t of this.tracers) t.mesh.parent && t.mesh.parent.remove(t.mesh); this.tracers.length = 0;
    this.norm.clear(); this.add.clear(); this.fires.length = 0;
  }
  p(pool, o) { (pool === 'add' ? this.add : this.norm).spawn(o); }
  blood(pos, dir, amount = 1, big = false) {
    for (let i = 0; i < 14 * amount; i++) {
      const s = rand(1, 4);
      this.norm.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: (dir ? dir.x * 2 : 0) + rand(-1.5, 1.5) * s * 0.5, vy: rand(0, 3), vz: (dir ? dir.z * 2 : 0) + rand(-1.5, 1.5) * s * 0.5,
        life: rand(0.4, 0.9), max: 0.9, s0: rand(0.03, 0.08) * (big ? 2 : 1), s1: 0.02, r: rand(0.25, 0.4), gc: 0, b: 0, a: 1, drag: 1, fade: false,
        onFloor: Math.random() < 0.08 ? (q) => this.decal('blood', new THREE.Vector3(q.x, 0.012, q.z), new THREE.Vector3(0, 1, 0), rand(0.15, 0.4)) : null });
    }
    for (let i = 0; i < 4 * amount; i++) this.norm.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: rand(-0.6, 0.6), vy: rand(-0.2, 0.6), vz: rand(-0.6, 0.6), life: 0.5, max: 0.5, s0: 0.15, s1: 0.5, r: 0.3, gc: 0.01, b: 0.01, a: 0.5, g: 0, drag: 3 });
  }
  sparks(pos, normal, n = 8) {
    for (let i = 0; i < n; i++) this.add.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: normal.x * 3 + rand(-3, 3), vy: normal.y * 3 + rand(0, 3), vz: normal.z * 3 + rand(-3, 3), life: rand(0.1, 0.35), max: 0.35, s0: 0.05, s1: 0.01, r: 1, gc: 0.7, b: 0.3, a: 1, drag: 2 });
    for (let i = 0; i < 4; i++) this.norm.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: normal.x * 0.8 + rand(-0.3, 0.3), vy: normal.y + rand(0, 0.5), vz: normal.z * 0.8 + rand(-0.3, 0.3), life: rand(0.5, 1), max: 1, s0: 0.1, s1: 0.45, r: 0.5, gc: 0.48, b: 0.44, a: 0.35, g: -0.3, drag: 3 });
  }
  smoke(pos, n = 1, scale = 1, dark = 0.12) {
    for (let i = 0; i < n; i++) this.norm.spawn({ x: pos.x + rand(-0.3, 0.3) * scale, y: pos.y, z: pos.z + rand(-0.3, 0.3) * scale, vx: rand(-0.2, 0.2), vy: rand(0.6, 1.4), vz: rand(-0.2, 0.2), life: rand(2, 4), max: 4, s0: 0.6 * scale, s1: 2.5 * scale, r: dark, gc: dark, b: dark, a: 0.35, g: 0, drag: 0.3 });
  }
  fire(pos, n = 1, scale = 1) {
    for (let i = 0; i < n; i++) this.add.spawn({ x: pos.x + rand(-0.4, 0.4) * scale, y: pos.y + rand(0, 0.2), z: pos.z + rand(-0.4, 0.4) * scale, vx: rand(-0.2, 0.2), vy: rand(1, 2.2), vz: rand(-0.2, 0.2), life: rand(0.3, 0.8), max: 0.8, s0: 0.5 * scale, s1: 0.1, r: 1, gc: rand(0.35, 0.6), b: 0.1, a: 0.8, g: -1, drag: 1 });
  }
  explosion(pos) {
    for (let i = 0; i < 60; i++) { const a = rand(0, 6.28), e = rand(-0.2, 1.2), s = rand(3, 12); this.add.spawn({ x: pos.x, y: pos.y + 0.3, z: pos.z, vx: Math.cos(a) * s * Math.cos(e), vy: Math.sin(e) * s, vz: Math.sin(a) * s * Math.cos(e), life: rand(0.3, 0.8), max: 0.8, s0: 1.4, s1: 0.2, r: 1, gc: rand(0.4, 0.7), b: 0.15, a: 1, g: 2, drag: 4 }); }
    this.smoke(pos, 20, 1.5, 0.08);
    this.sparks(pos, new THREE.Vector3(0, 1, 0), 30);
    this.flashT = 0.25; this.flash.position.set(pos.x, pos.y + 1, pos.z); this.flash.intensity = 60; this.flash.distance = 18; this.flash.color.set(0xff9040);
    this.decal('scorch', new THREE.Vector3(pos.x, 0.013, pos.z), new THREE.Vector3(0, 1, 0), 3.5);
    G.cam && G.cam.shake(0.8, pos);
  }
  muzzle(pos, dir, big = 1) {
    this.flashT = 0.06; this.flash.position.copy(pos); this.flash.intensity = 18 * big; this.flash.distance = 10; this.flash.color.set(0xffb060);
    for (let i = 0; i < 6; i++) { const s = rand(0.5, 4); this.add.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: dir.x * s + rand(-0.4, 0.4), vy: dir.y * s + rand(-0.4, 0.4), vz: dir.z * s + rand(-0.4, 0.4), life: 0.06, max: 0.06, s0: 0.35 * big, s1: 0.15, r: 1, gc: 0.75, b: 0.35, a: 1, g: 0 }); }
    for (let i = 0; i < 3; i++) this.norm.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: dir.x * 0.6 + rand(-0.2, 0.2), vy: rand(0.1, 0.4), vz: dir.z * 0.6 + rand(-0.2, 0.2), life: 0.9, max: 0.9, s0: 0.1, s1: 0.5 * big, r: 0.5, gc: 0.5, b: 0.5, a: 0.18, g: -0.2, drag: 2 });
  }
  shell(pos, side) {
    this.norm.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: side.x * 2 + rand(-0.3, 0.3), vy: rand(1.5, 2.5), vz: side.z * 2 + rand(-0.3, 0.3), life: 1.2, max: 1.2, s0: 0.035, s1: 0.035, r: 0.8, gc: 0.6, b: 0.25, a: 1, fade: false, drag: 0.5 });
  }
  acid(pos) { for (let i = 0; i < 10; i++) this.norm.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: rand(-2, 2), vy: rand(0, 2), vz: rand(-2, 2), life: 0.6, max: 0.6, s0: 0.1, s1: 0.04, r: 0.4, gc: 0.8, b: 0.1, a: 0.9 }); }
  tracer(from, to, color = 0xffd890) {
    const g = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const m = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending }));
    this.scene.add(m); this.tracers.push({ mesh: m, t: 0.05 });
  }
  decal(kind, pos, normal, size = 0.3, variant = Math.floor(Math.random() * 3), rotRand = true) {
    const key = kind + variant;
    if (!this.decalMats[key]) this.decalMats[key] = new THREE.MeshStandardMaterial({ map: decalTex(kind, variant), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: kind === 'blood' ? 0.25 : 0.9 });
    const m = new THREE.Mesh(this.decalGeo, this.decalMats[key]);
    m.position.copy(pos).addScaledVector(normal, 0.01);
    m.lookAt(pos.clone().add(normal)); if (rotRand) m.rotateZ(Math.random() * 6.28);
    m.scale.setScalar(size); m.renderOrder = 2; m.receiveShadow = true;
    this.scene.add(m); this.decals.push(m);
    if (this.decals.length > this.maxDecals) { const o = this.decals.shift(); o.parent && o.parent.remove(o); }
    return m;
  }
  setRain(on) { this.rain.visible = on; }
  update(dt) {
    this.norm.update(dt); this.add.update(dt);
    for (let i = this.tracers.length - 1; i >= 0; i--) { const t = this.tracers[i]; t.t -= dt; if (t.t <= 0) { this.scene.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose(); this.tracers.splice(i, 1); } }
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.flash.intensity = 0; }
    if (this.rain.visible && G.camera) {
      const c = G.camera.position, arr = this.rain.geometry.attributes.position.array; let i = 0;
      for (const d of this.rainData) {
        d.y -= d.v * dt; if (d.y < 0) { d.y = rand(10, 14); d.x = rand(-20, 20); d.z = rand(-20, 20); if (Math.random() < 0.02) this.norm.spawn({ x: c.x + d.x, y: 0.03, z: c.z + d.z, vx: 0, vy: 0.5, vz: 0, life: 0.2, max: 0.2, s0: 0.05, s1: 0.15, r: 0.6, gc: 0.65, b: 0.7, a: 0.4, g: 3 }); }
        const x = c.x + d.x, z = c.z + d.z; arr[i++] = x; arr[i++] = d.y; arr[i++] = z; arr[i++] = x + 0.03; arr[i++] = d.y + 0.45; arr[i++] = z + 0.02;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
    }
  }
}
