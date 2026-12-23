// Procedurally painted canvas textures + shared PBR materials.
import * as THREE from 'three';
import { G, rand } from '../globals.js';

const cache = new Map();
let seed = 1337;
const srand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const sr = (a, b) => a + srand() * (b - a);

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, repeat = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = G.renderer ? Math.min(8, G.renderer.capabilities.getMaxAnisotropy()) : 4;
  return t;
}
function speckle(ctx, w, h, n, colors, rmin = 0.5, rmax = 2, alpha = 0.15) {
  for (let i = 0; i < n; i++) { ctx.globalAlpha = sr(alpha * 0.3, alpha); ctx.fillStyle = colors[Math.floor(srand() * colors.length)]; ctx.beginPath(); ctx.arc(srand() * w, srand() * h, sr(rmin, rmax), 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
}
function blotches(ctx, w, h, n, color, rmin, rmax, alpha) {
  for (let i = 0; i < n; i++) {
    const x = srand() * w, y = srand() * h, r = sr(rmin, rmax);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = sr(alpha * 0.4, alpha); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    // tile wrap copies
    for (const [dx, dy] of [[w, 0], [-w, 0], [0, h], [0, -h]]) { if (x + dx - r < w && x + dx + r > 0 && y + dy - r < h && y + dy + r > 0) ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); }
  }
  ctx.globalAlpha = 1;
}
function drips(ctx, w, h, n, color, alpha = 0.25) {
  ctx.strokeStyle = color;
  for (let i = 0; i < n; i++) { ctx.globalAlpha = sr(0.05, alpha); ctx.lineWidth = sr(1, 4); const x = srand() * w; const y0 = sr(0, h * 0.3); ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + sr(-3, 3), y0 + sr(h * 0.2, h * 0.8)); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
function cracks(ctx, w, h, n, color = '#111', alpha = 0.4) {
  ctx.strokeStyle = color;
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = sr(0.15, alpha); ctx.lineWidth = sr(0.5, 1.5); let x = srand() * w, y = srand() * h; ctx.beginPath(); ctx.moveTo(x, y);
    for (let j = 0; j < 8; j++) { x += sr(-12, 12); y += sr(-12, 12); ctx.lineTo(x, y); } ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

const PAINTERS = {
  concrete: (s = 512) => { const [c, x] = canvas(s, s); x.fillStyle = '#6d6a64'; x.fillRect(0, 0, s, s); speckle(x, s, s, 5000, ['#555', '#888', '#5a5650', '#7a766e'], 0.5, 2.5, 0.35); blotches(x, s, s, 30, '#3a372f', 20, 90, 0.35); drips(x, s, s, 30, '#2a2820', 0.25); cracks(x, s, s, 8); return c; },
  plaster: (s = 512) => { const [c, x] = canvas(s, s); x.fillStyle = '#8c8472'; x.fillRect(0, 0, s, s); speckle(x, s, s, 3000, ['#7a7360', '#9a927e'], 0.5, 2, 0.3); blotches(x, s, s, 25, '#4b4334', 30, 120, 0.4); drips(x, s, s, 40, '#3c3426', 0.3); cracks(x, s, s, 5); x.fillStyle = '#3a3228'; x.globalAlpha = 0.35; x.fillRect(0, s - 40, s, 40); x.globalAlpha = 1; x.fillStyle = '#5c5240'; x.fillRect(0, s - 46, s, 6); return c; },
  wallpaper: (s = 512) => { const [c, x] = canvas(s, s); x.fillStyle = '#5c4a3c'; x.fillRect(0, 0, s, s); x.strokeStyle = '#6e5a46'; x.lineWidth = 2;
    for (let i = 0; i < s; i += 32) { x.globalAlpha = 0.6; x.beginPath(); x.moveTo(i, 0); x.lineTo(i, s); x.stroke(); }
    for (let yy = 16; yy < s; yy += 64) for (let xx = 16; xx < s; xx += 64) { x.globalAlpha = 0.35; x.fillStyle = '#7d6650'; x.beginPath(); x.ellipse(xx, yy, 6, 10, 0, 0, 7); x.fill(); }
    x.globalAlpha = 1; blotches(x, s, s, 30, '#2a1e14', 30, 110, 0.5); drips(x, s, s, 30, '#2a1e14', 0.35); x.fillStyle = '#3a2a1c'; x.fillRect(0, s - 50, s, 50); x.fillStyle = '#4e3a28'; x.fillRect(0, s - 56, s, 6); return c; },
  tiles: (s = 512, base = '#b9b8ae', grout = '#5f5d55', n = 8) => { const [c, x] = canvas(s, s); x.fillStyle = grout; x.fillRect(0, 0, s, s); const t = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = sr(-12, 12); x.fillStyle = shade(base, v); x.fillRect(i * t + 2, j * t + 2, t - 4, t - 4); }
    speckle(x, s, s, 1500, ['#777', '#999'], 0.5, 1.5, 0.2); blotches(x, s, s, 25, '#3d3a2c', 20, 80, 0.4); cracks(x, s, s, 6); return c; },
  checker: (s = 512) => { const [c, x] = canvas(s, s); const n = 8, t = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = (i + j) % 2 ? shade('#2a2a2a', sr(-5, 5)) : shade('#a8a597', sr(-8, 8)); x.fillRect(i * t, j * t, t, t); } blotches(x, s, s, 30, '#2d2a20', 20, 90, 0.45); speckle(x, s, s, 2000, ['#666', '#444'], 0.5, 1.5, 0.2); return c; },
  wood: (s = 512) => { const [c, x] = canvas(s, s); const pw = s / 6; for (let i = 0; i < 6; i++) { x.fillStyle = shade('#4a3220', sr(-14, 14)); x.fillRect(0, i * pw, s, pw); x.strokeStyle = 'rgba(20,10,5,0.35)';
      for (let k = 0; k < 14; k++) { x.lineWidth = sr(0.5, 2); x.beginPath(); const yy = i * pw + sr(0, pw); x.moveTo(0, yy); x.bezierCurveTo(s * 0.3, yy + sr(-6, 6), s * 0.6, yy + sr(-6, 6), s, yy); x.stroke(); }
      x.fillStyle = '#1a0f08'; x.fillRect(0, i * pw, s, 2); const off = sr(0, s); x.fillRect(off, i * pw, 2, pw); }
    blotches(x, s, s, 20, '#120a05', 20, 70, 0.5); return c; },
  carpet: (s = 256) => { const [c, x] = canvas(s, s); x.fillStyle = '#4a1f1d'; x.fillRect(0, 0, s, s); speckle(x, s, s, 8000, ['#3a1514', '#5a2826', '#2a0e0c'], 0.5, 1.2, 0.5); blotches(x, s, s, 12, '#150505', 20, 60, 0.6); return c; },
  asphalt: (s = 512) => { const [c, x] = canvas(s, s); x.fillStyle = '#252527'; x.fillRect(0, 0, s, s); speckle(x, s, s, 12000, ['#333', '#1b1b1d', '#444', '#2a2a28'], 0.4, 1.6, 0.5); blotches(x, s, s, 18, '#0d0d10', 30, 120, 0.6); cracks(x, s, s, 10, '#0a0a0a', 0.6); return c; },
  sidewalk: (s = 512) => { const [c, x] = canvas(s, s); x.fillStyle = '#5a5853'; x.fillRect(0, 0, s, s); speckle(x, s, s, 5000, ['#4a4844', '#66645e'], 0.5, 1.8, 0.4); x.strokeStyle = '#2b2a27'; x.lineWidth = 3; for (let i = 0; i <= s; i += s / 2) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, s); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(s, i); x.stroke(); } blotches(x, s, s, 20, '#24221e', 20, 80, 0.5); cracks(x, s, s, 6); return c; },
  brick: (s = 512, col = '#5b2e22') => { const [c, x] = canvas(s, s); x.fillStyle = '#3a3530'; x.fillRect(0, 0, s, s); const bh = s / 16, bw = s / 8;
    for (let r = 0; r < 16; r++) for (let k = -1; k < 9; k++) { x.fillStyle = shade(col, sr(-18, 12)); x.fillRect(k * bw + (r % 2) * bw / 2 + 2, r * bh + 2, bw - 4, bh - 4); }
    speckle(x, s, s, 3000, ['#222', '#6a4a3a'], 0.5, 1.5, 0.3); blotches(x, s, s, 30, '#151210', 30, 100, 0.55); drips(x, s, s, 25, '#101010', 0.3); return c; },
  metal: (s = 512) => { const [c, x] = canvas(s, s); x.fillStyle = '#4c5156'; x.fillRect(0, 0, s, s); const t = s / 2; x.strokeStyle = '#2a2d30'; x.lineWidth = 4; for (let i = 0; i <= s; i += t) { x.strokeRect(i, 0, t, s); x.strokeRect(0, i, s, t); }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = '#6a7076'; for (const [a, b] of [[10, 10], [t - 10, 10], [10, t - 10], [t - 10, t - 10]]) { x.beginPath(); x.arc(i * t + a, j * t + b, 4, 0, 7); x.fill(); } }
    x.strokeStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 300; i++) { x.beginPath(); const yy = srand() * s; x.moveTo(srand() * s, yy); x.lineTo(srand() * s, yy + sr(-2, 2)); x.stroke(); }
    blotches(x, s, s, 20, '#5a3a20', 15, 60, 0.4); blotches(x, s, s, 15, '#1a1a1a', 20, 80, 0.4); return c; },
  labwall: (s = 512) => { const [c, x] = canvas(s, s); x.fillStyle = '#b4b9bc'; x.fillRect(0, 0, s, s); x.strokeStyle = '#7a8084'; x.lineWidth = 3; x.strokeRect(4, 4, s - 8, s - 8); x.beginPath(); x.moveTo(0, s * 0.62); x.lineTo(s, s * 0.62); x.stroke();
    x.fillStyle = '#2b5f6e'; x.fillRect(0, s * 0.64, s, 14); speckle(x, s, s, 800, ['#999', '#ccc'], 0.5, 1.5, 0.2); blotches(x, s, s, 12, '#4a4a40', 20, 80, 0.35); return c; },
  sewer: (s = 512) => { const c = PAINTERS.brick(s, '#3e3a30'); const x = c.getContext('2d'); blotches(x, s, s, 40, '#1e2a14', 30, 110, 0.6); drips(x, s, s, 60, '#141a0e', 0.4); return c; },
  water: (s = 256) => { const [c, x] = canvas(s, s); x.fillStyle = '#1c2218'; x.fillRect(0, 0, s, s); blotches(x, s, s, 40, '#2d3a26', 10, 50, 0.5); speckle(x, s, s, 400, ['#4a5a40'], 0.5, 2, 0.3); return c; },
  ceiling: (s = 256) => { const [c, x] = canvas(s, s); x.fillStyle = '#5d5a52'; x.fillRect(0, 0, s, s); x.strokeStyle = '#3a3832'; x.lineWidth = 3; x.strokeRect(0, 0, s, s); speckle(x, s, s, 2500, ['#4a4840', '#6a675e'], 0.5, 1.2, 0.4); blotches(x, s, s, 6, '#2e2618', 20, 60, 0.6); return c; },
  fabric: (s = 128, col = '#555') => { const [c, x] = canvas(s, s); x.fillStyle = col; x.fillRect(0, 0, s, s); for (let i = 0; i < s; i += 2) { x.globalAlpha = 0.08; x.fillStyle = i % 4 ? '#000' : '#fff'; x.fillRect(i, 0, 1, s); x.fillRect(0, i, s, 1); } x.globalAlpha = 1; blotches(x, s, s, 6, '#1a1410', 8, 30, 0.4); return c; },
  rust: (s = 256) => { const [c, x] = canvas(s, s); x.fillStyle = '#5b3a22'; x.fillRect(0, 0, s, s); speckle(x, s, s, 4000, ['#7a4a2a', '#3a2414', '#8a5a32'], 0.5, 2, 0.5); blotches(x, s, s, 15, '#2a1a10', 15, 50, 0.5); return c; },
  grass: (s = 256) => { const [c, x] = canvas(s, s); x.fillStyle = '#1f2614'; x.fillRect(0, 0, s, s); speckle(x, s, s, 6000, ['#2a331c', '#161c0e', '#3a3a20'], 0.5, 1.5, 0.6); return c; },
};
function shade(hex, amt) { const n = parseInt(hex.slice(1), 16); let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt; r = Math.max(0, Math.min(255, r | 0)); g = Math.max(0, Math.min(255, g | 0)); b = Math.max(0, Math.min(255, b | 0)); return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0'); }

export function setAnisotropy(a) { for (const t of cache.values()) { if (t.anisotropy !== a) { t.anisotropy = a; t.needsUpdate = true; } } }
export function getTex(name, ...args) {
  const key = name + args.join(',');
  if (!cache.has(key)) { seed = 1000 + key.length * 977 + key.charCodeAt(0) * 31; cache.set(key, tex(PAINTERS[name](...args))); }
  return cache.get(key);
}

// Material definitions: texture, tile size in meters, roughness, metalness, tint
const MATDEF = {
  concrete: { t: 'concrete', s: 3, r: 0.95 }, plaster: { t: 'plaster', s: 3, r: 0.95, fit: true }, wallpaper: { t: 'wallpaper', s: 3, r: 0.95, fit: true },
  tiles: { t: 'tiles', s: 2.5, r: 0.45 }, tilewall: { t: 'tiles', args: [512, '#9fb3ad', '#3d4a46', 8], s: 2, r: 0.4 }, checker: { t: 'checker', s: 3, r: 0.5 },
  wood: { t: 'wood', s: 2.5, r: 0.7 }, carpet: { t: 'carpet', s: 2, r: 1 }, asphalt: { t: 'asphalt', s: 6, r: 0.35, wet: true }, sidewalk: { t: 'sidewalk', s: 3, r: 0.5, wet: true },
  brick: { t: 'brick', s: 3, r: 0.9 }, redbrick: { t: 'brick', args: [512, '#6e3022'], s: 3, r: 0.9 }, metal: { t: 'metal', s: 2, r: 0.5, m: 0.6 }, labwall: { t: 'labwall', s: 3, r: 0.4, fit: true },
  sewer: { t: 'sewer', s: 3, r: 0.8 }, water: { t: 'water', s: 4, r: 0.05, m: 0.2 }, ceiling: { t: 'ceiling', s: 1.2, r: 1 }, rust: { t: 'rust', s: 2, r: 0.8, m: 0.4 },
  grass: { t: 'grass', s: 3, r: 1 }, labfloor: { t: 'tiles', args: [512, '#8d9497', '#4a5054', 4], s: 3, r: 0.3 },
  policewall: { t: 'plaster', s: 3, r: 0.9, tint: 0x8fa0b0, fit: true }, hospwall: { t: 'tiles', args: [512, '#a9b7b0', '#55605a', 16], s: 3, r: 0.5 },
};
const mats = new Map();
export function getMat(name) {
  if (mats.has(name)) return mats.get(name);
  const d = MATDEF[name]; let m;
  if (!d) {
    m = new THREE.MeshStandardMaterial({ color: name.startsWith('#') ? name : 0x777777, roughness: 0.8 });
  } else {
    const t = getTex(d.t, ...(d.args || []));
    m = new THREE.MeshStandardMaterial({ map: t, roughness: d.r, metalness: d.m || 0, bumpMap: t, bumpScale: 1.5 });
    if (d.tint) m.color.set(d.tint);
    if (d.wet) { m.roughness = 0.28; m.metalness = 0.15; }
  }
  m.userData.tile = d ? d.s : 2; m.userData.fit = d && d.fit; m.userData.name = name;
  mats.set(name, m); return m;
}
export function simpleMat(color, rough = 0.8, metal = 0, extra = {}) {
  const key = 's' + color + rough + metal + JSON.stringify(extra);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
  return mats.get(key);
}
export function fabricMat(col, rough = 0.95) {
  const key = 'f' + col;
  if (!mats.has(key)) { const t = getTex('fabric', 128, col); t.repeat.set(2, 2); mats.set(key, new THREE.MeshStandardMaterial({ map: t, roughness: rough })); }
  return mats.get(key);
}

// ---- sprite-style decal textures (transparent) ----
const dcache = new Map();
export function decalTex(kind, variant = 0) {
  const key = kind + variant; if (dcache.has(key)) return dcache.get(key);
  seed = 500 + variant * 131 + kind.length * 7;
  const s = 256, [c, x] = canvas(s, s);
  if (kind === 'blood') {
    const col = ['#4a0606', '#5a0808', '#3a0404'][variant % 3];
    x.fillStyle = col; x.globalAlpha = 0.9;
    x.beginPath(); x.arc(128, 128, sr(40, 60), 0, 7); x.fill();
    for (let i = 0; i < 30; i++) { const a = srand() * 7, d = sr(30, 110), r = sr(3, 18); x.globalAlpha = sr(0.5, 0.9); x.beginPath(); x.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r * (1 - d / 140), 0, 7); x.fill(); }
    for (let i = 0; i < 8; i++) { const a = srand() * 7; x.lineWidth = sr(3, 8); x.strokeStyle = col; x.globalAlpha = 0.8; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(a) * sr(70, 120), 128 + Math.sin(a) * sr(70, 120)); x.stroke(); }
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 60); g.addColorStop(0, 'rgba(20,0,0,0.6)'); g.addColorStop(1, 'rgba(20,0,0,0)'); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, s, s);
  } else if (kind === 'smear') {
    x.strokeStyle = '#4a0505'; x.lineCap = 'round';
    for (let i = 0; i < 6; i++) { x.globalAlpha = sr(0.3, 0.8); x.lineWidth = sr(10, 30); x.beginPath(); x.moveTo(20, 128 + sr(-30, 30)); x.bezierCurveTo(90, sr(80, 170), 170, sr(80, 170), 240, 128 + sr(-40, 40)); x.stroke(); }
  } else if (kind === 'hole') {
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.15, 'rgba(10,10,10,0.95)'); g.addColorStop(0.3, 'rgba(40,35,30,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s);
  } else if (kind === 'scorch') {
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(0.6, 'rgba(10,8,5,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s);
  } else if (kind === 'puff') {
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s);
  } else if (kind === 'flare') {
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.1, 'rgba(255,230,180,0.8)'); g.addColorStop(0.35, 'rgba(255,180,90,0.15)'); g.addColorStop(1, 'rgba(255,150,50,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s);
  } else if (kind === 'graffiti') {
    const texts = ['THEY LIED', 'NO EVAC', 'DONT GO DOWN', 'VEYRA KNEW', 'HELP US', 'A  C  B', 'GOD IS DEAD HERE', 'STAY QUIET'];
    x.font = 'bold 44px Impact, sans-serif'; x.fillStyle = ['#8a1010', '#d0d0d0', '#c08a20'][variant % 3]; x.globalAlpha = 0.85; x.textAlign = 'center';
    x.save(); x.translate(128, 140); x.rotate(sr(-0.15, 0.15)); x.fillText(texts[variant % texts.length], 0, 0); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; dcache.set(key, t); return t;
}

