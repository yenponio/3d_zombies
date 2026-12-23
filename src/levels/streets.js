// Chapter 1a — Ember Street (outdoor, rain)
import * as THREE from 'three';
import { G, rand } from '../globals.js';
import { Cutscene as CS, makeActor, Horror } from '../game/cutscene.js';

const LAMP = 0xffc890;
export default {
  id: 'streets', name: 'Ember Street', chapter: 1, W: 46, H: 42, rain: true, moon: 0.35, wallH: 3.4,
  fog: { color: 0x0b0e14, density: 0.055 }, ambient: { sky: 0x2a3448, ground: 0x0a0806, i: 0.45 }, outdoorAmb: true,
  carve(g) {
    g.rect(4, 1, 7, 40, 'p'); g.rect(8, 1, 21, 40, 's'); g.rect(22, 1, 25, 40, 'q');
    g.rect(27, 22, 38, 31, 'm'); g.set(26, 25, 'D', 2, true); g.set(26, 23, '=', 2, true); g.set(26, 28, '=', 3, true);
    g.rect(27, 33, 30, 37, 'k'); g.set(28, 32, 'D');
    g.rect(32, 33, 38, 37, 'o'); g.set(34, 32, 'D');
    g.rect(27, 17, 38, 20, 'b'); g.set(30, 21, 'D');
    g.rect(26, 14, 39, 16, 'a'); g.rect(40, 8, 43, 16, 'a');
    g.set(41, 7, '1', 3);
    g.rect(29, 1, 44, 6, 'c'); g.set(36, 0, '3', 2);
  },
  rooms: {
    s: { name: 'Ember Street', floor: 'asphalt', wall: 'brick', outdoor: true, h: 9 },
    p: { name: 'Ember Street', floor: 'sidewalk', wall: 'redbrick', outdoor: true, h: 9 },
    q: { name: 'Ember Street', floor: 'sidewalk', wall: 'brick', outdoor: true, h: 9 },
    m: { name: 'Corner Mart', floor: 'tiles', wall: 'plaster', h: 3.2, fixedCam: [37.5, 2.9, 30.5] },
    k: { name: 'Mart Storage', floor: 'concrete', wall: 'concrete', h: 3.2, optional: true },
    o: { name: 'Mart Office', floor: 'wood', wall: 'wallpaper', h: 3.2 },
    b: { name: 'Back Lot', floor: 'asphalt', wall: 'redbrick', outdoor: true, h: 7 },
    a: { name: 'Delancey Alley', floor: 'asphalt', wall: 'redbrick', outdoor: true, h: 8, fixedCam: [41.8, 4.5, 15.6] },
    c: { name: 'Halloway Courtyard', floor: 'sidewalk', wall: 'brick', outdoor: true, h: 10 },
  },
  doors: {
    1: { lock: 'gate_key', gate: true, consume: true, label: 'Open courtyard gate', lockMsg: 'The courtyard gate is locked. A tag on the chain reads: "Key — mart night guard".', onUnlock: () => G.game.objective('enter_apartments') },
    3: { transition: { zone: 'apartments', spawn: 'front', label: 'Halloway Apartments' }, label: 'Enter Halloway Apartments', sign: 'HALLOWAY' },
  },
  spawns: { start: { x: 13, z: 34.5, yaw: Math.PI }, from_apts: { x: 36.9, z: 2.2, yaw: 0 } },
  lights: [
    [8, 30, LAMP, 3, 16, { y: 4.7, lamp: true }], [8, 18, LAMP, 3, 16, { y: 4.7, lamp: true, flicker: 0.6 }],
    [21, 24, LAMP, 3, 16, { y: 4.7, lamp: true }], [21, 36, LAMP, 2.5, 14, { y: 4.7, lamp: true, flicker: 0.3 }],
    [14, 9, 0xff7020, 6, 20, { y: 2, fire: true, glow: 4 }], [17, 27, 0xff2020, 2.5, 10, { y: 1.8, flash: 2, alt: 0x2040ff, lamp: true, glow: 1 }],
    [32.5, 26.5, 0xe8f0ff, 2, 10, { flicker: 0.7 }], [35, 35, 0xffd8a0, 1.4, 7], [28.5, 35, 0xffd8a0, 0.6, 5, { flicker: 1 }],
    [33, 19, 0xffb070, 1.8, 10, { y: 3.5, lamp: true }], [41.5, 12, 0xff9050, 1.5, 9, { y: 3.5, lamp: true, flicker: 0.4 }],
    [36.5, 3, 0xffd0a0, 2.5, 12, { y: 3.6, lamp: true }], [12, 37, 0xff3010, 1.2, 6, { y: 2.4, flash: 1.2, lamp: true, glow: 0.8 }],
  ],
  props: [
    ['ambulance', 12, 37.5, 200], ['car', 17, 27.5, 165, { police: true, wrecked: true }], ['bus', 14.5, 9, 92, { burnt: true }],
    ['rubble', 5.5, 9.2, 0, { w: 4 }], ['rubble', 23.5, 9.2, 0, { w: 4 }], ['sawhorse', 11, 12.5, 5], ['sawhorse', 18, 12.6, -8], ['sandbags', 14.5, 12.8, 0, { n: 5 }],
    ['car', 10, 21, 10, { color: '#3a4450' }], ['car', 19.5, 17, 190], ['car', 10.2, 30, 340, { color: '#5a2020' }],
    ['lamp', 6.5, 30, 90], ['lamp', 6.5, 18, 90], ['lamp', 23.3, 24, -90], ['lamp', 23.3, 36, -90],
    ['hydrant', 7.2, 25], ['trashbin', 24.6, 20], ['trashbin', 5, 33], ['cone', 15, 33], ['cone', 16.2, 32.3], ['debris', 18, 22, 0, { n: 6 }], ['papers', 13, 25],
    ['corpse', 13.5, 28.6, 40], ['corpse', 20.5, 20, 200, { shirt: '#4a3020' }],
    ['shelf', 29, 24.5, 90], ['shelf', 29, 28.5, 90], ['shelf', 33, 24.5, 0], ['shelf', 33, 28.5, 0, { wood: true }], ['counter', 36, 24, 90, { len: 3 }], ['vending', 37.8, 30.4, -90], ['fridge', 37.9, 27.5, -90],
    ['crate', 27.8, 36.5], ['crate', 29.8, 36.4, 15, { s: 0.7 }], ['shelf', 28.8, 33.6, 0],
    ['desk', 36, 36.2, 180], ['chair', 36, 35.2, 30, { tipped: true }], ['cabinet', 32.6, 33.6],
    ['dumpster', 31, 14.8, 0], ['dumpster', 42.8, 10.5, 90], ['trashbin', 27.5, 18], ['barrel', 37.6, 17.8], ['barrel', 37, 18.6, 0, { red: true }], ['debris', 34, 19, 0, { n: 5 }],
    ['bench', 32, 2, 0], ['bench', 41, 2, 0], ['trashbin', 30, 5.5], ['car', 44, 4.5, 90, { color: '#2a3a2a' }],
  ],
  decals: [
    ['blood', 13.5, 29, 2.6], ['smear', 15, 27, 2], ['blood', 20.4, 20.5, 1.8], ['blood', 30, 26, 1.2], ['smear', 34.5, 34, 2], ['blood', 36, 35.5, 1.4],
    ['graffiti', 26.08, 15, 2.2, { y: 1.8, wall: 'w', variant: 0 }], ['graffiti', 43.92, 12, 2.2, { y: 1.8, wall: 'e', variant: 1 }], ['blood', 41, 13, 1], ['smear', 41.5, 9.5, 1.6],
  ],
  signs: [['CORNER MART', 25.93, 3.3, 26.5, -90, { bg: '#7a1a10', fg: '#f0e0c0', glow: 0.4, sw: 3, sh: 0.6 }], ['EMBER ST', 8.05, 2.6, 26, 90, { bg: '#1a4a2a', fg: '#e0e0d0', sw: 1.2, sh: 0.3 }]],
  items: [
    ['handgun', 18.6, 26.2, 1, { onPick: () => { G.save.mags.handgun = 12; G.weapons.equip('handgun'); G.game.objective('reach_apartments'); G.ui.hint('Hold RIGHT MOUSE to aim, LEFT MOUSE to fire. R reloads. Press V to switch first/third person.'); } }],
    ['ammo_hg', 18.9, 28.8, 12], ['bandage', 12.6, 35.4, 1],
    ['ammo_hg', 36, 24.2, 10, { y: 1.08 }], ['bandage', 33, 28.5, 1, { y: 0.95 }], ['antiseptic', 29, 28.5, 1, { y: 1.4 }],
    ['bottle', 28.2, 35, 1], ['fuel', 29.6, 34, 1], ['gunpowder', 37.6, 19.6, 2], ['ammo_hg', 42.5, 15.4, 8], ['tag', 31.2, 16, 1],
    ['ammo_hg', 30, 3, 6, { diff: 'nothard' }], ['bandage', 5, 38, 1, { diff: 'easy' }], ['ammo_hg', 23, 31, 10, { diff: 'easy' }], ['tag', 5.2, 2.5, 1], ['spray', 37.6, 36.6, 1, { diff: 'easy' }],
  ],
  docs: [['radio_log', 13.2, 35.6], ['overwatch_flyer', 22.6, 26.5], ['guard_note', 36.6, 36.3, 0.8]],
  zombies: [
    ['walker', 13, 27.9, { state: 'feed', yaw: 0.6 }], ['walker', 14.4, 29.2, { state: 'feed', yaw: -2.2 }],
    ['walker', 20, 23, { state: 'idle' }], ['walker', 6, 20, { state: 'wander', wander: 5 }], ['walker', 23.2, 33, { state: 'dormant', yaw: 1 }],
    ['walker', 30.5, 26.5, { state: 'idle' }], ['walker', 35, 29, { state: 'wander', wander: 3 }],
    ['walker', 36.4, 34.6, { state: 'idle', yaw: 2.5, drop: ['gate_key', 1], look: { shirt: '#2a3a5a' } }],
    ['walker', 34, 15.5, { state: 'idle' }], ['crawler', 31.5, 16.2, { state: 'idle' }], ['walker', 41.5, 9, { state: 'wander', wander: 3 }],
    ['walker', 33, 18.5, { state: 'feed' }], ['walker', 9, 15, { state: 'wander', wander: 6 }],
  ],
  triggers: [
    { x0: 22, z0: 22, x1: 26, z1: 28, fn: w => { Horror.knock(new THREE.Vector3(33, 1, 25), 4, 0.35); G.audio.groan(new THREE.Vector3(32, 1.4, 26), 1, 0.8); } },
    { x0: 26, z0: 13, x1: 30, z1: 17, fn: w => { Horror.silhouette(42.5, 9.2, { dur: 5, vanishDist: 9 }); G.audio.stinger(0.4); } },
    { x0: 8, z0: 12, x1: 22, z1: 16, flag: 'saw_bus', setFlag: 'saw_bus', fn: () => G.ui.msg('The bus is ablaze and the barricade won\'t budge. Need another way north.') },
    { x0: 29, z0: 1, x1: 44, z1: 6, flag: 'court_scare', setFlag: 'court_scare', fn: w => { w.after(1.5, () => Horror.behind('runner', 5)); } },
  ],
  onLoad(w) {
    w.fireT = 0;
    if (!w.flag('intro_done')) {
      w.flag('intro_done', true);
      const partner = makeActor('npc', 11.2, 35.2, 0.4, { shirt: '#7a2a22', skin: '#8a6048', hair: '#111' });
      partner.rig.body.rotation.x = -1.5; partner.rig.body.position.y = 0.2;
      CS.run(async cs => {
        G.player.root.visible = true;
        await cs.title('CHAPTER 1', 'THE OUTBREAK — Ember Street, 02:14 AM', 0.1);
        cs.cam([10, 1.2, 33], [12.5, 1.1, 36], { cut: true, fov: 50 }); G.ui.fade(true, 0.01); await cs.wait(0.5); G.ui.fade(false, 2.5);
        await cs.say('', 'The ambulance is on its side. Rain hisses on the hot engine block.', 3);
        cs.cam([14.5, 1.7, 32], [12, 1.0, 35.3], { speed: 0.8 });
        await cs.say('NADIA', 'Tomas... Tomas, wake up.', 2.4);
        await cs.say('NADIA', '...No pulse. Damn it.', 2.2);
        G.audio.radio();
        cs.cam([16, 2.2, 36], [13, 1.4, 33], { speed: 0.6 });
        await cs.say('OVERWATCH', 'This is Overwatch. All survivors proceed to the Halvern Rail Yard. Evacuation begins at zero-five-hundred.', 4.5);
        await cs.say('NADIA', 'Rail yard. Fine. But first I find Eli.', 2.6);
        G.audio.groan(new THREE.Vector3(13.5, 1, 28.6), 1, 1);
        cs.cam([13, 1.6, 35], [13.6, 0.8, 28.6], { speed: 1.4, fov: 45 });
        await cs.say('', 'Wet, tearing sounds from the dark ahead.', 2.4);
        await cs.say('NADIA', 'I need something better than a trauma kit. That cruiser...', 2.6);
      }).then(() => { G.game.chapterStart(1); G.game.objective('find_weapon'); G.ui.hint('WASD to move, mouse to look, SHIFT to sprint, CTRL to crouch, E to interact, TAB for the inventory.'); });
    }
  },
  update(w, dt) {
    w.fireT -= dt; if (w.fireT <= 0) { w.fireT = 0.05; G.effects.fire({ x: rand(10, 19), y: 1.2, z: rand(8, 10) }, 1, 1.6); if (Math.random() < 0.3) G.effects.smoke({ x: rand(11, 18), y: 3, z: 9 }, 1, 2, 0.06); }
  },
};
