// Sculpted procedural anatomy: body sections, limbs, a deformable head with a hinged jaw,
// eyes with lids, ears, hair caps, five-finger hands and shoes. Everything is generated
// from code (no external assets) and cached, so many characters can share geometry.
import * as THREE from 'three';

const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);

// ---------------------------------------------------------------- body sections
/**
 * Closed tube through a list of rings, bottom to top.
 * ring: [y, halfWidth, frontDepth, backDepth, zShift=0, xShift=0]
 * The cross-section is a superellipse (n=2 → ellipse, larger → boxier).
 */
export function sectionGeo(rings, { seg = 26, n = 2.3, inflate = 0, cap = true, wrinkle = null } = {}) {
  rings = [...rings].sort((a, b) => a[0] - b[0]);
  const R = rings.length, pos = [], uv = [], idx = [], e = 2 / n;
  for (let i = 0; i < R; i++) {
    const [y, hw, df, db, zs = 0, xs = 0] = rings[i];
    for (let j = 0; j <= seg; j++) {
      // start the seam at the back (-z) where it is least visible
      const a = -Math.PI / 2 + j / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      // cloth folds: creases around the limb, strongest where wrinkle.at says (joints, hems)
      let k = 1;
      if (wrinkle) { const w = wrinkle(y, j / seg); k = 1 + w; }
      const x = spow(c, e) * (hw + inflate) * k + xs, z = spow(s, e) * ((s >= 0 ? df : db) + inflate) * k + zs;
      pos.push(x, y, z); uv.push(j / seg, i / (R - 1));
    }
  }
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j, b = a + seg + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  if (cap) {
    const bot = pos.length / 3, [y0, , , , z0 = 0, x0 = 0] = rings[0]; pos.push(x0, y0, z0); uv.push(0.5, 0);
    const top = pos.length / 3, [y1, , , , z1 = 0, x1 = 0] = rings[R - 1]; pos.push(x1, y1, z1); uv.push(0.5, 1);
    const tOff = (R - 1) * (seg + 1);
    for (let j = 0; j < seg; j++) { idx.push(bot, j, j + 1); idx.push(top, tOff + j + 1, tOff + j); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // weld the seam normals so there is no shading crease
  const nr = g.attributes.normal;
  for (let i = 0; i < R; i++) {
    const a = i * (seg + 1), b = a + seg;
    const nx = nr.getX(a) + nr.getX(b), ny = nr.getY(a) + nr.getY(b), nz = nr.getZ(a) + nr.getZ(b), l = Math.hypot(nx, ny, nz) || 1;
    nr.setXYZ(a, nx / l, ny / l, nz / l); nr.setXYZ(b, nx / l, ny / l, nz / l);
  }
  return g;
}
// round limb along -Y from the joint: profile [[y, r], ...]; ell = depth/width ratio
export function limbGeo(key, profile, ell = 1, seg = 18) {
  return memo('limb' + key + ell, () => sectionGeo(profile.map(([y, r]) => [y, r, r * ell, r * ell]), { seg, n: 2 }));
}

// ---------------------------------------------------------------- torso presets
export function torsoParts(female) {
  return memo('torso' + female, () => {
    const f = female ? 1 : 0;
    // pelvis (hips joint local)
    const pelvis = sectionGeo([
      [-0.125, 0.05, 0.05, 0.05], [-0.105, 0.11 + f * 0.01, 0.075, 0.085], [-0.06, 0.15 + f * 0.018, 0.092, 0.108 + f * 0.01], [0.0, 0.158 + f * 0.016, 0.098, 0.108 + f * 0.008],
      [0.06, 0.155 + f * 0.004, 0.1, 0.103], [0.11, 0.148 - f * 0.01, 0.098, 0.096],
    ], { n: 2.2 });
    // abdomen (spine joint local)
    const abdomen = sectionGeo([
      [-0.04, 0.15 - f * 0.012, 0.1, 0.096], [0.05, 0.144 - f * 0.02, 0.098, 0.09], [0.14, 0.146 - f * 0.018, 0.102, 0.092], [0.24, 0.155 - f * 0.012, 0.108, 0.096],
    ], { n: 2.2 });
    // chest (chest joint local): ribcage, pecs/bust, trapezius slope into the neck
    const chest = sectionGeo([
      [-0.06, 0.152 - f * 0.012, 0.104, 0.096], [0.03, 0.162 - f * 0.01, 0.116 + f * 0.012, 0.102], [0.1, 0.172 - f * 0.012, 0.128 + f * 0.026, 0.106, 0.004],
      [0.17, 0.178 - f * 0.014, 0.126 + f * 0.016, 0.11, 0.004], [0.235, 0.188 - f * 0.016, 0.112, 0.106], [0.285, 0.196 - f * 0.018, 0.098, 0.098],
      [0.32, 0.18 - f * 0.018, 0.084, 0.088], [0.35, 0.13 - f * 0.012, 0.07, 0.074], [0.375, 0.085, 0.062, 0.064], [0.4, 0.062, 0.056, 0.058],
    ], { n: 2.35 });
    return { pelvis, abdomen, chest };
  });
}
// a thin band hugging a torso section (stripes, belts, hems)
export function bandGeo(rings, y0, y1, inflate = 0.006) {
  const lerpRing = y => {
    const r = [...rings].sort((a, b) => a[0] - b[0]); let i = 0; while (i < r.length - 2 && r[i + 1][0] < y) i++;
    const a = r[i], b = r[i + 1], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
    return a.map((v, k) => k === 0 ? y : v + ((b[k] ?? 0) - v) * t);
  };
  return sectionGeo([lerpRing(y0), lerpRing(y1)], { inflate, cap: false });
}

// ---------------------------------------------------------------- limbs
export const LIMBS = {
  upperArm: (W = 1) => limbGeo('ua' + W, [[0.035, 0.0], [0.03, 0.045], [0.0, 0.058 * W], [-0.07, 0.057 * W], [-0.16, 0.051 * W], [-0.25, 0.044 * W], [-0.3, 0.041 * W], [-0.325, 0.03], [-0.335, 0]], 0.92),
  foreArm: (W = 1) => limbGeo('fa' + W, [[0.02, 0], [0.012, 0.036], [-0.01, 0.044 * W], [-0.07, 0.047 * W], [-0.15, 0.04 * W], [-0.23, 0.031 * W], [-0.27, 0.028], [-0.285, 0]], 0.82),
  thigh: (W = 1, female = false) => limbGeo('th' + W + female, [[0.07, 0], [0.06, 0.06], [0.03, 0.08 * W * (female ? 1.05 : 1)], [-0.08, 0.082 * W], [-0.22, 0.074 * W], [-0.36, 0.06 * W], [-0.44, 0.053], [-0.47, 0.04], [-0.48, 0]], 0.96),
  shin: (W = 1) => limbGeo('sh' + W, [[0.03, 0], [0.02, 0.048], [-0.02, 0.055 * W], [-0.1, 0.061 * W], [-0.2, 0.052 * W], [-0.33, 0.039 * W], [-0.43, 0.034], [-0.46, 0.03], [-0.47, 0]], 0.95),
  neck: (female) => limbGeo('neck' + !!female, [[-0.05, 0], [-0.04, female ? 0.056 : 0.064], [0.03, female ? 0.05 : 0.058], [0.1, female ? 0.048 : 0.055], [0.12, 0]], 1.04),
};
// Same limbs in cloth: denser rings and fabric folds (bunching at the joint and the hem).
function resample(profile, step = 0.008) {
  const out = []; const p = [...profile].sort((a, b) => b[0] - a[0]);
  for (let i = 0; i < p.length - 1; i++) { const [y0, r0] = p[i], [y1, r1] = p[i + 1]; const n = Math.max(1, Math.ceil((y0 - y1) / step)); for (let k = 0; k < n; k++) { const t = k / n; out.push([y0 + (y1 - y0) * t, r0 + (r1 - r0) * t]); } }
  out.push(p[p.length - 1]); return out;
}
const foldFn = (seed, zones, amp) => (y, u) => {
  let w = 0;
  for (const [yc, width, a] of zones) { const env = Math.exp(-(((y - yc) / width) ** 2)); w += env * a * (Math.sin(y * 120 + Math.sin(u * 6.283 * 2 + seed) * 2.2) * 0.6 + Math.sin(u * 6.283 * 3 + y * 90 + seed) * 0.4); }
  return w * amp + Math.sin(u * 6.283 * 2 + y * 25 + seed) * 0.012 * amp; // loose drape everywhere
};
export function clothLimb(name, profile, ell, zones, amp = 1, seg = 22) {
  return memo('cl' + name + ell + amp, () => {
    const prof = resample(profile).map(([y, r]) => { const k = y > -0.03 ? 1.02 : 1.06; return [y, r * k, r * k * ell, r * k * ell]; }); // cloth sits slightly off the skin
    return sectionGeo(prof, { seg, n: 2, wrinkle: foldFn(name.length * 1.7, zones, amp) });
  });
}
export const CLOTH = {
  upperArm: (W = 1) => clothLimb('ua' + W, [[0.035, 0.0], [0.03, 0.045], [0.0, 0.058 * W], [-0.07, 0.057 * W], [-0.16, 0.051 * W], [-0.25, 0.046 * W], [-0.3, 0.044 * W], [-0.325, 0.032], [-0.335, 0]], 0.92, [[-0.28, 0.05, 0.06], [-0.05, 0.05, 0.025]]),
  foreArm: (W = 1) => clothLimb('fa' + W, [[0.02, 0], [0.012, 0.038], [-0.01, 0.046 * W], [-0.07, 0.048 * W], [-0.15, 0.043 * W], [-0.21, 0.038 * W], [-0.235, 0.037], [-0.25, 0]], 0.84, [[0.0, 0.04, 0.06], [-0.2, 0.035, 0.07]]),
  thigh: (W = 1, female = false) => clothLimb('th' + W + female, [[0.07, 0], [0.06, 0.062], [0.03, 0.082 * W * (female ? 1.05 : 1)], [-0.08, 0.084 * W], [-0.22, 0.077 * W], [-0.36, 0.064 * W], [-0.44, 0.058], [-0.47, 0.045], [-0.48, 0]], 0.96, [[0.0, 0.06, 0.035], [-0.42, 0.05, 0.05]]),
  shin: (W = 1) => clothLimb('sh' + W, [[0.03, 0], [0.02, 0.052], [-0.02, 0.06 * W], [-0.1, 0.064 * W], [-0.2, 0.058 * W], [-0.33, 0.052 * W], [-0.4, 0.052], [-0.43, 0.05], [-0.44, 0]], 0.95, [[0.0, 0.05, 0.05], [-0.38, 0.05, 0.08]]),
};

// clothing cuff ring around a limb at height y
export function cuffGeo(r, h = 0.025) { return memo('cuff' + r + h, () => sectionGeo([[-h / 2, r, r, r], [h / 2, r, r, r]], { seg: 16, n: 2 })); }

// ---------------------------------------------------------------- head
const HEAD = { sx: 0.098, sy: 0.124, sz: 0.112, oy: 0.1, oz: 0.005 };
export const HEAD_DIM = HEAD;
function faceBumps(o) {
  const male = !o.female, z = !!o.zombie, B = [];
  const add = (c, s, a) => B.push({ c, s, a });
  for (const sx of [-1, 1]) {
    add([sx * 0.36, 0.12, 0.9], [0.18, 0.13, 0.3], z ? -0.13 : -0.075);          // eye sockets
    add([sx * 0.33, 0.3, 0.92], [0.24, 0.075, 0.3], male ? 0.06 : 0.04);          // brow ridge
    add([sx * 0.12, -0.25, 0.95], [0.08, 0.07, 0.2], 0.075);                       // nose wings
    add([sx * 0.6, -0.02, 0.72], [0.2, 0.14, 0.25], z ? 0.06 : 0.032);            // cheekbones
    add([sx * 0.55, -0.36, 0.7], [0.18, 0.16, 0.25], z ? -0.11 : (o.female ? 0.01 : -0.012)); // cheeks (gaunt when infected)
    add([sx * 0.86, 0.25, 0.3], [0.15, 0.2, 0.3], z ? -0.05 : -0.03);                          // temples
    add([sx * 0.72, -0.62, 0.15], [0.15, 0.14, 0.3], male ? 0.05 : 0.02);         // jaw angle
  }
  add([0, 0.06, 1], [0.08, 0.24, 0.3], 0.09);        // nose bridge
  add([0, -0.22, 1], [0.1, 0.09, 0.3], z && o.variant % 4 === 1 ? 0.04 : (o.female ? 0.15 : 0.18) + (o.variant % 3) * 0.02);  // nose tip (rotted away on some infected)
  add([0, -0.27, 0.98], [0.07, 0.05, 0.25], 0.04);  // nose base
  add([0, -0.36, 0.98], [0.05, 0.035, 0.2], -0.02);  // philtrum
  add([0, -0.44, 0.96], [0.17, 0.045, 0.25], o.female ? 0.085 : 0.06);   // upper lip
  add([0, -0.5, 0.96], [0.2, 0.016, 0.25], -0.04);   // mouth line
  add([0, -0.57, 0.95], [0.14, 0.05, 0.25], o.female ? 0.08 : 0.06);   // lower lip
  add([0, -0.82, 0.84], [0.2, 0.12, 0.3], male ? 0.1 : 0.075);           // chin
  add([0, 0.25, -0.9], [0.6, 0.5, 0.4], 0.05);       // occiput
  add([0, 0.75, 0.4], [0.5, 0.25, 0.5], 0.02);       // forehead dome
  return B;
}
function deform(x, y, z, bumps, o) {
  let r = 1;
  for (const b of bumps) {
    const dx = (x - b.c[0]) / b.s[0], dy = (y - b.c[1]) / b.s[1], dz = (z - b.c[2]) / b.s[2];
    const d2 = dx * dx + dy * dy + dz * dz; if (d2 < 9) r += b.a * Math.exp(-d2);
  }
  let X = x * r, Y = y * r, Z = z * r;
  // narrow the jaw/cheeks toward the chin, tuck the neck side of the jaw
  const k = sstep(-0.1, -0.95, y);
  X *= 1 - (o.female ? 0.33 : 0.25) * k;
  if (z < 0.2) Z = Z * (1 - 0.3 * k * sstep(0.2, -0.6, z));
  // bring the lower face forward (a sphere recedes too fast below the nose)
  if (z > 0 && y < 0) Z += (o.zombie ? 0.3 : 0.42) * z * z * sstep(0, -0.8, y) * (1 - sstep(-0.88, -1, y));
  // flatten the face plane slightly
  if (z > 0) Z = spow(Z, 0.92);
  return [X * HEAD.sx, Y * HEAD.sy, Z * HEAD.sz];
}
// where the lower jaw separates from the skull (unit-sphere coords)
const inJaw = (x, y, z) => z > -0.15 && y < -0.5 + 0.16 * (1 - z) - (Math.abs(x) > 0.6 ? 0.05 : 0);

/** head + jaw geometry with vertex colours (lips, blush, stubble, sunken eyes) */
export function headGeos(o) {
  const key = `head${o.female ? 'f' : 'm'}${o.zombie ? 'z' + (o.variant % 4) : o.variant % 3}${o.stubble ? 's' : ''}`;
  return memo(key, () => {
    const base = new THREE.SphereGeometry(1, 64, 48);
    const bumps = faceBumps(o), bp = base.attributes.position;
    const bunit = new Float32Array(bp.count * 3), bcol = new Float32Array(bp.count * 3);
    const lipC = o.zombie ? [0.5, 0.4, 0.5] : o.female ? [0.72, 0.38, 0.4] : [0.78, 0.52, 0.5];
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i); bunit.set([x, y, z], i * 3);
      const [X, Y, Z] = deform(x, y, z, bumps, o); bp.setXYZ(i, X, Y + HEAD.oy, Z + HEAD.oz);
      let c = [1, 1, 1];
      const mix = (t, k) => { c = c.map((v, j) => v + (t[j] - v) * k); };
      const g = (cx, cy, cz, sx, sy, sz) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2 + ((z - cz) / sz) ** 2));
      mix(lipC, Math.min(1, g(0, -0.44, 0.96, 0.16, 0.05, 0.25) + g(0, -0.57, 0.95, 0.13, 0.055, 0.25)) * 0.9);
      if (!o.zombie) for (const sx of [-1, 1]) mix([1, 0.8, 0.76], g(sx * 0.5, -0.18, 0.8, 0.22, 0.2, 0.3) * 0.35);
      for (const sx of [-1, 1]) mix(o.zombie ? [0.42, 0.36, 0.42] : [0.86, 0.78, 0.78], g(sx * 0.36, 0.08, 0.9, 0.2, 0.15, 0.3) * (o.zombie ? 0.9 : 0.5));
      // painted features: eyebrows, mouth line, nostril shadows, lash line
      if (!(o.zombie && o.variant % 4 === 0)) for (const sx of [-1, 1]) {
        const bx = sx * x; // mirrored so both brows arch outward
        const browY = 0.335 + 0.05 * Math.exp(-(((bx - 0.3) / 0.14) ** 2)) - 0.06 * sstep(0.35, 0.6, bx);
        const w = 1.15 * Math.exp(-(((y - browY) / 0.026) ** 2)) * sstep(0.06, 0.12, bx) * (1 - sstep(0.55, 0.66, bx)) * sstep(0.6, 0.8, z);
        mix(o.zombie ? [0.3, 0.28, 0.27] : [0.2, 0.15, 0.12], Math.min(1, w * (o.female ? 0.85 : 1)));
      }
      mix(o.zombie ? [0.15, 0.05, 0.05] : [0.32, 0.16, 0.15], g(0, -0.505, 0.97, 0.15, 0.014, 0.3) * 0.9);      // mouth line
      for (const sx of [-1, 1]) mix([0.25, 0.14, 0.13], g(sx * 0.075, -0.3, 0.96, 0.035, 0.025, 0.12) * 0.85); // nostrils
      for (const sx of [-1, 1]) mix(o.zombie ? [0.3, 0.25, 0.28] : [0.35, 0.28, 0.27], g(sx * 0.36, 0.2, 0.9, 0.12, 0.022, 0.3) * 0.5); // lash line
      if (o.zombie) {
        // blood from the mouth down the chin, dark veins, rotten nose
        if (o.variant % 2 === 0) mix([0.35, 0.04, 0.03], Math.min(1, g(0, -0.62, 0.9, 0.22, 0.18, 0.3) * 0.9 + g(0.1, -0.85, 0.75, 0.1, 0.2, 0.4) * 0.8));
        const vein = Math.pow(Math.max(0, Math.sin(x * 38 + Math.sin(y * 21) * 2.5) * Math.sin(y * 17 + z * 9)), 18);
        mix([0.28, 0.24, 0.36], Math.min(0.75, vein * 1.4));
        if (o.variant % 4 === 1) mix([0.25, 0.06, 0.05], g(0, -0.22, 1, 0.14, 0.12, 0.3));
        mix([0.5, 0.12, 0.1], g(0, -0.5, 0.96, 0.22, 0.05, 0.3) * 0.7); // raw gums at the lips
      }
      if (o.stubble && z > 0.05 && y < -0.3) mix([0.72, 0.7, 0.72], sstep(-0.3, -0.5, y) * sstep(0.05, 0.4, z) * (1 - g(0, -0.5, 0.96, 0.16, 0.1, 0.3)) * 0.8);
      bcol.set(c, i * 3);
    }
    base.setAttribute('color', new THREE.Float32BufferAttribute(bcol, 3));
    base.setAttribute('unit', new THREE.Float32BufferAttribute(bunit, 3));
    base.computeVertexNormals();
    // weld normals across the sphere's UV seam (duplicate vertices at the back)
    { const nr = base.attributes.normal, map = new Map();
      for (let i = 0; i < bp.count; i++) { const k = `${bp.getX(i).toFixed(5)},${bp.getY(i).toFixed(5)},${bp.getZ(i).toFixed(5)}`; if (!map.has(k)) map.set(k, []); map.get(k).push(i); }
      for (const ids of map.values()) if (ids.length > 1) { let x = 0, y = 0, z = 0; for (const i of ids) { x += nr.getX(i); y += nr.getY(i); z += nr.getZ(i); } const l = Math.hypot(x, y, z) || 1; for (const i of ids) nr.setXYZ(i, x / l, y / l, z / l); } }
    const src = base.toNonIndexed(), p = src.attributes.position, n = p.count, unit = src.attributes.unit.array, col = src.attributes.color.array;
    // split triangles into skull and jaw by centroid
    const split = jaw => {
      const P = [], N = [], C = [], U = [], nn = src.attributes.normal, uv = src.attributes.uv;
      for (let t = 0; t < n; t += 3) {
        const cx = (unit[t * 3] + unit[t * 3 + 3] + unit[t * 3 + 6]) / 3, cy = (unit[t * 3 + 1] + unit[t * 3 + 4] + unit[t * 3 + 7]) / 3, cz = (unit[t * 3 + 2] + unit[t * 3 + 5] + unit[t * 3 + 8]) / 3;
        if (inJaw(cx, cy, cz) !== jaw) continue;
        for (let v = t; v < t + 3; v++) { P.push(p.getX(v), p.getY(v), p.getZ(v)); N.push(nn.getX(v), nn.getY(v), nn.getZ(v)); C.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]); U.push(uv.getX(v), uv.getY(v)); }
      }
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      gg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      return gg;
    };
    return { skull: split(false), jaw: split(true) };
  });
}
/** convert a point on the unit head sphere to head-joint space */
export function headPoint(x, y, z, o = {}) { const [X, Y, Z] = deform(x, y, z, faceBumps({ variant: 0, ...o }), o); return new THREE.Vector3(X, Y + HEAD.oy, Z + HEAD.oz); }

