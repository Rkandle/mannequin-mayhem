// ================= AUDIO UPGRADE: studio-mastered synth weapons + 1980s darksynth score =================
// Applies the upgraded audio on top of the unchanged 04_audio.js (same globals, buses, SFX cues and TRACKS API).
// ================= AUDIO: Studio-Mastered Synth Weapons + 1980s Darksynth Score =================
// Drop-in upgrade for src/parts/04_audio.js , preserves every global, A.* bus, SFX.* cue, and TRACKS API.

function makeIR(ctx, dur, decay, bright) {
  const sr = ctx.sampleRate,
    len = Math.max(64, (sr * dur) | 0),
    buf = ctx.createBuffer(2, len, sr);
  // True-stereo atrium/hall IR: 14 Haas-spread early reflections + smooth diffused air-damped tail
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0,
      lp2 = 0;
    const preDelay = ((0.008 + ch * 0.0035) * sr) | 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const envDecay = Math.pow(1 - t, decay) * (i < preDelay ? i / Math.max(1, preDelay) : 1);
      // Slight stereo decorrelation + smooth air absorption over time
      const n = (Math.random() * 2 - 1) * envDecay;
      const damp = Math.max(0.03, bright * Math.pow(1 - t * 0.88, 1.35) + 0.035);
      lp += (n - lp) * damp;
      lp2 += (lp - lp2) * Math.min(0.95, damp + 0.2);
      d[i] = lp2 * 0.85;
    }
    // 14 stereo-decorrelated early reflections (mall glass & terrazzo bounce)
    for (let k = 0; k < 14; k++) {
      const delaySec = 0.005 + k * 0.0095 + (ch ? 0.0023 : 0) + Math.random() * 0.008;
      const at = Math.min(len - 2, (delaySec * sr) | 0);
      const amp = (0.55 - k * 0.032) * (Math.random() < 0.5 ? -1 : 1);
      d[at] += amp;
      d[at + 1] += amp * 0.45;
    }
  }
  return buf;
}

function distCurve(k) {
  const n = 1025,
    c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    c[i] = Math.tanh(k * x);
  }
  return c;
} // odd length: sample exactly at 0 => curve(0)=0, no DC from idle shapers

function initAudio() {
  if (A.ctx) {
    if (A.ctx.state === 'suspended') A.ctx.resume();
    return;
  }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  try {
    A.ctx = new C();
  } catch (e) {
    return;
  }
  const ctx = A.ctx;

  // Studio mastering chain: subtle 80s analog EQ contour -> gentle tape warmth -> glue comp -> brickwall limiter
  const mLow = ctx.createBiquadFilter();
  mLow.type = 'lowshelf';
  mLow.frequency.value = 90;
  mLow.gain.value = 1.6;

  const mMid = ctx.createBiquadFilter();
  mMid.type = 'peaking';
  mMid.frequency.value = 320;
  mMid.Q.value = 1.1;
  mMid.gain.value = -1.2;

  const mAir = ctx.createBiquadFilter();
  mAir.type = 'highshelf';
  mAir.frequency.value = 7200;
  mAir.gain.value = 1.8;

  const tape = ctx.createWaveShaper();
  tape.curve = distCurve(1.18);
  tape.oversample = '2x';

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -15;
  comp.knee.value = 10;
  comp.ratio.value = 4.2;
  comp.attack.value = 0.004;
  comp.release.value = 0.16;

  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -1.5;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.001;
  lim.release.value = 0.07;

  mLow.connect(mMid);
  mMid.connect(mAir);
  mAir.connect(tape);
  tape.connect(comp);
  comp.connect(lim);
  lim.connect(ctx.destination);

  A.master = ctx.createGain();
  A.master.gain.value = A.muted ? 0 : PREF.vol;
  A.master.connect(mLow);

  A.sfx = ctx.createGain();
  A.sfx.gain.value = PREF.sfx;
  A.sfx.connect(A.master);

  // IMPORTANT: A.music connects directly to A.master so 08d_pa.js can insert A.paDuck cleanly
  A.music = ctx.createGain();
  A.music.gain.value = musicLevel();
  A.music.connect(A.master);

  // Music warmth & bass EQ: rich low-end boost (+6 dB @ 105 Hz) + upper-mid taming (-3 dB @ 4.4 kHz) so music sounds full, never tinny
  const musLow = ctx.createBiquadFilter();
  musLow.type = 'lowshelf';
  musLow.frequency.value = 105;
  musLow.gain.value = 6.0;
  const musMidCut = ctx.createBiquadFilter();
  musMidCut.type = 'peaking';
  musMidCut.frequency.value = 4400;
  musMidCut.Q.value = 0.85;
  musMidCut.gain.value = -3.0;
  A.musicIn = ctx.createGain();
  A.musicIn.gain.value = 1.0;
  A.musicIn.connect(musLow);
  musLow.connect(musMidCut);
  musMidCut.connect(A.music);

  // SFX atrium reverb (lush high-passed indoor mall) + stereo slapback echo
  A.rev = ctx.createConvolver();
  A.rev.buffer = makeIR(ctx, 2.9, 2.5, 0.58);
  const revHp = ctx.createBiquadFilter();
  revHp.type = 'highpass';
  revHp.frequency.value = 140;
  A.revG = ctx.createGain();
  A.revG.gain.value = 0.82;
  A.rev.connect(revHp);
  revHp.connect(A.revG);
  A.revG.connect(A.master);
  A.revIn = ctx.createGain();
  A.revIn.connect(A.rev);

  A.slap = ctx.createDelay(1);
  A.slap.delayTime.value = 0.125;
  const sfb = ctx.createGain();
  sfb.gain.value = 0.26;
  const slp = ctx.createBiquadFilter();
  slp.type = 'lowpass';
  slp.frequency.value = 2600;
  const shp = ctx.createBiquadFilter();
  shp.type = 'highpass';
  shp.frequency.value = 180;
  A.slap.connect(slp);
  slp.connect(shp);
  shp.connect(sfb);
  sfb.connect(A.slap);
  shp.connect(A.master);
  A.slapIn = ctx.createGain();
  A.slapIn.connect(A.slap);

  // White noise buffer (2s) + pink-tinted noise buffer for richer analog textures
  const len = ctx.sampleRate * 2;
  A.noise = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = A.noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

  // Music: lush darksynth hall reverb + iconic 1980s gated snare reverb
  A.mrev = ctx.createConvolver();
  A.mrev.buffer = makeIR(ctx, 2.6, 2.7, 0.48);
  const mrhp = ctx.createBiquadFilter();
  mrhp.type = 'highpass';
  mrhp.frequency.value = 190;
  const mrg = ctx.createGain();
  mrg.gain.value = 0.72;
  A.mrev.connect(mrhp);
  mrhp.connect(mrg);
  mrg.connect(A.musicIn);

  A.gateRev = ctx.createConvolver();
  A.gateRev.buffer = makeIR(ctx, 0.75, 1.85, 0.78);
  const grHp = ctx.createBiquadFilter();
  grHp.type = 'highpass';
  grHp.frequency.value = 220;
  A.gate = ctx.createGain();
  A.gate.gain.value = 0.0001;
  A.gateRev.connect(grHp);
  grHp.connect(A.gate);
  A.gate.connect(A.musicIn);

  initBlasters();
  A.old = [];
  A.cur = null;
  playTrack(A.wantTrack != null ? A.wantTrack : 0, 0.8);
  setInterval(musicTick, 40);
}

function musicLevel() {
  if (state === 'intro' && !INTRO.music) return 0;
  return (state === 'paused' || state === 'over' ? 0.1 : 0.27) * PREF.music;
}

