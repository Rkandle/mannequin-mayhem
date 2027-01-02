// ================= PRIVATE BETA: difficulty, director, daily, save, share, elite, projectiles =================
// This file is the private-beta layer. Live-game localStorage keys are never written.
const BETA = true;
const LS = {
  prefs: 'mmneon_beta_prefs',
  best: 'mmneon_beta_best',
  lvbest: 'mmneon_beta_lvbest',
  save: 'mmneon_beta_save',
  diff: 'mmneon_beta_diff',
  deaths: 'mmneon_beta_deaths',
  mouseSens: 'mmneon_beta_mouse_sens',
  padSens: 'mmneon_beta_pad_sens',
  raw: 'mmneon_beta_raw_input',
  haptics: 'mmneon_beta_haptics',
};
function pulseHaptic(kind) {
  if (!PREF.haptics) return;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  if (!pads) return;
  const spec =
    kind === 'slam'
      ? { duration: 180, strongMagnitude: 0.85, weakMagnitude: 0.45 }
      : kind === 'scatter'
        ? { duration: 90, strongMagnitude: 0.55, weakMagnitude: 0.35 }
        : { duration: 35, strongMagnitude: 0.12, weakMagnitude: 0.22 };
  for (const gp of pads) {
    if (!gp) continue;
    const act = gp.vibrationActuator;
    if (!act || typeof act.playEffect !== 'function') continue;
    try {
      act.playEffect('dual-rumble', spec);
    } catch (e) {}
  }
}
const WARM = { done: false, textures: 0, compiled: false };
function warmGameplay() {
  if (WARM.done) return WARM;
  const seen = new Set();
  const take = (root) => {
    if (!root) return;
    root.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) {
        for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'metalnessMap']) {
          const t = m[k];
          if (t && !seen.has(t)) {
            seen.add(t);
            try {
              renderer.initTexture(t);
            } catch (e) {}
          }
        }
      }
    });
  };
  take(scene);
  take(wScene);
  WARM.textures = seen.size;
  // renderer.compile() targets the canvas colour space. The scene is drawn into the linear
  // post-processing target, which uses different shader programs, so warm-up compiles against that target.
  const prev = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(POST.on ? rtScene : null);
    if (renderer.compileAsync) renderer.compileAsync(scene, camera);
    else renderer.compile(scene, camera);
    renderer.setRenderTarget(null);
    if (renderer.compileAsync) renderer.compileAsync(wScene, wCamera);
    else renderer.compile(wScene, wCamera);
    WARM.compiled = true;
  } catch (e) {}
  renderer.setRenderTarget(prev);
  WARM.done = true;
  return WARM;
}
function showContextLost(restored) {
  let el = $('glLost');
  if (!el) {
    el = document.createElement('div');
    el.id = 'glLost';
    el.className = 'screen center show';
    el.innerHTML =
      '<div class="panelc in"><div class="eyebrow c">Display</div><h2>Graphics paused</h2><p class="tag c" id="glLostMsg"></p></div>';
    document.body.appendChild(el);
  }
  el.classList.add('show');
  $('glLostMsg').textContent = restored
    ? 'The graphics context came back. Reload the page to continue. Your level progress is saved, and Continue is on the title screen.'
    : 'The graphics context was lost. Wait a moment, or reload the page. Your level progress is saved, and Continue is on the title screen.';
}
function hideContextLost() {
  const el = $('glLost');
  if (el) el.classList.remove('show');
}
function wireContextLoss() {
  const canvas = renderer.domElement;
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      if (state === 'playing') pauseGame();
      if (typeof persistSave === 'function') persistSave();
      showContextLost(false);
    },
    false,
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      showContextLost(true);
    },
    false,
  );
}
const DIFFS = {
  easy: {
    id: 'easy',
    label: 'Easy',
    desc: 'Lighter hits and more health drops.',
    dmg: 0.65,
    spd: 0.82,
    pick: 1.4,
    chase: 1.05,
    hp: 1,
    atk: 1,
    ranged: 1,
    wave: 1,
    spawn: 1,
    bossDmg: 1,
    bossCad: 1,
    bossWave: 1,
  },
  // Normal is the intended baseline: full incoming damage, a modest chase boost, standard pickup rates.
  // The previous comments marked PLAYER_DAMAGE_SCALE 0.8 and CHASE_BOOST_L1 1.35 as a faster test build.
  normal: {
    id: 'normal',
    label: 'Normal',
    desc: 'The intended mall crawl.',
    dmg: 1.0,
    spd: 1.0,
    pick: 1.0,
    chase: 1.15,
    hp: 1,
    atk: 1,
    ranged: 1,
    wave: 1,
    spawn: 1,
    bossDmg: 1,
    bossCad: 1,
    bossWave: 1,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    desc: 'Heavier hits, faster chase, fewer pickups.',
    dmg: 1.3,
    spd: 1.12,
    pick: 0.72,
    chase: 1.28,
    hp: 1,
    atk: 1,
    ranged: 1,
    wave: 1,
    spawn: 1,
    bossDmg: 1,
    bossCad: 1,
    bossWave: 1,
  },
  // Mayhem sits after Hard: tougher numbers, same telegraphs, still finishable with careful play.
  mayhem: {
    id: 'mayhem',
    label: 'Mayhem',
    desc: 'Relentless waves, scarce health, and a harder Colossus.',
    dmg: 1.45,
    spd: 1.16,
    pick: 0.6,
    chase: 1.32,
    hp: 1.15,
    atk: 0.9,
    ranged: 0.82,
    wave: 1.12,
    spawn: 0.9,
    bossDmg: 1.08,
    bossCad: 0.9,
    bossWave: 1.25,
  },
};
function betaDiffReady() {
  return typeof BETA_READY !== 'undefined' && BETA_READY;
}
function loadDiffId() {
  if (!betaDiffReady()) return (PREF && PREF.difficulty) || 'normal';
  try {
    const v = localStorage.getItem(LS.diff) || (PREF && PREF.difficulty) || 'normal';
    return DIFFS[v] ? v : 'normal';
  } catch (e) {
    return 'normal';
  }
}
function diffNow() {
  if (!betaDiffReady()) return { id: 'normal', label: 'Normal', dmg: 1, spd: 1, pick: 1, chase: 1.15, hp: 1, atk: 1, ranged: 1, wave: 1, spawn: 1, bossDmg: 1, bossCad: 1, bossWave: 1 };
  return DIFFS[loadDiffId()] || DIFFS.normal;
}
function diffMul(k, fallback = 1) {
  if (!betaDiffReady()) return fallback;
  const d = diffNow();
  return d && d[k] != null ? d[k] : fallback;
}
function diffStoreKey(base, id) {
  return base + '_' + (id || loadDiffId());
}
function migrateBetaDiffStores() {
  try {
    const legacyBest = localStorage.getItem('mmneon_beta_best');
    if (legacyBest != null && localStorage.getItem('mmneon_beta_best_normal') == null)
      localStorage.setItem('mmneon_beta_best_normal', legacyBest);
    const legacyLv = localStorage.getItem('mmneon_beta_lvbest');
    if (legacyLv != null && localStorage.getItem('mmneon_beta_lvbest_normal') == null)
      localStorage.setItem('mmneon_beta_lvbest_normal', legacyLv);
    const legacyDeaths = localStorage.getItem('mmneon_beta_deaths');
    if (legacyDeaths != null && localStorage.getItem('mmneon_beta_deaths_normal') == null)
      localStorage.setItem('mmneon_beta_deaths_normal', legacyDeaths);
    const legacySave = localStorage.getItem('mmneon_beta_save');
    if (legacySave) {
      let id = 'normal';
      try {
        const parsed = JSON.parse(legacySave);
        if (parsed && DIFFS[parsed.diff]) id = parsed.diff;
      } catch (e) {}
      if (localStorage.getItem('mmneon_beta_save_' + id) == null)
        localStorage.setItem('mmneon_beta_save_' + id, legacySave);
    }
  } catch (e) {}
}
function saveDiff(id) {
  if (!DIFFS[id]) id = 'normal';
  PREF.difficulty = id;
  try {
    localStorage.setItem(LS.diff, id);
  } catch (e) {}
  savePrefs();
  if (typeof HS !== 'undefined') HS.best = getBest();
  if (typeof refreshBest === 'function') refreshBest();
  if (typeof refreshContinue === 'function') refreshContinue();
}
migrateBetaDiffStores();
PREF.difficulty = loadDiffId();

