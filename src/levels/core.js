// Chapter 6 — The Final Experiment (Host boss arena)
import * as THREE from 'three';
import { G } from '../globals.js';
import { Cutscene as CS, Horror } from '../game/cutscene.js';
import { Host } from '../game/bosses.js';

const VENTS = [[3.5, 3.5], [32.5, 3.5], [3.5, 20.5], [32.5, 20.5]];
export default {
  id: 'core', name: 'Containment Core', chapter: 6, W: 36, H: 28, wallH: 9, hum: 0.1,
  fog: { color: 0x0a0204, density: 0.04 }, ambient: { sky: 0x402028, ground: 0x0a0204, i: 0.4 },
  carve(g) { g.rect(2, 2, 33, 21, 'z'); g.set(17, 22, '2', 2); g.rect(15, 23, 20, 25, 'a'); g.set(17, 26, '1', 2); g.set(34, 10, '9', 2, true); },
  rooms: {
    z: { name: 'Containment Core', floor: 'metal', wall: 'metal', h: 9, ceil: 'metal' },
    a: { name: 'Core Antechamber', floor: 'labfloor', wall: 'labwall', h: 3.4 },
  },
  doors: {
    1: { transition: { zone: 'lab', spawn: 'from_core', label: 'Central Atrium' }, label: 'Back to the atrium', metal: true, needFlag: 'host_dead', needMsg: 'Sealed. The core has locked down.' },
    2: { metal: true, gate: true, label: 'Core blast door' },
    9: { needFlag: 'chose_escape', needMsg: 'FREIGHT LINE 9 — access requires the core terminal.', metal: true, sign: 'LINE 9', label: 'Freight Line 9', transition: { zone: 'escape', spawn: 'start', label: 'Freight Line 9' }, before: () => G.game.chapterComplete(6) },
  },
  spawns: { start: { x: 17.9, z: 24.6, yaw: Math.PI } },
  lights: [
    [17.5, 9, 0xff3050, 3, 22, { y: 7 }], [5, 5, 0xff2010, 1.4, 10, { flash: 0.6, lamp: true, y: 6 }], [30, 5, 0xff2010, 1.4, 10, { flash: 0.6, lamp: true, y: 6 }],
    [5, 19, 0xc0e0ff, 1.4, 12, { flicker: 0.5 }], [30, 19, 0xc0e0ff, 1.4, 12, { flicker: 0.4 }], [17.5, 24, 0xe0f0ff, 1.2, 6], [31, 4, 0x40ff80, 0.8, 5, { lamp: true, y: 1.8 }],
  ],
  props: [
    ['server', 2.6, 8, 90], ['server', 2.6, 10, 90], ['server', 2.6, 14, 90], ['server', 33.4, 15, -90], ['server', 33.4, 17, -90],
    ['tank', 6, 4, 0, { broken: true }], ['tank', 29, 20, 0], ['tank', 6, 19.5, 0, { broken: true }], ['pipes', 17.5, 2.6, 0, { len: 30 }],
    ['crate', 10, 16, 0], ['crate', 25, 6, 20], ['barrel', 26, 16], ['barrel', 9, 6, 0, { red: true }], ['labbench', 31, 3.4, 0], ['debris', 12, 4, 0, { n: 6 }], ['debris', 24, 18, 0, { n: 6 }],
  ],
  decals: [['blood', 17.5, 14, 5], ['smear', 10, 12, 4], ['smear', 26, 8, 4], ['blood', 30, 18, 2]],
  items: [['ammo_sg', 31, 3.4, 6, { y: 1 }], ['ammo_smg', 3, 18, 40], ['ammo_hg', 32.5, 12, 15], ['bandage', 10, 16, 1, { y: 0.9 }], ['grenade', 26, 15, 1], ['spray', 17.5, 24.5, 1, { diff: 'nothard' }], ['ammo_rv', 3, 4, 4]],
  docs: [['core_terminal', 31.4, 3.3, 1.02]],
  zombies: [],
  triggers: [{ x0: 2, z0: 2, x1: 33, z1: 20.5, flag: 'host_started', setFlag: 'host_started', cond: w => !w.flag('host_dead'), fn: w => hostFight(w) }],
  interacts: [{ id: 'term', x: 31, z: 4.3, y: 1.2, r: 1.8, label: w => w.flag('host_dead') && !w.flag('chose_escape') ? 'Core terminal — Emergency systems' : null, fn: w => decide(w) }],
  onLoad(w) {
    if (!w.flag('core_entered')) { w.flag('core_entered', true); G.game.chapterStart(6); G.game.objective('kill_host'); G.game.checkpoint(); }
    if (w.flag('host_started') && !w.flag('host_dead')) w.flag('host_started', false);
    if (w.flag('host_dead') && !w.flag('chose_escape')) G.game.objective('decide');
  },
  update(w, dt) {
    const b = w.boss;
    if (b && b.phaseN === 3 && !b.dead) {
      w.injectT -= dt; const ep = b.eliPos; const it = w.interacts.find(i => i.id === 'inject'); if (it) it.pos.set(ep.x, 1, ep.z);
      G.ui.timer(Math.max(0, w.injectT), 'INJECT THE ANTIVIRAL');
      if (w.injectT <= 0) { // he regenerates
        w.injectT = 25;
        b.phaseN = 2; b.eliHp = b.eliMax * 0.4; b.eliState = 'roar'; b.eliT = 0; b.eli.body.rotation.x = 0; b.eli.hips.position.y = w.hipY; b.coreGlow.intensity = 4; G.ui.timer(null);
        w.removeInteract('inject'); G.ui.msg('Too slow — the mass knits him back together!'); G.audio.roar(b.c, 0.9); G.ui.bossBar(b.hpFrac, 'ELI — THE HOST');
      }
    }
  },
};

