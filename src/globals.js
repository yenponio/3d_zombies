// Shared game context, populated at boot.
export const G = {
  renderer: null, scene: null, camera: null, composer: null,
  input: null, audio: null, ui: null, world: null, player: null, cam: null,
  particles: null, decals: null, weapons: null, inv: null, story: null,
  state: 'boot',          // boot | menu | play | paused | inventory | cutscene | modal | dead | ending | loading
  time: 0, dt: 0,
  settings: null,
  save: null,             // current campaign state (see save.js)
  debug: false,
};
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const angleDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const dampAngle = (a, b, k, dt) => a + angleDiff(a, b) * (1 - Math.exp(-k * dt));
export const wait = (s) => new Promise(r => setTimeout(r, s * 1000));
