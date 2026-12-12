// ================= AUDIO: synthesized guns + Kavinsky-style outrun score =================
const A = { ctx: null, muted: false, intensity: 0 };
let state = 'title';
function makeIR(ctx, dur, decay, bright) {
  const sr = ctx.sampleRate,
    len = (sr * dur) | 0,
    buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len,
        n = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      lp += (n - lp) * (bright * (1 - t * 0.9) + 0.05);
      d[i] = lp * (i < 40 ? i / 40 : 1);
    }
    for (let k = 0; k < 9; k++) {
      const at = ((0.004 + k * 0.011 + Math.random() * 0.01) * sr) | 0;
      d[at] += (Math.random() < 0.5 ? -1 : 1) * (0.6 - k * 0.05);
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
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 12;
  comp.ratio.value = 5;
  comp.attack.value = 0.003;
  comp.release.value = 0.2;
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -2;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.001;
  lim.release.value = 0.08;
  comp.connect(lim);
  lim.connect(ctx.destination);
  A.master = ctx.createGain();
  A.master.gain.value = A.muted ? 0 : PREF.vol;
  A.master.connect(comp);
  A.sfx = ctx.createGain();
  A.sfx.gain.value = PREF.sfx;
  A.sfx.connect(A.master);
  A.music = ctx.createGain();
  A.music.gain.value = musicLevel();
  A.music.connect(A.master);
  // sfx reverb (large indoor atrium) + slapback
  A.rev = ctx.createConvolver();
  A.rev.buffer = makeIR(ctx, 2.8, 2.6, 0.55);
  A.revG = ctx.createGain();
  A.revG.gain.value = 0.85;
  A.rev.connect(A.revG);
  A.revG.connect(A.master);
  A.revIn = ctx.createGain();
  A.revIn.connect(A.rev);
  A.slap = ctx.createDelay(1);
  A.slap.delayTime.value = 0.13;
  const sfb = ctx.createGain();
  sfb.gain.value = 0.28;
  const slp = ctx.createBiquadFilter();
  slp.type = 'lowpass';
  slp.frequency.value = 2400;
  A.slap.connect(slp);
  slp.connect(sfb);
  sfb.connect(A.slap);
  slp.connect(A.master);
  A.slapIn = ctx.createGain();
  A.slapIn.connect(A.slap);
  const len = ctx.sampleRate * 2;
  A.noise = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = A.noise.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  // music: shared reverbs; each track gets its own buses (see makeTrackState) so levels can crossfade
  A.mrev = ctx.createConvolver();
  A.mrev.buffer = makeIR(ctx, 2.4, 3, 0.4);
  const mrg = ctx.createGain();
  mrg.gain.value = 0.7;
  A.mrev.connect(mrg);
  mrg.connect(A.music);
  A.gateRev = ctx.createConvolver();
  A.gateRev.buffer = makeIR(ctx, 0.7, 2.2, 0.7);
  A.gate = ctx.createGain();
  A.gate.gain.value = 0;
  A.gateRev.connect(A.gate);
  A.gate.connect(A.music);
  initBlasters();
  A.old = [];
  A.cur = null;
  playTrack(A.wantTrack != null ? A.wantTrack : 0, 0.8);
  setInterval(musicTick, 40);
}
function musicLevel() {
  if (state === 'intro' && !INTRO.music) return 0;
  return (state === 'paused' || state === 'over' ? 0.1 : 0.26) * PREF.music;
}
function env(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function tone(type, f0, f1, t, dur, peak, dest, attack = 0.003, cutoff = 0) {
  const ctx = A.ctx,
    o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain();
  env(g, t, attack, peak, dur);
  if (cutoff) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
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
  f.frequency.setValueAtTime(f0, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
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
// ---------- NEON EDITION v9 weapon voices: "boom, not pew". No pitch-falling laser chirps at all.
// Every report is an explosion / cannon shot built so it still reads on a PHONE speaker (which drops everything below ~200 Hz):
//   1) crack: 1-4 ms hard-clipped broadband burst
//   2) boom body: oscillator dropping ~300 -> ~80 Hz, wavefolded + saturated so its harmonics fill 200-1500 Hz
//   3) blast: dense saturated noise burst centred 150-600 Hz, 200-600 ms decay
//   4) psycho-bass: harmonics 2-5 of the sub fundamental (the ear rebuilds the missing deep fundamental on small speakers)
//   5) real sub drop (separate clean bus) for headphones / speakers
//   6) rolling low-mid thunder tail into the atrium reverb + slapback
function initBlasters() {
  if (A.bBus) return;
  const ctx = A.ctx;
  A.bShape = distCurve(2.4);
  A.bShapeHot = distCurve(5);
  A.bBoom = distCurve(1.6);
  A.bClip = distCurve(14);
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
  // glue bus: fast compressor locks crack + boom + blast into one report
  const c = ctx.createDynamicsCompressor();
  c.threshold.value = -18;
  c.knee.value = 4;
  c.ratio.value = 8;
  c.attack.value = 0.003;
  c.release.value = 0.09;
  A.bBus = ctx.createGain();
  A.bBus.connect(c);
  c.connect(A.sfx);
  // parallel crush: a squashed, clipped copy under the glue path = density and loudness right at the hit
  const pc = ctx.createDynamicsCompressor();
  pc.threshold.value = -34;
  pc.knee.value = 0;
  pc.ratio.value = 14;
  pc.attack.value = 0.001;
  pc.release.value = 0.12;
  const pcs = ctx.createWaveShaper();
  pcs.curve = distCurve(2.6);
  const pcg = ctx.createGain();
  pcg.gain.value = 0.5;
  A.bBus.connect(pc);
  pc.connect(pcs);
  pcs.connect(pcg);
  pcg.connect(A.sfx);
  // real sub bypasses the glue compressor; high-passed at ~32 Hz (no rumble below), gentle low shelf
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
  ksh.frequency.value = 100;
  ksh.gain.value = 0;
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
// 1) crack: hard-clipped broadband burst, 1-4 ms
function crack(dest, t, dur, g, lo) {
  noise(t, dur, g, 'highpass', lo || 300, 0, dest, 0.5, 14);
  noise(t, dur * 0.7, g * 0.8, 'lowpass', 2500, 0, dest, 0.5, 10);
}
// 2) boom body: triangle+square dropping f0 -> f1, driven into a wavefolder (harmonics 200-1500 Hz), then saturated and low-passed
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
    jn.stop(t + o.d * 2 + 0.05); // noisy pitch = rumble, not a tone
    const drive = ctx.createGain();
    drive.gain.setValueAtTime(o.fold || 2.2, t);
    drive.gain.exponentialRampToValueAtTime(0.6, t + o.d); // folding opens at the hit then relaxes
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
    hp.frequency.value = 160; // fundamental below this is left to the clean sub
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.g * (s ? 0.7 : 1), t + 0.0015);
    g.gain.setTargetAtTime(0.0001, t + 0.0015 + o.d * 0.15, o.d * 0.3);
    osc.connect(drive);
    drive.connect(wf);
    wf.connect(sat);
    sat.connect(lp);
    lp.connect(hp);
    hp.connect(g);
    panTo(g, (pan || 0) + (s ? 0.22 : -0.22), dest);
    osc.start(t);
    osc.stop(t + o.d * 2 + 0.05);
  }
}
// 3) explosion blast: dense saturated noise centred 150-600 Hz + a low-passed rumble body
function blast(dest, t, o, pan) {
  const ctx = A.ctx,
    d = ctx.createGain();
  panTo(d, pan || 0, dest);
  noise(t, o.d, o.g, 'bandpass', o.fc, o.fc * 0.55, d, 0.8, 4);
  noise(t, o.d * 0.8, o.g * 0.8, 'lowpass', o.fc * 1.6, o.fc * 0.4, d, 0.9, 3);
  noise(t + 0.003, o.d * 0.45, o.g * 0.55, 'bandpass', o.fc * 1.9, o.fc, d, 1.2, 5);
}
// 4) psychoacoustic bass: harmonics 2..5 of the sub fundamental, slightly saturated, so phones "hear" the missing deep note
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
    o.frequency.exponentialRampToValueAtTime(f1 * h, t + d * 0.7);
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
// 5) real sub: clean sine drop on its own bus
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
// 6) rolling low-mid thunder: low-passed noise into the atrium reverb (+ a little direct)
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
    noise(
      t + fr * span * (0.6 + 0.4 * Math.random()),
      rand(0.004, 0.014),
      g * (1 - fr * 0.6),
      'bandpass',
      rand(lo, hi),
      0,
      dest,
      1.5,
      6,
    );
  }
}
function shotBus(p, vol) {
  const ctx = A.ctx,
    bus = ctx.createGain();
  bus.gain.value = vol;
  // everything on this bus is high-passed at 150 Hz (24 dB/oct): the weight lives in 150-600 Hz where phones can play it; the deep end comes only from the clean sub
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
  sl.connect(A.slapIn); // sends after the high-pass: low-mid tail, no muddy sub in the reverb
  return bus;
}
// per-weapon cannon designs: size (boom pitch/length), blast centre, sub, tail
const BW = {
  // Ion Sidearm: tight, smaller boom
  pistol: {
    vol: 0.8,
    rev: 0.1,
    slap: 0.14,
    ck: [0.002, 0.6, 500],
    bm: { f0: 270, f1: 100, drop: 0.07, d: 0.14, g: 1.05, fold: 2.0, lp: 800 },
    bl: { fc: 300, d: 0.22, g: 1.2 },
    ps: [88, 54, 0.18, 1.0],
    sb: [88, 50, 0.16, 0.3],
    tn: { d: 0.35, g: 0.5, f0: 600, f1: 160, rev: 0.5 },
    duck: 0.55,
  },
  // Photon Rifle: fast repeated boom-boom-boom, short tails so auto-fire stays articulate
  rifle: {
    vol: 0.8,
    rev: 0.08,
    slap: 0.1,
    ck: [0.0025, 0.7, 400],
    bm: { f0: 280, f1: 95, drop: 0.08, d: 0.14, g: 1.05, fold: 2.2, lp: 1000 },
    bl: { fc: 330, d: 0.22, g: 1.15 },
    ps: [80, 48, 0.18, 0.9],
    sb: [80, 45, 0.17, 0.36],
    tn: { d: 0.3, g: 0.5, f0: 500, f1: 140, rev: 0.45 },
    duck: 0.55,
  },
  // Arc Cannon: deep crackling discharge boom
  ak: {
    vol: 0.82,
    rev: 0.12,
    slap: 0.12,
    ck: [0.003, 0.7, 350],
    bm: { f0: 250, f1: 78, drop: 0.12, d: 0.2, g: 1.05, fold: 2.8, lp: 750 },
    bl: { fc: 250, d: 0.34, g: 1.25 },
    ps: [66, 38, 0.28, 0.95],
    sb: [64, 36, 0.3, 0.55],
    tn: { d: 0.5, g: 0.6, f0: 440, f1: 110, rev: 0.6 },
    duck: 0.47,
  },
  // Scatter Laser: massive, wide, double-layer blast
  shotgun: {
    vol: 0.9,
    rev: 0.2,
    slap: 0.22,
    ck: [0.004, 0.5, 300],
    bm: { f0: 270, f1: 85, drop: 0.11, d: 0.26, g: 1.05, fold: 2.6, lp: 800 },
    bl: { fc: 320, d: 0.48, g: 1.3 },
    ps: [58, 33, 0.42, 0.95],
    sb: [56, 32, 0.5, 0.38],
    tn: { d: 1.0, g: 0.7, f0: 420, f1: 90, rev: 1.0 },
    duck: 0.42,
  },
  // Lancer: giant cannon boom, long thunder (a low rumbling charge swell replaces the old whine)
  sniper: {
    vol: 0.92,
    rev: 0.5,
    slap: 0.4,
    pre: 0.085,
    ck: [0.004, 0.9, 250],
    bm: { f0: 240, f1: 62, drop: 0.2, d: 0.4, g: 1.1, fold: 3.0, lp: 800 },
    bl: { fc: 240, d: 0.6, g: 1.35 },
    ps: [50, 26, 0.7, 1.0],
    sb: [50, 26, 1.1, 0.55],
    tn: { d: 2.2, g: 0.85, f0: 400, f1: 60, rev: 1.3 },
    duck: 0.4,
  },
};
function blaster(id) {
  if (!A.ctx || A.muted) return;
  initBlasters();
  const p = BW[id],
    ctx = A.ctx;
  const t0 = ctx.currentTime + 0.003 + Math.random() * 0.004,
    ts = t0 + (p.pre || 0),
    pv = rand(0.94, 1.06),
    cv = rand(0.9, 1.1);
  const bus = shotBus(p, p.vol * rand(0.9, 1.05));
  crack(bus, ts, p.ck[0], p.ck[1], p.ck[2] * cv);
  boom(bus, ts, p.bm, pv, 0);
  blast(bus, ts, { fc: p.bl.fc * cv, d: p.bl.d, g: p.bl.g }, 0);
  psy(bus, ts, p.ps[0], p.ps[1], p.ps[2], p.ps[3], pv);
  sub(ts, p.sb[0], p.sb[1], p.sb[2], p.sb[3], pv);
  thunder(bus, ts, p.tn);
  if (id === 'ak') {
    // electric discharge crackle riding the boom (non-tonal) + a second, deeper fold layer
    crackle(bus, ts + 0.01, 9, 0.22, 0.35, 300, 900);
    boom(
      bus,
      ts + 0.012,
      { f0: 170, f1: 55, drop: 0.16, d: 0.22, g: 0.7, fold: 3.4, lp: 650 },
      pv,
      0,
    );
  } else if (id === 'shotgun') {
    // second blast layer, panned wide, 22 ms later = double report
    boom(
      bus,
      ts + 0.022,
      { f0: 210, f1: 66, drop: 0.14, d: 0.28, g: 0.9, fold: 3.0, lp: 750 },
      pv,
      0,
    );
    blast(bus, ts + 0.018, { fc: 240 * cv, d: 0.5, g: 1.05 }, -0.6);
    blast(bus, ts + 0.026, { fc: 280 * cv, d: 0.45, g: 1.05 }, 0.6);
    crack(bus, ts + 0.022, 0.003, 0.4, 300);
  } else if (id === 'sniper') {
    noise(t0, p.pre, 0.5, 'bandpass', 160, 520, bus, 1.2, 2.5); // rising low rumble swell (non-tonal) into the shot
    boom(
      bus,
      ts + 0.015,
      { f0: 160, f1: 45, drop: 0.3, d: 0.5, g: 0.8, fold: 3.4, lp: 1000 },
      pv,
      0,
    );
    blast(bus, ts + 0.03, { fc: 200, d: 0.9, g: 0.9 }, 0);
  } else if (id === 'rifle') {
    blast(bus, ts + 0.004, { fc: 220 * cv, d: 0.12, g: 0.7 }, 0);
  } else if (id === 'pistol') {
    boom(
      bus,
      ts + 0.004,
      { f0: 330, f1: 130, drop: 0.05, d: 0.09, g: 0.55, fold: 2.4, lp: 800 },
      pv,
      0,
    );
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
  g.setValueAtTime(L * k, t + 0.15);
  g.linearRampToValueAtTime(L, t + 0.65);
}
function mech(t, f, v, hp) {
  noise(t, 0.025, v, 'bandpass', hp || 3200, 0, null, 3);
  tone('square', f, f * 0.6, t, 0.03, v * 0.35, null, 0.001, 4000);
}
const SFX = {
  ok() {
    return A.ctx && !A.muted;
  },
  shot(id) {
    blaster(id);
  },
  ui() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('sine', 1100, 1650, t, 0.05, 0.07, null, 0.002);
  },
  hover() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('triangle', 520, 780, t, 0.07, 0.09, null, 0.003, 3200);
    tone('sine', 1560, 1560, t + 0.02, 0.05, 0.03, null, 0.002);
  },
  select() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    [523.25, 784, 1046.5].forEach((f, i) =>
      tone('square', f, 0, t + i * 0.05, 0.09, 0.06, null, 0.002, 3600),
    );
    noise(t, 0.16, 0.1, 'bandpass', 1500, 4200, null, 1.4);
  },
  menuStart() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('sawtooth', 110, 880, t, 0.7, 0.1, null, 0.02, 2400);
    tone('sine', 80, 38, t, 0.6, 0.5, null, 0.004);
    noise(t, 0.9, 0.22, 'highpass', 800, 6000, null, 0.8);
    [392, 523.25, 659.25, 784].forEach((f, i) =>
      tone('square', f, 0, t + 0.1 + i * 0.07, 0.2, 0.05, null, 0.002, 3000),
    );
  },
  casing(d) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d,
      f = rand(3200, 5200);
    for (let k = 0; k < 3; k++)
      tone(
        'sine',
        f * (1 + k * 0.08),
        f * 0.96,
        t + k * (0.07 + k * 0.05),
        0.05,
        0.09 / (k + 1),
        null,
        0.001,
      );
  },
  thoomp() {
    if (!this.ok()) return;
    initBlasters();
    const ctx = A.ctx,
      t = ctx.currentTime + 0.004,
      pv = rand(0.95, 1.05),
      bus = shotBus({ rev: 0.6, slap: 0.38 }, 0.95);
    // artillery launch: heavy crack, deep folded boom, low-mid blast, harmonics + sub, rolling thunder
    crack(bus, t, 0.004, 0.9, 250);
    boom(bus, t, { f0: 230, f1: 60, drop: 0.22, d: 0.42, g: 1.1, fold: 2.8, lp: 750 }, pv, 0);
    blast(bus, t, { fc: 320, d: 0.55, g: 1.3 }, 0);
    psy(bus, t, 54, 30, 0.7, 1.0, pv);
    sub(t, 56, 28, 1.0, 0.42, pv);
    thunder(bus, t, { d: 1.6, g: 0.75, f0: 380, f1: 70, rev: 1.2 });
    noise(t + 0.03, 0.45, 0.45, 'lowpass', 600, 120, bus, 1.4, 3); // tube-launch "whump" body
    duckMusic(0.4);
  },
  explosion(dist) {
    if (!this.ok()) return;
    initBlasters();
    const t = A.ctx.currentTime + 0.01,
      vol = clamp(1.15 - dist / 100, 0.4, 1.15),
      bus = shotBus({ rev: 1.3, slap: 0.32 }, vol);
    // huge detonation: double crack, giant folded boom, wide low-mid blast, harmonics + sub, crackle debris, long thunder
    crack(bus, t, 0.004, 1.0, 200);
    crack(bus, t + 0.018, 0.003, 0.7, 300);
    boom(bus, t, { f0: 220, f1: 48, drop: 0.35, d: 0.65, g: 1.15, fold: 3.2, lp: 750 }, 1, 0);
    boom(bus, t + 0.02, { f0: 150, f1: 40, drop: 0.4, d: 0.75, g: 0.9, fold: 3.6, lp: 750 }, 1, 0);
    blast(bus, t, { fc: 320, d: 0.85, g: 1.35 }, -0.4);
    blast(bus, t + 0.012, { fc: 240, d: 1.0, g: 1.25 }, 0.4);
    psy(bus, t, 46, 24, 1.1, 1.0, 1);
    sub(t, 50, 22, 2.0, 0.5, 1);
    crackle(bus, t + 0.06, 16, 1.1, 0.25, 500, 1800);
    thunder(bus, t, { d: 2.4, g: 0.9, f0: 380, f1: 50, rev: 1.5 });
    duckMusic(0.3);
  },
  dry() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('square', 1400, 900, t, 0.02, 0.15, null, 0.001, 3500);
    noise(t, 0.015, 0.2, 'highpass', 3000);
  },
  magOut(d = 0) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    mech(t, 420, 0.28, 2500);
    noise(t + 0.04, 0.12, 0.12, 'bandpass', 900, 500, null, 2);
  },
  magIn(d = 0) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    tone('triangle', 190, 110, t, 0.06, 0.5, null, 0.002);
    noise(t, 0.03, 0.45, 'bandpass', 1500, 0, null, 2);
    mech(t + 0.05, 700, 0.18, 3500);
  },
  charge(d = 0) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    noise(t, 0.09, 0.22, 'bandpass', 1200, 2200, null, 2);
    mech(t + 0.09, 500, 0.35, 2800);
    mech(t + 0.2, 360, 0.3, 2400);
  },
  pump(d = 0) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    noise(t, 0.28, 0.22, 'highpass', 3800, 1500, null, 1);
    tone('sine', 300, 900, t + 0.05, 0.2, 0.12, null, 0.004);
  },
  bolt(d = 0, close) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    tone('sine', close ? 500 : 300, close ? 1600 : 1000, t, 0.28, 0.14, null, 0.01);
    noise(t, 0.2, 0.1, 'highpass', 5000, 0, null, 1);
  },
  shellIn(d = 0) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    tone('triangle', 900, 600, t, 0.04, 0.3, null, 0.001);
    mech(t + 0.02, 600, 0.25, 3000);
  },
  open(d = 0) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime + d;
    mech(t, 220, 0.5, 1500);
    noise(t + 0.03, 0.1, 0.2, 'bandpass', 600, 300, null, 2);
  },
  switch() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    noise(t, 0.12, 0.16, 'bandpass', 900, 1800, null, 1);
    mech(t + 0.1, 480, 0.25, 2500);
  },
  plastic(v = 1) {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('triangle', rand(500, 800), rand(180, 300), t, 0.08, 0.3 * v);
    noise(t, 0.04, 0.3 * v, 'bandpass', 2400, 0, null, 2);
    noise(t, 0.06, 0.12, 'lowpass', 600, 0, null, 1);
  },
  tick() {
    if (!this.ok()) return;
    tone('sine', 2400, 0, A.ctx.currentTime, 0.03, 0.1);
  },
  head() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('square', 2600, 1900, t, 0.045, 0.14, null, 0.001, 6000);
    tone('square', 3400, 2800, t + 0.045, 0.05, 0.1, null, 0.001, 7000);
    noise(t, 0.02, 0.2, 'highpass', 5000);
  },
  breakApart() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    noise(t, 0.02, 0.55, 'highpass', 3500);
    noise(t, 0.22, 0.4, 'bandpass', 4200, 1500, null, 1.4);
    for (let i = 0; i < 12; i++) {
      const tt = t + rand(0, 0.5);
      noise(tt, 0.025, 0.2, 'bandpass', rand(2800, 7500), 0, null, 3);
    }
    tone('sine', 150, 50, t, 0.12, 0.5, null, 0.002);
    tone('sawtooth', 1800, 200, t, 0.1, 0.18, null, 0.001, 5000);
  },
  hurt() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    tone('square', 300, 120, t, 0.12, 0.12, null, 0.002, 1800);
    noise(t, 0.16, 0.22, 'bandpass', 2400, 900, null, 1.2);
  },
  swing(v) {
    if (!this.ok()) return;
    noise(A.ctx.currentTime, 0.15, 0.18 * v, 'bandpass', 500, 1800, null, 1);
  },
  pickup() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    [880, 1320].forEach((f, i) => tone('sine', f, 0, t + i * 0.07, 0.1, 0.12, null, 0.003));
  },
  wave() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    [110, 165, 220].forEach((f) => {
      tone('sawtooth', f, 0, t, 1.6, 0.06, null, 0.1, 700);
    });
    noise(t, 1.2, 0.12, 'lowpass', 200, 60);
  },
  creak(v) {
    if (!this.ok() || v <= 0.02) return;
    const t = A.ctx.currentTime;
    tone('sawtooth', 90, 55, t, 0.45, 0.12 * v, null, 0.05, 500);
    noise(t, 0.3, 0.1 * v, 'bandpass', 500, 300, null, 4);
  },
  step() {
    if (!this.ok()) return;
    noise(A.ctx.currentTime, 0.05, 0.09, 'lowpass', 500);
  },
  clack(v) {
    if (!this.ok() || v <= 0.03) return;
    tone('triangle', rand(450, 650), 280, A.ctx.currentTime, 0.03, 0.1 * v);
  },
  over() {
    if (!this.ok()) return;
    const t = A.ctx.currentTime;
    [220, 208, 196, 165].forEach((f, i) =>
      tone('sawtooth', f, f * 0.98, t + i * 0.35, 0.5, 0.12, null, 0.02, 900),
    );
  },
};
// ---------- NEON EDITION soundtrack: six ORIGINAL darksynth / synthwave tracks (inspired by the Perturbator style:
// dark minor keys, distorted saw bass, fast 16th arps, gated-reverb snares, cyberpunk pads, sidechain pumping).
// Melodies are generated from a fixed per-track seed over original chord progressions, so every loop is the same.
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const SECTIONS = [
  ['intro', 4],
  ['build', 4],
  ['drop', 16],
  ['break', 8],
  ['build', 4],
  ['drop', 16],
];
const TOTAL_BARS = SECTIONS.reduce((a, s) => a + s[1], 0);
function sectionAt(bar) {
  let b = bar % TOTAL_BARS;
  for (const [n, l] of SECTIONS) {
    if (b < l) return { n, b, l };
    b -= l;
  }
  return { n: 'drop', b: 0, l: 1 };
}
const BASS = {
  octave: [0, 0, 12, 0, 0, 12, 0, 12, 0, 0, 12, 0, 12, 0, 7, 12],
  roll: [0, -1, 0, 0, 12, -1, 0, 0, 0, -1, 0, 0, 12, -1, 7, 0],
  offbeat: [-1, 0, 12, 0, -1, 0, 12, 0, -1, 0, 12, 0, -1, 0, 12, 7],
  gallop: [0, -1, 0, 0, 0, -1, 0, 0, 0, -1, 0, 0, 12, -1, 12, 0],
  straight: [0, 0, 0, 0, 12, 0, 0, 0, 0, 0, 0, 0, 12, 0, 10, 12],
};
const TRACKS = [
  {
    name: 'Mall After Midnight',
    bpm: 112,
    key: 54,
    keyName: 'F# minor',
    chords: [
      [0, 'm'],
      [8, 'M'],
      [10, 'M'],
      [5, 'm'],
    ],
    bass: 'roll',
    arp: [0, 1, 2, 3, 2, 1, 2, 1],
    lead: 'saw3',
    seed: 11,
    dist: 1.6,
    title: true,
  },
  {
    name: 'Display Window Uprising',
    bpm: 118,
    key: 57,
    keyName: 'A minor',
    chords: [
      [0, 'm'],
      [8, 'M'],
      [3, 'M'],
      [10, 'M'],
    ],
    bass: 'octave',
    arp: [0, 1, 2, 1, 2, 1, 0, 1],
    lead: 'saw3',
    seed: 23,
    dist: 2.5,
  },
  {
    name: 'Fluorescent Hunger',
    bpm: 126,
    key: 50,
    keyName: 'D minor',
    chords: [
      [0, 'm'],
      [5, 'm'],
      [8, 'M'],
      [7, 'M'],
    ],
    bass: 'offbeat',
    arp: [0, 2, 1, 3, 0, 2, 1, 3],
    lead: 'pulse',
    seed: 37,
    dist: 3,
  },
  {
    name: 'Anchor Store Overdrive',
    bpm: 134,
    key: 52,
    keyName: 'E minor',
    chords: [
      [0, 'm'],
      [10, 'M'],
      [8, 'M'],
      [10, 'M'],
    ],
    bass: 'gallop',
    arp: [0, 1, 2, 3, 4, 3, 2, 1],
    lead: 'dist',
    seed: 41,
    dist: 5,
  },
  {
    name: 'Mezzanine Black Ice',
    bpm: 142,
    key: 48,
    keyName: 'C minor',
    chords: [
      [0, 'm'],
      [8, 'M'],
      [5, 'm'],
      [7, 'm'],
    ],
    bass: 'straight',
    arp: [0, 2, 4, 2, 1, 3, 1, 2],
    lead: 'bell',
    seed: 59,
    dist: 4,
  },
  {
    name: 'Closing Time Protocol',
    bpm: 150,
    key: 55,
    keyName: 'G minor',
    chords: [
      [0, 'm'],
      [1, 'M'],
      [8, 'M'],
      [7, 'M'],
    ],
    bass: 'gallop',
    arp: [0, 1, 2, 1, 3, 1, 2, 1],
    lead: 'super',
    seed: 71,
    dist: 7,
    fills: true,
  },
  // boss: darker, heavier darksynth (phrygian i - bII - VI - v, overdriven rolling bass, low drone, minor-2nd stabs); starts two bars before the drop
  {
    name: 'Colossus (Final Display)',
    bpm: 108,
    key: 49,
    keyName: 'C# phrygian',
    chords: [
      [0, 'm'],
      [1, 'M'],
      [8, 'M'],
      [7, 'm'],
    ],
    bass: 'roll',
    arp: [0, 1, 2, 4, 2, 1, 3, 1],
    lead: 'dist',
    seed: 97,
    dist: 10,
    fills: true,
    boss: true,
    startBar: 6,
  },
  // v15 main-menu music: slow, warm darksynth (Bb minor, 98 BPM, bell lead over a straight bass). Index 7, never used by a level.
  {
    name: 'Neon Arcade Lobby',
    bpm: 98,
    key: 46,
    keyName: 'Bb minor',
    chords: [
      [0, 'm'],
      [8, 'M'],
      [3, 'M'],
      [10, 'M'],
    ],
    bass: 'straight',
    arp: [0, 2, 1, 3, 2, 4, 1, 3],
    lead: 'bell',
    seed: 113,
    dist: 2.2,
    title: true,
    menu: true,
  },
];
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
          row[s] = mel[0][s] >= 0 ? mel[0][s] + (ct.includes(mel[0][s] % 12) ? 0 : 0) : row[s]; // restate the hook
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
  st.out.connect(A.music);
  st.sc = ctx.createGain();
  st.sc.connect(st.out);
  st.bass = ctx.createWaveShaper();
  st.bass.curve = distCurve(tr.dist);
  const bl = ctx.createBiquadFilter();
  bl.type = 'lowpass';
  bl.frequency.value = 2600;
  const bg = ctx.createGain();
  bg.gain.value = 0.5;
  st.bass.connect(bl);
  bl.connect(bg);
  bg.connect(st.sc);
  st.lead = ctx.createWaveShaper();
  st.lead.curve = distCurve(tr.lead === 'dist' ? 4 : 1.2);
  const lg = ctx.createGain();
  lg.gain.value = tr.lead === 'dist' ? 0.55 : 0.8;
  st.lead.connect(lg);
  lg.connect(st.sc);
  st.dr = ctx.createGain();
  st.dr.connect(st.out);
  st.dly = ctx.createDelay(1);
  st.dly.delayTime.value = st.s16 * 3;
  const fb = ctx.createGain();
  fb.gain.value = 0.36;
  const dl = ctx.createGain();
  dl.gain.value = 0.45;
  st.dly.connect(fb);
  fb.connect(st.dly);
  st.dly.connect(dl);
  dl.connect(st.out);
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
    /* skip past a main-thread hitch instead of bursting late notes */ while (
      st.next <
      now + 0.35
    ) {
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
function osc(type, f, t, dur, peak, dest, atk, cut, slide) {
  const ctx = A.ctx,
    o = ctx.createOscillator();
  o.type = type;
  if (slide) {
    o.frequency.setValueAtTime(f * slide, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
  } else o.frequency.setValueAtTime(f, t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + atk);
  g.gain.setValueAtTime(Math.max(peak, 0.0002), t + Math.max(atk, dur * 0.6));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
  let n = o;
  if (cut) {
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = cut;
    o.connect(fl);
    n = fl;
  }
  n.connect(g);
  g.connect(dest);
  o.start(t);
  o.stop(t + dur + 0.12);
}
function lead(st, f, t, d, v) {
  const L = st.lead,
    k = st.tr.lead;
  if (k === 'saw3') {
    for (const c of [-14, 0, 14])
      osc('sawtooth', f * Math.pow(2, c / 1200), t, d, v / 1.6, L, 0.008, 3600);
    osc('sawtooth', f * 1.4983, t, d, v * 0.3, st.dly, 0.01, 2800);
  } else if (k === 'pulse') {
    osc('square', f, t, d, v * 0.8, L, 0.004, 3200);
    osc('square', f * 2, t, d, v * 0.35, L, 0.004, 4200);
    osc('square', f, t, d, v * 0.4, st.dly, 0.004, 2600);
  } else if (k === 'dist') {
    osc('sawtooth', f, t, d, v * 0.9, L, 0.006, 2600, 0.94);
    osc('sawtooth', f * 1.004, t, d, v * 0.7, L, 0.006, 2600, 0.94);
    osc('sawtooth', f * 0.5, t, d, v * 0.4, L, 0.006, 1800);
  } else if (k === 'bell') {
    osc('sine', f, t, d * 0.8, v * 1.4, L, 0.002);
    osc('sine', f * 2.005, t, d * 0.5, v * 0.7, L, 0.002);
    osc('triangle', f * 4, t, d * 0.25, v * 0.25, st.dly, 0.002);
    osc('sawtooth', f * 0.5, t, d, v * 0.35, L, 0.02, 1400);
  } else {
    for (const c of [-24, -11, 0, 11, 24])
      osc('sawtooth', f * Math.pow(2, c / 1200), t, d, v / 2.1, L, 0.005, 4200, c === 0 ? 0.97 : 0);
    osc('sawtooth', f * 2, t, d, v * 0.2, st.dly, 0.01, 3000);
  }
  const r = A.ctx.createGain();
  r.gain.value = 0.25;
  osc('sawtooth', f, t, d, v * 0.4, r, 0.01, 2600);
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
  const kick = drop || build || (intro && sec.b >= 2) || (tr.title && !brk);
  if (kick && (s % 4 === 0 || (tr.fills && drop && s === 14))) {
    tone('sine', 160, 42, t, 0.18, 1.05, dr, 0.002);
    noise(t, 0.01, 0.3, 'highpass', 4500, 0, dr);
    tone('square', 60, 40, t, 0.06, 0.22, dr, 0.002, 300);
    const g = sc.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.15, t);
    g.linearRampToValueAtTime(1, t + S * 3.2);
  }
  if (s === 0 && sec.b === 0 && drop) {
    noise(t, 1.8, 0.42, 'highpass', 5000, 2500, dr);
    tone('sine', 85, 28, t, 0.9, 0.8, dr);
  }
  if (drop || build || (tr.title && !intro)) {
    if (s === 4 || s === 12) {
      noise(t, 0.22, 0.55, 'bandpass', 1700, 0, dr, 0.8);
      tone('triangle', 190, 130, t, 0.1, 0.35, dr);
      noise(t, 0.14, 0.3, 'highpass', 1500, 0, dr);
      const rs = A.ctx.createGain();
      rs.gain.value = 0.75;
      noise(t, 0.16, 0.7, 'bandpass', 1800, 0, rs, 0.8);
      rs.connect(st.gateS);
      A.gate.gain.setValueAtTime(1, t);
      A.gate.gain.setValueAtTime(0, t + 0.26);
    }
    if (tr.fills && drop && sec.b % 4 === 3 && s >= 12)
      noise(t, 0.08, 0.3, 'bandpass', 1900, 0, dr, 0.8);
    if (s % 4 === 2) noise(t, 0.08, drop ? 0.15 : 0.1, 'highpass', 7500, 0, dr);
    if (drop && s % 2 === 1) noise(t, 0.025, 0.045, 'highpass', 9000, 0, dr);
  }
  if (build && sec.b === sec.l - 1 && s % 2 === 0)
    noise(t, 0.1, 0.1 + (s / 16) * 0.35, 'bandpass', 1900, 0, dr, 0.8);
  if (build && s === 0)
    noise(t, S * 16, 0.08 + sec.b * 0.03, 'highpass', 800 + sec.b * 600, 6000, st.revS, 0.7);
  const bassOn = drop || (build && sec.b >= 2) || (tr.title && !intro);
  if (bassOn) {
    const bp = BASS[tr.bass][s];
    if (bp >= 0) {
      const n = key - 24 + cr - low + bp,
        cut = 600 + I * 900 + (drop ? 900 : 0);
      saw(mtof(n), t, S * 0.9, 0.3, st.bass, cut, 11, 0.003);
      tone('square', mtof(n - 12), 0, t, S * 0.9, 0.2, sc, 0.003, 320);
    }
  }
  if (tr.boss) {
    // extra weight for the boss track only
    if (s === 0) {
      for (const dt of [-9, 9])
        saw(mtof(key - 12 + cr - low), t, S * 15.8, 0.03, st.bass, 420, dt, 0.3);
      tone('sine', mtof(key - 24 + cr - low), 0, t, S * 15, 0.18, sc, 0.05, 200);
    }
    if ((s === 0 || s === 10) && (drop || brk))
      for (const iv of [0, 1, 7])
        saw(mtof(key + cr - low + iv), t, S * 1.6, 0.03, st.lead, 1800, 8, 0.004);
    if (drop && sec.b % 2 === 1 && s >= 12)
      tone('sine', [140, 120, 100, 85][s - 12], 50, t, 0.2, 0.5, dr, 0.002);
  }
  if (s === 0)
    for (const iv of [0, third, 7, 12]) {
      const n = key + cr - low + iv;
      saw(mtof(n), t, S * 15.5, brk ? 0.034 : 0.026, sc, 900 + (brk ? 700 : 0), 14, 0.4);
      tone('sawtooth', mtof(n + 12), 0, t, S * 15, 0.012, st.revS, 0.5, 1500);
    }
  const arpOn = intro || brk || build || (drop && I > 0.1) || tr.title;
  if (arpOn) {
    const tones = [0, third, 7, 12, 12 + third],
      n = key + cr - low + tones[tr.arp[s % 8] % 5] + 12 + (s >= 8 && drop ? 12 : 0),
      v = drop ? 0.026 : 0.045;
    tone('square', mtof(n), 0, t, S * 0.7, v, sc, 0.002, 2400 + sec.b * 120);
    tone('square', mtof(n), 0, t, S * 0.7, v * 0.7, st.dly, 0.002, 2200);
  }
  if ((!tr.title && (drop || brk)) || (tr.title && (brk || (drop && sec.b >= 8)))) {
    const cell = tr.melody[ph][s];
    if (cell) {
      const lift = drop && sec.b >= 8 && !tr.title ? 12 : 0;
      lead(
        st,
        mtof(key + cell[0] + lift),
        t,
        S * cell[1] * 0.95,
        (brk ? 0.055 : 0.05) * (0.7 + 0.45 * I),
      );
    }
  }
}
