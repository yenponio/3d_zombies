// Renders close-up portraits and full-body shots of the character models.
import { launch, sleep, OUT } from './lib.mjs';
import fs from 'node:fs'; import path from 'node:path';
const g = await launch({ width: 1280, height: 720 }); const { page } = g;
const shots = JSON.parse(process.argv[2] || '[]');
for (const s of shots) {
  const data = await page.evaluate(async (s) => {
    const W = window.__game, THREE = W.THREE, G = W.G;
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x16181c);
    sc.add(new THREE.HemisphereLight(0x9aa4b8, 0x2a2420, 0.8));
    const key = new THREE.DirectionalLight(0xffeedd, 2.2); key.position.set(1.5, 2.5, 2.5); sc.add(key);
    const rim = new THREE.DirectionalLight(0x8899ff, 1.2); rim.position.set(-2, 2, -2); sc.add(rim);
    const n = s.chars.length;
    s.chars.forEach((c, i) => { const r = W.buildHumanoid({ variant: 2, ...c }); r.root.position.x = (i - (n - 1) / 2) * (s.spacing || 0.8); r.root.rotation.y = s.yaw || 0; sc.add(r.root); });
    const cam = new THREE.PerspectiveCamera(s.fov || 30, 1280 / 720, 0.01, 50); cam.position.set(...s.cam); cam.lookAt(...s.look);
    const rd = G.renderer; const old = rd.getRenderTarget(); rd.setRenderTarget(null); rd.setSize(1280, 720, false);
    rd.toneMapping = THREE.ACESFilmicToneMapping; rd.toneMappingExposure = 1.0;
    rd.render(sc, cam); const url = rd.domElement.toDataURL('image/png'); rd.setRenderTarget(old); return url;
  }, s);
  fs.writeFileSync(path.join(OUT, s.name + '.png'), Buffer.from(data.split(',')[1], 'base64'));
  console.log('wrote', s.name);
}
await g.close(); process.exit(0);
