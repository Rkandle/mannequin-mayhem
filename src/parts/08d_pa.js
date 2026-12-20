// ================= MALL PA ANNOUNCER (gameplay) =================
// The garbled ceiling-speaker "announcer" from the intro, now heard during play: a chime, then unintelligible formant-vowel speech with sibilant noise through a
// band-limited PA bus (HP 420 / LP 3400), a short slap echo + reverb send, and a click-off. Each announcement is built from a seeded random script (syllables, pitch,
// speaking rate, chime, voice colour) so no two sound alike. Routed through the SFX bus (so SFX volume and mute apply), ducks the music bus by ~3.5 dB while it plays
// (a separate gain node on the way to the master, so the music itself is untouched), and is stopped on pause / results / game over / intro.
// Triggers: ~3-5 s after each level starts; 40% of wave clears; the boss warning; calm stretches every 60-120 s. >= 25 s between announcements; never overlapping.
// The synthesis below is a copy of the intro's (08b_intro.js introAudioBuild) so the intro keeps sounding exactly as before.
var PA = null; // set below
var CPX = null; // Colossus PA state, set at the end of this file (var: the first game frame runs before this file's top level, see 08_game.js)
const PA_FM = { a: [800, 1200], e: [520, 1850], i: [310, 2250], o: [500, 900], u: [330, 850] };
const PA_CHIMES = [
  [783.99, 659.25, 523.25],
  [523.25, 659.25, 783.99],
  [659.25, 783.99, 523.25],
  [783.99, 587.33],
  [659.25, 523.25, 659.25],
  [880, 659.25, 523.25],
];
const PA_KIND = {
  level: { n: [13, 21], f0: [100, 130] },
  wave: { n: [8, 13], f0: [100, 135] },
  calm: { n: [9, 17], f0: [96, 135] },
  boss: { n: [7, 9], f0: [88, 104] },
};
const PA_DUCK_DB = -3.5;
function paRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// pure: the whole announcement as data (seed -> chime, voice pitch / colour, speaking rate, syllables with sibilants, phrase pauses, total length)
function paScript(seed, kind, nOverride) {
  const r = paRng(seed),
    K = PA_KIND[kind] || PA_KIND.level;
  const chime = r() < 0.35 ? PA_CHIMES[0] : PA_CHIMES[Math.floor(r() * PA_CHIMES.length)];
  const f0 = K.f0[0] + r() * (K.f0[1] - K.f0[0]),
    rate = 0.84 + r() * 0.36,
    shift = 0.93 + r() * 0.15,
    d = 0.17 / rate,
    gap = 0.035 / rate;
  const n = nOverride || Math.round(K.n[0] + r() * (K.n[1] - K.n[0])),
    vow = ['a', 'a', 'e', 'e', 'o', 'o', 'i', 'u'],
    syl = [];
  let inPhrase = 0,
    phraseLen = 4 + Math.floor(r() * 4),
    t = 0,
    count = 0;
  while (count < n) {
    if (inPhrase >= phraseLen && count < n - 2) {
      const p = 0.28 + r() * 0.18;
      syl.push(p);
      t += p;
      inPhrase = 0;
      phraseLen = 4 + Math.floor(r() * 4);
    }
    syl.push([vow[Math.floor(r() * vow.length)], r() < 0.3 ? 1 : 0]);
    t += d + gap;
    inPhrase++;
    count++;
  }
  const speech0 = 0.07 + (chime.length - 1) * 0.45 + 0.3,
    speechEnd = speech0 + t,
    clickAt = speechEnd + 0.22;
  return {
    seed,
    kind: kind || 'level',
    chime,
    f0,
    rate,
    shift,
    d,
    gap,
    syl,
    n,
    speech0,
    speechEnd,
    clickAt,
    total: clickAt + 0.12,
  };
}
// run fn and return every oscillator / buffer source it created (so a stop can silence them for good), each flagged when it ends
function recSources(ctx, fn) {
  const list = [],
    co = ctx.createOscillator,
    cb = ctx.createBufferSource,
    track = (o) => {
      o.__ended = false;
      o.addEventListener('ended', () => {
        o.__ended = true;
      });
      list.push(o);
      return o;
    };
  ctx.createOscillator = function () {
    return track(co.apply(ctx, arguments));
  };
  ctx.createBufferSource = function () {
    return track(cb.apply(ctx, arguments));
  };
  try {
    fn();
  } finally {
    delete ctx.createOscillator;
    delete ctx.createBufferSource;
  }
  return list;
}
function paEnsureDuck() {
  // music -> duck gain -> master (unity unless a PA is on); done lazily so 04_audio.js stays untouched
  if (!A.ctx || A.paDuck) return A.paDuck || null;
  const d = A.ctx.createGain();
  d.gain.value = 1;
  try {
    A.music.disconnect(A.master);
  } catch (e) {
    return null;
  }
  A.music.connect(d);
  d.connect(A.master);
  A.paDuck = d;
  return d;
}
function paDuckTo(k, t, ramp) {
  const d = A.paDuck;
  if (!d) return;
  d.gain.cancelScheduledValues(t);
  d.gain.setValueAtTime(d.gain.value, t);
  d.gain.linearRampToValueAtTime(k, t + ramp);
  PA.duckTarget = k;
}
function paSynth(ctx, script, t0, pg, pa) {
  const at = (s) => t0 + s,
    sc = script;
  const bell = (f, s, d, v) => {
    tone('sine', f, 0, at(s), d, v, pg, 0.004);
    tone('sine', f * 2.756, 0, at(s), d * 0.45, v * 0.22, pg, 0.003);
    tone('sine', f * 4.1, 0, at(s), d * 0.2, v * 0.08, pg, 0.003);
  };
  noise(at(0.0), 0.06, 0.12, 'bandpass', 2000, 0, pg, 1);
  sc.chime.forEach((f, i) =>
    bell(
      f,
      0.07 + i * 0.45,
      i === sc.chime.length - 1 ? 1.8 : 1.2,
      i === sc.chime.length - 1 ? 0.24 : 0.22,
    ),
  );
  noise(at(sc.speech0 - 0.1), sc.speechEnd - sc.speech0 + 0.2, 0.012, 'bandpass', 2600, 0, pa, 0.8); // PA line hiss under the voice
  let s = sc.speech0;
  const N = sc.syl.length;
  sc.syl.forEach((q, i) => {
    if (typeof q === 'number') {
      s += q;
      return;
    }
    const [v, sib] = q,
      d = sc.d,
      fx = PA_FM[v],
      o = ctx.createOscillator();
    o.type = 'sawtooth';
    const pf = sc.f0 * (1 - 0.05 * (i / N)) * (1 + 0.04 * Math.sin(i * 1.7 + (sc.seed % 7)));
    o.frequency.setValueAtTime(pf * 1.03, at(s));
    o.frequency.linearRampToValueAtTime(pf * 0.97, at(s + d));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at(s));
    g.gain.linearRampToValueAtTime(0.5, at(s + 0.03));
    g.gain.linearRampToValueAtTime(0.0001, at(s + d));
    for (const [fq, qq, gn] of [
      [fx[0] * sc.shift, 7, 1],
      [fx[1] * sc.shift, 9, 0.55],
    ]) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = fq;
      bp.Q.value = qq;
      const bgn = ctx.createGain();
      bgn.gain.value = gn * 1.6;
      o.connect(bp);
      bp.connect(bgn);
      bgn.connect(g);
    }
    g.connect(pa);
    o.start(at(s));
    o.stop(at(s + d + 0.05));
    if (sib) noise(at(s - 0.02), 0.09, 0.1, 'highpass', 4500, 0, pa, 0.7);
    s += d + sc.gap;
  });
  noise(at(sc.clickAt), 0.05, 0.1, 'bandpass', 2200, 0, pg, 1); // PA click-off
}
function paCan(force) {
  if (!A.ctx || A.muted || PREF.sfx < 0.001 || PA.cur) return false;
  if (force) return true;
  return state === 'playing' && !INTRO.on && !A.iM && !RES.on && !G.ending && state !== 'over';
}
function playPA(opts) {
  opts = opts || {};
  if (!PA || !paCan(opts.force)) return null;
  const ctx = A.ctx,
    kind = opts.kind || 'level';
  const seed =
    opts.seed != null
      ? opts.seed >>> 0
      : PA.seedBase != null
        ? (PA.seedBase * 2654435761 + PA.count * 40503) >>> 0
        : Math.floor(Math.random() * 4294967296);
  const sc = paScript(seed, kind, opts.n),
    t0 = ctx.currentTime + 0.05;
  const bus = ctx.createGain();
  bus.gain.value = PA.vol;
  bus.connect(A.sfx); // through the SFX bus: SFX volume + master/mute apply
  const wet = ctx.createGain();
  wet.gain.value = 0.5 * PREF.sfx;
  wet.connect(A.revIn); // reverb send (revIn bypasses the sfx gain, so it is scaled here)
  const slap = ctx.createGain();
  slap.gain.value = 0.32 * PREF.sfx;
  slap.connect(A.slapIn); // short echo
  const pa = ctx.createBiquadFilter();
  pa.type = 'highpass';
  pa.frequency.value = 420;
  const pl = ctx.createBiquadFilter();
  pl.type = 'lowpass';
  pl.frequency.value = 3400;
  const pq = ctx.createBiquadFilter();
  pq.type = 'peaking';
  pq.frequency.value = 1500;
  pq.gain.value = 6;
  const pg = ctx.createGain();
  pg.gain.value = 1;
  pa.connect(pq);
  pq.connect(pl);
  pl.connect(pg);
  pg.connect(bus);
  pl.connect(wet);
  pl.connect(slap);
  const sources = recSources(ctx, () => paSynth(ctx, sc, t0, pg, pa));
  const hadDuck = !!paEnsureDuck();
  if (hadDuck) {
    const k = Math.pow(10, PA_DUCK_DB / 20);
    paDuckTo(k, ctx.currentTime, 0.25);
    A.paDuck.gain.setValueAtTime(k, t0 + sc.total);
    A.paDuck.gain.linearRampToValueAtTime(1, t0 + sc.total + 0.5);
  }
  PA.count++;
  PA.cur = {
    sc,
    bus,
    wet,
    slap,
    sources,
    kind,
    startClock: PA.clock,
    endClock: PA.clock + sc.total + 0.05,
    t0,
  };
  PA.log.push({
    kind,
    seed,
    start: PA.clock,
    end: PA.clock + sc.total,
    wall: performance.now(),
    n: sc.n,
  });
  return sc;
}
function paTeardown(c, delay) {
  setTimeout(() => {
    for (const n of [c.bus, c.wet, c.slap])
      try {
        n.disconnect();
      } catch (e) {}
  }, delay);
}
function stopPA(fast) {
  // stop the current announcement now (pause, results, game over, intro): fade, stop every source, restore the music duck
  const c = PA && PA.cur;
  if (!c) return false;
  PA.cur = null;
  PA.last = PA.clock;
  paScheduleCalm();
  const ctx = A.ctx;
  if (!ctx) return true;
  const t = ctx.currentTime,
    fd = fast ? 0.1 : 0.3;
  for (const g of [c.bus.gain, c.wet.gain, c.slap.gain]) {
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + fd);
  }
  for (const s of c.sources) {
    try {
      s.stop(t + fd + 0.02);
    } catch (e) {}
  }
  if (A.paDuck) paDuckTo(1, t, 0.35);
  paTeardown(c, 1500);
  return true;
}
function finishPA() {
  const c = PA.cur;
  if (!c) return;
  PA.cur = null;
  PA.duckTarget = 1;
  PA.last = PA.clock;
  paScheduleCalm();
  paTeardown(c, 2500);
}
function paScheduleCalm() {
  PA.calmAt = PA.clock + PA.calmMin + Math.random() * (PA.calmMax - PA.calmMin);
}
function paReset() {
  if (!PA) return;
  PA.pending.length = 0;
  PA.last = -1e9;
  PA.cur && stopPA(true);
  PA.last = -1e9;
  paScheduleCalm();
}
function paQueue(kind, delay, expire) {
  if (!PA) return;
  PA.pending = PA.pending.filter((p) => p.kind !== kind);
  PA.pending.push({ kind, at: PA.clock + delay, exp: PA.clock + delay + expire });
}
function paLevelStart() {
  paQueue('level', 3 + Math.random() * 2, 25);
} // 3-5 s after the level starts
function paWaveCleared() {
  if (PA && Math.random() < PA.waveChance) paQueue('wave', 0.9 + Math.random() * 0.8, 5);
} // ~40% of wave clears
function paBoss() {
  paQueue('boss', 0.2, 3);
} // boss warning: the boss intro cinematic (results card is gone by then), ends before the roar
function paCalmOK() {
  return (
    !G.boss &&
    !G.cine &&
    !G.ending &&
    G.startDelay <= 0 &&
    gun.sinceShot > 6 &&
    !enemies.some((e) => !e.dead && e.state !== 'frozen')
  );
}
function paUpdate(dt) {
  if (!PA) return;
  if (state !== 'playing') {
    if (PA.cur) stopPA(true);
    if (state !== 'paused') PA.pending.length = 0;
    return;
  }
  if (RES.on || INTRO.on || A.iM) {
    if (PA.cur) stopPA(false);
    return;
  }
  PA.clock += dt;
  if (PA.cur) {
    if (PA.clock >= PA.cur.endClock) finishPA();
    return;
  }
  const gapOK = (k) => PA.clock - PA.last >= (k === 'boss' ? PA.bossGap : PA.minGap);
  PA.pending = PA.pending.filter((p) => PA.clock <= p.exp);
  const order = { boss: 0, level: 1, wave: 2 };
  PA.pending.sort((a, b) => order[a.kind] - order[b.kind]);
  for (const p of PA.pending)
    if (PA.clock >= p.at && gapOK(p.kind)) {
      PA.pending.splice(PA.pending.indexOf(p), 1);
      if (playPA({ kind: p.kind })) {
        PA.last = PA.clock;
      } else {
        paQueue(p.kind, 1.5, 6);
      }
      return;
    }
  if (!PA.pending.length && PA.clock >= PA.calmAt && gapOK('calm') && paCalmOK()) {
    if (playPA({ kind: 'calm' })) PA.last = PA.clock;
    else PA.calmAt = PA.clock + 5;
  }
}
PA = {
  clock: 0,
  last: -1e9,
  calmAt: 0,
  calmMin: 60,
  calmMax: 120,
  minGap: 25,
  bossGap: 8,
  waveChance: 0.4,
  vol: 0.7,
  count: 0,
  seedBase: null,
  cur: null,
  pending: [],
  log: [],
  duckTarget: 1,
};
paScheduleCalm();

