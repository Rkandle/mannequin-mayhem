// ================= NEON EDITION: settings, menu flow, loading hand-off =================
let settingsFrom = 'title',
  settingsSel = 0;
function settingsRows() {
  return [...document.querySelectorAll('#settings .set'), $('setBack')].filter(Boolean);
}
function settingsFocus(d) {
  const rows = settingsRows();
  if (!rows.length) return null;
  settingsSel = (settingsSel + (d || 0) + rows.length) % rows.length;
  rows.forEach((el, i) => el.classList.toggle('padf', i === settingsSel));
  if (rows[settingsSel].scrollIntoView) rows[settingsSel].scrollIntoView({ block: 'nearest' });
  return rows[settingsSel];
}
function settingsNudge(nx) {
  const el = settingsRows()[settingsSel];
  if (!el || !nx) return;
  const r = el.querySelector('input[type=range]');
  if (r) {
    const st = (+r.max - +r.min) / 20;
    r.value = clamp(+r.value + nx * st, +r.min, +r.max);
    r.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const bs = [...el.querySelectorAll('button')];
  if (!bs.length) return;
  const i = Math.max(
    0,
    bs.findIndex((b) => b.classList.contains('on')),
  );
  bs[clamp(i + nx, 0, bs.length - 1)].click();
}
function settingsKey(e) {
  if (e.code === 'Escape' || e.code === 'Backspace') {
    e.preventDefault();
    closeSettings();
    return;
  }
  if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    e.preventDefault();
    settingsFocus(1);
  } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
    e.preventDefault();
    settingsFocus(-1);
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    e.preventDefault();
    settingsNudge(1);
  } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    e.preventDefault();
    settingsNudge(-1);
  } else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') {
    e.preventDefault();
    const el = settingsRows()[settingsSel];
    if (el === $('setBack')) el.click();
    else settingsNudge(1);
  }
}
function applySettings(save) {
  if (A.master) A.master.gain.value = A.muted ? 0 : PREF.vol;
  if (A.sfx) A.sfx.gain.value = PREF.sfx;
  if (A.music) {
    A.music.gain.cancelScheduledValues(0);
    A.music.gain.value = musicLevel();
  }
  if (PREF.quality === 'auto') {
    if (save) applyQuality(0);
  } else applyQuality(+PREF.quality);
  $('oSens').textContent = Number(PREF.sens).toFixed(2) + '×';
  if ($('oPadSens')) $('oPadSens').textContent = Number(PREF.padSens || 1).toFixed(2) + '×';
  $('oVol').textContent = Math.round(PREF.vol * 100) + '%';
  $('oMus').textContent = Math.round(PREF.music * 100) + '%';
  $('oSfx').textContent = Math.round(PREF.sfx * 100) + '%';
  $('oQual').textContent =
    PREF.quality === 'auto'
      ? 'Auto · ' + ['High', 'Medium', 'Low', 'Lowest'][POST.quality]
      : ['High', 'Medium', 'Low'][+PREF.quality];
  $('sSens').value = PREF.sens;
  if ($('sPadSens')) $('sPadSens').value = PREF.padSens || 1;
  document
    .querySelectorAll('#tRaw button')
    .forEach((b) => b.classList.toggle('on', (b.dataset.v === '1') === !!PREF.rawInput));
  document
    .querySelectorAll('#tHaptics button')
    .forEach((b) => b.classList.toggle('on', (b.dataset.v === '1') === !!PREF.haptics));
  $('sVol').value = PREF.vol;
  $('sMus').value = PREF.music;
  $('sSfx').value = PREF.sfx;
  for (const [id, v] of [
    ['tInvert', PREF.invertY],
    ['tSkip', PREF.skipIntro],
    ['tRetro', PREF.retro],
  ])
    document
      .querySelectorAll('#' + id + ' button')
      .forEach((b) => b.classList.toggle('on', (b.dataset.v === '1') === !!v));
  document
    .querySelectorAll('#sQual button')
    .forEach((b) => b.classList.toggle('on', b.dataset.q === String(PREF.quality)));
  document
    .querySelectorAll('#tDiff button')
    .forEach((b) => b.classList.toggle('on', b.dataset.v === (PREF.difficulty || loadDiffId())));
  const diff = typeof diffNow === 'function' ? diffNow() : null;
  if ($('diffDesc') && diff) $('diffDesc').textContent = diff.desc || '';
  if ($('diffHud') && diff) {
    $('diffHud').textContent = diff.label;
    $('diffHud').classList.toggle('mayhem', diff.id === 'mayhem');
  }
  if (typeof HS !== 'undefined' && typeof getBest === 'function') HS.best = getBest();
  if (typeof refreshBest === 'function') refreshBest();
  applyRetroClass();
  if (save) savePrefs();
}
function openSettings() {
  settingsFrom = state === 'paused' ? 'pause' : state === 'over' ? 'over' : 'title';
  applySettings(false);
  showScreen('settings');
  settingsSel = 0;
  settingsFocus(0);
  SFX.ui();
}
function closeSettings() {
  showScreen(settingsFrom);
  SFX.ui();
}
function quitToTitle() {
  if (state === 'playing' || state === 'paused') saveBest();
  state = 'title';
  mouseDown = false;
  adsHeld = false;
  for (const k in keys) keys[k] = false;
  cleanFightState();
  player.vel.set(0, 0, 0);
  player.shake = 0;
  player.health = 100;
  Object.assign(G, {
    wave: 0,
    level: 0,
    score: 0,
    kills: 0,
    toSpawn: 0,
    spawnT: 0,
    intermission: 0,
    startDelay: 0,
    shots: 0,
    hits: 0,
    heads: 0,
    played: 0,
    boss: false,
    bossPending: 0,
    bossDefeated: false,
    cine: null,
    ending: null,
    won: false,
    levelSnap: null,
  });
  for (const w of WDEF) {
    w.st.mag = w.mag;
    w.st.res = w.res0;
  }
  Object.assign(gun, {
    idx: 0,
    fireCd: 0,
    kick: 0,
    bloom: 0,
    ads: 0,
    flashT: 0,
    recoil: 0,
    sprint: 0,
    reloading: false,
    sw: null,
    swapK: 0,
    queued: false,
    sinceShot: 9,
    heat: 0,
  });
  SCOPE_EL.style.display = 'none';
  spawnTitleDisplay();
  refreshBest();
  showScreen('title');
  LIGHTS.power = 1;
  playTrack(MENU_TRACK);
  menuSelect(0, false);
  if (A.music) {
    A.music.gain.cancelScheduledValues(0);
    A.music.gain.value = musicLevel();
  }
  polishReset();
  if (typeof DAILY !== 'undefined') {
    DAILY.on = false;
    DAILY.keep = false;
  }
  if (typeof clearDailySeed === 'function') clearDailySeed();
  if (typeof refreshContinue === 'function') refreshContinue();
  if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
}
$('sSens').addEventListener('input', (e) => {
  PREF.sens = +e.target.value;
  applySettings(true);
});
if ($('sPadSens'))
  $('sPadSens').addEventListener('input', (e) => {
    PREF.padSens = +e.target.value;
    applySettings(true);
  });
