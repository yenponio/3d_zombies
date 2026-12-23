import { launch, check, shot, sleep } from './lib.mjs';
const R = []; const g = await launch(); const { page } = g; const ev = (f, ...a) => page.evaluate(f, ...a);
try {
  await ev(async () => { const W = window.__game; W.G.hold = true; W.G.ui.closeAll(); W.game.newGame({ difficulty: 'normal', perspective: 'tps', extended: false, subtitles: true, assist: false }); });
  await sleep(4000);
  const r = await ev(async () => {
    const W = window.__game, G = W.G; G.hold = true; await W.game.transition('police', null);
    G.ui.closeAll(); W.step(0.1); if (G.cutscene?.skip) G.cutscene.skip(); G.cam.override = null; G.state = 'play'; for (const z of G.world.zombies) z.dead = true; G.world.zombies.length = 0;
    const out = [];
    for (const [k, R] of Object.entries(G.world.rooms)) {
      if (!R.fixedCam) continue;
      // find a floor cell of this room
      let c = null; const gr = G.world.grid; for (let z = 1; z < gr.H - 1 && !c; z++) for (let x = 1; x < gr.W - 1; x++) if (gr.c[z][x] === k && gr.c[z][x+1] === k && gr.c[z+1][x] === k) { c = [x + 0.5, z + 0.5]; break; }
      if (!c) continue; G.player.place(c[0], c[1], 0); G.cam.snap();
      W.step(1.5, 1 / 30);
      const d = G.camera.position.distanceTo(G.player.pos);
      out.push([k, +d.toFixed(2), +G.cam.fixedBlend.toFixed(2), c, [G.player.pos.x.toFixed(1), G.player.pos.z.toFixed(1)], [G.camera.position.x.toFixed(1), G.camera.position.z.toFixed(1)], G.state]);
    }
    return out;
  });
  const worst = Math.max(...r.map(x => x[1]));
  check(R, 'Third-person camera stays behind the player in every former fixed-camera room', r.length > 0 && r.every(x => x[2] === 0 && x[1] < 4.5), JSON.stringify(r));
  await ev(() => window.__game.render()); await shot(page, 'nofixed-police');
  await ev(() => window.__game.G.ui.struggle(true)); await sleep(300);
  const anim = await ev(() => getComputedStyle(document.querySelector('.struggle')).animationName);
  check(R, 'STRUGGLE text no longer shakes', anim !== 'shake', anim);
} catch (e) { console.log('TEST ERROR', e); }
await g.close(); console.log(`${R.filter(r => r.ok).length}/${R.length} checks passed`); process.exit(0);
