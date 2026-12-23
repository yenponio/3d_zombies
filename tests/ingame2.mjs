import { launch, check, shot, sleep } from './lib.mjs';
const R = []; const g = await launch(); const { page } = g; const ev = (f, ...a) => page.evaluate(f, ...a);
try {
  await ev(async () => { const W = window.__game; W.G.hold = true; W.G.ui.closeAll(); W.game.newGame({ difficulty: 'normal', perspective: 'fps', extended: false, subtitles: true, assist: false }); });
  await sleep(5000);
  await ev(async () => {
    const W = window.__game, G = W.G; G.hold = true; await W.game.transition('apartments', null);
    G.ui.closeAll(); W.step(0.1); if (G.cutscene?.skip) G.cutscene.skip(); G.cam.override = null; G.state = 'play'; G.ui.closeAll(); G.ui.dialogLine && G.ui.dlineWait && G.ui.dlineWait();
    const P = G.player; for (const z of G.world.zombies) z.remove = true; W.step(0.05);
    if (!G.inv.has('handgun')) G.inv.add('handgun', 1); G.weapons.equip('handgun'); P.invuln = 99; G.player.flashOn = true;
    const f = P.forward(); const z = G.world.spawnZombie('walker', P.pos.x + f.x * 2.2, P.pos.z + f.z * 2.2, { state: 'idle' }); z.state = 'idle';
    W.lookAt(z.pos.x, 1.6, z.pos.z); G.input.mouse.right = true; W.step(1.5); W.render();
  });
  await shot(page, 'ig-fps');
  await ev(() => { const W = window.__game; W.game.setPerspective('tps', { notify: false }); W.step(1.5); W.render(); });
  await shot(page, 'ig-tps2');
  check(R, 'No JS errors', g.errors.filter(e => !/404|Pointer Lock/.test(e)).length === 0, g.errors.join(' | '));
} catch (e) { console.log('TEST ERROR', e); }
await g.close(); console.log(`${R.filter(r => r.ok).length}/${R.length} checks passed`); process.exit(0);
