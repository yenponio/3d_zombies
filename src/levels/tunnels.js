// Chapter 4 — Below Halvern (storm drains + Veyra parking)
import * as THREE from 'three';
import { G } from '../globals.js';
import { Cutscene as CS, Horror } from '../game/cutscene.js';

const S = 0xa0c0a0, O = 0xffa050;
export default {
  id: 'tunnels', name: 'Storm Drains', chapter: 4, W: 50, H: 42, wallH: 4, hum: 0.02,
  fog: { color: 0x020403, density: 0.085 }, ambient: { sky: 0x18221a, ground: 0x050605, i: 0.22 },
  carve(g) {
    g.rect(2, 1, 8, 6, 'e'); g.set(4, 0, '1', 2);
    g.rect(2, 7, 29, 8, 'k'); g.rect(2, 9, 29, 13, 'w'); g.rect(2, 14, 29, 15, 'k');
    g.set(30, 7, '2', 9, true); g.rect(31, 7, 47, 15, 'x');
    g.rect(10, 1, 20, 5, 'v'); g.set(14, 6, 'D');
    g.rect(22, 1, 28, 5, 's'); g.set(25, 6, '5');
    g.rect(4, 17, 14, 25, 'p'); g.set(8, 16, 'D'); g.set(8, 26, 'D');
    g.rect(16, 17, 28, 25, 'u'); g.set(20, 16, 'D'); g.set(22, 26, 'D');
    g.rect(2, 27, 36, 38, 'q');
    g.rect(38, 17, 47, 30, 'f'); g.set(42, 16, 'D', 2); g.set(37, 29, '3', 2, true); g.set(42, 31, '9', 2);
  },
  rooms: {
    e: { name: 'Drain Access', floor: 'concrete', wall: 'sewer' },
    k: { name: 'Storm Channel C', floor: 'metal', wall: 'sewer', h: 5, fixedCam: [28.5, 4.4, 14.5] },
    w: { name: 'Storm Channel C', floor: 'water', wall: 'sewer', h: 5 },
    x: { name: 'East Overflow', floor: 'water', wall: 'sewer', h: 5, fixedCam: [46.5, 4.2, 7.5] },
    v: { name: 'Valve Room', floor: 'metal', wall: 'concrete' },
    s: { name: 'Maintenance Camp', floor: 'concrete', wall: 'concrete', safe: true },
    p: { name: 'Pump Room', floor: 'metal', wall: 'concrete' },
    u: { name: 'Sump', floor: 'water', wall: 'sewer', h: 4.5 },
    q: { name: 'Veyra Sub-Level Parking', floor: 'concrete', wall: 'concrete', h: 3.4, optional: true, fixedCam: [35.5, 3, 27.5] },
    f: { name: 'Freight Lift Bay', floor: 'metal', wall: 'labwall', h: 6 },
  },
  doors: {
    1: { transition: { zone: 'hospital', spawn: 'from_tunnels', label: 'St. Ives Morgue' }, label: 'Ladder up to the morgue' },
    2: { needFlag: 'floodgate_open', needMsg: 'Floodgate C is sealed. The release valves are in the valve room.', gate: true, noClose: true, label: 'Floodgate C' },
    3: { needFlag: 'floodgate_open', needMsg: 'A Veyra security shutter. The controls are on the lift side.', gate: true, sign: 'VEYRA' },
    5: { safe: true, sign: 'CAMP' },
    9: { transition: { zone: 'lab', spawn: 'start', label: 'Veyra Site-4' }, label: 'Take the freight lift down', metal: true, sign: 'SITE-4', before: () => G.game.chapterComplete(4) },
  },
  spawns: { start: { x: 4.9, z: 1.7, yaw: 0 }, from_lab: { x: 42.9, z: 29.6, yaw: Math.PI } },
  lights: [
    [5, 3.5, O, 1.2, 8, { flicker: 0.4 }], [9, 8, S, 1, 10, { flicker: 0.8 }], [20, 8, S, 1.1, 10], [28, 14.5, S, 0.9, 10, { flicker: 0.6 }],
    [15, 3, 0xff4020, 1.1, 8, { flash: 0.5 }], [25, 3, 0xffd8a0, 1.6, 8, { lamp: true, y: 1.4 }],
    [9, 21, O, 1.1, 9, { flicker: 0.5 }], [22, 21, 0x80a080, 0.5, 9, { flicker: 1.1 }],
    [10, 32, 0xe0f0ff, 1, 9, { flicker: 0.6 }], [24, 32, 0xe0f0ff, 0.9, 9, { flicker: 1 }], [33, 36, 0xe0f0ff, 1, 9],
    [38, 11, S, 1, 12, { flicker: 0.4 }], [42.5, 23, 0xffe8c0, 2, 12], [44, 27, 0xff2010, 1, 7, { flash: 1, lamp: true }],
  ],
  props: [
    ['pipes', 15, 7.3, 0, { len: 26 }], ['pipes', 15, 14.7, 0, { len: 26 }], ['pipes', 39, 7.3, 0, { len: 16 }], ['barrel', 3, 7.4], ['crate', 28.5, 15.2],
    ['valve', 12, 1.4, 0], ['valve', 15, 1.4, 0], ['valve', 18, 1.4, 0], ['breaker', 19.6, 4, -90],
    ['bed', 23.4, 3.5, 0], ['table', 26.5, 2, 0], ['crate', 27.5, 4.6, 0, { s: 0.7 }], ['barrel', 22.6, 1.6],
    ['generator', 9, 21, 0], ['pipes', 9, 18, 0, { len: 10 }], ['shelf', 13.5, 21, -90], ['barrel', 5, 24.4], ['crate', 4.8, 17.6], ['corpse', 11, 23.5, 60, { shirt: '#3a3c40' }],
    ['debris', 22, 22, 0, { n: 8, r: 1.4 }], ['barrel', 27.4, 24.4], ['corpse', 18, 19, 200],
    ['car', 6, 30, 0, { color: '#1a1a1a' }], ['car', 10, 30, 0, { color: '#6a6a6a' }], ['car', 18, 30.2, 180, { color: '#20304a' }], ['car', 26, 35.5, 0], ['car', 30, 35.5, 180, { color: '#3a4450', wrecked: true }], ['car', 6, 35.6, 180],
    ['sawhorse', 33, 29, 90], ['barrel', 35.5, 37.5], ['crate', 14, 37.6], ['vending', 2.6, 37, 90],
    ['crate', 39, 18, 0], ['crate', 40, 18.2, 20, { s: 0.7 }], ['barrel', 46.5, 17.6], ['server', 46.5, 22, -90], ['sign', 42.5, 30.6, 180, { text: 'VEYRA BIOTECH — SITE-4 FREIGHT', bg: '#0a1a2a', sw: 3, sh: 0.4, y: 3 }],
  ],
  decals: [['graffiti', 28.92, 21, 3, { y: 2, wall: 'e', variant: 5 }], ['graffiti', 20, 7.08, 2.6, { y: 2, wall: 's', variant: 2 }], ['graffiti', 31.08, 32, 2.4, { y: 1.6, wall: 'w', variant: 3 }], ['blood', 11, 23.6, 1.6], ['smear', 40, 12, 3], ['blood', 18, 19.4, 1.4], ['blood', 30, 33, 1.2]],
  items: [
    ['smg', 11.4, 23, 1, { onPick: () => { G.save.mags.smg = 32; } }], ['ammo_smg', 13.5, 21, 40, { y: 1.4 }], ['ammo_hg', 26.5, 2, 12, { y: 0.8 }], ['ammo_sg', 4.8, 17.6, 6, { y: 0.9 }],
    ['grenade', 26, 22.5, 1], ['ammo_rv', 22, 17.8, 3], ['bandage', 3, 3, 1], ['medkit', 33.5, 36.5, 1], ['ammo_smg', 18, 32.5, 30], ['molotov', 2.6, 34, 1], ['pouch', 30, 28.4, 1], ['tag', 46, 14.6], ['tag', 35.5, 27.6],
    ['gunpowder', 14, 37.6, 3, { y: 0.9 }], ['ammo_sg', 39, 18, 4, { y: 0.9 }], ['tape', 26.5, 2.3, 2, { y: 0.8, diff: 'hardcore' }], ['spray', 23.4, 3.5, 1, { y: 0.6, diff: 'nothard' }], ['ammo_smg', 8, 8, 30, { diff: 'easy' }],
  ],
  docs: [['tunnel_log', 19.4, 4, 1.4], ['swat_note', 11.8, 23.8, 0], ['black4', 4, 32.6, 0.95]],
  saves: [[23.5, 1.6, 0]], boxes: [[27.5, 3.2, -90]],
  zombies: [
    ['walker', 12, 11, { state: 'wander', wander: 6 }], ['walker', 22, 10, { state: 'idle' }], ['crawler', 17, 14.5, { state: 'idle' }], ['walker', 26, 8, { state: 'feed' }],
    ['walker', 12, 3, { state: 'idle' }], ['runner', 6, 19, { state: 'idle' }], ['walker', 12, 19, { state: 'dormant' }],
    ['crawler', 19, 21, { state: 'idle' }], ['crawler', 24, 23, { state: 'idle' }], ['crawler', 26, 18.5, { state: 'idle' }], ['walker', 21, 24, { state: 'idle' }],
    ['shrieker', 20, 33, { state: 'idle' }], ['walker', 8, 33, { state: 'wander', wander: 5 }], ['walker', 28, 31, { state: 'idle' }], ['runner', 33, 33, { state: 'idle' }],
    ['shrieker', 41, 12, { state: 'idle', flag: 'floodgate_open' }], ['walker', 36, 9, { state: 'idle', flag: 'floodgate_open' }], ['brute', 44, 9, { state: 'idle', flag: 'floodgate_open' }],
    ['walker', 41, 24, { state: 'idle' }], ['runner', 45, 20, { state: 'idle' }],
  ],
  interacts: [
    { id: 'vA', x: 12, z: 2.2, y: 1.2, r: 1.5, label: w => w.flag('floodgate_open') ? null : 'Valve A', fn: w => valve(w, 'A') },
    { id: 'vB', x: 15, z: 2.2, y: 1.2, r: 1.5, label: w => w.flag('floodgate_open') ? null : 'Valve B', fn: w => valve(w, 'B') },
    { id: 'vC', x: 18, z: 2.2, y: 1.2, r: 1.5, label: w => w.flag('floodgate_open') ? null : 'Valve C', fn: w => valve(w, 'C') },
  ],
  triggers: [
    { x0: 2, z0: 7, x1: 10, z1: 15, flag: 'tun_in', setFlag: 'tun_in', fn: () => { G.game.chapterStart(4); G.game.objective('floodgate'); Horror.radioStatic([['SATO', 'Kerr, can you hear me? The radio Hale gave you — keep it on. The drains run to Veyra\'s freight lift. Floodgate C is in your way.']]); } },
    { x0: 16, z0: 17, x1: 28, z1: 25, flag: 'tun_sump', setFlag: 'tun_sump', fn: () => { G.audio.stinger(0.6); Horror.flicker(2.5); } },
    { x0: 2, z0: 27, x1: 12, z1: 38, flag: 'tun_park', setFlag: 'tun_park', fn: () => { Horror.footsteps(new THREE.Vector3(30, 1, 37), new THREE.Vector3(14, 1, 37), 10, 1.1); Horror.silhouette(33, 30, { dur: 4, vanishDist: 10 }); } },
    { x0: 31, z0: 7, x1: 36, z1: 15, flag: 'tun_east', setFlag: 'tun_east', fn: () => { G.ui.msg('Something shrieks in the overflow tunnel.'); G.audio.scream(new THREE.Vector3(42, 1.5, 11), 1.6, 1); } },
    { x0: 38, z0: 17, x1: 47, z1: 30, flag: 'tun_lift', setFlag: 'tun_lift', fn: () => { G.game.objective('reach_lift'); const d = G.world.doors.find(x => x.ch === '3'); } },
  ],
  onLoad(w) { w.valveSeq = []; },
};