const MELEE_CAP = 10;
const RANGED_CAP = 4;
const bolts = [];
const eliteFx = { rings: [], warn: null };
const DIR = { burst: 0, lull: 0, recover: 0, hp: 100 };
const DAILY = { on: false, left: 180, seed: 0, date: '' };
const DEATHS = { lv: 0, n: 0 };
let _mathRandom = Math.random.bind(Math);

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seedFromDate(iso) {
  let h = 2166136261;
  const s = 'mm-beta-daily-' + iso;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function todayISO() {
  const d = new Date();
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}
function applyDailySeed(iso) {
  DAILY.date = iso || todayISO();
  DAILY.seed = seedFromDate(DAILY.date);
  Math.random = mulberry32(DAILY.seed);
}
function clearDailySeed() {
  Math.random = _mathRandom;
}

function meleeHunters() {
  let n = 0;
  for (const e of enemies)
    if (
      !e.dead &&
      !e.boss &&
      e.type !== 'ranged' &&
      e.type !== 'elite' &&
      (e.state === 'hunt' || e.state === 'waking')
    )
      n++;
  return n;
}
function rangedAlive() {
  let n = 0;
  for (const e of enemies) if (!e.dead && e.type === 'ranged') n++;
  return n;
}
function pickBalconySpot() {
  const hi = DISPLAY.filter((p) => p[1] >= 5.6);
  if (!hi.length) return null;
  for (let t = 0; t < 16; t++) {
    const p = pick(hi);
    if (Math.hypot(p[0] - player.pos.x, p[2] - player.pos.z) < 14) continue;
    if (blocked(p[0], p[2], p[1], p[1] + 2.2, 0.5)) continue;
    if (
      enemies.some(
        (e) => Math.hypot(e.pos.x - p[0], e.pos.z - p[2]) < 1.4 && Math.abs(e.pos.y - p[1]) < 2,
      )
    )
      continue;
    return p;
  }
  return pick(hi);
}

function spawnBolt(from, target, dmg) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x3ff0ff).multiplyScalar(2.4),
      toneMapped: false,
    }),
  );
  m.position.copy(from);
  scene.add(m);
  const dir = target.clone().sub(from);
  const L = dir.length() || 1;
  dir.multiplyScalar(1 / L);
  bolts.push({ m, pos: from.clone(), vel: dir.multiplyScalar(8.2), dmg, life: 3.6 });
}
function updateBolts(dt) {
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i];
    b.life -= dt;
    b.pos.addScaledVector(b.vel, dt);
    b.m.position.copy(b.pos);
    const hitP =
      Math.hypot(b.pos.x - player.pos.x, b.pos.z - player.pos.z) < 0.55 &&
      b.pos.y > player.pos.y + 0.2 &&
      b.pos.y < player.pos.y + 1.85;
    const solid = blocked(b.pos.x, b.pos.z, b.pos.y - 0.1, b.pos.y + 0.1, 0.08);
    if (hitP && state === 'playing' && !G.cine) {
      const dx = player.pos.x - b.pos.x,
        dz = player.pos.z - b.pos.z,
        L = Math.hypot(dx, dz) || 1;
      damagePlayer(b.dmg, dx / L, dz / L);
    }
    if (hitP || solid || b.life <= 0 || b.pos.y < -2) {
      scene.remove(b.m);
      bolts.splice(i, 1);
    }
  }
}
function clearBolts() {
  for (const b of bolts) scene.remove(b.m);
  bolts.length = 0;
  for (const r of eliteFx.rings) scene.remove(r.g);
  eliteFx.rings.length = 0;
  if (eliteFx.warn) {
    scene.remove(eliteFx.warn);
    eliteFx.warn = null;
  }
}

