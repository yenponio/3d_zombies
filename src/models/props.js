// Prop library. Each factory returns { g: Group, col: [[minX,minY,minZ,maxX,maxY,maxZ], ...] } in local space (+Z forward).
import * as THREE from 'three';
import { simpleMat, getMat, signTex } from '../core/textures.js';
import { rand, pick } from '../globals.js';
import { roundBox } from './anatomy.js';

const M = {
  steel: () => simpleMat('#6a6e72', 0.45, 0.7), dark: () => simpleMat('#1c1c1e', 0.6, 0.3), black: () => simpleMat('#0e0e0e', 0.5),
  glass: () => simpleMat('#223038', 0.05, 0.6, { transparent: true, opacity: 0.45 }), tire: () => simpleMat('#151515', 0.9),
  wood: () => getMat('wood'), oak: () => simpleMat('#4a3220', 0.75), white: () => simpleMat('#c8c8c0', 0.6), beige: () => simpleMat('#a89f88', 0.8),
  green: () => simpleMat('#3a4a3a', 0.8), cloth: () => simpleMat('#5a5a6a', 1), red: () => simpleMat('#6a1a16', 0.6), rust: () => getMat('rust'),
  chrome: () => simpleMat('#9aa0a6', 0.25, 0.9), light: () => simpleMat('#fff4d0', 0.3, 0, { emissive: 0xfff0c0, emissiveIntensity: 2 }),
  redLight: () => simpleMat('#ff3020', 0.3, 0, { emissive: 0xff2010, emissiveIntensity: 2 }), blueLight: () => simpleMat('#2040ff', 0.3, 0, { emissive: 0x1030ff, emissiveIntensity: 2 }),
  screen: () => simpleMat('#183020', 0.2, 0, { emissive: 0x2a6a40, emissiveIntensity: 0.8 }), paper: () => simpleMat('#d8d0b8', 0.9),
  blood: () => simpleMat('#3a0404', 0.3), orange: () => simpleMat('#c05a10', 0.6), yellow: () => simpleMat('#b09020', 0.6), olive: () => simpleMat('#3c4230', 0.9),
  goo: () => simpleMat('#5a2030', 0.35, 0, { emissive: 0x200008 }), specimen: () => simpleMat('#2a8a7a', 0.1, 0, { transparent: true, opacity: 0.35, emissive: 0x0a3a30 }),
};
// Bevelled box: real objects never have perfectly sharp edges, and the rounded edge catches light.
function bevelGeo(w, h, d, r) {
  const k = (v) => Math.round(v * 1000) / 1000;
  const rr = r ?? Math.min(0.03, Math.min(w, h, d) * 0.2);
  return rr < 0.004 ? new THREE.BoxGeometry(w, h, d) : roundBox(k(w), k(h), k(d), k(rr), w * h * d > 2 ? 3 : 2);
}
function box(g, w, h, d, mat, x = 0, y = 0, z = 0, ry = 0, r) {
  const m = new THREE.Mesh(bevelGeo(w, h, d, r), typeof mat === 'function' ? mat() : mat);
  m.position.set(x, y + h / 2, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
}
function cyl(g, rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 14, rx = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof mat === 'function' ? mat() : mat);
  m.position.set(x, y, z); m.rotation.x = rx; m.rotation.z = rz; m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
}
function sphere(g, r, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), typeof mat === 'function' ? mat() : mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m;
}
const C = (w, h, d, x = 0, z = 0, y = 0) => [x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2];

