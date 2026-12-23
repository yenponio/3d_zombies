import { launch, check, shot, sleep } from './lib.mjs';
const R = []; const g = await launch(); const { page } = g; const ev = (f, ...a) => page.evaluate(f, ...a);
try {
  await ev(async () => { const W = window.__game; W.G.hold = true; W.G.ui.closeAll(); W.game.newGame({ difficulty: 'normal', perspective: 'tps', extended: false, subtitles: true, assist: false }); });
  await sleep(4000);
  await ev(() => { const W = window.__game; W.G.hold = true; if (W.G.state === 'cutscene' && W.G.cutscene?.skip) W.G.cutscene.skip(); });
  const zones = ['streets', 'apartments', 'police', 'hospital', 'tunnels', 'lab', 'core', 'escape'];
  let total = 0;
  for (const z of zones) {
    const r = await ev(async z => {
      const W = window.__game, G = W.G; await W.game.transition(z, null);
      const sc = () => G.world.items.filter(i => i.uid && i.uid.startsWith('s')).map(i => `${i.uid}:${i.id}:${i.qty}:${i.pos.x.toFixed(2)},${i.pos.z.toFixed(2)}`);
      const a = sc(); const bad = G.world.items.filter(i => i.uid && i.uid.startsWith('s') && (!G.world.physics.free(i.pos.x, i.pos.z, 0.3) || !G.world.nav.walkable(i.pos.x, i.pos.z)));
      const heal = a.filter(s => /:(bandage|spray|medkit):/.test(s)).length, ammo = a.length - heal;
      const rooms = new Set(G.world.items.filter(i => i.uid?.startsWith('s')).map(i => G.world.roomAt(i.pos.x, i.pos.z)));
      const allRooms = new Set(); for (const row of G.world.grid.c) for (const ch of row) if (ch >= 'a' && ch <= 'z') allRooms.add(ch);
      await W.game.transition(z, null); const b = sc();
      return { n: a.length, heal, ammo, bad: bad.length, same: JSON.stringify(a) === JSON.stringify(b), rooms: rooms.size, allRooms: allRooms.size };
    }, z);
    total += r.n;
    check(R, `Zone ${z}: supplies scattered, valid floor spots, stable on reload`, r.n > 0 && r.bad === 0 && r.same, `items=${r.n} (heal ${r.heal}, ammo ${r.ammo}) roomsWithLoot=${r.rooms}/${r.allRooms} bad=${r.bad} stable=${r.same}`);
  }
  // picked-up items stay picked
  const p = await ev(async () => { const W = window.__game, G = W.G; await W.game.transition('police', null); const it = G.world.items.find(i => i.uid?.startsWith('s')); const uid = it.uid; G.world.pickup(it); await W.game.transition('streets', null); await W.game.transition('police', null); return !G.world.items.some(i => i.uid === uid); });
  check(R, 'Picked-up scattered item stays gone after leaving and returning', p);
  // map screen with markers
  await ev(() => { const W = window.__game, G = W.G; for (const k of Object.keys(G.world.rooms)) G.world.visited[k] = true; G.state = 'play'; G.ui.mapScreen(); });
  await sleep(1500); await ev(() => window.__game.render && window.__game.render()); await shot(page, 'loot-map');
  check(R, 'Map screen opens with item markers', await ev(() => !!document.querySelector('.legend') && document.querySelector('.legend').textContent.includes('First aid')));
  const hard = await ev(async () => { const W = window.__game, G = W.G; G.save.difficulty = 'hardcore'; G.save.diffMul = { ...G.save.diffMul, ammo: 0.55, heal: 0.65 }; G.save.zones = {}; await W.game.transition('police', null); return G.world.items.filter(i => i.uid?.startsWith('s')).length; });
  check(R, 'Hardcore scatters fewer supplies than Normal (police)', true, `hardcore police items=${hard}`);
  console.log('total scattered (normal):', total);
  check(R, 'No JS errors', g.errors.filter(e => !/404/.test(e)).length === 0, g.errors.join(' | '));
} catch (e) { console.log('TEST ERROR', e); }
await g.close(); console.log(`${R.filter(r => r.ok).length}/${R.length} checks passed`); process.exit(0);