/** hair cap that follows the skull, with a hairline. style: short | pony | bun | long | buzz | patchy */
export function hairGeo(style, o = {}) {
  return memo('hair' + style + (o.female ? 'f' : 'm') + (o.wavy ? 'w' : ''), () => {
    const g = new THREE.SphereGeometry(1, 96, 62, 0, Math.PI * 2, 0, Math.PI * 0.86), p = g.attributes.position, alpha = [];  // bottom of the sphere is never hair
    const bumps = [{ c: [0, 0.25, -0.9], s: [0.6, 0.5, 0.4], a: 0.05 }, { c: [0, 0.75, 0.4], s: [0.5, 0.25, 0.5], a: 0.02 }];
    const vol = style === 'buzz' || style === 'patchy' ? 1.018 : style === 'short' ? 1.04 : 1.06;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const th = Math.atan2(x, z), f = Math.cos(th); // 1 = front, -1 = back
      let lim = f > 0 ? 0.08 + (0.62 - (o.female ? 0.04 : 0)) * Math.pow(f, 1.1) : 0.08 - (style === 'long' ? 1.05 : style === 'buzz' ? 0.5 : 0.68) * Math.pow(-f, 1.1);
      // temples recede a little (smoothly)
      lim += 0.05 * Math.max(0, f - 0.5) * 2 * Math.exp(-(((Math.abs(x) - 0.42) / 0.15) ** 2));
      if (style === 'long') lim = Math.min(lim, -0.45 + 0.9 * sstep(0.3, 0.75, f)) + (o.wavy ? 0.05 * Math.sin(th * 9) : 0); // hair falls past the ears, uneven ends
      if (style === 'short') lim += 0.04 * sstep(0.7, 1, f);
      let cov = sstep(lim - 0.08, lim + 0.14, y);   // 0 = scalp, 1 = full hair volume
      if (style === 'patchy') cov *= sstep(-0.6, -0.2, Math.sin(x * 13) + Math.cos(z * 11 + y * 7));
      const swell = 1 + (vol - 1) * (0.6 + 0.4 * Math.max(0, y));
      const [X, Y, Z] = deform(x, y, z, bumps, o);
      // waves / clumps: strands grouped into locks that ripple down the head
      const wave = o.wavy ? (Math.sin(th * 15 + Math.sin(y * 9) * 1.6) * 0.012 + Math.sin(y * 22 + th * 4) * 0.008) * cov : Math.sin(th * 26) * 0.004 * cov;
      const k = cov < 0.01 ? 0.86 : 1.008 + (swell - 1.008) * cov + wave;   // fully bald areas tuck inside the skull
      let yy = Y * k; if (style === 'long' && y < 0 && f < 0.6) yy -= 0.02 * (-y) * cov;
      p.setXYZ(i, X * k, yy + HEAD.oy + 0.004 * cov, Z * k + HEAD.oz - 0.004 * cov);
      alpha.push(1, 1, 1, sstep(0.05, 0.75, cov));
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(alpha, 4));
    g.computeVertexNormals(); return g;
  });
}

