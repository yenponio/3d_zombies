// HALVERN: CINDER — boot, render pipeline, game loop, state machine and the G.game API.
import './ui/style.css';
import * as THREE from 'three';
import { G, clamp, rand, wait } from './globals.js';
import { Input } from './core/input.js';
import { Audio } from './core/audio.js';
import { Effects } from './core/effects.js';
import { setAnisotropy, getMat, simpleMat } from './core/textures.js';
import { World } from './game/world.js';
import { Player } from './game/player.js';
import { CameraRig } from './game/camera.js';
import { Weapons } from './game/weapons.js';
import { Viewmodel } from './game/viewmodel.js';
import { Inventory } from './game/inventory.js';
import * as story from './game/story.js';
import * as SAVE from './game/save.js';
import { Collector } from './game/bosses.js';
import { Cutscene, Horror } from './game/cutscene.js';
import { renderIcons } from './models/items.js';
import { makeProp } from './models/props.js';
import { buildHumanoid, rot, walkCycle } from './models/humanoid.js';
import { ZONES } from './levels/index.js';
import { UI } from './ui/ui.js';

// ---------------------------------------------------------------- renderer + post
const canvasHost = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
canvasHost.appendChild(renderer.domElement);
G.renderer = renderer;
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 140);
G.camera = camera;

const POST_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const POST_FS = `
uniform sampler2D tScene; uniform sampler2D tBloom; uniform float bloom; uniform float time; uniform float grain; uniform float vignette;
uniform float bright; uniform float gamma; uniform float damage; uniform float lowhp; uniform float desat; uniform vec2 res;
varying vec2 vUv;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
void main(){
  vec3 c = texture2D(tScene, vUv).rgb;
  c += texture2D(tBloom, vUv).rgb * bloom;
  c *= bright;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec3 o = gl_FragColor.rgb;
  o = pow(max(o, 0.0), vec3(1.0 / gamma));
  float l = dot(o, vec3(0.299, 0.587, 0.114));
  o = mix(o, vec3(l), desat);
  vec2 q = vUv - 0.5; float v = 1.0 - dot(q, q) * vignette; o *= clamp(v, 0.0, 1.0);
  float edge = smoothstep(0.15, 0.75, length(q * vec2(res.x / res.y, 1.0)));
  o = mix(o, vec3(0.45, 0.0, 0.0), edge * (damage * 0.75 + lowhp * (0.25 + 0.12 * sin(time * 6.0))));
  o += (hash(vUv * res + fract(time * 13.1)) - 0.5) * grain;
  gl_FragColor = vec4(o, 1.0);
}`;
const BRIGHT_FS = `uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.1, 2.6, l), 1.0); }`;
const BLUR_FS = `uniform sampler2D t; uniform vec2 dir; varying vec2 vUv; void main(){ vec3 s = texture2D(t, vUv).rgb * 0.227;
  s += (texture2D(t, vUv + dir * 1.385).rgb + texture2D(t, vUv - dir * 1.385).rgb) * 0.316; s += (texture2D(t, vUv + dir * 3.231).rgb + texture2D(t, vUv - dir * 3.231).rgb) * 0.07; gl_FragColor = vec4(s, 1.0); }`;
const quadGeo = new THREE.PlaneGeometry(2, 2);
const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = new THREE.ShaderMaterial({ vertexShader: POST_VS, fragmentShader: POST_FS, depthTest: false, depthWrite: false,
  uniforms: { tScene: { value: null }, tBloom: { value: null }, bloom: { value: 0.7 }, time: { value: 0 }, grain: { value: 0.05 }, vignette: { value: 1.1 }, bright: { value: 1 }, gamma: { value: 1 }, damage: { value: 0 }, lowhp: { value: 0 }, desat: { value: 0 }, res: { value: new THREE.Vector2(1, 1) } } });
