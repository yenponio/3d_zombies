// Chapter 1b — Halloway Apartments
import * as THREE from 'three';
import { G } from '../globals.js';
import { Cutscene as CS, Horror } from '../game/cutscene.js';

const W = 0xffd8a8;
export default {
  id: 'apartments', name: 'Halloway Apartments', chapter: 1, W: 40, H: 34, wallH: 3.0, hum: 0.04,
  fog: { color: 0x030305, density: 0.07 }, ambient: { sky: 0x202430, ground: 0x080604, i: 0.28 },
  carve(g) {
    g.rect(14, 26, 25, 32, 'l'); g.set(19, 33, '1', 2); g.rect(18, 24, 21, 25, 'l');
    g.rect(3, 21, 36, 23, 'h');
    g.rect(3, 25, 12, 32, 'a'); g.set(7, 24, 'D');
    g.rect(27, 25, 36, 32, 'b'); g.set(31, 24, 'D'); g.set(31, 33, '=', 3);
    g.rect(3, 12, 11, 19, 'c'); g.set(6, 20, '2', 2);
    g.rect(13, 12, 22, 19, 'd'); g.set(16, 20, 'D');
    g.rect(24, 14, 30, 19, 's'); g.set(27, 20, '5');
    g.rect(32, 12, 36, 19, 'u'); g.set(34, 20, 'D');
    g.rect(13, 8, 36, 10, 'n'); g.set(34, 11, 'D'); g.set(16, 11, 'D');
    g.rect(3, 1, 11, 10, 'r'); g.set(12, 8, 'D', 2, true); g.set(6, 0, '9', 2);
  },
  rooms: {
    l: { name: 'Lobby', floor: 'checker', wall: 'wallpaper', h: 3.4, fixedCam: [24.5, 3.0, 32.5] },
    h: { name: 'Ground Floor Hallway', floor: 'carpet', wall: 'wallpaper', fixedCam: [35.5, 2.6, 22] },
    a: { name: 'Apartment 1A', floor: 'wood', wall: 'wallpaper', optional: true },
    b: { name: 'Apartment 1B — Brennan', floor: 'wood', wall: 'wallpaper' },
    c: { name: 'Vacant Unit 1C', floor: 'concrete', wall: 'plaster' },
    d: { name: 'Apartment 1D', floor: 'carpet', wall: 'wallpaper' },
    s: { name: 'Superintendent\'s Office', floor: 'wood', wall: 'plaster', safe: true, h: 2.8 },
    u: { name: 'Laundry Room', floor: 'tiles', wall: 'tilewall', optional: true },
    n: { name: 'Service Corridor', floor: 'concrete', wall: 'concrete' },
    r: { name: 'Boiler Room', floor: 'concrete', wall: 'brick', h: 3.6, optional: true },
  },
  doors: {
    1: { transition: { zone: 'streets', spawn: 'from_apts', label: 'Ember Street' }, label: 'Exit to the courtyard' },
    2: { code: '0412', codeType: 'dial', label: 'Padlocked door (1C)', codeHint: 'A 4-dial padlock. "Same code as all vacant units."', onUnlock: () => { G.game.puzzle('padlock_1c'); G.game.objective('find_cutters'); } },
    5: { safe: true, sign: 'SUPER' },
    9: { lock: 'cutters', consume: true, lockMsg: 'The back door is chained shut. Something heavy could cut it.', transition: { zone: 'police', spawn: 'garage', label: '8th Precinct' }, label: 'Back door — Kessler Lane', before: () => { G.game.chapterComplete(1); } },
  },
  spawns: { front: { x: 19.9, z: 31.8, yaw: Math.PI }, from_police: { x: 6.9, z: 1.6, yaw: 0 } },
  lights: [
    [19.5, 29, W, 1.6, 9, { flicker: 0.2 }], [8, 22, W, 1.2, 8, { flicker: 0.8 }], [20, 22, W, 1.3, 8], [31, 22, W, 1.1, 8, { flicker: 0.5 }],
    [7, 28, 0xffc080, 0.8, 7, { lamp: true, y: 1.3 }], [31, 28, W, 1.2, 8], [7, 15, 0xc0d0ff, 0.5, 6, { flicker: 1 }], [17.5, 15, 0xffb070, 1, 8, { lamp: true, y: 1.6 }],
    [27, 16.5, 0xffe0a0, 1.6, 8], [34, 15, 0xd0f0ff, 1, 7, { flicker: 0.9 }], [24, 9, W, 0.9, 8, { flicker: 0.6 }], [7, 5, 0xff8040, 1.5, 9],
  ],
  props: [
    ['sofa', 15.4, 29, 90], ['table', 17, 30.5, 0], ['desk', 23.5, 27.5, -90, { pc: false }], ['cabinet', 24.6, 31.8], ['cabinet', 24.6, 31.1], ['chair', 22.6, 27.6, 90],
    ['bed', 4.5, 30.5, 90], ['tv', 11.4, 27, -90], ['table', 8.5, 26.5, 0], ['chair', 8.5, 27.5, 180, { tipped: true }], ['shelf', 11.6, 31.3, -90, { wood: true }],
    ['table', 31, 27, 0], ['chair', 30, 27, 90], ['chair', 32, 27.4, -100, { tipped: true }], ['fridge', 35.8, 25.6, -90], ['counter', 35.7, 28.5, -90, { len: 2.4 }], ['bed', 29, 31, 90], ['tv', 27.6, 29, 90],
    ['shelf', 4, 13.4, 90], ['shelf', 4, 17, 90], ['crate', 9.5, 13, 10], ['crate', 10.4, 18.4, 0, { s: 0.7 }], ['table', 8, 16, 90],
    ['sofa', 18, 13, 0], ['table', 18, 15, 0], ['tv', 18, 18.5, 180], ['shelf', 21.6, 16, -90, { wood: true }], ['bed', 14.4, 17.5, 0],
    ['desk', 29.3, 15.6, -90, { pc: false }], ['bench', 25, 18.7, 180], ['shelf', 24.5, 14.6, 0, { wood: true }],
    ['fridge', 32.5, 12.6, 0], ['fridge', 33.4, 12.6, 0], ['fridge', 35.5, 12.6, 0], ['table', 35.4, 17, 90],
    ['pipes', 24, 9, 0, { len: 22 }], ['debris', 28, 9.2, 0, { n: 6 }], ['barrel', 35.6, 9.6], ['crate', 14, 8.6],
    ['generator', 6, 3, 0], ['barrel', 10.4, 1.8], ['barrel', 10.4, 2.6, 0, { red: true }], ['pipes', 7, 6, 90, { len: 8 }], ['shelf', 10.5, 7, -90],
    ['corpse', 22.5, 22.3, 260], ['corpse', 34, 30, 10, { shirt: '#5a3a4a' }],
  ],
  decals: [['blood', 22.5, 22.5, 2], ['smear', 26, 22, 2.4], ['blood', 7.5, 24.8, 1], ['blood', 34, 30.3, 1.8], ['graffiti', 3.08, 22, 2, { y: 1.6, wall: 'w', variant: 4 }], ['smear', 17, 9, 2], ['blood', 5, 5, 1.2]],
  items: [
    ['ammo_hg', 23.5, 27.5, 8, { y: 0.8 }], ['bandage', 8.5, 26.5, 1, { y: 0.8 }], ['gunpowder', 11.6, 31.3, 2, { y: 0.95 }],
    ['cutters', 8, 16, 1, { y: 0.8, onPick: () => G.game.objective('leave_apartments') }],
    ['pouch', 18, 15, 1, { y: 0.8 }], ['ammo_hg', 21.5, 16, 6, { y: 1.4 }], ['antiseptic', 35.4, 17, 1, { y: 0.8 }],
    ['ammo_hg', 10.4, 7, 10, { y: 0.95 }], ['tag', 4.5, 1.8, 1], ['tag', 35.5, 9.8, 1], ['spray', 24.5, 14.6, 1, { y: 0.95, diff: 'nothard' }], ['tape', 29.3, 16.2, 2, { y: 0.8, diff: 'hardcore' }],
    ['ammo_hg', 19, 27, 10, { diff: 'easy' }], ['bandage', 26, 17, 1, { diff: 'easy' }],
  ],
  docs: [['super_memo', 29.3, 15.2, 0.8], ['brennan_calendar', 31.3, 26.6, 0.8], ['dan_letter', 28.4, 31, 0.6], ['black1', 6.2, 3.2, 1.45]],
  saves: [[25.6, 15.5, 90]], boxes: [[29.5, 18.5, 180]],
  zombies: [
    ['walker', 16, 27.5, { state: 'idle' }], ['walker', 11, 22, { state: 'wander', wander: 6 }], ['walker', 29, 22.5, { state: 'idle' }],
    ['walker', 5, 30.5, { state: 'dormant', yaw: 1.6, wakeDist: 2.2 }], ['walker', 10, 28, { state: 'idle' }],
    ['walker', 20, 17, { state: 'idle' }], ['walker', 14.5, 13.5, { state: 'feed' }], ['crawler', 34.5, 15, { state: 'idle' }],
    ['walker', 22, 9.3, { state: 'wander', wander: 6 }], ['crawler', 30, 9.4, { state: 'idle' }],
    ['walker', 8, 5, { state: 'idle' }], ['walker', 5, 8.5, { state: 'wander', wander: 3 }],
  ],
  triggers: [
    { x0: 14, z0: 26, x1: 25, z1: 31, flag: 'apt_phone', setFlag: 'apt_phone', fn: w => {
      Horror.phone(23.6, 27.3, { label: 'Answer the ringing phone', lines: [['???', '...N-Nads? Nadia? If you... can hear this...'], ['???', 'Don\'t go to the rail yard. It\'s not a rescue. Find Dr. Sato. St. Ives.'], ['???', 'They\'re listening. Everything is listening. I can hear them all—'], ['NADIA', 'Eli?! ELI! ...Dead line.']], onAnswer: () => { G.save.flags.heard_eli = true; G.game.objective('find_cutters'); } });
    } },
    { x0: 3, z0: 21, x1: 13, z1: 23, flag: 'apt_blackout', setFlag: 'apt_blackout', fn: () => { Horror.blackout(2.2); Horror.footsteps(new THREE.Vector3(4, 4, 22), new THREE.Vector3(14, 4, 22), 7, 1.2); } },
    { x0: 29, z0: 28, x1: 36, z1: 32, flag: 'apt_window', setFlag: 'apt_window', fn: w => { w.after(0.8, () => Horror.windowCrash(32, 33, 32, 31.6, 'runner')); } },
    { x0: 13, z0: 8, x1: 20, z1: 10, flag: 'apt_shadow', setFlag: 'apt_shadow', fn: () => Horror.silhouette(35, 9, { dur: 3.5, vanishDist: 12 }) },
  ],
  onLoad(w) {
    if (!w.flag('apt_intro')) { w.flag('apt_intro', true); G.game.objective('find_cutters'); G.ui.hint('Safe rooms (green signs) have a recorder to save your game and an item box. Enemies never enter them.'); }
  },
};
