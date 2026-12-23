// Chapter 5 — Veyra Site-4
import * as THREE from 'three';
import { G } from '../globals.js';
import { Cutscene as CS, Horror } from '../game/cutscene.js';

const L = 0xe8f4ff, R = 0xff2a1a;
export default {
  id: 'lab', name: 'Veyra Site-4', chapter: 5, W: 50, H: 46, wallH: 3.4, hum: 0.07,
  fog: { color: 0x050608, density: 0.05 }, ambient: { sky: 0x283038, ground: 0x0a0a0c, i: 0.3 },
  carve(g) {
    g.rect(19, 40, 30, 44, 'f'); g.set(24, 45, '1', 2); g.set(24, 39, 'D', 2);
    g.rect(23, 32, 26, 38, 'd'); g.rect(28, 33, 34, 38, 's'); g.set(27, 35, '5', 2, true);
    g.rect(15, 19, 34, 30, 'h'); g.set(24, 31, 'D', 2);
    g.rect(2, 19, 13, 27, 'o'); g.set(14, 22, 'D', 2, true);
    g.rect(2, 29, 13, 38, 'v'); g.set(14, 29, 'D', 2, true);
    g.rect(36, 19, 47, 28, 'c'); g.set(35, 23, 'D', 2, true);
    g.rect(36, 30, 47, 38, 'p'); g.set(35, 30, 'D');
    g.set(24, 18, '7', 2);
  },
  rooms: {
    f: { name: 'Freight Lift', floor: 'metal', wall: 'metal', h: 5 },
    d: { name: 'Decontamination', floor: 'labfloor', wall: 'labwall', fixedCam: [25.5, 3, 38.4] },
    s: { name: 'Staff Lounge', floor: 'carpet', wall: 'labwall', safe: true },
    h: { name: 'Central Atrium', floor: 'labfloor', wall: 'labwall', h: 6, fixedCam: [33.5, 5.4, 29.5] },
    o: { name: 'Office — Dr. E. Kerr', floor: 'carpet', wall: 'labwall' },
    v: { name: 'Server Room', floor: 'metal', wall: 'metal', hum: 0.12 },
    c: { name: 'Containment Wing', floor: 'labfloor', wall: 'labwall', fixedCam: [46.5, 3, 27.5] },
    p: { name: 'Sample Preparation', floor: 'labfloor', wall: 'labwall' },
  },
  doors: {
    1: { transition: { zone: 'tunnels', spawn: 'from_lab', label: 'Freight Lift Bay' }, label: 'Freight lift (up)', metal: true },
    5: { safe: true, sign: 'LOUNGE' },
    7: { lock: 'eli_card', code: '0819', codeType: 'keypad', metal: true, gate: true, sign: 'CORE', label: 'Containment Core security door', codeHint: 'CORE ACCESS — LEVEL 5 — ENTER 4-DIGIT CODE', lockMsg: 'Level 5 keycard required. "ELI KERR" is printed on the reader\'s last-access log.',
      needFlag: 'synth_done', needMsg: 'SATO (radio): "Don\'t go in there without the antiviral, Kerr. Sample Prep. Please."',
      onUnlock: () => G.game.puzzle('core_door'), transition: { zone: 'core', spawn: 'start', label: 'Containment Core' }, before: () => G.game.chapterComplete(5) },
  },
  spawns: { start: { x: 24.9, z: 43.4, yaw: Math.PI }, from_core: { x: 24.9, z: 19.6, yaw: 0 } },
  lights: [
    [24.5, 42, R, 1.6, 9, { flash: 0.7 }], [24.5, 35, L, 1.2, 8, { flicker: 0.5 }], [31, 35.5, 0xffe0b0, 1.6, 8],
    [20, 24, L, 1.8, 12], [29, 24, L, 1.8, 12, { flicker: 0.4 }], [24.5, 28, R, 1.2, 10, { flash: 0.5, lamp: true, y: 5 }],
    [7.5, 23, 0xffd8a8, 1.3, 9, { lamp: true, y: 1.5 }], [7.5, 33, 0x60a0ff, 1.4, 10, { flicker: 0.3 }], [41.5, 23.5, L, 1.2, 10, { flicker: 0.9 }], [41.5, 34, L, 1.6, 10], [24.5, 19.4, 0x40ff80, 0.6, 4, { lamp: true, y: 2.2 }],
  ],
  props: [
    ['crate', 20, 41, 0], ['crate', 29.4, 43.6, 0], ['barrel', 20, 43.6], ['railcart', 27, 41.5, 90],
    ['tank', 19, 22, 0], ['tank', 30, 22, 0, { broken: true }], ['tank', 19, 27, 0], ['tank', 30, 27, 0], ['labbench', 24.5, 25, 0], ['server', 33.6, 20, -90], ['monitor', 24.5, 25.3, 0, { y: 0.9 }], ['wheelchair', 17, 29, 60], ['corpse', 27, 29, 30, { shirt: '#c8c8c0' }], ['debris', 31, 25, 0, { n: 5 }],
    ['desk', 7, 24, 180], ['chair', 7, 25, 0], ['shelf', 2.6, 21, 90, { wood: true }], ['shelf', 2.6, 24.5, 90, { wood: true }], ['sofa', 11, 20, 0], ['table', 11, 22, 0], ['labbench', 5, 20, 0],
    ['server', 3, 30, 90], ['server', 3, 32, 90], ['server', 3, 34, 90], ['server', 3, 36, 90], ['server', 8, 31, 0], ['server', 10, 31, 0], ['server', 8, 35.5, 180], ['server', 10, 35.5, 180], ['desk', 12, 37.4, -90],
    ['bed', 38, 20.6, 90, { hospital: true }], ['bed', 38, 26.5, 90, { hospital: true }], ['gurney', 45, 21, 0], ['tank', 45.5, 26.5, 0, { broken: true }], ['labbench', 42, 24, 90], ['chair', 41, 20, 0, { tipped: true }],
    ['labbench', 41.5, 31, 0], ['labbench', 41.5, 37.5, 180], ['tank', 46.3, 34, 0, { specimen: false }], ['cabinet', 36.5, 37.6], ['shelf', 37, 34.5, 90],
    ['sofa', 31, 37.4, 180], ['table', 31, 35.6, 0], ['fridge', 33.6, 33.6, -90], ['vending', 28.6, 37.4, 90],
  ],
  decals: [['blood', 27, 29.4, 2], ['smear', 22, 21, 3], ['blood', 38, 26.8, 1.4], ['smear', 44, 22, 2.6], ['graffiti', 34.92, 26, 2.4, { y: 2.2, wall: 'e', variant: 3 }], ['blood', 7, 24.4, 1], ['smear', 25, 35, 2]],
  signs: [['VEYRA BIOTECH — SITE 4', 24.5, 5, 30.95, 180, { bg: '#0a1a2a', fg: '#c0e0ff', glow: 0.6, sw: 6, sh: 0.7 }], ['CONTAINMENT CORE', 24.5, 2.9, 18.95, 0, { bg: '#5a0a0a', fg: '#fff', glow: 0.8, sw: 2.6, sh: 0.4 }]],
  items: [
    ['eli_photo', 7, 24, 1, { y: 0.8 }], ['ammo_smg', 2.6, 21, 30, { y: 1.4 }], ['bandage', 11, 22, 1, { y: 0.8 }],
    ['ammo_rv', 12, 37.4, 6, { y: 0.8 }], ['ammo_hg', 8, 33.3, 15],
    ['eli_card', 45, 21, 1, { y: 0.9 }], ['serum', 42, 24, 1, { y: 0.95 }], ['ammo_sg', 38, 26.5, 6, { y: 0.7 }], ['grenade', 45.5, 28, 1],
    ['spray', 36.5, 37.6, 1, { y: 1.3 }], ['ammo_smg', 37, 34.5, 30, { y: 0.95 }],
    ['medkit', 31, 35.6, 1, { y: 0.8 }], ['ammo_sg', 20, 41, 4, { y: 0.9 }], ['tag', 2.6, 38], ['tag', 46.5, 19.5],
    ['tape', 31, 35.8, 2, { y: 0.8, diff: 'hardcore' }], ['molotov', 17, 20, 1], ['ammo_hg', 33, 29, 15, { diff: 'nothard' }], ['spray', 30, 34, 1, { diff: 'easy' }],
  ],
  docs: [['eli_log2', 5, 20, 0.95], ['eli_log1', 12, 37.2, 0.8], ['vial_protocol', 10, 31, 2.1], ['black5', 2.6, 37.6, 0]],
  saves: [[29, 34, 90]], boxes: [[33.5, 36, -90]], hides: [[15.4, 29.5, 90], [33.6, 25, -90], [12.6, 32.5, -90]],
  zombies: [
    ['walker', 21, 42, { state: 'idle', look: { shirt: '#c8c8c0' } }], ['crawler', 24.5, 36, { state: 'idle' }],
    ['walker', 18, 25, { state: 'wander', wander: 5, look: { shirt: '#c8c8c0' } }], ['runner', 32, 21, { state: 'idle' }], ['walker', 28, 28.5, { state: 'feed' }],
    ['walker', 10, 25, { state: 'dormant', wakeDist: 2, look: { shirt: '#c8c8c0' } }],
    ['walker', 6, 33.5, { state: 'idle' }], ['crawler', 11, 33.3, { state: 'idle' }],
    ['shrieker', 42, 23, { state: 'idle' }], ['walker', 38, 23.5, { state: 'dormant' }], ['runner', 46, 25, { state: 'idle' }],
    ['walker', 40, 34, { state: 'idle', look: { shirt: '#c8c8c0' } }], ['brute', 44, 36, { state: 'idle' }],
  ],
  interacts: [
    { id: 'synth', x: 41.5, z: 30.3, y: 1, r: 1.7, label: w => w.flag('synth_done') ? null : 'Antiviral synthesizer', fn: w => synth(w) },
    { id: 'eli_term', x: 24.5, z: 24.4, y: 1.2, r: 1.6, label: 'Atrium terminal', fn: () => G.ui.dialogLine('TERMINAL', 'CORE STATUS: HOST ORGANISM — ACTIVE. CONTAINMENT INTEGRITY 12%. FIELD DEMONSTRATION: ON SCHEDULE.') },
  ],
  triggers: [
    { x0: 19, z0: 40, x1: 30, z1: 44, flag: 'lab_in', setFlag: 'lab_in', fn: () => { G.game.chapterStart(5); G.game.objective('find_eli'); } },
    { x0: 15, z0: 19, x1: 34, z1: 30, flag: 'lab_hub', setFlag: 'lab_hub', fn: w => labHub(w) },
    { x0: 2, z0: 19, x1: 13, z1: 27, flag: 'lab_office', setFlag: 'lab_office', fn: () => { Horror.radioStatic([['ELI?', 'Nads. You came. I can feel you... all of us can.'], ['ELI?', 'Don\'t be scared. Come down to the core. I kept something for you.']]); Horror.flicker(2); } },
    { x0: 36, z0: 19, x1: 47, z1: 28, flag: 'lab_cont', setFlag: 'lab_cont', fn: () => { G.ui.msg('A coat hangs on the gurney. ELI KERR is stitched on the pocket.'); } },
  ],
  onLoad(w) {
    if (w.flag('synth_done') && !w.flag('core_entered')) w.spawnZombie('collector', 24.5, 41.5, { state: 'hunt' });
  },
};

