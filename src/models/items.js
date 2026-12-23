// Item database + 3D item meshes (used for pickups, held weapons, inventory icons and examine view).
import * as THREE from 'three';
import { simpleMat, signTex } from '../core/textures.js';

const S = (c, r = 0.5, m = 0, e = {}) => simpleMat(c, r, m, e);
function bx(g, w, h, d, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; }
function cy(g, rt, rb, h, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 12) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; }
const gunMetal = () => S('#26282c', 0.35, 0.8), polymer = () => S('#141516', 0.6, 0.1), woodS = () => S('#5a3a20', 0.6);

// Weapon meshes point along +Z (muzzle forward), grip at origin.
const MESH = {
  handgun() { const g = new THREE.Group(); bx(g, 0.035, 0.035, 0.2, gunMetal(), 0, 0.07, 0.05); bx(g, 0.03, 0.11, 0.045, polymer(), 0, 0.0, -0.02, -0.25); bx(g, 0.032, 0.03, 0.16, polymer(), 0, 0.04, 0.04); bx(g, 0.008, 0.03, 0.03, gunMetal(), 0, 0.03, 0.02); g.userData.muzzle = new THREE.Vector3(0, 0.07, 0.16); return g; },
  shotgun() { const g = new THREE.Group(); cy(g, 0.016, 0.016, 0.6, gunMetal(), 0, 0.06, 0.25, Math.PI / 2); cy(g, 0.014, 0.014, 0.5, gunMetal(), 0, 0.03, 0.22, Math.PI / 2); bx(g, 0.05, 0.06, 0.25, gunMetal(), 0, 0.04, -0.05); bx(g, 0.045, 0.05, 0.16, woodS(), 0, 0.03, 0.3); bx(g, 0.04, 0.09, 0.3, woodS(), 0, -0.01, -0.3, 0.2); g.userData.muzzle = new THREE.Vector3(0, 0.06, 0.55); return g; },
  smg() { const g = new THREE.Group(); bx(g, 0.045, 0.07, 0.3, gunMetal(), 0, 0.05, 0.05); cy(g, 0.012, 0.012, 0.16, gunMetal(), 0, 0.06, 0.27, Math.PI / 2); bx(g, 0.04, 0.05, 0.12, polymer(), 0, 0.035, 0.18); bx(g, 0.03, 0.16, 0.035, polymer(), 0, -0.07, 0.12, 0.08); bx(g, 0.03, 0.1, 0.04, polymer(), 0, -0.02, -0.04, -0.3); bx(g, 0.012, 0.012, 0.22, gunMetal(), 0.0, 0.04, -0.2); bx(g, 0.03, 0.06, 0.012, gunMetal(), 0, 0.02, -0.31); bx(g, 0.02, 0.025, 0.06, polymer(), 0, 0.1, 0.05); g.userData.muzzle = new THREE.Vector3(0, 0.06, 0.36); return g; },
  revolver() { const g = new THREE.Group(); cy(g, 0.014, 0.014, 0.2, S('#9aa0a6', 0.25, 0.9), 0, 0.075, 0.12, Math.PI / 2); cy(g, 0.03, 0.03, 0.05, S('#7a8086', 0.3, 0.9), 0, 0.065, 0.01, Math.PI / 2, 0, 0, 8); bx(g, 0.03, 0.05, 0.08, S('#8a9096', 0.3, 0.9), 0, 0.06, -0.03); bx(g, 0.032, 0.11, 0.045, woodS(), 0, -0.01, -0.06, -0.35); bx(g, 0.006, 0.02, 0.01, gunMetal(), 0, 0.095, 0.21); g.userData.muzzle = new THREE.Vector3(0, 0.075, 0.23); return g; },
  knife() { const g = new THREE.Group(); bx(g, 0.025, 0.03, 0.11, polymer(), 0, 0, 0); bx(g, 0.004, 0.035, 0.17, S('#b8bcc0', 0.2, 0.9), 0, 0.005, 0.14); bx(g, 0.05, 0.012, 0.015, gunMetal(), 0, 0, 0.055); return g; },
  grenade() { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), S('#3a4a2a', 0.6, 0.3)); b.scale.y = 1.25; b.castShadow = true; g.add(b); cy(g, 0.018, 0.018, 0.03, gunMetal(), 0, 0.065, 0); bx(g, 0.012, 0.07, 0.01, gunMetal(), 0.025, 0.04, 0, 0, 0, -0.2); return g; },
  molotov() { const g = new THREE.Group(); cy(g, 0.04, 0.045, 0.16, S('#3a5a2a', 0.1, 0.2, { transparent: true, opacity: 0.8 }), 0, 0.08, 0); cy(g, 0.015, 0.03, 0.06, S('#3a5a2a', 0.1, 0.2), 0, 0.19, 0); cy(g, 0.01, 0.012, 0.06, S('#d8c8a0', 1), 0, 0.24, 0); return g; },
  ammo_hg() { const g = new THREE.Group(); bx(g, 0.14, 0.05, 0.09, S('#3a5a8a', 0.7), 0, 0.025, 0); bx(g, 0.142, 0.01, 0.092, S('#c8c0a0', 0.8), 0, 0.045, 0); return g; },
  ammo_sg() { const g = new THREE.Group(); bx(g, 0.14, 0.07, 0.1, S('#8a2a1a', 0.7), 0, 0.035, 0); for (let i = 0; i < 4; i++) cy(g, 0.011, 0.011, 0.05, S('#a01a10', 0.5), -0.045 + i * 0.03, 0.095, 0); return g; },
  ammo_rv() { const g = new THREE.Group(); bx(g, 0.1, 0.05, 0.07, S('#5a4a2a', 0.7), 0, 0.025, 0); for (let i = 0; i < 3; i++) cy(g, 0.009, 0.009, 0.04, S('#b89040', 0.3, 0.9), -0.025 + i * 0.025, 0.07, 0); return g; },
  tape() { const g = new THREE.Group(); bx(g, 0.1, 0.015, 0.065, S('#1a1a1a', 0.4), 0, 0.008, 0); bx(g, 0.06, 0.016, 0.025, S('#d8d0b8', 0.8), 0, 0.009, -0.01); return g; },
  ammo_smg() { const g = new THREE.Group(); bx(g, 0.03, 0.16, 0.06, gunMetal(), 0, 0.08, 0, 0.2); bx(g, 0.016, 0.01, 0.04, S('#b89040', 0.3, 0.9), 0, 0.165, 0.015); return g; },
  gunpowder() { const g = new THREE.Group(); cy(g, 0.04, 0.045, 0.1, S('#4a4a3a', 0.8), 0, 0.05, 0); cy(g, 0.045, 0.045, 0.015, S('#8a7a3a', 0.4, 0.5), 0, 0.105, 0); return g; },
  bandage() { const g = new THREE.Group(); cy(g, 0.05, 0.05, 0.06, S('#e8e4d8', 1), 0, 0.03, 0, 0, 0, 0, 16); cy(g, 0.018, 0.018, 0.062, S('#b0a890', 1), 0, 0.03, 0); return g; },
  antiseptic() { const g = new THREE.Group(); cy(g, 0.03, 0.035, 0.12, S('#6a2a7a', 0.2, 0, { transparent: true, opacity: 0.85 }), 0, 0.06, 0); cy(g, 0.016, 0.016, 0.03, S('#ddd', 0.5), 0, 0.135, 0); return g; },
  medkit() { const g = new THREE.Group(); bx(g, 0.18, 0.08, 0.12, S('#c8c8c0', 0.5), 0, 0.04, 0); bx(g, 0.06, 0.005, 0.02, S('#b01010', 0.5), 0, 0.083, 0); bx(g, 0.02, 0.005, 0.06, S('#b01010', 0.5), 0, 0.083, 0); return g; },
  spray() { const g = new THREE.Group(); cy(g, 0.035, 0.035, 0.18, S('#d8d8d0', 0.3, 0.4), 0, 0.09, 0); bx(g, 0.07, 0.04, 0.001, S('#2a8a3a', 0.5), 0, 0.1, 0.035); cy(g, 0.02, 0.025, 0.04, S('#2a8a3a', 0.4), 0, 0.2, 0); return g; },
  pouch() { const g = new THREE.Group(); bx(g, 0.16, 0.12, 0.07, S('#3a3a2a', 0.9), 0, 0.06, 0); bx(g, 0.16, 0.04, 0.075, S('#2a2a1e', 0.9), 0, 0.11, 0.003); return g; },
  bottle() { const g = new THREE.Group(); cy(g, 0.04, 0.045, 0.16, S('#3a5a2a', 0.1, 0.2, { transparent: true, opacity: 0.6 }), 0, 0.08, 0); cy(g, 0.015, 0.03, 0.06, S('#3a5a2a', 0.1, 0.2, { transparent: true, opacity: 0.6 }), 0, 0.19, 0); return g; },
  fuel() { const g = new THREE.Group(); bx(g, 0.12, 0.16, 0.06, S('#a01a10', 0.5, 0.3), 0, 0.08, 0); cy(g, 0.012, 0.012, 0.04, S('#222', 0.5), 0.04, 0.18, 0); return g; },
  key() { const g = new THREE.Group(); const t = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.007, 6, 14), S('#b89a40', 0.3, 0.9)); t.castShadow = true; g.add(t); bx(g, 0.008, 0.075, 0.004, S('#b89a40', 0.3, 0.9), 0, -0.055, 0); bx(g, 0.016, 0.01, 0.004, S('#b89a40', 0.3, 0.9), 0.008, -0.08, 0); bx(g, 0.012, 0.008, 0.004, S('#b89a40', 0.3, 0.9), 0.006, -0.065, 0); g.rotation.x = -Math.PI / 2; const w = new THREE.Group(); g.position.y = 0.01; w.add(g); return w; },
  keycard() { const g = new THREE.Group(); bx(g, 0.085, 0.003, 0.055, S('#d8d8d8', 0.4), 0, 0.002, 0); bx(g, 0.03, 0.004, 0.03, S('#1a4a8a', 0.4), -0.02, 0.003, 0); bx(g, 0.085, 0.004, 0.008, S('#111', 0.3), 0, 0.003, 0.02); return g; },
  fuse() { const g = new THREE.Group(); cy(g, 0.02, 0.02, 0.1, S('#c8c0a0', 0.2, 0, { transparent: true, opacity: 0.7 }), 0, 0.02, 0, 0, 0, Math.PI / 2); cy(g, 0.022, 0.022, 0.02, S('#b89040', 0.3, 0.9), -0.05, 0.02, 0, 0, 0, Math.PI / 2); cy(g, 0.022, 0.022, 0.02, S('#b89040', 0.3, 0.9), 0.05, 0.02, 0, 0, 0, Math.PI / 2); cy(g, 0.003, 0.003, 0.09, S('#ddd', 0.3, 0.9), 0, 0.02, 0, 0, 0, Math.PI / 2); return g; },
  fusecase() { const g = new THREE.Group(); cy(g, 0.02, 0.02, 0.1, S('#c8c0a0', 0.2, 0, { transparent: true, opacity: 0.7 }), 0, 0.02, 0, 0, 0, Math.PI / 2); cy(g, 0.022, 0.022, 0.02, S('#b89040', 0.3, 0.9), -0.05, 0.02, 0, 0, 0, Math.PI / 2); return g; },
  wire() { const g = new THREE.Group(); const t = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 20), S('#b86a30', 0.3, 0.9)); t.rotation.x = Math.PI / 2; t.position.y = 0.012; g.add(t); return g; },
  cutters() { const g = new THREE.Group(); bx(g, 0.03, 0.02, 0.35, S('#a01a10', 0.6), -0.03, 0.01, -0.08, 0, 0.08); bx(g, 0.03, 0.02, 0.35, S('#a01a10', 0.6), 0.03, 0.01, -0.08, 0, -0.08); bx(g, 0.04, 0.03, 0.1, gunMetal(), 0, 0.015, 0.15); return g; },
  doc() { const g = new THREE.Group(); bx(g, 0.16, 0.002, 0.22, S('#d8d0b8', 0.9), 0, 0.001, 0, 0, 0.2); bx(g, 0.16, 0.002, 0.22, S('#cfc6aa', 0.9), 0.02, 0.003, 0.01, 0, -0.1); return g; },
  photo() { const g = new THREE.Group(); bx(g, 0.12, 0.004, 0.09, S('#e8e8e0', 0.6), 0, 0.002, 0); bx(g, 0.1, 0.005, 0.07, S('#5a6a7a', 0.3), 0, 0.003, 0); return g; },
  vial() { const g = new THREE.Group(); cy(g, 0.012, 0.012, 0.09, S('#3ad0a0', 0.1, 0, { emissive: 0x1a6050, transparent: true, opacity: 0.85 }), 0, 0.045, 0); cy(g, 0.014, 0.014, 0.02, S('#ddd', 0.3, 0.5), 0, 0.1, 0); return g; },
  tag() { const g = new THREE.Group(); bx(g, 0.05, 0.003, 0.03, S('#c0c4c8', 0.2, 0.9), 0, 0.002, 0); return g; },
  radio() { const g = new THREE.Group(); bx(g, 0.06, 0.14, 0.035, polymer(), 0, 0.07, 0); cy(g, 0.006, 0.006, 0.09, polymer(), 0.02, 0.18, 0); return g; },
  lighter() { const g = new THREE.Group(); bx(g, 0.035, 0.06, 0.015, S('#8a8a90', 0.3, 0.9), 0, 0.03, 0); return g; },
};
export function makeItemMesh(id) {
  const def = ITEMS[id]; const f = MESH[def ? def.mesh || id : id] || MESH.doc;
  const g = f(); g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  if (def && def.tint) g.traverse(o => { if (o.isMesh && o.material.color) { o.material = o.material.clone(); o.material.color.set(def.tint); } });
  return g;
}

