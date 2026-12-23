// In-game look at the new characters in both perspectives + triangle budget.
import { launch, check, shot, sleep } from './lib.mjs';
const R = []; const g = await launch(); const { page } = g; const ev = (f, ...a) => page.evaluate(f, ...a);
try {
  await ev(async () => { const W = window.__game; W.G.hold = true; W.G.ui.closeAll(); W.game.newGame({ difficulty: 'normal', perspective: 'tps', extended: false, subtitles: true, assist: false }); });
  await sleep(5000);
  const tris = await ev(async () => {
    const W = window.__game, G = W.G; G.hold = true; await W.game.transition('streets', null);
    G.ui.closeAll(); W.step(0.1); if (G.cutscene?.skip) G.cutscene.skip(); G.cam.override = null; G.state = 'play'; G.ui.closeAll();
    // stand a few zombies in front of the player
    const P = G.player; for (const z of G.world.zombies) z.remove = true; W.step(0.05);
    const f = P.forward();
    const kinds = ['walker', 'runner', 'walker'];
    kinds.forEach((k, i) => { const z = G.world.spawnZombie(k, P.pos.x + f.x * 3.2 + (i - 1) * 1.1, P.pos.z + f.z * 3.2 + (i - 1) * 0.3, { state: 'idle' }); z.rig.root.lookAt(P.pos.x, 0, P.pos.z); z.state = 'idle'; });
    P.invuln = 99; G.player.flashOn = true; W.step(0.4);
    W.render(); const t = G.renderer.info.render.triangles;
    let per = 0; const rig = W.buildHumanoid({ kind: 'zombie' }); rig.root.traverse(o => { if (o.isMesh) { const gg = o.geometry; per += (gg.index ? gg.index.count : gg.attributes.position.count) / 3; } });
    return { frame: t, perCharacter: Math.round(per) };
  });
  check(R, 'Triangle budget per character is reasonable (< 60k)', tris.perCharacter < 60000, JSON.stringify(tris));
  await shot(page, 'ig-tps');
  await ev(() => { const W = window.__game; W.game.setPerspective('fps', { notify: false }); W.step(1.2); W.render(); });
  await shot(page, 'ig-fps');
  check(R, 'No JS errors', g.errors.filter(e => !/404|Pointer Lock/.test(e)).length === 0, g.errors.join(' | '));
} catch (e) { console.log('TEST ERROR', e); }
await g.close(); console.log(`${R.filter(r => r.ok).length}/${R.length} checks passed`); process.exit(0);