// Text sign texture (for in-world signage)
export function signTex(text, { w = 512, h = 128, bg = '#1a2a1a', fg = '#e0e0d0', font = 'bold 64px Arial', border = true, sub = '' } = {}) {
  const [c, x] = canvas(w, h); x.fillStyle = bg; x.fillRect(0, 0, w, h);
  if (border) { x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(8, 8, w - 16, h - 16); }
  x.fillStyle = fg; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, sub ? h * 0.4 : h / 2);
  if (sub) { x.font = `${Math.floor(h * 0.18)}px Arial`; x.fillText(sub, w / 2, h * 0.75); }
  seed = 99; blotches(x, w, h, 6, '#000', 10, 40, 0.5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Skin texture with veins/blood for zombies
export function skinTex(base = '#7d8a74', bloody = 1, variant = 0) {
  const key = 'skin' + base + bloody + variant; if (cache.has(key)) return cache.get(key);
  seed = 77 + variant * 13; const s = 256, [c, x] = canvas(s, s);
  x.fillStyle = base; x.fillRect(0, 0, s, s);
  speckle(x, s, s, 2000, ['#5a6650', '#8e9a84', '#6a5a50'], 0.5, 2, 0.4);
  blotches(x, s, s, 12, '#3a2a3a', 10, 40, 0.5);
  x.strokeStyle = '#3a3050'; for (let i = 0; i < 25; i++) { x.globalAlpha = 0.35; x.lineWidth = sr(0.5, 1.5); let px = srand() * s, py = srand() * s; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 6; j++) { px += sr(-10, 10); py += sr(-10, 10); x.lineTo(px, py); } x.stroke(); }
  x.globalAlpha = 1; blotches(x, s, s, Math.floor(10 * bloody), '#4a0505', 8, 40, 0.85);
  const t = tex(c); cache.set(key, t); return t;
}
export function clothTex(col, bloody = 1, variant = 0) {
  if (/^#[0-9a-f]{3}$/i.test(col)) col = '#' + col.slice(1).split('').map(ch => ch + ch).join('');
  const key = 'cl' + col + bloody + variant; if (cache.has(key)) return cache.get(key);
  // garment albedo: plain dyed cloth with fibre noise, fading, grime and (for the infected) blood
  seed = 300 + variant * 17; const s = 256, [c, x] = canvas(s, s);
  x.fillStyle = col; x.fillRect(0, 0, s, s);
  speckle(x, s, s, 9000, ['#000000', '#ffffff'], 0.3, 0.8, 0.05);
  blotches(x, s, s, 14, shade(col, 22), 20, 60, 0.25);             // sun fading / wear
  blotches(x, s, s, 8, '#1a1612', 10, 40, 0.35 + bloody * 0.15);    // grime
  blotches(x, s, s, Math.floor(7 * bloody), '#3a0303', 6, 30, 0.85); // blood
  if (bloody > 0.5) speckle(x, s, s, Math.floor(200 * bloody), ['#2a0202', '#4a0606'], 0.6, 2.2, 0.7);
  const t = tex(c); cache.set(key, t); return t;
}

// ---- character surface detail -------------------------------------------------
// Grayscale height painting -> tangent-space normal map.
function heightToNormal(hc, strength = 2) {
  const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, x] = canvas(w, h), img = x.createImageData(w, h), d = img.data;
  const H = (i, j) => src[(((j + h) % h) * w + ((i + w) % w)) * 4] / 255;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const dx = (H(i + 1, j) - H(i - 1, j)) * strength, dy = (H(i, j + 1) - H(i, j - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), k = (j * w + i) * 4;
    d[k] = (-dx / l * 0.5 + 0.5) * 255; d[k + 1] = (dy / l * 0.5 + 0.5) * 255; d[k + 2] = (1 / l * 0.5 + 0.5) * 255; d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); return c;
}
function grayNoise(x, s, n, rmin, rmax, lo = 0, hi = 255, alpha = 0.5) {
  for (let i = 0; i < n; i++) { const v = Math.floor(sr(lo, hi)); x.globalAlpha = sr(alpha * 0.3, alpha); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.arc(srand() * s, srand() * s, sr(rmin, rmax), 0, 7); x.fill(); }
  x.globalAlpha = 1;
}
export function detailNormal(kind) {
  const key = 'nrm_' + kind; if (cache.has(key)) return cache.get(key);
  seed = 911 + kind.length * 31; const s = 256, [c, x] = canvas(s, s);
  x.fillStyle = '#808080'; x.fillRect(0, 0, s, s);
  let strength = 2;
  if (kind === 'skin' || kind === 'zskin') {
    grayNoise(x, s, 9000, 0.4, 1.1, 60, 200, 0.45);           // pores
    if (kind === 'zskin') { x.strokeStyle = '#303030'; for (let i = 0; i < 60; i++) { x.globalAlpha = 0.5; x.lineWidth = sr(0.6, 2); let px = srand() * s, py = srand() * s; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 5; j++) { px += sr(-14, 14); py += sr(-6, 6); x.lineTo(px, py); } x.stroke(); } x.globalAlpha = 1; strength = 3.5; }
    else strength = 1.6;
  } else if (kind === 'fabric' || kind === 'denim') {
    const step = kind === 'denim' ? 3 : 4;
    for (let j = 0; j < s; j += step) { x.fillStyle = (j / step) % 2 ? '#9a9a9a' : '#6a6a6a'; x.fillRect(0, j, s, step / 2); }
    for (let i = 0; i < s; i += step) { x.globalAlpha = 0.5; x.fillStyle = (i / step) % 2 ? '#a0a0a0' : '#606060'; x.fillRect(i, 0, step / 2, s); }
    x.globalAlpha = 1; grayNoise(x, s, 300, 3, 12, 100, 160, 0.15);   // creases
    for (let i = 0; i < 18; i++) { x.globalAlpha = 0.25; x.strokeStyle = srand() < 0.5 ? '#c0c0c0' : '#404040'; x.lineWidth = sr(2, 6); const y0 = srand() * s; x.beginPath(); x.moveTo(0, y0); x.bezierCurveTo(s * 0.3, y0 + sr(-20, 20), s * 0.6, y0 + sr(-20, 20), s, y0 + sr(-10, 10)); x.stroke(); }
    x.globalAlpha = 1; strength = 1.1;
  } else if (kind === 'leather') {
    grayNoise(x, s, 4000, 1, 3, 70, 190, 0.35);
    for (let i = 0; i < 40; i++) { x.globalAlpha = 0.3; x.strokeStyle = '#505050'; x.lineWidth = sr(0.5, 1.5); const y0 = srand() * s; x.beginPath(); x.moveTo(srand() * s, y0); x.lineTo(srand() * s, y0 + sr(-8, 8)); x.stroke(); }
    x.globalAlpha = 1; strength = 2.5;
  } else if (kind === 'hair') {
    for (let i = 0; i < 1400; i++) { const v = Math.floor(sr(40, 220)); x.globalAlpha = 0.5; x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = sr(0.6, 1.8); const px = srand() * s; x.beginPath(); x.moveTo(px, -5); x.bezierCurveTo(px + sr(-6, 6), s * 0.3, px + sr(-6, 6), s * 0.6, px + sr(-8, 8), s + 5); x.stroke(); }
    x.globalAlpha = 1; strength = 3;
  }
  const t = tex(heightToNormal(c, strength), true, false);
  if (kind === 'fabric' || kind === 'denim') t.repeat.set(3, 3); else if (kind === 'skin' || kind === 'zskin') t.repeat.set(2, 2);
  cache.set(key, t); return t;
}
// living skin: subtle mottling, capillaries and freckles over a base tone
export function livingSkinTex(base = '#c69c7e') {
  const key = 'lskin' + base; if (cache.has(key)) return cache.get(key);
  seed = 4242; const s = 256, [c, x] = canvas(s, s);
  x.fillStyle = base; x.fillRect(0, 0, s, s);
  blotches(x, s, s, 30, 'rgba(190,90,80,1)', 10, 40, 0.08);
  blotches(x, s, s, 20, 'rgba(120,110,140,1)', 10, 40, 0.05);
  speckle(x, s, s, 3500, ['#000000', '#ffffff', '#a05040'], 0.4, 1.1, 0.06);
  speckle(x, s, s, 120, ['#8a5a40'], 0.6, 1.4, 0.18);
  const t = tex(c); cache.set(key, t); return t;
}
// hair albedo: fine strands with darker roots
export function hairTex(base = '#2a1a12') {
  const key = 'hair' + base; if (cache.has(key)) return cache.get(key);
  seed = 555; const s = 256, [c, x] = canvas(s, s);
  x.fillStyle = base; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 1600; i++) { x.globalAlpha = sr(0.05, 0.18); x.strokeStyle = srand() < 0.7 ? '#000000' : '#d8c0a0'; x.lineWidth = sr(0.5, 1.4); const px = srand() * s; x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + sr(-5, 5), s * 0.3, px + sr(-5, 5), s * 0.6, px + sr(-6, 6), s); x.stroke(); }
  x.globalAlpha = 1; const t = tex(c); cache.set(key, t); return t;
}

