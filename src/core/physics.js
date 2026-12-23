// Axis-aligned box collision world: circle-vs-box character sliding, ray casts, line of sight.
import * as THREE from 'three';

export class Physics {
  constructor() { this.boxes = []; }
  clear() { this.boxes.length = 0; }
  add(minX, minY, minZ, maxX, maxY, maxZ, opts = {}) {
    const b = { minX, minY, minZ, maxX, maxY, maxZ, enabled: true, los: true, bullets: true, walk: true, mat: 'hard', ...opts };
    this.boxes.push(b); return b;
  }
  remove(b) { const i = this.boxes.indexOf(b); if (i >= 0) this.boxes.splice(i, 1); }

  // push circle (pos.x,pos.z, radius r) out of all solid boxes. y range [pos.y, pos.y+h]
  resolve(pos, r, h = 1.7, ignore = null) {
    let hit = false;
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (const b of this.boxes) {
        if (!b.enabled || !b.walk || b === ignore) continue;
        if (b.maxY <= pos.y + 0.35 || b.minY >= pos.y + h) continue;
        if (pos.x + r <= b.minX || pos.x - r >= b.maxX || pos.z + r <= b.minZ || pos.z - r >= b.maxZ) continue;
        const cx = Math.max(b.minX, Math.min(pos.x, b.maxX)), cz = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
        let dx = pos.x - cx, dz = pos.z - cz; const d2 = dx * dx + dz * dz;
        if (d2 > 1e-8) {
          if (d2 >= r * r) continue;
          const d = Math.sqrt(d2), push = r - d; pos.x += dx / d * push; pos.z += dz / d * push;
        } else {
          // center inside box: push out through the nearest face
          const l = pos.x - b.minX, rr = b.maxX - pos.x, t = pos.z - b.minZ, bt = b.maxZ - pos.z, m = Math.min(l, rr, t, bt);
          if (m === l) pos.x = b.minX - r; else if (m === rr) pos.x = b.maxX + r; else if (m === t) pos.z = b.minZ - r; else pos.z = b.maxZ + r;
        }
        moved = hit = true;
      }
      if (!moved) break;
    }
    return hit;
  }
  move(pos, dx, dz, r, h = 1.7) {
    const len = Math.hypot(dx, dz), steps = Math.max(1, Math.ceil(len / (r * 0.7)));
    let hit = false;
    for (let i = 0; i < steps; i++) { pos.x += dx / steps; pos.z += dz / steps; hit = this.resolve(pos, r, h) || hit; }
    return hit;
  }
  // is a circle at (x,z) free?
  free(x, z, r, y = 0, h = 1.7) {
    for (const b of this.boxes) {
      if (!b.enabled || !b.walk) continue; if (b.maxY <= y + 0.35 || b.minY >= y + h) continue;
      const cx = Math.max(b.minX, Math.min(x, b.maxX)), cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return false;
    }
    return true;
  }
  // ray vs boxes. returns {dist, point, normal, box} or null
  raycast(o, d, maxDist = 100, filter = null) {
    let best = maxDist, bestBox = null, bestN = 0;
    const ix = 1 / (d.x || 1e-9), iy = 1 / (d.y || 1e-9), iz = 1 / (d.z || 1e-9);
    for (const b of this.boxes) {
      if (!b.enabled || (filter && !filter(b))) continue;
      let t1 = (b.minX - o.x) * ix, t2 = (b.maxX - o.x) * ix; let tmin = Math.min(t1, t2), tmax = Math.max(t1, t2), ax = 0;
      t1 = (b.minY - o.y) * iy; t2 = (b.maxY - o.y) * iy; let a = Math.min(t1, t2); if (a > tmin) { tmin = a; ax = 1; } tmax = Math.min(tmax, Math.max(t1, t2));
      t1 = (b.minZ - o.z) * iz; t2 = (b.maxZ - o.z) * iz; a = Math.min(t1, t2); if (a > tmin) { tmin = a; ax = 2; } tmax = Math.min(tmax, Math.max(t1, t2));
      if (tmax >= Math.max(tmin, 0) && tmin < best && tmin >= 0) { best = tmin; bestBox = b; bestN = ax; }
    }
    if (!bestBox) return null;
    const p = new THREE.Vector3(o.x + d.x * best, o.y + d.y * best, o.z + d.z * best);
    const n = new THREE.Vector3(); if (bestN === 0) n.x = -Math.sign(d.x); else if (bestN === 1) n.y = -Math.sign(d.y); else n.z = -Math.sign(d.z);
    return { dist: best, point: p, normal: n, box: bestBox };
  }
  los(a, b) {
    const d = new THREE.Vector3(b.x - a.x, (b.y ?? 1.5) - (a.y ?? 1.5), b.z - a.z), len = d.length(); if (len < 0.01) return true;
    d.divideScalar(len);
    return !this.raycast({ x: a.x, y: a.y ?? 1.5, z: a.z }, d, len - 0.05, bx => bx.los);
  }
}