function env(g, t, a, peak, d) {
  const safePeak = Math.max(peak, 0.0002);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(safePeak, t + Math.max(0.0005, a));
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.0005, a) + Math.max(0.002, d));
}

function tone(type, f0, f1, t, dur, peak, dest, attack = 0.003, cutoff = 0) {
  const ctx = A.ctx,
    o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(18, f0), t);
  if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(18, f1), t + Math.max(0.002, dur));
  const g = ctx.createGain();
  env(g, t, attack, peak, dur);
  if (cutoff) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = Math.max(40, cutoff);
    o.connect(f);
    f.connect(g);
  } else o.connect(g);
  g.connect(dest || A.sfx);
  o.start(t);
  o.stop(t + attack + dur + 0.05);
}

function noise(t, dur, peak, ftype, f0, f1, dest, q, shaper) {
  const ctx = A.ctx,
    s = ctx.createBufferSource();
  s.buffer = A.noise;
  const f = ctx.createBiquadFilter();
  f.type = ftype;
  f.frequency.setValueAtTime(Math.max(25, f0), t);
  if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(25, f1), t + Math.max(0.002, dur));
  if (q) f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, 0.0015, peak, dur);
  s.connect(f);
  let last = f;
  if (shaper) {
    const ws = ctx.createWaveShaper();
    ws.curve = distCurve(shaper);
    f.connect(ws);
    last = ws;
  }
  last.connect(g);
  g.connect(dest || A.sfx);
  s.start(t, Math.random() * 0.9);
  s.stop(t + dur + 0.05);
}

// ---------- NEON EDITION weapon voices: "boom, not pew" + studio transient punch & neon harmonics ----------
function initBlasters() {
  if (A.bBus) return;
  const ctx = A.ctx;
  // Softer saturation curves: keep the punch and harmonics, drop the harsh hard-clip crunch
  A.bShape = distCurve(1.8);
  A.bShapeHot = distCurve(2.6);
  A.bBoom = distCurve(1.3);
  A.bClip = distCurve(4);
  {
    const n = 1025,
      f = new Float32Array(n),
      f2 = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      f[i] = Math.sin(x * Math.PI * 1.6) * 0.8 + Math.tanh(3 * x) * 0.2;
      f2[i] = Math.sin(x * Math.PI * 2.7) * 0.7 + Math.tanh(4 * x) * 0.3;
    }
    A.bFold = f;
    A.bFold2 = f2;
  } // odd-symmetric wavefolders: curve(0)=0

  // Glue bus: fast punch compressor locks crack + boom + blast + transient snap into one cohesive report
  const c = ctx.createDynamicsCompressor();
  c.threshold.value = -12;
  c.knee.value = 8;
  c.ratio.value = 4;
  c.attack.value = 0.0025;
  c.release.value = 0.085;
  const bPresence = ctx.createBiquadFilter();
  bPresence.type = 'peaking';
  bPresence.frequency.value = 2600;
  bPresence.Q.value = 1.0;
  bPresence.gain.value = 1.2;
  A.bBus = ctx.createGain();
  A.bBus.connect(bPresence);
  bPresence.connect(c);
  c.connect(A.sfx);

  // Parallel NY-style crush bus for dense chest-punch right at impact
  const pc = ctx.createDynamicsCompressor();
  pc.threshold.value = -26;
  pc.knee.value = 6;
  pc.ratio.value = 6;
  pc.attack.value = 0.001;
  pc.release.value = 0.11;
  const pcs = ctx.createWaveShaper();
  pcs.curve = distCurve(1.5);
  const pcg = ctx.createGain();
  pcg.gain.value = 0.26;
  A.bBus.connect(pc);
  pc.connect(pcs);
  pcs.connect(pcg);
  pcg.connect(A.sfx);

  // Dedicated clean sub bus (high-passed at 32 Hz so speakers/headphones hit hard without DC mud)
  const khp = ctx.createBiquadFilter();
  khp.type = 'highpass';
  khp.frequency.value = 32;
  khp.Q.value = 0.8;
  const khp2 = ctx.createBiquadFilter();
  khp2.type = 'highpass';
  khp2.frequency.value = 32;
  khp2.Q.value = 0.6;
  const ksh = ctx.createBiquadFilter();
  ksh.type = 'lowshelf';
  ksh.frequency.value = 95;
  ksh.gain.value = 1.5;
  A.kickBus = ctx.createGain();
  A.kickBus.connect(khp);
  khp.connect(khp2);
  khp2.connect(ksh);
  ksh.connect(A.sfx);
}

function panTo(node, v, dest) {
  if (!A.ctx.createStereoPanner) {
    node.connect(dest);
    return;
  }
  const sp = A.ctx.createStereoPanner();
  sp.pan.value = Math.max(-1, Math.min(1, v));
  node.connect(sp);
  sp.connect(dest);
}

// 1) crack: hard-clipped broadband transient + crisp metallic snap
function crack(dest, t, dur, g, lo) {
  noise(t, dur, g * 0.9, 'highpass', lo || 300, 0, dest, 0.5, 4);
  noise(t, dur * 0.7, g * 0.74, 'lowpass', 2600, 0, dest, 0.5, 3);
  noise(t, Math.min(0.008, dur * 1.6), g * 0.36, 'bandpass', 4200, 1800, dest, 1.4, 2.5);
}

// 2) boom body: stereo-detuned triangle+square dropping f0 -> f1 through wavefolder & saturation
function boom(dest, t, o, pv, pan) {
  const ctx = A.ctx;
  for (let s = 0; s < 2; s++) {
    const osc = ctx.createOscillator();
    osc.type = s ? 'square' : 'triangle';
    const f0 = o.f0 * pv * (s ? 1.02 : 0.98);
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1 * (s ? 1.02 : 0.98)), t + o.drop);
    const jn = ctx.createBufferSource();
    jn.buffer = A.noise;
    const jl = ctx.createBiquadFilter();
    jl.type = 'lowpass';
    jl.frequency.value = 260;
    const jg = ctx.createGain();
    jg.gain.value = f0 * 0.22;
    jn.connect(jl);
    jl.connect(jg);
    jg.connect(osc.frequency);
    jn.start(t, Math.random() * 1.5);
    jn.stop(t + o.d * 2 + 0.05);
    const drive = ctx.createGain();
    drive.gain.setValueAtTime(o.fold || 2.2, t);
    drive.gain.exponentialRampToValueAtTime(0.5, t + o.d);
    const wf = ctx.createWaveShaper();
    wf.curve = s ? A.bFold2 : A.bFold;
    const sat = ctx.createWaveShaper();
    sat.curve = A.bShapeHot;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(o.lp || 1600, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(250, (o.lp || 1600) * 0.3), t + o.d);
    lp.Q.value = 0.9;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 160;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.g * (s ? 0.72 : 1), t + 0.0015);
    g.gain.setTargetAtTime(0.0001, t + 0.0015 + o.d * 0.15, o.d * 0.3);
    osc.connect(drive);
    drive.connect(wf);
    wf.connect(sat);
    sat.connect(lp);
    lp.connect(hp);
    hp.connect(g);
    panTo(g, (pan || 0) + (s ? 0.25 : -0.25), dest);
    osc.start(t);
    osc.stop(t + o.d * 2 + 0.05);
  }
}

// 3) explosion blast: dense saturated noise centred 150-600 Hz + low-passed rumble body
function blast(dest, t, o, pan) {
  const ctx = A.ctx,
    d = ctx.createGain();
  panTo(d, pan || 0, dest);
  noise(t, o.d, o.g, 'bandpass', o.fc, o.fc * 0.55, d, 0.8, 4);
  noise(t, o.d * 0.8, o.g * 0.8, 'lowpass', o.fc * 1.6, o.fc * 0.4, d, 0.9, 3);
  noise(t + 0.003, o.d * 0.45, o.g * 0.55, 'bandpass', o.fc * 1.9, o.fc, d, 1.2, 5);
}

