// Chapter 3 — St. Ives Memorial
import * as THREE from 'three';
import { G } from '../globals.js';
import { Cutscene as CS, makeActor, Horror } from '../game/cutscene.js';
import { Butcher } from '../game/bosses.js';

const T = 0xd8f0ff, P = { flag: 'power_on' };
const BAGS = [[31.5, 4], [47.5, 4], [31.5, 17], [47.5, 17], [44, 10.5], [34, 11]];
export default {
  id: 'hospital', name: 'St. Ives Memorial', chapter: 3, W: 52, H: 46, wallH: 3.2, hum: 0.06,
  fog: { color: 0x05070a, density: 0.065 }, ambient: { sky: 0x1e2a30, ground: 0x080a0a, i: 0.28 }, rain: true,
  carve(g) {
    g.rect(17, 37, 34, 44, 'b'); g.set(25, 45, '1', 2);
    g.rect(17, 25, 33, 35, 'l'); g.set(24, 36, 'D', 3); g.rect(22, 24, 28, 24, 'l');
    g.rect(2, 21, 50, 23, 'h');
    g.rect(2, 25, 15, 38, 'e'); g.set(16, 30, 'D', 2, true); g.set(8, 24, 'D');
    g.rect(37, 25, 44, 33, 'p'); g.set(40, 24, '2');
    g.rect(46, 25, 50, 33, 's'); g.set(48, 24, '5');
    g.rect(2, 10, 10, 19, 'g'); g.set(6, 20, 'D');
    g.rect(12, 14, 16, 19, 'c'); g.set(14, 20, 'D');
    g.rect(18, 11, 27, 19, 'i'); g.set(22, 20, '6', 2);
    g.rect(29, 2, 50, 19, 'm'); g.set(38, 20, '7', 2); g.set(40, 1, '9', 2);
    g.rect(2, 1, 10, 8, 'v'); g.set(6, 9, 'D');
  },
  rooms: {
    b: { name: 'Ambulance Bay', floor: 'asphalt', wall: 'concrete', outdoor: true, h: 7 },
    l: { name: 'Main Lobby', floor: 'tiles', wall: 'hospwall', h: 4.5, fixedCam: [32.5, 4, 34.5] },
    h: { name: 'Ground Floor Corridor', floor: 'tiles', wall: 'hospwall', fixedCam: [49.5, 2.8, 22] },
    e: { name: 'Emergency Ward', floor: 'tiles', wall: 'hospwall' },
    p: { name: 'Pharmacy', floor: 'tiles', wall: 'hospwall', optional: true },
    s: { name: 'Security Office', floor: 'carpet', wall: 'plaster', safe: true },
    g: { name: 'Generator Room', floor: 'metal', wall: 'concrete', hum: 0.1 },
    c: { name: 'Supply Closet', floor: 'concrete', wall: 'concrete' },
    i: { name: 'Isolation Lab', floor: 'labfloor', wall: 'labwall' },
    m: { name: 'Morgue', floor: 'tiles', wall: 'tilewall', h: 4.5, fixedCam: [49.5, 4, 19.5] },
    v: { name: 'Patient Records', floor: 'carpet', wall: 'hospwall', optional: true },
  },
  doors: {
    1: { transition: { zone: 'police', spawn: 'from_hosp', label: '8th Precinct' }, label: 'Back to the precinct' },
    2: { code: '7714', codeType: 'keypad', metal: true, sign: 'PHARMACY', label: 'Pharmacy keypad', codeHint: 'PHARMACY — STAFF CODE', onUnlock: () => G.game.puzzle('pharmacy') },
    5: { safe: true, sign: 'SECURITY' },
    6: { needFlag: 'power_on', needMsg: 'Magnetic lock. No power. There\'s an intercom beside it.', metal: true, sign: 'ISOLATION' },
    7: { lock: 'morgue_key', metal: true, sign: 'MORGUE', label: 'Morgue', lockMsg: 'Card reader. "MORGUE — AUTHORIZED STAFF".' },
    9: { needFlag: 'butcher_dead', needMsg: 'A heavy hatch. Something is pinning it from the other side.', label: 'Storm drain hatch', transition: { zone: 'tunnels', spawn: 'start', label: 'Storm Drains' }, before: () => G.game.chapterComplete(3) },
  },
  spawns: { start: { x: 25.9, z: 43.6, yaw: Math.PI }, from_tunnels: { x: 40.9, z: 2.6, yaw: 0 } },
  lights: [
    [25, 40, 0xffb070, 2, 12, { y: 4, lamp: true }], [21, 42, 0xff2010, 1, 6, { flash: 1.3, lamp: true, y: 2.6 }],
    [25, 29, T, 1.2, 12, { flicker: 0.6 }], [25, 29, T, 2.2, 14, P], [20, 33, T, 0.8, 6, { flicker: 1 }],
    [8, 22, T, 0.8, 8, { flicker: 0.9 }], [20, 22, T, 1.2, 8, P], [32, 22, T, 0.9, 8, { flicker: 0.7 }], [44, 22, T, 1.2, 8, P],
    [8, 31, 0xc0ffd0, 0.9, 9, { flicker: 0.8 }], [40.5, 29, T, 1.2, 8], [48, 29, 0xffe0b0, 1.6, 8],
    [6, 14.5, 0xffb060, 0.8, 8, { flicker: 1 }], [6, 14.5, 0xffe0a0, 1.6, 9, P], [14, 17, 0xffe0b0, 0.7, 5],
    [22.5, 15, 0xd0f0ff, 2, 10, P], [39.5, 10, 0xc0e8ff, 2.4, 16, P], [34, 5, 0x60a0ff, 0.6, 8, { flicker: 1.2 }], [6, 4.5, 0xffd8a0, 0.9, 7],
  ],
  props: [
    ['ambulance', 21, 40, 90], ['ambulance', 31, 41, 280], ['gurney', 27, 38.5, 30], ['wheelchair', 19, 37.6, 200], ['trashbin', 33.4, 37.5], ['sawhorse', 25.5, 44, 0], ['corpse', 28.5, 40, 120],
    ['counter', 25.5, 29, 0, { len: 5 }], ['desk', 25.5, 27, 180], ['bench', 18, 31, 90], ['bench', 32.5, 31, -90], ['wheelchair', 30, 26, 40], ['gurney', 20, 27, 90], ['vending', 32.5, 34.6, -90], ['sandbags', 21, 34.5, 0, { n: 3 }],
    ['bed', 3.6, 27, 90, { hospital: true }], ['bed', 3.6, 30, 90, { hospital: true }], ['bed', 3.6, 33, 90, { hospital: true }], ['bed', 3.6, 36, 90, { hospital: true }],
    ['bed', 14, 27, -90, { hospital: true }], ['bed', 14, 33, -90, { hospital: true }], ['gurney', 9, 35, 20], ['cabinet', 15.5, 37.6], ['table', 9, 28, 0], ['wheelchair', 10, 31, 120],
    ['shelf', 38, 25.6, 0], ['shelf', 40, 25.6, 0], ['shelf', 42.5, 25.6, 0], ['counter', 40.5, 30.5, 0, { len: 4 }], ['shelf', 44.4, 29, -90],
    ['desk', 49, 27, -90], ['monitor', 50.2, 27.4, -90, { y: 0.8 }], ['bench', 47, 32.5, 0], ['cabinet', 46.4, 25.5],
    ['generator', 5, 13, 0], ['breaker', 9.8, 16, -90], ['barrel', 2.6, 18.5], ['barrel', 3.4, 18.6, 0, { red: true }], ['pipes', 6, 11, 90, { len: 8 }], ['shelf', 2.6, 15.5, 90],
    ['shelf', 12.4, 15.6, 90], ['shelf', 15.6, 17, -90], ['crate', 13, 18.6, 0, { s: 0.6 }],
    ['labbench', 22.5, 13, 0], ['labbench', 22.5, 17, 180], ['bed', 26, 12.5, 0, { hospital: true }], ['monitor', 26.6, 14, -90, { y: 0.9 }], ['cabinet', 18.5, 11.5],
    ['gurney', 33, 6, 0], ['gurney', 36, 6, 0], ['gurney', 42, 6, 0], ['gurney', 45, 6, 0], ['cabinet', 49.5, 8], ['cabinet', 49.5, 9], ['cabinet', 49.5, 10], ['cabinet', 49.5, 11],
    ...BAGS.map(([x, z]) => ['bodybag', x, z, 90]), ['labbench', 39.5, 15, 0], ['debris', 31, 13, 0, { n: 4 }],
    ['shelf', 2.6, 3, 90], ['shelf', 2.6, 6, 90], ['shelf', 9.4, 4, -90], ['desk', 6, 5, 0], ['cabinet', 9.5, 1.6],
  ],
  decals: [['blood', 28.5, 40.2, 2], ['smear', 26, 33, 3], ['blood', 9, 35.4, 1.6], ['smear', 12, 22, 3], ['blood', 39, 22.3, 1.2], ['graffiti', 2.07, 22, 2, { y: 1.7, wall: 'w', variant: 2 }], ['blood', 40, 8, 3], ['smear', 36, 12, 3], ['blood', 22, 12, 1]],
  signs: [['ST. IVES MEMORIAL', 25.5, 5.2, 36.05, 180, { bg: '#0a2a3a', fg: '#e0f0ff', glow: 0.5, sw: 6, sh: 0.8 }], ['EMERGENCY', 16.05, 2.7, 30.5, 90, { bg: '#7a0a0a', fg: '#fff', glow: 0.8, sw: 1.8, sh: 0.4 }]],
  items: [
    ['wire', 9, 28, 1, { y: 0.8 }], ['fuse', 15.6, 17, 1, { y: 1.4 }], ['fusecase', 2.6, 15.5, 1, { y: 0.95 }],
    ['ammo_hg', 25.5, 27, 10, { y: 0.8 }], ['ammo_sg', 15.5, 37.6, 4, { y: 1.3 }], ['bandage', 14, 33, 1, { y: 0.7 }],
    ['spray', 38, 25.6, 1, { y: 1.4 }], ['medkit', 40, 25.6, 1, { y: 0.95 }], ['antiseptic', 42.5, 25.6, 1, { y: 1.4 }], ['bandage', 40.5, 30.5, 2, { y: 1.08 }], ['ammo_rv', 44.4, 29, 4, { y: 0.95 }],
    ['molotov', 12.4, 15.6, 1, { y: 0.95 }], ['gunpowder', 2.6, 6, 3, { y: 0.95 }], ['ammo_sg', 49, 27, 6, { y: 0.8 }], ['tag', 33.5, 43.5], ['tag', 2.6, 1.6],
    ['ammo_hg', 30, 18.5, 12], ['ammo_sg', 49, 18, 6], ['tape', 49, 27.3, 2, { y: 0.8, diff: 'hardcore' }], ['spray', 47, 32.5, 1, { y: 0.5, diff: 'easy' }], ['ammo_hg', 30, 27, 15, { diff: 'nothard' }],
  ],
  docs: [['sato_directory', 26.5, 27, 0.8], ['nurse_whiteboard', 24, 29, 1.08], ['generator_manual', 6, 11.3, 0], ['patient_record', 6, 5, 0.8], ['sato_tape', 22.5, 13, 0.92], ['black3', 26.4, 12.5, 0.75]],
  saves: [[46.6, 28, 90]], boxes: [[50, 31, -90]], hides: [[3, 21.5, 90], [49.6, 22.5, -90], [12.6, 14.6, 90]],
  zombies: [
    ['walker', 24, 40, { state: 'idle' }], ['walker', 29, 39.5, { state: 'feed' }], ['runner', 18.5, 43, { state: 'idle' }],
    ['walker', 21, 28, { state: 'idle' }], ['walker', 30, 32, { state: 'wander', wander: 4 }], ['crawler', 26, 34, { state: 'idle' }],
    ['walker', 3.6, 30, { state: 'dormant', wakeDist: 2.2 }], ['walker', 3.6, 36, { state: 'dormant', wakeDist: 2.2 }], ['walker', 10, 33, { state: 'idle' }], ['crawler', 12, 26.5, { state: 'idle' }],
    ['walker', 14, 22, { state: 'wander', wander: 8 }], ['runner', 36, 22.4, { state: 'idle' }], ['walker', 46, 22, { state: 'idle' }],
    ['walker', 41, 31, { state: 'idle' }], ['crawler', 43, 27, { state: 'idle' }],
    ['brute', 5, 17, { state: 'idle' }], ['walker', 6, 3, { state: 'idle' }], ['walker', 15, 15.5, { state: 'dormant' }],
  ],
  interacts: [
    { id: 'intercom', x: 24.2, z: 20.8, y: 1.3, r: 1.6, label: w => w.flag('power_on') ? null : 'Use intercom', fn: w => intercom(w) },
    { id: 'gen', x: 5, z: 14.4, y: 1, r: 2.2, label: w => w.flag('power_on') ? null : 'Generator panel', fn: w => generator(w) },
    { id: 'brk', x: 9.2, z: 16, y: 1.3, r: 1.8, label: w => w.flag('power_on') || (w.flag('fuses') || 0) < 2 ? null : 'Breaker panel', fn: w => breakers(w) },
  ],
  triggers: [
    { x0: 17, z0: 25, x1: 33, z1: 34, flag: 'hosp_in', setFlag: 'hosp_in', fn: () => { G.game.chapterStart(3); G.game.objective('find_sato'); Horror.flicker(3); } },
    { x0: 2, z0: 21, x1: 12, z1: 23, flag: 'hosp_silh', setFlag: 'hosp_silh', fn: () => Horror.silhouette(3, 22, { dur: 2.5, vanishDist: 6, kind: 'cop', look: { shirt: '#0a0a0a', pants: '#0a0a0a' } }) },
    { x0: 2, z0: 25, x1: 15, z1: 38, flag: 'er_scare', setFlag: 'er_scare', fn: w => { w.after(4, () => { Horror.blackout(1.5); w.after(1.4, () => Horror.behind('walker', 2.4)); }); } },
    { x0: 29, z0: 2, x1: 50, z1: 18, flag: 'butcher_started', setFlag: 'butcher_started', cond: w => !w.flag('butcher_dead'), fn: w => butcherFight(w) },
  ],
  onLoad(w) {
    if (w.flag('power_on') && !w.flag('butcher_dead')) { if (!w.flag('collector_h_gone')) w.spawnZombie('collector', 3, 22, { state: 'hunt' }); }
    if (w.flag('power_on') && !w.flag('sato_left')) { w.sato = makeActor('doctor', 24.5, 14.8, Math.PI, { skin: '#d4b090', hair: '#1a1a1a' }); }
    if (w.flag('butcher_started') && !w.flag('butcher_dead')) { w.flag('butcher_started', false); }
  },
  update(w, dt) { if (w.sato) w.sato.update(dt); },
};