async function valve(w, k) {
  if (w.valveSeq.includes(k)) { G.ui.msg(`Valve ${k} is already open.`); return; }
  G.audio.ui('valve'); G.cam.shake(0.1); G.viewmodel && G.viewmodel.reach();
  w.valveSeq.push(k); G.ui.msg(`Opened valve ${k}.`);
  const want = ['A', 'C', 'B'];
  if (want[w.valveSeq.length - 1] !== k) {
    w.valveSeq = [];
    G.ui.msg('A klaxon blares — the safety slams every valve shut!'); G.audio.stinger(0.8);
    for (let i = 0; i < 5; i++) setTimeout(() => G.audio.ui('error'), i * 400);
    w.noise(new THREE.Vector3(15, 0, 4), 40, 'alarm');
    if (!w.alarmSpawned) { w.alarmSpawned = true; w.spawnHidden('runner', [[3, 11], [27, 11], [8, 15]], { state: 'chase' })?.setState('chase'); }
    return;
  }
  if (w.valveSeq.length === 3) {
    w.flag('floodgate_open', true); G.game.puzzle('floodgate');
    const gate = w.doors.find(d => d.ch === '2'); gate.st.unlocked = true; gate.open = gate.st.open = true; gate.col.enabled = false; G.audio.door(gate.pos, 'metal');
    const sh = w.doors.find(d => d.ch === '3'); sh.st.unlocked = true;
    for (const z of (w.def.zombies || [])) if (z[3]?.flag === 'floodgate_open') w.spawnZombie(z[0], z[1], z[2], { ...z[3], flag: null, id: 'fg' + z[1] });
    await CS.run(async cs => {
      cs.cam([28.5, 3, 11], [33, 1.5, 11], { cut: true, fov: 55 });
      G.cam.shake(0.5);
      await cs.say('', 'Far down the channel, Floodgate C grinds open. Black water surges through.', 3);
      await cs.wait(1);
    });
    G.game.objective('reach_lift'); G.game.checkpoint();
  }
}