function noteDamageBurst(d) {
  DIR.burst += d;
  DIR.hp = player.health;
  if (DIR.burst >= 16) {
    DIR.lull = 4.2;
    DIR.recover = 0;
    DIR.burst = 0;
  }
}
function updateDirector(dt) {
  if (G.boss) return;
  if (DIR.lull > 0) {
    DIR.lull -= dt;
    if (player.health > DIR.hp + 0.5) DIR.recover += dt;
    DIR.hp = player.health;
    if (DIR.lull <= 0 || DIR.recover > 1.4) {
      DIR.lull = 0;
      DIR.recover = 0;
      DIR.burst = 0;
    }
  } else DIR.burst = Math.max(0, DIR.burst - dt * 6);
}
function directorSpawnMul() {
  if (G.boss) return 1;
  if (DIR.lull > 0) return 2.4;
  return 1;
}

function playerSees(e) {
  const eye = new V3(player.pos.x, player.pos.y + EYE, player.pos.z);
  const head = new V3(e.pos.x, e.pos.y + 1.55 * e.scale, e.pos.z);
  return losClear(eye, head);
}
function enemySeesPlayer(e) {
  const dist = Math.hypot(player.pos.x - e.pos.x, player.pos.z - e.pos.z);
  if (dist < 7 && Math.abs(player.pos.y - e.pos.y) < 2.4) return true;
  if (dist > 42) return false;
  return playerSees(e);
}