/*
 type: weapon | ammo | heal | key | craft | throw | pouch | collectible
 stack: max per slot
*/
export const ITEMS = {
  handgun: { name: 'M19 Service Pistol', type: 'weapon', weapon: 'handgun', desc: 'A 9mm police-issue sidearm. Reliable, accurate, modest stopping power.', examine: 'The grip tape is worn smooth. Serial filed off near the slide... someone in the 8th Precinct cared more about deniability than paperwork.' },
  shotgun: { name: 'R-870 Shotgun', type: 'weapon', weapon: 'shotgun', desc: '12-gauge pump-action. Devastating up close and can knock enemies down.', examine: 'Stamped "PROPERTY OF HALVERN PD - ARMORY 8".' },
  revolver: { name: 'Bellmont .44 Revolver', type: 'weapon', weapon: 'revolver', desc: 'Six-shot .44 magnum. Slow, brutal, punches through multiple targets.', examine: 'Engraved on the cylinder: "For Marcus - 25 years on the line." Hale\'s retirement gift.' },
  smg: { name: 'KV-9 Submachine Gun', type: 'weapon', weapon: 'smg', desc: 'Fully automatic 9x19 SMG. Sprays fast, burns through ammunition faster.', examine: 'A Veyra security sticker on the stock. Their private guards were better armed than the police.' },
  grenade: { name: 'Frag Grenade', type: 'throw', weapon: 'grenade', stack: 5, desc: 'Fragmentation grenade. Hold aim and click to throw. Massive damage in a wide radius.' },
  molotov: { name: 'Molotov Cocktail', type: 'throw', weapon: 'molotov', stack: 5, desc: 'Bottle of fuel with a rag wick. Creates a pool of fire that burns anything inside.' },
  ammo_hg: { name: 'Handgun Ammo', type: 'ammo', ammo: 'handgun', stack: 60, desc: '9mm rounds for the M19 pistol.' },
  ammo_sg: { name: 'Shotgun Shells', type: 'ammo', ammo: 'shotgun', stack: 24, desc: '12-gauge buckshot.' },
  ammo_rv: { name: 'Magnum Rounds', type: 'ammo', ammo: 'revolver', stack: 18, desc: '.44 magnum cartridges for the revolver.' },
  ammo_smg: { name: 'SMG Magazine Rounds', type: 'ammo', ammo: 'smg', stack: 120, desc: '9x19 rounds for the KV-9.' },
  tape: { name: 'Recorder Tape', type: 'craft', stack: 10, desc: 'A blank cassette for the safe-room recorders. Hardcore difficulty requires one per save.' },
  gunpowder: { name: 'Gunpowder', type: 'craft', stack: 10, desc: 'A tin of smokeless powder. Combine two to press handgun ammo, or with handgun ammo to make shells.' },
  bandage: { name: 'Bandage', type: 'heal', heal: 25, stack: 3, desc: 'Gauze bandage. Restores a little health. Combine with Antiseptic for a Field Kit.' },
  antiseptic: { name: 'Antiseptic', type: 'craft', stack: 3, desc: 'Iodine solution. Combine with a Bandage to make a Field Kit.' },
  medkit: { name: 'Field Kit', type: 'heal', heal: 60, desc: 'Sterilized dressing kit. Restores a large amount of health.' },
  spray: { name: 'First Aid Spray', type: 'heal', heal: 100, desc: 'Coagulant spray. Fully restores health.' },
  pouch: { name: 'Hip Pouch', type: 'pouch', desc: 'A sturdy belt pouch. Use to permanently add 2 inventory slots.' },
  bottle: { name: 'Empty Bottle', type: 'craft', desc: 'A glass liquor bottle. Combine with Fuel to make a Molotov.' },
  fuel: { name: 'Lighter Fluid', type: 'craft', desc: 'A can of lighter fluid. Combine with an Empty Bottle.' },
  // --- key items ---
  gate_key: { name: 'Courtyard Gate Key', type: 'key', mesh: 'key', tint: '#8a8a80', desc: 'Tagged "HALLOWAY APTS - SIDE GATE". Found on the mart\'s night guard.' },
  cutters: { name: 'Bolt Cutters', type: 'key', desc: 'Heavy-duty bolt cutters. Strong enough for a chain lock.' },
  captain_key: { name: 'Captain\'s Key', type: 'key', mesh: 'key', tint: '#c8a040', desc: 'Brass key on a ring marked "DOYLE - OFFICE".' },
  side_key: { name: 'Precinct Side-Door Key', type: 'key', mesh: 'key', tint: '#6a8a9a', desc: 'Hale\'s key to the east service exit onto Kessler Avenue.' },
  fuse: { name: 'Fuse', type: 'key', desc: 'A 60-amp cartridge fuse for the generator panel.' },
  fusecase: { name: 'Empty Fuse Casing', type: 'craft', desc: 'A fuse casing missing its filament. Combine with Copper Wire to repair it.' },
  wire: { name: 'Copper Wire', type: 'craft', desc: 'A coil of thin copper wire.' },
  morgue_key: { name: 'Morgue Key', type: 'key', mesh: 'keycard', tint: '#c8d0d8', desc: 'Dr. Sato\'s access card. Opens the morgue and the basement levels.' },
  eli_card: { name: 'Eli\'s Keycard', type: 'key', mesh: 'keycard', tint: '#e0c070', desc: 'Veyra Site-4 Level 5 clearance. "ELI KERR - SENIOR VIROLOGIST".' },
  eli_photo: { name: 'Old Photograph', type: 'key', mesh: 'photo', desc: 'A photo of you and Eli on the rooftop of the old apartment. You were both laughing.', examine: 'On the back, in Eli\'s handwriting: "The night I promised I\'d always come home. 08 · 19." ', examineFlag: 'saw_code' },
  serum: { name: 'E.K. Serum Sample', type: 'key', mesh: 'vial', tint: '#c02020', desc: 'A sealed vial labeled "E.K. — ANTIBODY TITER 1:8192". Eli\'s blood.' },
  antiviral: { name: 'Antiviral Prototype', type: 'key', mesh: 'vial', desc: 'Sato\'s antiviral, finished with Eli\'s antibodies. The only thing that can stop the Host.' },
  radio: { name: 'Hale\'s Radio', type: 'key', desc: 'A police two-way radio. Lets you hear Dr. Sato.' },
  valve: { name: 'Valve Handle', type: 'key', mesh: 'wire', tint: '#8a1a10', desc: 'A detachable floodgate valve handle.' },
  tag: { name: 'Survivor Tag', type: 'collectible', desc: 'A dog tag left behind by someone who didn\'t make it. Collect them all.' },
};