postScene.add(new THREE.Mesh(quadGeo, postMat));
const brightMat = new THREE.ShaderMaterial({ vertexShader: POST_VS, fragmentShader: BRIGHT_FS, uniforms: { t: { value: null } }, depthTest: false, depthWrite: false, toneMapped: false });
const blurMat = new THREE.ShaderMaterial({ vertexShader: POST_VS, fragmentShader: BLUR_FS, uniforms: { t: { value: null }, dir: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, toneMapped: false });
const fxScene = new THREE.Scene(); const fxQuad = new THREE.Mesh(quadGeo, brightMat); fxScene.add(fxQuad);
let rtScene = null, rtA = null, rtB = null;
function makeTargets() {
  const S = G.settings; const pr = Math.min(devicePixelRatio, 2) * (S.renderScale || 1);
  const w = Math.max(2, Math.floor(innerWidth * pr)), h = Math.max(2, Math.floor(innerHeight * pr));
  renderer.setPixelRatio(1);
  [rtScene, rtA, rtB].forEach(r => r && r.dispose());
  rtScene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: S.aa ? 4 : 0, depthBuffer: true });
  const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2);
  rtA = new THREE.WebGLRenderTarget(bw, bh, { type: THREE.HalfFloatType }); rtB = new THREE.WebGLRenderTarget(bw, bh, { type: THREE.HalfFloatType });
  renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
  postMat.uniforms.res.value.set(w, h);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (G.viewmodel) { G.viewmodel.cam.aspect = camera.aspect; G.viewmodel.cam.updateProjectionMatrix(); }
  if (G.effects) { const sc = h * 0.5; G.effects.norm.mat.uniforms.scale.value = sc; G.effects.add.mat.uniforms.scale.value = sc; }
}
function renderFrame(scene, cam, withViewmodel) {
  const S = G.settings;
  if (!S.post) {
    renderer.setRenderTarget(null); renderer.render(scene, cam);
    if (withViewmodel) G.viewmodel.render(renderer);
    return;
  }
  renderer.setRenderTarget(rtScene); renderer.clear(); renderer.render(scene, cam);
  if (withViewmodel) G.viewmodel.render(renderer);
  let bloomOn = S.bloom;
  if (bloomOn) {
    fxQuad.material = brightMat; brightMat.uniforms.t.value = rtScene.texture; renderer.setRenderTarget(rtA); renderer.render(fxScene, postCam);
    fxQuad.material = blurMat;
    for (let i = 0; i < 2; i++) {
      blurMat.uniforms.t.value = rtA.texture; blurMat.uniforms.dir.value.set(1 / rtA.width, 0); renderer.setRenderTarget(rtB); renderer.render(fxScene, postCam);
      blurMat.uniforms.t.value = rtB.texture; blurMat.uniforms.dir.value.set(0, 1 / rtA.height); renderer.setRenderTarget(rtA); renderer.render(fxScene, postCam);
    }
  }
  const U = postMat.uniforms;
  U.tScene.value = rtScene.texture; U.tBloom.value = rtA.texture; U.bloom.value = bloomOn ? 0.8 : 0;
  U.time.value = G.time + performance.now() * 0.0001; U.grain.value = S.grain ? 0.045 : 0; U.bright.value = S.brightness ?? 1; U.gamma.value = S.gamma ?? 1;
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);
}

// ---------------------------------------------------------------- core objects
SAVE.loadSettings(); SAVE.loadProfile();
G.story = story; G.Collector = Collector; G.session = { bossStartDeaths: 0, bossDeaths: 0 };
G.input = new Input(renderer.domElement);
G.audio = new Audio();
G.world = new World();
G.player = new Player();
G.cam = new CameraRig(camera);
G.weapons = new Weapons();
G.viewmodel = new Viewmodel();
G.inv = new Inventory();
const menuScene = new THREE.Scene(); G.scene = menuScene;
G.effects = new Effects(menuScene);
G.ui = new UI();
G.icons = renderIcons(renderer);