async function intercom(w) {
  if (!w.flag('heard_sato')) {
    w.flag('heard_sato', true);
    for (const [n, l] of [['NADIA', 'Hello? Dr. Sato?'], ['SATO', '...You\'re alive. And you\'re not screaming. Good.'], ['SATO', 'The magnetic locks died with the grid. Restore the backup generator — the basement manual is in the generator room. It needs two fuses.'], ['NADIA', 'I\'m looking for Eli Kerr. My brother.'], ['SATO', '...Then we have a great deal to talk about. Power first.']]) await G.ui.dialogLine(n, l);
    G.game.objective('find_fuses');
  } else await G.ui.dialogLine('SATO', 'Two fuses in the generator, then set the breakers. Don\'t overload it — 75 kilowatts.');
}
async function generator(w) {
  let f = w.flag('fuses') || 0;
  const have = G.inv.count('fuse');
  if (have > 0 && f < 2) { const n = Math.min(have, 2 - f); G.inv.remove('fuse', n); f += n; w.flag('fuses', f); G.audio.ui('switch'); G.ui.msg(`Inserted ${n} fuse${n > 1 ? 's' : ''}. (${f}/2)`); }
  else if (f < 2) { G.ui.msg(`The generator needs two 60A fuses. (${f}/2 inserted)` + (G.inv.has('fusecase') ? ' Your fuse casing is missing its filament.' : '')); G.audio.ui('error'); }
  if (f >= 2) { G.game.objective('set_breakers'); breakers(w); }
}
async function breakers(w) {
  const ok = await G.ui.breakerPanel([{ id: 'er', name: 'Emergency Dept', kw: 20 }, { id: 'ph', name: 'Pharmacy', kw: 15 }, { id: 'lab', name: 'Isolation Lab', kw: 40 }, { id: 'morgue', name: 'Morgue / Lift', kw: 30 }, { id: 'light', name: 'Corridor Lighting', kw: 25 }], 75, ['lab', 'morgue']);
  if (!ok) return;
  w.flag('power_on', true); G.game.puzzle('power'); G.audio.ui('power'); G.cam.shake(0.2);
  G.ui.msg('The generator roars to life. Somewhere, a magnetic lock clunks open.');
  G.game.objective('talk_sato');
  w.sato = makeActor('doctor', 24.5, 14.8, Math.PI, { skin: '#d4b090', hair: '#1a1a1a' });
  // the noise draws the Collector
  w.after(14, () => { if (!w.flag('butcher_dead')) { w.spawnHidden('collector', [[3, 22], [49, 22], [25, 30]], { state: 'hunt' }); Horror.radioStatic([['SATO', 'Kerr — something just came in through the ambulance bay. Something big. Move!']]); } });
  w.addInteract({ id: 'sato', x: 24.5, z: 15.8, y: 1.3, r: 2, label: () => w.flag('sato_talked') ? 'Talk to Dr. Sato' : 'Talk to Dr. Sato', fn: () => talkSato(w) });
  G.game.checkpoint();
}
async function talkSato(w) {
  if (w.flag('sato_talked')) { await G.ui.dialogLine('SATO', 'The morgue. Then the drains. Veyra\'s freight lift is under the old pumping station.'); return; }
  w.flag('sato_talked', true);
  await CS.run(async cs => {
    cs.cam([22.5, 1.7, 17.5], [24.5, 1.5, 14.8], { cut: true, fov: 46 });
    await cs.say('SATO', 'Dr. Ingrid Sato. Forgive the theatrics — the lab has to stay sealed.', 3);
    await cs.say('NADIA', 'Where is my brother?', 1.8);
    await cs.say('SATO', 'Eli was here four days ago. He\'d infected himself — deliberately — to grow antibodies against the virus. Veyra came for him. They took him to Site-4, beneath the city.', 5.5);
    cs.cam([25.6, 1.6, 16.8], [24.5, 1.6, 14.8], { speed: 1, fov: 40 });
    await cs.say('SATO', 'The virus is called Cinder. Veyra built it from Eli\'s own cure — Ember. Engineered so that only Ember can stop it.', 4.5);
    await cs.say('NADIA', 'A disease made to sell a cure.', 2.2);
    await cs.say('SATO', 'And at five a.m. they burn the evidence. The whole city. The rail yard "evacuation" just collects test subjects first.', 4.5);
    await cs.say('SATO', 'My antiviral is nearly finished. It needs a living antibody template. Eli\'s blood.', 3.5);
    cs.cam([23, 1.4, 16], [24.3, 1.4, 15], { speed: 1.2, fov: 36 });
    await cs.say('SATO', '...Or yours. May I take a sample? You were his marrow donor, weren\'t you?', 3.6);
    await cs.say('NADIA', 'How do you know that?', 1.8);
    await cs.say('SATO', 'It\'s in his file. Everything is in his file. Take my morgue card — the storm drain hatch is down there. It leads to Site-4.', 4.5);
  });
  G.inv.add('morgue_key', 1); G.ui.pickupBanner('morgue_key', 1); G.audio.ui('key'); G.save.decisions.gave_blood = true;
  G.game.objective('morgue');
}
async function butcherFight(w) {
  G.game.checkpoint();
  const d = w.doors.find(x => x.ch === '7'); if (d) { d.open = d.st.open = false; d.col.enabled = true; d.cfg = { ...d.cfg, lock: null, needFlag: 'butcher_dead', needMsg: 'The door\'s jammed shut behind you!' }; d.st.unlocked = false; }
  for (const z of w.zombies) if (z.type === 'collector') { z.remove = true; w.flag('collector_h_gone', true); }
  const boss = new Butcher(39.5, 7, { bags: BAGS, yaw: Math.PI, onDefeat: () => butcherDown(w) }); w.boss = boss; G.scene.add(boss.root);
  G.session.bossDeaths = G.session.bossDeaths || {}; G.session.bossStartDeaths = G.save.stats.deaths;
  await CS.run(async cs => {
    G.audio.setMusic('silent');
    cs.cam([39.5, 1.8, 17], [39.5, 1.2, 8], { cut: true, fov: 50 });
    await cs.say('', 'The morgue is freezing. Every drawer hangs open. Every drawer is empty.', 3);
    G.audio.thud(boss.pos, 2); G.cam.shake(0.4);
    cs.cam([41.5, 0.6, 11], [39.5, 2.8, 7], { speed: 1, fov: 40 });
    await cs.wait(1.2);
    boss.state = 'roar'; boss.timer = 0; G.audio.roar(boss.pos, 0.6); G.cam.shake(0.8);
    await cs.title('THE BUTCHER', 'St. Ives morgue attendant', 2.6);
  }, { skippable: true });
  boss.o.introDone = true; boss.state = 'stalk'; boss.timer = 0; G.audio.setMusic('boss'); G.ui.bossBar(1, boss.name);
  G.ui.hint('Its heart beats exposed on its back. Bait its charge into a wall to stun it.');
}
function butcherDown(w) {
  w.flag('butcher_dead', true); G.audio.setMusic('ambient');
  const d = w.doors.find(x => x.ch === '7'); if (d) { d.st.unlocked = true; d.cfg = { ...d.cfg, needFlag: null }; }
  if (G.save.stats.deaths === G.session.bossStartDeaths) G.game.achieve('instinct');
  w.after(2, () => { G.ui.msg('The storm drain hatch is clear.'); G.game.objective('morgue'); w.boss = null; G.game.checkpoint(); });
  w.addItem('ammo_sg', 40, 9, 6, { id: 'boss_drop1' }); w.addItem('spray', 38.5, 9, 1, { id: 'boss_drop2' });
}