function showDamageArc(dx, dz) {
  const el = $('dmgArc');
  if (!el) return;
  const ang = Math.atan2(dx, dz) - player.yaw;
  el.style.transform = 'translate(-50%,-50%) rotate(' + ang + 'rad)';
  el.style.opacity = '1';
  el.style.transition = 'none';
  requestAnimationFrame(() => {
    el.style.transition = 'opacity .7s';
    el.style.opacity = '0';
  });
}

function persistSave() {
  if (!G.levelSnap || DAILY.on) return;
  try {
    localStorage.setItem(
      diffStoreKey(LS.save),
      JSON.stringify({
        snap: G.levelSnap,
        diff: loadDiffId(),
        daily: false,
        t: Date.now(),
      }),
    );
  } catch (e) {}
  refreshContinue();
}
function readSave() {
  try {
    const keyed = localStorage.getItem(diffStoreKey(LS.save));
    if (keyed) return JSON.parse(keyed);
    const legacy = JSON.parse(localStorage.getItem(LS.save) || 'null');
    if (legacy && (!legacy.diff || legacy.diff === loadDiffId())) return legacy;
    return null;
  } catch (e) {
    return null;
  }
}
function clearSave() {
  try {
    localStorage.removeItem(diffStoreKey(LS.save));
    const legacy = JSON.parse(localStorage.getItem(LS.save) || 'null');
    if (legacy && (!legacy.diff || legacy.diff === loadDiffId())) localStorage.removeItem(LS.save);
  } catch (e) {}
  refreshContinue();
}
function refreshContinue() {
  const btn = $('contBtn');
  if (!btn) return;
  const s = readSave();
  const on = !!(s && s.snap);
  btn.hidden = !on;
  btn.style.display = on ? '' : 'none';
  rebuildMenuItems();
}
function rebuildMenuItems() {
  const nav = $('mItems');
  if (!nav) return;
  mItems.length = 0;
  for (const b of nav.querySelectorAll('.mi')) {
    if (b.hidden || b.style.display === 'none') continue;
    mItems.push(b);
  }
  if (menuSel >= mItems.length) menuSelect(0, false);
}
function continueGame(noLock) {
  const s = readSave();
  if (!s || !s.snap) {
    startGame(noLock);
    return;
  }
  initAudio();
  playTrack(Math.max(1, s.snap.level || 1));
  resetGame();
  G.levelSnap = s.snap;
  restoreSnap(s.snap);
  state = 'playing';
  showScreen(null);
  if (s.snap.boss) startBoss();
  else {
    player.pos.set(START[0], START[1], START[2]);
    player.yaw = -Math.PI / 2;
    player.pitch = 0;
    G.level = 0;
    G.wave = 0;
    startWave(s.snap.wave0 || 1, { keepAmmo: true });
  }
  if (!noLock) lockPointer();
}