const CAR_COLORS = ['#3a4450', '#5a2020', '#2a3a2a', '#6a6a6a', '#1a1a1a', '#4a3a20', '#20304a'];
export const PROPS = {
  car(o = {}) {
    const g = new THREE.Group(); const paint = simpleMat(o.color || pick(CAR_COLORS), 0.35, 0.5);
    const wrecked = o.wrecked ?? Math.random() < 0.5;
    box(g, 1.8, 0.6, 4.3, paint, 0, 0.35, 0, 0, 0.16);
    const cab = box(g, 1.6, 0.55, 2.1, paint, 0, 0.95, -0.2, 0, 0.18);
    box(g, 1.62, 0.45, 1.6, M.glass, 0, 1.0, -0.2, 0, 0.14); // windows band
    box(g, 1.5, 0.05, 1.9, paint, 0, 1.5, -0.2, 0, 0.02);
    for (const [x, z] of [[-0.85, 1.35], [0.85, 1.35], [-0.85, -1.35], [0.85, -1.35]]) cyl(g, 0.34, 0.34, 0.24, M.tire, x, 0.34, z, 14, 0, Math.PI / 2);
    box(g, 1.7, 0.18, 0.08, M.chrome, 0, 0.35, 2.17); box(g, 1.7, 0.18, 0.08, M.chrome, 0, 0.35, -2.17);
    box(g, 0.35, 0.14, 0.04, o.lights ? M.light : M.white, -0.6, 0.62, 2.16); box(g, 0.35, 0.14, 0.04, o.lights ? M.light : M.white, 0.6, 0.62, 2.16);
    box(g, 0.35, 0.12, 0.04, M.redLight, -0.6, 0.62, -2.16); box(g, 0.35, 0.12, 0.04, M.redLight, 0.6, 0.62, -2.16);
    if (wrecked) { cab.rotation.z = 0.04; box(g, 1.0, 0.1, 0.8, M.rust, 0.2, 0.95, 1.4, 0.3); }
    if (o.police) { box(g, 1.2, 0.12, 0.25, M.dark, 0, 1.55, -0.2); box(g, 0.45, 0.1, 0.2, M.redLight, -0.3, 1.62, -0.2); box(g, 0.45, 0.1, 0.2, M.blueLight, 0.3, 1.62, -0.2); box(g, 1.82, 0.25, 1.4, M.white, 0, 0.55, -0.4); }
    return { g, col: [C(1.9, 1.5, 4.4)] };
  },
  ambulance() {
    const g = new THREE.Group(); const w = simpleMat('#d8d4c8', 0.5, 0.2), r = simpleMat('#a01818', 0.5);
    box(g, 2.2, 2.2, 3.6, w, 0, 0.45, -0.9); box(g, 2.1, 1.2, 1.8, w, 0, 0.45, 1.8); box(g, 2.0, 0.6, 0.05, M.glass, 0, 1.15, 2.71);
    box(g, 2.22, 0.3, 3.62, r, 0, 1.3, -0.9);
    for (const [x, z] of [[-1, 1.8], [1, 1.8], [-1, -1.8], [1, -1.8]]) cyl(g, 0.4, 0.4, 0.3, M.tire, x, 0.4, z, 14, 0, Math.PI / 2);
    box(g, 0.4, 0.15, 0.3, M.redLight, -0.6, 2.65, 0.8); box(g, 0.4, 0.15, 0.3, M.redLight, 0.6, 2.65, 0.8);
    return { g, col: [C(2.3, 2.7, 5.6, 0, 0.0)] };
  },
  bus(o = {}) {
    const g = new THREE.Group(); const p = simpleMat(o.burnt ? '#1e1a16' : '#b08a20', 0.7, 0.3);
    box(g, 2.6, 2.6, 11, p, 0, 0.4, 0); box(g, 2.62, 0.8, 10.6, M.glass, 0, 1.7, 0); box(g, 2.5, 0.1, 10.8, p, 0, 3.0, 0);
    for (const z of [-3.8, 3.8]) for (const x of [-1.2, 1.2]) cyl(g, 0.5, 0.5, 0.35, M.tire, x, 0.5, z, 14, 0, Math.PI / 2);
    return { g, col: [C(2.7, 3.1, 11.2)] };
  },
  desk(o = {}) {
    const g = new THREE.Group(); const w = o.metal ? M.steel() : M.oak();
    box(g, 1.6, 0.05, 0.8, w, 0, 0.74, 0); box(g, 0.05, 0.74, 0.75, w, -0.77, 0, 0); box(g, 0.45, 0.74, 0.75, w, 0.55, 0, 0); box(g, 1.5, 0.5, 0.04, w, 0, 0.24, -0.37);
    if (o.pc !== false) { box(g, 0.5, 0.35, 0.05, M.dark, -0.2, 0.85, -0.2); box(g, 0.46, 0.3, 0.01, Math.random() < 0.3 ? M.screen : M.black, -0.2, 0.875, -0.17); box(g, 0.45, 0.02, 0.15, M.dark, -0.2, 0.79, 0.1); }
    for (let i = 0; i < 3; i++) box(g, 0.22, 0.005, 0.3, M.paper, rand(0, 0.5), 0.79 + i * 0.005, rand(-0.1, 0.2), rand(-1, 1));
    return { g, col: [C(1.6, 0.8, 0.8)] };
  },
  chair(o = {}) {
    const g = new THREE.Group(); box(g, 0.45, 0.06, 0.45, M.cloth, 0, 0.45, 0); box(g, 0.45, 0.5, 0.06, M.cloth, 0, 0.5, -0.2);
    cyl(g, 0.03, 0.03, 0.45, M.steel, 0, 0.22, 0); box(g, 0.5, 0.03, 0.05, M.steel, 0, 0.02, 0); box(g, 0.05, 0.03, 0.5, M.steel, 0, 0.02, 0);
    if (o.tipped) g.rotation.x = -1.5;
    return { g, col: [] };
  },
  shelf(o = {}) {
    const g = new THREE.Group(); const m = o.wood ? M.oak() : M.steel();
    box(g, 0.05, 2, 0.5, m, -0.6, 0, 0); box(g, 0.05, 2, 0.5, m, 0.6, 0, 0);
    for (let i = 0; i < 5; i++) { box(g, 1.25, 0.03, 0.5, m, 0, 0.05 + i * 0.45, 0); for (let k = 0; k < 4; k++) if (Math.random() < 0.6) box(g, rand(0.15, 0.3), rand(0.15, 0.35), 0.3, pick([M.paper, M.beige, M.olive, M.red]), -0.45 + k * 0.3, 0.08 + i * 0.45, 0); }
    return { g, col: [C(1.3, 2, 0.5)] };
  },
  cabinet() { const g = new THREE.Group(); const m = simpleMat('#4a5048', 0.6, 0.4); box(g, 0.5, 1.3, 0.6, m); for (let i = 0; i < 4; i++) box(g, 0.2, 0.03, 0.02, M.chrome, 0, 0.25 + i * 0.3, 0.31); return { g, col: [C(0.5, 1.3, 0.6)] }; },
  locker(o = {}) {
    const g = new THREE.Group(); const m = simpleMat('#3c4a52', 0.5, 0.5); const n = o.n || 3;
    for (let i = 0; i < n; i++) { box(g, 0.45, 1.9, 0.5, m, (i - (n - 1) / 2) * 0.47, 0, 0); for (let k = 0; k < 4; k++) box(g, 0.3, 0.015, 0.01, M.dark, (i - (n - 1) / 2) * 0.47, 1.4 + k * 0.05, 0.255); }
    return { g, col: [C(0.47 * n, 1.9, 0.5)] };
  },
  bench() { const g = new THREE.Group(); box(g, 1.8, 0.06, 0.4, M.oak, 0, 0.45, 0); box(g, 1.8, 0.4, 0.05, M.oak, 0, 0.55, -0.2); box(g, 0.06, 0.45, 0.4, M.dark, -0.8, 0, 0); box(g, 0.06, 0.45, 0.4, M.dark, 0.8, 0, 0); return { g, col: [C(1.8, 0.6, 0.45)] }; },
  table() { const g = new THREE.Group(); box(g, 1.4, 0.05, 0.9, M.oak, 0, 0.74, 0); for (const [x, z] of [[-0.63, -0.38], [0.63, -0.38], [-0.63, 0.38], [0.63, 0.38]]) box(g, 0.06, 0.74, 0.06, M.oak, x, 0, z); return { g, col: [C(1.4, 0.8, 0.9)] }; },
  sofa() { const g = new THREE.Group(); const m = simpleMat('#4a3a30', 1); box(g, 2, 0.45, 0.9, m, 0, 0, 0); box(g, 2, 0.5, 0.2, m, 0, 0.45, -0.35); box(g, 0.2, 0.3, 0.9, m, -0.9, 0.45, 0); box(g, 0.2, 0.3, 0.9, m, 0.9, 0.45, 0); return { g, col: [C(2, 0.9, 0.9)] }; },
  bed(o = {}) {
    const g = new THREE.Group();
    if (o.hospital) { box(g, 0.95, 0.12, 2.0, M.white, 0, 0.55, 0); box(g, 0.9, 0.12, 1.9, simpleMat('#b8c0b8', 1), 0, 0.67, 0); for (const [x, z] of [[-0.43, -0.95], [0.43, -0.95], [-0.43, 0.95], [0.43, 0.95]]) cyl(g, 0.02, 0.02, 0.55, M.chrome, x, 0.28, z); box(g, 0.95, 0.5, 0.04, M.chrome, 0, 0.6, -1.0); }
    else { box(g, 1.5, 0.35, 2.0, M.oak, 0, 0, 0); box(g, 1.45, 0.2, 1.95, simpleMat('#7a7468', 1), 0, 0.35, 0); box(g, 1.5, 0.9, 0.08, M.oak, 0, 0, -1.0); box(g, 0.5, 0.12, 0.3, M.white, -0.35, 0.55, -0.75); box(g, 0.5, 0.12, 0.3, M.white, 0.35, 0.55, -0.75); }
    return { g, col: [C(o.hospital ? 1 : 1.5, 0.8, 2.05)] };
  },
  gurney() { const g = new THREE.Group(); box(g, 0.7, 0.08, 1.9, M.chrome, 0, 0.8, 0); box(g, 0.65, 0.06, 1.8, simpleMat('#7a8a80', 1), 0, 0.88, 0); for (const z of [-0.8, 0.8]) { cyl(g, 0.02, 0.02, 0.8, M.chrome, 0, 0.4, z); box(g, 0.6, 0.04, 0.04, M.chrome, 0, 0.05, z); } return { g, col: [C(0.75, 0.95, 1.95)] }; },
  bodybag() { const g = new THREE.Group(); sphere(g, 0.35, simpleMat('#1a1a1a', 0.3, 0.1), 0, 0.15, 0, 0.75, 0.4, 2.6); return { g, col: [] }; },
  trashbin() { const g = new THREE.Group(); cyl(g, 0.28, 0.25, 0.9, simpleMat('#2a3a2a', 0.6, 0.3), 0, 0.45, 0); cyl(g, 0.3, 0.3, 0.05, M.dark, 0, 0.92, 0); return { g, col: [C(0.6, 0.95, 0.6)] }; },
  barrel(o = {}) { const g = new THREE.Group(); const m = o.red ? simpleMat('#7a1a12', 0.6, 0.4) : simpleMat('#3a4a5a', 0.6, 0.4); cyl(g, 0.3, 0.3, 0.9, m, 0, 0.45, 0); cyl(g, 0.31, 0.31, 0.04, M.dark, 0, 0.3, 0); cyl(g, 0.31, 0.31, 0.04, M.dark, 0, 0.65, 0); return { g, col: [C(0.62, 0.9, 0.62)] }; },
  crate(o = {}) { const g = new THREE.Group(); const s = o.s || 0.9; box(g, s, s, s, M.oak, 0, 0, 0); box(g, s + 0.02, 0.08, s + 0.02, M.wood, 0, s * 0.45, 0); return { g, col: [C(s, s, s)] }; },
  dumpster() { const g = new THREE.Group(); const m = simpleMat('#2a4030', 0.7, 0.4); box(g, 2, 1.3, 1.2, m, 0, 0, 0); box(g, 2.05, 0.08, 1.3, M.dark, 0, 1.3, -0.05, 0); return { g, col: [C(2.1, 1.4, 1.3)] }; },
  lamp(o = {}) { const g = new THREE.Group(); cyl(g, 0.07, 0.1, 5, M.dark, 0, 2.5, 0); box(g, 0.08, 0.08, 1.2, M.dark, 0, 4.9, 0.5); box(g, 0.3, 0.1, 0.5, M.dark, 0, 4.85, 1.0); if (o.on !== false) box(g, 0.25, 0.03, 0.4, M.light, 0, 4.82, 1.0); return { g, col: [C(0.25, 5, 0.25)] }; },
  cone() { const g = new THREE.Group(); cyl(g, 0.03, 0.18, 0.6, M.orange, 0, 0.3, 0); box(g, 0.4, 0.04, 0.4, M.orange); return { g, col: [] }; },
  sawhorse() { const g = new THREE.Group(); box(g, 2, 0.2, 0.05, simpleMat('#c8c0a0', 0.6), 0, 0.8, 0); box(g, 2, 0.08, 0.051, M.orange, 0, 0.86, 0); box(g, 0.06, 0.9, 0.5, M.dark, -0.8, 0, 0); box(g, 0.06, 0.9, 0.5, M.dark, 0.8, 0, 0); return { g, col: [C(2, 1, 0.4)] }; },
  sandbags(o = {}) { const g = new THREE.Group(); const n = o.n || 4; const m = simpleMat('#6a5e44', 1); for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) sphere(g, 0.3, m, (i - (n - 1) / 2) * 0.55 + (r % 2) * 0.2, 0.13 + r * 0.22, 0, 1, 0.45, 0.7); return { g, col: [C(n * 0.55, 0.8, 0.5)] }; },
  hydrant() { const g = new THREE.Group(); cyl(g, 0.12, 0.14, 0.7, simpleMat('#8a1a10', 0.5, 0.3), 0, 0.35, 0); sphere(g, 0.13, simpleMat('#8a1a10', 0.5, 0.3), 0, 0.7, 0); return { g, col: [C(0.3, 0.8, 0.3)] }; },
  fence(o = {}) { const g = new THREE.Group(); const L = o.len || 4; const m = M.chrome(); for (let x = -L / 2; x <= L / 2 + 0.01; x += 2) cyl(g, 0.04, 0.04, 2.4, m, x, 1.2, 0); const mesh = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.2), simpleMat('#606870', 0.5, 0.6, { transparent: true, opacity: 0.35, side: THREE.DoubleSide })); mesh.position.y = 1.2; g.add(mesh); box(g, L, 0.05, 0.05, m, 0, 2.3, 0); return { g, col: [[-L / 2, 0, -0.08, L / 2, 2.4, 0.08]], seeThrough: true }; },
  vending() { const g = new THREE.Group(); box(g, 1, 1.9, 0.8, simpleMat('#2a3a6a', 0.4, 0.3)); box(g, 0.6, 1.2, 0.02, simpleMat('#a0c0ff', 0.2, 0, { emissive: 0x203060, emissiveIntensity: 0.6 }), -0.12, 0.5, 0.41); return { g, col: [C(1, 1.9, 0.8)] }; },
  counter(o = {}) { const g = new THREE.Group(); const L = o.len || 3; box(g, L, 1.05, 0.7, simpleMat('#4a4440', 0.6), 0, 0, 0); box(g, L + 0.1, 0.05, 0.8, simpleMat('#6a6460', 0.3, 0.2), 0, 1.05, 0); return { g, col: [C(L, 1.1, 0.8)] }; },
  monitor() { const g = new THREE.Group(); box(g, 0.5, 0.35, 0.05, M.dark, 0, 0, 0); box(g, 0.46, 0.3, 0.01, M.screen, 0, 0.025, 0.03); return { g, col: [] }; },
  typewriter() {
    const g = new THREE.Group(); box(g, 0.9, 0.75, 0.6, M.oak, 0, 0, 0);
    box(g, 0.42, 0.12, 0.32, simpleMat('#2a2a28', 0.4, 0.5), 0, 0.75, 0); box(g, 0.44, 0.06, 0.06, M.dark, 0, 0.88, -0.1); box(g, 0.25, 0.2, 0.01, M.paper, 0, 0.9, -0.12, 0);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 10; k++) cyl(g, 0.012, 0.012, 0.01, M.chrome, -0.16 + k * 0.035, 0.88, 0.05 + i * 0.03, 6);
    return { g, col: [C(0.9, 0.8, 0.6)] };
  },
  itembox() { const g = new THREE.Group(); const m = simpleMat('#3a2a1a', 0.6); box(g, 1.1, 0.55, 0.6, m); box(g, 1.12, 0.1, 0.62, simpleMat('#5a3a1a', 0.5), 0, 0.55, 0); box(g, 0.12, 0.12, 0.02, simpleMat('#b89040', 0.3, 0.8), 0, 0.35, 0.31); return { g, col: [C(1.1, 0.65, 0.6)] }; },
  generator() {
    const g = new THREE.Group(); const m = simpleMat('#4a5a2a', 0.6, 0.4); box(g, 2.2, 1.4, 1.2, m); cyl(g, 0.3, 0.3, 1.0, M.dark, -0.5, 1.7, 0, 12, 0, Math.PI / 2);
    box(g, 0.7, 0.5, 0.05, M.dark, 0.5, 0.6, 0.61); for (let i = 0; i < 3; i++) cyl(g, 0.04, 0.04, 0.3, M.rust, -0.8 + i * 0.3, 1.55, -0.3);
    return { g, col: [C(2.2, 1.8, 1.2)] };
  },
  breaker() { const g = new THREE.Group(); box(g, 0.9, 1.2, 0.2, simpleMat('#5a6064', 0.5, 0.5), 0, 0.8, 0); box(g, 0.8, 1.0, 0.02, M.dark, 0, 0.9, 0.1); const s = signTex('DANGER', { w: 256, h: 64, bg: '#b09020', fg: '#111', font: 'bold 40px Arial' }); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.1), new THREE.MeshStandardMaterial({ map: s })); p.position.set(0, 2.08, 0.11); g.add(p); return { g, col: [C(0.9, 2, 0.25)] }; },
  panel() { const g = new THREE.Group(); box(g, 0.3, 0.4, 0.06, simpleMat('#2a2e32', 0.4, 0.6), 0, 1.2, 0); box(g, 0.2, 0.08, 0.01, M.screen, 0, 1.48, 0.031); for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) box(g, 0.04, 0.04, 0.02, M.chrome, -0.06 + k * 0.06, 1.24 + i * 0.06, 0.03); return { g, col: [] }; },
  valve() { const g = new THREE.Group(); cyl(g, 0.12, 0.12, 2.6, M.rust, 0, 1.3, -0.15); cyl(g, 0.08, 0.08, 0.3, M.rust, 0, 1.2, 0, 10, Math.PI / 2); const w = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 6, 16), simpleMat('#8a1a10', 0.5, 0.5)); w.position.set(0, 1.2, 0.17); g.add(w); g.userData.wheel = w; return { g, col: [C(0.4, 2.6, 0.4, 0, -0.1)] }; },
  pipes(o = {}) { const g = new THREE.Group(); const L = o.len || 6; for (let i = 0; i < 3; i++) cyl(g, 0.1 + i * 0.03, 0.1 + i * 0.03, L, M.rust, 0, 2.2 + i * 0.3, 0, 10, 0, Math.PI / 2); return { g, col: [] }; },
  tank(o = {}) {
    const g = new THREE.Group(); cyl(g, 0.6, 0.6, 0.3, M.steel, 0, 0.15, 0); cyl(g, 0.6, 0.6, 0.3, M.steel, 0, 2.55, 0);
    cyl(g, 0.55, 0.55, 2.1, M.specimen, 0, 1.35, 0, 18);
    if (o.specimen !== false) { const b = new THREE.Group(); sphere(b, 0.2, M.goo, 0, 1.6, 0, 1, 1.3, 1); sphere(b, 0.3, M.goo, 0, 1.1, 0, 0.8, 1.4, 0.7); cyl(b, 0.05, 0.03, 0.6, M.goo, 0.2, 1.0, 0, 6, 0, 0.4); cyl(b, 0.05, 0.03, 0.6, M.goo, -0.2, 1.0, 0, 6, 0, -0.4); g.add(b); }
    if (o.broken) g.children[2].visible = false;
    return { g, col: [C(1.2, 2.7, 1.2)] };
  },
  server() { const g = new THREE.Group(); box(g, 0.7, 2.1, 1, simpleMat('#1a1c20', 0.4, 0.6)); for (let i = 0; i < 12; i++) box(g, 0.03, 0.03, 0.01, Math.random() < 0.5 ? M.screen : M.redLight, -0.25 + (i % 4) * 0.08, 0.4 + Math.floor(i / 4) * 0.5, 0.51); return { g, col: [C(0.7, 2.1, 1)] }; },
  labbench() { const g = new THREE.Group(); box(g, 2.4, 0.9, 0.8, simpleMat('#d0d4d4', 0.5, 0.2)); box(g, 2.45, 0.04, 0.85, simpleMat('#1a1a1a', 0.3), 0, 0.9, 0); for (let i = 0; i < 4; i++) cyl(g, 0.03, 0.03, 0.15, pick([M.specimen, M.goo, M.glass]), -0.8 + i * 0.4, 1.02, 0, 8); box(g, 0.4, 0.3, 0.3, M.dark, 0.8, 0.94, -0.1); return { g, col: [C(2.4, 1, 0.8)] }; },
  wheelchair() { const g = new THREE.Group(); box(g, 0.5, 0.05, 0.5, M.cloth, 0, 0.5, 0); box(g, 0.5, 0.5, 0.05, M.cloth, 0, 0.55, -0.25); for (const x of [-0.3, 0.3]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 16), M.chrome()); w.position.set(x, 0.3, -0.05); w.rotation.y = Math.PI / 2; g.add(w); } return { g, col: [C(0.7, 0.9, 0.6)] }; },
  debris(o = {}) {
    const g = new THREE.Group(); const n = o.n || 8; const R = o.r || 1;
    for (let i = 0; i < n; i++) { const m = box(g, rand(0.2, 0.7) * R, rand(0.1, 0.4) * R, rand(0.2, 0.6) * R, pick([M.beige, M.dark, M.rust, M.oak]), rand(-1, 1) * R, 0, rand(-1, 1) * R, rand(0, 3)); m.rotation.x = rand(-0.3, 0.3); }
    return { g, col: o.solid ? [C(2 * R, 0.6 * R, 2 * R)] : [] };
  },
  rubble(o = {}) { const g = new THREE.Group(); const w = o.w || 3; for (let i = 0; i < 14; i++) { const m = box(g, rand(0.4, 1.2), rand(0.3, 1.0), rand(0.4, 1.0), pick([getMat('concrete'), M.beige, M.rust]), rand(-w / 2, w / 2), rand(0, 1.2), rand(-0.6, 0.6), rand(0, 3)); m.rotation.z = rand(-0.5, 0.5); } return { g, col: [C(w, 2.2, 1.4)] }; },
  papers() { const g = new THREE.Group(); for (let i = 0; i < 6; i++) box(g, 0.22, 0.003, 0.3, M.paper, rand(-0.5, 0.5), 0.003 * i, rand(-0.5, 0.5), rand(0, 3)); return { g, col: [] }; },
  corpse(o = {}) {
    // limp body lying on the ground (static, non-interactive)
    const g = new THREE.Group(); const sk = simpleMat(o.skin || '#7a7468', 0.7), cl = simpleMat(o.shirt || pick(['#3a3a40', '#4a3020', '#2a3a4a']), 0.95), pa = simpleMat('#25252a', 0.9);
    const cap = (r, l, m, x, y, z, rx, rz = 0) => { const c = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 8), m); c.position.set(x, y, z); c.rotation.set(rx, 0, rz); c.castShadow = true; g.add(c); };
    cap(0.17, 0.45, cl, 0, 0.17, 0, Math.PI / 2); sphere(g, 0.12, sk, 0.05, 0.13, 0.55);
    cap(0.06, 0.45, cl, -0.3, 0.08, 0.15, Math.PI / 2, 0.6); cap(0.06, 0.45, cl, 0.32, 0.08, 0.3, 1.2, -0.9);
    cap(0.08, 0.75, pa, -0.12, 0.09, -0.65, Math.PI / 2, 0.1); cap(0.08, 0.75, pa, 0.14, 0.09, -0.7, Math.PI / 2, -0.2);
    return { g, col: [] };
  },
  window(o = {}) { const g = new THREE.Group(); const L = o.len || 2; box(g, L, 0.9, 0.3, getMat('concrete'), 0, 0, 0); if (!o.broken) { const gl = box(g, L, 1.4, 0.04, M.glass, 0, 0.9, 0); g.userData.glass = gl; } box(g, L, 0.1, 0.32, M.dark, 0, 2.3, 0); return { g, col: [[-L / 2, 0, -0.15, L / 2, 3, 0.15]], seeThrough: true }; },
  sign(o = {}) { const g = new THREE.Group(); const t = signTex(o.text || 'EXIT', o); const p = new THREE.Mesh(new THREE.PlaneGeometry(o.sw || 2, o.sh || 0.5), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: o.glow ? 0xffffff : 0, emissiveMap: o.glow ? t : null, emissiveIntensity: o.glow ? 0.6 : 0 })); p.position.y = o.y ?? 2.6; g.add(p); return { g, col: [] }; },
  fridge() { const g = new THREE.Group(); box(g, 0.8, 1.8, 0.7, simpleMat('#b8b4a8', 0.4, 0.2)); box(g, 0.03, 0.4, 0.03, M.chrome, 0.32, 1.1, 0.36); return { g, col: [C(0.8, 1.8, 0.7)] }; },
  tv() { const g = new THREE.Group(); box(g, 1.2, 0.5, 0.45, M.oak); box(g, 0.9, 0.55, 0.08, M.dark, 0, 0.5, 0); box(g, 0.85, 0.5, 0.01, simpleMat('#101418', 0.1, 0.3), 0, 0.52, 0.045); return { g, col: [C(1.2, 1.05, 0.5)] }; },
  barricade() { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const m = box(g, 2.2, 0.18, 0.06, M.oak, 0, 0.2 + i * 0.4, 0); m.rotation.z = rand(-0.25, 0.25); } box(g, 0.1, 2, 0.1, M.oak, -1, 0, -0.05); box(g, 0.1, 2, 0.1, M.oak, 1, 0, -0.05); return { g, col: [C(2.2, 2.2, 0.3)] }; },
  cell() { const g = new THREE.Group(); for (let i = 0; i < 12; i++) cyl(g, 0.025, 0.025, 2.6, M.steel, -1.4 + i * 0.25, 1.3, 0, 6); box(g, 3, 0.08, 0.08, M.steel, 0, 2.55, 0); box(g, 3, 0.08, 0.08, M.steel, 0, 1.2, 0); return { g, col: [[-1.5, 0, -0.08, 1.5, 2.7, 0.08]], seeThrough: true }; },
  railcart() { const g = new THREE.Group(); box(g, 1.6, 0.6, 3, simpleMat('#5a4a2a', 0.6, 0.5), 0, 0.3, 0); box(g, 1.5, 0.8, 0.05, M.rust, 0, 0.9, 1.4); cyl(g, 0.03, 0.03, 1.4, M.steel, 0.6, 1.4, 1.2); box(g, 0.3, 0.1, 0.3, M.redLight, 0.6, 2.05, 1.2); for (const z of [-1, 1]) for (const x of [-0.7, 0.7]) cyl(g, 0.25, 0.25, 0.1, M.steel, x, 0.25, z, 12, 0, Math.PI / 2); return { g, col: [C(1.7, 1.2, 3.1)] }; },
  rails(o = {}) { const g = new THREE.Group(); const L = o.len || 20; box(g, 0.08, 0.1, L, M.steel, -0.7, 0, 0); box(g, 0.08, 0.1, L, M.steel, 0.7, 0, 0); for (let z = -L / 2; z < L / 2; z += 0.8) box(g, 1.9, 0.06, 0.2, M.oak, 0, 0, z); return { g, col: [] }; },
  helicopter() { // downed news helicopter
    const g = new THREE.Group(); const m = simpleMat('#2a3a4a', 0.5, 0.4); sphere(g, 1.3, m, 0, 1.2, 0, 1, 0.9, 1.6); cyl(g, 0.2, 0.35, 4, m, 0, 1.4, -3.2, 10, Math.PI / 2); box(g, 6, 0.08, 0.3, M.dark, 0, 2.4, 0, 0.6); box(g, 0.1, 1, 0.6, m, 0, 1.4, -5.1);
    box(g, 1.4, 0.6, 0.05, M.glass, 0, 1.3, 1.9); return { g, col: [C(2.6, 2.4, 6.5, 0, -1.2)] };
  },
};

export function makeProp(name, opts) { const p = PROPS[name](opts || {}); return p; }
export { M as PROPMATS };