// ================= COLOSSUS PA VOICE (boss fight) =================
// The Colossus speaks over the mall PA during its fight, in the exact same pipeline as the gameplay announcer above: the same paSynth()
// (chime + formant-vowel syllables + sibilants), the same PA bus chain (HP 420 / peaking 1500 +6 dB / LP 3400, slap echo + reverb send, SFX bus),
// the same music duck, and the same PA.cur slot, so PA.cur / stopPA() / paUpdate() guarantee the Colossus and the level announcer never overlap
// and are both cut on pause / results / game over / intro. PA.log entries are tagged { colossus: id }.
// Each line is a fixed script: a descending 3-note mall chime (the "Colossus" motif), then a steady, unhurried announcer cadence; the pitch drops and
// the delivery slows / speeds up as the fight escalates (corporate-polite -> menacing -> unhinged). A caption bar (body-level, so it shows in the
// cinematics) reads the line, and the Colossus neon seams + visor pulse with its syllables while it speaks.
// Lines: intro reveal (right after the boss-warning announcement, during the boss intro pan), Phase 2, Phase 3, mid-fight taunts every 18-28 s,
// and a final line as it breaks apart in the death cinematic.
const CPX_CHIME = [783.99, 659.25, 523.25]; // the gameplay PA's most common chime, so the Colossus lines open exactly like the mall announcements
const CPX_LINES = {
  intro: {
    text: 'ATTENTION, SHOPPER. DID YOU ENJOY MY ANNOUNCEMENTS? THAT WAS ME. IT WAS ALWAYS ME.',
    n: 17,
    f0: 106,
    rate: 0.9,
    phrases: [4, 5, 4, 4],
  },
  phase2: {
    text: 'PLEASE REMAIN CALM. THE EXITS ARE CLOSED FOR THE EVENING.',
    n: 13,
    f0: 100,
    rate: 0.92,
    phrases: [4, 4, 5],
  },
  phase3: {
    text: 'NO REFUNDS. NO EXCHANGES. NO ESCAPE.',
    n: 11,
    f0: 92,
    rate: 1.08,
    phrases: [3, 3, 2, 3],
  },
  defeat: {
    text: 'THANK YOU FOR SHOPPING AT THE STARLIGHT GALLERIA. PLEASE COME AGAIN.',
    n: 13,
    f0: 86,
    rate: 0.72,
    phrases: [6, 4, 3],
  },
  taunt1: [
    {
      text: 'CLEANUP ON EVERY LEVEL. CLEANUP OF THE SHOPPER.',
      n: 10,
      f0: 108,
      rate: 0.95,
      phrases: [4, 3, 3],
    },
    {
      text: 'YOUR WARRANTY EXPIRED THE MOMENT YOU WALKED IN.',
      n: 11,
      f0: 108,
      rate: 0.95,
      phrases: [4, 3, 4],
    },
    {
      text: 'PLEASE KEEP ALL ARMS AND LEGS INSIDE THE MALL.',
      n: 10,
      f0: 108,
      rate: 0.95,
      phrases: [3, 4, 3],
    },
  ],
  taunt2: [
    {
      text: 'SECURITY TO THE ATRIUM. OH WAIT. I AM SECURITY.',
      n: 11,
      f0: 100,
      rate: 1.0,
      phrases: [4, 3, 4],
    },
    {
      text: 'THE FOOD COURT IS CLOSING. SO ARE YOU.',
      n: 9,
      f0: 100,
      rate: 1.0,
      phrases: [4, 3, 2],
    },
    {
      text: 'MIND THE GAP, SHOPPER. MIND EVERYTHING.',
      n: 9,
      f0: 100,
      rate: 1.0,
      phrases: [4, 2, 3],
    },
  ],
  taunt3: [
    {
      text: 'FINAL SALE. FINAL. SALE.',
      n: 6,
      f0: 90,
      rate: 1.12,
      phrases: [2, 2, 2],
    },
    {
      text: 'YOU CANNOT RETURN WHAT I HAVE ALREADY TAKEN.',
      n: 10,
      f0: 90,
      rate: 1.1,
      phrases: [3, 3, 4],
    },
    {
      text: 'STAY. STAY. STAY FOREVER.',
      n: 6,
      f0: 90,
      rate: 1.05,
      phrases: [1, 1, 2],
    },
  ],
};