function startDaily(noLock) {
  DAILY.on = true;
  DAILY.keep = true;
  DAILY.left = 180;
  applyDailySeed(todayISO());
  startGame(noLock);
  banner('DAILY CHALLENGE', DAILY.date + '  ·  3:00  ·  SAME MALL FOR EVERYONE');
}
function updateDaily(dt) {
  if (!DAILY.on || state !== 'playing' || G.cine || G.ending) return;
  DAILY.left -= dt;
  if (DAILY.left <= 0) {
    DAILY.left = 0;
    gameOver(false);
  }
}

function resultPayload() {
  const secs = Math.round(G.played),
    tm = Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
  return {
    score: G.score,
    time: tm,
    level: G.boss ? '5 + boss' : String(Math.max(G.level, 1)),
    kills: G.kills,
    won: !!G.won,
    daily: DAILY.on,
    date: DAILY.date,
    diff: loadDiffId(),
    link: 'https://rk' + 'andle.github.io/mannequin-mayhem/',
  };
}
function resultText() {
  const r = resultPayload();
  return (
    'Mannequin Mayhem: Neon Edition BETA\n' +
    (r.daily ? 'Daily challenge ' + r.date + '\n' : '') +
    'Score: ' +
    r.score +
    '\nTime: ' +
    r.time +
    '\nLevel: ' +
    r.level +
    '\nDifficulty: ' +
    ((DIFFS[r.diff] && DIFFS[r.diff].label) || r.diff) +
    '\n' +
    r.link
  );
}
function copyResults() {
  const t = resultText();
  const done = () => toast('RESULTS COPIED');
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(t).then(done, () => fallbackCopy(t, done));
  else fallbackCopy(t, done);
}
function fallbackCopy(t, done) {
  const a = document.createElement('textarea');
  a.value = t;
  document.body.appendChild(a);
  a.select();
  try {
    document.execCommand('copy');
  } catch (e) {}
  a.remove();
  done();
}
function downloadResultImage() {
  const r = resultPayload();
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 540;
  const g = c.getContext('2d');
  g.fillStyle = '#0b0618';
  g.fillRect(0, 0, 960, 540);
  g.fillStyle = '#3ff0ff';
  g.font = '700 18px sans-serif';
  g.fillText('PRIVATE BETA', 48, 56);
  g.fillStyle = '#ff3fb4';
  g.font = '900 italic 48px sans-serif';
  g.fillText('MANNEQUIN MAYHEM', 48, 120);
  g.fillStyle = '#ffd84a';
  g.font = '700 20px sans-serif';
  g.fillText(r.won ? 'MALL SECURED' : r.daily ? 'DAILY CHALLENGE' : 'MALL CLOSED', 48, 160);
  g.fillStyle = '#f6f2ff';
  g.font = '700 28px monospace';
  g.fillText('SCORE  ' + r.score, 48, 230);
  g.fillText('TIME   ' + r.time, 48, 274);
  g.fillText('LEVEL  ' + r.level, 48, 318);
  g.fillStyle = r.diff === 'mayhem' ? '#ff2a6a' : '#ffd84a';
  g.font = '700 22px sans-serif';
  g.fillText('DIFFICULTY  ' + ((DIFFS[r.diff] && DIFFS[r.diff].label) || r.diff).toUpperCase(), 48, 362);
  g.fillStyle = '#3ff0ff';
  g.font = '600 16px sans-serif';
  g.fillText(r.link, 48, 480);
  const a = document.createElement('a');
  a.download = 'mannequin-mayhem-beta-result.png';
  a.href = c.toDataURL('image/png');
  a.click();
}

