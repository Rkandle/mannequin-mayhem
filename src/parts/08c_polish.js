// ================= POLISH: lived-in mall visuals, optional retro filter, pause/score/combo, gamepad, results =================
// Gameplay + intro music is the Future Club score (04_audio.js). No reactive layers, no Dark Drive, no Music Style setting.
// Ambience: noise-based fountain hiss and neon crackle removed so the soundscape stays free of those layers; visual jets/signs/arcades stay.
// ---------- score: combo multiplier + on-HUD best ----------
const COMBO = { n: 0, t: 0, mult: 1, best: 0 },
  COMBO_WIN = 4;
const HS = { best: getBest() };
function comboKill(pts) {
  if (state !== 'playing') return;
  COMBO.n = COMBO.t > 0 ? COMBO.n + 1 : 1;
  COMBO.t = COMBO_WIN;
  COMBO.mult = 1 + 0.25 * Math.min(COMBO.n - 1, 8);
  COMBO.best = Math.max(COMBO.best, COMBO.n);
  const bonus = Math.round(pts * (COMBO.mult - 1));
  if (bonus > 0) {
    G.score += bonus;
    hud.popup.textContent += '  \u00d7' + COMBO.mult;
  }
  if (typeof varietyBonus === 'function') varietyBonus();
  if (COMBO.n >= 2) {
    const el = $('combo');
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  }
}
function saveBest() {
  if (G.score > HS.best) {
    HS.best = G.score;
    setBest(G.score);
  }
}
function polishReset() {
  COMBO.n = 0;
  COMBO.t = 0;
  COMBO.mult = 1;
  COMBO.best = 0;
  HS.best = getBest();
  hideResults();
}
// ---------- per-level results card (shown during the break after a level is cleared; Enter skips ahead) ----------
const LVS = { lv: 0, t0: 0, shots: 0, hits: 0, kills: 0, score0: 0, combo: 0 },
  RES = { on: false, lv: 0 };
