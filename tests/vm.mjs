import { launch, sleep, OUT } from './lib.mjs'; import fs from 'node:fs'; import path from 'node:path';
const g = await launch(); const { page } = g; const ev = (f, ...a) => page.evaluate(f, ...a);
await ev(async () => { const W = window.__game; W.G.hold = true; W.G.ui.closeAll(); W.game.newGame({ difficulty: 'normal', perspective: 'fps', extended: false, subtitles: true, assist: false }); });
await sleep(5000);
for (const [name, wid, ads] of [['vm-handgun', 'handgun', false], ['vm-shotgun', 'shotgun', false], ['vm-knife', 'knife', false]]) {
  const url = await ev(async ([wid, ads]) => {
    const W = window.__game, G = W.G, THREE = W.THREE; G.hold = true; G.cam.override = null; G.state = 'play'; G.ui.closeAll();
    if (wid !== 'knife' && !G.inv.has(wid)) G.inv.add(wid, 1); G.weapons.equip(wid, true); G.input.mouse.right = ads; W.step(1.2);
    const vm = G.viewmodel, rd = G.renderer; vm.scene.background = new THREE.Color(0x404448);
    rd.setRenderTarget(null); rd.setSize(1280, 720, false); rd.render(vm.scene, vm.cam); const u = rd.domElement.toDataURL('image/png'); vm.scene.background = null; return u;
  }, [wid, ads]);
  fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(url.split(',')[1], 'base64')); console.log('wrote', name);
}
await g.close(); process.exit(0);