async function hostFight(w) {
  const d = w.doors.find(x => x.ch === '2'); if (d) { d.open = d.st.open = false; d.col.enabled = true; d.cfg = { ...d.cfg, needFlag: 'host_dead', needMsg: 'The blast door has sealed.' }; d.st.unlocked = false; }
  const boss = new Host(17.5, 9, { vents: VENTS, onPhase3: b => phase3(w, b), onDefeat: () => {} }); w.boss = boss; G.scene.add(boss.root);
  G.session.bossStartDeaths = G.save.stats.deaths;
  await CS.run(async cs => {
    G.audio.setMusic('silent');
    cs.cam([17.5, 1.6, 19], [17.5, 3, 9], { cut: true, fov: 55 });
    await cs.say('', 'The core chamber is a cathedral of flesh. Veins climb the walls toward a pulsing mass.', 3.5);
    cs.cam([17.5, 2.2, 14], [17.5, 2.2, 11.3], { speed: 0.7, fov: 34 });
    await cs.say('NADIA', '...Eli?', 1.6);
    await cs.say('ELI', 'Nads. You found me. I knew you would — you always did.', 3);
    await cs.say('ELI', 'I can hear all of them. Every one in the city. They\'re so hungry, Nads. And they want you.', 4);
    cs.cam([24, 1, 15], [17.5, 4, 8], { speed: 1, fov: 50 });
    G.audio.roar(boss.c, 0.7); G.cam.shake(0.8);
    await cs.title('THE HOST', 'Eli Kerr — Patient Zero', 2.6);
    await cs.say('SATO', '(radio) The pustules feed it! Burst them!', 2.4);
  });
  boss.state = 'fight'; G.audio.setMusic('boss'); G.ui.bossBar(1, boss.name);
  G.ui.hint('Shoot the three glowing pustules. Watch the floor for red warning circles.');
}
function phase3(w, b) {
  w.injectT = 25; w.hipY = b.eli.hips.position.y;
  G.ui.msg('Eli collapses — get close and INJECT the antiviral!');
  w.addInteract({ id: 'inject', x: b.eliPos.x, z: b.eliPos.z, y: 1, r: 2.4, label: () => G.inv.has('antiviral') ? 'Inject the antiviral' : null, fn: () => inject(w, b) });
}
async function inject(w, b) {
  w.removeInteract('inject'); G.ui.timer(null); G.ui.bossBar(null);
  b.defeat(); w.flag('host_dead', true);
  if (G.save.stats.deaths === G.session.bossStartDeaths) G.game.achieve('instinct');
  await CS.run(async cs => {
    const ep = b.eliPos;
    cs.cam([ep.x + 1.2, 1.2, ep.z + 1.6], [ep.x, 0.9, ep.z], { cut: true, fov: 38 });
    G.audio.setMusic('ending');
    await cs.say('', 'The needle sinks in. The mass shudders. Every vein in the chamber goes still.', 3.5);
    await cs.say('ELI', 'Nads...? It\'s quiet. It\'s finally quiet.', 3);
    await cs.say('NADIA', 'I\'ve got you. I\'ve got you, little brother.', 2.6);
    await cs.say('ELI', 'Listen. The vents... the core can push the antiviral into every drain in the city. Everyone still alive out there... it could save them.', 5);
    await cs.say('ELI', 'But someone has to hold the valve. Nine minutes. The bombers will be here first.', 4);
    await cs.say('ELI', 'Or you take it and run. Line 9. Get it out. Make them answer for this.', 3.6);
    await cs.say('ELI', 'Your choice, Nads. It was always going to be... your...', 3);
    await cs.say('', 'His hand goes limp in yours.', 2.5);
  });
  w.boss = null; G.audio.setMusic('ambient');
  const d = w.doors.find(x => x.ch === '2'); if (d) { d.st.unlocked = true; d.cfg = { ...d.cfg, needFlag: null }; }
  G.game.objective('decide'); G.game.checkpoint();
}
async function decide(w) {
  const files = G.save.files.length;
  const c = await G.ui.choice('CORE TERMINAL — EMERGENCY SYSTEMS', 'The bombers are inbound. Eli is gone. What do you do?', [
    'Disperse the antiviral through the city — and stay to hold the valve.',
    'Take the antiviral and escape down Freight Line 9.',
  ]);
  if (c === 0) { G.save.decisions.final = 'sacrifice'; G.game.ending('B'); }
  else if (c === 1) { G.save.decisions.final = 'escape'; w.flag('chose_escape', true); G.game.objective('escape'); G.ui.msg('Freight Line 9 unlocked.'); G.audio.ui('success'); }
}