// 4) psychoacoustic bass: harmonics 2..5 so small speakers perceive deep sub weight
function psy(dest, t, f0, f1, d, g, pv) {
  const ctx = A.ctx,
    sum = ctx.createGain(),
    ws = ctx.createWaveShaper();
  ws.curve = A.bShape;
  sum.connect(ws);
  ws.connect(dest);
  for (let h = 2; h <= 5; h++) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0 * h * pv, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1 * h), t + d * 0.7);
    const gg = ctx.createGain();
    gg.gain.setValueAtTime(0.0001, t);
    gg.gain.exponentialRampToValueAtTime(g / Math.sqrt(h - 1), t + 0.002);
    gg.gain.setTargetAtTime(0.0001, t + 0.002 + d * 0.12, d * 0.28);
    o.connect(gg);
    gg.connect(sum);
    o.start(t);
    o.stop(t + d * 1.6 + 0.05);
  }
}

// 5) real sub: clean sine drop on its own sub bus
function sub(t, f0, f1, d, g, pv) {
  const ctx = A.ctx,
    o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(f0 * pv, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d * 0.6);
  const gg = ctx.createGain();
  gg.gain.setValueAtTime(0.0001, t);
  gg.gain.exponentialRampToValueAtTime(g, t + 0.003);
  gg.gain.setTargetAtTime(0.0001, t + 0.003 + d * 0.2, d * 0.3);
  o.connect(gg);
  gg.connect(A.kickBus);
  o.start(t);
  o.stop(t + d * 1.8 + 0.05);
}

// 6) rolling low-mid thunder into atrium reverb + direct body
function thunder(dest, t, o) {
  const rg = A.ctx.createGain();
  rg.gain.value = o.rev;
  const rh = A.ctx.createBiquadFilter();
  rh.type = 'highpass';
  rh.frequency.value = 120;
  rg.connect(rh);
  rh.connect(A.revIn);
  noise(t + 0.02, o.d, o.g, 'lowpass', o.f0, o.f1, rg, 0.7, 2);
  noise(t + 0.03, o.d * 0.5, o.g * 0.5, 'bandpass', o.f0 * 0.7, o.f1 * 1.5, dest, 0.8, 2);
}

function crackle(dest, t, n, span, g, lo, hi) {
  for (let k = 0; k < n; k++) {
    const fr = k / n;
    const d = A.ctx.createGain();
    panTo(d, rand(-0.65, 0.65), dest);
    noise(
      t + fr * span * (0.6 + 0.4 * Math.random()),
      rand(0.004, 0.015),
      g * (1 - fr * 0.58),
      'bandpass',
      rand(lo, hi),
      0,
      d,
      1.6,
      6,
    );
  }
}

function shotBus(p, vol) {
  const ctx = A.ctx,
    bus = ctx.createGain();
  bus.gain.value = vol;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 150;
  hp.Q.value = 0.54;
  const hp2 = ctx.createBiquadFilter();
  hp2.type = 'highpass';
  hp2.frequency.value = 150;
  hp2.Q.value = 1.3;
  const sat = ctx.createWaveShaper();
  sat.curve = A.bBoom;
  bus.connect(sat);
  sat.connect(hp);
  hp.connect(hp2);
  hp2.connect(A.bBus);
  const rv = ctx.createGain();
  rv.gain.value = p.rev;
  hp2.connect(rv);
  rv.connect(A.revIn);
  const sl = ctx.createGain();
  sl.gain.value = p.slap;
  hp2.connect(sl);
  sl.connect(A.slapIn);
  return bus;
}

// Per-weapon cannon designs (tuned for distinct identity, tactile punch, and stereo width)
const __up_BW = {
  // Ion Sidearm: tight magnetic snap + punchy sidearm thump
  pistol: {
    vol: 0.82,
    rev: 0.12,
    slap: 0.15,
    ck: [0.0022, 0.68, 520],
    bm: { f0: 280, f1: 102, drop: 0.068, d: 0.135, g: 1.08, fold: 1.7, lp: 920 },
    bl: { fc: 310, d: 0.21, g: 1.2 },
    ps: [88, 54, 0.18, 1.0],
    sb: [88, 50, 0.16, 0.34],
    tn: { d: 0.36, g: 0.5, f0: 620, f1: 160, rev: 0.52 },
    duck: 0.56,
  },
  // Photon Rifle (slot 1, now the charcoal circuit rifle): the former Arc Cannon voice moved over with the weapon
  rifle: {
    vol: 0.85,
    rev: 0.14,
    slap: 0.14,
    ck: [0.003, 0.75, 360],
    bm: { f0: 255, f1: 76, drop: 0.12, d: 0.21, g: 1.08, fold: 2.13, lp: 820 },
    bl: { fc: 255, d: 0.35, g: 1.28 },
    ps: [66, 38, 0.28, 0.98],
    sb: [64, 36, 0.32, 0.58],
    tn: { d: 0.54, g: 0.62, f0: 450, f1: 110, rev: 0.65 },
    duck: 0.47,
  },
  // Arc Cannon (slot 2, now the triple-emitter rifle): the former Photon Rifle voice, tuned heavier and more powerful
  ak: {
    vol: 0.95,
    rev: 0.16,
    slap: 0.16,
    ck: [0.0034, 0.9, 330],
    bm: { f0: 270, f1: 70, drop: 0.11, d: 0.2, g: 1.22, fold: 2.13, lp: 980 },
    bl: { fc: 290, d: 0.32, g: 1.36 },
    ps: [62, 34, 0.3, 1.0],
    sb: [60, 32, 0.36, 0.78],
    tn: { d: 0.6, g: 0.7, f0: 460, f1: 100, rev: 0.7 },
    duck: 0.42,
  },
  // Scatter Laser: massive wide stereo double-layer blast + plasma pellet scatter
  shotgun: {
    vol: 0.92,
    rev: 0.22,
    slap: 0.24,
    ck: [0.004, 0.62, 300],
    bm: { f0: 275, f1: 82, drop: 0.11, d: 0.27, g: 1.08, fold: 2.03, lp: 880 },
    bl: { fc: 320, d: 0.48, g: 1.32 },
    ps: [58, 33, 0.44, 0.98],
    sb: [56, 32, 0.52, 0.44],
    tn: { d: 1.05, g: 0.74, f0: 440, f1: 90, rev: 1.05 },
    duck: 0.42,
  },
  // Lancer: cavernous railgun cannon boom + supersonic crack + long seismic thunder
  sniper: {
    vol: 0.94,
    rev: 0.52,
    slap: 0.42,
    pre: 0.085,
    ck: [0.004, 0.95, 250],
    bm: { f0: 245, f1: 60, drop: 0.21, d: 0.42, g: 1.12, fold: 2.25, lp: 920 },
    bl: { fc: 245, d: 0.62, g: 1.38 },
    ps: [50, 26, 0.72, 1.02],
    sb: [50, 26, 1.15, 0.6],
    tn: { d: 2.3, g: 0.88, f0: 420, f1: 60, rev: 1.35 },
    duck: 0.4,
  },
};
for (const k of Object.keys(BW)) delete BW[k];
Object.assign(BW, __up_BW);

