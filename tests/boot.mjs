// Quick smoke test: boot → menu → new game → a few seconds of play in both perspectives.
import { launch, shot, sleep, waitGame } from './lib.mjs';
const T = await launch();
const { page, errors } = T;
try {
  await sleep(1500); await shot(page, 'boot_splash');
  await page.mouse.click(640, 360); await sleep(1500); await shot(page, 'boot_menu');
  const fps = await page.evaluate(async () => { let n = 0; const t = performance.now(); await new Promise(r => { const f = () => { n++; if (performance.now() - t < 2000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }); return n / 2; });
  console.log('menu fps', fps);
  await page.evaluate(() => window.__game.game.newGame({ difficulty: 'normal', perspective: 'tps', subtitles: true, assist: true, extended: false }));
  await sleep(3000); await shot(page, 'boot_intro');
  await page.evaluate(() => window.__game.Cutscene.requestSkip());
  await page.waitForFunction(() => window.__game.G.state === 'play', { timeout: 60000 });
  await waitGame(page, 2); await shot(page, 'boot_tps');
  console.log(await page.evaluate(() => { const G = window.__game.G; return JSON.stringify({ state: G.state, pos: G.player.pos, zone: G.world.def.id, zombies: G.world.zombies.length, obj: G.save.objectives.current }); }));
  await page.keyboard.press('KeyV'); await waitGame(page, 1.5); await shot(page, 'boot_fps');
} catch (e) { console.error('TEST ERROR', e); }
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await T.close();