$('sVol').addEventListener('input', (e) => {
  PREF.vol = +e.target.value;
  applySettings(true);
});
$('sMus').addEventListener('input', (e) => {
  PREF.music = +e.target.value;
  applySettings(true);
});
$('sSfx').addEventListener('input', (e) => {
  PREF.sfx = +e.target.value;
  applySettings(true);
});
$('sSfx').addEventListener('change', () => SFX.select());
document.querySelectorAll('#tInvert button').forEach((b) =>
  b.addEventListener('click', () => {
    PREF.invertY = b.dataset.v === '1';
    applySettings(true);
    SFX.ui();
  }),
);
document.querySelectorAll('#tSkip button').forEach((b) =>
  b.addEventListener('click', () => {
    PREF.skipIntro = b.dataset.v === '1';
    applySettings(true);
    SFX.ui();
  }),
);
document.querySelectorAll('#tRetro button').forEach((b) =>
  b.addEventListener('click', () => {
    PREF.retro = b.dataset.v === '1';
    applySettings(true);
    SFX.ui();
  }),
);
// ---- main menu: "press any key" gate, keyboard + mouse navigation, hover/select sounds ----
const MENU_TRACK = 7,
  mItems = [...document.querySelectorAll('#mItems .mi')];
let menuReady = false,
  menuSel = 0,
  menuAt = 0,
  menuBusy = false;