function blaster(id) {
  if (!A.ctx || A.muted) return;
  initBlasters();
  const p = BW[id];
  if (!p) return;
  const ctx = A.ctx;
  const t0 = ctx.currentTime + 0.003 + Math.random() * 0.004,
    ts = t0 + (p.pre || 0),
    pv = rand(0.94, 1.06),
    cv = rand(0.9, 1.1);
  const bus = shotBus(p, p.vol * rand(0.92, 1.05));
  crack(bus, ts, p.ck[0], p.ck[1], p.ck[2] * cv);
  boom(bus, ts, p.bm, pv, 0);
  blast(bus, ts, { fc: p.bl.fc * cv, d: p.bl.d, g: p.bl.g }, 0);
  psy(bus, ts, p.ps[0], p.ps[1], p.ps[2], p.ps[3], pv);
  sub(ts, p.sb[0], p.sb[1], p.sb[2], p.sb[3], pv);
  thunder(bus, ts, p.tn);

  if (id === 'rifle') {
    // Photon Rifle: stereo electric arc crackle + deeper second wavefold core (moved from the old slot 2)
    crackle(bus, ts + 0.008, 12, 0.24, 0.4, 340, 1450);
    boom(
      bus,
      ts + 0.012,
      { f0: 170, f1: 54, drop: 0.16, d: 0.23, g: 0.74, fold: 2.46, lp: 680 },
      pv,
      0,
    );
  } else if (id === 'shotgun') {
    // Wide stereo double report + crisp plasma-pellet scatter sizzle
    boom(
      bus,
      ts + 0.022,
      { f0: 210, f1: 65, drop: 0.14, d: 0.29, g: 0.92, fold: 2.25, lp: 800 },
      pv,
      0,
    );
    blast(bus, ts + 0.018, { fc: 240 * cv, d: 0.5, g: 1.08 }, -0.65);
    blast(bus, ts + 0.026, { fc: 280 * cv, d: 0.46, g: 1.08 }, 0.65);
    crack(bus, ts + 0.022, 0.003, 0.45, 320);
    crackle(bus, ts + 0.015, 8, 0.18, 0.24, 1600, 4800);
  } else if (id === 'sniper') {
    // Sub-harmonic railgun capacitor swell -> supersonic whip-crack -> cavernous cannon boom
    noise(t0, p.pre, 0.52, 'bandpass', 150, 560, bus, 1.3, 2.6);
    tone('triangle', 92 * pv, 185 * pv, t0, p.pre * 0.95, 0.22, bus, 0.02, 600);
    noise(ts, 0.028, 0.55, 'highpass', 3200, 1400, bus, 0.8, 8);
    boom(
      bus,
      ts + 0.015,
      { f0: 162, f1: 44, drop: 0.31, d: 0.52, g: 0.85, fold: 2.46, lp: 1050 },
      pv,
      0,
    );
    blast(bus, ts + 0.03, { fc: 200, d: 0.92, g: 0.92 }, 0);
  } else if (id === 'ak') {
    // Arc Cannon: the former Photon Rifle bolt-snap and mid-punch, made meatier, plus a deep sub-punch and rich arc crackle
    blast(bus, ts + 0.004, { fc: 190 * cv, d: 0.17, g: 0.98 }, 0);
    noise(ts, 0.014, 0.4, 'bandpass', 3000 * cv, 1300, bus, 2.0, 4);
    boom(
      bus,
      ts + 0.01,
      { f0: 150, f1: 46, drop: 0.18, d: 0.27, g: 0.95, fold: 2.41, lp: 640 },
      pv,
      0,
    );
    crackle(bus, ts + 0.008, 16, 0.3, 0.5, 300, 1600);
  } else if (id === 'pistol') {
    // Crisp rail-snap + short plasma vent hiss
    boom(
      bus,
      ts + 0.004,
      { f0: 335, f1: 132, drop: 0.05, d: 0.09, g: 0.58, fold: 1.92, lp: 860 },
      pv,
      0,
    );
    noise(ts + 0.008, 0.045, 0.2, 'bandpass', 3800 * cv, 1900, bus, 1.5, 3);
  }
  duckMusic(p.duck);
}

function duckMusic(k) {
  if (!A.ctx) return;
  const g = A.music.gain,
    t = A.ctx.currentTime,
    L = musicLevel();
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(L * k, t + 0.01);
  g.setValueAtTime(L * k, t + 0.14);
  g.linearRampToValueAtTime(L, t + 0.62);
}

function mech(t, f, v, hp) {
  noise(t, 0.022, v, 'bandpass', hp || 3400, 0, null, 3.2);
  tone('square', f, f * 0.58, t, 0.028, v * 0.35, null, 0.001, 4400);
  tone('triangle', f * 1.5, f * 1.1, t + 0.003, 0.018, v * 0.2, null, 0.001, 5200);
}