function noteDeath() {
  const lv = Math.max(G.level, 1);
  try {
    const d = JSON.parse(localStorage.getItem(diffStoreKey(LS.deaths)) || '{}') || {};
    d[lv] = (d[lv] || 0) + 1;
    localStorage.setItem(diffStoreKey(LS.deaths), JSON.stringify(d));
    DEATHS.lv = lv;
    DEATHS.n = d[lv];
  } catch (e) {
    DEATHS.n++;
  }
}
function maybeOfferEasy() {
  const box = $('diffOffer');
  if (!box) return;
  const id = loadDiffId();
  const show = !G.won && DEATHS.n >= 2 && id !== 'easy';
  box.hidden = !show;
  box.style.display = show ? '' : 'none';
}
function acceptEasyOffer() {
  saveDiff('easy');
  toast('DIFFICULTY SET TO EASY');
  const box = $('diffOffer');
  if (box) {
    box.hidden = true;
    box.style.display = 'none';
  }
}

function carryOverBrief() {
  const ammo = WDEF.map((w) => w.short + ' ' + (w.st.mag + w.st.res)).join('  ·  ');
  banner(
    'LEVEL 5  ·  CLOSING TIME',
    'CARRIED IN  ·  HEALTH ' + Math.ceil(player.health) + '  ·  ' + ammo,
  );
}

function spawnElite() {
  const p = [player.pos.x + 10, player.pos.y, player.pos.z];
  let spot = null;
  for (const s of SPAWNS) {
    if (Math.abs(s[1] - player.pos.y) > 1) continue;
    const d = Math.hypot(s[0] - player.pos.x, s[2] - player.pos.z);
    if (d > 12 && d < 28 && !blocked(s[0], s[2], s[1], s[1] + 2.4, 0.6)) {
      spot = s;
      break;
    }
  }
  const e = spawnEnemy(false, spot || p, 'elite');
  if (e) {
    e.wakeTimer = 0.2;
    e.wakeDist = 40;
    e.elite = true;
    G.toSpawn = 0;
    banner('ELITE DISPLAY', 'A HEAVIER MANNEQUIN  ·  JUMP THE RING');
  }
  return e;
}
function eliteSlam(e) {
  const p = new V3(e.pos.x, e.pos.y + 0.05, e.pos.z);
  const g = new THREE.Group();
  g.position.copy(p);
  const wall = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.08, 8, 32),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff3fb4).multiplyScalar(1.8),
      transparent: true,
      opacity: 0.85,
      toneMapped: false,
    }),
  );
  wall.rotation.x = Math.PI / 2;
  wall.position.y = 0.2;
  g.add(wall);
  scene.add(g);
  eliteFx.rings.push({ g, wall, r: 1.2, v: 11, max: 16, dmg: 14, hit: false, c: p.clone() });
  SFX.swing(1.2);
}
function updateEliteFx(dt) {
  for (let i = eliteFx.rings.length - 1; i >= 0; i--) {
    const R = eliteFx.rings[i];
    R.r += R.v * dt;
    R.g.scale.set(R.r, 1, R.r);
    R.wall.material.opacity = 0.85 * (1 - R.r / R.max);
    if (!R.hit && state === 'playing') {
      const d = Math.hypot(player.pos.x - R.c.x, player.pos.z - R.c.z),
        airborne =
          !player.onGround ||
          player.pos.y - groundAt(player.pos.x, player.pos.z, player.pos.y + 0.3, 0.3) > 0.3;
      if (Math.abs(d - R.r) < 0.9 && !airborne && Math.abs(player.pos.y - R.c.y) < 1.4) {
        R.hit = true;
        const nx = (player.pos.x - R.c.x) / (d || 1),
          nz = (player.pos.z - R.c.z) / (d || 1);
        damagePlayer(R.dmg, nx * 0.6, nz * 0.6);
      }
    }
    if (R.r >= R.max) {
      scene.remove(R.g);
      eliteFx.rings.splice(i, 1);
    }
  }
}