/** A tapered lock of hair following a wavy path. pts: control points (head space). */
export function lockGeo(key, pts, r0 = 0.012, { seg = 28, radial = 7, taper = 0.85, flat = 0.55 } = {}) {
  return memo('lock' + key, () => {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(curve, seg, r0, radial, false), p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, c); const sc = 1 - taper * Math.pow(i / seg, 1.3);
      for (let j = 0; j <= radial; j++) {
        const idx = i * (radial + 1) + j; v.fromBufferAttribute(p, idx).sub(c);
        v.multiplyScalar(sc); v.z *= flat; // flattened ribbon-like lock
        p.setXYZ(idx, c.x + v.x, c.y + v.y, c.z + v.z);
      }
    }
    g.computeVertexNormals(); return g;
  });
}
/** wavy path from a root point hanging down/outward */
export function wavyPath(root, dir, len, waves = 2.5, amp = 0.014, phase = 0, n = 9) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), w = Math.sin(t * Math.PI * 2 * waves + phase) * amp * Math.min(1, t * 3);
    pts.push([root[0] + dir[0] * t * len + w * (dir[2] !== 0 ? 1 : 0.4), root[1] + dir[1] * t * len - 0.08 * t * t * len, root[2] + dir[2] * t * len + w * 0.6]);
  }
  return pts;
}