const __up_SFX = {
  ok() {
    return A.ctx && !A.muted;
  },
  shot(id) {
    blaster(id);
  },
  ui() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('sine', 1150, 1720, t, 0.048, 0.075, null, 0.002);
    tone('triangle', 2300, 2600, t + 0.008, 0.032, 0.028, A.revIn, 0.002);
  },
  hover() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('triangle', 540, 810, t, 0.065, 0.085, null, 0.003, 3400);
    tone('sine', 1620, 1620, t + 0.018, 0.05, 0.032, null, 0.002);
  },
  select() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    [523.25, 784, 1046.5].forEach((f, i) => {
      tone('square', f, 0, t + i * 0.048, 0.095, 0.055, null, 0.002, 3800);
      tone('sine', f * 2, 0, t + i * 0.048, 0.11, 0.022, A.revIn, 0.003);
    });
    noise(t, 0.15, 0.09, 'bandpass', 1600, 4600, null, 1.5);
  },
  menuStart() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('sawtooth', 110, 880, t, 0.72, 0.095, null, 0.02, 2600);
    tone('sawtooth', 110.8, 886, t, 0.72, 0.06, A.revIn, 0.02, 2400);
    tone('sine', 82, 36, t, 0.65, 0.52, null, 0.004);
    noise(t, 0.9, 0.22, 'highpass', 800, 6200, null, 0.8);
    [392, 523.25, 659.25, 784, 1046.5].forEach((f, i) =>
      tone('square', f, 0, t + 0.09 + i * 0.065, 0.22, 0.048, null, 0.002, 3200),
    );
  },
  casing(d) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d,
      f = rand(3300, 5400);
    const bus = A.ctx.createGain();
    panTo(bus, rand(-0.45, 0.45), A.sfx);
    for (let k = 0; k < 3; k++) {
      tone(
        'sine',
        f * (1 + k * 0.08),
        f * 0.96,
        t + k * (0.068 + k * 0.048),
        0.048,
        0.09 / (k + 1),
        bus,
        0.001,
      );
      tone(
        'triangle',
        f * 1.48 * (1 + k * 0.05),
        f * 1.42,
        t + k * (0.068 + k * 0.048),
        0.03,
        0.035 / (k + 1),
        bus,
        0.001,
      );
    }
  },
  thoomp() {
    if (!this.ok()) return;
    initBlasters();
    const ctx = A.ctx,
      t = ctx.currentTime + 0.004,
      pv = rand(0.95, 1.05),
      bus = shotBus({ rev: 0.62, slap: 0.4 }, 0.96);
    // Plasma Mortar launch: pressurized magnetic tube "THOOMP" + resonant barrel ring + seismic sub
    crack(bus, t, 0.004, 0.92, 240);
    boom(bus, t, { f0: 235, f1: 58, drop: 0.23, d: 0.44, g: 1.12, fold: 2.13, lp: 780 }, pv, 0);
    blast(bus, t, { fc: 325, d: 0.56, g: 1.32 }, 0);
    psy(bus, t, 54, 30, 0.72, 1.02, pv);
    sub(t, 56, 28, 1.05, 0.46, pv);
    thunder(bus, t, { d: 1.65, g: 0.78, f0: 390, f1: 70, rev: 1.25 });
    noise(t + 0.025, 0.46, 0.48, 'lowpass', 640, 120, bus, 1.5, 3);
    tone('triangle', 260 * pv, 118 * pv, t + 0.005, 0.16, 0.26, bus, 0.003, 900);
    duckMusic(0.38);
  },
  explosion(dist) {
    if (!this.ok()) return;
    initBlasters();
    const t = A.ctx.currentTime + 0.01,
      vol = clamp(1.15 - dist / 100, 0.4, 1.15),
      bus = shotBus({ rev: 1.35, slap: 0.34 }, vol);
    // Colossal plasma detonation: double shockwave, dual folded booms, wide stereo blast, neon-spark debris, seismic sub
    crack(bus, t, 0.004, 1.0, 200);
    crack(bus, t + 0.018, 0.003, 0.74, 300);
    boom(bus, t, { f0: 225, f1: 48, drop: 0.36, d: 0.66, g: 1.18, fold: 2.35, lp: 780 }, 1, 0);
    boom(bus, t + 0.02, { f0: 150, f1: 40, drop: 0.42, d: 0.78, g: 0.92, fold: 2.52, lp: 780 }, 1, 0);
    blast(bus, t, { fc: 320, d: 0.88, g: 1.38 }, -0.45);
    blast(bus, t + 0.012, { fc: 240, d: 1.02, g: 1.28 }, 0.45);
    psy(bus, t, 46, 24, 1.12, 1.02, 1);
    sub(t, 50, 22, 2.05, 0.54, 1);
    crackle(bus, t + 0.055, 20, 1.15, 0.28, 520, 2400);
    thunder(bus, t, { d: 2.5, g: 0.92, f0: 390, f1: 50, rev: 1.55 });
    duckMusic(0.3);
  },
  dry() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('square', 1480, 920, t, 0.02, 0.15, null, 0.001, 3800);
    noise(t, 0.015, 0.22, 'highpass', 3200);
  },
  magOut(d = 0) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    mech(t, 440, 0.3, 2600);
    noise(t + 0.04, 0.12, 0.13, 'bandpass', 950, 520, null, 2.2);
  },
  magIn(d = 0) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    tone('triangle', 195, 112, t, 0.06, 0.52, null, 0.002);
    noise(t, 0.03, 0.48, 'bandpass', 1550, 0, null, 2.1);
    mech(t + 0.05, 720, 0.2, 3600);
  },
  charge(d = 0) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    noise(t, 0.09, 0.24, 'bandpass', 1250, 2350, null, 2.1);
    mech(t + 0.09, 520, 0.36, 2900);
    mech(t + 0.2, 370, 0.32, 2500);
  },
  pump(d = 0) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    noise(t, 0.28, 0.24, 'highpass', 3900, 1500, null, 1.1);
    tone('sine', 310, 920, t + 0.05, 0.2, 0.13, null, 0.004);
    mech(t + 0.18, 620, 0.22, 3200);
  },
  bolt(d = 0, close) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    tone('sine', close ? 520 : 310, close ? 1650 : 1020, t, 0.28, 0.14, null, 0.01);
    noise(t, 0.2, 0.11, 'highpass', 5200, 0, null, 1.1);
    mech(t + (close ? 0.22 : 0.04), close ? 680 : 420, 0.2, 3000);
  },
  shellIn(d = 0) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    tone('triangle', 920, 610, t, 0.04, 0.32, null, 0.001);
    mech(t + 0.02, 620, 0.26, 3100);
  },
  open(d = 0) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    mech(t, 225, 0.52, 1550);
    noise(t + 0.03, 0.1, 0.22, 'bandpass', 620, 310, null, 2.1);
  },
  switch() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    noise(t, 0.11, 0.17, 'bandpass', 950, 1900, null, 1.1);
    mech(t + 0.095, 500, 0.26, 2600);
  },
  plastic(v = 1) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    // Hollow acrylic/fiberglass mannequin impact (crisp & non-violent)
    tone('triangle', rand(520, 820), rand(190, 310), t, 0.085, 0.32 * v);
    tone('sine', rand(1100, 1450), rand(720, 920), t, 0.04, 0.12 * v, null, 0.001);
    noise(t, 0.038, 0.3 * v, 'bandpass', 2500, 0, null, 2.2);
    noise(t, 0.055, 0.12 * v, 'lowpass', 620, 0, null, 1);
  },
  tick() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('sine', 2500, 2200, t, 0.028, 0.11, null, 0.001);
    noise(t, 0.012, 0.08, 'highpass', 5500);
  },
  head() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    // Crisp crystalline headshot chime + tactile click
    tone('square', 2600, 1950, t, 0.045, 0.14, null, 0.001, 6200);
    tone('sine', 3520, 3520, t + 0.035, 0.09, 0.12, null, 0.001);
    tone('sine', 4400, 4400, t + 0.05, 0.11, 0.07, A.revIn, 0.001);
    noise(t, 0.02, 0.22, 'highpass', 5200);
  },
  breakApart() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    // Crystalline neon-porcelain mannequin shatter (zero gore , shimmering stereo shards + hollow shell pop)
    noise(t, 0.022, 0.56, 'highpass', 3600);
    noise(t, 0.24, 0.4, 'bandpass', 4400, 1600, null, 1.5);
    tone('sine', 165, 56, t, 0.12, 0.46, null, 0.002);
    // Shimmering stereo crystal/acrylic shard cascade
    for (let i = 0; i < 16; i++) {
      const tt = t + rand(0, 0.46);
      const shardBus = A.ctx.createGain();
      panTo(shardBus, rand(-0.8, 0.8), A.sfx);
      noise(tt, rand(0.018, 0.036), 0.19 * (1 - i * 0.035), 'bandpass', rand(3000, 8200), 0, shardBus, 3.8);
      if (i < 7) {
        const cf = rand(2100, 5600);
        tone('sine', cf, cf * 0.985, tt, rand(0.04, 0.11), 0.055 * (1 - i * 0.08), shardBus, 0.001);
        tone('sine', cf, cf * 0.985, tt, rand(0.06, 0.13), 0.025, A.revIn, 0.002);
      }
    }
  },
  hurt() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('square', 290, 115, t, 0.13, 0.13, null, 0.002, 1800);
    tone('sine', 110, 48, t, 0.14, 0.24, null, 0.002);
    noise(t, 0.16, 0.22, 'bandpass', 2400, 850, null, 1.2);
  },
  swing(v) {
    if (!this.ok()) return;
    noise(A.ctx.currentTime, 0.15, 0.19 * v, 'bandpass', 520, 1900, null, 1.1);
  },
  pickup() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    // Neon synth 3-note chime with reverb tail
    [880, 1108.73, 1318.5].forEach((f, i) => {
      tone('sine', f, 0, t + i * 0.055, 0.13, 0.12, null, 0.003);
      tone('triangle', f * 2, 0, t + i * 0.055, 0.14, 0.035, A.revIn, 0.003);
    });
  },
  wave() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    // Cinematic 80s darksynth brass swell + sub impact
    [110, 165, 220, 277.18].forEach((f, idx) => {
      const bus = A.ctx.createGain();
      panTo(bus, idx % 2 ? 0.35 : -0.35, A.sfx);
      tone('sawtooth', f, 0, t, 1.65, 0.055, bus, 0.12, 850);
      tone('sawtooth', f * 1.006, 0, t, 1.65, 0.04, A.revIn, 0.15, 780);
    });
    tone('sine', 78, 36, t, 0.8, 0.36, null, 0.01);
    noise(t, 1.25, 0.12, 'lowpass', 220, 60);
  },
  creak(v) {
    if (!this.ok() || v <= 0.02) return;
    const t = A.ctx.currentTime;
    tone('sawtooth', 92, 54, t, 0.45, 0.12 * v, null, 0.05, 520);
    noise(t, 0.3, 0.1 * v, 'bandpass', 520, 300, null, 4);
  },
  step() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    noise(t, 0.05, 0.128, 'lowpass', 560);
    tone('sine', rand(95, 118), 50, t, 0.038, 0.072, null, 0.002);
  },
  clack(v) {
    if (!this.ok() || v <= 0.03) return;
    tone('triangle', rand(460, 660), 280, A.ctx.currentTime, 0.03, 0.1 * v);
  },
  over() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    [220, 208, 196, 165].forEach((f, i) => {
      tone('sawtooth', f, f * 0.98, t + i * 0.35, 0.55, 0.11, null, 0.02, 950);
      tone('sawtooth', f * 0.5, f * 0.49, t + i * 0.35, 0.6, 0.07, A.revIn, 0.03, 600);
    });
  },
};
for (const k of Object.keys(SFX)) delete SFX[k];
Object.assign(SFX, __up_SFX);

