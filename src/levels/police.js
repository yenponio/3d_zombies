// Chapter 2 — The Precinct
import * as THREE from 'three';
import { G } from '../globals.js';
import { Cutscene as CS, makeActor, Horror } from '../game/cutscene.js';

const F = 0xe0ecff, Y = 0xffd8a0;
export default {
  id: 'police', name: '8th Precinct', chapter: 2, W: 48, H: 40, wallH: 3.4, hum: 0.05,
  fog: { color: 0x040508, density: 0.06 }, ambient: { sky: 0x202838, ground: 0x080808, i: 0.3 },
  carve(g) {
    g.rect(1, 28, 14, 38, 'g'); g.set(0, 33, '1', 2, true); g.set(15, 31, 'D', 2, true);
    g.rect(16, 30, 44, 32, 'h'); g.set(45, 31, '8', 2, true);
    g.rect(20, 18, 34, 28, 'l'); g.rect(25, 29, 29, 29, 'l');
    g.rect(16, 1, 18, 29, 'w');
    g.rect(2, 18, 14, 26, 'r'); g.set(15, 21, 'D', 2, true);
    g.rect(2, 8, 14, 16, 'k'); g.set(15, 11, 'D', 2, true);
    g.rect(2, 1, 14, 6, 's'); g.set(15, 3, '5', 2, true);
    g.rect(20, 2, 30, 9, 'c'); g.set(19, 5, '3', 2, true);
    g.rect(32, 10, 40, 16, 'a'); g.set(33, 17, '4', 2);
    g.rect(20, 11, 30, 16, 'i'); g.set(24, 17, 'D');
    g.rect(36, 18, 46, 28, 'e'); g.set(35, 22, 'D', 2, true);
    g.rect(30, 34, 46, 38, 'j'); g.set(38, 33, 'D', 2);
  },
  rooms: {
    g: { name: 'Precinct Garage', floor: 'concrete', wall: 'concrete', h: 4, fixedCam: [13.5, 3.6, 28.5] },
    h: { name: 'East Hall', floor: 'tiles', wall: 'policewall', fixedCam: [16.5, 3, 31] },
    l: { name: 'Main Lobby', floor: 'checker', wall: 'policewall', h: 5, fixedCam: [33.5, 4.5, 27.5] },
    w: { name: 'West Corridor', floor: 'tiles', wall: 'policewall', fixedCam: [17, 3, 28.5] },
    r: { name: 'Records Room', floor: 'carpet', wall: 'policewall', optional: true },
    k: { name: 'Locker Room', floor: 'tiles', wall: 'tilewall' },
    s: { name: 'Break Room', floor: 'wood', wall: 'policewall', safe: true },
    c: { name: 'Captain Doyle\'s Office', floor: 'carpet', wall: 'wallpaper' },
    a: { name: 'Armory', floor: 'metal', wall: 'concrete' },
    i: { name: 'Interrogation', floor: 'concrete', wall: 'concrete', optional: true },
    e: { name: 'Evidence Storage', floor: 'concrete', wall: 'policewall', optional: true },
    j: { name: 'Holding Cells', floor: 'concrete', wall: 'concrete' },
  },
  doors: {
    1: { transition: { zone: 'apartments', spawn: 'from_police', label: 'Halloway Apartments' }, label: 'Back to Kessler Lane' },
    3: { lock: 'captain_key', consume: true, label: 'Captain\'s office', sign: 'CAPTAIN', lockMsg: 'Locked. A brass nameplate: "Capt. R. Doyle".' },
    4: { code: '3071', codeType: 'keypad', metal: true, sign: 'ARMORY', label: 'Armory keypad', codeHint: 'ARMORY — 4-DIGIT ACCESS CODE', onUnlock: () => G.game.puzzle('armory') },
    5: { safe: true, sign: 'BREAK RM' },
    8: { lock: 'side_key', label: 'East service exit', metal: true, sign: 'EXIT', lockMsg: 'A heavy service door. Hale has the key.', transition: { zone: 'hospital', spawn: 'start', label: 'St. Ives Memorial' }, before: () => { G.game.chapterComplete(2); } },
  },
  spawns: { garage: { x: 1.8, z: 33.9, yaw: Math.PI / 2 }, from_hosp: { x: 43.8, z: 31.5, yaw: -Math.PI / 2 } },
  lights: [
    [7, 33, F, 1.2, 10, { flicker: 0.6 }], [3, 30, 0xff3020, 0.8, 6, { flash: 0.8, lamp: true }],
    [22, 31, F, 1.2, 8, { flicker: 0.3 }], [33, 31, F, 1.2, 8], [42, 31, F, 1, 8, { flicker: 0.9 }],
    [27, 23, Y, 2.4, 14], [21.5, 19, Y, 0.9, 6, { flicker: 1 }],
    [17, 8, F, 1, 8, { flicker: 0.7 }], [17, 20, F, 1, 8], [8, 22, Y, 1, 8], [8, 12, F, 1.2, 9, { flicker: 0.5 }], [8, 3.5, 0xffe0b0, 1.6, 9],
    [25, 5.5, Y, 1.3, 9], [36, 13, F, 1.4, 9], [25, 13.5, 0xfff0d0, 1.6, 6, { lamp: true, y: 2.2 }], [41, 23, F, 0.9, 9, { flicker: 0.8 }], [38, 36, F, 1.1, 10, { flicker: 0.4 }],
  ],
  props: [
    ['car', 5, 31, 90, { police: true }], ['car', 5, 36, 90, { police: true, wrecked: true }], ['car', 11.5, 35, 0, { color: '#1a1a1a' }], ['barrel', 13.4, 28.6], ['crate', 1.8, 37.5], ['debris', 9, 30, 0, { n: 5 }],
    ['bench', 20, 32.5, 0], ['trashbin', 30, 32.4], ['vending', 43.5, 29.8, 180], ['bench', 37, 30.3, 180],
    ['counter', 27, 21.5, 0, { len: 6 }], ['desk', 24.5, 20.3, 180], ['desk', 29.5, 20.3, 180], ['bench', 21, 26, 90], ['bench', 33.6, 26, -90], ['sandbags', 27, 27.6, 0, { n: 4 }], ['barricade', 27, 18.4, 0],
    ['shelf', 3, 19.2, 0], ['shelf', 5, 19.2, 0], ['shelf', 7, 19.2, 0], ['cabinet', 3, 25.5], ['cabinet', 4, 25.5], ['shelf', 11, 22.5, 90], ['table', 7, 23.5, 0], ['papers', 9, 24],
    ['locker', 3, 8.5, 0, { n: 5 }], ['locker', 9, 8.5, 0, { n: 4 }], ['bench', 5, 12, 0], ['bench', 10, 12, 0], ['locker', 2.6, 15.6, 90, { n: 2 }],
    ['table', 6, 3, 0], ['chair', 5, 3, 90], ['chair', 7, 3.5, -90], ['sofa', 12, 5.5, 180], ['fridge', 2.5, 1.5, 0], ['vending', 13.5, 1.5, 0],
    ['desk', 25, 4, 0], ['chair', 25, 3, 0], ['shelf', 29.5, 5, -90, { wood: true }], ['cabinet', 20.5, 2.5], ['sofa', 22, 8.4, 180], ['table', 27, 8, 0],
    ['shelf', 33, 10.6, 0], ['shelf', 35, 10.6, 0], ['shelf', 39.5, 12, -90], ['table', 36, 14, 0], ['crate', 39.3, 15.5],
    ['table', 25, 13.5, 0], ['chair', 24, 13.5, 90], ['chair', 26, 13.5, -90],
    ['shelf', 37, 19, 0], ['shelf', 39, 19, 0], ['shelf', 41, 19, 0], ['shelf', 43, 19, 0], ['crate', 45, 27], ['crate', 44, 27.4, 20, { s: 0.7 }], ['shelf', 45.5, 23, -90],
    ['cell', 33, 35.6, 0], ['cell', 36, 35.6, 0], ['cell', 39.6, 35.6, 0], ['cell', 42.6, 35.6, 0], ['cell', 45.4, 35.6, 0], ['bench', 31, 37.6, 0], ['table', 31.5, 34.5, 0],
    ['corpse', 22, 30.5, 90], ['corpse', 6, 13, 160, { shirt: '#1d2a44' }], ['corpse', 40, 25, 30, { shirt: '#1d2a44' }],
  ],
  decals: [['blood', 22, 30.8, 2], ['smear', 26, 31, 3], ['blood', 6, 13.4, 1.4], ['blood', 40, 25.4, 1.6], ['graffiti', 18.92, 14, 2.2, { y: 1.7, wall: 'e', variant: 1 }], ['blood', 31.5, 36.2, 1.2], ['smear', 17, 5, 2]],
  signs: [['HALVERN PD — 8TH PRECINCT', 27, 4.2, 18.05, 0, { bg: '#101830', fg: '#d0d8e8', sw: 6, sh: 0.7, font: 'bold 52px Arial' }]],
  items: [
    ['ammo_hg', 7, 23.5, 10, { y: 0.8 }], ['gunpowder', 11, 22.5, 2, { y: 1.4 }], ['bandage', 12, 5.2, 1, { y: 0.5 }],
    ['grenade', 27, 8, 1, { y: 0.8 }], ['pouch', 29.5, 5, 1, { y: 0.95 }], ['ammo_hg', 25, 4, 8, { y: 0.8 }],
    ['shotgun', 36, 14, 1, { y: 0.8, onPick: () => { G.save.mags.shotgun = 4; G.game.objective('return_hale'); } }], ['ammo_sg', 33, 10.6, 8, { y: 1.4 }], ['ammo_hg', 35, 10.6, 15, { y: 0.95 }],
    ['spray', 45.5, 23, 1, { y: 0.95 }], ['ammo_sg', 44, 26.7, 4], ['tag', 3.5, 37.5], ['tag', 45.5, 18.5], ['antiseptic', 9, 8.9, 1, { y: 0 }],
    ['gunpowder', 31.5, 34.5, 2, { y: 0.8 }], ['tape', 6, 3, 2, { y: 0.8, diff: 'hardcore' }], ['ammo_sg', 30, 30.6, 6, { diff: 'easy' }], ['bandage', 20, 31, 1, { diff: 'nothard' }],
  ],
  docs: [['hale_journal', 31.5, 34.2, 0.8], ['doyle_journal', 25, 4.3, 0.8], ['ruiz_note', 10.5, 12.3, 0.5], ['black2', 25.3, 13.3, 0.8]],
  saves: [[3.5, 5.8, 0]], boxes: [[9, 1.5, 0]], hides: [[2.6, 13.6, 90], [43.5, 32.6, 180], [17.4, 1.5, 0]],
  zombies: [
    ['walker', 9, 33, { state: 'idle' }], ['walker', 12.4, 30.5, { state: 'feed' }], ['crawler', 3, 36, { state: 'idle' }],
    ['cop', 22, 31.5, { state: 'feed' }], ['walker', 38, 31, { state: 'wander', wander: 5 }],
    ['cop', 26, 25, { state: 'idle' }], ['walker', 31, 22, { state: 'wander', wander: 3 }],
    ['walker', 17, 15, { state: 'idle' }], ['cop', 17, 24, { state: 'dormant', wakeDist: 2 }],
    ['walker', 8, 21, { state: 'idle' }], ['crawler', 4, 24, { state: 'idle' }],
    ['cop', 7, 14.5, { state: 'idle', drop: ['captain_key', 1], look: { variant: 1 } }], ['walker', 11, 10, { state: 'dormant', wakeDist: 2.5 }],
    ['walker', 38, 24, { state: 'idle' }], ['runner', 44, 20, { state: 'idle' }], ['walker', 24, 15, { state: 'dormant' }],
    ['walker', 33, 37, { state: 'feed', flag: 'met_hale' }],
  ],
  interacts: [
    { x: 21, z: 26.6, y: 1.6, r: 1.6, label: 'Examine plaque', fn: () => G.game.readDoc('plaque_info', true) },
  ],
  triggers: [
    { x0: 1, z0: 28, x1: 6, z1: 38, flag: 'pd_radio', setFlag: 'pd_radio', fn: () => { G.game.objective('find_survivors'); G.game.chapterStart(2); Horror.radioStatic([['OVERWATCH', '...repeat, evacuation at the rail yard at zero-five-hundred. Remain calm. Remain together...'], ['???', '...don\'t... it\'s a lie... the trains go to Site-4...']]); } },
    { x0: 30, z0: 33, x1: 46, z1: 38, flag: 'met_hale', setFlag: 'met_hale', fn: w => metHale(w) },
    { x0: 16, z0: 1, x1: 18, z1: 9, flag: 'pd_phantom', setFlag: 'pd_phantom', fn: () => { Horror.footsteps(new THREE.Vector3(17, 1, 28), new THREE.Vector3(17, 1, 12), 9, 1.8); } },
    { x0: 2, z0: 8, x1: 14, z1: 16, flag: 'pd_lockers', setFlag: 'pd_lockers', fn: () => { Horror.knock(new THREE.Vector3(3, 1.2, 8.6), 5, 0.25); G.ui.msg('Something is pounding inside a locker.'); } },
    { x0: 30, z0: 30, x1: 44, z1: 32, flag: 'collector_intro', setFlag: 'collector_intro', cond: w => w.flag('hale_done'), fn: w => collectorIntro(w) },
  ],
  onLoad(w) {
    // Hale behind bars
    if (!w.flag('hale_dead')) {
      const hale = makeActor('cop', 41.5, 37, Math.PI, { skin: '#9a7058', hair: '#5a5a5a', build: 1.1 }); hale.sit(); w.hale = hale;
      w.addInteract({ id: 'hale', x: 41.5, z: 35.2, y: 1.2, r: 2, label: () => w.flag('hale_done') ? 'Talk to Hale' : w.flag('met_hale') ? 'Talk to Sgt. Hale' : null, fn: () => talkHale(w) });
    }
    if (w.flag('hale_done') && !w.flag('collector_gone')) w.spawnZombie('collector', 17, 28, { state: 'hunt' });
  },
  update(w, dt) { if (w.hale) w.hale.update(dt); },
};