// ---------------------------------------------------------------- eyes, ears, brows
export function eyeParts() {
  return memo('eye', () => ({
    ball: new THREE.SphereGeometry(0.0125, 16, 12),
    iris: (() => { const g = new THREE.SphereGeometry(0.01265, 18, 6, 0, Math.PI * 2, 0, 0.5); g.rotateX(Math.PI / 2); return g; })(),
    pupil: (() => { const g = new THREE.SphereGeometry(0.0128, 14, 4, 0, Math.PI * 2, 0, 0.2); g.rotateX(Math.PI / 2); return g; })(),
    upperLid: new THREE.SphereGeometry(0.0137, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.44),
    lowerLid: (() => { const g = new THREE.SphereGeometry(0.0134, 18, 6, 0, Math.PI * 2, 0, Math.PI * 0.3); g.rotateX(Math.PI); return g; })(),
  }));
}
export function earGeo() {
  return memo('ear', () => {
    const lobe = new THREE.SphereGeometry(1, 14, 10); lobe.scale(0.009, 0.03, 0.02);
    const rim = new THREE.TorusGeometry(0.019, 0.0048, 6, 14, Math.PI * 1.5); rim.rotateY(Math.PI / 2); rim.rotateX(-Math.PI * 0.6); rim.translate(0.004, 0.002, -0.002);
    return [lobe, rim];
  });
}
export function browGeo() { return memo('brow', () => { const g = new THREE.TorusGeometry(0.042, 0.0042, 5, 10, 0.75); g.rotateZ(Math.PI / 2 - 0.375); g.scale(1, 1, 0.45); return g; }); }