function menuSelect(i, snd) {
  menuSel = (i + mItems.length) % mItems.length;
  mItems.forEach((b, k) => b.classList.toggle('sel', k === menuSel));
  if (snd) SFX.hover();
}
function unlockMenu() {
  if (menuReady) return;
  menuReady = true;
  menuAt = performance.now();
  initAudio();
  playTrack(MENU_TRACK, 1.5);
  SFX.select();
  $('title').classList.add('ready');
  menuSelect(0, false);
}
function menuAct(act) {
  if (!menuReady || menuBusy) return;
  if (act === 'start') {
    startFromMenu();
  } else if (act === 'continue') {
    SFX.menuStart();
    continueGame();
  } else if (act === 'daily') {
    SFX.menuStart();
    startDaily();
  } else if (act === 'controls') {
    SFX.select();
    showScreen('controls');
  } else if (act === 'settings') {
    openSettings();
    SFX.select();
  } else if (act === 'back') {
    SFX.select();
    showScreen('title');
  }
}
function startFromMenu() {
  if (menuBusy || state !== 'title') return;
  initAudio();
  if (PREF.skipIntro) {
    SFX.menuStart();
    startGame();
    return;
  }
  menuBusy = true;
  SFX.menuStart();
  const f = $('iFade'),
    I = $('intro');
  I.classList.add('on');
  f.style.transition = 'opacity .6s ease';
  f.style.opacity = '1';
  setTimeout(() => {
    menuBusy = false;
    if (state === 'title') startIntro();
    else {
      I.classList.remove('on');
    }
  }, 650);
}
mItems.forEach((b, i) => {
  b.addEventListener('mouseenter', () => {
    if (menuReady && menuSel !== i) menuSelect(i, true);
  });
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', () => {
    if (performance.now() - menuAt > 250) menuAct(b.dataset.act);
  });
});
document
  .querySelectorAll('#controls [data-act]')
  .forEach((b) => b.addEventListener('click', () => menuAct(b.dataset.act)));
