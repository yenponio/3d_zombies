// Save slots, autosave/checkpoints, settings + profile persistence (corruption-safe).
import { G } from '../globals.js';
import { DEFAULT_KEYS } from '../core/input.js';

export const DIFF = {
  easy: { label: 'EASY — Story Mode', short: 'Easy', hp: 0.7, dmg: 0.5, speed: 0.9, ammo: 1.6, heal: 1.5, boss: 0.65, view: 0.85, assist: 0.8, tapes: false,
    desc: 'For experiencing the story. Generous ammunition and healing, weaker enemies, easier bosses, stronger aim assist and an extra checkpoint after every key event.' },
  normal: { label: 'NORMAL — Survival Horror', short: 'Normal', hp: 1, dmg: 1, speed: 1, ammo: 1, heal: 1, boss: 1, view: 1, assist: 0.35, tapes: false,
    desc: 'The intended experience. Balanced ammunition, enemy health and damage. Every bullet still matters.' },
  hard: { label: 'HARD — Nightmare Survival', short: 'Hard', hp: 1.25, dmg: 1.45, speed: 1.12, ammo: 0.72, heal: 0.8, boss: 1.25, view: 1.2, assist: 0.15, tapes: false,
    desc: 'For experienced players. Less ammunition and healing, tougher and more aggressive infected that see and hear further.' },
  hardcore: { label: 'HARDCORE — Extreme Survival', short: 'Hardcore', hp: 1.45, dmg: 1.9, speed: 1.2, ammo: 0.55, heal: 0.65, boss: 1.45, view: 1.3, assist: 0, tapes: true,
    desc: 'The ultimate test. Scarce resources, brutal damage, relentless enemies. Manual saving consumes a Recorder Tape. No extra checkpoints.' },
};

export const DEFAULT_SETTINGS = {
  perspective: 'tps',
  // display
  fullscreen: false, renderScale: 1, fpsLimit: 0, brightness: 1, gamma: 1, uiScale: 1,
  // graphics
  preset: 'high', shadows: 2, texQuality: 2, aa: true, post: true, bloom: true, grain: true, effects: 2, viewDist: 1,
  // audio
  master: 0.8, music: 0.6, sfx: 0.9, ambient: 0.8, voice: 0.9, horror: 1, muteUnfocused: true, dynamicAudio: true,
  // gameplay / camera
  shake: 1, screenFx: true, damageInd: true, aimAssist: 0.35, interactAssist: false, hints: true, autoReload: false, sprintToggle: false, aimToggle: false, invertY: false,
  sens: 1, aimSens: 0.75, padSens: 1, vibration: true, fov: 70, camDist: 1, camSmooth: 0.5, cinematicCams: true, headBob: 1, motionReduce: false,
  // accessibility
  subtitles: true, subSize: 1, subBg: 0.6, speakerLabels: true, colorblind: 'off', reduceFlash: false, highContrast: false,
  keys: { ...DEFAULT_KEYS },
};

const K = { settings: 'hq_settings', profile: 'hq_profile', slot: n => `hq_slot_${n}`, auto: 'hq_auto', check: 'hq_checkpoint' };
export const SLOT_COUNT = 6;

function safeSet(key, obj) {
  const json = JSON.stringify(obj);
  try {
    const prev = localStorage.getItem(key); if (prev) localStorage.setItem(key + '_bak', prev);
    localStorage.setItem(key, json);
    // verify
    JSON.parse(localStorage.getItem(key)); return true;
  } catch (e) { console.error('save failed', e); return false; }
}
function safeGet(key) {
  for (const k of [key, key + '_bak']) { try { const s = localStorage.getItem(k); if (!s) continue; const o = JSON.parse(s); if (o && typeof o === 'object') return o; } catch (e) { /* try backup */ } }
  return null;
}

export function loadSettings() { const s = safeGet(K.settings) || {}; G.settings = { ...DEFAULT_SETTINGS, ...s, keys: { ...DEFAULT_KEYS, ...(s.keys || {}) } }; }
export function saveSettings() { safeSet(K.settings, G.settings); }
export function loadProfile() { G.profile = { achievements: {}, docs: [], endings: [], bestiary: {}, cleared: [], chars: [], ...(safeGet(K.profile) || {}) }; }
export function saveProfile() { safeSet(K.profile, G.profile); }

export function newCampaign(difficulty, perspective, extended = false) {
  const d = DIFF[difficulty];
  G.save = {
    version: 2, created: Date.now(), zone: 'streets', spawn: 'start', pos: null, chapter: 1,
    difficulty, diffMul: { hp: d.hp, dmg: d.dmg, speed: d.speed, ammo: d.ammo, heal: d.heal, boss: d.boss, view: d.view }, perspective, extended,
    hp: 100, inv: { size: 8, slots: new Array(8).fill(null) }, box: [], mags: { handgun: 0, revolver: 0, shotgun: 0, smg: 0 }, equipped: 'knife',
    files: [], flags: {}, zones: {}, objectives: { current: [], done: [], optional: [] }, tags: 0, decisions: {},
    stats: { kills: 0, shots: 0, hits: 0, headshots: 0, deaths: 0, damage: 0, time: 0, saves: 0, items: 0, docs: 0, chapterDamage: 0 },
  };
}
export function snapshot(atPlayer = true) {
  const s = JSON.parse(JSON.stringify(G.save));
  s.hp = G.player.hp; s.zone = G.world.def.id; s.perspective = G.settings.perspective;
  if (atPlayer) s.pos = { x: G.player.pos.x, z: G.player.pos.z, yaw: G.player.yaw };
  s.savedAt = Date.now(); s.zoneName = G.world.def.name; s.chapterName = G.world.def.chapter;
  return s;
}
export function writeSlot(n, data) { return safeSet(n === 'auto' ? K.auto : K.slot(n), data); }
export function readSlot(n) { return safeGet(n === 'auto' ? K.auto : K.slot(n)); }
export function deleteSlot(n) { localStorage.removeItem(K.slot(n)); localStorage.removeItem(K.slot(n) + '_bak'); }
export function allSlots() { const out = []; for (let i = 1; i <= SLOT_COUNT; i++) out.push({ n: i, data: readSlot(i) }); return out; }
export function latestSave() {
  let best = null; const a = readSlot('auto'); if (a) best = { n: 'auto', data: a };
  for (const s of allSlots()) if (s.data && (!best || s.data.savedAt > best.data.savedAt)) best = s;
  return best;
}
// checkpoint = autosave slot (zone entry, after boss, after key events)
export function checkpoint() { const s = snapshot(false); s.pos = G.save.pos; s.spawn = G.save.spawn; writeSlot('auto', s); G.lastCheckpoint = s; }