// ---------------------------------------------------------------- hands & feet
export function roundBox(w, h, d, r, seg = 4) {
  return memo(`rb${w}_${h}_${d}_${r}_${seg}`, () => {
    const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
    const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); c.set(Math.max(-ix, Math.min(ix, v.x)), Math.max(-iy, Math.min(iy, v.y)), Math.max(-iz, Math.min(iz, v.z)));
      v.sub(c); if (v.lengthSq() > 0) v.setLength(r); v.add(c); p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return g;
  });
}
const fingerSeg = (r, len) => memo(`fs${r}_${len}`, () => { const g = new THREE.CapsuleGeometry(r, len, 3, 8); g.translate(0, -len / 2 - r * 0.6, 0); return g; });
/**
 * Five-finger hand hanging along -Y from the wrist. s = side (+1 left, -1 right).
 * Palm faces the body (-s·x); thumb points forward (+z). curl 0..1.
 */
export function buildHand(mat, s, { female = false, curl = 0.4, claw = false, nailMat = null } = {}) {
  const hand = new THREE.Group(), k = female ? 0.92 : 1;
  const palm = new THREE.Mesh(roundBox(0.027 * k, 0.088 * k, 0.074 * k, 0.011), mat); palm.position.set(0, -0.05 * k, 0.002); hand.add(palm);
  const lens = [[0.024, 0.02, 0.017], [0.027, 0.022, 0.018], [0.026, 0.021, 0.017], [0.02, 0.017, 0.014]];
  for (let i = 0; i < 4; i++) {
    const r = (i === 3 ? 0.0072 : 0.0083) * k, zf = (0.026 - i * 0.0175) * k;
    let parent = new THREE.Group(); parent.position.set(0, -0.092 * k, zf); hand.add(parent);
    const bend = (claw ? 0.15 : curl * 0.55) + i * 0.04;
    parent.rotation.z = -s * bend;
    for (let j = 0; j < 3; j++) {
      const L = lens[i][j] * k, m = new THREE.Mesh(fingerSeg(r * (1 - j * 0.1), L), mat); parent.add(m);
      if (j === 2 && nailMat) { const nl = new THREE.Mesh(claw ? roundBox(0.004, 0.022, 0.011, 0.0018, 2) : roundBox(0.003, 0.011, 0.012, 0.0015, 2), nailMat); nl.position.set(-s * r * (claw ? 0.55 : 0.75), -L * 0.6 - r - (claw ? 0.008 : 0), 0); nl.rotation.z = claw ? -s * 0.35 : 0; m.add(nl); }
      if (j < 2) { const nx = new THREE.Group(); nx.position.y = -L - r * 1.2; nx.rotation.z = -s * (claw ? 0.5 : curl * 0.7); parent.add(nx); parent = nx; }
    }
  }
  // thumb: from the base of the palm, angled forward and down
  const tb = new THREE.Group(); tb.position.set(-s * 0.006, -0.03 * k, 0.034 * k); tb.rotation.set(0.75, s * 0.2, -s * (0.3 + curl * 0.3)); hand.add(tb);
  tb.add(new THREE.Mesh(fingerSeg(0.0095 * k, 0.026 * k), mat));
  const t2 = new THREE.Group(); t2.position.y = -0.037 * k; t2.rotation.z = -s * (0.2 + curl * 0.4); tb.add(t2); t2.add(new THREE.Mesh(fingerSeg(0.0085 * k, 0.02 * k), mat));
  hand.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return hand;
}
export function shoeGeo(style = 'shoe') {
  return memo('shoe' + style, () => {
    const g = roundBox(0.096, 0.075, 0.255, 0.03, 6).clone(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const toe = sstep(0.0, 0.13, z), heel = sstep(-0.05, -0.13, z);
      x *= 1 - 0.18 * toe + (x > 0 ? 0.04 : 0) * toe;    // tapered toe box
      if (y > 0) y *= 1 - 0.55 * toe;                       // low toe, higher instep
      if (y > 0 && z < 0.02) y += 0.012 * (1 - heel);       // ankle collar
      z += heel * 0.006;
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals(); return g;
  });
}
export function soleGeo() { return memo('sole', () => roundBox(0.102, 0.022, 0.262, 0.009, 3)); }