document.querySelectorAll('#title .btn, #controls .btn, #settings .btn').forEach((b) =>
  b.addEventListener('mouseenter', () => {
    if (menuReady && state === 'title' && !b.classList.contains('mi')) SFX.hover();
  }),
);
addEventListener('pointerdown', () => {
  if (state === 'title' && !menuReady) unlockMenu();
});
addEventListener('keydown', (e) => {
  if (state !== 'title' || e.metaKey || e.ctrlKey || e.altKey) return;
  if (!menuReady) {
    if (!['Tab', 'ShiftLeft', 'ShiftRight', 'F5', 'F11', 'F12'].includes(e.code)) {
      unlockMenu();
      if (e.code === 'Space' || e.code === 'Enter') e.preventDefault();
    }
    return;
  }
  const vis = ['controls', 'settings'].find((s) => $(s).classList.contains('show'));
  if (vis) {
    if ((e.code === 'Escape' || e.code === 'Backspace') && vis !== 'settings') {
      e.preventDefault();
      menuAct('back');
    } else if (vis === 'settings') {
      settingsKey(e);
    }
    return;
  }
  if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    e.preventDefault();
    menuSelect(menuSel + 1, true);
  } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
    e.preventDefault();
    menuSelect(menuSel - 1, true);
  } else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) {
      menuAct(mItems[menuSel].dataset.act);
    }
  }
});
document.querySelectorAll('#sQual button').forEach((b) =>
  b.addEventListener('click', () => {
    PREF.quality = b.dataset.q === 'auto' ? 'auto' : +b.dataset.q;
    applySettings(true);
    SFX.ui();
  }),
);
$('settingsBtn').addEventListener('click', openSettings);
$('pSettingsBtn').addEventListener('click', openSettings);
$('setBack').addEventListener('click', closeSettings);
$('quitBtn').addEventListener('click', () => {
  SFX.ui();
  quitToTitle();
});
$('menuBtn').addEventListener('click', () => {
  SFX.ui();
  quitToTitle();
});
addEventListener('keydown', (e) => {
  if (!$('settings').classList.contains('show')) return;
  if (state === 'title') return;
  settingsKey(e);
});
// first interaction on the title screen starts the title track (browsers require a gesture before audio)
applySettings(false);
Object.assign(debugApi, {
  retroUniform: () => (matFinal ? matFinal.uniforms.uRetro.value : -1),
  COMBO,
  HS,
  RES,
  LVS,
  PAD,
  showResults,
  continueResults,
  comboKill,
  saveBest,
  ARCADES,
  HUMS,
  LIVED,
  padUpdate,
  PREF,
  BETA,
  LS,
  DIFFS,
  eliteFx,
  diffMul,
  DAILY,
  bolts,
  DIR,
  diffNow,
  saveDiff,
  continueGame,
  startDaily,
  copyResults,
  resultText,
  persistSave,
  readSave,
  MELEE_CAP,
  BOOT,
  WARM,
  pulseHaptic,
  warmGameplay,
  REFL,
  soundOccluded,
  audioZone,
  routeStereo,
  enemyCue,
  applySettings,
  openSettings,
  closeSettings,
  quitToTitle,
  NM,
  PAL,
  shards: confetti,
  tracers,
  TRACKS,
  playTrack,
  musicTick,
  musicLevel,
  DW,
  INTRO,
  startIntro,
  skipIntro,
  finishIntro,
  startFromMenu,
  unlockMenu,
  menuAct,
  menuSelect,
  MENU_TRACK,
  LIGHTS,
});
Object.defineProperty(debugApi, 'menuReady', { get: () => menuReady });
Object.defineProperty(debugApi, 'menuSel', { get: () => menuSel });
Object.defineProperty(debugApi, 'menuBusy', { get: () => menuBusy });
if (typeof wireBetaUi === 'function') wireBetaUi();
if (typeof refreshContinue === 'function') refreshContinue();
debugApi.normalFixes = fixSceneNormals(scene, wScene);
debugApi.fixSceneNormals = () => fixSceneNormals(scene, wScene);
if (DEBUG_MODE) window.__game = debugApi;
if (DEBUG_MODE) {
  debugApi.betaAssets = () => {
    let light = 0,
      uv2 = 0,
      interior = 0,
      kit = 0;
    scene.traverse((o) => {
      if (o.material && o.material.lightMap) light++;
      if (o.geometry && o.geometry.attributes && o.geometry.attributes.uv2) uv2++;
      if (o.userData && o.userData.interior) interior++;
      if (o.isInstancedMesh && o.userData && o.userData.dynamic) kit++;
    });
    return { light, uv2, interior, kit, env: !!window.__betaEnv, audio: typeof BETA_AUDIO !== 'undefined' && BETA_AUDIO.ready };
  };
}
$('loadMsg').textContent = 'Ready';
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    $('loading').classList.add('done');
    debugApi.ready = true;
  }),
);