async function labHub(w) {
  await CS.run(async cs => {
    cs.cam([33, 4.5, 29.6], [24.5, 2, 22], { cut: true, fov: 55 });
    await cs.say('', 'Specimen tanks line the atrium. Some are empty. Some are broken from the inside.', 3.2);
    cs.cam([24.5, 1, 21], [24.5, 2.6, 18.6], { speed: 1, fov: 45 });
    await cs.say('', 'The core door is sealed. Something enormous breathes behind it.', 3);
    G.audio.roar(new THREE.Vector3(24.5, 2, 12), 0.7);
    await cs.wait(1.5);
    await cs.say('SATO', '(radio) You made it. Eli\'s keycard opens the core. And Kerr — finish the antiviral first. The synthesizer is in Sample Prep.', 4.5);
  });
  G.game.objective('find_keycard');
}
async function synth(w) {
  if (!G.inv.has('serum')) { G.ui.msg('The synthesizer needs an antibody template. "E.K. serum" — check Containment.'); G.audio.ui('error'); return; }
  const ok = await G.ui.vialPuzzle(['amber', 'blue', 'red', 'green']);
  if (!ok) return;
  G.inv.remove('serum', 1); G.inv.add('antiviral', 1); G.ui.pickupBanner('antiviral', 1); G.audio.ui('key');
  w.flag('synth_done', true); G.game.puzzle('synth'); G.game.objective('core_door');
  G.game.checkpoint();
  // the Collector's last hunt
  w.after(4, async () => {
    const z = w.spawnHidden('collector', [[24.5, 41.5], [24.5, 34], [8, 33]], { state: 'hunt' });
    Horror.radioStatic([['SATO', 'Kerr! Site cameras — that thing from the precinct just came down the freight lift. It\'s tracking you!']]);
    G.audio.roar(z ? z.pos : G.player.pos, 0.8);
  });
}
