import { launch, check, shot, sleep } from './lib.mjs';
const R = []; const g = await launch();
const { page } = g;
const foc = () => page.evaluate(() => { const a = document.activeElement; return a ? (a.textContent || a.tagName).trim().slice(0, 40) : null; });
const key = async (k, n = 1) => { for (let i = 0; i < n; i++) { await page.keyboard.press(k); await sleep(120); } };
try {
  await sleep(500);
  const f0 = await foc(); check(R, 'Main menu has a highlighted item on open', f0 && f0 !== 'BODY', f0);
  await key('ArrowDown'); const f1 = await foc(); check(R, 'ArrowDown moves the highlight', f1 !== f0, `${f0} -> ${f1}`);
  await key('ArrowUp'); check(R, 'ArrowUp moves back', (await foc()) === f0, await foc());
  // go to Settings via arrows
  let tries = 0; while (!/settings/i.test(await foc()) && tries++ < 12) await key('ArrowDown');
  check(R, 'Reach Settings with arrows', /settings/i.test(await foc()), await foc());
  await key('Enter'); await sleep(300);
  const inSettings = await page.evaluate(() => !!document.querySelector('.stabs'));
  check(R, 'Enter opens Settings', inSettings);
  // move right through tabs
  const t0 = await foc(); await key('ArrowRight'); const t1 = await foc();
  check(R, 'ArrowRight moves across tabs', t0 !== t1, `${t0} -> ${t1}`);
  await key('Enter'); await sleep(250); await key('ArrowDown', 2); 
  // find a slider and adjust it
  let slid = false;
  for (let i = 0; i < 25 && !slid; i++) {
    const isRange = await page.evaluate(() => document.activeElement?.type === 'range');
    if (isRange) { const v0 = await page.evaluate(() => document.activeElement.value); await key('ArrowRight'); const v1 = await page.evaluate(() => document.activeElement.value); slid = v0 !== v1; check(R, 'ArrowRight changes a slider value', slid, `${v0} -> ${v1}`); break; }
    await key('ArrowDown');
  }
  await key('Escape'); await sleep(300);
  check(R, 'Esc returns to main menu', await page.evaluate(() => !document.querySelector('.stabs')));
  // New Game via keyboard
  tries = 0; while (!/new game/i.test(await foc()) && tries++ < 12) await key('ArrowUp');
  await key('Enter'); await sleep(600);
  const ng = await foc(); check(R, 'New Game screen has a highlighted item', ng && ng !== 'BODY', ng);
  await key('ArrowRight'); const ng2 = await foc(); check(R, 'ArrowRight moves between perspective cards', ng2 !== ng, `${ng.slice(0,20)} -> ${ng2.slice(0,20)}`);
  await shot(page, 'keynav-newgame');
  check(R, 'No JS errors', g.errors.filter(e => !/favicon/.test(e)).length === 0, g.errors.join(' | '));
} catch (e) { console.log('TEST ERROR', e); }
await g.close();
console.log(`${R.filter(r => r.ok).length}/${R.length} checks passed`);
process.exit(0);
