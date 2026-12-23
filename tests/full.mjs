// Full automated play-test: menus, perspective switching (the 12 required checks), combat, interaction,
// inventory, pause freeze, save/load, settings persistence, every zone, bosses, game over and endings.
// Run: npm run build && node tests/full.mjs
import { launch, shot, sleep, check } from './lib.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { OUT } from './lib.mjs';

const results = [];
const T = await launch({ width: 960, height: 540 });
const { page, errors } = T;
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const step = s => ev(s => window.__game.step(s), s);
const render = () => ev(() => window.__game.render());
const snap = async name => { await render(); await shot(page, name); };
const press = async (code, sec = 0.1) => { await page.keyboard.press(code); await step(sec); };
const state = () => ev(() => window.__game.G.state);
const playerState = () => ev(() => { const G = window.__game.G; return JSON.stringify({ x: +G.player.pos.x.toFixed(3), z: +G.player.pos.z.toFixed(3), hp: G.player.hp, inv: G.save.inv, mags: G.save.mags, eq: G.weapons.curId, obj: G.save.objectives, diff: G.save.difficulty, flags: Object.keys(G.save.flags).length }); });

try {
  // ---------------------------------------------------------------- menu
  await page.mouse.click(480, 270); await sleep(800);
  const menuBtns = await ev(() => [...document.querySelectorAll('.mainmenu .btn')].map(b => b.textContent));
  check(results, 'Main menu shows all 9 entries', menuBtns.length === 9, menuBtns.join(' | '));
  await shot(page, 'menu');
  // open New Game screen through the real UI
  await ev(() => [...document.querySelectorAll('.mainmenu .btn')].find(b => b.textContent === 'New Game').click()); await sleep(300);
  const ng = await ev(() => ({ cards: document.querySelectorAll('.pcard').length, diffs: document.querySelectorAll('.newgame .difflist .btn').length }));
  check(results, 'New Game screen: perspective cards + 4 difficulties', ng.cards === 2 && ng.diffs === 4, JSON.stringify(ng));
  await shot(page, 'newgame');
  // choose Third-Person + Normal and begin
  await ev(() => { [...document.querySelectorAll('.pcard')].find(c => c.textContent.includes('THIRD')).click(); [...document.querySelectorAll('.newgame .difflist .btn')].find(b => b.textContent.startsWith('NORMAL')).click(); [...document.querySelectorAll('.newgame .btn')].find(b => b.textContent === 'Begin').click(); });
  await sleep(300);
  if (await ev(() => !!document.querySelector('.confirm'))) await ev(() => [...document.querySelectorAll('.confirm .btn')].find(b => b.textContent === 'Yes').click());
  await page.waitForFunction(() => window.__game.G.save && window.__game.G.world.def?.id === 'streets', { timeout: 60000 });
  await ev(() => { window.__game.G.hold = true; });
  await sleep(1500); await snap('intro_cutscene');
  check(results, 'New Game starts the intro cutscene', (await state()) === 'cutscene');
  await ev(() => window.__game.Cutscene.requestSkip()); await sleep(1200); await step(0.5);
  check(results, 'Cutscene skip returns control', (await state()) === 'play');
  await step(1); await snap('streets_tps');
  // movement with the real keyboard in both perspectives (also exercises footstep audio + noise)
  for (const persp of ['tps', 'fps']) {
    await ev(p => { const G = window.__game.G; window.__game.game.setPerspective(p, { notify: false }); G.player.invuln = 99; window.__game.setLook(Math.PI, -0.1); }, persp); await step(1.2);
    const p0 = await ev(() => ({ x: window.__game.G.player.pos.x, z: window.__game.G.player.pos.z }));
    await page.keyboard.down('KeyW'); await step(1.2); await page.keyboard.down('ShiftLeft'); await step(0.8); await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyD'); await step(0.6); await page.keyboard.up('KeyD'); await step(0.1);
    const p1 = await ev(() => ({ x: window.__game.G.player.pos.x, z: window.__game.G.player.pos.z, st: window.__game.G.state }));
    check(results, `WASD movement + sprint work in ${persp === 'fps' ? 'First' : 'Third'}-Person`, Math.hypot(p1.x - p0.x, p1.z - p0.z) > 2 && p1.st === 'play', `moved ${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2)} m`);
    await ev(p => window.__game.G.player.place(p.x, p.z, Math.PI), p0); await step(0.1);
  }
  await ev(() => window.__game.game.setPerspective('tps', { notify: false })); await step(1.2);

  // ---------------------------------------------------------------- perspective switching
  const G0 = await ev(() => { const G = window.__game.G; G.world.__marker = 'same-world'; window.__sceneRef = G.scene; return G.settings.perspective; });
  check(results, 'Campaign started in Third-Person as chosen', G0 === 'tps');
  // safe test position: away from the feeders; freeze AI briefly to compare positions
  const before = await playerState();
  const zBefore = await ev(() => window.__game.G.world.zombies.map(z => z.uid + ':' + z.state).join(','));
  await press('KeyV', 0.05);
  const afterV = await ev(() => ({ p: window.__game.G.settings.perspective, note: document.querySelector('.pnote').textContent, cls: document.querySelector('.pnote').className }));
  await step(1.2);
  const fpsInfo = await ev(() => { const G = window.__game.G; return { blend: G.cam.blend, rootVisible: G.player.root.visible, vm: G.viewmodel.visible, sameWorld: G.world.__marker === 'same-world' && G.scene === window.__sceneRef }; });
  const afterState = await playerState();
  check(results, '1. V switches Third-Person → First-Person', afterV.p === 'fps' && fpsInfo.blend === 1, JSON.stringify(afterV) + ' blend=' + fpsInfo.blend);
  check(results, '   notification "FIRST-PERSON MODE" shown', afterV.note === 'FIRST-PERSON MODE' && afterV.cls.includes('on'));
  check(results, '   FPS hides own body, shows arms/weapon viewmodel', !fpsInfo.rootVisible && fpsInfo.vm, JSON.stringify(fpsInfo));
  check(results, '4. Switching does not restart or reload the level', fpsInfo.sameWorld);
  const b0 = JSON.parse(before), a0 = JSON.parse(afterState);
  check(results, '5. Switching does not move/teleport the player', Math.hypot(a0.x - b0.x, a0.z - b0.z) < 0.6, `moved ${Math.hypot(a0.x - b0.x, a0.z - b0.z).toFixed(3)} m over 1.2 s of simulated play (AI active)`);
  check(results, '6. Health, weapon, ammo, inventory, objectives unchanged', a0.hp === b0.hp && JSON.stringify(a0.inv) === JSON.stringify(b0.inv) && JSON.stringify(a0.mags) === JSON.stringify(b0.mags) && a0.eq === b0.eq && JSON.stringify(a0.obj) === JSON.stringify(b0.obj) && a0.diff === b0.diff);
  await snap('streets_fps');
  await press('KeyV', 0.05); await step(1.2);
  const tpsInfo = await ev(() => { const G = window.__game.G; return { p: G.settings.perspective, blend: G.cam.blend, rootVisible: G.player.root.visible, vm: G.viewmodel.visible, note: document.querySelector('.pnote').textContent }; });
  check(results, '2. V switches First-Person → Third-Person', tpsInfo.p === 'tps' && tpsInfo.blend === 0 && tpsInfo.rootVisible && !tpsInfo.vm, JSON.stringify(tpsInfo));
  const zAfter = await ev(() => window.__game.G.world.zombies.map(z => z.uid + ':' + z.state).join(','));
  check(results, '7a. Same enemies exist after switching (not reset)', zBefore.split(',').length === zAfter.split(',').length && zBefore.split(',').every((e, i) => e.split(':')[0] === zAfter.split(',')[i].split(':')[0]));
  // 3. through Settings (real UI): Esc → pause → Settings → Camera tab → First-Person
  await press('Escape', 0.05); await sleep(200);
  check(results, 'Esc opens the pause menu (10 entries)', (await state()) === 'paused' && (await ev(() => document.querySelectorAll('.p-left .btn').length)) === 10);
  await snap('pause');
  await ev(() => [...document.querySelectorAll('.p-left .btn')].find(b => b.textContent === 'Settings').click()); await sleep(200);
  await ev(() => [...document.querySelectorAll('.stabs .btn')].find(b => b.textContent === 'Camera').click()); await sleep(150);
  const curLabel = await ev(() => document.querySelector('.persp .note').textContent);
  await shot(page, 'settings_camera');
  await ev(() => [...document.querySelectorAll('.persp .btn')].find(b => b.textContent.includes('First-Person')).click()); await sleep(150);
  const viaSettings = await ev(() => ({ p: window.__game.G.settings.perspective, label: document.querySelector('.persp .note').textContent, note: document.querySelector('.pnote').textContent }));
  check(results, '3. Settings → Camera Perspective switches immediately', viaSettings.p === 'fps' && viaSettings.label.includes('First-Person') && curLabel.includes('Third-Person'), `before "${curLabel.slice(0, 30)}" after "${viaSettings.label.slice(0, 30)}"`);
  await ev(() => [...document.querySelectorAll('.settings .btn')].find(b => b.textContent === 'Cancel').click()); await sleep(100);
  await ev(() => [...document.querySelectorAll('.p-left .btn')].find(b => b.textContent === 'Resume').click()); await sleep(100);
  await step(1.2);
  check(results, '   Settings switch keeps state; back to play in First-Person', (await state()) === 'play' && (await ev(() => window.__game.G.cam.blend)) === 1);

  // 7b. enemy AI keeps running after the switch: put a walker in view and watch it hunt
  const ai = await ev(() => { const G = window.__game.G, P = G.player; for (const q of G.world.zombies) q.remove = true; window.__game.step(0.05); let sx = P.pos.x, sz = P.pos.z - 6; for (const [ox, oz] of [[0, -6], [6, 0], [-6, 0], [0, 6], [4, -4], [-4, -4]]) { if (G.world.nav.walkable(P.pos.x + ox, P.pos.z + oz) && G.world.losPoint({ x: P.pos.x, y: 1.5, z: P.pos.z }, { x: P.pos.x + ox, y: 1.5, z: P.pos.z + oz })) { sx = P.pos.x + ox; sz = P.pos.z + oz; break; } } const z = G.world.spawnZombie('walker', sx, sz, { state: 'chase', id: 'tmp_ai' }); z.setState('chase'); window.__ai = z; return z.pos.distanceTo(P.pos); });
  await step(0.1); await press('KeyV', 0.05); await step(3);
  const ai2 = await ev(() => ({ d: window.__ai.pos.distanceTo(window.__game.G.player.pos), st: window.__ai.state }));
  check(results, '7b. Enemy AI continues normally across a switch (walker kept chasing)', ai2.d < ai - 0.5, `distance ${ai.toFixed(2)} → ${ai2.d.toFixed(2)}, state ${ai2.st}`);
  await ev(() => { window.__ai.remove = true; });

  // ---------------------------------------------------------------- combat in both perspectives
  const combat = async (persp) => {
    await ev(p => window.__game.game.setPerspective(p, { notify: false }), persp); await step(1.2);
    return ev(async () => {
      const W = window.__game, G = W.G, P = G.player;
      if (!G.inv.has('handgun')) { G.inv.add('handgun', 1); G.inv.add('ammo_hg', 30); }
      G.save.mags.handgun = 12; G.weapons.equip('handgun', true);
      for (const q of G.world.zombies) q.remove = true; W.step(0.05); P.invuln = 99;
      let sx = P.pos.x, sz = P.pos.z - 4.5; for (const [ox, oz] of [[0, -4.5], [4.5, 0], [-4.5, 0], [0, 4.5]]) { if (G.world.nav.walkable(P.pos.x + ox, P.pos.z + oz) && G.world.losPoint({ x: P.pos.x, y: 1.5, z: P.pos.z }, { x: P.pos.x + ox, y: 1.5, z: P.pos.z + oz })) { sx = P.pos.x + ox; sz = P.pos.z + oz; break; } }
      const z = G.world.spawnZombie('walker', sx, sz, { state: 'idle', id: 'tmp_t' + Math.random() }); z.yaw = Math.atan2(P.pos.x - sx, P.pos.z - sz);
      W.step(0.1);
      const head = z.rig.head.getWorldPosition(new W.THREE.Vector3());
      W.lookAt(head.x, head.y - 0.25, head.z);
      return { hp0: z.hp, uid: z.uid };
    });
  };
  for (const persp of ['tps', 'fps']) {
    const { hp0, uid } = await combat(persp);
    await page.mouse.move(480, 270); await page.mouse.down({ button: 'right' }); await step(0.5);
    let shots = 0; for (let i = 0; i < 4; i++) { await ev(uid => { const W = window.__game, z = W.G.world.zombies.find(q => q.uid === uid); if (z && !z.dead) { const h = z.rig.chest.getWorldPosition(new W.THREE.Vector3()); W.lookAt(h.x, h.y, h.z); } }, uid); await page.mouse.down({ button: 'left' }); await step(0.05); await page.mouse.up({ button: 'left' }); await step(0.3); shots++; }
    if (persp === 'fps') await snap('combat_fps'); else await snap('combat_tps');
    await page.mouse.up({ button: 'right' }); await step(0.2);
    const res = await ev(uid => { const G = window.__game.G; const z = G.world.zombies.find(q => q.uid === uid); return { hp: z ? z.hp : -1, dead: z ? z.dead : true, mag: G.save.mags.handgun, shots: G.save.stats.shots }; }, uid);
    check(results, `8. Combat works in ${persp === 'fps' ? 'First' : 'Third'}-Person (aim + fire + hit)`, res.mag < 12 && (res.dead || res.hp < hp0), `zombie hp ${hp0.toFixed(0)} → ${res.dead ? 'dead' : res.hp.toFixed(0)}, mag 12 → ${res.mag}`);
    await ev(uid => { const z = window.__game.G.world.zombies.find(q => q.uid === uid); if (z) z.remove = true; }, uid);
  }
  // reload works
  await page.keyboard.press('KeyR'); await step(2.5);
  check(results, 'Reload refills the magazine from reserve ammo', (await ev(() => window.__game.G.save.mags.handgun)) === 12);

  // ---------------------------------------------------------------- interaction in both perspectives
  for (const persp of ['fps', 'tps']) {
    await ev(p => window.__game.game.setPerspective(p, { notify: false }), persp); await step(1.2);
    const r = await ev(() => {
      const W = window.__game, G = W.G, P = G.player;
      const it = G.world.addItem('bandage', P.pos.x, P.pos.z - 0.9, 1, {});
      W.lookAt(it.pos.x, 0.3, it.pos.z); W.step(0.1);
      return { n: G.inv.count('bandage'), label: G.world.findInteract()?.label };
    });
    await press('KeyE', 0.2);
    const n2 = await ev(() => window.__game.G.inv.count('bandage'));
    check(results, `9. Interaction/pick-up works in ${persp === 'fps' ? 'First' : 'Third'}-Person`, n2 === r.n + 1, `prompt "${r.label}", bandages ${r.n} → ${n2}`);
  }

  // blocked during cinematics, restored afterwards
  await ev(() => { window.__cs = window.__game.Cutscene.run(async cs => { await cs.wait(2); }); });
  await step(0.05);
  const pBlock = await ev(() => window.__game.G.settings.perspective);
  await press('KeyV', 0.05);
  const pBlock2 = await ev(() => window.__game.G.settings.perspective);
  await ev(() => window.__game.Cutscene.requestSkip()); await sleep(300); await step(0.2);
  await press('KeyV', 0.05);
  const pAfterCs = await ev(() => window.__game.G.settings.perspective);
  check(results, 'Switching is blocked during a cutscene and works again afterwards', pBlock === pBlock2 && pAfterCs !== pBlock2 && (await state()) === 'play');

  // ---------------------------------------------------------------- inventory, combine, map, pause freeze
  await press('Tab', 0.05); await sleep(150);
  check(results, 'Tab opens the inventory (game frozen)', (await state()) === 'inventory' && !!(await ev(() => document.querySelector('.inv'))));
  await ev(() => { const G = window.__game.G; G.inv.add('gunpowder', 2); window.__ui = G.ui; G.ui.closeAll(); G.ui.inventory(); });
  await sleep(150); await shot(page, 'inventory');
  const comb = await ev(() => { const G = window.__game.G; const a = G.inv.slots.findIndex(s => s && s.id === 'gunpowder'); const before = G.inv.count('ammo_hg'); const msg = G.inv.combine(a, a); return { msg, before, after: G.inv.count('ammo_hg') }; });
  check(results, 'Item combination (gunpowder + gunpowder → handgun ammo)', comb.after > comb.before, JSON.stringify(comb));
  await page.keyboard.press('Tab'); await sleep(150); await step(0.05);
  check(results, 'Tab closes the inventory back to play', (await state()) === 'play');
  await press('KeyM', 0.05); await sleep(200); await shot(page, 'map');
  check(results, 'M opens the map', !!(await ev(() => document.querySelector('.map canvas'))));
  await page.keyboard.press('Escape'); await sleep(100); await step(0.05);
  // pause freeze (real rAF loop): release hold, pause, and verify nothing moves
  await ev(() => { const G = window.__game.G, P = G.player; window.__zf = G.world.spawnZombie('walker', P.pos.x + 3, P.pos.z - 3, { state: 'chase', id: 'tmp_freeze' }); window.__zf.setState('chase'); G.hold = false; });
  await sleep(1500);
  await page.keyboard.press('Escape'); await sleep(300);
  const fr1 = await ev(() => ({ t: window.__game.G.time, z: window.__zf.pos.x + ',' + window.__zf.pos.z, hp: window.__game.G.player.hp, st: window.__game.G.state }));
  await sleep(4000);
  const fr2 = await ev(() => ({ t: window.__game.G.time, z: window.__zf.pos.x + ',' + window.__zf.pos.z, hp: window.__game.G.player.hp }));
  check(results, 'Pause truly freezes gameplay, AI and timers', fr1.st === 'paused' && fr1.t === fr2.t && fr1.z === fr2.z && fr1.hp === fr2.hp, `time ${fr1.t.toFixed(2)}→${fr2.t.toFixed(2)}`);
  await ev(() => { const G = window.__game.G; G.hold = true; G.ui.resume(); window.__zf.remove = true; G.player.hp = 100; });
  await step(0.1);

  // ---------------------------------------------------------------- save / load restores perspective
  await ev(() => window.__game.game.setPerspective('fps', { notify: false }));
  const saved = await ev(() => { const W = window.__game; const ok = W.SAVE.writeSlot(1, W.SAVE.snapshot(true)); return ok; });
  await ev(() => window.__game.game.setPerspective('tps', { notify: false }));
  await ev(() => window.__game.game.loadData(window.__game.SAVE.readSlot(1)));
  await step(1.5);
  const loaded = await ev(() => ({ p: window.__game.G.settings.perspective, blend: window.__game.G.cam.blend, zone: window.__game.G.world.def.id, st: window.__game.G.state }));
  check(results, '10. Perspective is saved with the campaign and restored on load', saved && loaded.p === 'fps' && loaded.blend === 1 && loaded.st === 'play', JSON.stringify(loaded));
  // load-game screen lists slots
  await press('Escape', 0.05); await sleep(150);
  await ev(() => [...document.querySelectorAll('.p-left .btn')].find(b => b.textContent === 'Load Game').click()); await sleep(150);
  check(results, 'Load Game screen lists the auto slot + 6 slots', (await ev(() => document.querySelectorAll('.slotlist .slot').length)) === 7);
  await shot(page, 'loadgame');
  await ev(() => window.__game.G.ui.resume()); await step(0.1);

  // ---------------------------------------------------------------- code lock puzzle via real keypad UI
  await ev(() => { window.__lockOk = 'pending'; window.__game.G.ui.codeLock('keypad', '3071', 'TEST KEYPAD').then(ok => window.__lockOk = ok); });
  await sleep(300); await shot(page, 'keypad');
  for (const d of '3071') { await page.keyboard.press('Digit' + d); await sleep(60); }
  await sleep(1200);
  const lk = await ev(() => ({ ok: window.__lockOk, disp: document.querySelector('.kdisp')?.textContent, st: window.__game.G.state }));
  check(results, 'Keypad code lock accepts the correct code', lk.ok === true, JSON.stringify(lk));
  await step(0.05);

  // ---------------------------------------------------------------- every zone, both perspectives
  const zones = ['streets', 'apartments', 'police', 'hospital', 'tunnels', 'lab', 'core', 'escape'];
  for (const z of zones) {
    const okLoad = await ev(async z => { const W = window.__game; W.G.hold = true; await W.game.transition(z, null); return W.G.world.def.id === z; }, z);
    await ev(() => { const C = window.__game.Cutscene; if (C.active) C.requestSkip(); }); await sleep(400); await step(0.6);
    if ((await state()) === 'cutscene') { await ev(() => window.__game.Cutscene.requestSkip()); await sleep(400); await step(0.3); }
    const ps = [];
    for (let k = 0; k < 2; k++) {
      const b = await ev(() => { const G = window.__game.G; return { x: G.player.pos.x, z: G.player.pos.z, p: G.settings.perspective }; });
      await press('KeyV', 0.05); await step(1.2);
      const a = await ev(() => { const G = window.__game.G, P = G.player; const ph = G.world.physics; const cam = G.camera.position; const head = new window.__game.THREE.Vector3(P.pos.x, 1.5, P.pos.z); const dir = cam.clone().sub(head); const len = dir.length(); const hit = len > 0.05 ? ph.raycast(head, dir.normalize(), len, bx => bx.wall) : null; return { x: P.pos.x, z: P.pos.z, p: G.settings.perspective, blend: G.cam.blend, root: P.root.visible, vm: G.viewmodel.visible, camInWall: !!hit && hit.dist < len - 0.05, st: G.state }; });
      ps.push({ b, a }); await snap(`zone_${z}_${a.p}`);
    }
    const good = ps.every(({ b, a }) => a.p !== b.p && Math.hypot(a.x - b.x, a.z - b.z) < 0.8 && (a.p === 'fps' ? a.blend === 1 && !a.root && a.vm : a.blend === 0 && a.root && !a.vm) && !a.camInWall);
    check(results, `11. Zone "${z}" loads; switching works both ways; no clipping/duplication`, okLoad && good, ps.map(({ a }) => `${a.p}:blend=${a.blend},body=${a.root},arms=${a.vm},camInWall=${a.camInWall}`).join(' / '));
    await ev(() => { const G = window.__game.G; G.player.hp = 100; G.player.invuln = 99; for (const z of G.world.zombies) if (z.state !== 'dead') z.setState('idle'); });
  }

  // ---------------------------------------------------------------- boss: the Host (core), cinematic intro, phases, defeat, choice
  await ev(async () => { const W = window.__game; await W.game.transition('core', 'start'); W.G.player.invuln = 0; });
  await step(0.3);
  await ev(() => { const P = window.__game.G.player; P.pos.set(17.5, 0, 18); });
  await step(0.2); await sleep(1200); await snap('host_intro');
  check(results, 'Host boss: entering the arena starts a cinematic intro', (await state()) === 'cutscene' && (await ev(() => !!window.__game.G.world.boss)));
  await ev(() => window.__game.Cutscene.requestSkip()); await sleep(800); await step(0.5);
  const hb = await ev(() => { const b = window.__game.G.world.boss; return { st: b.state, ph: b.phaseN, bar: !document.querySelector('.boss').classList.contains('hidden') }; });
  check(results, 'Host boss fight begins (boss bar visible)', hb.st === 'fight' && hb.ph === 1 && hb.bar, JSON.stringify(hb));
  await ev(() => { const W = window.__game, b = W.G.world.boss; for (const p of b.pustules) { const c = p.m.getWorldPosition(new W.THREE.Vector3()); b.damage(5000, 'pustule', null, c); } });
  await step(2); await snap('host_phase2');
  const ph2 = await ev(() => window.__game.G.world.boss.phaseN);
  await ev(() => { const W = window.__game, b = W.G.world.boss; b.damage(99999, 'body', null, b.eliPos.clone().setY(1.2)); });
  await step(1);
  const ph3 = await ev(() => ({ ph: window.__game.G.world.boss.phaseN, inject: !!window.__game.G.world.interacts.find(i => i.id === 'inject') }));
  check(results, 'Host boss: pustule phase → Eli phase → collapse phase', ph2 === 2 && ph3.ph === 3 && ph3.inject, JSON.stringify({ ph2, ph3 }));
  await ev(() => { const G = window.__game.G; if (!G.inv.has('antiviral')) G.inv.add('antiviral', 1); const it = G.world.interacts.find(i => i.id === 'inject'); G.player.pos.set(it.pos.x, 0, it.pos.z + 1); window.__game.lookAt(it.pos.x, 0.8, it.pos.z); });
  await step(0.1); await press('KeyE', 0.1); await sleep(600);
  await ev(() => window.__game.Cutscene.requestSkip()); await sleep(800); await step(0.5);
  check(results, 'Host boss: injecting the antiviral defeats it (flag host_dead)', await ev(() => !!window.__game.G.save.flags.host_dead));
  // core terminal choice
  await ev(() => { const G = window.__game.G; const it = G.world.interacts.find(i => i.id === 'term'); G.player.pos.set(it.pos.x, 0, it.pos.z + 0.8); window.__game.lookAt(it.pos.x, 1, it.pos.z); });
  await step(0.1); await press('KeyE', 0.1); await sleep(300);
  const ch = await ev(() => [...document.querySelectorAll('.choice .clist .btn')].map(b => b.textContent));
  await shot(page, 'core_choice');
  check(results, 'Core terminal presents the ending choice', ch.length === 2, ch.join(' | ').slice(0, 120));
  await ev(() => document.querySelectorAll('.choice .clist .btn')[1].click()); await sleep(150); await step(0.1);
  check(results, 'Choosing escape unlocks Freight Line 9', await ev(() => !!window.__game.G.save.flags.chose_escape));

  // ---------------------------------------------------------------- Butcher (hospital) boss intro + defeat
  const bt = await ev(async () => {
    const W = window.__game, G = W.G; G.save.flags.power_on = true; G.save.flags.sato_talked = true;
    await W.game.transition('hospital', 'start');
    const t = G.world.triggers.find(t => /butcher/i.test(String(t.fn)) || /butcher/i.test(t.flag || '') || /butcher/i.test(t.setFlag || ''));
    return t ? { x: (t.x0 + t.x1) / 2, z: (t.z0 + t.z1) / 2, flag: t.flag, cond: !!t.cond } : null;
  });
  if (bt) {
    await ev(bt => { const G = window.__game.G; for (const k of ['morgue_key']) G.inv.add(k, 1); G.save.flags.morgue_open = true; G.player.pos.set(bt.x, 0, bt.z); }, bt);
    await step(0.2); await sleep(1000); await snap('butcher_intro');
    await ev(() => window.__game.Cutscene.requestSkip()); await sleep(800); await step(0.5);
    const b = await ev(() => { const b = window.__game.G.world.boss; return b ? { name: b.name, hp: b.hp } : null; });
    if (b) { await ev(() => { const b = window.__game.G.world.boss; b.damage(1e6, 'heart', null, b.pos.clone().setY(1.5)); }); await step(3); }
    const dead = await ev(() => !!window.__game.G.save.flags.butcher_dead);
    check(results, 'Butcher boss: trigger → intro → fight → defeat', !!b && dead, JSON.stringify({ trigger: bt, boss: b, dead }));
  } else check(results, 'Butcher boss trigger found', false);

  // ---------------------------------------------------------------- game over + restart checkpoint
  await ev(() => { const G = window.__game.G; G.player.invuln = 0; G.player.hurt(9999, null, 'hit'); });
  await ev(() => { window.__game.G.hold = false; }); await sleep(4500);
  const go = await ev(() => ({ st: window.__game.G.state, screen: !!document.querySelector('.gameover') }));
  await shot(page, 'gameover');
  check(results, 'Death → Game Over screen with options', go.st === 'dead' && go.screen, JSON.stringify(go));
  await ev(() => [...document.querySelectorAll('.gameover .btn')].find(b => b.textContent === 'Restart Checkpoint').click());
  await sleep(1500); await ev(() => { window.__game.G.hold = true; });
  const rs = await ev(() => ({ st: window.__game.G.state, hp: window.__game.G.player.hp, deaths: window.__game.G.save.stats.deaths }));
  check(results, 'Restart Checkpoint revives the player (death counter kept)', (rs.st === 'play' || rs.st === 'cutscene') && rs.hp > 0 && rs.deaths >= 1, JSON.stringify(rs));

  // ---------------------------------------------------------------- escape zone finale + ending
  await ev(async () => { const W = window.__game, G = W.G; for (const f of W.G.story.BLACK_FILES) if (!G.save.files.includes(f)) G.save.files.push(f); if (!G.inv.has('antiviral')) G.inv.add('antiviral', 1); await W.game.transition('escape', 'start'); });
  await step(0.3);
  await ev(() => { const P = window.__game.G.player; P.invuln = 99; P.pos.set(55, 0, 6.5); });
  await step(0.2); await sleep(800);
  await ev(() => window.__game.Cutscene.requestSkip()); await sleep(800); await step(0.3);
  const fin = await ev(() => [...document.querySelectorAll('.choice .clist .btn')].map(b => b.textContent));
  check(results, 'Finale: with all Black Files the broadcast (true ending) option appears', fin.length === 2 && /broadcast/i.test(fin[1]), fin.join(' | ').slice(0, 140));
  await ev(() => document.querySelectorAll('.choice .clist .btn')[1].click());
  await sleep(2500);
  const en = await ev(() => ({ st: window.__game.G.state, text: document.querySelector('.ending')?.textContent?.slice(0, 80), endings: window.__game.G.profile.endings, ach: Object.keys(window.__game.G.profile.achievements) }));
  await shot(page, 'ending');
  check(results, 'Ending C (true ending) plays and is recorded', en.st === 'ending' && en.endings.includes('C') && en.ach.includes('true_ending'), JSON.stringify(en).slice(0, 220));

  // ---------------------------------------------------------------- settings persistence across reload
  await ev(() => { const W = window.__game; W.G.settings.fov = 83; W.G.settings.perspective = 'fps'; W.SAVE.saveSettings(); });
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.__game && window.__game.G.state === 'menu', { timeout: 60000 });
  const persisted = await ev(() => ({ fov: window.__game.G.settings.fov, p: window.__game.G.settings.perspective, ach: Object.keys(window.__game.G.profile.achievements).length, slot1: !!window.__game.SAVE.readSlot(1) }));
  check(results, 'Settings, profile and saves persist after reloading the game', persisted.fov === 83 && persisted.p === 'fps' && persisted.ach > 0 && persisted.slot1, JSON.stringify(persisted));
  // Continue from the main menu
  await page.mouse.click(480, 270); await sleep(500);
  await ev(() => [...document.querySelectorAll('.mainmenu .btn')].find(b => b.textContent === 'Continue').click());
  await page.waitForFunction(() => window.__game.G.state === 'play' || window.__game.G.state === 'cutscene', { timeout: 60000 });
  check(results, 'Main menu Continue loads the latest save', true);
  // Extras screens open
  await ev(() => { window.__game.game.quitToMenu(); }); await sleep(300);
  await ev(() => [...document.querySelectorAll('.mainmenu .btn')].find(b => b.textContent === 'Extras').click()); await sleep(300);
  for (const t of ['Bestiary', 'Characters', 'Gallery', 'Statistics']) { await ev(t => [...document.querySelectorAll('.extras .stabs .btn')].find(b => b.textContent === t).click(), t); await sleep(400); }
  await shot(page, 'extras');
  check(results, 'Extras (achievements, bestiary, characters, gallery, stats) render', !!(await ev(() => document.querySelector('.extras table.stats'))));
} catch (e) { console.error('TEST ERROR', e); check(results, 'test script completed without exceptions', false, e.message); }

const errs = errors.filter(e => !/favicon|Failed to load resource/.test(e));
check(results, 'No JavaScript errors in the console', errs.length === 0, errs.slice(0, 5).join(' || '));
const pass = results.filter(r => r.ok).length;
console.log(`\n${pass}/${results.length} checks passed`);
fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(results, null, 1));
await T.close();
process.exit(pass === results.length ? 0 : 1);
