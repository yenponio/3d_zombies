// Fully procedural audio engine: synthesized SFX, 3D positional panning, occlusion, adaptive music.
import { G, rand, pick, clamp } from '../globals.js';

const SCALE = [0, 2, 3, 5, 7, 8, 10]; // natural minor
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class Audio {
  constructor() {
    this.ctx = null; this.ready = false;
    this.tension = 0; this.musicMode = 'ambient'; // ambient | safe | boss | menu | silent | ending
    this.nextNote = 0; this.seq = 0; this.loops = new Map();
    this.heartTimer = 0; this.lowHealth = 0; this.indoor = true; this.weather = 0;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = this.ctx = new AC();
    this.comp = ctx.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.master = ctx.createGain(); this.master.connect(this.comp); this.comp.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.music = ctx.createGain(); this.music.connect(this.master);
    this.amb = ctx.createGain(); this.amb.connect(this.master);
    this.voiceBus = ctx.createGain(); this.voiceBus.connect(this.master);
    this.horrorBus = ctx.createGain(); this.horrorBus.connect(this.master);
    // reverb
    this.verb = ctx.createConvolver(); this.verb.buffer = this.impulse(2.6, 2.2);
    this.verbGain = ctx.createGain(); this.verbGain.gain.value = 0.35;
    this.verb.connect(this.verbGain); this.verbGain.connect(this.master);
    // noise buffers
    const len = ctx.sampleRate * 2; this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.brown = ctx.createBuffer(1, len, ctx.sampleRate);
    const b = this.brown.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    this.distCurve = this.makeDist(30);
    this.applySettings();
    this.startAmbience();
    this.ready = true;
  }
  applySettings() {
    if (!this.ctx) return; const s = G.settings;
    this.master.gain.value = this.muted ? 0 : s.master; this.sfx.gain.value = s.sfx; this.music.gain.value = s.music * 0.8; this.amb.gain.value = (s.ambient ?? 0.8) * 0.9; this.voiceBus.gain.value = (s.voice ?? 0.9) * s.sfx; this.horrorBus.gain.value = (s.horror ?? 1);
  }
  impulse(sec, decay) {
    const ctx = this.ctx, n = ctx.sampleRate * sec, buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return buf;
  }
  makeDist(k) { const n = 512, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (3 + k) * x * 20 * Math.PI / 180 / (Math.PI + k * Math.abs(x)); } return c; }

  // ---------- routing helpers ----------
  out(pos, opts = {}) {
    // returns an input node routed to sfx (with optional 3D panning + occlusion) and reverb send
    const ctx = this.ctx; const g = ctx.createGain(); g.gain.value = opts.vol ?? 1;
    let head = g;
    if (pos) {
      const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse';
      p.refDistance = opts.ref ?? 2.5; p.rolloffFactor = opts.roll ?? 1.1; p.maxDistance = 80;
      p.positionX.value = pos.x; p.positionY.value = pos.y ?? 1.2; p.positionZ.value = pos.z;
      let occluded = false;
      if (G.world && G.cam && opts.occlude !== false && G.settings.dynamicAudio !== false) occluded = !G.world.losPoint(G.camera.position, pos);
      if (occluded) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; g.connect(f); f.connect(p); }
      else g.connect(p);
      head = p;
    }
    head.connect(opts.bus || this.busOverride || this.sfx);
    if (opts.verb !== 0) { const s = ctx.createGain(); s.gain.value = (opts.verb ?? 0.4) * (this.indoor ? 1 : 0.5); head.connect(s); s.connect(this.verb); }
    return g;
  }
  noiseSrc(brown) { const s = this.ctx.createBufferSource(); s.buffer = brown ? this.brown : this.noise; s.loop = true; s.loopStart = Math.random(); return s; }
  env(param, t, a, peak, d, end = 0.0001) {
    param.cancelScheduledValues(t); param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    param.exponentialRampToValueAtTime(Math.max(end, 0.0001), t + a + d);
  }
  burst(dest, { t = this.ctx.currentTime, dur = 0.2, a = 0.002, vol = 1, type = 'lowpass', f = 2000, f2, q = 1, brown = false }) {
    const s = this.noiseSrc(brown), flt = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    flt.type = type; flt.frequency.setValueAtTime(f, t); if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + dur); flt.Q.value = q;
    s.connect(flt); flt.connect(g); g.connect(dest); this.env(g.gain, t, a, vol, dur);
    s.start(t, Math.random()); s.stop(t + a + dur + 0.05);
  }
  tone(dest, { t = this.ctx.currentTime, type = 'sine', f = 200, f2, dur = 0.3, a = 0.005, vol = 0.5, detune = 0 }) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    o.connect(g); g.connect(dest); this.env(g.gain, t, a, vol, dur); o.start(t); o.stop(t + a + dur + 0.05); return o;
  }

  // ---------- weapons ----------
  gun(kind, pos) {
    if (!this.ready) return; const ctx = this.ctx, t = ctx.currentTime;
    const o = this.out(pos, { vol: 1, verb: 0.9, ref: 6, occlude: false });
    if (kind === 'handgun') {
      this.burst(o, { t, dur: 0.16, vol: 1.2, f: 5000, f2: 600 });
      this.tone(o, { t, type: 'sine', f: 160, f2: 45, dur: 0.14, vol: 1.2 });
      this.burst(o, { t: t + 0.01, dur: 0.35, vol: 0.25, f: 900, f2: 200, brown: true });
    } else if (kind === 'shotgun') {
      this.burst(o, { t, dur: 0.32, vol: 1.6, f: 3500, f2: 300 });
      this.tone(o, { t, type: 'sine', f: 110, f2: 30, dur: 0.3, vol: 1.6 });
      this.burst(o, { t: t + 0.02, dur: 0.7, vol: 0.5, f: 600, f2: 120, brown: true });
    } else if (kind === 'rifle') {
      this.burst(o, { t, dur: 0.11, vol: 1.1, f: 7000, f2: 900, q: 0.7 });
      this.tone(o, { t, type: 'square', f: 220, f2: 60, dur: 0.07, vol: 0.4 });
      this.tone(o, { t, type: 'sine', f: 130, f2: 50, dur: 0.1, vol: 1 });
    } else if (kind === 'empty') {
      this.burst(o, { t, dur: 0.03, vol: 0.5, type: 'highpass', f: 3000 });
    } else if (kind === 'knife') {
      this.burst(o, { t, dur: 0.18, vol: 0.4, type: 'bandpass', f: 1500, f2: 5000, q: 2, a: 0.04 });
    } else if (kind === 'throw') {
      this.burst(o, { t, dur: 0.25, vol: 0.3, type: 'bandpass', f: 400, f2: 1500, q: 1.5, a: 0.05 });
    }
  }
  reload(kind, step) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(null, { vol: 0.5, verb: 0.2 });
    const click = (dt, f, v = 0.6) => { this.burst(o, { t: t + dt, dur: 0.025, vol: v, type: 'bandpass', f, q: 4 }); this.tone(o, { t: t + dt, type: 'square', f: f / 4, dur: 0.02, vol: v * 0.2 }); };
    if (step === 'out') { click(0, 2200); click(0.05, 1500, 0.3); }
    else if (step === 'in') { click(0, 1800); click(0.03, 2600, 0.4); }
    else if (step === 'rack') { click(0, 1200, 0.8); click(0.12, 2400, 0.9); }
    else if (step === 'shell') { click(0, 1600, 0.5); this.burst(o, { t: t + 0.04, dur: 0.06, vol: 0.2, type: 'bandpass', f: 800, q: 3 }); }
  }
  impact(pos, mat) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol: 0.6, verb: 0.3 });
    if (mat === 'flesh') { this.burst(o, { t, dur: 0.12, vol: 0.9, f: 900, f2: 200, brown: true }); this.tone(o, { t, f: 90, f2: 50, dur: 0.08, vol: 0.5 }); }
    else if (mat === 'metal') { this.tone(o, { t, type: 'triangle', f: rand(1800, 2600), f2: 1400, dur: 0.25, vol: 0.25 }); this.burst(o, { t, dur: 0.05, vol: 0.4, type: 'highpass', f: 3000 }); }
    else this.burst(o, { t, dur: 0.08, vol: 0.4, type: 'bandpass', f: rand(1500, 3000), q: 1.2 });
  }
  explosion(pos) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol: 1.8, verb: 1, ref: 10, occlude: false });
    this.burst(o, { t, dur: 1.6, vol: 1.5, f: 1800, f2: 80, brown: false });
    this.tone(o, { t, f: 70, f2: 22, dur: 1.2, vol: 1.8 });
    this.burst(o, { t: t + 0.05, dur: 2.5, vol: 0.6, f: 300, f2: 60, brown: true });
  }
  glass(pos) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol: 0.7, verb: 0.6 });
    for (let i = 0; i < 12; i++) this.tone(o, { t: t + rand(0, 0.35), type: 'sine', f: rand(2500, 6500), dur: rand(0.05, 0.3), vol: 0.12 });
    this.burst(o, { t, dur: 0.4, vol: 0.6, type: 'highpass', f: 2500 });
  }

  // ---------- movement / foley ----------
  step(pos, surface = 'hard', vol = 0.3, heavy = 1) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol, verb: 0.25, occlude: false });
    if (surface === 'water') { this.burst(o, { t, dur: 0.18, vol: 0.6, type: 'bandpass', f: rand(700, 1100), f2: 300, q: 1.5, a: 0.01 }); return; }
    this.burst(o, { t, dur: 0.06 * heavy, vol: 0.8, type: 'bandpass', f: rand(600, 1000) / heavy, q: 1.2 });
    this.tone(o, { t, f: 80 / heavy, f2: 40, dur: 0.05 * heavy, vol: 0.4 * heavy });
  }
  door(pos, kind = 'open') {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol: 0.7, verb: 0.6, occlude: false });
    if (kind === 'open' || kind === 'close') {
      // creak: jittering resonant saw
      const osc = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      osc.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 8; f.frequency.value = 900;
      const base = rand(60, 110); osc.frequency.setValueAtTime(base, t);
      for (let i = 1; i < 10; i++) osc.frequency.setValueAtTime(base * rand(0.8, 1.5), t + i * 0.06);
      osc.connect(f); f.connect(g); g.connect(o); this.env(g.gain, t, 0.05, 0.25, 0.6); osc.start(t); osc.stop(t + 0.75);
      if (kind === 'close') { this.burst(o, { t: t + 0.55, dur: 0.15, vol: 0.9, f: 500, brown: true }); this.tone(o, { t: t + 0.55, f: 90, f2: 50, dur: 0.12, vol: 0.6 }); }
    } else if (kind === 'locked') {
      for (let i = 0; i < 3; i++) this.burst(o, { t: t + i * 0.09, dur: 0.05, vol: 0.6, type: 'bandpass', f: 1400, q: 3 });
    } else if (kind === 'bang') {
      this.burst(o, { t, dur: 0.25, vol: 1.2, f: 600, f2: 120, brown: true }); this.tone(o, { t, f: 70, f2: 35, dur: 0.25, vol: 1 });
    } else if (kind === 'break') {
      this.burst(o, { t, dur: 0.9, vol: 1.4, f: 2500, f2: 200 }); this.tone(o, { t, f: 60, f2: 25, dur: 0.5, vol: 1.3 });
      for (let i = 0; i < 6; i++) this.burst(o, { t: t + rand(0.05, 0.6), dur: 0.08, vol: 0.4, type: 'bandpass', f: rand(400, 1200), q: 2 });
    } else if (kind === 'unlock') {
      this.burst(o, { t, dur: 0.04, vol: 0.6, type: 'bandpass', f: 2600, q: 4 }); this.burst(o, { t: t + 0.18, dur: 0.06, vol: 0.8, type: 'bandpass', f: 1300, q: 3 });
    } else if (kind === 'metal') {
      this.tone(o, { t, type: 'sawtooth', f: 70, f2: 50, dur: 1.4, vol: 0.2 }); this.burst(o, { t, dur: 1.2, vol: 0.4, type: 'bandpass', f: 300, q: 2 });
    }
  }

  // ---------- creatures ----------
  voice(o, { t, f0 = 90, dur = 1.2, formants = [500, 1100, 2400], vol = 0.5, jitter = 0.25, rasp = 0.5, sweep = 1 }) {
    const ctx = this.ctx, osc = ctx.createOscillator(), osc2 = ctx.createOscillator(); osc.type = 'sawtooth'; osc2.type = 'square';
    osc.frequency.setValueAtTime(f0, t); osc2.frequency.setValueAtTime(f0 * 0.502, t);
    const n = Math.ceil(dur / 0.07);
    for (let i = 1; i <= n; i++) { const fv = f0 * Math.pow(sweep, i / n) * (1 + rand(-jitter, jitter)); osc.frequency.linearRampToValueAtTime(fv, t + i * 0.07); osc2.frequency.linearRampToValueAtTime(fv * 0.5, t + i * 0.07); }
    const ws = ctx.createWaveShaper(); ws.curve = this.distCurve;
    const g = ctx.createGain(); const mix = ctx.createGain(); mix.gain.value = 0.6;
    osc.connect(mix); osc2.connect(mix); mix.connect(ws);
    const ns = this.noiseSrc(); const ng = ctx.createGain(); ng.gain.value = rasp; ns.connect(ng); ng.connect(ws);
    for (const fm of formants) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 6; f.frequency.setValueAtTime(fm * rand(0.9, 1.1), t); f.frequency.linearRampToValueAtTime(fm * rand(0.7, 1.3), t + dur); ws.connect(f); f.connect(g); }
    g.connect(o);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.25); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.start(t); osc2.start(t); ns.start(t, Math.random()); osc.stop(t + dur + 0.1); osc2.stop(t + dur + 0.1); ns.stop(t + dur + 0.1);
  }
  groan(pos, pitch = 1, vol = 0.5) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol, verb: 0.4 });
    this.voice(o, { t, f0: rand(55, 85) * pitch, dur: rand(0.9, 1.9), formants: [rand(350, 600), rand(800, 1200)], vol: 0.6, jitter: 0.2, rasp: 0.8, sweep: rand(0.7, 1.1) });
  }
  scream(pos, pitch = 1, vol = 0.8) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol, verb: 0.8, ref: 5, occlude: false });
    this.voice(o, { t, f0: rand(180, 260) * pitch, dur: rand(0.9, 1.4), formants: [900, 1800, 3200], vol: 0.7, jitter: 0.35, rasp: 1.2, sweep: 0.6 });
  }
  attackGrunt(pos, pitch = 1) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol: 0.7, verb: 0.3 });
    this.voice(o, { t, f0: rand(90, 130) * pitch, dur: 0.45, formants: [600, 1300], vol: 0.8, jitter: 0.4, rasp: 1, sweep: 1.4 });
  }
  roar(pos, pitch = 1) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol: 1.4, verb: 1, ref: 8, occlude: false });
    this.voice(o, { t, f0: 45 * pitch, dur: 2.4, formants: [250, 600, 1400], vol: 1, jitter: 0.3, rasp: 1.5, sweep: 0.7 });
    this.tone(o, { t, f: 40, f2: 25, dur: 2.2, vol: 0.8, a: 0.3 });
  }
  bite(pos) { if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol: 0.9, verb: 0.2 }); this.burst(o, { t, dur: 0.2, vol: 1, f: 1500, f2: 300, brown: true }); this.burst(o, { t: t + 0.12, dur: 0.3, vol: 0.6, type: 'bandpass', f: 700, q: 2 }); }
  thud(pos, big = 1) { if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol: 0.8 * big, verb: 0.5, ref: 4 * big }); this.tone(o, { t, f: 70 / big, f2: 30, dur: 0.3 * big, vol: 1 }); this.burst(o, { t, dur: 0.2 * big, vol: 0.6, f: 500, brown: true }); }
  spit(pos) { if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol: 0.7 }); this.burst(o, { t, dur: 0.3, vol: 0.8, type: 'bandpass', f: 1200, f2: 400, q: 2 }); }
  sizzle(pos) { if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(pos, { vol: 0.4 }); this.burst(o, { t, dur: 0.8, vol: 0.6, type: 'highpass', f: 4000 }); }

  // ---------- player ----------
  hurt(intensity = 1) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(null, { vol: 0.6 * intensity, verb: 0.2 });
    this.voice(o, { t, f0: rand(200, 240), dur: 0.35, formants: [700, 1200, 2600], vol: 0.6, jitter: 0.1, rasp: 0.2, sweep: 0.8 });
  }
  heartbeat(rate = 1) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(null, { vol: 0.9, verb: 0, bus: this.sfx });
    this.tone(o, { t, f: 55, f2: 35, dur: 0.12, vol: 1 }); this.tone(o, { t: t + 0.22 / rate, f: 50, f2: 32, dur: 0.14, vol: 0.7 });
  }
  whoosh() { if (!this.ready) return; const o = this.out(null, { vol: 0.4 }); this.burst(o, { dur: 0.3, a: 0.08, vol: 0.5, type: 'bandpass', f: 300, f2: 1200, q: 1 }); }

  // ---------- UI ----------
  ui(kind) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(null, { vol: 0.35, verb: 0.15 });
    if (kind === 'move') this.tone(o, { t, type: 'triangle', f: 900, dur: 0.05, vol: 0.2 });
    else if (kind === 'select') { this.tone(o, { t, type: 'triangle', f: 660, dur: 0.08, vol: 0.3 }); this.tone(o, { t: t + 0.06, type: 'triangle', f: 990, dur: 0.12, vol: 0.25 }); }
    else if (kind === 'back') this.tone(o, { t, type: 'triangle', f: 500, f2: 300, dur: 0.12, vol: 0.3 });
    else if (kind === 'pickup') { [523, 659, 784].forEach((f, i) => this.tone(o, { t: t + i * 0.05, type: 'sine', f, dur: 0.25, vol: 0.25 })); }
    else if (kind === 'key') { [392, 523, 659, 1046].forEach((f, i) => this.tone(o, { t: t + i * 0.08, type: 'triangle', f, dur: 0.4, vol: 0.25 })); }
    else if (kind === 'error') { this.tone(o, { t, type: 'square', f: 140, dur: 0.25, vol: 0.2 }); this.tone(o, { t, type: 'square', f: 147, dur: 0.25, vol: 0.2 }); }
    else if (kind === 'beep') this.tone(o, { t, type: 'square', f: 1200, dur: 0.06, vol: 0.12 });
    else if (kind === 'success') { [784, 1046].forEach((f, i) => this.tone(o, { t: t + i * 0.1, type: 'square', f, dur: 0.15, vol: 0.12 })); }
    else if (kind === 'type') { for (let i = 0; i < 8; i++) this.burst(o, { t: t + i * rand(0.07, 0.12), dur: 0.03, vol: 0.7, type: 'bandpass', f: rand(1800, 2600), q: 3 }); this.tone(o, { t: t + 1, type: 'sine', f: 2400, dur: 0.4, vol: 0.2 }); }
    else if (kind === 'switch') { this.burst(o, { t, dur: 0.05, vol: 1, type: 'bandpass', f: 1800, q: 2 }); this.tone(o, { t, type: 'square', f: 90, dur: 0.05, vol: 0.2 }); }
    else if (kind === 'valve') { this.tone(o, { t, type: 'sawtooth', f: 55, f2: 70, dur: 0.8, vol: 0.15 }); this.burst(o, { t, dur: 0.8, vol: 0.4, type: 'bandpass', f: 600, q: 3 }); }
    else if (kind === 'power') { this.tone(o, { t, type: 'sawtooth', f: 40, f2: 120, dur: 2.5, vol: 0.2, a: 0.5 }); this.burst(o, { t, dur: 0.4, vol: 1, type: 'bandpass', f: 1000 }); }
  }
  stinger(level = 1) {
    if (!this.ready) return; const t = this.ctx.currentTime; const o = this.out(null, { vol: 0.5 * level, verb: 1, bus: this.horrorBus });
    [0, 1, 6, 11, 13].forEach(s => { const f = midi(50 + s); this.tone(o, { t, type: 'sawtooth', f, dur: 1.8, a: 0.02, vol: 0.12 }); });
    this.burst(o, { t, dur: 1.5, a: 0.01, vol: 0.6, type: 'highpass', f: 2000, f2: 6000 });
    this.tone(o, { t, f: 60, f2: 30, dur: 1.2, vol: 0.9 });
  }
  radio() { if (!this.ready) return; const o = this.out(null, { vol: 0.3, bus: this.voiceBus }); this.burst(o, { dur: 0.5, vol: 0.6, type: 'bandpass', f: 2500, q: 0.7 }); }

  // ---------- ambience ----------
  startAmbience() {
    const ctx = this.ctx;
    // wind
    const w = this.noiseSrc(true); const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 400;
    const wg = ctx.createGain(); wg.gain.value = 0.25; w.connect(wf); wf.connect(wg); wg.connect(this.amb); w.start();
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 250; lfo.connect(lg); lg.connect(wf.frequency); lfo.start();
    this.windGain = wg;
    // rain
    const r = this.noiseSrc(); const rf = ctx.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 1200;
    const rf2 = ctx.createBiquadFilter(); rf2.type = 'lowpass'; rf2.frequency.value = 8000;
    const rg = ctx.createGain(); rg.gain.value = 0; r.connect(rf); rf.connect(rf2); rf2.connect(rg); rg.connect(this.amb); r.start();
    this.rainGain = rg;
    // room tone hum
    const h = ctx.createOscillator(); h.type = 'sawtooth'; h.frequency.value = 50; const hf = ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 160;
    const hg = ctx.createGain(); hg.gain.value = 0; h.connect(hf); hf.connect(hg); hg.connect(this.amb); h.start(); this.humGain = hg;
    // music drone bed
    this.droneGain = ctx.createGain(); this.droneGain.gain.value = 0; this.droneGain.connect(this.music);
    const df = ctx.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 300; df.connect(this.droneGain);
    [38, 38.1, 45].forEach(n => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(n); o.connect(df); o.start(); });
    const dl = ctx.createOscillator(); dl.frequency.value = 0.05; const dlg = ctx.createGain(); dlg.gain.value = 180; dl.connect(dlg); dlg.connect(df.frequency); dl.start();
    // tension ostinato bus
    this.tensGain = ctx.createGain(); this.tensGain.gain.value = 0; this.tensGain.connect(this.music);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = 1; this.musicBus.connect(this.music);
    const ms = ctx.createGain(); ms.gain.value = 0.6; this.musicBus.connect(ms); ms.connect(this.verb);
  }
  setEnvironment(outdoor, rain, hum = 0.03) {
    this.indoor = !outdoor;
    if (!this.ready) return; const t = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(rain ? (outdoor ? 0.22 : 0.05) : 0, t, 1);
    this.windGain.gain.setTargetAtTime(outdoor ? 0.3 : 0.08, t, 1);
    this.humGain.gain.setTargetAtTime(outdoor ? 0 : hum, t, 1);
  }
  setMusic(mode) { this.musicMode = mode; }

  update(dt) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    // listener follows camera
    if (G.camera) {
      const L = ctx.listener, c = G.camera, p = c.position;
      const f = c.getWorldDirection(this._v || (this._v = c.position.clone()));
      if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
      else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
    }
    const mode = this.musicMode;
    this.droneGain.gain.setTargetAtTime(mode === 'ambient' ? 0.05 + this.tension * 0.03 : mode === 'boss' ? 0.06 : mode === 'menu' ? 0.05 : 0, t, 1.5);
    this.tensGain.gain.setTargetAtTime(mode === 'ambient' ? this.tension * 0.5 : 0, t, 0.8);
    // heartbeat when low
    if (this.lowHealth > 0 && G.state === 'play') {
      this.heartTimer -= dt;
      if (this.heartTimer <= 0) { const rate = 0.9 + this.lowHealth * 0.8; this.heartbeat(rate); this.heartTimer = 1.1 / rate; }
    }
    // random distant horror ambience
    if (G.state === 'play') {
      this.ambT = (this.ambT ?? 8) - dt;
      if (this.ambT <= 0) {
        this.ambT = rand(10, 26);
        const p = G.camera.position, a = rand(0, Math.PI * 2), d = rand(25, 45);
        const pos = { x: p.x + Math.cos(a) * d, y: 2, z: p.z + Math.sin(a) * d };
        const r = Math.random(); this.busOverride = this.horrorBus;
        if (r < 0.35) this.scream(pos, rand(0.8, 1.2), 0.35);
        else if (r < 0.6) this.groan(pos, rand(0.7, 1), 0.5);
        else if (r < 0.8) this.door(pos, 'bang');
        else this.door(pos, 'metal');
        this.busOverride = null;
      }
    }
    // music sequencer (lookahead)
    while (this.nextNote < t + 0.15) {
      if (this.nextNote < t - 0.5) this.nextNote = t;
      this.schedule(this.nextNote, mode);
      const bpm = mode === 'boss' ? 150 : mode === 'safe' ? 72 : 60;
      this.nextNote += 60 / bpm / 2; this.seq++;
    }
  }
  pianoNote(f, t, vol = 0.12, dur = 2.5, bus = this.musicBus) {
    [1, 2, 3].forEach((h, i) => this.tone(bus, { t, type: i ? 'sine' : 'triangle', f: f * h, dur: dur / h, a: 0.005, vol: vol / (h * h) }));
  }
  schedule(t, mode) {
    const s = this.seq;
    if (mode === 'ambient' || mode === 'menu') {
      if (s % 8 === 0 && Math.random() < (mode === 'menu' ? 0.7 : 0.35)) {
        const n = 57 + SCALE[Math.floor(Math.random() * 7)] + (Math.random() < 0.3 ? 12 : 0) - (Math.random() < 0.3 ? 12 : 0);
        this.pianoNote(midi(n), t, 0.07);
        if (Math.random() < 0.3) this.pianoNote(midi(n + 1), t + 0.02, 0.03); // dissonant cluster
      }
      if (this.tension > 0.05 && s % 2 === 0) { // pulsing low strings
        const n = [38, 38, 41, 38, 37, 38, 41, 44][(s / 2) % 8];
        this.tone(this.tensGain, { t, type: 'sawtooth', f: midi(n), dur: 0.25, a: 0.02, vol: 0.25 });
        this.tone(this.tensGain, { t, type: 'sawtooth', f: midi(n + 12), dur: 0.2, a: 0.02, vol: 0.1, detune: 8 });
        if (s % 8 === 0) this.burst(this.tensGain, { t, dur: 0.15, vol: 0.5, f: 200, brown: true });
      }
    } else if (mode === 'safe') {
      // gentle original arpeggio in A minor: Am - F - C - Em
      const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 52, 55, 60], [52, 55, 59, 64]];
      const ch = chords[Math.floor(s / 8) % 4]; const pat = [0, 1, 2, 3, 2, 1, 2, 3];
      this.pianoNote(midi(ch[pat[s % 8]] + 12), t, 0.05, 2.2);
      if (s % 8 === 0) this.pianoNote(midi(ch[0] - 12), t, 0.06, 4);
    } else if (mode === 'boss') {
      const b = s % 16;
      if (b % 4 === 0) { this.tone(this.musicBus, { t, f: 90, f2: 40, dur: 0.18, vol: 0.5 }); this.burst(this.musicBus, { t, dur: 0.1, vol: 0.3, f: 300, brown: true }); }
      if (b % 8 === 4) this.burst(this.musicBus, { t, dur: 0.15, vol: 0.25, type: 'highpass', f: 1500 });
      const bass = [33, 33, 36, 33, 34, 33, 39, 38][Math.floor(s / 2) % 8];
      this.tone(this.musicBus, { t, type: 'sawtooth', f: midi(bass), dur: 0.12, vol: 0.12 });
      if (b === 0) [0, 1, 6].forEach(i => this.tone(this.musicBus, { t, type: 'sawtooth', f: midi(57 + i), dur: 1.2, a: 0.05, vol: 0.04 }));
      if (b % 2 === 1) this.burst(this.musicBus, { t, dur: 0.03, vol: 0.12, type: 'highpass', f: 7000 });
    } else if (mode === 'ending') {
      const chords = [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 56]];
      const ch = chords[Math.floor(s / 8) % 4];
      if (s % 8 === 0) ch.forEach((n, i) => this.pianoNote(midi(n + 12), t + i * 0.12, 0.05, 4));
      if (s % 4 === 2) this.pianoNote(midi(ch[3] + 24), t, 0.03, 2);
    }
  }
}