// ---------------------------------------------------------------- settings application
function applySettings() {
  const S = G.settings;
  makeTargets();
  document.documentElement.style.setProperty('--ui-scale', S.uiScale ?? 1);
  document.documentElement.style.setProperty('--sub-size', S.subSize ?? 1);
  document.documentElement.style.setProperty('--sub-bg', S.subBg ?? 0.6);
  document.body.dataset.cb = S.colorblind || 'off';
  document.body.classList.toggle('hc', !!S.highContrast);
  document.body.classList.toggle('reduce-flash', !!S.reduceFlash);
  const sh = S.shadows ?? 2, fl = G.player.flash;
  fl.castShadow = sh > 0;
  const size = [512, 512, 1024, 2048][sh];
  if (fl.shadow.mapSize.x !== size) { fl.shadow.mapSize.set(size, size); if (fl.shadow.map) { fl.shadow.map.dispose(); fl.shadow.map = null; } }
  renderer.shadowMap.type = sh >= 2 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  setAnisotropy([1, 2, 8, 16][S.texQuality ?? 2] > renderer.capabilities.getMaxAnisotropy() ? renderer.capabilities.getMaxAnisotropy() : [1, 2, 8, 16][S.texQuality ?? 2]);
  camera.far = 60 + 80 * (S.viewDist ?? 1); camera.updateProjectionMatrix();
  if (G.scene && G.scene.fog && G.world.def) G.scene.fog.density = (G.world.def.fog?.density ?? 0.06) / (0.6 + 0.4 * (S.viewDist ?? 1));
  G.audio.applySettings();
}
G.applySettings = applySettings;
applySettings();
addEventListener('resize', () => makeTargets());

// focus muting
function setFocusMute(m) { G.audio.muted = m && G.settings.muteUnfocused; G.audio.applySettings(); }
addEventListener('blur', () => setFocusMute(true)); addEventListener('focus', () => setFocusMute(false));
document.addEventListener('visibilitychange', () => setFocusMute(document.hidden));

