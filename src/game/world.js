// World: builds a zone from its definition and runs zone-level systems (doors, lights, pickups, triggers, noise).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G, rand, clamp, damp } from '../globals.js';
import { Physics, Nav } from '../core/physics.js';
import { getMat, simpleMat, decalTex, signTex } from '../core/textures.js';
import { makeProp } from '../models/props.js';
import { makeItemMesh, ITEMS } from '../models/items.js';
import { ZONES } from '../levels/index.js';
import { Zombie } from './zombie.js';

const LIGHT_POOL = 10;
export const LIGHT_MUL = 8;
const DOOR_H = 2.3;

export class Grid {
  constructor(W, H) { this.W = W; this.H = H; this.c = []; for (let z = 0; z < H; z++) this.c.push(new Array(W).fill('#')); }
  rect(x0, z0, x1, z1, ch) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (this.in(x, z)) this.c[z][x] = ch; }
  set(x, z, ch, len = 1, vertical = false) { for (let i = 0; i < len; i++) { const xx = vertical ? x : x + i, zz = vertical ? z + i : z; if (this.in(xx, zz)) this.c[zz][xx] = ch; } }
  in(x, z) { return x >= 0 && z >= 0 && x < this.W && z < this.H; }
  get(x, z) { return this.in(x, z) ? this.c[z][x] : '#'; }
}
const isRoom = ch => ch >= 'a' && ch <= 'z';
// gradient used for fake contact shadows (v=1 dark → v=0 clear)
const aoMats = new Map();
function aoMat(strength = 0.55) {
  if (aoMats.has(strength)) return aoMats.get(strength);
  const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.55, `rgba(0,0,0,${strength * 0.35})`); gr.addColorStop(1, `rgba(0,0,0,${strength})`);
  x.fillStyle = gr; x.fillRect(0, 0, 4, 64);
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  aoMats.set(strength, m); return m;
}
// floor clutter geometry (shared)
let CLUTTER = null;
function clutterKit() {
  if (CLUTTER) return CLUTTER;
  const paper = new THREE.PlaneGeometry(0.21, 0.29, 4, 4); paper.rotateX(-Math.PI / 2);
  { const p = paper.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.004 + Math.abs(Math.sin(p.getX(i) * 18 + p.getZ(i) * 11)) * 0.008); paper.computeVertexNormals(); }
  const news = new THREE.PlaneGeometry(0.42, 0.3, 4, 3); news.rotateX(-Math.PI / 2);
  { const p = news.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.004 + Math.abs(Math.sin(p.getX(i) * 9)) * 0.02); news.computeVertexNormals(); }
  const can = new THREE.CylinderGeometry(0.033, 0.033, 0.12, 10); can.rotateZ(Math.PI / 2); can.translate(0, 0.033, 0);
  const crushed = new THREE.CylinderGeometry(0.036, 0.03, 0.05, 9); crushed.translate(0, 0.025, 0);
  const bottle = new THREE.LatheGeometry([[0, 0], [0.035, 0], [0.037, 0.005], [0.037, 0.17], [0.03, 0.2], [0.013, 0.24], [0.013, 0.29], [0, 0.29]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
  bottle.rotateZ(Math.PI / 2); bottle.translate(0.145, 0.036, 0);
  const stone = new THREE.IcosahedronGeometry(0.06, 1); { const p = stone.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.75 + Math.abs(Math.sin(p.getX(i) * 53 + p.getY(i) * 31 + p.getZ(i) * 17)) * 0.5; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.7 + 0.03, p.getZ(i) * k); } stone.computeVertexNormals(); }
  const leaf = new THREE.CircleGeometry(0.045, 6); leaf.scale(1, 0.55, 1); leaf.rotateX(-Math.PI / 2); leaf.translate(0, 0.006, 0);
  const cardboard = new THREE.BoxGeometry(0.42, 0.012, 0.32); cardboard.translate(0, 0.006, 0);
  const shard = new THREE.BufferGeometry(); shard.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.003, 0, 0.08, 0.003, 0.02, 0.02, 0.003, 0.07], 3)); shard.computeVertexNormals();
  CLUTTER = {
    paper: [paper, simpleMat('#cfc6ae', 0.9, 0, { side: THREE.DoubleSide })], news: [news, simpleMat('#9e978a', 0.95, 0, { side: THREE.DoubleSide })],
    can: [can, simpleMat('#8a2a22', 0.35, 0.7)], crushed: [crushed, simpleMat('#8a8e92', 0.3, 0.8)],
    bottle: [bottle, simpleMat('#2a4a20', 0.08, 0.1, { transparent: true, opacity: 0.8 })], stone: [stone, simpleMat('#6a665e', 0.95)],
    leaf: [leaf, simpleMat('#4a3a1c', 0.9, 0, { side: THREE.DoubleSide })], cardboard: [cardboard, simpleMat('#7a5e3a', 0.95)],
    shard: [shard, simpleMat('#8ab0b8', 0.05, 0.5, { transparent: true, opacity: 0.6, side: THREE.DoubleSide })],
  };
  return CLUTTER;
}
const isDoor = ch => ch === 'D' || (ch >= '0' && ch <= '9');

export class World {
  constructor() { this.physics = new Physics(); this.zombies = []; this.doors = []; this.items = []; this.interacts = []; this.triggers = []; this.lightDefs = []; this.timers = []; this.fires = []; this.projectiles = []; this.boss = null; }

  get zs() { return G.save.zones[this.def.id] || (G.save.zones[this.def.id] = { picked: [], dead: [], doors: {}, flags: {} }); }
  flag(k, v) { if (v === undefined) return G.save.flags[k]; G.save.flags[k] = v; }