/**
 * Garment albedo laid out for the character tube UVs (u = around the body starting at the back,
 * so u=0.25 / 0.75 are the sides and u=0.5 is the front; v = along the part).
 * kind: shirt | tee | jacket | pants | pantsTop. Zombie clothes get torn holes showing skin.
 */
export function garmentTex(col, { kind = 'tee', bloody = 0, variant = 0, tears = 0, skin = '#8a8478' } = {}) {
  if (/^#[0-9a-f]{3}$/i.test(col)) col = '#' + col.slice(1).split('').map(ch => ch + ch).join('');
  const key = ['gt', col, kind, bloody.toFixed(1), variant, tears, skin].join('|'); if (cache.has(key)) return cache.get(key);
  seed = 700 + variant * 37 + kind.length * 11; const s = 512, [c, x] = canvas(s, s);
  x.fillStyle = col; x.fillRect(0, 0, s, s);
  speckle(x, s, s, 26000, ['#000000', '#ffffff'], 0.3, 0.9, 0.05);           // fibres
  blotches(x, s, s, 18, shade(col, 20), 30, 90, 0.22);                        // fading
  const seam = (u, w = 3) => { const X = u * s; x.fillStyle = shade(col, -28); x.fillRect(X - w / 2, 0, w, s); x.fillStyle = shade(col, 16); x.globalAlpha = 0.3; for (let y = 0; y < s; y += 7) { x.fillRect(X - w / 2 - 3, y, 1.5, 4); x.fillRect(X + w / 2 + 1.5, y, 1.5, 4); } x.globalAlpha = 1; };
  seam(0.25); seam(0.75);
  if (kind === 'shirt') { // button placket
    x.fillStyle = shade(col, -18); x.fillRect(s * 0.5 - 10, 0, 20, s); x.fillStyle = shade(col, 14); x.fillRect(s * 0.5 - 1, 0, 2, s);
    for (let y = 30; y < s; y += 70) { x.fillStyle = shade(col, 35); x.beginPath(); x.arc(s * 0.5, y, 3.5, 0, 7); x.fill(); x.fillStyle = shade(col, -40); x.fillRect(s * 0.5 - 1, y - 1, 2, 2); }
  }
  if (kind === 'jacket') { // zip line + chest pockets
    x.fillStyle = '#1a1a1a'; x.fillRect(s * 0.5 - 3, 0, 6, s); x.fillStyle = '#7a7a74'; for (let y = 0; y < s; y += 4) x.fillRect(s * 0.5 - 2, y, 4, 2);
    for (const u of [0.4, 0.6]) { x.strokeStyle = shade(col, -30); x.lineWidth = 2; x.strokeRect(u * s - 26, s * 0.45, 52, 60); x.fillStyle = shade(col, -20); x.fillRect(u * s - 26, s * 0.45, 52, 10); }
  }
  if (kind === 'pants' || kind === 'pantsTop') { // inseam + topstitching
    x.strokeStyle = shade(col, 30); x.globalAlpha = 0.5; x.setLineDash([5, 4]); x.lineWidth = 1.5;
    for (const u of [0.22, 0.28, 0.72, 0.78]) { x.beginPath(); x.moveTo(u * s, 0); x.lineTo(u * s, s); x.stroke(); }
    x.setLineDash([]); x.globalAlpha = 1;
  }
  if (kind === 'pantsTop') { // fly, front pockets, back pockets, belt loops
    x.strokeStyle = shade(col, 30); x.lineWidth = 2; x.setLineDash([5, 4]);
    x.beginPath(); x.moveTo(s * 0.5, s); x.lineTo(s * 0.5, s * 0.45); x.quadraticCurveTo(s * 0.5, s * 0.35, s * 0.53, s * 0.33); x.stroke();
    for (const d of [-1, 1]) { x.beginPath(); x.moveTo(s * (0.5 + d * 0.06), s * 0.98); x.quadraticCurveTo(s * (0.5 + d * 0.13), s * 0.85, s * (0.5 + d * 0.17), s * 0.7); x.stroke(); }
    for (const u of [0.1, 0.9]) { x.strokeRect(u * s - 34, s * 0.42, 68, 80); }
    x.setLineDash([]);
    x.fillStyle = shade(col, -25); for (const u of [0.05, 0.2, 0.42, 0.58, 0.8, 0.95]) x.fillRect(u * s - 4, s * 0.88, 8, s * 0.12);
  }
  // grime at the hems, knees and cuffs
  const g1 = x.createLinearGradient(0, 0, 0, s); g1.addColorStop(0, 'rgba(20,16,12,0.35)'); g1.addColorStop(0.15, 'rgba(20,16,12,0)'); g1.addColorStop(0.85, 'rgba(20,16,12,0)'); g1.addColorStop(1, 'rgba(20,16,12,0.3)');
  x.fillStyle = g1; x.fillRect(0, 0, s, s);
  blotches(x, s, s, 10, '#1a1612', 20, 70, 0.3 + bloody * 0.15);
  // torn holes with frayed edges, showing skin / wounds underneath
  for (let i = 0; i < tears; i++) {
    const cx = sr(0.1, 0.9) * s, cy = sr(0.15, 0.85) * s, rx = sr(16, 40), ry = sr(10, 30);
    x.beginPath(); for (let a = 0; a <= 26; a++) { const t = a / 26 * Math.PI * 2, r = 1 + sr(-0.35, 0.35); const px = cx + Math.cos(t) * rx * r, py = cy + Math.sin(t) * ry * r; a ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath();
    x.fillStyle = shade(col, -45); x.lineWidth = 6; x.strokeStyle = shade(col, -45); x.stroke();
    x.fillStyle = skin; x.fill();
    x.save(); x.clip(); blotches(x, s, s, 6, '#5a0a08', 8, 22, 0.8); speckle(x, s, s, 400, ['#3a2a2a', '#6a1010'], 0.5, 2, 0.5); x.restore();
    x.strokeStyle = shade(col, 25); x.lineWidth = 1; for (let k = 0; k < 18; k++) { const t = sr(0, 6.28); x.beginPath(); x.moveTo(cx + Math.cos(t) * rx, cy + Math.sin(t) * ry); x.lineTo(cx + Math.cos(t) * rx * 0.8, cy + Math.sin(t) * ry * 0.8 + sr(-3, 3)); x.stroke(); }
  }
  // blood: soaked patches, drips running down, spatter
  if (bloody > 0) {
    blotches(x, s, s, Math.floor(8 * bloody), '#3a0303', 12, 60, 0.85);
    x.strokeStyle = '#3a0404'; for (let i = 0; i < Math.floor(14 * bloody); i++) { x.globalAlpha = sr(0.4, 0.8); x.lineWidth = sr(2, 5); const px = srand() * s, py = sr(0, 0.5) * s; x.beginPath(); x.moveTo(px, py); x.lineTo(px + sr(-6, 6), py + sr(40, 160)); x.stroke(); }
    x.globalAlpha = 1; speckle(x, s, s, Math.floor(500 * bloody), ['#2a0202', '#4a0606', '#5a0a0a'], 0.6, 3, 0.75);
  }
  const t = tex(c, false); cache.set(key, t); return t;
}