function scatterNearBig(src) {
  for (const e of enemies) {
    if (e.dead || e === src || e.type !== 'fast') continue;
    if (Math.hypot(e.pos.x - src.pos.x, e.pos.z - src.pos.z) > 10) continue;
    if (Math.abs(e.pos.y - src.pos.y) > 2) continue;
    e.stunT = 0.85;
    e.scatterT = 1.1;
    e.setEmissive(0.45);
  }
}

function spatialize(node, x, y, z) {
  if (!A.ctx || !A.ctx.createPanner) {
    node.connect(A.sfx);
    return;
  }
  const p = A.ctx.createPanner();
  p.panningModel = 'HRTF';
  p.distanceModel = 'inverse';
  p.refDistance = 2.2;
  p.maxDistance = 42;
  p.rolloffFactor = 1.15;
  p.coneInnerAngle = 360;
  if (p.positionX) {
    p.positionX.value = x;
    p.positionY.value = y;
    p.positionZ.value = z;
  } else p.setPosition(x, y, z);
  node.connect(p);
  let dest = A.sfx;
  if (typeof soundOccluded === 'function' && soundOccluded(new V3(x, y, z))) {
    const lp = A.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 680;
    const og = A.ctx.createGain();
    og.gain.value = 0.42;
    p.connect(lp);
    lp.connect(og);
    og.connect(A.sfx);
    return;
  }
  p.connect(dest);
}
function updateListener() {
  if (!A.ctx || !A.ctx.listener) return;
  const L = A.ctx.listener,
    c = camera,
    f = new V3(0, 0, -1).applyQuaternion(c.quaternion),
    u = new V3(0, 1, 0).applyQuaternion(c.quaternion);
  if (L.positionX) {
    L.positionX.value = c.position.x;
    L.positionY.value = c.position.y;
    L.positionZ.value = c.position.z;
    L.forwardX.value = f.x;
    L.forwardY.value = f.y;
    L.forwardZ.value = f.z;
    L.upX.value = u.x;
    L.upY.value = u.y;
    L.upZ.value = u.z;
  } else {
    L.setPosition(c.position.x, c.position.y, c.position.z);
    L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z);
  }
}
function nearestThreats(n) {
  return enemies
    .filter((e) => !e.dead && !e.boss)
    .map((e) => ({ e, d: e.pos.distanceTo(player.pos) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, n)
    .map((x) => x.e);
}
function enemyCue(e, kind, vol) {
  if (!SFX.ok || !SFX.ok()) return;
  const near = nearestThreats(4);
  if (near.indexOf(e) < 0) return;
  updateListener();
  const t = A.ctx.currentTime,
    g = A.ctx.createGain();
  g.gain.value = 1;
  spatialize(g, e.pos.x, e.pos.y + 0.4 * e.scale, e.pos.z);
  const fast = e.type === 'fast',
    big = e.type === 'big' || e.type === 'elite';
  if (kind === 'step') {
    const f0 = fast ? 820 : big ? 210 : 520;
    tone('triangle', f0, f0 * 0.55, t, big ? 0.06 : 0.03, (big ? 0.16 : 0.1) * vol, g);
  } else if (kind === 'creak') {
    tone('sawtooth', big ? 70 : fast ? 130 : 92, big ? 40 : 54, t, 0.4, 0.12 * vol, g, 0.05, 520);
  } else if (kind === 'swing') {
    noise(t, 0.15, 0.18 * vol, 'bandpass', fast ? 900 : big ? 280 : 520, 1800, g, 1.1);
  }
}
function updateEnemyAudio() {
  if (state === 'playing') updateListener();
}

const KILLW = { last: null };
function noteWeaponKill(id) {
  KILLW.pending = id;
}
function varietyBonus() {
  const id = KILLW.pending;
  KILLW.pending = null;
  if (!id) return;
  if (KILLW.last && KILLW.last !== id) {
    const quick = id === 'pistol';
    const bonus = quick ? 25 : 10;
    G.score += bonus;
    hud.popup.textContent += quick ? '  QUICKDRAW +' + bonus : '  SWITCH +' + bonus;
  }
  KILLW.last = id;
}
function chainArc(src, dm, dir, fromPt) {
  const hits = [];
  for (const e of enemies) {
    if (e === src || e.dead || e.boss) continue;
    const d = e.pos.distanceTo(src.pos);
    if (d > 7.2 || Math.abs(e.pos.y - src.pos.y) > 2.2) continue;
    const a = new V3(src.pos.x, src.pos.y + 1.2, src.pos.z);
    const b = new V3(e.pos.x, e.pos.y + 1.2, e.pos.z);
    if (!losClear(a, b)) continue;
    hits.push({ e, d });
  }
  hits.sort((a, b) => a.d - b.d);
  for (const h of hits.slice(0, 2)) {
    const e = h.e;
    e._hitMeta = { id: 'ak', dist: h.d, hp: e.hp };
    e.hit(dm * 0.42, false, dir, 0.7);
    spawnTracer(fromPt, new V3(e.pos.x, e.pos.y + 1.2, e.pos.z), PAL.ak.glow, 0.018, 0.08);
    if (e.dead) noteWeaponKill('ak');
  }
}

function updateBeta(dt) {
  updateDirector(dt);
  updateBolts(dt);
  updateEliteFx(dt);
  updateDaily(dt);
  updateEnemyAudio(dt);
  if (typeof updateZoneReverb === 'function') updateZoneReverb();
  if (G.elitePending && enemies.filter((e) => !e.dead).length === 0 && eliteFx.rings.length === 0) {
    G.elitePending = false;
    G.eliteFight = false;
    G.intermission = 10;
    showResults(3);
  }
}

function refreshOverShare() {
  const row = $('shareRow');
  if (row) row.style.display = '';
  maybeOfferEasy();
}

function wireBetaUi() {
  const copy = $('copyBtn'),
    dl = $('dlBtn'),
    easy = $('easyOfferBtn');
  if (copy) copy.addEventListener('click', copyResults);
  if (dl) dl.addEventListener('click', downloadResultImage);
  if (easy) easy.addEventListener('click', acceptEasyOffer);
  document.querySelectorAll('#tRaw button').forEach((b) =>
    b.addEventListener('click', () => {
      PREF.rawInput = b.dataset.v === '1';
      try {
        localStorage.setItem(LS.raw, PREF.rawInput ? '1' : '0');
      } catch (e) {}
      applySettings(true);
      SFX.ui();
    }),
  );
  document.querySelectorAll('#tHaptics button').forEach((b) =>
    b.addEventListener('click', () => {
      PREF.haptics = b.dataset.v === '1';
      try {
        localStorage.setItem(LS.haptics, PREF.haptics ? '1' : '0');
      } catch (e) {}
      applySettings(true);
      SFX.ui();
    }),
  );
  wireContextLoss();
  document.querySelectorAll('#tDiff button').forEach((b) =>
    b.addEventListener('click', () => {
      saveDiff(b.dataset.v);
      applySettings(true);
      SFX.ui();
    }),
  );
  refreshContinue();
}
var BETA_READY = true;
// UI wiring runs from 09_ui.js after the title menu exists.