// Grid A* pathfinding. Cells 0.5m. Doors are dynamic.
export class Nav {
  constructor(physics, minX, minZ, maxX, maxZ, cs = 0.5) {
    this.cs = cs; this.minX = minX; this.minZ = minZ;
    this.w = Math.ceil((maxX - minX) / cs); this.h = Math.ceil((maxZ - minZ) / cs);
    this.block = new Uint8Array(this.w * this.h); this.door = new Int16Array(this.w * this.h).fill(-1);
    this.doors = [];
    const r = 0.3;
    for (const b of physics.boxes) {
      if (!b.walk || b.maxY <= 0.35 || b.minY > 1.6) continue;
      const isDoor = b.doorRef != null;
      const x0 = Math.floor((b.minX - r - minX) / cs), x1 = Math.floor((b.maxX + r - minX) / cs);
      const z0 = Math.floor((b.minZ - r - minZ) / cs), z1 = Math.floor((b.maxZ + r - minZ) / cs);
      for (let z = Math.max(0, z0); z <= Math.min(this.h - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(this.w - 1, x1); x++) {
        const cx = minX + (x + 0.5) * cs, cz = minZ + (z + 0.5) * cs;
        const qx = Math.max(b.minX, Math.min(cx, b.maxX)), qz = Math.max(b.minZ, Math.min(cz, b.maxZ));
        if ((cx - qx) ** 2 + (cz - qz) ** 2 >= r * r) continue;
        if (isDoor) { if (!this.block[z * this.w + x]) this.door[z * this.w + x] = b.doorRef; }
        else { this.block[z * this.w + x] = 1; this.door[z * this.w + x] = -1; }
      }
    }
  }
  cell(x, z) { return [Math.floor((x - this.minX) / this.cs), Math.floor((z - this.minZ) / this.cs)]; }
  center(cx, cz) { return { x: this.minX + (cx + 0.5) * this.cs, z: this.minZ + (cz + 0.5) * this.cs }; }
  // cost: 0 blocked, 1 normal, >1 passable-with-bashing
  cost(i, canBash) {
    if (this.block[i]) return 0; const d = this.door[i];
    if (d < 0) return 1; const door = this.doors[d];
    if (!door || door.open || door.broken) return 1;
    return canBash && door.breakable ? 12 : 0;
  }
  walkable(x, z) { const [cx, cz] = this.cell(x, z); if (cx < 0 || cz < 0 || cx >= this.w || cz >= this.h) return false; return !this.block[cz * this.w + cx]; }
  nearestFree(cx, cz) {
    if (cx >= 0 && cz >= 0 && cx < this.w && cz < this.h && !this.block[cz * this.w + cx]) return [cx, cz];
    for (let r = 1; r < 6; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, z = cz + dz; if (x >= 0 && z >= 0 && x < this.w && z < this.h && !this.block[z * this.w + x]) return [x, z];
    }
    return null;
  }
  // straight-line walkability across grid (for path smoothing)
  lineClear(ax, az, bx, bz, canBash) {
    const dx = bx - ax, dz = bz - az, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) * 2) + 1;
    for (let i = 0; i <= n; i++) {
      const x = ax + dx * i / n, z = az + dz * i / n;
      for (const [ox, oz] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
        const cx = Math.floor(x + ox * 0.6), cz = Math.floor(z + oz * 0.6);
        if (cx < 0 || cz < 0 || cx >= this.w || cz >= this.h) return false;
        if (this.cost(cz * this.w + cx, canBash) !== 1) return false;
      }
    }
    return true;
  }
  find(fx, fz, tx, tz, canBash = false, maxNodes = 5000) {
    const s0 = this.cell(fx, fz), t0 = this.cell(tx, tz);
    const s = this.nearestFree(s0[0], s0[1]), t = this.nearestFree(t0[0], t0[1]); if (!s || !t) return null;
    const W = this.w, start = s[1] * W + s[0], goal = t[1] * W + t[0];
    if (start === goal) return [{ x: tx, z: tz }];
    const g = new Map(), came = new Map(), heap = [[0, start]]; g.set(start, 0);
    const hx = t[0], hz = t[1]; let n = 0, best = start, bestH = 1e9;
    const push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    let found = false;
    while (heap.length && n++ < maxNodes) {
      const [, cur] = pop(); if (cur === goal) { found = true; break; }
      const cx = cur % W, cz = (cur / W) | 0, gc = g.get(cur);
      const h = Math.hypot(cx - hx, cz - hz); if (h < bestH) { bestH = h; best = cur; }
      for (const [dx, dz, dc] of dirs) {
        const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= this.h) continue;
        const ni = nz * W + nx, c = this.cost(ni, canBash); if (!c) continue;
        if (dx && dz && (!this.cost(cz * W + nx, canBash) || !this.cost(nz * W + cx, canBash))) continue; // no corner cutting
        const ng = gc + dc * c; if (g.has(ni) && g.get(ni) <= ng) continue;
        g.set(ni, ng); came.set(ni, cur); push(ng + Math.hypot(nx - hx, nz - hz), ni);
      }
    }
    let end = found ? goal : best; if (end === start) return null;
    const cells = []; while (end !== undefined && end !== start) { cells.push(end); end = came.get(end); } cells.reverse();
    // convert to points (grid units) and smooth
    const pts = cells.map(i => [i % W + 0.5, ((i / W) | 0) + 0.5]);
    const out = []; let ax = s[0] + 0.5, az = s[1] + 0.5, k = 0;
    while (k < pts.length) {
      let j = pts.length - 1; while (j > k && !this.lineClear(ax, az, pts[j][0], pts[j][1], false)) j--;
      out.push(pts[j]); ax = pts[j][0]; az = pts[j][1]; k = j + 1;
    }
    const res = out.map(([x, z]) => ({ x: this.minX + x * this.cs, z: this.minZ + z * this.cs }));
    if (found) res[res.length - 1] = { x: tx, z: tz };
    return res;
  }
}