// ---------------------------------------------------------------- menu backdrop
const menuBits = { zombies: [], light: null, t: 0 };
function buildMenuScene() {
  const s = menuScene; s.background = new THREE.Color(0x06070a); s.fog = new THREE.FogExp2(0x06070a, 0.055);
  s.add(new THREE.HemisphereLight(0x303a50, 0x080606, 0.5));
  const moon = new THREE.DirectionalLight(0x6070a0, 0.6); moon.position.set(-10, 30, 10); s.add(moon);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 80), getMat('asphalt')); road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -20); road.receiveShadow = true; s.add(road);
  for (const sx of [-1, 1]) {
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(5, 80), getMat('sidewalk')); walk.rotation.x = -Math.PI / 2; walk.position.set(sx * 9.5, 0.08, -20); walk.receiveShadow = true; s.add(walk);
    for (let i = 0; i < 6; i++) {
      const h = rand(9, 22), b = new THREE.Mesh(new THREE.BoxGeometry(8, h, 9), getMat(i % 2 ? 'brick' : 'redbrick')); b.position.set(sx * 16, h / 2, -i * 10 + 4); s.add(b);
      for (let k = 0; k < 6; k++) if (Math.random() < 0.18) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? 0xffc070 : 0x9ab0d0 })); w.position.set(sx * 11.98, rand(3, h - 1), -i * 10 + rand(-3, 6)); w.rotation.y = -sx * Math.PI / 2; s.add(w); }
    }
  }
  const add = (n, x, z, r, o) => { const p = makeProp(n, o || {}); p.g.position.set(x, 0, z); p.g.rotation.y = r * Math.PI / 180; s.add(p.g); return p.g; };
  add('car', -3, -6, 20, { police: true, lights: true }); add('car', 4, -14, -70, { wrecked: true }); add('bus', 1, -30, 80, { burnt: true }); add('lamp', -7, -4, 0); add('lamp', 7, -18, 180);
  add('barrel', 5, -3, 0, { red: true }); add('cone', -1, -2, 0); add('sawhorse', 2, -1, 10); add('debris', 0, -8, 0, { n: 10 });
  const l = new THREE.PointLight(0xffd8a0, 30, 16, 1.6); l.position.set(-6.4, 5, -4); s.add(l); menuBits.light = l;
  const red = new THREE.PointLight(0xff2010, 18, 12, 1.8); red.position.set(-3, 1.6, -6); s.add(red); menuBits.red = red;
  const blue = new THREE.PointLight(0x2040ff, 18, 12, 1.8); blue.position.set(-3, 1.6, -6); s.add(blue); menuBits.blue = blue;
  const fire = new THREE.PointLight(0xff6020, 30, 18, 1.6); fire.position.set(1, 2, -29); s.add(fire); menuBits.fire = fire;
  for (let i = 0; i < 6; i++) {
    const kind = i === 2 ? 'runner' : 'zombie';
    const r = buildHumanoid({ kind, variant: i, bloody: rand(0.3, 1) }); r.root.position.set(rand(-5, 5), 0, -12 - i * 3.5); r.root.rotation.y = rand(-0.3, 0.3); s.add(r.root);
    menuBits.zombies.push({ r, ph: rand(0, 6), sp: rand(0.18, 0.32), z0: r.root.position.z });
  }
  menuBits.cam = { t: 0 };
}
buildMenuScene();
function updateMenuScene(dt) {
  menuBits.t += dt; const t = menuBits.t;
  menuBits.light.intensity = Math.random() < 0.04 ? 0 : 30 * (0.85 + Math.sin(t * 13) * 0.1);
  const ph = Math.sin(t * 9) > 0; menuBits.red.intensity = ph ? 22 : 0; menuBits.blue.intensity = ph ? 0 : 22;
  menuBits.fire.intensity = 26 + Math.sin(t * 17) * 6 + Math.random() * 6;
  if (Math.random() < 0.6) G.effects.fire({ x: 1 + rand(-2, 2), y: 1.2, z: -29 + rand(-1, 1) }, 1, 1.2);
  for (const z of menuBits.zombies) {
    z.ph += dt * 3.2 * z.sp * 3; const p = z.r.root.position; p.z += z.sp * dt; if (p.z > -3) p.z = z.z0 - 10;
    walkCycle(z.r, z.ph, 0.45, 6, dt, { stride: 0.35, knee: 0.3, thighBias: -0.1, crouch: 0.05 });
    rot(z.r.lUp, -1.2 + Math.sin(z.ph) * 0.1, 0, 0.2, 4, dt); rot(z.r.rUp, -1.1 - Math.sin(z.ph) * 0.1, 0, -0.2, 4, dt); rot(z.r.head, 0.3, Math.sin(t * 0.7 + z.ph) * 0.3, 0.2, 3, dt);
  }
  camera.position.set(Math.sin(t * 0.05) * 1.5, 1.7 + Math.sin(t * 0.3) * 0.05, 4); camera.lookAt(Math.sin(t * 0.07) * 2, 1.6, -20);
  if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); }
  G.effects.update(dt);
}