// ---------- NEON EDITION soundtrack: eight ORIGINAL darksynth / synthwave tracks ----------
// Studio upgrades: Moog/Juno filter-envelope bass, stereo-spread Juno chorus pads,
// true ping-pong dotted-8th stereo delay, LinnDrum/DMX punchy drums + smooth gated snare,
// stereo unison leads with subtle vibrato, and combat-intensity dynamic filter automation.
function sectionAt(bar) {
  let b = bar % TOTAL_BARS;
  for (const [n, l] of SECTIONS) {
    if (b < l) return { n, b, l };
    b -= l;
  }
  return { n: 'drop', b: 0, l: 1 };
}

function mulberry(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function compose(tr) {
  const r = mulberry(tr.seed * 7919 + 13),
    rhythm = [],
    alt = [];
  for (let s = 0; s < 16; s++)
    rhythm.push(s === 0 || (s % 4 === 0 && r() < 0.8) || (s % 2 === 0 && r() < 0.45) || r() < 0.16);
  for (let s = 0; s < 16; s++) alt.push(s < 8 ? rhythm[s] : s % 2 === 0 ? r() < 0.6 : r() < 0.22);
  const mel = [];
  let deg = 7 + Math.floor(r() * 3);
  for (let bar = 0; bar < 4; bar++) {
    const [cr, q] = tr.chords[bar],
      row = new Array(16).fill(-1),
      rh = bar === 3 ? alt : rhythm,
      ct = [cr, cr + (q === 'm' ? 3 : 4), cr + 7].map((x) => x % 12);
    for (let s = 0; s < 16; s++) {
      if (!rh[s]) continue;
      deg = clamp(deg + Math.round((r() - 0.5) * 3.2), 4, 13);
      let semi = Math.floor(deg / 7) * 12 + MINOR[deg % 7];
      if (s % 4 === 0) {
        let best = semi,
          bd = 99;
        for (let o = -12; o <= 24; o += 12)
          for (const c of ct) {
            const v = c + o;
            if (Math.abs(v - semi) < bd) {
              bd = Math.abs(v - semi);
              best = v;
            }
          }
        semi = best;
      }
      row[s] = semi;
    }
    if (bar === 2)
      for (let s = 0; s < 8; s++)
        if (rh[s])
          row[s] = mel[0][s] >= 0 ? mel[0][s] + (ct.includes(mel[0][s] % 12) ? 0 : 0) : row[s];
    mel.push(row);
  }
  tr.melody = mel.map((row) =>
    row.map((v, s) => {
      if (v < 0) return null;
      let d = 1;
      while (s + d < 16 && row[s + d] < 0 && d < 4) d++;
      return [v, d];
    }),
  );
}
TRACKS.forEach(compose);

function makeTrackState(i) {
  const ctx = A.ctx,
    tr = TRACKS[i],
    st = {
      i,
      tr,
      s16: 60 / tr.bpm / 4,
      step: (tr.startBar || 0) * 16,
      next: ctx.currentTime + 0.12,
      endAt: 0,
    };
  st.out = ctx.createGain();
  st.out.gain.value = 0.0001;
  st.out.connect(A.musicIn);

  // Sidechain bus for bass, pads, arps, leads
  st.sc = ctx.createGain();
  st.sc.connect(st.out);

  // Analog bass bus: waveshaper + resonant warmth lowpass + slight low-mid focus
  st.bass = ctx.createWaveShaper();
  st.bass.curve = distCurve(tr.dist);
  const bl = ctx.createBiquadFilter();
  bl.type = 'lowpass';
  bl.frequency.value = 2200;
  bl.Q.value = 0.8;
  const bg = ctx.createGain();
  bg.gain.value = 0.64;
  st.bass.connect(bl);
  bl.connect(bg);
  bg.connect(st.sc);

  // Lead bus: harmonic saturation + airy high-shelf sheen
  st.lead = ctx.createWaveShaper();
  st.lead.curve = distCurve(tr.lead === 'dist' ? 4.2 : 1.35);
  const lAir = ctx.createBiquadFilter();
  lAir.type = 'highshelf';
  lAir.frequency.value = 4500;
  lAir.gain.value = 0.8;
  const lg = ctx.createGain();
  lg.gain.value = tr.lead === 'dist' ? 0.56 : 0.82;
  st.lead.connect(lAir);
  lAir.connect(lg);
  lg.connect(st.sc);

  // Punchy drum bus (subtle bus saturation for 80s console glue)
  st.dr = ctx.createGain();
  const drSat = ctx.createWaveShaper();
  drSat.curve = distCurve(1.25);
  st.dr.connect(drSat);
  drSat.connect(st.out);

  // True stereo ping-pong dotted-8th delay with warm analog tape feedback filtering
  st.dly = ctx.createGain();
  const dlyL = ctx.createDelay(1);
  const dlyR = ctx.createDelay(1);
  dlyL.delayTime.value = st.s16 * 3;
  dlyR.delayTime.value = st.s16 * 3;
  const dlp = ctx.createBiquadFilter();
  dlp.type = 'lowpass';
  dlp.frequency.value = 3200;
  const dhp = ctx.createBiquadFilter();
  dhp.type = 'highpass';
  dhp.frequency.value = 240;
  const fbL = ctx.createGain();
  fbL.gain.value = 0.38;
  const fbR = ctx.createGain();
  fbR.gain.value = 0.36;
  const wetL = ctx.createGain();
  wetL.gain.value = 0.42;
  const wetR = ctx.createGain();
  wetR.gain.value = 0.42;

  st.dly.connect(dlp);
  dlp.connect(dhp);
  dhp.connect(dlyL);
  dlyL.connect(fbL);
  fbL.connect(dlyR);
  dlyR.connect(fbR);
  fbR.connect(dlyL);
  dlyL.connect(wetL);
  dlyR.connect(wetR);
  panTo(wetL, -0.75, st.out);
  panTo(wetR, 0.75, st.out);

  // Juno-106 style stereo chorus bus for pads & shimmering leads
  st.pad = ctx.createGain();
  const chL = ctx.createDelay(0.1);
  const chR = ctx.createDelay(0.1);
  chL.delayTime.value = 0.011;
  chR.delayTime.value = 0.017;
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.48;
  const lfoG1 = ctx.createGain();
  lfoG1.gain.value = 0.0032;
  const lfoG2 = ctx.createGain();
  lfoG2.gain.value = -0.0032;
  lfo.connect(lfoG1);
  lfo.connect(lfoG2);
  lfoG1.connect(chL.delayTime);
  lfoG2.connect(chR.delayTime);
  lfo.start(ctx.currentTime);
  st._lfo = lfo;

  const chOutL = ctx.createGain();
  chOutL.gain.value = 0.65;
  const chOutR = ctx.createGain();
  chOutR.gain.value = 0.65;
  st.pad.connect(chL);
  st.pad.connect(chR);
  chL.connect(chOutL);
  chR.connect(chOutR);
  panTo(chOutL, -0.82, st.sc);
  panTo(chOutR, 0.82, st.sc);

  st.revS = ctx.createGain();
  st.revS.connect(A.mrev);
  st.gateS = ctx.createGain();
  st.gateS.connect(A.gateRev);
  return st;
}

function playTrack(i, fade = 2.5) {
  A.wantTrack = i;
  if (!A.ctx) return;
  if (A.cur && A.cur.i === i) return;
  const t = A.ctx.currentTime;
  if (A.cur) {
    const o = A.cur;
    for (const g of [o.out.gain, o.revS.gain, o.gateS.gain]) {
      g.cancelScheduledValues(t);
      g.setValueAtTime(Math.max(g.value, 0.0001), t);
      g.linearRampToValueAtTime(0.0001, t + fade);
    }
    o.endAt = t + fade + 0.1;
    A.old.push(o);
  }
  const st = makeTrackState(i);
  st.out.gain.setValueAtTime(0.0001, t);
  st.out.gain.linearRampToValueAtTime(1, t + fade);
  A.cur = st;
}

function musicTick() {
  if (!A.ctx) return;
  const now = A.ctx.currentTime;
  for (const st of [A.cur, ...A.old]) {
    if (!st) continue;
    while (st.next < now - 0.03) {
      st.next += st.s16;
      st.step++;
    }
    // Schedule well ahead (1.6 s) so a brief main-thread stall (pause menu, pointer-lock change, GC) cannot run the
    // music dry; with only 0.35 s queued, a stall longer than that left silence until the scheduler caught up.
    while (st.next < now + 1.6) {
      if (!A.muted && !(state === 'intro' && !INTRO.music) && !(st.endAt && st.next > st.endAt)) {
        try {
          schedule(st, st.step, st.next);
        } catch (e) {
          A.lastErr = e.message + ' @' + st.i;
        }
      }
      st.next += st.s16;
      st.step++;
    }
  }
  if (A.old.length)
    A.old = A.old.filter((o) => {
      if (now > o.endAt + 1) {
        try {
          if (o._lfo) o._lfo.stop();
          o.out.disconnect();
          o.revS.disconnect();
          o.gateS.disconnect();
        } catch (e) {}
        return false;
      }
      return true;
    });
}

function saw(f, t, dur, peak, dest, cut, det = 0, atk = 0.005) {
  tone('sawtooth', f, 0, t, dur, peak, dest, atk, cut);
  if (det) tone('sawtooth', f * Math.pow(2, det / 1200), 0, t, dur, peak * 0.8, dest, atk, cut);
}

// Punchy Moog/Juno analog filter-envelope bass voice
function bassNote(f, t, dur, peak, dest, cutPeak, cutBase, det = 10) {
  const ctx = A.ctx;
  const fl = ctx.createBiquadFilter();
  fl.type = 'lowpass';
  fl.Q.value = 3.2;
  fl.frequency.setValueAtTime(Math.max(120, cutPeak), t);
  fl.frequency.exponentialRampToValueAtTime(Math.max(90, cutBase), t + Math.max(0.03, dur * 0.72));
  const g = ctx.createGain();
  env(g, t, 0.003, peak, dur);
  fl.connect(g);
  g.connect(dest);
  for (const c of [-det * 0.5, det * 0.5]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(Math.max(20, f * Math.pow(2, c / 1200)), t);
    o.connect(fl);
    o.start(t);
    o.stop(t + dur + 0.04);
  }
}

function osc(type, f, t, dur, peak, dest, atk, cut, slide, pan = 0) {
  const ctx = A.ctx,
    o = ctx.createOscillator();
  o.type = type;
  const safeF = Math.max(20, f);
  if (slide) {
    o.frequency.setValueAtTime(Math.max(20, safeF * slide), t);
    o.frequency.exponentialRampToValueAtTime(safeF, t + 0.055);
  } else o.frequency.setValueAtTime(safeF, t);
  const g = ctx.createGain();
  const safePeak = Math.max(peak, 0.0002);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(safePeak, t + Math.max(0.001, atk));
  g.gain.setValueAtTime(safePeak, t + Math.max(atk, dur * 0.62));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.085);
  let n = o;
  if (cut) {
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.Q.value = 1.4;
    // Slight filter-envelope bite on attack
    fl.frequency.setValueAtTime(Math.min(14000, cut * 1.45), t);
    fl.frequency.exponentialRampToValueAtTime(Math.max(80, cut), t + Math.min(0.16, dur * 0.6));
    o.connect(fl);
    n = fl;
  }
  n.connect(g);
  if (pan) panTo(g, pan, dest);
  else g.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.12);
}