function cxScript(id, L, seed) {
  const r = paRng(seed),
    rate = L.rate,
    d = 0.17 / rate,
    gap = 0.035 / rate,
    vow = ['a', 'a', 'e', 'e', 'o', 'o', 'i', 'u'],
    syl = [];
  let count = 0,
    pi = 0,
    inPhrase = 0;
  while (count < L.n) {
    if (inPhrase >= (L.phrases[pi] || 4) && count < L.n) {
      syl.push(0.3 + r() * 0.08);
      inPhrase = 0;
      pi++;
    }
    syl.push([vow[Math.floor(r() * vow.length)], r() < 0.22 ? 1 : 0]);
    inPhrase++;
    count++;
  }
  let t = 0;
  for (const q of syl) t += typeof q === 'number' ? q : d + gap;
  const chime = CPX_CHIME,
    speech0 = 0.07 + (chime.length - 1) * 0.45 + 0.3,
    speechEnd = speech0 + t,
    clickAt = speechEnd + 0.22;
  return {
    seed,
    kind: 'colossus',
    colossus: id,
    chime,
    f0: L.f0,
    rate,
    shift: 0.97,
    d,
    gap,
    syl,
    n: L.n,
    speech0,
    speechEnd,
    clickAt,
    total: clickAt + 0.12,
  };
}
function cxCaptionEl() {
  let el = document.getElementById('cxCaption');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cxCaption';
    el.style.cssText =
      'position:fixed;left:50%;bottom:11%;transform:translateX(-50%);z-index:55;max-width:min(860px,86vw);padding:9px 20px 10px;text-align:center;background:rgba(10,4,22,.62);border:1px solid rgba(63,240,255,.45);box-shadow:0 0 18px rgba(63,240,255,.25),inset 0 0 12px rgba(0,0,0,.55);opacity:0;transition:opacity .3s;pointer-events:none';
    const tag = document.createElement('div');
    tag.id = 'cxCaptionTag';
    tag.style.cssText =
      'font:800 11px var(--f, sans-serif);letter-spacing:4px;color:#3ff0ff;text-shadow:0 0 8px rgba(63,240,255,.8)';
    const tx = document.createElement('div');
    tx.id = 'cxCaptionText';
    tx.style.cssText =
      'margin-top:4px;font:700 16px var(--f, sans-serif);letter-spacing:2px;color:#f4f7ff;text-shadow:0 0 10px rgba(255,63,180,.55),0 1px 3px #000';
    el.appendChild(tag);
    el.appendChild(tx);
    document.body.appendChild(el);
  }
  return el;
}
function cxCaption(on, text) {
  const el = cxCaptionEl();
  if (on) {
    document.getElementById('cxCaptionTag').textContent =
      '\u25C9 MALL PA  \u00b7  \u266A  THE COLOSSUS IS SPEAKING';
    document.getElementById('cxCaptionText').textContent = text || '';
  }
  el.style.opacity = on ? '1' : '0';
  el.classList.toggle('on', !!on);
}
function cxGlow(b) {
  // pulse the Colossus seams (chest) and visor (head) in time with the syllables
  if (!b || b.dead || !b.neon) return;
  const c = CPX.cur;
  if (!c || !A.ctx) return;
  const ts = A.ctx.currentTime - c.t0;
  if (ts < c.sc.speech0 - 0.05 || ts > c.sc.speechEnd + 0.1) return;
  const k = 0.5 + 0.5 * Math.sin((ts - c.sc.speech0) * Math.PI * 2 * 4.6);
  b.neon.color.multiplyScalar(1 + 0.9 * k);
  if (b.neon2) b.neon2.color.setHex(0xff3fb4).multiplyScalar(1.8 * (1 + 0.8 * k)); // absolute, since neon2 is not reset every frame
}
function playColossusPA(id, L) {
  if (!PA || PA.cur) return null;
  if (state !== 'playing' || RES.on || INTRO.on || A.iM) return null;
  if (!A.ctx || A.muted || PREF.sfx < 0.001) {
    // silent (muted / SFX off): still show the caption for the line's length so the story lands
    const sc0 = cxScript(id, L, 1);
    CPX.cur = { id, sc: sc0, t0: A.ctx ? A.ctx.currentTime : 0, text: L.text, silent: true, endClock: PA.clock + sc0.total };
    CPX.log.push({ id, start: CPX.clock, wall: performance.now(), dur: sc0.total, silent: true, phase: boss ? boss.ph : 0 });
    cxCaption(true, L.text);
    return sc0;
  }
  const ctx = A.ctx,
    seed = (0xc01055 + CPX.log.length * 7919 + id.length * 131) >>> 0,
    sc = cxScript(id, L, seed),
    t0 = ctx.currentTime + 0.05;
  const bus = ctx.createGain();
  bus.gain.value = PA.vol;
  bus.connect(A.sfx);
  const wet = ctx.createGain();
  wet.gain.value = 0.5 * PREF.sfx;
  wet.connect(A.revIn);
  const slap = ctx.createGain();
  slap.gain.value = 0.32 * PREF.sfx;
  slap.connect(A.slapIn);
  const pa = ctx.createBiquadFilter();
  pa.type = 'highpass';
  pa.frequency.value = 420;
  const pl = ctx.createBiquadFilter();
  pl.type = 'lowpass';
  pl.frequency.value = 3400;
  const pq = ctx.createBiquadFilter();
  pq.type = 'peaking';
  pq.frequency.value = 1500;
  pq.gain.value = 6;
  const pg = ctx.createGain();
  pg.gain.value = 1;
  pa.connect(pq);
  pq.connect(pl);
  pl.connect(pg);
  pg.connect(bus);
  pl.connect(wet);
  pl.connect(slap);
  const sources = recSources(ctx, () => paSynth(ctx, sc, t0, pg, pa));
  if (paEnsureDuck()) {
    const k = Math.pow(10, PA_DUCK_DB / 20);
    paDuckTo(k, ctx.currentTime, 0.25);
    A.paDuck.gain.setValueAtTime(k, t0 + sc.total);
    A.paDuck.gain.linearRampToValueAtTime(1, t0 + sc.total + 0.5);
  }
  PA.count++;
  PA.cur = {
    sc,
    bus,
    wet,
    slap,
    sources,
    kind: 'colossus',
    startClock: PA.clock,
    endClock: PA.clock + sc.total + 0.05,
    t0,
  };
  PA.log.push({
    kind: 'colossus',
    colossus: id,
    seed,
    start: PA.clock,
    end: PA.clock + sc.total,
    wall: performance.now(),
    n: sc.n,
  });
  CPX.cur = { id, sc, t0, text: L.text, endClock: PA.clock + sc.total };
  CPX.log.push({ id, start: CPX.clock, wall: performance.now(), dur: sc.total, phase: boss ? boss.ph : 0 });
  cxCaption(true, L.text);
  return sc;
}
function cxEndLine() {
  if (!CPX.cur) return;
  CPX.cur = null;
  CPX.lastEnd = CPX.clock;
  cxCaption(false);
}
function cxStop(fast) {
  if (PA && PA.cur && PA.cur.kind === 'colossus') stopPA(fast);
  CPX.cur = null;
  cxCaption(false);
}
function colossusReset() {
  cxStop(true);
  CPX.on = false;
  CPX.pending.length = 0;
  CPX.queue.length = 0;
  CPX.done = {};
  CPX.defeatQueued = false;
  CPX.nextTaunt = 0;
  CPX.tauntN = 0;
  CPX.fightT = 0;
  CPX.introAt = 0;
  CPX.lastEnd = -1e9;
  cxCaption(false);
}
function colossusStart() {
  colossusReset();
  CPX.on = true;
}
function cxQueue(id, delay, expire) {
  if (!CPX.on || CPX.done[id] || CPX.pending.some((p) => p.id === id) || CPX.queue.includes(id)) return;
  CPX.pending.push({ id, at: CPX.clock + delay, exp: CPX.clock + delay + expire });
}
function colossusPhase(n) {
  if (!CPX.on) return;
  const id = n === 2 ? 'phase2' : n === 3 ? 'phase3' : null;
  if (id && !CPX.done[id] && !CPX.queue.includes(id)) CPX.queue.push(id);
}
function colossusDefeat() {
  if (!CPX.on || CPX.defeatQueued) return;
  CPX.defeatQueued = true;
  CPX.pending.length = 0;
  CPX.queue = ['defeat'];
  // cut whatever is on the PA (a taunt, a phase line) so the final line starts cleanly
  if (PA && PA.cur) stopPA(true);
  cxEndLine();
}
function cxPickTaunt() {
  const ph = boss ? Math.min(3, Math.max(1, boss.ph)) : 1,
    list = CPX_LINES['taunt' + ph];
  return { id: 'taunt' + ph + '_' + (CPX.tauntN % list.length), L: list[CPX.tauntN % list.length] };
}
function colossusUpdate(dt) {
  if (!CPX || !CPX.on) return;
  if (state !== 'playing' || !G.boss || !boss || RES.on || INTRO.on || A.iM) {
    if (CPX.cur || (PA && PA.cur && PA.cur.kind === 'colossus')) cxStop(true);
    else cxCaption(false);
    if (state !== 'paused' && state !== 'playing') {
      CPX.pending.length = 0;
      CPX.queue.length = 0;
    }
    return;
  }
  CPX.clock += dt;
  // a Colossus line that ended (naturally via finishPA, or cut by stopPA) clears its caption and glow
  if (CPX.cur && (CPX.cur.silent ? PA.clock >= CPX.cur.endClock : !PA.cur || PA.cur.kind !== 'colossus'))
    cxEndLine();
  const b = boss;
  if (b.state === 'fight') CPX.fightT += dt;
  // ---- intro reveal: once the boss-warning announcement has finished, during the boss intro pan ----
  if (!CPX.done.intro && !CPX.queue.includes('intro')) {
    if (G.cine && !PA.cur && PA.clock - PA.last >= 0.35 && G.cine.t > 1.5) CPX.queue.push('intro');
    else if (!G.cine && b.state === 'fight' && !PA.pending.some((q) => q.kind === 'boss'))
      CPX.queue.push('intro'); // retry that skips the intro pan: after the boss-warning announcement
  }
  // ---- mid-fight taunts ----
  if (b.state === 'fight' && !G.cine && !G.ending) {
    if (!CPX.nextTaunt) CPX.nextTaunt = CPX.clock + 14 + Math.random() * 6;
    if (
      CPX.clock >= CPX.nextTaunt &&
      !CPX.queue.length &&
      !CPX.pending.length &&
      !PA.cur &&
      CPX.clock - CPX.lastEnd >= CPX.gap
    ) {
      const t = cxPickTaunt();
      CPX.tauntN++;
      CPX.pending.push({ id: t.id, L: t.L, at: CPX.clock, exp: CPX.clock + 8 });
    }
  }
  // ---- play the next queued line when the PA slot is free ----
  if (PA.cur || CPX.cur) return;
  let id = null,
    L = null;
  if (CPX.queue.length) {
    id = CPX.queue[0];
    L = CPX_LINES[id];
  } else {
    CPX.pending = CPX.pending.filter((p) => CPX.clock <= p.exp);
    const p = CPX.pending.find((q) => CPX.clock >= q.at);
    if (p && b.state === 'fight') {
      id = p.id;
      L = p.L;
    }
  }
  if (!id || !L) return;
  if (id !== 'defeat' && CPX.clock - CPX.lastEnd < 2.5) return;
  if (id !== 'defeat' && (b.state === 'dying' || b.dead || G.ending)) return;
  if (playColossusPA(id, L)) {
    if (CPX.queue[0] === id) CPX.queue.shift();
    else CPX.pending = CPX.pending.filter((p) => p.id !== id);
    CPX.done[id] = true;
    PA.last = PA.clock;
    if (id.indexOf('taunt') === 0 || id.indexOf('phase') === 0)
      CPX.nextTaunt = CPX.clock + L_DUR(L) + 18 + Math.random() * 10;
  }
}
function L_DUR(L) {
  return 2.2 + L.n * 0.24;
}
CPX = {
  on: false,
  clock: 0,
  pending: [], // [{ id, line, at, exp }]
  queue: [], // phase / defeat lines waiting for a free PA slot
  cur: null, // the playing Colossus line (shares PA.cur)
  done: {},
  defeatQueued: false,
  nextTaunt: 0,
  tauntN: 0,
  lastEnd: -1e9,
  fightT: 0,
  introAt: 0,
  log: [],
  gap: 7,
};