// ---------------------------------------------------------------- game API
const game = {
  busy: false,
  canSwitchPerspective() {
    if (!G.save) return true;
    if (Cutscene.active || G.state === 'cutscene' || G.state === 'loading' || G.state === 'ending' || G.state === 'dead') return false;
    if (G.player.grabbed || G.player.dead || G.player.downT > 0) return false;
    return true;
  },
  setPerspective(p, { notify = true } = {}) {
    if (p !== 'fps' && p !== 'tps') return false;
    if (p === G.settings.perspective) return true;
    if (!this.canSwitchPerspective()) { G.ui.msg('You can\'t switch perspective right now.'); G.audio.ui('error'); return false; }
    G.settings.perspective = p; SAVE.saveSettings(); if (G.save) G.save.perspective = p;
    if (G.save) G.viewmodel.setWeapon(G.weapons.curId);
    if (notify) G.ui.perspectiveNote(p);
    G.audio.ui('switch');
    return true;
  },
  togglePerspective() { return this.setPerspective(G.settings.perspective === 'fps' ? 'tps' : 'fps'); },

  relock() { if (G.state === 'play') G.input.lock(); },

  async newGame({ difficulty, perspective, extended, subtitles, assist }) {
    G.audio.init();
    G.settings.perspective = perspective; G.settings.subtitles = subtitles; if (assist != null) { G.settings.aimAssist = assist ? Math.max(G.settings.aimAssist, SAVE.DIFF[difficulty].assist) : 0; G.settings.hints = !!assist || G.settings.hints; }
    SAVE.saveSettings();
    SAVE.newCampaign(difficulty, perspective, extended);
    G.profile.chars = [...new Set([...(G.profile.chars || []), 'nadia'])]; SAVE.saveProfile();
    await this.enterWorld('streets', 'start', null, true);
  },
  async loadData(data, { keepDeaths = false } = {}) {
    if (!data) return false;
    G.audio.init();
    const deaths = keepDeaths && G.save ? G.save.stats.deaths : null;
    G.save = JSON.parse(JSON.stringify(data));
    if (deaths != null) G.save.stats.deaths = deaths;
    // perspective is part of the campaign: restore it
    if (data.perspective) { G.settings.perspective = data.perspective; SAVE.saveSettings(); }
    await this.enterWorld(data.zone, data.spawn, data.pos, false, data.hp);
    return true;
  },
  async enterWorld(zone, spawn, pos, fresh, hp) {
    G.state = 'loading'; G.ui.closeAll(); G.ui.showHUD(true); G.ui.fade(true, 0.01);
    G.player.revive(); G.weapons.clear(); Horror.clear(); Cutscene.active = false;
    G.cam.clearOverride(); G.cam.blend = G.settings.perspective === 'fps' ? 1 : 0; G.cam.fixedBlend = 0;
    G.save.zone = zone; G.save.spawn = spawn; G.ui.timer(null); G.ui.bossBar(null);
    G.state = 'play';
    G.world.load(zone, spawn);
    if (pos) G.player.place(pos.x, pos.z, pos.yaw ?? 0);
    if (hp != null) G.player.hp = hp;
    G.weapons.equip(G.save.equipped || 'knife', true);
    applySettings();
    if (fresh) this.checkpoint();
    G.ui.updateHUD(); G.ui.fade(false, 1.2);
    if (G.state === 'play') this.relock();
    this.lastProfileSave = 0;
    return true;
  },
  async transition(zone, spawn, label) {
    if (this.busy) return; this.busy = true;
    const prev = G.state; G.state = 'loading'; G.weapons.cancel();
    G.ui.fade(true, 0.5); await wait(0.55);
    if (G.player.hidden) G.player.toggleHide();
    G.save.pos = null; G.save.zone = zone; G.save.spawn = spawn; G.save.hp = G.player.hp;
    G.weapons.clear(); Horror.clear(); G.ui.timer(null); G.ui.bossBar(null);
    G.state = 'play';
    G.world.load(zone, spawn);
    applySettings();
    G.weapons.equip(G.weapons.curId, true);
    if (G.state === 'play' || G.state === 'cutscene') { const pos = G.save.pos; G.save.pos = { x: G.player.pos.x, z: G.player.pos.z, yaw: G.player.yaw }; SAVE.checkpoint(); G.save.pos = pos; }
    G.ui.fade(false, 0.9); if (label) G.ui.roomName(label);
    this.busy = false;
  },
  // checkpoint at the current position (autosave slot)
  checkpoint() {
    if (!G.save || G.player.dead) return;
    G.save.pos = { x: G.player.pos.x, z: G.player.pos.z, yaw: G.player.yaw }; G.save.spawn = G.save.spawn || 'start';
    SAVE.checkpoint(); G.ui.saveIcon();
  },
  async restartCheckpoint() {
    const cp = G.lastCheckpoint || SAVE.readSlot('auto');
    if (!cp) { G.ui.mainMenu(); return; }
    await this.loadData(cp, { keepDeaths: true });
  },
  gameOver() {
    if (G.state === 'ending') return;
    G.state = 'dead'; G.input.unlock(); G.ui.gameOver();
  },
  objective(id) {
    if (!G.save) return; const o = G.save.objectives;
    if (id.startsWith('opt_')) { if (!o.optional.includes(id)) { o.optional.push(id); G.ui.objective(story.OBJECTIVES[id], true); } return; }
    if (o.current[0] === id) return;
    for (const c of o.current) if (!o.done.includes(c)) o.done.push(c);
    o.current = [id]; G.ui.objective(story.OBJECTIVES[id] || id);
    if (G.save.difficulty === 'easy' && G.state === 'play') this.checkpoint();
  },
  puzzle(id) {
    const f = G.save.flags; if (f['pz_' + id]) return; f['pz_' + id] = true;
    G.ui.msg('Puzzle solved.'); G.audio.ui('success');
    if (story.PUZZLES.every(p => f['pz_' + p])) this.achieve('puzzle_master');
  },
  achieve(id) {
    const P = G.profile; if (!story.ACHIEVEMENTS[id] || P.achievements[id]) return;
    P.achievements[id] = Date.now(); SAVE.saveProfile(); G.ui.achievement(story.ACHIEVEMENTS[id]);
  },
  chapterStart(n) {
    const s = G.save; s.chStarted = s.chStarted || {}; if (s.chStarted[n]) return; s.chStarted[n] = true;
    s.chapter = n; s.stats.chapterDamage = s.stats.damage;
    const C = story.CHAPTERS[n]; G.ui.chapterCard(`CHAPTER ${n} — ${C.title.toUpperCase()}`, C.sub);
    const unlock = { 2: 'hale', 3: 'sato', 4: 'ambrose', 5: 'eli' }[n];
    if (unlock) { G.profile.chars = [...new Set([...(G.profile.chars || []), 'nadia', unlock])]; SAVE.saveProfile(); }
  },
  chapterComplete(n) {
    const s = G.save; s.chDone = s.chDone || {}; if (s.chDone[n]) return; s.chDone[n] = true;
    if (s.stats.damage === s.stats.chapterDamage) this.achieve('untouchable');
    if (n === 1) this.achieve('survivor');
    G.profile.totals = G.profile.totals || {}; G.profile.totals.chapters = (G.profile.totals.chapters || 0) + 1; SAVE.saveProfile();
    G.ui.chapterDone(n, story.CHAPTERS[n].title);
  },
  readDoc(doc, show) {
    const s = G.save, D = story.DOCS[doc]; if (!D) return;
    if (!s.files.includes(doc)) {
      s.files.push(doc); s.stats.docs++;
      if (!G.profile.docs.includes(doc)) { G.profile.docs.push(doc); SAVE.saveProfile(); }
      if (D.black) { this.objective('opt_black'); G.ui.msg(`Black File recovered (${story.BLACK_FILES.filter(f => s.files.includes(f)).length}/5)`); }
      if (story.BLACK_FILES.every(f => s.files.includes(f))) this.achieve('truth_seeker');
      if (Object.keys(story.DOCS).every(k => s.files.includes(k))) this.achieve('collector');
    }
    if (show) G.ui.readDoc(doc);
  },
  async ending(kind) {
    if (G.state === 'ending') return;
    G.state = 'ending'; G.input.unlock(); G.ui.timer(null); G.ui.bossBar(null);
    const s = G.save, P = G.profile;
    P.endings = [...new Set([...(P.endings || []), kind])];
    P.cleared = [...new Set([...(P.cleared || []), s.difficulty])];
    this.achieve('escape_artist');
    if (kind === 'C') this.achieve('true_ending');
    if (kind === 'B') this.achieve('martyr');
    if (s.difficulty === 'hardcore') this.achieve('hardcore');
    s.flags['ending_' + kind] = true; SAVE.saveProfile();
    s.completed = true; SAVE.writeSlot('auto', SAVE.snapshot(false));
    G.audio.setMusic('ending');
    await G.ui.endingSequence(kind);
  },
  quitToMenu() {
    G.state = 'menu'; G.input.unlock(); Horror.clear(); Cutscene.active = false; G.weapons.clear();
    G.scene = menuScene; G.effects.reset(menuScene); G.effects.setRain(true);
    G.save = null; G.ui.timer(null); G.ui.bossBar(null); G.ui.showHUD(false); G.ui.letterbox(false); G.ui.subtitle(null); G.ui.struggle(false); G.ui.hiding(false);
    G.audio.setMusic('menu'); G.audio.setEnvironment(true, true, 0); G.audio.lowHealth = 0;
    G.ui.mainMenu();
  },
  quickHeal() {
    const order = ['bandage', 'medkit', 'spray'];
    if (G.player.hp >= G.player.maxHp) { G.ui.msg('Health is already full.'); return; }
    for (const id of order) { const i = G.inv.slots.findIndex((s, k) => k < G.inv.size && s && s.id === id); if (i >= 0) { const m = G.inv.use(i); if (m) G.ui.msg(m); return; } }
    G.ui.msg('No healing items.'); G.audio.ui('error');
  },
  pause() { if (G.state !== 'play') return; G.state = 'paused'; G.input.unlock(); G.ui.pauseMenu(); },
  resume() { G.ui.closeAll(); G.state = 'play'; G.input.lock(); },
  openInventory() { if (G.state !== 'play') return; G.state = 'inventory'; G.input.unlock(); G.ui.inventory(); },
};
G.game = game;