// Combination recipes: [a, b] -> { out, qty }
export const RECIPES = [
  { a: 'gunpowder', b: 'gunpowder', out: 'ammo_hg', qty: 15, cost: [1, 1] },
  { a: 'gunpowder', b: 'ammo_hg', out: 'ammo_sg', qty: 4, cost: [1, 10], special: true },
  { a: 'bandage', b: 'antiseptic', out: 'medkit', qty: 1, cost: [1, 1] },
  { a: 'bottle', b: 'fuel', out: 'molotov', qty: 2, cost: [1, 1] },
  { a: 'fusecase', b: 'wire', out: 'fuse', qty: 1, cost: [1, 1] },
];
export function findRecipe(a, b) { return RECIPES.find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a)); }

// Render icons once to data URLs.
export function renderIcons(renderer) {
  const icons = {};
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 2.2));
  const dl = new THREE.DirectionalLight(0xffffff, 2.5); dl.position.set(1, 2, 2); scene.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
  const rt = new THREE.WebGLRenderTarget(128, 128); rt.texture.colorSpace = THREE.SRGBColorSpace;
  const c = document.createElement('canvas'); c.width = c.height = 128; const ctx = c.getContext('2d');
  const px = new Uint8Array(128 * 128 * 4);
  const prevClear = renderer.getClearColor(new THREE.Color()); const prevA = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);
  for (const id of [...Object.keys(ITEMS), 'knife']) {
    const m = makeItemMesh(id); scene.add(m);
    const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const r = Math.max(size.x, size.y, size.z) * 0.95;
    cam.position.set(ctr.x + r * 1.1, ctr.y + r * 1.3, ctr.z + r * 1.9); cam.lookAt(ctr);
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, 128, 128, px);
    const img = ctx.createImageData(128, 128);
    for (let y = 0; y < 128; y++) img.data.set(px.subarray((127 - y) * 512, (128 - y) * 512), y * 512);
    ctx.putImageData(img, 0, 0); icons[id] = c.toDataURL();
    scene.remove(m);
  }
  renderer.setRenderTarget(null); renderer.setClearColor(prevClear, prevA); rt.dispose();
  return icons;
}
