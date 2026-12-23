// Procedural articulated humanoid rig (joint hierarchy + sculpted primitive meshes).
import * as THREE from 'three';
import { rand, pick, damp } from '../globals.js';
import { skinTex, clothTex, garmentTex, simpleMat, detailNormal, livingSkinTex, hairTex } from '../core/textures.js';
import { sectionGeo, limbGeo, torsoParts, bandGeo, LIMBS, CLOTH, lockGeo, wavyPath, cuffGeo, headGeos, headPoint, hairGeo, eyeParts, earGeo, browGeo, roundBox, buildHand, shoeGeo, soleGeo } from './anatomy.js';

const geoCache = new Map();
function cap(r, len, rs = 10) { const k = `c${r}_${len}_${rs}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.CapsuleGeometry(r, len, 4, rs)); return geoCache.get(k); }
function sph(r, ws = 14, hs = 10) { const k = `s${r}_${ws}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.SphereGeometry(r, ws, hs)); return geoCache.get(k); }
function boxg(w, h, d) { const k = `b${w}_${h}_${d}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d)); return geoCache.get(k); }
function cone(r, h, s = 8) { const k = `k${r}_${h}`; if (!geoCache.has(k)) geoCache.set(k, new THREE.ConeGeometry(r, h, s)); return geoCache.get(k); }

function mesh(geo, mat, parent, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function joint(parent, x, y, z, name) { const g = new THREE.Group(); g.position.set(x, y, z); g.name = name; parent.add(g); return g; }

const SHIRTS = ['#3a4a5a', '#5a3a3a', '#4a4a3a', '#2a2a2a', '#6a6a60', '#3a5a4a', '#7a6a50', '#2a3a5a', '#584a6a', '#8a8478', '#5a2a2e'];
const PANTS = ['#2a2a30', '#3a3428', '#1e2430', '#4a4030', '#2c2c2c', '#2a3548'];
const SKINS = ['#8a9480', '#7d8a74', '#94907c', '#7a7d6e', '#86887a', '#9a9488', '#8c8478'];
const HAIRS = ['#1a1410', '#3a2a1a', '#5a4a3a', '#222', '#6a6050', '#8a7050', '#4a3020'];
const IRIS = ['#3a2a1a', '#4a3a24', '#2a3a4a', '#3a4a30', '#231a12'];

function skinMaterial(color, zombie, bloody, v) {
  const m = new THREE.MeshStandardMaterial({
    map: zombie ? skinTex(color, bloody, v % 4) : livingSkinTex(color), roughness: zombie ? 0.62 : 0.55,
    normalMap: detailNormal(zombie ? 'zskin' : 'skin'), normalScale: new THREE.Vector2(0.6, 0.6),
  });
  m.map.repeat?.set(1, 1); return m;
}
function clothMaterial(color, bloody, v, kind = 'fabric', rough = 0.92, garment = null) {
  const map = garment ? garmentTex(color, { bloody, variant: v, ...garment }) : clothTex(color, bloody, v);
  return new THREE.MeshStandardMaterial({ map, roughness: rough, normalMap: detailNormal(kind), normalScale: new THREE.Vector2(0.8, 0.8) });
}
const shade = (m, o) => { m.castShadow = true; m.receiveShadow = true; return m; };
function part(geo, mat, parent, x = 0, y = 0, z = 0) { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; }

/**
 * opts: kind: 'player'|'npc'|'zombie'|'runner'|'crawler'|'brute'|'shrieker'|'cop'|'doctor'|'eli'
 *       female, hair, hairStyle, skin, shirt, pants, shoes, height, build, variant, bloody
 */
export function buildHumanoid(opts = {}) {
  const kind = opts.kind || 'zombie';
  const isZ = !['player', 'npc', 'cop', 'doctor', 'eli'].includes(kind) || opts.zombieCop;
  const H = opts.height ?? (isZ ? rand(0.94, 1.04) : 1), W = opts.build ?? (isZ ? rand(0.95, 1.1) : 1);
  const v = opts.variant ?? Math.floor(Math.random() * 8);
  const bloody = opts.bloody ?? (isZ ? rand(0.8, 1.6) : 0);
  const female = opts.female ?? (kind === 'player' || kind === 'doctor' ? true : kind === 'brute' || kind === 'eli' || kind === 'cop' || opts.zombieCop ? false : (isZ ? v % 3 === 1 : false));
  const skinC = opts.skin || (isZ ? pick(SKINS) : '#c69c7e');
  const skinM = skinMaterial(skinC, isZ, bloody, v);
  const faceM = skinM.clone(); faceM.vertexColors = true;
  // infected: emaciated frame, torn clothes, blood-soaked hands
  const W2 = isZ && kind !== 'brute' ? W * 0.93 : W;
  const tears = isZ ? 2 + (v % 3) : 0, tearSkin = isZ ? skinC : '#8a8478';
  const shirtC = opts.shirt || (isZ ? pick(SHIRTS) : '#2b3540'), pantsC = opts.pants || (isZ ? pick(PANTS) : '#22252b');
  const shirtM = clothMaterial(shirtC, bloody, v, 'fabric', isZ ? 0.95 : 0.85, { kind: v % 2 ? 'shirt' : 'tee', tears, skin: tearSkin });
  const pantsM = clothMaterial(pantsC, bloody * 0.6, v + 3, 'denim', 0.9, { kind: 'pants', tears: isZ ? 1 + (v % 2) : 0, skin: tearSkin });
  const pantsTopM = clothMaterial(pantsC, bloody * 0.6, v + 3, 'denim', 0.9, { kind: 'pantsTop', skin: tearSkin });
  const handM = isZ ? skinM.clone() : skinM; if (isZ) handM.color.set('#a06a5e');
  const shoeM = new THREE.MeshStandardMaterial({ color: opts.shoes || '#1a1714', roughness: 0.45, normalMap: detailNormal('leather'), normalScale: new THREE.Vector2(0.5, 0.5) });
  const soleM = simpleMat('#0e0d0c', 0.9);
  const hairC = opts.hair || pick(HAIRS);
  const hairM = new THREE.MeshStandardMaterial({ color: '#ffffff', map: hairTex(hairC), roughness: 0.5, normalMap: detailNormal('hair'), normalScale: new THREE.Vector2(0.7, 0.7), vertexColors: true, transparent: true });
  const hairSolidM = new THREE.MeshStandardMaterial({ color: '#ffffff', map: hairTex(hairC), roughness: 0.5, normalMap: detailNormal('hair'), normalScale: new THREE.Vector2(0.7, 0.7) });
  const eyeWhite = simpleMat(isZ ? '#b88a78' : '#e8e4dc', 0.12, 0, isZ ? { emissive: 0x2a0806 } : {});
  const irisM = simpleMat(isZ ? '#e0dcc8' : (opts.iris || pick(IRIS)), 0.15, 0, isZ ? { emissive: 0x4a4430, emissiveIntensity: 0.9 } : {});
  const pupilM = simpleMat(isZ ? '#9a9480' : '#050505', 0.1);
  const mouthM = simpleMat(isZ ? 0x2a0505 : 0x4a1a1a, 0.5), teethM = simpleMat(isZ ? '#a89870' : '#e0dccc', 0.35);
  const nailM = simpleMat(isZ ? '#3a3020' : '#d8b0a0', 0.3);
  const muscleM = simpleMat(0x4a0c0a, 0.72, 0, { emissive: 0x0c0000 });
  const boneM = simpleMat(0xcfc6a8, 0.6);
  const curl = kind === 'player' ? 0.75 : isZ ? 0.2 : 0.4;

  const root = new THREE.Group(); root.name = 'humanoid';
  const body = joint(root, 0, 0, 0, 'body'); // used for whole-body tilt (crawling, death)
  const b = { root, body };
  const T = torsoParts(female);
  const hipY = 0.98 * H;
  b.hips = joint(body, 0, hipY, 0, 'hips');
  const pelvis = part(T.pelvis, pantsTopM, b.hips); pelvis.scale.set(W2, 1, W2);
  b.spine = joint(b.hips, 0, 0.08, 0, 'spine');
  const abdomen = part(T.abdomen, shirtM, b.spine); abdomen.scale.set(W2, H, W2 * (isZ ? 0.9 : 1));
  b.chest = joint(b.spine, 0, 0.2 * H, 0, 'chest');
  const torso = part(T.chest, shirtM, b.chest); torso.scale.set(W2, H, W2);
  b.neck = joint(b.chest, 0, 0.36 * H, 0, 'neck');
  part(LIMBS.neck(female), skinM, b.neck);
  b.head = joint(b.neck, 0, 0.08, 0, 'head');
  // ---- head: sculpted skull + hinged jaw, eyes with lids, ears, brows, hair
  const hopt = { female, zombie: isZ, variant: v, stubble: !female && !isZ && kind !== 'doctor' && v % 2 === 0 };
  const HG = headGeos(hopt);
  const skull = part(HG.skull, faceM, b.head); skull.scale.setScalar(female ? 0.96 : 1);
  b.jaw = joint(b.head, 0, 0.055, 0.02, 'jaw');
  const jawM = part(HG.jaw, faceM, b.jaw, 0, -0.055, -0.02); jawM.scale.copy(skull.scale);
  // mouth interior + teeth (visible when the jaw opens)
  part(sph(0.028, 10, 8), mouthM, b.head, 0, 0.042, 0.07).scale.set(1.1, 0.6, 0.8);
  const upT = part(new THREE.TorusGeometry(0.019, 0.0042, 4, 12, Math.PI), teethM, b.head, 0, 0.044, 0.078); upT.rotation.x = Math.PI / 2; upT.rotation.z = Math.PI; upT.scale.set(1, 1.1, 1);
  const loT = part(new THREE.TorusGeometry(0.017, 0.004, 4, 12, Math.PI), teethM, b.jaw, 0, -0.019, 0.058); loT.rotation.x = Math.PI / 2; loT.rotation.z = Math.PI;
  b.eyes = [];
  const E = eyeParts();
  for (const sx of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.copy(headPoint(sx * 0.355, 0.12, 0.83, hopt)).add(new THREE.Vector3(0, 0, 0.0015)).multiplyScalar(female ? 0.96 : 1); b.head.add(eye);
    const [lobe0, rim0] = earGeo(); const ear0 = new THREE.Group(); ear0.position.copy(headPoint(sx * 0.97, -0.02, -0.08, hopt)); ear0.rotation.y = sx * 0.25; ear0.scale.x = sx; b.head.add(ear0);
    part(lobe0, skinM, ear0); part(rim0, skinM, ear0);
    if (isZ && v % 5 === 3 && sx === 1) { part(sph(0.014, 10, 8), mouthM, eye, 0, 0, -0.002); continue; } // gouged eye socket
    part(E.ball, eyeWhite, eye); const ir = part(E.iris, irisM, eye); const pu = part(E.pupil, pupilM, eye);
    if (isZ) { pu.scale.setScalar(0.995); ir.scale.setScalar(1.0); }
    part(E.upperLid, skinM, eye).rotation.x = isZ ? -0.4 : -0.22; part(E.lowerLid, skinM, eye).rotation.x = isZ ? 0.3 : 0.18;
    b.eyes.push(ir, pu);
  }
  const style = opts.hairStyle || (kind === 'player' ? 'pony' : kind === 'doctor' ? 'bun' : kind === 'brute' || kind === 'shrieker' ? 'none'
    : isZ ? (v % 4 === 0 ? 'none' : female ? (v % 2 ? 'long' : 'pony') : v % 3 === 0 ? 'patchy' : 'short') : female ? 'long' : 'short');
  const wavy = opts.wavy ?? (female || v % 3 === 2);
  if (style !== 'none') { const hm = part(hairGeo(style === 'pony' || style === 'bun' ? 'short' : style, { female, wavy }), hairM, b.head); hm.scale.copy(skull.scale); b.hair = hm; }
  if (style === 'pony') {
    // wavy ponytail: a bundle of tapered locks gathered in a hair tie
    const pony = joint(b.head, 0, 0.17, -0.1, 'pony');
    part(sph(0.03, 12, 10), hairSolidM, pony, 0, 0, 0).scale.set(1, 0.8, 0.9);
    part(new THREE.TorusGeometry(0.02, 0.006, 6, 14), simpleMat('#151515', 0.6), pony, 0, -0.012, -0.012).rotation.x = Math.PI / 2 - 0.35;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, rx = Math.cos(a) * 0.009, rz = Math.sin(a) * 0.007;
      const pts = wavyPath([rx, -0.01, -0.012 + rz], [rx * 2, -1, -0.32], isZ ? 0.18 : 0.24 + (i % 3) * 0.02, 2.2, 0.012, i * 1.3);
      part(lockGeo('pony' + i + isZ, pts, 0.014, { taper: 0.8 }), hairSolidM, pony);
    }
    b.pony = pony;
  } else if (style === 'long') {
    // loose wavy locks falling from the back and sides of the head over the shoulders
    const n = isZ ? 9 : 14;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), th = Math.PI * (0.42 + t * 1.16); // from one side, round the back, to the other
      const rx = Math.sin(th) * 0.1, rz = Math.cos(th) * 0.11 + 0.005, ry = 0.13 - Math.abs(Math.cos(th)) * 0.02;
      const out = [Math.sin(th) * 0.25, -1, Math.cos(th) * 0.3 - 0.05];
      const len = (isZ ? 0.2 : 0.26) + ((i * 7) % 5) * 0.015 - (Math.abs(Math.sin(th)) > 0.8 ? 0.05 : 0);
      const pts = wavyPath([rx, ry, rz], out, len, isZ ? 1.6 : 2.4, isZ ? 0.008 : 0.016, i * 0.9);
      part(lockGeo('long' + i + n + female, pts, isZ ? 0.016 : 0.024, { taper: 0.75, flat: 0.45 }), hairSolidM, b.head).scale.copy(skull.scale);
    }
  } else if (style === 'bun') {
    part(sph(0.042, 14, 10), hairSolidM, b.head, 0, 0.17, -0.11).scale.set(1, 0.9, 0.85);
  }
  // ---- arms
  const handOpts = { female, curl, claw: isZ, nailMat: nailM };
  const mkArm = (s) => {
    const sh = joint(b.chest, s * (female ? 0.178 : 0.195) * W, 0.28 * H, 0, 'shoulder');
    part(sph(0.055, 16, 12), shirtM, sh, s * -0.012, -0.01, 0).scale.set(1.0 * W2, 0.95, 1.0 * W2);
    const up = joint(sh, 0, 0, 0, 'upper'); part(CLOTH.upperArm(W2), shirtM, up).scale.y = H;
    const fo = joint(up, 0, -0.3 * H, 0, 'fore');
    const sleeveless = opts.sleeves === false || isZ && v % 3 === 0;
    if (sleeveless) part(LIMBS.foreArm(W2), skinM, fo).scale.y = H;
    else { part(CLOTH.foreArm(W2), shirtM, fo).scale.y = H; part(LIMBS.foreArm(W2), skinM, fo).scale.set(0.97, H, 0.97); }
    part(sph(0.045, 12, 10), sleeveless ? skinM : shirtM, fo).scale.set(W2, 1, W2); // elbow
    const ha = joint(fo, 0, -0.27 * H, 0, 'hand');
    const handG = buildHand(handM, s, handOpts); ha.add(handG);
    part(LIMBS.foreArm(W2), handM, ha, 0, 0.06, 0).scale.set(0.82, 0.22, 0.82); // wrist
    return [sh, up, fo, ha];
  };
  [b.lSh, b.lUp, b.lFo, b.lHand] = mkArm(1);
  [b.rSh, b.rUp, b.rFo, b.rHand] = mkArm(-1);
  // ---- legs
  const mkLeg = (s) => {
    const th = joint(b.hips, s * (female ? 0.092 : 0.09) * W2, -0.04, 0, 'thigh'); part(CLOTH.thigh(W2, female), pantsM, th).scale.y = H;
    const sh = joint(th, 0, -0.44 * H, 0, 'shin'); part(CLOTH.shin(W2), pantsM, sh).scale.y = H;
    part(sph(0.058, 12, 10), pantsM, sh).scale.set(W2, 1, W2); // knee
    const ft = joint(sh, 0, -0.44 * H, 0, 'foot');
    const shoe = new THREE.Group(); ft.add(shoe);
    part(shoeGeo(), shoeM, shoe, 0, -0.03, 0.05); part(soleGeo(), soleM, shoe, 0, -0.068, 0.05);
    part(cap(0.036, 0.05, 10), skinM, ft, 0, 0.015, 0); // ankle
    return [th, sh, ft];
  };
  [b.lTh, b.lShin, b.lFoot] = mkLeg(1);
  [b.rTh, b.rShin, b.rFoot] = mkLeg(-1);
  // shirt hem and collar
  part(bandGeo([[-0.04, 0.15 - (female ? 0.012 : 0), 0.1, 0.096], [0.05, 0.144 - (female ? 0.02 : 0), 0.098, 0.09]], -0.035, -0.005, 0.005), shirtM, b.spine).scale.set(W, H, W);
  const collar = part(new THREE.TorusGeometry(female ? 0.06 : 0.066, 0.006, 6, 24), shirtM, b.chest, 0, 0.385 * H, 0.0); collar.rotation.x = Math.PI / 2 - 0.12; collar.scale.set(1.08, 1, 0.95);

  // ---- kind-specific dressing ----
  const sleeveMeshes = () => [b.lSh, b.rSh, b.lUp, b.rUp].map(j => j.children[0]);
  const dress = (mat, extra = []) => { torso.material = mat; abdomen.material = mat; for (const m of sleeveMeshes()) m.material = mat; collar.material = mat; for (const m of extra) m.material = mat; };
  const foreMeshes = () => [b.lFo, b.rFo].flatMap(j => j.children.filter(c => c.isMesh && c.material === shirtM));
  if (kind === 'player') {
    // Nadia: paramedic jacket with reflective stripes, ponytail, holster, backpack, boots
    const jacket = new THREE.MeshStandardMaterial({ color: '#7a2a22', roughness: 0.62, normalMap: detailNormal('fabric'), normalScale: new THREE.Vector2(0.9, 0.9) });
    const refl = simpleMat('#d8d8c0', 0.3, 0.2, { emissive: 0x222218 });
    dress(jacket, foreMeshes());
    const chestRings = [[0.03, 0.152, 0.128, 0.102], [0.1, 0.16, 0.154, 0.106], [0.17, 0.171, 0.142, 0.11]];
    part(bandGeo(chestRings, 0.1, 0.13, 0.008), refl, b.chest).scale.set(W, H, W);
    for (const s of [b.lFo, b.rFo]) part(cuffGeo(0.046, 0.025), refl, s, 0, -0.12, 0);
    const pack = part(roundBox(0.25, 0.3, 0.11, 0.035), new THREE.MeshStandardMaterial({ color: '#2a2a26', roughness: 0.8, normalMap: detailNormal('fabric') }), b.chest, 0, 0.14, -0.16);
    part(roundBox(0.05, 0.13, 0.085, 0.015), simpleMat('#151515', 0.5), b.rTh, -0.08, -0.12, 0); // holster
    part(bandGeo([[0.06, 0.155, 0.1, 0.103], [0.11, 0.148, 0.098, 0.096]], 0.06, 0.1, 0.006), new THREE.MeshStandardMaterial({ color: '#1a1412', roughness: 0.45, normalMap: detailNormal('leather') }), b.hips).scale.set(W, 1, W); // belt
    part(boxg(0.04, 0.032, 0.01), simpleMat('#8a8a80', 0.3, 0.9), b.hips, 0, 0.08, 0.112);
    for (const sh of [b.lShin, b.rShin]) part(limbGeo('boot', [[-0.46, 0], [-0.45, 0.04], [-0.32, 0.045], [-0.26, 0.05], [-0.255, 0]], 0.95), shoeM, sh);
  } else if (kind === 'cop' || opts.zombieCop) {
    const navy = isZ ? clothMaterial('#1d2a44', bloody, v) : new THREE.MeshStandardMaterial({ color: '#1d2a44', roughness: 0.8, normalMap: detailNormal('fabric') });
    dress(navy, foreMeshes());
    part(boxg(0.04, 0.05, 0.008), simpleMat('#c8a040', 0.3, 0.8), b.chest, -0.09, 0.2, 0.128).rotation.x = -0.15; // badge
    for (const sx of [-1, 1]) part(roundBox(0.06, 0.05, 0.015, 0.006), navy, b.chest, sx * 0.08, 0.13, 0.135); // pockets
    part(bandGeo([[0.06, 0.155, 0.1, 0.103], [0.11, 0.148, 0.098, 0.096]], 0.055, 0.105, 0.008), simpleMat('#111', 0.4), b.hips).scale.set(W, 1, W);
    part(roundBox(0.05, 0.12, 0.08, 0.015), simpleMat('#151515', 0.5), b.rTh, -0.085, -0.1, 0);
    const crown = part(new THREE.CylinderGeometry(0.125, 0.108, 0.07, 22), simpleMat('#1d2a44', 0.75), b.head, 0, 0.215, -0.005); crown.scale.set(0.95, 1, 1.08); crown.rotation.x = -0.08;
    const brim = part(new THREE.CylinderGeometry(0.115, 0.115, 0.007, 18, 1, false, -Math.PI * 0.35, Math.PI * 0.7), simpleMat('#0c0c0c', 0.3), b.head, 0, 0.168, 0.03); brim.scale.set(0.9, 1, 1.2); brim.rotation.x = 0.12;
    part(cuffGeo(0.12, 0.01), simpleMat('#c8a040', 0.3, 0.8), b.head, 0, 0.175, -0.005).scale.set(0.85, 1, 0.96);
  } else if (kind === 'doctor') {
    const coat = new THREE.MeshStandardMaterial({ color: '#dcdcd6', roughness: 0.75, normalMap: detailNormal('fabric'), normalScale: new THREE.Vector2(0.7, 0.7) });
    dress(coat, foreMeshes());
    // open lab coat skirt hanging from the hips (front opening)
    const skirt = sectionGeo([[-0.58, 0.2, 0.15, 0.15], [-0.3, 0.185, 0.135, 0.14], [0.0, 0.17, 0.118, 0.122], [0.12, 0.158, 0.108, 0.104]], { n: 2.2, cap: false, seg: 26 });
    const sk = part(skirt, coat, b.hips); sk.scale.set(W, 1, W); coat.side = THREE.DoubleSide;
    // lapels
    part(boxg(0.004, 0.02, 0.06), simpleMat('#222', 0.2, 0.6), b.head, 0, 0.115, 0.08).scale.set(1, 1, 1); // glasses bridge
    for (const sx of [-1, 1]) { const ring = part(new THREE.TorusGeometry(0.0175, 0.0013, 6, 20), simpleMat('#1a1a1a', 0.25, 0.7), b.head); ring.position.copy(b.eyes[0].parent.position).setX(sx * Math.abs(b.eyes[0].parent.position.x)).add(new THREE.Vector3(0, 0, 0.013)); }
    part(roundBox(0.035, 0.06, 0.01, 0.004), simpleMat('#e8e8e0', 0.4), b.chest, 0.1, 0.18, 0.13); // ID badge
  } else if (kind === 'eli') {
    const coat = new THREE.MeshStandardMaterial({ color: '#c0c4c0', roughness: 0.8, normalMap: detailNormal('fabric') }); dress(coat);
  } else if (isZ) {
    b.jaw.rotation.x = rand(0.3, 0.6);
    // exposed ribcage through a torn chest
    if (v % 3 === 0 && kind !== 'brute') {
      part(sph(0.07, 12, 10), muscleM, b.chest, 0.02, 0.12, 0.098).scale.set(1.05, 1.35, 0.3);
      const ribM = simpleMat('#b8a488', 0.5);
      for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) {
        // each rib curves from the sternum round the side and slopes downward
        const grp = new THREE.Group(); grp.position.set(0.02, 0.17 + 0.035 * (1.5 - i), 0.0); grp.rotation.z = -sx * 0.4; b.chest.add(grp);
        const A = Math.PI * 0.2, r = part(new THREE.TorusGeometry(0.11 - i * 0.004, 0.0045, 5, 10, A), ribM, grp);
        r.rotation.set(Math.PI / 2, 0, sx > 0 ? Math.PI / 2 - A : Math.PI / 2); r.scale.set(0.62, 1, 1);
      }
    }
    // gore details: exposed wound, protruding bone, torn flesh
    if (v % 2 === 0) part(sph(0.03, 10, 8), muscleM, b.chest, rand(-0.08, 0.08), rand(0.05, 0.18), 0.118).scale.set(1, 1.4, 0.25);
    if (v % 3 === 1) part(cone(0.012, 0.07), boneM, b.lFo, 0.03, -0.18, 0.03).rotation.set(1.2, 0, -0.5);
    if (v % 5 === 2) part(sph(0.045, 10, 8), muscleM, b.head, 0.07, 0.12, 0.05).scale.set(0.45, 1, 0.6);
    if (v % 4 === 3) part(sph(0.04, 10, 8), muscleM, b.jaw, -0.035, -0.02, 0.06).scale.set(0.6, 0.6, 0.4);
  }
  if (kind === 'brute') {
    // massive hunched bruiser with tumorous growths
    b.root.scale.setScalar(1.35);
    torso.scale.set(1.7, 1.15, 1.15);
    for (const s of [b.lUp, b.rUp, b.lFo, b.rFo]) s.children[0].scale.set(1.9, 1.1, 1.9);
    for (const s of [b.lSh, b.rSh]) s.children[0].scale.multiplyScalar(1.7);
    for (const s of [b.lHand, b.rHand]) s.children[0].scale.set(1.8, 1.4, 1.8);
    dress(skinM, foreMeshes());
    for (let i = 0; i < 6; i++) part(sph(rand(0.05, 0.1), 12, 10), i % 2 ? muscleM : skinM, b.chest, rand(-0.2, 0.2), rand(0.15, 0.4), rand(-0.15, 0.1));
    for (let i = 0; i < 4; i++) part(sph(rand(0.04, 0.07), 12, 10), skinM, b.lSh, rand(-0.02, 0.06), rand(0.02, 0.1), rand(-0.05, 0.05));
    part(sph(0.12, 14, 10), skinM, b.chest, 0, 0.33, -0.03).scale.set(1.9, 0.8, 1.2); // trapezius hump
    b.neck.position.z = 0.08; b.neck.position.y *= 0.92; b.head.scale.setScalar(0.85);
  } else if (kind === 'runner') {
    torso.scale.x *= 0.9; for (const s of [b.lUp, b.rUp]) s.children[0].material = skinM;
  } else if (kind === 'crawler') {
    // legless torso dragging intestines
    b.lShin.visible = false; b.rShin.visible = false;
    b.lTh.scale.y = 0.55; b.rTh.scale.y = 0.55;
    part(cap(0.03, 0.4, 6), muscleM, b.hips, 0.03, -0.1, -0.2).rotation.x = 1.3;
    part(cap(0.025, 0.3, 6), muscleM, b.hips, -0.05, -0.12, -0.15).rotation.x = 1.6;
  } else if (kind === 'shrieker') {
    // emaciated mutant: elongated claw arm, split skull, exposed muscle
    torso.material = muscleM; abdomen.material = muscleM; torso.scale.x *= 0.85;
    b.rFo.children[0].scale.set(1.3, 1.6, 1.3); b.rHand.position.y *= 1.6;
    for (let i = 0; i < 3; i++) { const c = part(cone(0.02, 0.32), boneM, b.rHand, (i - 1) * 0.025, -0.2, 0.02); c.rotation.x = Math.PI; }
    part(sph(0.08, 12, 10), muscleM, b.head, 0, 0.19, 0).scale.set(1, 0.7, 1.2); // brain bulge
    b.jaw.rotation.x = 0.7; b.jaw.scale.set(1.3, 1.5, 1.4);
    for (let i = 0; i < 5; i++) part(cone(0.015, 0.08), boneM, b.chest, 0, 0.05 + i * 0.07, -0.12).rotation.x = -2;
    const glow = simpleMat(0xffee88, 0.2, 0, { emissive: 0xaa6600 }); for (const e of b.eyes) e.material = glow;
  }

  // hit spheres: [joint, localOffset, radius, part]
  const hs = kind === 'brute' ? 1.35 : 1;
  b.hit = [
    [b.head, new THREE.Vector3(0, 0.1, 0), 0.13 * hs, 'head'],
    [b.chest, new THREE.Vector3(0, 0.15, 0), 0.22 * hs * W, 'body'],
    [b.spine, new THREE.Vector3(0, 0.05, 0), 0.2 * hs * W, 'body'],
    [b.lTh, new THREE.Vector3(0, -0.22, 0), 0.11 * hs, 'leg'], [b.rTh, new THREE.Vector3(0, -0.22, 0), 0.11 * hs, 'leg'],
    [b.lShin, new THREE.Vector3(0, -0.2, 0), 0.09 * hs, 'leg'], [b.rShin, new THREE.Vector3(0, -0.2, 0), 0.09 * hs, 'leg'],
    [b.lUp, new THREE.Vector3(0, -0.15, 0), 0.08 * hs, 'arm'], [b.rUp, new THREE.Vector3(0, -0.15, 0), 0.08 * hs, 'arm'],
    [b.lFo, new THREE.Vector3(0, -0.15, 0), 0.07 * hs, 'arm'], [b.rFo, new THREE.Vector3(0, -0.15, 0), 0.07 * hs, 'arm'],
  ];
  if (kind === 'crawler') b.hit.splice(5, 2);
  b.H = H; b.kind = kind; b.female = female; b.mats = { skinM, shirtM, faceM };
  root.traverse(o => { if (o.isMesh) o.userData.owner = root; });
  return b;
}

const _v = new THREE.Vector3();
// Ray-vs-hit-spheres. Returns {t, part, point} nearest.
export function rayHitRig(rig, origin, dir, maxT = 100) {
  let best = null;
  for (const [j, off, r, part] of rig.hit) {
    if (!j.visible) continue;
    j.localToWorld(_v.copy(off));
    const ox = origin.x - _v.x, oy = origin.y - _v.y, oz = origin.z - _v.z;
    const bq = ox * dir.x + oy * dir.y + oz * dir.z, c = ox * ox + oy * oy + oz * oz - r * r, disc = bq * bq - c;
    if (disc < 0) continue; const t = -bq - Math.sqrt(disc);
    if (t > 0 && t < maxT && (!best || t < best.t)) best = { t, part, point: new THREE.Vector3(origin.x + dir.x * t, origin.y + dir.y * t, origin.z + dir.z * t) };
  }
  return best;
}

// Smoothly drive a joint's rotation toward a target.
export function rot(j, x, y, z, k, dt) {
  j.rotation.x = damp(j.rotation.x, x, k, dt); j.rotation.y = damp(j.rotation.y, y, k, dt); j.rotation.z = damp(j.rotation.z, z, k, dt);
}

// Standard locomotion cycle shared by many characters. phase in radians, amt 0..1 stride intensity.
export function walkCycle(b, phase, amt, k, dt, opts = {}) {
  const s = Math.sin(phase), c = Math.cos(phase), stride = (opts.stride ?? 0.55) * amt;
  rot(b.lTh, -s * stride + (opts.thighBias || 0), 0, 0.03, k, dt);
  rot(b.rTh, s * stride + (opts.thighBias || 0), 0, -0.03, k, dt);
  rot(b.lShin, Math.max(0, c) * stride * 1.4 + (opts.knee || 0), 0, 0, k, dt);
  rot(b.rShin, Math.max(0, -c) * stride * 1.4 + (opts.knee || 0), 0, 0, k, dt);
  rot(b.lFoot, s * 0.2 * amt, 0, 0, k, dt); rot(b.rFoot, -s * 0.2 * amt, 0, 0, k, dt);
  const bob = Math.abs(c) * 0.04 * amt;
  b.hips.position.y = damp(b.hips.position.y, 0.98 * b.H - bob - (opts.crouch || 0), k, dt);
  rot(b.hips, 0, s * 0.12 * amt, 0, k, dt);
}