  // remember which items were seen in explored rooms, so this area's map still shows them later
  snapshotMap() {
    if (!this.def || !G.save || !this.visited || this.saveRef !== G.save) return;
    this.zs.mapItems = this.items.filter(it => this.visited[this.roomAt(it.pos.x, it.pos.z)]).map(it => [it.id, +it.pos.x.toFixed(2), +it.pos.z.toFixed(2)]);
  }
  load(zoneId, spawnId) {
    if (this.def && this.def.id !== zoneId) this.snapshotMap();
    const def = ZONES[zoneId]; this.def = def; this.saveRef = G.save;
    this.zombies = []; this.doors = []; this.items = []; this.interacts = []; this.triggers = []; this.lightDefs = []; this.timers = []; this.fires = []; this.projectiles = []; this.boss = null; this.dyn = [];
    this.physics.clear();
    const scene = new THREE.Scene(); G.scene = scene;
    const fogC = new THREE.Color(def.fog?.color ?? 0x05060a);
    scene.background = fogC; scene.fog = new THREE.FogExp2(fogC, def.fog?.density ?? 0.06);
    this.hemi = new THREE.HemisphereLight(def.ambient?.sky ?? 0x30384a, def.ambient?.ground ?? 0x0a0806, def.ambient?.i ?? 0.35); scene.add(this.hemi);
    if (def.moon) { const m = new THREE.DirectionalLight(0x6070a0, def.moon); m.position.set(-20, 40, 10); scene.add(m); }
    // grid
    const g = new Grid(def.W, def.H); def.carve(g); this.grid = g;
    this.rooms = def.rooms;
    this.cellRoom = []; // room letter for each cell (doors/windows assigned to neighbor)
    for (let z = 0; z < g.H; z++) { this.cellRoom.push([]); for (let x = 0; x < g.W; x++) { const ch = g.c[z][x]; let r = isRoom(ch) ? ch : null; if (!r && ch !== '#') for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const n = g.get(x + dx, z + dz); if (isRoom(n)) { r = n; break; } } this.cellRoom[z].push(r); } }
    this.visited = this.zs.visited || (this.zs.visited = {});
    this.static = new Map(); // material -> geometries[]
    this.buildFloors(); this.buildWalls(); this.buildDoors(); this.buildWindows();
    for (const p of def.props || []) this.addProp(...p);
    for (const d of def.decals || []) this.addDecal(d);
    for (const s of def.signs || []) this.addSign(s);
    this.flushStatic();
    // lights
    this.lightPool = []; for (let i = 0; i < LIGHT_POOL; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1.7); l.userData.cur = 0; scene.add(l); this.lightPool.push(l); }
    for (const l of def.lights || []) this.addLight(...l);
    // nav
    this.nav = new Nav(this.physics, 0, 0, g.W, g.H, 0.5); this.nav.doors = this.doors;
    // items / zombies / interactions
    (def.items || []).forEach((it, i) => {
      const o = it[4] || {}; const D = G.save.difficulty;
      if (o.diff === 'easy' && D !== 'easy') return; if (o.diff === 'nothard' && (D === 'hard' || D === 'hardcore')) return; if (o.diff === 'hardcore' && D !== 'hardcore') return;
      let q = it[3] ?? 1; const T = ITEMS[it[0]].type;
      if (T === 'ammo' || it[0] === 'gunpowder') q = Math.max(1, Math.round(q * (G.save.diffMul.ammo || 1)));
      if (G.save.extended && T === 'ammo') q = Math.round(q * 1.3);
      this.addItem(it[0], it[1], it[2], q, { id: 'i' + i, ...o });
    });
    (def.docs || []).forEach(([doc, x, z, y = 0]) => this.addDoc(doc, x, z, y));
    (def.saves || []).forEach(([x, z, r = 0]) => { this.addProp('typewriter', x, z, r); this.addInteract({ x, z, y: 1, r: 1.7, label: 'Use the recorder (Save)', fn: () => G.ui.saveMenu() }); });
    (def.boxes || []).forEach(([x, z, r = 0]) => { this.addProp('itembox', x, z, r); this.addInteract({ x, z, y: 0.6, r: 1.7, label: 'Open item box', fn: () => G.ui.itemBox() }); });
    (def.hides || []).forEach(([x, z, r = 0]) => { this.addProp('locker', x, z, r, { n: 1 }); const yaw = r * Math.PI / 180; this.addInteract({ x: x + Math.sin(yaw) * 0.4, z: z + Math.cos(yaw) * 0.4, y: 1, r: 1.4, label: () => G.player.hidden ? 'Leave hiding spot' : 'Hide in locker', fn: () => G.player.toggleHide(x, z, yaw) }); });
    this.flushStatic();
    (def.zombies || []).forEach((z, i) => this.spawnZombie(z[0], z[1], z[2], { id: 'z' + i, ...(z[3] || {}) }));
    for (const it of def.interacts || []) this.interacts.push({ ...it, pos: new THREE.Vector3(it.x, it.y ?? 1, it.z) });
    for (const t of def.triggers || []) this.triggers.push({ ...t, done: false });
    // spawn player
    const sp = def.spawns[spawnId] || def.spawns.start || Object.values(def.spawns)[0];
    G.player.place(sp.x, sp.z, sp.yaw ?? 0);
    this.scatterLoot(def);
    this.scatterClutter(def);
    G.effects.reset(scene); G.effects.setRain(!!def.rain);
    scene.add(G.player.root); scene.add(G.player.flash); scene.add(G.player.flash.target); scene.add(G.player.fill);
    G.audio.setEnvironment(!!def.outdoorAmb, !!def.rain, def.hum ?? 0.03);
    if (def.onLoad) def.onLoad(this);
    this.curRoom = null; this.lightTimer = 0;
    this.updateLights(0, true);
  }

  // ---------- geometry ----------
  pushStatic(geo, mat) { if (!this.static.has(mat)) this.static.set(mat, []); this.static.get(mat).push(geo.index ? geo.toNonIndexed() : geo); }
  flushStatic() {
    for (const [mat, geos] of this.static) {
      // normalise attributes
      for (const gg of geos) { for (const k of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv'].includes(k)) gg.deleteAttribute(k); gg.morphAttributes = {}; }
      const merged = mergeGeometries(geos, false); if (!merged) continue;
      const m = new THREE.Mesh(merged, mat); m.receiveShadow = true; m.castShadow = !mat.transparent; G.scene.add(m);
    }
    this.static.clear();
  }
  room(ch) { return this.rooms[ch] || {}; }
  roomAt(x, z) { const cx = Math.floor(x), cz = Math.floor(z); if (cz < 0 || cz >= this.grid.H || cx < 0 || cx >= this.grid.W) return null; return this.cellRoom[cz][cx]; }
  rects(pred) {
    // greedy merge of cells satisfying pred into rectangles
    const g = this.grid, used = g.c.map(r => r.map(() => false)), out = [];
    for (let z = 0; z < g.H; z++) for (let x = 0; x < g.W; x++) {
      if (used[z][x] || !pred(x, z)) continue;
      let w = 1; while (x + w < g.W && !used[z][x + w] && pred(x + w, z)) w++;
      let h = 1; outer: while (z + h < g.H) { for (let k = 0; k < w; k++) if (used[z + h][x + k] || !pred(x + k, z + h)) break outer; h++; }
      for (let zz = z; zz < z + h; zz++) for (let xx = x; xx < x + w; xx++) used[zz][xx] = true;
      out.push([x, z, w, h]);
    }
    return out;
  }
  buildFloors() {
    const g = this.grid;
    const letters = new Set(); for (let z = 0; z < g.H; z++) for (let x = 0; x < g.W; x++) if (this.cellRoom[z][x] && g.c[z][x] !== '#') letters.add(this.cellRoom[z][x]);
    for (const L of letters) {
      const R = this.room(L), fm = getMat(R.floor || 'concrete'), t = fm.userData.tile;
      for (const [x, z, w, h] of this.rects((xx, zz) => g.c[zz][xx] !== '#' && this.cellRoom[zz][xx] === L)) {
        const geo = new THREE.PlaneGeometry(w, h); geo.rotateX(-Math.PI / 2); geo.translate(x + w / 2, 0, z + h / 2);
        const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / t, -p.getZ(i) / t);
        this.pushStatic(geo, fm);
        if (!R.outdoor) {
          const cg = new THREE.PlaneGeometry(w, h); cg.rotateX(Math.PI / 2); cg.translate(x + w / 2, R.h || this.def.wallH || 3.2, z + h / 2);
          const cm = getMat(R.ceil || 'ceiling'), ct = cm.userData.tile, cp = cg.attributes.position, cu = cg.attributes.uv;
          for (let i = 0; i < cp.count; i++) cu.setXY(i, cp.getX(i) / ct, cp.getZ(i) / ct);
          this.pushStatic(cg, cm);
        }
        // floor collider (for bullets / decals)
        this.physics.add(x, -1, z, x + w, 0, z + h, { walk: false, los: false, mat: R.floor === 'water' ? 'water' : 'hard', floor: true });
      }
    }
    // exterior ground plane under everything
    const geo = new THREE.PlaneGeometry(g.W + 80, g.H + 80); geo.rotateX(-Math.PI / 2); geo.translate(g.W / 2, -0.02, g.H / 2);
    const gm = new THREE.Mesh(geo, simpleMat('#0a0a0a', 1)); gm.receiveShadow = true; G.scene.add(gm);
  }
  roomH(L) { const R = this.room(L); return R.h || this.def.wallH || 3.2; }
  buildWalls() {
    const g = this.grid; const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    // visible faces
    for (let z = 0; z < g.H; z++) for (let x = 0; x < g.W; x++) {
      if (g.c[z][x] !== '#') continue;
      for (const [dx, dz] of dirs) {
        const nx = x + dx, nz = z + dz; const n = g.get(nx, nz); if (n === '#' || !g.in(nx, nz)) continue;
        const L = this.cellRoom[nz][nx]; if (!L) continue; const R = this.room(L);
        const h = this.roomH(L), m = getMat(R.wall || 'plaster'), t = m.userData.tile;
        const geo = new THREE.PlaneGeometry(1, h);
        // orient plane to face neighbor
        let px = x + 0.5 + dx * 0.5, pz = z + 0.5 + dz * 0.5;
        geo.rotateY(dx === 1 ? Math.PI / 2 : dx === -1 ? -Math.PI / 2 : dz === 1 ? 0 : Math.PI);
        geo.translate(px, h / 2, pz);
        const p = geo.attributes.position, uv = geo.attributes.uv;
        for (let i = 0; i < p.count; i++) { const along = dx ? p.getZ(i) : p.getX(i); uv.setXY(i, along / t, m.userData.fit ? p.getY(i) / h : p.getY(i) / t); }
        this.pushStatic(geo, m);
        // baseboard indoors
        if (!R.outdoor && R.baseboard !== false) {
          const bb = new THREE.BoxGeometry(dx ? 0.04 : 1, 0.12, dx ? 1 : 0.04); bb.translate(px + dx * 0.02, 0.06, pz + dz * 0.02); this.pushStatic(bb, simpleMat('#2a2420', 0.7));
          // crown moulding where wall meets ceiling
          const cr = new THREE.BoxGeometry(dx ? 0.06 : 1, 0.09, dx ? 1 : 0.06); cr.translate(px + dx * 0.03, h - 0.045, pz + dz * 0.03); this.pushStatic(cr, simpleMat('#5a564c', 0.8));
        }
        // soft contact shadow (fake ambient occlusion) on the floor along the wall and up its base
        {
          const fl = new THREE.PlaneGeometry(1, 0.55); fl.rotateX(-Math.PI / 2);
          // gradient runs away from the wall: v=1 at the wall
          fl.rotateY(dx === 1 ? Math.PI / 2 : dx === -1 ? -Math.PI / 2 : dz === 1 ? 0 : Math.PI);
          fl.translate(px + dx * 0.275, 0.012, pz + dz * 0.275); this.pushStatic(fl, aoMat());
          const wl = new THREE.PlaneGeometry(1, 0.7); wl.rotateY(dx === 1 ? Math.PI / 2 : dx === -1 ? -Math.PI / 2 : dz === 1 ? 0 : Math.PI);
          const uvw = wl.attributes.uv; for (let i = 0; i < uvw.count; i++) uvw.setY(i, 1 - uvw.getY(i)); // dark at the floor
          wl.translate(px + dx * 0.006, 0.35, pz + dz * 0.006); this.pushStatic(wl, aoMat());
          if (!R.outdoor) { const cl = new THREE.PlaneGeometry(1, 0.5); cl.rotateY(dx === 1 ? Math.PI / 2 : dx === -1 ? -Math.PI / 2 : dz === 1 ? 0 : Math.PI); cl.translate(px + dx * 0.007, h - 0.25, pz + dz * 0.007); this.pushStatic(cl, aoMat(0.35)); }
        }
      }
    }
    // tops of walls next to outdoor rooms
    for (const [x, z, w, h] of this.rects((xx, zz) => g.c[zz][xx] === '#')) {
      let maxH = 0; for (let zz = z - 1; zz <= z + h; zz++) for (let xx = x - 1; xx <= x + w; xx++) { const L = g.in(xx, zz) ? this.cellRoom[zz][xx] : null; if (L && g.c[zz][xx] !== '#') maxH = Math.max(maxH, this.roomH(L)); }
      if (!maxH) maxH = this.def.wallH || 3.2;
      this.physics.add(x, 0, z, x + w, maxH, z + h, { mat: 'hard', wall: true });
      const top = new THREE.PlaneGeometry(w, h); top.rotateX(-Math.PI / 2); top.translate(x + w / 2, maxH, z + h / 2); this.pushStatic(top, simpleMat('#0c0c0e', 1));
    }
  }
  buildWindows() {
    const g = this.grid;
    const glassM = simpleMat('#2a3a44', 0.05, 0.5, { transparent: true, opacity: 0.35 });
    for (let z = 0; z < g.H; z++) for (let x = 0; x < g.W; x++) {
      if (g.c[z][x] !== '=') continue;
      const horiz = g.get(x - 1, z) === '#' || g.get(x + 1, z) === '#' || g.get(x - 1, z) === '=' || g.get(x + 1, z) === '=';
      const L = this.cellRoom[z][x], h = this.roomH(L), wm = getMat(this.room(L).wall || 'concrete');
      const sx = horiz ? 1 : 0.3, sz = horiz ? 0.3 : 1;
      const low = new THREE.BoxGeometry(sx, 0.9, sz); low.translate(x + 0.5, 0.45, z + 0.5); this.pushStatic(low, wm);
      const top = new THREE.BoxGeometry(horiz ? 1 : 0.6, h - DOOR_H, horiz ? 0.6 : 1); top.translate(x + 0.5, DOOR_H + (h - DOOR_H) / 2, z + 0.5); this.pushStatic(top, wm);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(horiz ? 1 : 0.03, DOOR_H - 0.9, horiz ? 0.03 : 1), glassM); gl.position.set(x + 0.5, 0.9 + (DOOR_H - 0.9) / 2, z + 0.5); G.scene.add(gl);
      const col = this.physics.add(x + 0.5 - sx / 2, 0, z + 0.5 - sz / 2, x + 0.5 + sx / 2, h, z + 0.5 + sz / 2, { los: false, bullets: false, mat: 'glass', window: true });
      col.glass = gl;
    }
  }
  buildDoors() {
    const g = this.grid, seen = new Set();
    for (let z = 0; z < g.H; z++) for (let x = 0; x < g.W; x++) {
      const ch = g.c[z][x]; if (!isDoor(ch) || seen.has(z * g.W + x)) continue;
      // contiguous run
      const horiz = g.get(x + 1, z) === ch || (g.get(x - 1, z) === '#' && g.get(x, z - 1) !== '#');
      let len = 0; while (g.get(horiz ? x + len : x, horiz ? z : z + len) === ch) { seen.add((horiz ? z : z + len) * g.W + (horiz ? x + len : x)); len++; }
      const cfg = ch === 'D' ? { breakable: true } : (this.def.doors?.[ch] || {});
      this.makeDoor(x, z, len, horiz, cfg, ch);
    }
  }
  makeDoor(x, z, len, horiz, cfg, ch) {
    const key = `${x},${z}`, st = this.zs.doors[key] || (this.zs.doors[key] = {});
    const cx = horiz ? x + len / 2 : x + 0.5, cz = horiz ? z + 0.5 : z + len / 2;
    const L = this.cellRoom[z][x]; const h = this.roomH(L);
    const wm = getMat(this.room(L).wall || 'plaster');
    // lintel above door
    if (h > DOOR_H) { const lt = new THREE.BoxGeometry(horiz ? len : 1, h - DOOR_H, horiz ? 1 : len); lt.translate(cx, DOOR_H + (h - DOOR_H) / 2, cz); this.pushStatic(lt, wm); }
    const door = { x, z, len, horiz, cfg, key, st, ch, pos: new THREE.Vector3(cx, 1.2, cz), open: !!st.open, broken: !!st.broken, breakable: !!cfg.breakable && !cfg.safe, hp: cfg.heavy ? 400 : 140, angle: 0, bash: 0 };
    door.idx = this.doors.length; this.doors.push(door);
    const isGate = cfg.gate || len > 2;
    const mat = cfg.mat ? simpleMat(cfg.mat, 0.5, 0.4) : cfg.safe ? simpleMat('#3a4a3a', 0.6, 0.3) : isGate ? simpleMat('#4a4e52', 0.5, 0.7) : cfg.metal ? simpleMat('#5a6064', 0.45, 0.6) : simpleMat('#4a3424', 0.7);
    const pivot = new THREE.Group();
    const thick = 0.07;
    if (horiz) pivot.position.set(x, 0, z + 0.5); else pivot.position.set(x + 0.5, 0, z);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(horiz ? len : thick, DOOR_H - 0.02, horiz ? thick : len), mat);
    panel.position.set(horiz ? len / 2 : 0, DOOR_H / 2, horiz ? 0 : len / 2); panel.castShadow = panel.receiveShadow = true; pivot.add(panel);
    // handle + window detail
    const hm = simpleMat('#a09a80', 0.3, 0.9);
    if (!isGate) { for (const s of [-1, 1]) { const hd = new THREE.Mesh(new THREE.BoxGeometry(horiz ? 0.12 : 0.05, 0.03, horiz ? 0.05 : 0.12), hm); hd.position.set(horiz ? len - 0.15 : s * 0.05, 1.0, horiz ? s * 0.05 : len - 0.15); pivot.add(hd); } }
    else { for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(horiz ? len : thick + 0.02, 0.04, horiz ? thick + 0.02 : len), simpleMat('#2a2c2e', 0.5, 0.6)); r.position.set(horiz ? len / 2 : 0, 0.2 + i * 0.38, horiz ? 0 : len / 2); pivot.add(r); } }
    if (cfg.sign) { const s = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(len, 1.2) * 0.8, 0.22), new THREE.MeshStandardMaterial({ map: signTex(cfg.sign, { w: 512, h: 128, bg: cfg.safe ? '#1a3a1a' : '#202428', fg: '#d8d8c8', font: 'bold 54px Arial' }) })); s.position.set(horiz ? len / 2 : 0.05, 1.7, horiz ? 0.05 : len / 2); if (!horiz) s.rotation.y = Math.PI / 2; pivot.add(s); const s2 = s.clone(); s2.position.set(horiz ? len / 2 : -0.05, 1.7, horiz ? -0.05 : len / 2); s2.rotation.y += Math.PI; pivot.add(s2); }
    G.scene.add(pivot); door.pivot = pivot; door.panel = panel; door.isGate = isGate;
    door.col = this.physics.add(horiz ? x : x + 0.42, 0, horiz ? z + 0.42 : z, horiz ? x + len : x + 0.58, DOOR_H, horiz ? z + 0.58 : z + len, { doorRef: door.idx, mat: isGate || cfg.metal ? 'metal' : 'wood', door });
    if (door.broken) this.breakDoorVisual(door, true);
    else if (door.open) { door.col.enabled = false; door.angle = door.target = isGate ? 1 : 1.5; this.applyDoorPose(door); }
    // interaction
    this.interacts.push({ door, pos: door.pos, r: Math.max(1.6, len * 0.75), label: () => this.doorLabel(door), fn: () => this.useDoor(door) });
  }
  doorLabel(d) {
    if (d.broken) return null; const c = d.cfg;
    if (c.transition) return c.label || 'Go through';
    if (d.open) return c.noClose ? null : 'Close door';
    return c.label || 'Open door';
  }
  applyDoorPose(d) {
    if (d.isGate) { d.pivot.position.y = d.angle * 2.25; }
    else d.pivot.rotation.y = d.angle * (d.swing || 1);
  }
  async useDoor(d) {
    const c = d.cfg, st = d.st, A = G.audio;
    if (d.open) { if (c.noClose) return; if (!G.player.clearOf(d)) return; d.open = st.open = false; d.target = 0; d.col.enabled = true; A.door(d.pos, d.isGate ? 'metal' : 'close'); return; }
    if (!st.unlocked) {
      if (c.needFlag && !this.flag(c.needFlag)) { A.door(d.pos, 'locked'); G.ui.msg(c.needMsg || 'It won\'t open.'); return; }
      if (c.lock) {
        if (G.inv.has(c.lock)) { st.unlocked = true; A.door(d.pos, 'unlock'); G.ui.msg(`Used ${ITEMS[c.lock].name}.`); if (c.consume) G.inv.remove(c.lock, 1); if (c.onUnlock) c.onUnlock(this); }
        else { A.door(d.pos, 'locked'); G.ui.msg(c.lockMsg || `Locked. Requires: ${ITEMS[c.lock].name}.`); return; }
      }
      if (c.code) {
        const ok = await G.ui.codeLock(c.codeType || 'keypad', c.code, c.codeHint || '');
        if (!ok) return; st.unlocked = true; A.door(d.pos, 'unlock'); if (c.onUnlock) c.onUnlock(this);
      }
      if (c.locked) { A.door(d.pos, 'locked'); G.ui.msg(c.lockMsg || 'It\'s locked.'); return; }
      if (c.oneWaySide && !this.onSide(d, c.oneWaySide)) { A.door(d.pos, 'locked'); G.ui.msg(c.oneWayMsg || 'Locked from the other side.'); return; }
      st.unlocked = true;
    }
    if (c.transition) { if (c.before && c.before(this) === false) return; G.game.transition(c.transition.zone, c.transition.spawn, c.transition.label); return; }
    // open away from player
    const p = G.player.pos;
    d.swing = d.horiz ? (p.z < d.z + 0.5 ? -1 : 1) : (p.x < d.x + 0.5 ? 1 : -1);
    d.open = st.open = true; d.target = d.isGate ? 1 : 1.5; d.col.enabled = false;
    A.door(d.pos, d.isGate ? 'metal' : 'open');
    if (c.onOpen) c.onOpen(this, d);
  }
  onSide(d, side) { const p = G.player.pos; return side === 'n' ? p.z < d.z : side === 's' ? p.z > d.z + 1 : side === 'w' ? p.x < d.x : p.x > d.x + 1; }
  breakDoorVisual(d, instant) {
    d.broken = d.st.broken = true; d.col.enabled = false; d.open = true;
    d.pivot.rotation.set(0, 0, 0); d.pivot.position.y = 0.04;
    d.panel.rotation.set(d.horiz ? Math.PI / 2 : 0, 0, d.horiz ? 0 : Math.PI / 2);
    d.panel.position.y = 0.04; d.panel.position.x += d.horiz ? 0 : (Math.random() < 0.5 ? -1 : 1) * 1.1; d.panel.position.z += d.horiz ? (Math.random() < 0.5 ? -1 : 1) * 1.1 : 0;
    if (!instant) { G.audio.door(d.pos, 'break'); G.effects.smoke(new THREE.Vector3(d.pos.x, 1, d.pos.z), 6, 0.6, 0.3); G.effects.sparks(d.pos, new THREE.Vector3(0, 1, 0), 10); }
  }
  bashDoor(d, dmg) {
    if (d.broken || d.open) return true;
    d.hp -= dmg; d.bash = 0.25; G.audio.door(d.pos, 'bang');
    if (d.hp <= 0) { this.breakDoorVisual(d); return true; }
    return false;
  }

  // ---------- props/decals/signs/lights ----------
  addProp(name, x, z, rotDeg = 0, opts = {}) {
    const p = makeProp(name, opts); const g = p.g; g.position.set(x, opts.y || 0, z); g.rotation.y = rotDeg * Math.PI / 180; g.updateMatrixWorld(true);
    // colliders: AABB of rotated boxes
    for (const c of p.col) {
      const pts = [[c[0], c[2]], [c[3], c[2]], [c[0], c[5]], [c[3], c[5]]].map(([px, pz]) => new THREE.Vector3(px, 0, pz).applyEuler(g.rotation).add(g.position));
      const xs = pts.map(v => v.x), zs = pts.map(v => v.z);
      this.physics.add(Math.min(...xs), c[1] + (opts.y || 0), Math.min(...zs), Math.max(...xs), c[4] + (opts.y || 0), Math.max(...zs), { los: !p.seeThrough && c[4] > 1.2, bullets: !p.seeThrough, mat: opts.mat || (name === 'car' || name === 'bus' ? 'metal' : 'hard'), prop: name });
    }
    if (opts.dynamic) { G.scene.add(g); this.dyn.push(g); return g; }
    g.traverse(o => { if (o.isMesh) { const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); this.pushStatic(geo, o.material); } });
    return g;
  }
  addDecal(d) {
    // [kind, x, z, size, {y, wall:'n'|'s'|'e'|'w', variant}]
    const [kind, x, z, size = 1, o = {}] = d;
    let n = new THREE.Vector3(0, 1, 0), y = o.y ?? 0.011;
    if (o.wall) n = new THREE.Vector3(o.wall === 'e' ? -1 : o.wall === 'w' ? 1 : 0, 0, o.wall === 's' ? -1 : o.wall === 'n' ? 1 : 0);
    G.effects.decal(kind, new THREE.Vector3(x, y, z), n, size, o.variant ?? Math.floor(Math.random() * 3), !o.wall);
    // keep level decals permanent
    G.effects.decals.pop();
  }
  addSign(s) {
    const [text, x, y, z, rotDeg, opts = {}] = s;
    const t = signTex(text, opts);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(opts.sw || 2, opts.sh || 0.5), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: opts.glow ? 0xffffff : 0, emissiveMap: opts.glow ? t : null, emissiveIntensity: opts.glow || 0, transparent: !!opts.transparent }));
    m.position.set(x, y, z); m.rotation.y = rotDeg * Math.PI / 180; G.scene.add(m);
  }
  addLight(x, z, color = 0xffe0b0, intensity = 6, dist = 9, o = {}) {
    const y = o.y ?? ((this.room(this.roomAt(x, z)).h || this.def.wallH || 3.2) - 0.15);
    const def = { pos: new THREE.Vector3(x, y, z), color: new THREE.Color(color), intensity: intensity * LIGHT_MUL, dist, flicker: o.flicker || 0, flash: o.flash, fire: o.fire, phase: rand(0, 100), cur: intensity, on: o.on ?? true, flag: o.flag, fixture: null, alt: o.alt ? new THREE.Color(o.alt) : null };
    if (o.fixture !== false && !o.fire) {
      const fm = new THREE.Mesh(o.lamp ? new THREE.SphereGeometry(0.12, 10, 8) : new THREE.BoxGeometry(0.9, 0.05, 0.25), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: def.color, emissiveIntensity: 1.5 }));
      fm.position.copy(def.pos); fm.position.y += o.lamp ? 0 : 0.1; G.scene.add(fm); def.fixture = fm;
    }
    // glow sprite (fake volumetric)
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: decalTex('flare'), color: def.color, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.position.copy(def.pos); sp.scale.setScalar(o.glow ?? 1.4); G.scene.add(sp); def.sprite = sp;
    this.lightDefs.push(def); return def;
  }
  updateLights(dt, force) {
    const t = G.time, pp = G.player.pos;
    for (const d of this.lightDefs) {
      let on = d.on && (!d.flag || this.flag(d.flag));
      let k = on ? 1 : 0;
      if (on && d.flicker) { const n = Math.sin(t * 13 + d.phase) * Math.sin(t * 7.3 + d.phase * 2) + Math.sin(t * 2.1 + d.phase); if (n > 1.6 - d.flicker) k = 0.08; else if (Math.random() < d.flicker * 0.02) k = 0.3; }
      if (on && d.fire) k = 0.75 + Math.sin(t * 17 + d.phase) * 0.12 + Math.sin(t * 31 + d.phase) * 0.1 + Math.random() * 0.06;
      if (on && d.flash) k = (Math.sin(t * d.flash * 6.28 + d.phase) > 0 ? 1 : 0.05);
      d.k = k;
      if (d.alt && on) { const a = Math.sin(t * 6 + d.phase) > 0; d.curColor = a ? d.color : d.alt; } else d.curColor = d.color;
      if (d.fixture) { d.fixture.material.emissiveIntensity = 1.5 * k; d.fixture.material.emissive.copy(d.curColor); }
      d.sprite.material.opacity = 0.35 * k; d.sprite.material.color.copy(d.curColor);
      d.score = (d.intensity * (k + 0.2)) / (1 + d.pos.distanceToSquared(pp) * 0.08);
    }
    this.lightTimer -= dt;
    if (this.lightTimer <= 0 || force) {
      this.lightTimer = 0.3;
      const sorted = [...this.lightDefs].sort((a, b) => b.score - a.score);
      for (let i = 0; i < LIGHT_POOL; i++) { const L = this.lightPool[i], d = sorted[i]; if (L.userData.def !== d) { L.userData.def = d; L.userData.cur = force ? 1 : 0; } }
    }
    for (const L of this.lightPool) {
      const d = L.userData.def; if (!d) { L.intensity = 0; continue; }
      L.userData.cur = Math.min(1, L.userData.cur + dt * 3);
      L.position.copy(d.pos); L.color.copy(d.curColor); L.distance = d.dist; L.intensity = d.intensity * d.k * L.userData.cur;
    }
  }

  // ---------- floor clutter (visual only) ----------
  // Breaks up flat floors: papers, cans, bottles, rubble, leaves outdoors. Seeded per zone, instanced.
  scatterClutter(def) {
    if (def.clutter === false || (G.settings.effects ?? 2) === 0 && false) return;
    let seed = 7; for (const ch of def.id) seed = (seed * 33 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const K = clutterKit(), g = this.grid, place = {};
    const add = (k, x, z) => (place[k] = place[k] || []).push([x, z, rnd() * 6.283, 0.75 + rnd() * 0.5]);
    for (let z = 1; z < g.H - 1; z++) for (let x = 1; x < g.W - 1; x++) {
      const r = g.c[z][x]; if (!isRoom(r)) continue; const R = def.rooms[r] || {};
      if (R.noClutter) continue;
      let doorNear = false; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const n = g.c[z + dz][x + dx]; if (n !== r && n !== '#') doorNear = true; }
      if (doorNear) continue;
      const wallNear = g.c[z][x - 1] === '#' || g.c[z][x + 1] === '#' || g.c[z - 1][x] === '#' || g.c[z + 1][x] === '#';
      const dens = (R.outdoor ? 0.5 : 0.32) * (wallNear ? 1.7 : 1) * (R.safe ? 0.4 : 1);
      let n = Math.floor(dens + rnd());
      while (n-- > 0) {
        const px = x + 0.1 + rnd() * 0.8, pz = z + 0.1 + rnd() * 0.8;
        if (!this.physics.free(px, pz, 0.12)) continue;
        const roll = rnd();
        const k = R.outdoor ? (roll < 0.3 ? 'leaf' : roll < 0.45 ? 'news' : roll < 0.6 ? 'stone' : roll < 0.72 ? 'can' : roll < 0.8 ? 'crushed' : roll < 0.88 ? 'bottle' : roll < 0.94 ? 'cardboard' : 'shard')
          : (roll < 0.38 ? 'paper' : roll < 0.48 ? 'news' : roll < 0.58 ? 'stone' : roll < 0.67 ? 'can' : roll < 0.74 ? 'crushed' : roll < 0.81 ? 'bottle' : roll < 0.9 ? 'shard' : 'cardboard');
        add(k, px, pz);
        if (k === 'leaf' || k === 'paper' || k === 'stone') for (let j = 0; j < 2; j++) add(k, px + (rnd() - 0.5) * 0.5, pz + (rnd() - 0.5) * 0.5); // small drifts
      }
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    for (const [k, list] of Object.entries(place)) {
      const [geo, mat] = K[k], im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, z, r, s2], i) => { e.set(0, r, 0); q.setFromEuler(e); sc.setScalar(s2); ps.set(x, 0, z); m4.compose(ps, q, sc); im.setMatrixAt(i, m4); });
      im.receiveShadow = true; im.castShadow = k === 'stone' || k === 'bottle' || k === 'can'; im.frustumCulled = false; G.scene.add(im);
    }
  }

  // ---------- scattered supplies ----------
  // Extra first-aid and ammo spread through every room. Seeded by zone id so the
  // same spots are used every time the zone loads (picked-up ones stay gone via zs.picked).
  scatterLoot(def) {
    if (def.loot === false) return;
    const ZONE_ORDER = ['streets', 'apartments', 'police', 'hospital', 'tunnels', 'lab', 'core', 'escape'];
    const stage = Math.max(0, ZONE_ORDER.indexOf(def.id));
    let seed = 0; for (const ch of def.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = tbl => { let tot = 0; for (const e of tbl) tot += e[1]; let r = rnd() * tot; for (const e of tbl) { r -= e[1]; if (r <= 0) return e; } return tbl[0]; };
    const M = G.save.diffMul || {}, D = G.save.difficulty;
    // ammo available for weapons the player can have by this point in the story
    const ammo = [['ammo_hg', 10, 8, 12]];
    if (stage >= 2) ammo.push(['ammo_sg', 5, 3, 5]);
    if (stage >= 2) ammo.push(['ammo_rv', 1.5, 2, 3]);
    if (stage >= 4) ammo.push(['ammo_smg', 5, 20, 30]);
    if (stage >= 1) ammo.push(['gunpowder', 2, 1, 2]);
    const heal = [['bandage', 10, 1, 1], ['spray', 3, 1, 1], ['medkit', 2, 1, 1]];
    if (D === 'hard' || D === 'hardcore') heal[1][1] = 1.2;
    const g = this.grid, cells = {};
    for (let z = 1; z < g.H - 1; z++) for (let x = 1; x < g.W - 1; x++) {
      const r = g.c[z][x]; if (!isRoom(r)) continue;
      // keep clear of doorways, windows and walls
      let ok = true; for (let dz = -1; dz <= 1 && ok; dz++) for (let dx = -1; dx <= 1; dx++) { const n = g.c[z + dz][x + dx]; if (n !== r) { ok = false; break; } }
      if (ok) (cells[r] = cells[r] || []).push([x, z]);
    }
    // avoid static content only (not runtime state) so positions never shift between loads
    const V = (x, z) => new THREE.Vector3(x, 0, z);
    const taken = [...(def.items || []).map(i => V(i[1], i[2])), ...(def.docs || []).map(d => V(d[1], d[2])), ...(def.saves || []).map(d => V(d[0], d[1])), ...(def.boxes || []).map(d => V(d[0], d[1])),
      ...(def.hides || []).map(d => V(d[0], d[1])), ...(def.interacts || []).map(i => V(i.x, i.z)), ...Object.values(def.spawns || {}).map(s => V(s.x, s.z))];
    const clear = (x, z) => this.physics.free(x, z, 0.45) && this.nav.walkable(x, z) && taken.every(p => (p.x - x) ** 2 + (p.z - z) ** 2 > 2.2);
    let n = 0;
    for (const r of Object.keys(cells).sort()) {
      const R = def.rooms[r] || {}; if (R.noLoot) continue;
      const list = cells[r], area = list.length;
      // roughly one cache per 22 open cells, at least one per room
      let want = R.safe ? 1 : clamp(Math.round(area / 22), 1, 5);
      want = Math.max(1, Math.round(want * (D === 'easy' ? 1.25 : D === 'hard' ? 0.8 : D === 'hardcore' ? 0.6 : 1)));
      for (let k = 0, tries = 0; k < want && tries < 40; tries++) {
        const [cx, cz] = list[Math.floor(rnd() * list.length)];
        const x = cx + 0.25 + rnd() * 0.5, z = cz + 0.25 + rnd() * 0.5;
        const isHeal = rnd() < (R.safe ? 0.6 : 0.42);
        const [id, , lo, hi] = pick(isHeal ? heal : ammo);
        const uid = `s${def.id}${n++}`; k++;
        if (!clear(x, z)) { k--; n--; continue; }
        let q = lo + Math.floor(rnd() * (hi - lo + 1));
        if (ITEMS[id].type === 'ammo' || id === 'gunpowder') q = Math.max(1, Math.round(q * (M.ammo || 1)));
        // healing scarcity on harder difficulties: skip some heals (deterministically)
        if (isHeal && rnd() > Math.min(1, M.heal || 1)) continue;
        taken.push(new THREE.Vector3(x, 0, z));
        this.addItem(id, x, z, q, { id: uid });
      }
    }
  }

  // ---------- items ----------
  addItem(id, x, z, qty = 1, o = {}) {
    if (o.id && this.zs.picked.includes(o.id)) return null;
    if (o.flag && !this.flag(o.flag)) { /* conditional items spawn later */ }
    const m = makeItemMesh(id); m.position.set(x, (o.y ?? 0) + 0.02, z); m.rotation.y = rand(0, 6.28);
    const big = ['shotgun', 'rifle', 'cutters'].includes(id); if (!big) m.scale.setScalar(1.4);
    G.scene.add(m);
    const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: decalTex('flare'), color: ITEMS[id].type === 'key' ? 0x80c0ff : 0xfff0c0, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    glint.position.set(x, (o.y ?? 0) + 0.15, z); glint.scale.setScalar(0.25); G.scene.add(glint);
    const it = { id, qty, mesh: m, glint, uid: o.id, pos: new THREE.Vector3(x, (o.y ?? 0) + 0.3, z), hidden: !!o.hidden, onPick: o.onPick };
    this.items.push(it);
    this.interacts.push({ item: it, pos: it.pos, r: 1.4, label: () => `Pick up ${ITEMS[id].name}${qty > 1 ? ' (' + qty + ')' : ''}`, fn: () => this.pickup(it) });
    return it;
  }
  pickup(it) {
    const def = ITEMS[it.id];
    if (def.type === 'collectible') { G.save.tags = (G.save.tags || 0) + 1; G.ui.msg(`Survivor Tag found (${G.save.tags}/12)`); }
    else if (def.type === 'pouch' && false) {}
    else {
      const left = G.inv.add(it.id, it.qty);
      if (left === it.qty) { G.ui.msg('Inventory full. Store items in an item box or discard something.'); G.audio.ui('error'); return; }
      if (left > 0) { it.qty = left; G.ui.msg(`Picked up ${def.name}. (${left} left behind — inventory full)`); G.audio.ui('pickup'); return; }
    }
    G.audio.ui(def.type === 'key' ? 'key' : 'pickup');
    if (def.type !== 'collectible') G.ui.pickupBanner(it.id, it.qty);
    this.removeItem(it);
    if (it.uid) this.zs.picked.push(it.uid);
    if (it.onPick) it.onPick(this);
  }
  addDoc(doc, x, z, y = 0) {
    if (G.save.files.includes(doc)) return;
    const m = makeItemMesh('doc'); m.position.set(x, y + 0.01, z); m.rotation.y = rand(0, 6); m.scale.setScalar(1.6); G.scene.add(m);
    const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: decalTex('flare'), color: 0xc0e0ff, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })); glint.position.set(x, y + 0.12, z); glint.scale.setScalar(0.22); G.scene.add(glint);
    const it = { id: 'doc', mesh: m, glint, pos: new THREE.Vector3(x, y + 0.3, z), doc };
    this.items.push(it);
    this.interacts.push({ item: it, pos: it.pos, r: 1.5, label: () => 'Read: ' + G.story.DOCS[doc].title, fn: () => { this.removeItem(it); G.game.readDoc(doc, true); } });
  }
  removeItem(it) {
    G.scene.remove(it.mesh); G.scene.remove(it.glint);
    this.items.splice(this.items.indexOf(it), 1);
    const k = this.interacts.findIndex(i => i.item === it); if (k >= 0) this.interacts.splice(k, 1);
  }
  dropItem(id, qty) { const p = G.player.pos, f = G.player.forward(); this.addItem(id, p.x + f.x * 0.6, p.z + f.z * 0.6, qty); }

  // ---------- zombies ----------
  spawnZombie(type, x, z, o = {}) {
    if (o.id && this.zs.dead.includes(o.id)) return null;
    if (o.flag && !this.flag(o.flag)) return null;
    if (o.notFlag && this.flag(o.notFlag)) return null;
    const zb = type === 'collector' ? new G.Collector(x, z, o) : new Zombie(type, x, z, o); this.zombies.push(zb); G.scene.add(zb.root); return zb;
  }
  // spawn somewhere not visible to the player, near a candidate point list
  spawnHidden(type, cands, o = {}) {
    const p = G.player.pos;
    const ok = cands.filter(c => Math.hypot(c[0] - p.x, c[1] - p.z) > 7 && !this.losPoint({ x: p.x, y: 1.6, z: p.z }, { x: c[0], y: 1.4, z: c[1] }));
    const c = (ok.length ? ok : cands.filter(c => Math.hypot(c[0] - p.x, c[1] - p.z) > 9))[Math.floor(Math.random() * (ok.length || 1))];
    if (!c) return null; return this.spawnZombie(type, c[0], c[1], o);
  }
  zombieDied(zb) { if (zb.uid && !zb.uid.startsWith('tmp')) this.zs.dead.push(zb.uid); G.save.stats.kills++; }

  noise(pos, radius, kind = 'gun') {
    for (const z of this.zombies) if (!z.dead && z.pos.distanceTo(pos) < radius) z.hear(pos, kind);
  }
  losPoint(a, b) { return this.physics.los(a, b); }

  // ---------- interaction ----------
  findInteract() {
    const p = G.player.pos, f = G.player.camForward(); let best = null, bs = 1e9;
    for (const it of this.interacts) {
      if (it.cond && !it.cond(this)) continue;
      const dx = it.pos.x - p.x, dz = it.pos.z - p.z, d = Math.hypot(dx, dz); const r = (it.r || 1.5) * (G.settings.interactAssist ? 1.3 : 1);
      if (d > r) continue;
      const facing = d < 0.6 ? 1 : (dx * f.x + dz * f.z) / d; if (facing < 0.1) continue;
      const lab = typeof it.label === 'function' ? it.label(this) : it.label; if (!lab) continue;
      const s = d - facing * 0.8; if (s < bs) { bs = s; best = { it, label: lab }; }
    }
    return best;
  }
  addInteract(o) { const it = { ...o, pos: new THREE.Vector3(o.x, o.y ?? 1, o.z) }; this.interacts.push(it); return it; }
  removeInteract(id) { const k = this.interacts.findIndex(i => i.id === id); if (k >= 0) this.interacts.splice(k, 1); }

  after(sec, fn) { this.timers.push({ t: sec, fn }); }

  // ---------- update ----------
  update(dt) {
    const p = G.player.pos;
    // doors animate
    for (const d of this.doors) {
      if (d.broken) continue;
      const tgt = d.open ? (d.isGate ? 1 : 1.5) : 0;
      d.angle = damp(d.angle, tgt, 7, dt); if (d.bash > 0) { d.bash -= dt; d.pivot.position.x += (Math.random() - 0.5) * 0.02; d.pivot.position.z += (Math.random() - 0.5) * 0.02; }
      else { if (d.horiz) { d.pivot.position.x = d.x; d.pivot.position.z = d.z + 0.5; } else { d.pivot.position.x = d.x + 0.5; d.pivot.position.z = d.z; } }
      this.applyDoorPose(d);
    }
    // items glint
    for (const it of this.items) { it.glint.material.opacity = 0.35 + Math.sin(G.time * 4 + it.pos.x) * 0.3; }
    // timers
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); t.fn(this); } }
    // triggers
    for (const t of this.triggers) {
      if (t.done || (t.flag && this.flag(t.flag)) || (t.cond && !t.cond(this))) continue;
      if (p.x >= t.x0 && p.x <= t.x1 && p.z >= t.z0 && p.z <= t.z1) { if (t.once !== false) t.done = true; if (t.setFlag) this.flag(t.setFlag, true); t.fn(this); }
    }
    // room tracking
    const r = this.roomAt(p.x, p.z);
    if (r && r !== this.curRoom) {
      this.curRoom = r; this.visited[r] = true; const R = this.room(r);
      G.effects.setRain(!!this.def.rain && !!R.outdoor);
      G.audio.setEnvironment(!!R.outdoor, !!this.def.rain, R.hum ?? this.def.hum ?? 0.03);
      if (!this.boss) G.audio.setMusic(R.safe ? 'safe' : 'ambient');
      if (R.name) G.ui.roomName(R.name);
    }
    this.updateLights(dt);
    // zombies
    for (const z of this.zombies) z.update(dt);
    for (let i = this.zombies.length - 1; i >= 0; i--) { const z = this.zombies[i]; if (z.remove) { G.scene.remove(z.root); this.zombies.splice(i, 1); } }
    // zombie separation
    const Z = this.zombies;
    for (let i = 0; i < Z.length; i++) for (let j = i + 1; j < Z.length; j++) {
      const a = Z[i], b = Z[j]; if (a.dead || b.dead) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), m = a.radius + b.radius;
      if (d < m && d > 1e-4) { const push = (m - d) / 2; a.pos.x -= dx / d * push; a.pos.z -= dz / d * push; b.pos.x += dx / d * push; b.pos.z += dz / d * push; }
    }
    if (this.boss) this.boss.update(dt);
    // fires (molotov)
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i]; f.t -= dt; if (f.t <= 0) { this.fires.splice(i, 1); continue; }
      if (Math.random() < 0.8) G.effects.fire({ x: f.x + rand(-f.r, f.r) * 0.7, y: 0.05, z: f.z + rand(-f.r, f.r) * 0.7 }, 2, 1);
      if (Math.random() < 0.1) G.effects.smoke({ x: f.x, y: 1, z: f.z }, 1, 1);
      f.tick -= dt; if (f.tick <= 0) { f.tick = 0.25;
        for (const z of this.zombies) if (!z.dead && Math.hypot(z.pos.x - f.x, z.pos.z - f.z) < f.r) z.damage(f.dps * 0.25, 'fire', null, null);
        if (this.boss) this.boss.areaDamage && this.boss.areaDamage(new THREE.Vector3(f.x, 0, f.z), f.r, f.dps * 0.25, 'fire');
        if (Math.hypot(p.x - f.x, p.z - f.z) < f.r * 0.8) G.player.hurt(4, null, 'fire');
      }
    }
    if (this.fireLight) { this.fireLight.on = this.fires.length > 0; if (this.fires.length) this.fireLight.pos.set(this.fires[0].x, 0.8, this.fires[0].z); }
    if (this.def.update) this.def.update(this, dt);
  }
}