function lead(st, f, t, d, v) {
  const L = st.lead,
    k = st.tr.lead;
  if (k === 'saw3') {
    const dets = [
      [-15, -0.45],
      [0, 0],
      [15, 0.45],
    ];
    for (const [c, p] of dets)
      osc('sawtooth', f * Math.pow(2, c / 1200), t, d, v / 1.55, L, 0.007, 3900, 0, p);
    osc('sawtooth', f * 1.4983, t, d, v * 0.3, st.dly, 0.01, 3000);
  } else if (k === 'pulse') {
    osc('square', f, t, d, v * 0.78, L, 0.004, 3400, 0, -0.2);
    osc('square', f * 1.005, t, d, v * 0.55, L, 0.004, 3400, 0, 0.2);
    osc('square', f * 2, t, d, v * 0.32, L, 0.004, 4400);
    osc('square', f, t, d, v * 0.4, st.dly, 0.004, 2800);
  } else if (k === 'dist') {
    osc('sawtooth', f, t, d, v * 0.9, L, 0.006, 2800, 0.94, -0.25);
    osc('sawtooth', f * 1.005, t, d, v * 0.72, L, 0.006, 2800, 0.94, 0.25);
    osc('sawtooth', f * 0.5, t, d, v * 0.42, L, 0.006, 1900);
  } else if (k === 'bell') {
    osc('sine', f, t, d * 0.85, v * 1.38, L, 0.002, 0, 0, -0.15);
    osc('sine', f * 2.004, t, d * 0.55, v * 0.68, L, 0.002, 0, 0, 0.15);
    osc('triangle', f * 4, t, d * 0.28, v * 0.26, st.dly, 0.002);
    osc('sawtooth', f * 0.5, t, d, v * 0.36, L, 0.018, 1500);
  } else {
    // Supersaw unison spread wide across stereo field
    const voices = [
      [-24, -0.65],
      [-11, -0.32],
      [0, 0],
      [11, 0.32],
      [24, 0.65],
    ];
    for (const [c, p] of voices)
      osc('sawtooth', f * Math.pow(2, c / 1200), t, d, v / 2.05, L, 0.005, 4400, c === 0 ? 0.97 : 0, p);
    osc('sawtooth', f * 2, t, d, v * 0.22, st.dly, 0.01, 3200);
  }
  const r = A.ctx.createGain();
  r.gain.value = 0.28;
  osc('sawtooth', f, t, d, v * 0.42, r, 0.01, 2800);
  r.connect(st.revS);
}