async function metHale(w) {
  await CS.run(async cs => {
    cs.cam([38, 1.7, 33.8], [41.5, 1.1, 37], { cut: true, fov: 48 });
    await cs.say('HALE', 'Stop right there! ...You\'re not one of them. You\'re talking.', 3);
    await cs.say('NADIA', 'Nadia Kerr, Halvern EMS. You\'re hurt.', 2.4);
    await cs.say('HALE', 'Sergeant Marcus Hale. And it\'s nothing. Listen — I locked myself in here because the keys walked off with the captain.', 4);
    cs.cam([40, 1.4, 34.5], [41.5, 1.2, 37], { speed: 1 });
    await cs.say('HALE', 'Armory\'s got real firepower, but Doyle changed the code and locked his office. Ruiz had his spare key.', 4);
    await cs.say('HALE', 'Ruiz... was in the locker room. Last I saw. You\'ll have to take it off her.', 3.4);
    await cs.say('NADIA', 'I\'ll get you out of there.', 2);
    await cs.say('HALE', 'Get the guns first. Then we talk.', 2.4);
  });
  G.game.objective('find_captain_key');
}
async function talkHale(w) {
  if (!G.inv.has('shotgun') && !w.flag('hale_done')) { await G.ui.dialogLine('HALE', 'Armory first, Kerr. Locker room for the key. Doyle\'s office for the code.'); return; }
  if (w.flag('hale_done')) { await G.ui.dialogLine('HALE', 'Go. Before I change my mind about dying alone.'); return; }
  w.flag('hale_done', true);
  await CS.run(async cs => {
    cs.cam([40.3, 1.5, 34.3], [41.5, 1.3, 37], { cut: true, fov: 45 });
    await cs.say('NADIA', 'Got the shotgun. Now let\'s get that cell open.', 2.4);
    await cs.say('HALE', 'Kerr. Look at my arm.', 2);
    cs.cam([41.8, 1.2, 35.6], [41.2, 0.9, 37], { speed: 1.2, fov: 38 });
    await cs.say('', 'He peels back the bandage. The bite is grey at the edges, veins black beneath the skin.', 3.4);
    await cs.say('HALE', 'Three days. I should\'ve turned by now. I\'m slow, but I\'m going.', 3);
    cs.cam([39.5, 1.7, 34], [41.5, 1.2, 37], { speed: 1 });
    await cs.say('HALE', 'You said your name was Kerr. Any relation to Eli Kerr? Veyra scientist?', 3.2);
    await cs.say('NADIA', '...My brother. You know where he is?', 2.4);
    await cs.say('HALE', 'His name\'s on every Veyra transfer we were told not to look at. And there\'s a doctor at St. Ives — Sato — who knew him. She\'s still broadcasting on the hospital channel.', 5);
    await cs.say('HALE', 'One more thing. That rail yard evac? It\'s not a rescue. Read my notebook. Don\'t get on any train.', 4);
    await cs.say('HALE', 'Take this. Twenty-five years, they gave me a gold-plated cannon. And the side-door key. And my radio.', 4);
    await cs.say('NADIA', 'Marcus...', 1.4);
    await cs.say('HALE', 'Go. And Kerr — if you see me again... don\'t hesitate.', 3);
  });
  for (const [id, q] of [['revolver', 1], ['ammo_rv', 6], ['side_key', 1], ['radio', 1]]) { const left = G.inv.add(id, q); if (left) w.dropItem(id, left); }
  G.save.mags.revolver = 6; G.ui.pickupBanner('revolver', 1); G.audio.ui('key');
  G.game.objective('leave_precinct'); G.save.decisions.hale_revolver = true;
}
async function collectorIntro(w) {
  const gd = w.doors.find(d => d.x === 15 && d.z === 31); if (gd && !gd.broken) w.breakDoorVisual(gd, true);
  const z = w.spawnZombie('collector', 17.5, 31.2, { state: 'chase', yaw: Math.PI / 2 });
  await CS.run(async cs => {
    G.audio.door(new THREE.Vector3(15.5, 1, 31.5), 'break'); G.cam.shake(0.8);
    cs.cam([24, 1.2, 30.4], [17, 2.2, 31.5], { cut: true, fov: 42 });
    G.audio.stinger(1.2);
    await cs.wait(0.8);
    cs.cam([21, 0.6, 31.8], [17.6, 2.6, 31.3], { speed: 1.2, fov: 36 });
    await cs.say('', 'Something enormous ducks through the garage door. Its gas mask turns toward you — slowly — and stops.', 3.5);
    await cs.say('NADIA', 'Oh, hell no.', 1.6);
    G.audio.roar(z.pos, 0.8);
    await cs.wait(1.2);
  });
  z.setState('chase');
  G.ui.hint('The Collector cannot be killed. Run, break its line of sight, or hide in a locker. Safe rooms are sealed against it.');
}