function levelStart(lv) {
  Object.assign(LVS, {
    lv,
    t0: G.played,
    shots: G.shots,
    hits: G.hits,
    kills: G.kills,
    score0: G.score,
    combo: 0,
  });
  COMBO.best = 0;
}
const lvBest = () => {
  try {
    const id = typeof loadDiffId === 'function' ? loadDiffId() : 'normal';
    const keyed = localStorage.getItem('mmneon_beta_lvbest_' + id);
    if (keyed) return JSON.parse(keyed) || {};
    if (id === 'normal') return JSON.parse(localStorage.getItem('mmneon_beta_lvbest') || '{}') || {};
    return {};
  } catch (e) {
    return {};
  }
};
function showResults(lv, sub) {
  const secs = Math.max(0, Math.round(G.played - LVS.t0)),
    shots = G.shots - LVS.shots,
    hits = G.hits - LVS.hits,
    acc = shots > 0 ? Math.round((100 * hits) / shots) : 0,
    kills = G.kills - LVS.kills,
    lscore = G.score - LVS.score0;
  const prev = HS.best;
  saveBest();
  const lb = lvBest(),
    prevLv = +lb[lv] || 0;
  if (lscore > prevLv) {
    lb[lv] = lscore;
    try {
      const id = typeof loadDiffId === 'function' ? loadDiffId() : 'normal';
      localStorage.setItem('mmneon_beta_lvbest_' + id, JSON.stringify(lb));
    } catch (e) {}
  }
  const fmt = (v) => Number(v).toLocaleString('en-US'),
    tile = (v, l, hl, mayhem) =>
      `<div class="st${hl ? ' hl' : ''}${mayhem ? ' mayhem' : ''}"><b>${v}</b><span>${l}</span></div>`;
  $('resEb').textContent = 'Level ' + lv + ' complete';
  $('resTitle').textContent = LEVELS[lv] ? LEVELS[lv].name : 'Level ' + lv;
  $('resStats').innerHTML =
    tile(Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), 'Time') +
    tile(acc + '%', 'Accuracy') +
    tile(kills, 'Shards (mannequins)') +
    tile(fmt(lscore), 'Level score', true) +
    tile(fmt(G.score), 'Total score') +
    tile(fmt(Math.max(HS.best, G.score)), 'Best') +
    tile(
      typeof diffNow === 'function' ? diffNow().label : 'Normal',
      'Difficulty',
      false,
      typeof loadDiffId === 'function' && loadDiffId() === 'mayhem',
    );
  $('resBest').classList.toggle('on', G.score > prev && G.score > 0);
  RES.on = true;
  RES.lv = lv;
  RES.sub = sub || '';
  RES.stats = {
    lv,
    secs,
    acc,
    kills,
    lscore,
    total: G.score,
    best: HS.best,
    comboBest: COMBO.best,
  };
  $('results').classList.add('show');
}
function hideResults() {
  RES.on = false;
  const el = $('results');
  if (el) el.classList.remove('show');
}
function continueResults() {
  if (!RES.on) return;
  if (G.intermission > 0.3) G.intermission = 0.3;
  hideResults();
}
function updatePolishHUD(dt) {
  if (COMBO.t > 0) {
    COMBO.t -= dt;
    if (COMBO.t <= 0) {
      COMBO.t = 0;
      COMBO.n = 0;
      COMBO.mult = 1;
    }
  }
  const on = COMBO.n >= 2;
  $('combo').classList.toggle('on', on);
  if (on) {
    setText($('comboX'), 'cx', '\u00d7' + COMBO.mult);
    setText($('comboN'), 'cn', COMBO.n + ' combo');
    $('comboBar').style.width = ((100 * COMBO.t) / COMBO_WIN).toFixed(1) + '%';
  }
  const b = Math.max(HS.best, G.score),
    nb = G.score > HS.best && HS.best > 0;
  setText($('bestHud'), 'hb', (nb ? 'New best ' : 'Best ') + String(b).padStart(6, '0'));
  if (last.nb !== nb) {
    last.nb = nb;
    $('bestHud').classList.toggle('new', nb);
  }
  if (RES.on) {
    const n =
      G.intermission > 0
        ? Math.ceil(G.intermission)
        : G.bossPending > 0
          ? Math.ceil(G.bossPending)
          : 0;
    setText(
      $('resNext'),
      'rn',
      RES.sub
        ? RES.sub + (n ? '  \u00b7  ' + n : '')
        : 'Next level in ' + n + '  \u00b7  Enter to continue',
    );
    if ((G.intermission <= 0 && G.bossPending <= 0) || G.boss) hideResults();
  }
}
// ---------- gamepad (standard mapping): sticks move / look, triggers fire / aim, buttons jump / reload / switch / pause; menus are navigable ----------
const PAD = {
  on: false,
  id: '',
  f: 0,
  st: 0,
  rx: 0,
  ry: 0,
  prev: [],
  firing: false,
  aiming: false,
  jump: false,
  sprint: false,
  navT: 0,
  fi: 0,
  used: false,
};
const padDz = (x, y, d = 0.18) => {
  const m = Math.hypot(x, y);
  if (m < d) return [0, 0];
  const k = Math.min(1, (m - d) / (1 - d)) / m;
  return [x * k, y * k];
};
function getPad() {
  const list = navigator.getGamepads ? navigator.getGamepads() : [];
  if (!list) return null;
  for (const g of list) if (g && g.connected !== false && g.buttons && g.axes) return g;
  return null;
}
function padFocus(list, d) {
  // move the gamepad focus within a list of elements
  if (!list.length) return null;
  PAD.fi = clamp(PAD.fi, 0, list.length - 1);
  if (d) PAD.fi = (PAD.fi + d + list.length) % list.length;
  document.querySelectorAll('.padf').forEach((e) => {
    if (e !== list[PAD.fi]) e.classList.remove('padf');
  });
  list[PAD.fi].classList.add('padf');
  if (d && list[PAD.fi].scrollIntoView) list[PAD.fi].scrollIntoView({ block: 'nearest' });
  return list[PAD.fi];
}
function padClearFocus() {
  document.querySelectorAll('.padf').forEach((e) => e.classList.remove('padf'));
}
function padUpdate(dt) {
  const gp = getPad();
  if (!gp) {
    if (PAD.on) {
      PAD.on = false;
      PAD.f = PAD.st = PAD.rx = PAD.ry = 0;
      if (PAD.firing) {
        mouseDown = false;
        PAD.firing = false;
      }
      if (PAD.aiming) {
        adsHeld = false;
        PAD.aiming = false;
      }
      if (PAD.jump) {
        keys.Space = false;
        PAD.jump = false;
      }
      padClearFocus();
    }
    return;
  }
  if (!PAD.on) {
    PAD.on = true;
    PAD.id = gp.id || 'gamepad';
    PAD.prev = [];
    toast('\ud83c\udfae GAMEPAD CONNECTED');
  }
  const B = (i) => {
      const b = gp.buttons[i];
      return !!b && (b.pressed || b.value > 0.5);
    },
    edge = (i) => B(i) && !PAD.prev[i],
    ax = (i) => +gp.axes[i] || 0;
  const [lx, ly] = padDz(ax(0), ax(1)),
    [rx, ry] = padDz(ax(2), ax(3), 0.14),
    any =
      gp.buttons.some((b, i) => B(i)) ||
      Math.abs(lx) + Math.abs(ly) + Math.abs(rx) + Math.abs(ry) > 0;
  if (any) PAD.used = true;
  PAD.navT -= dt;
  let ny = 0,
    nx = 0;
  const vy = (B(13) ? 1 : 0) - (B(12) ? 1 : 0) || (Math.abs(ly) > 0.6 ? Math.sign(ly) : 0),
    vx = (B(15) ? 1 : 0) - (B(14) ? 1 : 0) || (Math.abs(lx) > 0.6 ? Math.sign(lx) : 0);
  if (vy || vx) {
    if (PAD.navT <= 0) {
      ny = vy;
      nx = vx;
      PAD.navT = PAD.navHeld ? 0.16 : 0.34;
      PAD.navHeld = true;
    }
  } else {
    PAD.navT = 0;
    PAD.navHeld = false;
  }
  const A_ = edge(0),
    B_ = edge(1),
    START = edge(9) || edge(8);
  if (state === 'playing') {
    padClearFocus();
    PAD.f = -ly;
    PAD.st = lx;
    if (edge(10)) PAD.sprint = !PAD.sprint;
    if (Math.hypot(lx, ly) < 0.3) PAD.sprint = false;
    if (!G.cine && !G.ending) {
      const sens =
          (2.7 * (PREF.padSens || PREF.sens) * Math.tan((camera.fov * Math.PI) / 360)) /
          Math.tan((37.5 * Math.PI) / 180),
        cx = rx * Math.abs(rx),
        cy = ry * Math.abs(ry);
      player.yaw -= cx * sens * dt;
      player.pitch = clamp(
        player.pitch - cy * sens * 0.72 * dt * (PREF.invertY ? -1 : 1),
        -1.5,
        1.5,
      );
    }
    const rt = B(7),
      lt = B(6);
    if (rt && !PAD.firing) {
      mouseDown = true;
      gun.queued = true;
      gun.queuedT = 0.25;
      PAD.firing = true;
    } else if (!rt && PAD.firing) {
      mouseDown = false;
      PAD.firing = false;
    }
    if (lt !== PAD.aiming) {
      adsHeld = lt;
      PAD.aiming = lt;
    }
    const j = B(0);
    if (j !== PAD.jump) {
      keys.Space = j;
      PAD.jump = j;
    }
    if (edge(2)) startReload();
    if (edge(3) || edge(5)) selectWeapon((gun.sw ? gun.sw.to : gun.idx) + 1);
    if (edge(4)) selectWeapon((gun.sw ? gun.sw.to : gun.idx) - 1);
    if (RES.on && A_) continueResults();
    if (START && G.ending) {
      // during the ending cinematic Start skips (after 2 s) instead of pausing; A no longer skips
      skipEnding();
    } else if (START) {
      pauseGame();
      PAD.fi = 0;
    }
  } else {
    if (PAD.firing) {
      mouseDown = false;
      PAD.firing = false;
    }
    if (PAD.aiming) {
      adsHeld = false;
      PAD.aiming = false;
    }
    if (PAD.jump) {
      keys.Space = false;
      PAD.jump = false;
    }
    PAD.f = PAD.st = 0;
    PAD.sprint = false;
    const vis = (id) => $(id).classList.contains('show');
    if (vis('settings')) {
      const rows = [...document.querySelectorAll('#settings .set'), $('setBack')],
        el = padFocus(rows, ny);
      if (el && nx) {
        const r = el.querySelector('input[type=range]');
        if (r) {
          const st = (+r.max - +r.min) / 20;
          r.value = clamp(+r.value + nx * st, +r.min, +r.max);
          r.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
          const bs = [...el.querySelectorAll('button')];
          if (bs.length) {
            const i = Math.max(
              0,
              bs.findIndex((b) => b.classList.contains('on')),
            );
            bs[clamp(i + nx, 0, bs.length - 1)].click();
          }
        }
      }
      if (A_ && el === $('setBack')) {
        el.click();
        PAD.fi = 0;
      } else if (A_ && el) {
        const bs = [...el.querySelectorAll('button')];
        if (bs.length > 1 && !el.querySelector('input')) {
          const i = Math.max(
            0,
            bs.findIndex((b) => b.classList.contains('on')),
          );
          bs[(i + 1) % bs.length].click();
        }
      }
      if (B_) {
        closeSettings();
        PAD.fi = 0;
      }
    } else if (vis('controls')) {
      if (A_ || B_) menuAct('back');
    } else if (state === 'paused' && vis('pause')) {
      const el = padFocus([...document.querySelectorAll('#pause .btn')], ny);
      if (A_ && el) el.click();
      else if (B_ || START) resumeGame();
    } else if (state === 'over' && vis('over')) {
      const el = padFocus([...document.querySelectorAll('#over .btn')], ny);
      if (A_ && el) el.click();
    } else if (state === 'title') {
      padClearFocus();
      if (!menuReady) {
        if (A_ || B_ || START) unlockMenu();
      } else {
        if (ny) menuSelect(menuSel + ny, true);
        if (A_ || START) menuAct(mItems[menuSel].dataset.act);
      }
    } else if (state === 'intro' && (A_ || START)) skipIntro();
  }
  PAD.prev = gp.buttons.map((b, i) => B(i));
}
addEventListener('gamepadconnected', () => {
  PAD.used = true;
});
// ---------- retro filter: shader path when post-processing is on, CSS scanline/vignette overlay otherwise ----------
function applyRetroClass() {
  const r = !!PREF.retro,
    css = r && !POST.on;
  if (last.retro !== r) {
    last.retro = r;
    document.body.classList.toggle('retro', r);
  }
  if (last.retroCss !== css) {
    last.retroCss = css;
    document.body.classList.toggle('retro-css', css);
  }
}
// ---------- per-step hook (called from step() in every state) ----------
function polishStep(dt) {
  if (!POLISH_OK) return;
  padUpdate(dt);
  updateLivedIn(dt, G.time);
  applyRetroClass();
  if (state === 'playing') updatePolishHUD(dt);
}
var POLISH_OK = true; // frame() first runs from 08_game before this module's consts exist