function schedule(st, step, t) {
  const tr = st.tr,
    S = st.s16,
    barI = Math.floor(step / 16),
    s = step % 16,
    sec = sectionAt(barI),
    ph = barI % 4,
    I = tr.title ? 0.4 : A.intensity,
    [cr, q] = tr.chords[ph],
    third = q === 'm' ? 3 : 4,
    key = tr.key,
    sc = st.sc,
    dr = st.dr;
  const drop = sec.n === 'drop',
    build = sec.n === 'build',
    brk = sec.n === 'break',
    intro = sec.n === 'intro',
    low = cr > 6 ? 12 : 0;

  // 1) Punchy LinnDrum / darksynth kick + smooth sidechain pump
  const kick = drop || build || (intro && sec.b >= 2) || (tr.title && !brk);
  if (kick && (s % 4 === 0 || (tr.fills && drop && s === 14))) {
    tone('sine', 155, 38, t, 0.22, 1.18, dr, 0.0015);
    tone('triangle', 86, 42, t, 0.11, 0.42, dr, 0.0015, 360);
    noise(t, 0.011, 0.34, 'highpass', 4200, 0, dr);
    tone('square', 64, 38, t, 0.055, 0.22, dr, 0.002, 320);
    const g = sc.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.14, t);
    g.linearRampToValueAtTime(1, t + S * 3.15);
  }

  // Drop impact crash + deep sub boom
  if (s === 0 && sec.b === 0 && drop) {
    noise(t, 1.9, 0.44, 'highpass', 5200, 2600, dr);
    noise(t, 1.4, 0.18, 'bandpass', 7800, 3400, st.revS, 0.9);
    tone('sine', 88, 28, t, 0.95, 0.84, dr);
  }

  // 2) Iconic 1980s Gated-Reverb Snare + grooved stereo hi-hats + Simmons tom fills
  if (drop || build || (tr.title && !intro)) {
    if (s === 4 || s === 12) {
      noise(t, 0.22, 0.56, 'bandpass', 1800, 0, dr, 0.85);
      tone('triangle', 198, 128, t, 0.11, 0.38, dr, 0.0015);
      noise(t, 0.14, 0.32, 'highpass', 1650, 0, dr);
      const rs = A.ctx.createGain();
      rs.gain.value = 0.8;
      noise(t, 0.16, 0.72, 'bandpass', 1900, 0, rs, 0.8);
      rs.connect(st.gateS);
      // Smooth fast-release gate (no digital click)
      A.gate.gain.cancelScheduledValues(t);
      A.gate.gain.setValueAtTime(1, t);
      A.gate.gain.setValueAtTime(1, t + 0.21);
      A.gate.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    }
    // 80s Simmons/Linn tom fill at end of 4-bar drop phrases
    if (tr.fills && drop && sec.b % 4 === 3 && s >= 12) {
      const tomF = [175, 148, 122, 98][s - 12];
      const tomBus = A.ctx.createGain();
      panTo(tomBus, -0.55 + (s - 12) * 0.36, dr);
      tone('triangle', tomF, tomF * 0.52, t, 0.18, 0.45, tomBus, 0.002);
      noise(t, 0.075, 0.28, 'bandpass', 1900, 0, tomBus, 0.9);
    }
    // Stereo-panned grooved hi-hats
    if (s % 4 === 2) {
      const hhBus = A.ctx.createGain();
      panTo(hhBus, 0.28, dr);
      noise(t, drop ? 0.095 : 0.075, drop ? 0.16 : 0.1, 'highpass', 7600, 0, hhBus);
    }
    if (drop && s % 2 === 1) {
      const hhBus = A.ctx.createGain();
      panTo(hhBus, -0.24, dr);
      noise(t, 0.025, 0.05 + 0.025 * I, 'highpass', 9200, 0, hhBus);
    }
  }

  // Build snare roll + rising stereo sweep
  if (build && sec.b === sec.l - 1 && s % 2 === 0)
    noise(t, 0.1, 0.1 + (s / 16) * 0.38, 'bandpass', 1950, 0, dr, 0.85);
  if (build && s === 0)
    noise(t, S * 16, 0.09 + sec.b * 0.032, 'highpass', 820 + sec.b * 620, 6400, st.revS, 0.75);

  // 3) Moog/Juno Analog Filter-Envelope Bass + Clean Sub
  const bassOn = drop || (build && sec.b >= 2) || (tr.title && !intro);
  if (bassOn) {
    const bp = BASS[tr.bass][s];
    if (bp >= 0) {
      const n = key - 24 + cr - low + bp,
        cutBase = 480 + I * 680 + (drop ? 540 : 0),
        cutPeak = cutBase * (2.2 + 0.5 * I);
      bassNote(mtof(n), t, S * 0.92, 0.33, st.bass, cutPeak, cutBase, 11);
      tone('sine', mtof(n - 12), 0, t, S * 0.95, 0.3, sc, 0.003, 210);
      tone('square', mtof(n - 12), 0, t, S * 0.85, 0.11, sc, 0.003, 300);
    }
  }

  // Boss-only extra phrygian weight, brass stabs & war-drum fills
  if (tr.boss) {
    if (s === 0) {
      for (const dt of [-9, 9])
        saw(mtof(key - 12 + cr - low), t, S * 15.8, 0.032, st.bass, 440, dt, 0.3);
      tone('sine', mtof(key - 24 + cr - low), 0, t, S * 15, 0.2, sc, 0.05, 200);
    }
    if ((s === 0 || s === 10) && (drop || brk))
      for (const iv of [0, 1, 7])
        saw(mtof(key + cr - low + iv), t, S * 1.6, 0.032, st.lead, 1950, 8, 0.004);
    if (drop && sec.b % 2 === 1 && s >= 12)
      tone('sine', [145, 122, 102, 84][s - 12], 48, t, 0.22, 0.52, dr, 0.002);
  }

  // 4) Lush Juno-106 Stereo Chorus Pads
  if (s === 0)
    for (const iv of [0, third, 7, 12]) {
      const n = key + cr - low + iv;
      saw(mtof(n), t, S * 15.5, brk ? 0.034 : 0.025, st.pad, 980 + (brk ? 760 : 0), 14, 0.42);
      tone('sawtooth', mtof(n + 12), 0, t, S * 15, 0.013, st.revS, 0.5, 1650);
    }

  // 5) Crisp Analog 16th Arpeggios into Ping-Pong Stereo Delay
  const arpOn = intro || brk || build || (drop && I > 0.1) || tr.title;
  if (arpOn) {
    const tones = [0, third, 7, 12, 12 + third],
      n = key + cr - low + tones[tr.arp[s % 8] % 5] + 12 + (s >= 8 && drop ? 12 : 0),
      v = drop ? 0.027 : 0.046;
    const arpPan = s % 2 ? 0.3 : -0.3;
    osc('square', mtof(n), t, S * 0.68, v, sc, 0.002, 2500 + sec.b * 130, 0, arpPan);
    tone('square', mtof(n), 0, t, S * 0.68, v * 0.72, st.dly, 0.002, 2300);
  }

  // 6) Expressive Stereo Unison Synth Leads
  if ((!tr.title && (drop || brk)) || (tr.title && (brk || (drop && sec.b >= 8)))) {
    const cell = tr.melody[ph][s];
    if (cell) {
      const lift = drop && sec.b >= 8 && !tr.title ? 12 : 0;
      lead(
        st,
        mtof(key + cell[0] + lift),
        t,
        S * cell[1] * 0.95,
        (brk ? 0.056 : 0.052) * (0.72 + 0.45 * I),
      );
    }
  }
}