// ---------------------------------------------------------------- input routing
G.input.onUnlock = () => {
  // browser releases pointer lock on Esc: treat as pause
  if (G.state === 'play' && !G.ui.expectUnlock && !G.debugNoPause) game.pause();
};
renderer.domElement.addEventListener('click', () => { G.audio.init(); if (G.state === 'play') G.input.lock(); });

function handleGameInput() {
  const I = G.input;
  if (G.state === 'cutscene') {
    if (I.take('pause') || I.take('interact') || I.takeKey('Enter')) Cutscene.requestSkip();
    return;
  }
  if (G.state !== 'play') return;
  if (I.take('pause')) { game.pause(); return; }
  if (I.take('inventory')) { game.openInventory(); return; }
  if (I.take('map')) { G.state = 'paused'; G.input.unlock(); G.ui.mapScreen(true); return; }
  if (I.take('perspective')) game.togglePerspective();
  if (I.take('heal')) game.quickHeal();
  if (!G.player.dead && !G.player.grabbed && G.player.downT <= 0) {
    const hit = G.world.findInteract(); G.ui.prompt(hit ? hit.label : null);
    if (hit && I.take('interact')) {
      G.viewmodel.reach(); G.player.anim.interactT = 0.6;
      try { hit.it.fn(G.world); } catch (e) { console.error(e); }
    }
  } else G.ui.prompt(null);
}

