// Chapter 7 — The Escape (Freight Line 9)
import * as THREE from 'three';
import { G } from '../globals.js';
import { Cutscene as CS, makeActor, Horror } from '../game/cutscene.js';
import { BLACK_FILES } from '../game/story.js';

export default {
  id: 'escape', name: 'Freight Line 9', chapter: 7, W: 64, H: 14, wallH: 5, hum: 0.02,
  fog: { color: 0x050304, density: 0.06 }, ambient: { sky: 0x302020, ground: 0x080404, i: 0.3 },
  carve(g) { g.rect(2, 4, 61, 9, 'r'); g.rect(52, 1, 61, 12, 'e'); g.rect(24, 2, 30, 3, 'r'); g.rect(36, 10, 42, 11, 'r'); },
  rooms: { r: { name: 'Freight Line 9', floor: 'concrete', wall: 'sewer', h: 5 }, e: { name: 'Line 9 Platform', floor: 'metal', wall: 'concrete', h: 6 } },
  doors: {},
  spawns: { start: { x: 3.2, z: 6.5, yaw: Math.PI / 2 } },
  lights: [
    [8, 6.5, 0xff3010, 1.2, 9, { flash: 0.8, lamp: true, y: 4 }], [18, 6.5, 0xffa050, 1, 9, { flicker: 0.6, y: 4.5 }], [28, 6.5, 0xffa050, 1, 9, { flicker: 1, y: 4.5 }],
    [38, 6.5, 0xff3010, 1.2, 9, { flash: 0.8, lamp: true, y: 4 }], [47, 6.5, 0xffa050, 1, 9, { flicker: 0.5, y: 4.5 }], [56, 6.5, 0xffe0b0, 2.4, 14, { y: 5 }],
  ],
  props: [
    ['rails', 30, 6.5, 90, { len: 58 }], ['railcart', 57.5, 6.5, 90], ['crate', 12, 4.6], ['barrel', 20, 8.6], ['debris', 22, 5, 0, { n: 8 }], ['crate', 33, 8.4, 30], ['rubble', 44, 4.8, 0, { w: 3 }],
    ['barrel', 50, 8.6, 0, { red: true }], ['pipes', 30, 4.2, 90, { len: 56 }], ['corpse', 26, 7.5, 80], ['corpse', 40, 5.5, 200], ['sandbags', 53, 2.5, 0, { n: 4 }], ['crate', 60, 2, 0], ['crate', 60, 11, 0],
  ],
  decals: [['blood', 26, 7.6, 2], ['smear', 34, 6, 3], ['graffiti', 47, 4.08, 2.4, { y: 2.2, wall: 'n', variant: 6 }]],
  items: [['ammo_smg', 12, 5.6, 30], ['ammo_sg', 24.5, 2.6, 6], ['bandage', 38, 10.6, 1], ['ammo_hg', 30, 8, 12], ['spray', 53, 11.5, 1, { diff: 'nothard' }]],
  zombies: [
    ['walker', 16, 5, { state: 'idle' }], ['crawler', 21, 8, { state: 'idle' }], ['walker', 27, 6, { state: 'feed' }], ['runner', 31, 4.5, { state: 'idle' }],
    ['walker', 39, 8, { state: 'idle' }], ['walker', 41, 5, { state: 'dormant' }], ['crawler', 45, 8, { state: 'idle' }], ['runner', 48, 6, { state: 'idle' }],
  ],
  triggers: [
    { x0: 33, z0: 4, x1: 37, z1: 9, flag: 'esc_hale', setFlag: 'esc_hale', fn: w => { const z = w.spawnZombie('cop', 43, 6.5, { state: 'chase', look: { skin: '#8a8a80', build: 1.1, variant: 3 }, hpMul: 1.5, onDeath: () => { w.flag('hale_freed', true); G.ui.msg('Rest now, Marcus.'); } }); z && z.setState('chase'); G.ui.msg('A uniformed figure lurches out of the dark. The sergeant\'s stripes. Hale.'); G.cam.focus(new THREE.Vector3(43, 1.6, 6.5), 1.5); G.audio.stinger(0.8); } },
    { x0: 50, z0: 1, x1: 61, z1: 12, flag: 'esc_end', setFlag: 'esc_end', fn: w => finale(w) },
  ],
  onLoad(w) {
    w.clock = G.save.difficulty === 'easy' ? 300 : G.save.difficulty === 'hardcore' ? 170 : 220;
    G.game.chapterStart(7);
    G.game.objective('escape');
    const release = () => { if (G.player.pos.x < 8) { w.after(1, release); return; } const z = w.spawnZombie('collector', 2.6, 6.5, { state: 'chase' }); z && z.setState('chase'); G.audio.roar(new THREE.Vector3(2.6, 2, 6.5), 0.8); G.ui.msg('The Collector! It followed you down the line — RUN!'); G.audio.setMusic('boss'); };
    w.after(3, release);
  },
  update(w, dt) {
    if (w.flag('esc_end') || G.state !== 'play') return;
    w.clock -= dt; G.ui.timer(Math.max(0, w.clock), 'STRIKE INBOUND');
    if (w.clock <= 0) { G.ui.timer(null); G.ui.msg('The firestorm reaches the tunnels.'); G.audio.explosion(G.player.pos); G.effects.explosion(G.player.pos.clone()); G.player.hurt(999, null, 'heavy'); }
  },
};

async function finale(w) {
  G.ui.timer(null);
  for (const z of w.zombies) if (!z.dead) z.remove = true;
  const sato = makeActor('doctor', 57.5, 3.4, 0, { skin: '#d4b090', hair: '#1a1a1a' });
  const allBlack = BLACK_FILES.every(f => G.save.files.includes(f));
  await CS.run(async cs => {
    G.audio.setMusic('silent');
    cs.cam([53, 1.7, 9.5], [57.5, 1.4, 4], { cut: true, fov: 45 });
    await cs.say('SATO', 'Kerr. You made it. Of course you did.', 2.6);
    await cs.say('', 'Sato is pointing a pistol at your chest. Behind her, rotor noise grows in the shaft above.', 3.5);
    cs.cam([56, 1.5, 6], [57.5, 1.6, 3.4], { speed: 1.2, fov: 38 });
    await cs.say('SATO', 'Overwatch has a helicopter coming for me. And for the antiviral. I\'m sorry. I truly am.', 4);
    await cs.say('NADIA', 'It was you. The marrow file, the transfer... you sold Eli to them.', 3.4);
    await cs.say('SATO', 'I made sure someone would finish the work. Hand it over, and you can take the cart. They don\'t need you anymore.', 4.5);
  });
  const opts = ['Hand over the antiviral.'];
  if (allBlack) opts.push('Key the radio and broadcast the Black Files — Marlowe\'s briefing, Ambrose\'s orders, all of it.');
  else opts.push('Refuse.');
  const c = await G.ui.choice('LINE 9 PLATFORM', allBlack ? 'You have everything Veyra wanted buried.' : 'She has the gun. You have the cure.', opts);
  sato.remove();
  if (c === 1 && allBlack) G.game.ending('C'); else { G.save.decisions.refused = c === 1; G.game.ending('A'); }
}