// ---------------------------------------------------------------- loop
let last = performance.now(), acc = 0, seenT = 0, profT = 0;
function trackProgress(dt) {
  const s = G.save; if (!s) return;
  s.stats.time += dt; const P = G.profile; P.totals = P.totals || {}; P.totals.time = (P.totals.time || 0) + dt;
  seenT -= dt;
  if (seenT <= 0) {
    seenT = 0.5;
    if (s.stats.kills >= 1) game.achieve('first_blood');
    if (s.stats.headshots >= 50) game.achieve('headhunter');
    if ((s.tags || 0) >= 12) game.achieve('tags');
    // bestiary: anything seen within view
    const pp = G.player.pos;
    for (const z of G.world.zombies) { const k = z.type === 'cop' ? 'walker' : z.type; if (P.bestiary[k]) continue; if (z.pos.distanceTo(pp) < 14 && G.world.losPoint({ x: pp.x, y: 1.6, z: pp.z }, { x: z.pos.x, y: 1.4, z: z.pos.z })) { P.bestiary[k] = true; P.dirty = true; } }
    const b = G.world.boss; if (b) { const k = b.name === 'THE HOST' ? 'host' : 'butcher'; if (!P.bestiary[k]) { P.bestiary[k] = true; P.dirty = true; } }
    // explorer: every room of every zone visited
    if (!P.achievements.explorer) { let all = true; for (const [id, def] of Object.entries(ZONES)) { const v = s.zones[id]?.visited || {}; for (const k of Object.keys(def.rooms)) if (!v[k]) { all = false; break; } if (!all) break; } if (all) game.achieve('explorer'); }
    // totals
    P.totals.kills = (P.totals.kills || 0) + (s.stats.kills - (game._lk ?? s.stats.kills)); game._lk = s.stats.kills;
  }
  profT += dt; if (profT > 15 || P.dirty) { profT = 0; P.dirty = false; SAVE.saveProfile(); }
}
function update(dt) {
  G.time += dt;
  handleGameInput();
  G.player.update(dt);
  G.weapons.update(dt);
  G.world.update(dt);
  G.cam.update(dt);
  G.viewmodel.visible = G.cam.blend > 0.6 && !G.cam.override && G.state !== 'cutscene' && !G.player.dead && !G.player.hidden;
  G.viewmodel.update(dt);
  G.effects.update(dt);
  if (G.settings.reduceFlash) G.effects.flash.intensity = Math.min(G.effects.flash.intensity, 4);
  Horror.update(dt);
  G.audio.update(dt);
  trackProgress(dt);
  G.ui.frame(dt);
  const U = postMat.uniforms;
  U.damage.value = Math.max(0, U.damage.value - dt * 1.8);
  U.lowhp.value = G.settings.screenFx === false ? 0 : (G.player.hp < 30 && !G.player.dead ? 1 - G.player.hp / 30 : 0);
  U.desat.value = G.player.dead ? Math.min(1, G.player.deathT * 0.5) : U.lowhp.value * 0.4;
}
G.flashDamage = a => { if (G.settings.damageInd === false) return; postMat.uniforms.damage.value = Math.min(1, postMat.uniforms.damage.value + a * (G.settings.reduceFlash ? 0.4 : 1)); };

function loop(now) {
  requestAnimationFrame(loop);
  const lim = G.settings.fpsLimit || 0;
  let dt = (now - last) / 1000;
  if (lim && dt < 1 / lim - 0.002) return;
  last = now; dt = Math.min(dt, 0.05); G.dt = dt;
  G.input.pollPad();
  G.ui.padNav();
  const st = G.state;
  if (st === 'menu' || st === 'boot') {
    updateMenuScene(dt); G.audio.update(dt);
    renderFrame(menuScene, camera, false);
  } else if (G.world.def && G.scene !== menuScene) {
    if (G.hold) { /* test harness drives the simulation via __game.step() */ }
    else if (st === 'play' || st === 'cutscene' || st === 'dead' || st === 'loading') update(dt);
    else { G.ui.frame(0); } // paused / inventory / modal / ending: world frozen
    renderFrame(G.scene, camera, G.viewmodel.visible && (st === 'play' || st === 'paused' || st === 'inventory' || st === 'modal'));
  }
  G.input.endFrame();
}

// ---------------------------------------------------------------- boot
G.state = 'menu'; G.effects.setRain(true);
G.ui.boot();
requestAnimationFrame(loop);

// debug / automated test hook
window.__game = { G, game, SAVE, ZONES, THREE, Cutscene, Horror, buildHumanoid,
  teleport(zone, spawn) { return game.transition(zone, spawn || 'start'); },
  setLook(yaw, pitch) { G.cam.yaw = yaw; if (pitch != null) G.cam.pitch = pitch; },
  // aim the camera (crosshair) at a world point; iterates because the third-person camera orbits with yaw
  lookAt(x, y, z) {
    const P = G.player;
    for (let i = 0; i < 4; i++) {
      const o = G.cam.fps ? new THREE.Vector3(P.pos.x, P.crouching ? 1.12 : 1.62, P.pos.z) : G.camera.position;
      const dx = x - o.x, dz = z - o.z; G.cam.yaw = Math.atan2(dx, dz); G.cam.pitch = Math.atan2(y - o.y, Math.hypot(dx, dz)); P.yaw = G.cam.yaw;
      G.cam.snap(); G.cam.update(1e-4);
    }
  },
  // deterministic simulation for automated tests (no rendering in between)
  step(sec, dt = 1 / 30) {
    const n = Math.max(1, Math.round(sec / dt));
    for (let i = 0; i < n; i++) { G.input.pollPad(); const st = G.state; if (st === 'play' || st === 'cutscene' || st === 'dead' || st === 'loading') update(dt); G.input.endFrame(); }
  },
  render() { renderFrame(G.state === 'menu' ? menuScene : G.scene, camera, G.viewmodel.visible); },
};
