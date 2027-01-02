// v17 tests: lived-in mall, retro filter, pause menu, score/combo/best, level results, gamepad. Music is the v16 Future Club score. Run:  node src/test17.js
const { chromium } = require('playwright-core');
let pass = 0,
  fail = 0;
const ok = (c, m) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  c ? pass++ : fail++;
};
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file://' + path.join(ROOT, process.argv[2] || 'index.html') + '?debug';
(async () => {
  const b = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
  const ctx = await b.newContext({ viewport: { width: 960, height: 540 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  const load = async () => {
    await p.goto(URL, { timeout: 120000 });
    await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 120000 });
    await p.evaluate(() => {
      window.__noAutoQ = true;
    });
  };
  const sh = (id) => p.evaluate((id) => document.getElementById(id).classList.contains('show'), id);
  // GitHub-hosted runners render with software WebGL and are slower, so CI gets 4x the wait budget
  const W = (fn, arg, t = 8000) =>
    p.waitForFunction(fn, arg, { timeout: process.env.CI ? t * 4 : t });
  const steps = (n, dt = 1 / 60) =>
    p.evaluate(
      ([n, dt]) => {
        for (let i = 0; i < n; i++) __game.step(dt, true);
      },
      [n, dt],
    );
  await p.goto(URL, { timeout: 120000 });
  await p.evaluate(() => localStorage.clear());
  await load();
  // ---- 1. defaults ----
  const D = await p.evaluate(() => ({
    retro: __game.PREF.retro,
    style: __game.PREF.musicStyle,
    body: document.body.className,
    ver: document.querySelector('.ver').textContent,
    menu: [...document.querySelectorAll('#mItems .mi')]
      .filter((e) => !e.hidden && e.style.display !== 'none')
      .map((e) => e.textContent.trim()),
    hasStyle: !!document.getElementById('tMusic'),
  }));
  ok(D.retro === false && !/retro/.test(D.body), 'retro filter is OFF by default');
  ok(!D.hasStyle && D.style == null, 'Music Style option is gone; no musicStyle pref');
  ok(/v17/.test(D.ver), 'version label reads v17');
  ok(
    /start/i.test(D.menu[0]) &&
      /controls/i.test(D.menu[1]) &&
      /settings/i.test(D.menu[2]) &&
      D.menu.some((x) => /daily/i.test(x)),
    'main menu is Start Game / Controls / Settings plus beta items: ' + D.menu.join(' | '),
  );
  // ---- 1b. Controls page KEYBOARD heading matches GAMEPAD and ARSENAL ----
  await p.evaluate(() => {
    __game.unlockMenu();
    __game.menuAct('controls');
  });
  const KB = await p.evaluate(() => {
    const root = document.getElementById('controls');
    const hs = [...root.querySelectorAll('h4')];
    const find = (re) => hs.find((h) => re.test(h.textContent));
    const kb = find(/keyboard/i),
      gp = find(/gamepad/i),
      ar = find(/arsenal/i);
    const keys = root.querySelector('.keys:not(.pad)');
    const props = [
      'fontFamily',
      'fontSize',
      'fontWeight',
      'fontStyle',
      'lineHeight',
      'color',
      'letterSpacing',
      'textTransform',
      'textShadow',
      'textDecoration',
      'textDecorationLine',
      'border',
      'borderBottom',
      'borderTop',
      'borderLeft',
      'borderRight',
      'boxShadow',
      'margin',
      'marginTop',
      'marginBottom',
      'marginLeft',
      'marginRight',
      'padding',
      'paddingTop',
      'paddingBottom',
      'opacity',
      'textAlign',
      'background',
      'backgroundColor',
      'backgroundImage',
      'filter',
      'outline',
      'webkitTextStroke',
      'textUnderlineOffset',
    ];
    const cs = (el) => {
      const s = getComputedStyle(el);
      const o = { tag: el.tagName, className: el.className };
      for (const k of props) o[k] = s[k];
      return o;
    };
    const styles = { Keyboard: kb && cs(kb), Gamepad: gp && cs(gp), Arsenal: ar && cs(ar) };
    const diffs = [];
    for (const name of ['Gamepad', 'Arsenal']) {
      const a = styles.Keyboard,
        b = styles[name];
      if (!a || !b) {
        diffs.push('missing ' + name);
        continue;
      }
      for (const k of ['tag', 'className', ...props])
        if (String(a[k]) !== String(b[k])) diffs.push(name + '.' + k + ': ' + a[k] + ' vs ' + b[k]);
    }
    const before =
      !!(kb && keys) && !!(kb.compareDocumentPosition(keys) & Node.DOCUMENT_POSITION_FOLLOWING);
    const display = (el) =>
      el && getComputedStyle(el).textTransform === 'uppercase'
        ? el.textContent.trim().toUpperCase()
        : el && el.textContent.trim();
    return {
      n: hs.length,
      labels: hs.map(display),
      kb: display(kb),
      gp: display(gp),
      ar: display(ar),
      before,
      diffs,
      k: styles.Keyboard,
    };
  });
  ok(
    KB.kb === 'KEYBOARD' &&
      KB.before &&
      KB.n === 3 &&
      KB.labels &&
      KB.labels[0] === 'KEYBOARD' &&
      KB.labels[1] === 'GAMEPAD' &&
      KB.labels[2] === 'ARSENAL',
    'KEYBOARD heading exists, comes before the keyboard controls, and sits with GAMEPAD and ARSENAL (' +
      (KB.labels && KB.labels.join(' / ')) +
      ')',
  );
  ok(
    KB.diffs && KB.diffs.length === 0,
    'KEYBOARD computed style matches GAMEPAD and ARSENAL on type, font, size, weight, color, letter-spacing, uppercase, text-shadow, decoration, border and margins' +
      (KB.diffs && KB.diffs.length ? ' (' + KB.diffs.join('; ') + ')' : ''),
  );
  await p.evaluate(() => __game.menuAct('back'));
  // ---- 2. retro toggle persists + no console errors with it on (High = shader path, Low = CSS fallback) ----
  await p.evaluate(() => {
    __game.unlockMenu();
    __game.openSettings();
  });
  await p.click('#tRetro [data-v="1"]');
  const R1 = await p.evaluate(() => {
    __game.doRender();
    return {
      pref: __game.PREF.retro,
      ls: JSON.parse(localStorage.getItem('mmneon_beta_prefs')).retro,
      body: document.body.className,
      u: __game.retroUniform(),
    };
  });
  ok(R1.pref === true && R1.ls === true, 'retro toggle saves to localStorage');
  ok(
    /\bretro\b/.test(R1.body) && R1.u === 1,
    'retro on: body class + post-process uniform active (uRetro=' + R1.u + ')',
  );
  await load();
  const R2 = await p.evaluate(() => ({
    pref: __game.PREF.retro,
    on: document.querySelector('#tRetro .on').dataset.v,
    body: document.body.className,
  }));
  ok(
    R2.pref === true && R2.on === '1' && /\bretro\b/.test(R2.body),
    'retro setting persists across a reload',
  );
  const e0 = errs.length;
  await p.evaluate(() => {
    __game.startGame(true);
    __game.G.startDelay = 1e9;
  });
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    __game.PREF.quality = 2;
    __game.applySettings(false);
  });
  await p.waitForTimeout(800);
  const R3 = await p.evaluate(() => ({
    css: document.body.classList.contains('retro-css'),
    post: __game.POST.on,
    disp: getComputedStyle(document.getElementById('retroCss')).display,
  }));
  ok(
    !R3.post && R3.css && R3.disp === 'block',
    'retro on Low quality (no post-processing) falls back to a CSS scanline overlay',
  );
  ok(errs.length === e0, 'no console errors while playing with the retro filter on (High + Low)');
  await p.evaluate(() => {
    __game.PREF.quality = 'auto';
    __game.applySettings(true);
    __game.openSettings();
  });
  await p.click('#tRetro [data-v="0"]');
  ok(
    await p.evaluate(
      () =>
        !__game.PREF.retro &&
        !/retro/.test(document.body.className) &&
        !JSON.parse(localStorage.getItem('mmneon_beta_prefs')).retro,
    ),
    'retro toggle turns back off (and saves)',
  );
  await p.evaluate(() => __game.closeSettings());
  // ---- 5. lived-in mall ---- (music is the v16 Future Club score; no reactive layers / Dark Drive)
  const LV = await p.evaluate(() => {
    const g = __game;
    let env = 0;
    g.scene.traverse((o) => {
      if (o.material && o.material.envMap && o.material.roughness < 0.7) env++;
    });
    return {
      arc: g.ARCADES.length,
      hums: g.HUMS.length,
      jets: !!g.LIVED.jets,
      arcM: !!g.LIVED.arc,
      pools: !!g.LIVED.pools,
      env,
    };
  });
  ok(
    LV.arc > 0 && LV.arcM,
    'arcade cabinets with glowing screens are placed (' + LV.arc + ' arcade fronts)',
  );
  ok(LV.hums > 5, 'flickering signs and tubes are placed (' + LV.hums + ' sources)');
  ok(LV.jets, 'fountain jets are visible');
  ok(
    LV.pools && LV.env > 0,
    'skylight haze pools + glossy env-mapped floors (' + LV.env + ' meshes)',
  );
  // ---- 6. pause menu ----
  await p.evaluate(() => {
    const g = __game;
    if (g.state !== 'playing') {
      g.startGame(true);
      g.G.startDelay = 1e9;
    }
  });
  await p.waitForTimeout(300);
  await p.keyboard.press('KeyP');
  ok((await p.evaluate(() => __game.state === 'paused')) && (await sh('pause')), 'P pauses');
  const PBT = await p.evaluate(() =>
    [...document.querySelectorAll('#pause .btn')].map((b) => b.textContent.trim()),
  );
  ok(PBT.join('|') === 'Resume|Restart Level|Settings|Main Menu', 'pause menu: ' + PBT.join(' / '));
  await p.waitForTimeout(350);
  await p.keyboard.press('Escape');
  ok(await p.evaluate(() => __game.state === 'playing'), 'Esc resumes from pause');
  await p.evaluate(() => {
    if (document.pointerLockElement) document.exitPointerLock();
  });
  await p.waitForTimeout(250);
  await p.evaluate(() => {
    if (__game.state === 'paused') __game.resumeGame(true);
  });
  await p.keyboard.press('Escape');
  ok(
    await p.evaluate(() => __game.state === 'paused'),
    'Esc pauses when the mouse is not captured',
  );
  await p.keyboard.press('Escape');
  ok(
    await p.evaluate(() => __game.state === 'paused'),
    'the same Esc that released the mouse does not instantly resume',
  );
  await p.waitForTimeout(700);
  await p.click('#resumeBtn');
  ok(await p.evaluate(() => __game.state === 'playing'), 'Resume button resumes');
  await p.evaluate(() => {
    const g = __game;
    g.G.startDelay = 0.01;
  });
  // wait until level 1 has actually started (snapshot taken); a fixed 500 ms wait can be less than one frame on slow software WebGL
  await W(() => __game.G.level === 1 && !!__game.G.levelSnap);
  await p.evaluate(() => {
    const g = __game;
    g.G.score = 4321;
    g.player.health = 40;
    g.pauseGame();
  });
  await p.waitForTimeout(700);
  await p.evaluate(() => document.getElementById('pRestartBtn').click());
  await W(
    () =>
      __game.state === 'playing' &&
      __game.player.health === 100 &&
      __game.G.score === 0 &&
      __game.G.level === 1,
  );
  ok(
    await p.evaluate(
      () =>
        __game.state === 'playing' &&
        __game.player.health === 100 &&
        __game.G.score === 0 &&
        __game.G.level === 1,
    ),
    'Restart Level restores the level start (health, score)',
  );
  await p.evaluate(() => __game.pauseGame());
  await p.waitForTimeout(700);
  await p.evaluate(() => document.getElementById('pSettingsBtn').click());
  ok(await sh('settings'), 'pause > Settings opens settings');
  await p.waitForTimeout(700);
  await p.evaluate(() => document.getElementById('setBack').click());
  ok(await sh('pause'), 'settings Done returns to pause');
  await p.waitForTimeout(700);
  await p.evaluate(() => document.getElementById('quitBtn').click());
  await W(() => __game.state === 'title');
  ok(await sh('title'), 'pause > Main Menu returns to the title');
  // ---- 7. score, combo, high score ----
  await p.evaluate(() => {
    localStorage.removeItem('mmneon_beta_best');
    localStorage.removeItem('mmneon_beta_best_normal');
  });
  await load();
  const C1 = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    const s0 = g.G.score;
    const V = g.camera.position.clone().set(0, 0, 1);
    const es = [0, 1, 2].map((k) =>
      g.spawnAt(g.player.pos.x - 8, g.player.pos.y, g.player.pos.z + k * 2 - 2),
    );
    g.step(1 / 60, true);
    es.forEach((e) => {
      e.hit(1e6, false, V.clone(), 1);
      g.step(1 / 60, true);
    });
    return {
      n: g.COMBO.n,
      mult: g.COMBO.mult,
      gained: g.G.score - s0,
      on: document.getElementById('combo').classList.contains('on'),
      x: document.getElementById('comboX').textContent,
    };
  });
  ok(
    C1.n === 3 && C1.mult === 1.5 && C1.gained === 100 + 125 + 150,
    'combo: 3 quick shatters = x1.5 and bonus points (' + C1.gained + ')',
  );
  ok(C1.on && C1.x === '\u00d71.5', 'combo counter shows on the HUD');
  ok(
    await p.evaluate(() => {
      const g = __game;
      for (let i = 0; i < 4.2 * 60; i++) g.step(1 / 60, true);
      return g.COMBO.n === 0 && !document.getElementById('combo').classList.contains('on');
    }),
    'combo expires after 4 s without a shatter',
  );
  const H1 = await p.evaluate(() => {
    const g = __game;
    g.G.score = 12345;
    g.step(1 / 60, true);
    const hud = document.getElementById('bestHud').textContent;
    g.saveBest();
    return {
      hud,
      ls: +(localStorage.getItem('mmneon_beta_best_normal') || localStorage.getItem('mmneon_beta_best')),
    };
  });
  ok(
    /012345/.test(H1.hud) && H1.ls === 12345,
    'high score shown on the HUD and saved to localStorage (' + H1.hud + ')',
  );
  await p.evaluate(() => {
    __game.manual = false;
    __game.quitToTitle();
  });
  await load();
  ok(
    await p.evaluate(
      () =>
        /12,345/.test(document.getElementById('bestTitle').textContent) && __game.HS.best === 12345,
    ),
    'high score persists across a reload',
  );
  // ---- 8. level results screen ----
  const RS = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    for (let i = 0; i < 120; i++) g.step(1 / 60, true); // start delay -> wave 1 (level 1)
    g.G.wave = 2;
    g.G.toSpawn = 0;
    g.G.shots += 10;
    g.G.hits += 7;
    const V = g.camera.position.clone().set(0, 0, 1);
    for (const e of [...g.enemies]) if (!e.dead) e.hit(1e6, false, V.clone(), 1);
    let n = 0;
    while (!g.RES.on && n++ < 600) g.step(1 / 60, true);
    return {
      on: g.RES.on,
      show: document.getElementById('results').classList.contains('show'),
      txt: document.getElementById('results').textContent,
      vis:
        getComputedStyle(document.getElementById('results')).visibility +
        '/' +
        getComputedStyle(document.getElementById('hud')).visibility +
        '/' +
        document.getElementById('hud').className,
      st: g.RES.stats,
      lb: JSON.parse(
        localStorage.getItem('mmneon_beta_lvbest_normal') || localStorage.getItem('mmneon_beta_lvbest') || '{}',
      ),
    };
  });
  ok(RS.on && RS.show, 'results card appears after clearing a level');
  ok(
    /time/i.test(RS.txt) &&
      /accuracy/i.test(RS.txt) &&
      /shards/i.test(RS.txt) &&
      /best/i.test(RS.txt) &&
      /score/i.test(RS.txt),
    'results show time, accuracy, shards, score and best (' +
      RS.vis +
      '): ' +
      RS.txt.replace(/\s+/g, ' ').slice(0, 200),
  );
  ok(
    RS.st && RS.st.acc === 70 && RS.st.kills > 0 && RS.st.lscore > 0 && RS.lb[1] === RS.st.lscore,
    'results stats are right (acc ' +
      (RS.st && RS.st.acc) +
      '%, ' +
      (RS.st && RS.st.kills) +
      ' shards) and the level best is saved',
  );
  await p.keyboard.press('Enter');
  const RS2 = await p.evaluate(() => {
    const g = __game;
    for (let i = 0; i < 60; i++) g.step(1 / 60, true);
    return { on: g.RES.on, lv: g.G.level, w: g.G.wave };
  });
  ok(!RS2.on && RS2.lv === 2 && RS2.w === 3, 'Enter continues to the next level');
  const RS3 = await p.evaluate(() => {
    const g = __game;
    g.G.wave = g.FINAL_WAVE;
    g.G.level = 5;
    g.G.toSpawn = 0;
    for (const e of [...g.enemies])
      if (!e.dead) e.hit(1e6, false, g.camera.position.clone().set(0, 0, 1), 1);
    let n = 0;
    while (!g.RES.on && n++ < 600) g.step(1 / 60, true);
    const r = {
      on: g.RES.on,
      pend: g.G.bossPending > 0,
      txt: document.getElementById('resNext').textContent,
    };
    let k = 0;
    while (!g.G.boss && k++ < 900) g.step(1 / 60, true);
    r.boss = g.G.boss;
    r.after = g.RES.on;
    return r;
  });
  ok(
    RS3.on && RS3.pend && /something huge/i.test(RS3.txt),
    'level 5 results lead into the boss warning',
  );
  ok(RS3.boss && !RS3.after, 'boss fight still starts after the level-5 results');
  await p.evaluate(() => {
    __game.manual = false;
    __game.quitToTitle();
  });
  // ---- 9. gamepad (mocked Gamepad API) ----
  await p.evaluate(() => {
    const pad = (window.__pad = {
      id: 'Mock Pad (STANDARD GAMEPAD)',
      index: 0,
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    });
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [pad, null, null, null],
      configurable: true,
    });
    window.__btn = (i, v) => {
      pad.buttons[i].pressed = !!v;
      pad.buttons[i].value = v ? 1 : 0;
    };
    __game.manual = true;
  });
  const tap = async (i, n = 2) => {
    await p.evaluate((i) => {
      __btn(i, 1);
      __game.step(1 / 60, true);
      __btn(i, 0);
      __game.step(1 / 60, true);
    }, i);
  };
  await load();
  await p.evaluate(() => {
    const pad = (window.__pad = {
      id: 'Mock Pad (STANDARD GAMEPAD)',
      index: 0,
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    });
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [pad, null, null, null],
      configurable: true,
    });
    window.__btn = (i, v) => {
      pad.buttons[i].pressed = !!v;
      pad.buttons[i].value = v ? 1 : 0;
    };
    __game.manual = true;
    __game.step(1 / 60, true);
  });
  ok(await p.evaluate(() => __game.PAD.on), 'gamepad detected');
  await tap(0);
  ok(await p.evaluate(() => __game.menuReady), 'pad A unlocks the title menu');
  await tap(13);
  ok(await p.evaluate(() => __game.menuSel === 1), 'pad d-pad down moves the menu selection');
  await tap(0);
  ok(await sh('controls'), 'pad A opens the selected item (Controls)');
  await tap(1);
  ok(await sh('title'), 'pad B goes back');
  await tap(13);
  await tap(0);
  ok(await sh('settings'), 'pad opens Settings');
  const PS = await p.evaluate(() => {
    const g = __game,
      rows = [...document.querySelectorAll('#settings .set')],
      i = rows.findIndex((r) => r.querySelector('#tRetro'));
    for (let k = 0; k < i; k++) {
      __btn(13, 1);
      g.step(1 / 60, true);
      __btn(13, 0);
      g.step(1 / 60, true);
    }
    const foc = document.querySelector('.padf');
    __btn(15, 1);
    g.step(1 / 60, true);
    __btn(15, 0);
    g.step(1 / 60, true);
    return { foc: foc && !!foc.querySelector('#tRetro'), retro: g.PREF.retro };
  });
  ok(
    PS.foc && PS.retro === true,
    'pad navigates settings rows and d-pad right flips a toggle (retro on)',
  );
  await p.evaluate(() => {
    __game.PREF.retro = false;
    __game.applySettings(true);
  });
  await tap(1);
  ok(await sh('title'), 'pad B closes settings');
  await p.evaluate(() => {
    __game.startGame(true);
    __game.G.startDelay = 1e9;
    __game.step(1 / 60, true);
  });
  const G1 = await p.evaluate(() => {
    const g = __game,
      p0 = g.player.pos.clone(),
      y0 = g.player.yaw;
    __pad.axes[1] = -1;
    for (let i = 0; i < 40; i++) g.step(1 / 60, true);
    __pad.axes[1] = 0;
    const fw = new p0.constructor(-Math.sin(y0), 0, -Math.cos(y0)),
      d = g.player.pos.clone().sub(p0);
    __pad.axes[2] = 1;
    for (let i = 0; i < 20; i++) g.step(1 / 60, true);
    __pad.axes[2] = 0;
    g.step(1 / 60, true);
    return { fwd: d.dot(fw), yaw: g.player.yaw - y0 };
  });
  ok(G1.fwd > 1, 'left stick moves the player forward (' + G1.fwd.toFixed(2) + ' m)');
  ok(G1.yaw < -0.2, 'right stick turns the view (' + G1.yaw.toFixed(2) + ' rad)');
  const G2 = await p.evaluate(() => {
    const g = __game,
      s0 = g.G.shots;
    __btn(7, 1);
    for (let i = 0; i < 30; i++) g.step(1 / 60, true);
    __btn(7, 0);
    g.step(1 / 60, true);
    return g.G.shots - s0;
  });
  ok(G2 > 0, 'right trigger fires (' + G2 + ' shots)');
  const G3 = await p.evaluate(() => {
    const g = __game,
      i0 = g.gun.idx;
    __btn(3, 1);
    g.step(1 / 60, true);
    __btn(3, 0);
    for (let i = 0; i < 60; i++) g.step(1 / 60, true);
    return [i0, g.gun.idx];
  });
  ok(G3[1] !== G3[0], 'Y switches weapon');
  await tap(9);
  ok(await p.evaluate(() => __game.state === 'paused'), 'Start pauses');
  await tap(13);
  ok(
    await p.evaluate(
      () =>
        document.querySelector('#pause .btn.padf') &&
        document.querySelector('#pause .btn.padf').id === 'pRestartBtn',
    ),
    'pad navigates the pause menu',
  );
  await tap(1);
  ok(await p.evaluate(() => __game.state === 'playing'), 'B resumes from pause');
  await p.evaluate(() => {
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [null, null, null, null],
      configurable: true,
    });
    __game.step(1 / 60, true);
    __game.manual = false;
  });
  ok(await p.evaluate(() => !__game.PAD.on && __game.PAD.f === 0), 'pad disconnect is handled');
  // ---- 10. small mall trees are solid (walk + jump); navigation still works ----
  const TR = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    const trees = g.TREES,
      R = g.TREE_R,
      H = g.TREE_H,
      pr = g.player.r;
    if (!trees || !trees.length) return { n: 0 };
    const t =
      trees.find((p) => p[2] === 0 && Math.abs(p[0] + 8) < 0.01 && Math.abs(p[1]) < 0.01) ||
      trees.find((p) => p[2] === 0);
    const [tx, tz, ty] = t;
    const mid = g.blocked(tx, tz, ty + 1.0, ty + 2.8, 0.2);
    const air = g.blocked(tx, tz, ty + 2.2, ty + 3.6, 0.2);
    const canopy = g.blocked(tx, tz, ty + 3.6, ty + 4.8, 0.2);
    const clearKeys = () => {
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) g.keys[k] = false;
    };
    // walk inward from the planter rim (the 3 m box already stops you at ground level; this is the new trunk collider)
    g.player.pos.set(tx + R + pr + 0.15, ty + 0.9, tz);
    g.player.vel.set(0, 0, 0);
    g.player.onGround = true;
    g.player.yaw = Math.PI / 2;
    g.player.pitch = 0;
    clearKeys();
    g.keys.KeyW = true;
    for (let i = 0; i < 240; i++) g.step(1 / 60, true);
    const walkDist = Math.hypot(g.player.pos.x - tx, g.player.pos.z - tz),
      walkY = g.player.pos.y;
    // jump from the rim toward the trunk, holding forward
    g.player.pos.set(tx + R + pr + 0.15, ty + 0.9, tz);
    g.player.vel.set(0, 0, 0);
    g.player.onGround = true;
    g.player.yaw = Math.PI / 2;
    clearKeys();
    g.keys.KeyW = true;
    g.keys.Space = true;
    let minDist = 99,
      maxFeet = ty,
      penetrated = false;
    for (let i = 0; i < 240; i++) {
      g.step(1 / 60, true);
      const d = Math.hypot(g.player.pos.x - tx, g.player.pos.z - tz);
      if (d < minDist) minDist = d;
      if (g.player.pos.y > maxFeet) maxFeet = g.player.pos.y;
      if (
        d < R + pr - 0.02 &&
        g.player.pos.y < ty + H - 0.05 &&
        g.player.pos.y + g.player.h > ty + 0.9 + 0.05
      )
        penetrated = true;
    }
    // sprint-jump into the tree from the ground beside the planter
    g.player.pos.set(tx + 2.4, ty, tz);
    g.player.vel.set(0, 0, 0);
    g.player.onGround = true;
    g.player.yaw = Math.PI / 2;
    clearKeys();
    g.keys.KeyW = true;
    g.keys.ShiftLeft = true;
    g.keys.Space = true;
    let minDist2 = 99,
      penetrated2 = false,
      maxFeet2 = ty;
    for (let i = 0; i < 240; i++) {
      g.step(1 / 60, true);
      const d = Math.hypot(g.player.pos.x - tx, g.player.pos.z - tz);
      if (d < minDist2) minDist2 = d;
      if (g.player.pos.y > maxFeet2) maxFeet2 = g.player.pos.y;
      if (
        d < R + pr - 0.02 &&
        g.player.pos.y > ty + 0.4 &&
        g.player.pos.y < ty + H - 0.05 &&
        g.player.pos.y + g.player.h > ty + 0.9
      )
        penetrated2 = true;
    }
    clearKeys();
    let bad = 0;
    for (const [x, z, y] of trees) if (!g.blocked(x, z, y + 1.2, y + 2.7, 0.25)) bad++;
    const startBlocked = g.blocked(g.START[0], g.START[2], g.START[1], g.START[1] + 1.8, 0.4);
    const path0 = !!g.navPath(0, -60, 0, 20, 0),
      path1 = !!g.navPath(1, 43, -16, 43, 16);
    let spawnBad = 0;
    for (const s of g.SPAWNS) if (g.blocked(s[0], s[2], s[1], s[1] + 1.8, 0.4)) spawnBad++;
    const rimX = tx + R + pr + 0.08,
      rimG = g.groundAt(rimX, tz, ty + 0.9, pr),
      rimBlocked = g.blocked(rimX, tz, ty + 0.9, ty + 0.9 + 1.75, pr);
    // floor-level ring just outside the 3 m planter must stay clear (canopy must not clip a standing player)
    const pathR = 1.5 + pr + 0.15,
      ph = g.player.h;
    let ringBlk = 0,
      ringN = 0;
    for (const [x, z, y] of trees) {
      for (const [px, pz] of [
        [x + pathR, z],
        [x - pathR, z],
        [x, z + pathR],
        [x, z - pathR],
      ]) {
        ringN++;
        if (g.blocked(px, pz, y, y + ph, pr)) ringBlk++;
      }
    }
    const picks = [];
    const add = (pred) => {
      const u = trees.find(pred);
      if (u && !picks.some((q) => q[0] === u[0] && q[1] === u[1] && q[2] === u[2])) picks.push(u);
    };
    add((q) => q[2] === 0 && Math.abs(q[0] + 8) < 0.01 && Math.abs(q[1]) < 0.01); // open galleria
    add((q) => q[2] === 0 && Math.abs(q[0] + 46) < 0.01 && Math.abs(q[1] - 6) < 0.01); // near the fountain
    add((q) => q[2] === 0 && Math.abs(q[0] + 92) < 0.01); // west end
    add((q) => q[2] === 0 && Math.abs(q[1]) > 40); // wing
    add((q) => q[2] === 5.6 && Math.abs(q[1] - 25.4) < 0.01); // F1 gallery (rail side)
    add((q) => q[2] === 5.6 && Math.abs(q[1] + 25.4) < 0.01);
    add((q) => q[2] === 11.2 && Math.abs(q[1] - 25.4) < 0.01);
    add((q) => q[2] === 11.2 && Math.abs(q[1] + 25.4) < 0.01);
    add((q) => q[2] === 5.6 && Math.abs(q[1]) > 40); // F1 wing if present
    const walkLoop = (ax, az, ay) => {
      const wps = [
        [ax + pathR, az],
        [ax + pathR, az + pathR],
        [ax - pathR, az + pathR],
        [ax - pathR, az - pathR],
        [ax + pathR, az - pathR],
        [ax + pathR, az],
      ];
      g.player.pos.set(wps[0][0], ay, wps[0][1]);
      g.player.vel.set(0, 0, 0);
      g.player.onGround = true;
      if (g.blocked(wps[0][0], wps[0][1], ay, ay + ph, pr))
        return { t: [ax, az, ay], reached: 0, need: wps.length - 1, stuck: 'start' };
      clearKeys();
      g.keys.KeyW = true;
      let reached = 0,
        stuck = null;
      for (const [wx, wz] of wps.slice(1)) {
        let stall = 0;
        for (let i = 0; i < 500; i++) {
          const dx = wx - g.player.pos.x,
            dz = wz - g.player.pos.z,
            d = Math.hypot(dx, dz);
          if (d < 0.2) {
            reached++;
            break;
          }
          g.player.yaw = Math.atan2(-dx, -dz);
          const px = g.player.pos.x,
            pz = g.player.pos.z;
          g.step(1 / 60, true);
          if (Math.abs(g.player.pos.y - ay) > 0.3) {
            stuck = 'fell:' + g.player.pos.y.toFixed(2);
            break;
          }
          if (Math.hypot(g.player.pos.x - px, g.player.pos.z - pz) < 0.001) stall++;
          else stall = 0;
          if (stall > 20) {
            stuck = {
              x: +g.player.pos.x.toFixed(2),
              z: +g.player.pos.z.toFixed(2),
              y: +g.player.pos.y.toFixed(2),
            };
            break;
          }
        }
        if (stuck) break;
      }
      clearKeys();
      return { t: [ax, az, ay], reached, need: wps.length - 1, stuck };
    };
    const loops = picks.map((q) => walkLoop(q[0], q[1], q[2]));
    const loopFail = loops.filter((l) => l.stuck || l.reached < l.need);
    const floors = [...new Set(picks.map((q) => q[2]))].sort((a, b) => a - b);
    return {
      n: trees.length,
      mid,
      air,
      canopy,
      walkDist,
      walkY,
      minDist,
      maxFeet,
      penetrated,
      minDist2,
      maxFeet2,
      penetrated2,
      bad,
      startBlocked,
      path0,
      path1,
      spawnBad,
      rimG,
      rimBlocked,
      R,
      H,
      pr,
      ringBlk,
      ringN,
      loops,
      loopFail,
      floors,
      nPicks: picks.length,
    };
  });
  ok(
    TR.n > 20 && TR.mid && TR.air && TR.canopy,
    'tree trunk and canopy are solid at walk and jump height (' + TR.n + ' trees)',
  );
  ok(
    TR.walkDist >= TR.R + TR.pr - 0.08 && Math.abs(TR.walkY - 0.9) < 0.15,
    'player cannot walk into a tree from the planter rim (stopped at ' +
      (TR.walkDist && TR.walkDist.toFixed(2)) +
      ' m)',
  );
  ok(
    !TR.penetrated &&
      TR.minDist >= TR.R + TR.pr - 0.08 &&
      TR.maxFeet > 1.2 &&
      TR.maxFeet < TR.H - 0.5,
    'player cannot jump through a tree from the planter rim (min dist ' +
      (TR.minDist && TR.minDist.toFixed(2)) +
      ', peak ' +
      (TR.maxFeet && TR.maxFeet.toFixed(2)) +
      ')',
  );
  ok(
    !TR.penetrated2 && TR.minDist2 >= TR.R + 0.2,
    'player cannot jump through a tree from the ground (min dist ' +
      (TR.minDist2 && TR.minDist2.toFixed(2)) +
      ')',
  );
  ok(TR.bad === 0, 'every small tree blocks its trunk (unblocked=' + TR.bad + ')');
  ok(
    !TR.startBlocked && TR.path0 && TR.path1 && TR.spawnBad === 0,
    'start, spawns and nav paths still work after tree collision',
  );
  ok(!TR.rimBlocked && Math.abs(TR.rimG - 0.9) < 0.05, 'planter rim is still landable');
  ok(
    TR.ringBlk === 0,
    'floor-level ring just outside every planter is clear (' +
      TR.ringBlk +
      '/' +
      TR.ringN +
      ' blocked)',
  );
  ok(
    TR.nPicks >= 6 &&
      TR.floors &&
      TR.floors.length === 3 &&
      TR.loopFail &&
      TR.loopFail.length === 0,
    'player can walk a full loop around planters on every floor (' +
      (TR.loops && TR.loops.length) +
      ' loops, floors ' +
      (TR.floors && TR.floors.join('/')) +
      (TR.loopFail && TR.loopFail.length ? ', fail ' + JSON.stringify(TR.loopFail) : '') +
      ')',
  );
  // ---- 11. kiosks: centered in hallways/intersections, two lit long faces, walk-around, navigation ----
  const KK = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    const ks = g.KIOSKS || [];
    const WZ = 30,
      WHW = 24;
    // storefront wall lines on the ground floor
    const walls = [];
    // main spine north/south storefronts
    walls.push(
      { axis: 'z', v: WZ },
      { axis: 'z', v: -WZ },
      { axis: 'x', v: -112 },
      { axis: 'x', v: 152 },
    );
    // wing side walls and end anchors
    walls.push({ axis: 'x', v: 24 }, { axis: 'x', v: -24 }, { axis: 'z', v: 126 });
    walls.push({ axis: 'x', v: -20 }, { axis: 'x', v: -68 }, { axis: 'z', v: -126 });
    const distWall = (x, z) => {
      let best = 1e9;
      for (const w of walls) {
        // only count wing walls when the kiosk is in that wing, and spine walls when in the spine / intersection
        if (w.axis === 'z' && Math.abs(w.v) === 126 && Math.sign(w.v) !== Math.sign(z || 1))
          continue;
        if (w.axis === 'x' && (w.v === 24 || w.v === -24) && z < 28) continue;
        if (w.axis === 'x' && (w.v === -20 || w.v === -68) && z > -28) continue;
        const d = w.axis === 'x' ? Math.abs(x - w.v) : Math.abs(z - w.v);
        if (d < best) best = d;
      }
      return best;
    };
    const corridorOffset = (x, z) => {
      // spine hallway / intersections: centerline z = 0
      // wing hallways: north centerline x = 0 (z > 34), south centerline x = -44 (z < -34)
      if (z > 34) return Math.abs(x - 0);
      if (z < -34) return Math.abs(x + 44);
      return Math.abs(z - 0);
    };
    const items = ks.map((k) => {
      // every visible emissive mesh parented to this kiosk (not just the recorded list), in kiosk-local space
      const lit = [];
      k.group.updateWorldMatrix(true, true);
      const inv = new THREE.Matrix4().copy(k.group.matrixWorld).invert();
      k.group.traverse((o) => {
        if (
          !o.isMesh ||
          !o.visible ||
          o.userData.kioskOverlay ||
          !o.material ||
          !(o.material.emissiveIntensity > 0) ||
          !o.material.emissiveMap
        )
          return;
        const lp = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);
        const n = new THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld);
        const ln = n.clone().transformDirection(inv);
        o.geometry.computeBoundingBox();
        const bb = o.geometry.boundingBox;
        lit.push({
          lx: lp.x,
          lz: lp.z,
          lnx: ln.x,
          lnz: ln.z,
          w: bb.max.x - bb.min.x,
          nx: n.x,
          nz: n.z,
          em: o.material.emissiveIntensity,
        });
      });
      // long faces: local |z| near short/2, normal along local Z. Short ends: local |x| near long/2.
      const onLong = lit.filter(
        (f) =>
          Math.abs(Math.abs(f.lz) - k.short / 2) < 0.06 &&
          Math.abs(f.lnz) > 0.95 &&
          Math.abs(f.lnx) < 0.1,
      );
      const onShort = lit.filter((f) => Math.abs(Math.abs(f.lx) - k.long / 2) < 0.06);
      const sides = new Set(onLong.map((f) => Math.sign(f.lz)));
      const faces = k.faces || [];
      const faceInfo = faces.map((f) => {
        f.updateWorldMatrix(true, false);
        const n = new THREE.Vector3(0, 0, 1).transformDirection(f.matrixWorld);
        const wp = new THREE.Vector3();
        f.getWorldPosition(wp);
        const em = f.material && f.material.emissiveIntensity;
        return {
          nx: +n.x.toFixed(3),
          ny: +n.y.toFixed(3),
          nz: +n.z.toFixed(3),
          x: +wp.x.toFixed(2),
          y: +wp.y.toFixed(2),
          z: +wp.z.toFixed(2),
          emissive: em,
          tag: f.userData.kioskFace,
        };
      });
      // long-axis direction in world: local X
      const lx = Math.cos(k.ry),
        lz = -Math.sin(k.ry);
      // long faces are perpendicular to local Z, so their normals are along local Z = (sin ry, 0, cos ry)
      const nzx = Math.sin(k.ry),
        nzz = Math.cos(k.ry);
      const longFace =
        faceInfo.length === 2 &&
        faceInfo.every(
          (f) => f.tag === 'long' && f.emissive > 0 && Math.abs(f.nx * nzx + f.nz * nzz) > 0.95,
        );
      const opposite =
        faceInfo.length === 2 &&
        faceInfo[0].nx * faceInfo[1].nx + faceInfo[0].nz * faceInfo[1].nz < -0.95;
      // orientation: long axis along hallway
      let along = 0;
      if (k.z > 34 || k.z < -34)
        along = Math.abs(lz); // wing runs along Z
      else along = Math.abs(lx); // spine runs along X
      return {
        x: +k.x.toFixed(2),
        z: +k.z.toFixed(2),
        y: k.y,
        ry: +k.ry.toFixed(3),
        wall: +distWall(k.x, k.z).toFixed(2),
        off: +corridorOffset(k.x, k.z).toFixed(2),
        faces: faceInfo.length,
        longFace,
        opposite,
        along: +along.toFixed(3),
        litN: lit.length,
        longLit: onLong.length,
        shortLit: onShort.length,
        bothLong: sides.has(1) && sides.has(-1),
        solid: !!g.blocked(k.x, k.z, k.y, k.y + 1.8, 0.2),
        upper: k.y > 1,
      };
    });
    // walk around one spine kiosk and one wing kiosk
    const clearKeys = () => {
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) g.keys[k] = false;
    };
    const walkAround = (k) => {
      const pr = g.player.r;
      const ca = Math.abs(Math.cos(k.ry)),
        sa = Math.abs(Math.sin(k.ry));
      const hx = (k.long * ca + k.short * sa) / 2,
        hz = (k.long * sa + k.short * ca) / 2;
      const pad = pr + 0.55;
      const rx = hx + pad,
        rz = hz + pad;
      const wps = [
        [k.x + rx, k.z],
        [k.x + rx, k.z + rz],
        [k.x - rx, k.z + rz],
        [k.x - rx, k.z - rz],
        [k.x + rx, k.z - rz],
        [k.x + rx, k.z],
      ];
      g.player.pos.set(wps[0][0], k.y, wps[0][1]);
      g.player.vel.set(0, 0, 0);
      g.player.onGround = true;
      const startBlk = g.blocked(wps[0][0], wps[0][1], k.y, k.y + 1.75, pr);
      clearKeys();
      g.keys.KeyW = true;
      let reached = 0,
        stuck = null;
      for (const [wx, wz] of wps.slice(1)) {
        let stall = 0;
        for (let i = 0; i < 600; i++) {
          const dx = wx - g.player.pos.x,
            dz = wz - g.player.pos.z,
            d = Math.hypot(dx, dz);
          if (d < 0.25) {
            reached++;
            break;
          }
          g.player.yaw = Math.atan2(-dx, -dz);
          const px = g.player.pos.x,
            pz = g.player.pos.z;
          g.step(1 / 60, true);
          if (Math.hypot(g.player.pos.x - px, g.player.pos.z - pz) < 0.001) stall++;
          else stall = 0;
          if (stall > 25) {
            stuck = { x: +g.player.pos.x.toFixed(2), z: +g.player.pos.z.toFixed(2) };
            break;
          }
        }
        if (stuck) break;
      }
      clearKeys();
      return { x: k.x, z: k.z, reached, need: wps.length - 1, stuck, startBlk };
    };
    const spineK = ks.find((k) => Math.abs(k.z) < 1 && k.x < -60) || ks[0];
    const wingK = ks.find((k) => k.z > 40) || ks[0];
    const loops = [walkAround(spineK), walkAround(wingK)];
    let spawnBad = 0;
    for (const s of g.SPAWNS) if (g.blocked(s[0], s[2], s[1], s[1] + 1.8, 0.4)) spawnBad++;
    const path0 = !!g.navPath(0, -100, 0, 110, 0);
    const pathN = !!g.navPath(0, 0, 50, 0, 110);
    const pathS = !!g.navPath(0, -44, -50, -44, -110);
    return { n: ks.length, items, loops, spawnBad, path0, pathN, pathS, spawnN: g.SPAWNS.length };
  });
  const wallMin = KK.items && KK.items.length ? Math.min(...KK.items.map((i) => i.wall)) : 0;
  const offMax = KK.items && KK.items.length ? Math.max(...KK.items.map((i) => i.off)) : 99;
  const GK = KK.items.filter((i) => !i.upper);
  ok(
    GK.length === 5 && GK.every((i) => i.wall >= 8),
    '5 ground-floor kiosks (sparing, high-traffic only) are at least 8 m from every storefront wall (min ' +
      (GK.length ? Math.min(...GK.map((i) => i.wall)) : 0).toFixed(2) +
      ' m)',
  );
  ok(
    GK.length && GK.every((i) => i.off <= 2.1),
    'each ground-floor kiosk is centered in its hallway or intersection (max offset ' +
      (GK.length ? Math.max(...GK.map((i) => i.off)) : 99).toFixed(2) +
      ' m)',
  );
  ok(
    KK.items &&
      KK.items.length > 0 &&
      KK.items.every(
        (i) =>
          i.faces === 2 &&
          i.longFace &&
          i.opposite &&
          i.litN === 2 &&
          i.longLit === 2 &&
          i.bothLong &&
          i.shortLit === 0,
      ),
    'each kiosk is illuminated on its two opposite LONG faces only; short ends unlit (' +
      KK.items.map((i) => i.longLit + '/' + i.shortLit).join(' ') +
      ')',
  );
  ok(
    KK.items && KK.items.length > 0 && KK.items.every((i) => i.along > 0.95 && i.solid),
    'each kiosk is solid and its long axis runs along its hallway',
  );
  ok(
    KK.loops &&
      KK.loops.length === 2 &&
      KK.loops.every((l) => !l.stuck && !l.startBlk && l.reached === l.need),
    'player can walk around a hallway kiosk and a wing kiosk: ' + JSON.stringify(KK.loops),
  );
  const nearN = KK.items.filter((i) => Math.hypot(i.x - 0, i.z - 0) <= 3).length,
    nearS = KK.items.filter((i) => Math.hypot(i.x + 44, i.z - 0) <= 3).length;
  ok(
    nearN === 1 && nearS === 1,
    'one kiosk stands in the middle of each wing intersection (north ' +
      nearN +
      ', south ' +
      nearS +
      ')',
  );
  ok(
    KK.spawnBad === 0 && KK.path0 && KK.pathN && KK.pathS,
    'spawns and ground navigation through the spine and both wings still work (spawnBad=' +
      KK.spawnBad +
      ', spawns=' +
      KK.spawnN +
      ')',
  );
  // ---- 11a. high-traffic placement: exact list, clearance >= 2.5 m from every walkway-blocking solid, none at corners/ends ----
  const CL = await p.evaluate(() => {
    const g = __game;
    const ks = g.KIOSKS || [];
    return ks.map((k) => {
      const F = k.y;
      const ca = Math.abs(Math.cos(k.ry)),
        sa = Math.abs(Math.sin(k.ry));
      const hx = (k.long * ca + k.short * sa) / 2,
        hz = (k.long * sa + k.short * ca) / 2;
      let wall = 99,
        other = 99,
        wallBox = null,
        otherBox = null,
        rail = 99;
      for (const s of g.solids) {
        // blocks a walking player at waist height on this floor (floor slabs and ceilings are excluded)
        if (!(s.minY < F + 0.6 && s.maxY > F + 0.6)) continue;
        // skip the kiosk's own collider
        if (
          Math.abs((s.minX + s.maxX) / 2 - k.x) < 0.05 &&
          Math.abs((s.minZ + s.maxZ) / 2 - k.z) < 0.05 &&
          Math.abs(s.maxX - s.minX - 2 * hx) < 0.05
        )
          continue;
        const dx = Math.max(s.minX - (k.x + hx), 0, k.x - hx - s.maxX),
          dz = Math.max(s.minZ - (k.z + hz), 0, k.z - hz - s.maxZ);
        const d = Math.hypot(dx, dz);
        const w = s.maxX - s.minX,
          dd = s.maxZ - s.minZ,
          tall = s.maxY - s.minY >= 1.2;
        if (tall && (w > 4 || dd > 4)) {
          if (d < wall) {
            wall = d;
            wallBox = [s.minX, s.maxX, s.minZ, s.maxZ].map((v) => +v.toFixed(1));
          }
        }
        if (d < other) {
          other = d;
          otherBox = [s.minX, s.maxX, s.minZ, s.maxZ].map((v) => +v.toFixed(1));
        }
      }
      for (const R of g.RAILS) {
        if (Math.abs(R[4] - F) > 0.3) continue;
        const x0 = Math.min(R[0], R[1]) - 0.1,
          x1 = Math.max(R[0], R[1]) + 0.1,
          z0 = Math.min(R[2], R[3]) - 0.1,
          z1 = Math.max(R[2], R[3]) + 0.1;
        rail = Math.min(
          rail,
          Math.hypot(
            Math.max(x0 - (k.x + hx), 0, k.x - hx - x1),
            Math.max(z0 - (k.z + hz), 0, k.z - hz - z1),
          ),
        );
      }
      return {
        x: k.x,
        z: k.z,
        F,
        wall: +wall.toFixed(2),
        wallBox,
        other: +other.toFixed(2),
        otherBox,
        rail: +rail.toFixed(2),
      };
    });
  });
  const lvl = (i) => (i.F < 1 ? 0 : i.F < 8 ? 2 : 3);
  const listOf = (L) =>
    CL.filter((i) => lvl(i) === L)
      .map((i) => '(' + i.x + ',' + i.z + ')')
      .sort()
      .join(' ');
  ok(
    listOf(0) === ['(-42,0)', '(-44,-56)', '(-68,0)', '(0,56)', '(2,0)'].sort().join(' '),
    'ground floor kiosks, high-traffic spots only: ' + listOf(0),
  );
  ok(
    listOf(2) === ['(-18,26)', '(-62,-26)', '(18,26)'].sort().join(' '),
    'level 2 kiosks, all at true intersections: ' + listOf(2),
  );
  ok(
    listOf(3) === ['(-26,-26)', '(-62,-26)', '(18,26)'].sort().join(' '),
    'level 3 kiosks, all at true intersections: ' + listOf(3),
  );
  ok(
    CL.length === 11 && CL.every((i) => i.wall >= 2.5 && i.rail >= 2.5),
    'every kiosk keeps >= 2.5 m from walls, storefronts and railings (min wall/storefront ' +
      Math.min(...CL.map((i) => i.wall)).toFixed(2) +
      ' m, min rail ' +
      Math.min(...CL.map((i) => i.rail)).toFixed(2) +
      ' m)',
  );
  ok(
    CL.every((i) => i.other >= 2.5),
    'every kiosk keeps >= 2.5 m from every other walkway-blocking solid (columns, planters, benches, escalator sides, trees): min ' +
      Math.min(...CL.map((i) => i.other)).toFixed(2) +
      ' m; ' +
      CL.filter((i) => i.other < 2.6)
        .map((i) => '(' + i.x + ',' + i.z + ' F' + i.F + ' ' + i.other + ')')
        .join(' '),
  );
  // ---- 11b. upper-floor kiosks (levels 2 and 3) + directory panel texture ----
  const UK = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    const ks = g.KIOSKS || [];
    // upper-level intersections: where a wing-side balcony meets the ring, and the ring's end corners
    const J = [
      [-18, 26, 'north wing west junction'],
      [18, 26, 'north wing east junction'],
      [-62, -26, 'south wing west junction'],
      [-26, -26, 'south wing east junction'],
    ];
    const CORNERS = [
      [-106, 26],
      [-106, -26],
      [146, 26],
      [146, -26],
    ]; // ring end corners / dead-end slabs: no kiosk may stand there
    const upper = ks.filter((k) => k.y > 1);
    const items = upper.map((k) => {
      const F = k.y;
      const lvl = Math.abs(F - 5.6) < 0.1 ? 2 : Math.abs(F - 11.2) < 0.1 ? 3 : 0;
      const floor = g.groundAt(k.x, k.z, F + 0.3, 0.3);
      let cd = 1e9;
      for (const q of CORNERS) cd = Math.min(cd, Math.hypot(q[0] - k.x, q[1] - k.z));
      let j = null,
        jd = 1e9;
      for (const q of J) {
        const d = Math.hypot(q[0] - k.x, q[1] - k.z);
        if (d < jd) {
          jd = d;
          j = q[2];
        }
      }
      const ca = Math.abs(Math.cos(k.ry)),
        sa = Math.abs(Math.sin(k.ry));
      const hx = (k.long * ca + k.short * sa) / 2,
        hz = (k.long * sa + k.short * ca) / 2;
      let rail = 99;
      for (const R of g.RAILS) {
        if (Math.abs(R[4] - F) > 0.3) continue;
        const x0 = Math.min(R[0], R[1]) - 0.1,
          x1 = Math.max(R[0], R[1]) + 0.1,
          z0 = Math.min(R[2], R[3]) - 0.1,
          z1 = Math.max(R[2], R[3]) + 0.1;
        const dx = Math.max(x0 - (k.x + hx), 0, k.x - hx - x1),
          dz = Math.max(z0 - (k.z + hz), 0, k.z - hz - z1);
        rail = Math.min(rail, Math.hypot(dx, dz));
      }
      // storefront walls: tall solids (>= 3 m) on this floor
      let store = 99;
      for (const s of g.solids) {
        if (s.maxY - s.minY < 3 || s.minY > F + 1.5 || s.maxY < F + 1) continue;
        const w = s.maxX - s.minX,
          d = s.maxZ - s.minZ;
        if (w < 4 && d < 4) continue;
        const dx = Math.max(s.minX - (k.x + hx), 0, k.x - hx - s.maxX),
          dz = Math.max(s.minZ - (k.z + hz), 0, k.z - hz - s.maxZ);
        store = Math.min(store, Math.hypot(dx, dz));
      }
      // slab / ceiling above the kiosk top
      let above = 1e9;
      for (const s of g.solids) {
        if (s.minY < F + 1.9 - 0.01) continue;
        if (k.x + hx < s.minX || k.x - hx > s.maxX || k.z + hz < s.minZ || k.z - hz > s.maxZ)
          continue;
        above = Math.min(above, s.minY);
      }
      const lit = [];
      k.group.updateWorldMatrix(true, true);
      const inv = new THREE.Matrix4().copy(k.group.matrixWorld).invert();
      k.group.traverse((o) => {
        if (
          !o.isMesh ||
          !o.visible ||
          o.userData.kioskOverlay ||
          !o.material ||
          !(o.material.emissiveIntensity > 0) ||
          !o.material.emissiveMap
        )
          return;
        const lp = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);
        const ln = new THREE.Vector3(0, 0, 1)
          .transformDirection(o.matrixWorld)
          .transformDirection(inv);
        lit.push({ lz: lp.z, lx: lp.x, lnz: ln.z });
      });
      const onLong = lit.filter(
        (f) => Math.abs(Math.abs(f.lz) - k.short / 2) < 0.06 && Math.abs(f.lnz) > 0.95,
      );
      const onShort = lit.filter((f) => Math.abs(Math.abs(f.lx) - k.long / 2) < 0.06);
      const sides = new Set(onLong.map((f) => Math.sign(f.lz)));
      const along = Math.abs(Math.cos(k.ry)); // ring balconies run along X
      return {
        x: k.x,
        z: k.z,
        F,
        lvl,
        floor: +floor.toFixed(2),
        junction: j,
        jd: +jd.toFixed(2),
        cd: +cd.toFixed(1),
        rail: +rail.toFixed(2),
        store: +store.toFixed(2),
        headroom: +(above - (F + 1.9)).toFixed(2),
        solid: g.blocked(k.x, k.z, F + 0.05, F + 1.8, 0.2),
        litN: lit.length,
        longLit: onLong.length,
        shortLit: onShort.length,
        bothLong: sides.has(1) && sides.has(-1),
        along: +along.toFixed(3),
      };
    });
    // walk around one level-2 and one level-3 kiosk
    const clearKeys = () => {
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) g.keys[k] = false;
    };
    const walkAround = (k) => {
      const pr = g.player.r;
      const hx = k.long / 2,
        hz = k.short / 2;
      const pad = pr + 0.5;
      const rx = hx + pad,
        rz = hz + pad;
      const wps = [
        [k.x + rx, k.z],
        [k.x + rx, k.z + rz],
        [k.x - rx, k.z + rz],
        [k.x - rx, k.z - rz],
        [k.x + rx, k.z - rz],
        [k.x + rx, k.z],
      ];
      g.player.pos.set(wps[0][0], k.y, wps[0][1]);
      g.player.vel.set(0, 0, 0);
      g.player.onGround = true;
      const startBlk = g.blocked(wps[0][0], wps[0][1], k.y + 0.05, k.y + 1.75, pr);
      clearKeys();
      g.keys.KeyW = true;
      let reached = 0,
        stuck = null,
        minY = 1e9;
      for (const [wx, wz] of wps.slice(1)) {
        let stall = 0;
        for (let i = 0; i < 600; i++) {
          const dx = wx - g.player.pos.x,
            dz = wz - g.player.pos.z;
          if (Math.hypot(dx, dz) < 0.25) {
            reached++;
            break;
          }
          g.player.yaw = Math.atan2(-dx, -dz);
          const px = g.player.pos.x,
            pz = g.player.pos.z;
          g.step(1 / 60, true);
          minY = Math.min(minY, g.player.pos.y);
          if (Math.hypot(g.player.pos.x - px, g.player.pos.z - pz) < 0.001) stall++;
          else stall = 0;
          if (stall > 25) {
            stuck = { x: +g.player.pos.x.toFixed(2), z: +g.player.pos.z.toFixed(2) };
            break;
          }
        }
        if (stuck) break;
      }
      clearKeys();
      return {
        x: k.x,
        z: k.z,
        y: k.y,
        reached,
        need: wps.length - 1,
        stuck,
        startBlk,
        minY: +minY.toFixed(2),
      };
    };
    const loops = [
      upper.find((k) => Math.abs(k.y - 5.6) < 0.1),
      upper.find((k) => Math.abs(k.y - 11.2) < 0.1),
    ]
      .filter(Boolean)
      .map(walkAround);
    let spawnBad = 0,
      spawnUpper = 0;
    for (const s of g.SPAWNS) {
      if (s[1] > 1) spawnUpper++;
      if (g.blocked(s[0], s[2], s[1] + 0.05, s[1] + 1.8, 0.4)) spawnBad++;
    }
    const nav = [1, 2].map((lv) => [
      !!g.navPath(lv, -90, 26, 130, 26),
      !!g.navPath(lv, -90, -26, 130, -26),
      !!g.navPath(lv, -18, 26, -18, 100),
      !!g.navPath(lv, -62, -26, -62, -100),
      !!g.navPath(lv, -106, 26, 146, 26),
    ]);
    // directory panel texture: shared across every kiosk face, 1024x2048 canvas
    const texs = new Set();
    let faces = 0,
      dirFaces = 0,
      emOk = true;
    for (const k of ks)
      for (const f of k.faces) {
        faces++;
        const tx = f.material.map;
        if (tx) texs.add(tx);
        if (tx && tx.userData.kioskDirectory && tx.image && tx.image.tagName === 'CANVAS')
          dirFaces++;
        if (!(f.material.emissiveIntensity > 0.2 && f.material.emissiveIntensity < 0.3))
          emOk = false;
      }
    const img = ks[0].faces[0].material.map.image;
    // sample the canvas: dark background overall, neon pixels present in both halves
    const cx = img.getContext('2d');
    const d = cx.getImageData(0, 0, img.width, img.height).data;
    const stat = (y0, y1) => {
      let bright = 0,
        n = 0,
        lum = 0;
      for (let y = y0; y < y1; y += 4)
        for (let x = 0; x < img.width; x += 4) {
          const i = (y * img.width + x) * 4;
          const l = (d[i] + d[i + 1] + d[i + 2]) / 3;
          lum += l;
          n++;
          if (l > 140) bright++;
        }
      return { bright: +(bright / n).toFixed(4), lum: +(lum / n).toFixed(1) };
    };
    return {
      nUpper: upper.length,
      l2: upper.filter((k) => Math.abs(k.y - 5.6) < 0.1).length,
      l3: upper.filter((k) => Math.abs(k.y - 11.2) < 0.1).length,
      items,
      loops,
      spawnBad,
      spawnUpper,
      nav,
      tex: {
        uniq: texs.size,
        faces,
        dirFaces,
        w: img.width,
        h: img.height,
        aniso: ks[0].faces[0].material.map.anisotropy,
        emOk,
        top: stat(60, 230),
        bottom: stat(1260, 2000),
      },
    };
  });
  ok(
    UK.l2 >= 2 && UK.l2 <= 3 && UK.l3 >= 2 && UK.l3 <= 3,
    'sparing: 2-3 kiosks on each upper level: level 2 = ' + UK.l2 + ', level 3 = ' + UK.l3,
  );
  ok(
    UK.items.length && UK.items.every((i) => i.lvl > 0 && Math.abs(i.floor - i.F) < 0.05),
    'each upper kiosk stands on its own floor (' +
      UK.items.map((i) => 'L' + i.lvl + '@' + i.floor).join(', ') +
      ')',
  );
  ok(
    UK.items.length && UK.items.every((i) => i.cd >= 20),
    'no upper kiosk stands at an end corner of the ring (min distance to a corner ' +
      Math.min(...UK.items.map((i) => i.cd)) +
      ' m)',
  );
  ok(
    UK.items.length && UK.items.every((i) => i.jd <= 1.0),
    'each upper kiosk is centered in an upper-level intersection (' +
      UK.items.map((i) => i.junction + ' ' + i.jd + ' m').join('; ') +
      ')',
  );
  ok(
    UK.items.length && UK.items.every((i) => i.store >= 3),
    'upper kiosks are away from storefront walls (min ' +
      Math.min(...UK.items.map((i) => i.store)).toFixed(2) +
      ' m from the kiosk edge)',
  );
  ok(
    UK.items.length && UK.items.every((i) => i.rail >= 2.5),
    'upper kiosks keep clearance to the railings / atrium edge (min ' +
      Math.min(...UK.items.map((i) => i.rail)).toFixed(2) +
      ' m from the kiosk edge)',
  );
  ok(
    UK.items.length && UK.items.every((i) => i.headroom > 1 && i.solid),
    'upper kiosks are solid and do not poke through the slab above (min headroom ' +
      Math.min(...UK.items.map((i) => i.headroom)).toFixed(2) +
      ' m)',
  );
  ok(
    UK.items.length &&
      UK.items.every(
        (i) => i.litN === 2 && i.longLit === 2 && i.bothLong && i.shortLit === 0 && i.along > 0.95,
      ),
    'upper kiosks: only the two opposite long faces are lit, long axis along the ring',
  );
  ok(
    UK.loops.length === 2 &&
      UK.loops.every(
        (l) => !l.stuck && !l.startBlk && l.reached === l.need && Math.abs(l.minY - l.y) < 0.1,
      ),
    'player can walk around an upper-level kiosk on level 2 and on level 3: ' +
      JSON.stringify(UK.loops),
  );
  ok(
    UK.spawnBad === 0 && UK.nav.length > 0 && UK.nav.every((a) => a.length > 0 && a.every(Boolean)),
    'upper-floor spawns and balcony/wing navigation still work (spawnBad=' +
      UK.spawnBad +
      ', nav=' +
      JSON.stringify(UK.nav) +
      ')',
  );
  ok(
    UK.tex.uniq === 1 &&
      UK.tex.dirFaces === UK.tex.faces &&
      UK.tex.w >= 512 &&
      UK.tex.h >= 1024 &&
      UK.tex.h === UK.tex.w * 2 &&
      UK.tex.aniso > 1 &&
      UK.tex.emOk &&
      UK.tex.top.bright > 0.01 &&
      UK.tex.bottom.bright > 0.01 &&
      UK.tex.top.lum < 90 &&
      UK.tex.bottom.lum < 90,
    'every kiosk face uses the one shared directory CanvasTexture, header + store directory drawn (' +
      UK.tex.w +
      'x' +
      UK.tex.h +
      ', aniso ' +
      UK.tex.aniso +
      ', ' +
      UK.tex.dirFaces +
      '/' +
      UK.tex.faces +
      ' faces): ' +
      JSON.stringify({ top: UK.tex.top, bottom: UK.tex.bottom }),
  );

  // ---- 11d. the fountain is impassable: walk/jump straight at its centre from every side, walk around the rim, enemy paths still work ----
  const FT = await p.evaluate(() => {
    const g = __game,
      FX = -30,
      BASIN = 3.4;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    const clearKeys = () => {
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) g.keys[k] = false;
    };
    const approach = [];
    for (const [name, ang] of [
      ['east', 0],
      ['west', Math.PI],
      ['north', Math.PI / 2],
      ['south', -Math.PI / 2],
      ['north-east', Math.PI / 4],
      ['north-west', (3 * Math.PI) / 4],
      ['south-west', (-3 * Math.PI) / 4],
      ['south-east', -Math.PI / 4],
    ])
      for (const jump of [false, true]) {
        const sx = FX + 11 * Math.cos(ang),
          sz = 11 * Math.sin(ang);
        g.player.pos.set(sx, 0, sz);
        g.player.vel.set(0, 0, 0);
        g.player.onGround = true;
        g.player.health = 100;
        clearKeys();
        g.keys.KeyW = true;
        let minD = 99,
          maxY = 0,
          frames = 0,
          climbed = 0;
        for (let i = 0; i < 420; i++) {
          g.player.yaw = Math.atan2(-(FX - g.player.pos.x), -(0 - g.player.pos.z));
          g.player.pitch = 0;
          g.keys.Space = jump && i % 24 < 3; // keep hopping at it
          g.step(1 / 60, true);
          frames++;
          const d = Math.hypot(g.player.pos.x - FX, g.player.pos.z);
          if (d < minD) minD = d;
          if (d < BASIN + 1.0) maxY = Math.max(maxY, g.player.pos.y);
          if (d < BASIN + 0.6 && g.player.onGround && g.player.pos.y > 0.2) climbed++;
        }
        clearKeys();
        approach.push({ name, jump, minD: +minD.toFixed(2), maxY: +maxY.toFixed(2), climbed });
      }
    // walk around the rim at 4.6 m (16 waypoints; benches stand at ~6 m): no snagging
    const wps = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      wps.push([FX + 4.6 * Math.cos(a), 4.6 * Math.sin(a)]);
    }
    g.player.pos.set(wps[0][0], 0, wps[0][1]);
    g.player.vel.set(0, 0, 0);
    g.player.onGround = true;
    clearKeys();
    g.keys.KeyW = true;
    let reached = 0,
      stuck = null,
      minRim = 99;
    for (const [wx, wz] of wps.slice(1)) {
      let stall = 0;
      for (let i = 0; i < 400; i++) {
        const dx = wx - g.player.pos.x,
          dz = wz - g.player.pos.z;
        if (Math.hypot(dx, dz) < 0.3) {
          reached++;
          break;
        }
        g.player.yaw = Math.atan2(-dx, -dz);
        const px = g.player.pos.x,
          pz = g.player.pos.z;
        g.step(1 / 60, true);
        minRim = Math.min(minRim, Math.hypot(g.player.pos.x - FX, g.player.pos.z));
        if (Math.hypot(g.player.pos.x - px, g.player.pos.z - pz) < 0.001) stall++;
        else stall = 0;
        if (stall > 25) {
          stuck = [+g.player.pos.x.toFixed(2), +g.player.pos.z.toFixed(2)];
          break;
        }
      }
      if (stuck) break;
    }
    clearKeys();
    // slide test: aim at the fountain off-centre; the player should slide around the rim instead of stopping dead
    g.player.pos.set(FX + 9, 0, 1.5);
    g.player.vel.set(0, 0, 0);
    g.keys.KeyW = true;
    let slid = 0;
    for (let i = 0; i < 300; i++) {
      g.player.yaw = Math.atan2(-(FX - g.player.pos.x), -(0 - g.player.pos.z));
      g.step(1 / 60, true);
    }
    slid = g.player.pos.x;
    clearKeys();
    // solids: fountain collider must cover basin, column and bowl
    const col = g.solids.find(
      (s) =>
        Math.abs((s.minX + s.maxX) / 2 - FX) < 0.01 &&
        Math.abs((s.minZ + s.maxZ) / 2) < 0.01 &&
        s.maxX - s.minX > 7,
    );
    const standOn = g.groundAt(FX, 0, 0.1, 0.3),
      standRim = g.groundAt(FX + 3.0, 0, 0.1, 0.3);
    // enemy pathing around the fountain + spawns/pickups not inside it
    const path = g.navPath(0, FX - 14, 0, FX + 14, 0);
    const pathOk = !!path && path.every((q) => Math.hypot(q.x - FX, q.z) > BASIN);
    const path2 = g.navPath(0, FX, -12, FX, 12);
    const path2Ok = !!path2 && path2.every((q) => Math.hypot(q.x - FX, q.z) > BASIN);
    const spawnIn = g.SPAWNS.filter(
      (q) => q[1] < 1 && Math.hypot(q[0] - FX, q[2]) < BASIN + 0.8,
    ).length;
    const pickIn = (g.PICK_SPOTS || []).filter(
      (q) => Math.abs(q[1] || 0) < 1 && Math.hypot(q[0] - FX, q[2]) < BASIN + 0.5,
    ).length;
    return {
      approach,
      reached,
      need: wps.length - 1,
      stuck,
      minRim: +minRim.toFixed(2),
      slid: +slid.toFixed(2),
      colH: col ? +(col.maxY - col.minY).toFixed(2) : 0,
      colW: col ? +(col.maxX - col.minX).toFixed(2) : 0,
      standOn,
      standRim,
      pathOk,
      path2Ok,
      pathLen: path ? path.length : 0,
      spawnIn,
      pickIn,
    };
  });
  ok(
    FT.approach.length === 16 && FT.approach.every((a) => a.minD >= 3.4),
    'walking or hopping straight at the fountain centre from 8 sides never gets the player inside the basin radius (closest ' +
      Math.min(...FT.approach.map((a) => a.minD)).toFixed(2) +
      ' m; ' +
      FT.approach.map((a) => a.name + (a.jump ? '+jump ' : ' ') + a.minD).join(', ') +
      ')',
  );
  ok(
    FT.approach.every((a) => a.climbed === 0),
    'the player never gets onto (stands on) the fountain base, even hopping at it (peak jump height beside the rim ' +
      Math.max(...FT.approach.map((a) => a.maxY)) +
      ' m)',
  );
  ok(
    FT.colH >= 2.5 && FT.colW >= 6.8 && FT.standOn < 0.05,
    'fountain collider covers basin, column and bowl (' +
      FT.colW +
      ' m wide, ' +
      FT.colH +
      ' m tall; floor at its centre ' +
      FT.standOn +
      ')',
  );
  ok(
    !FT.stuck && FT.reached === FT.need && FT.minRim >= 3.8,
    'the player can walk smoothly all the way around the rim without snagging (' +
      FT.reached +
      '/' +
      FT.need +
      ', closest ' +
      FT.minRim +
      ' m, stuck ' +
      JSON.stringify(FT.stuck) +
      ')',
  );
  ok(
    FT.pathOk && FT.path2Ok && FT.pathLen > 4 && FT.spawnIn === 0 && FT.pickIn === 0,
    'enemy navigation routes around the fountain on both axes and no spawn or pickup is inside it (path ' +
      FT.pathLen +
      ' nodes, spawns inside ' +
      FT.spawnIn +
      ', pickups inside ' +
      FT.pickIn +
      ')',
  );

  // ---- 11e. food-court chairs face their tables (seat front + backrest on the far side) ----
  const CH = await p.evaluate(() => {
    const g = __game,
      seats = [],
      backs = [],
      tops = [];
    g.scene.traverse((o) => {
      if (!o.isInstancedMesh || !o.geometry || !o.geometry.parameters) return;
      const q = o.geometry.parameters;
      if (q.width === 0.42 && q.height === 0.05 && q.depth === 0.42) seats.push(o);
      else if (q.width === 0.42 && q.height === 0.42 && q.depth === 0.04) backs.push(o);
      else if (q.radiusTop === 0.6 && q.height === 0.05) tops.push(o);
    });
    const m4 = new THREE.Matrix4(),
      v = new THREE.Vector3(),
      tp = [];
    for (const t of tops)
      for (let i = 0; i < t.count; i++) {
        t.getMatrixAt(i, m4);
        tp.push(v.setFromMatrixPosition(m4).clone());
      }
    const res = [];
    const S = seats[0],
      B = backs[0];
    if (S && B)
      for (let i = 0; i < S.count; i++) {
        S.getMatrixAt(i, m4);
        const sp = new THREE.Vector3().setFromMatrixPosition(m4);
        const e = m4.elements;
        const face = new THREE.Vector2(e[8], e[10]).normalize(); // seat local +z = front
        B.getMatrixAt(i, m4);
        const bp = new THREE.Vector3().setFromMatrixPosition(m4);
        let best = null,
          bd = 1e9;
        for (const t of tp) {
          const d = Math.hypot(t.x - sp.x, t.z - sp.z);
          if (d < bd) {
            bd = d;
            best = t;
          }
        }
        const toT = new THREE.Vector2(best.x - sp.x, best.z - sp.z).normalize();
        // backrest is on the far side from the table: (backrest - seat) points away from the table
        const bk = new THREE.Vector2(bp.x - sp.x, bp.z - sp.z);
        const bkLen = bk.length();
        bk.normalize();
        res.push({
          x: +sp.x.toFixed(2),
          z: +sp.z.toFixed(2),
          dot: face.dot(toT),
          backDot: bkLen > 0.05 ? bk.dot(toT) : -1,
          tableDist: bd,
          tipped: sp.y < 0.3,
        });
      }
    return { nSeats: seats.length, nBacks: backs.length, nTables: tp.length, res };
  });
  ok(
    CH.nSeats === 1 && CH.nBacks === 1 && CH.nTables >= 20 && CH.res.length >= 80,
    'food-court seating found: ' + CH.nTables + ' tables, ' + CH.res.length + ' chairs',
  );
  ok(
    CH.res.every((r) => r.tableDist > 0.8 && r.tableDist < 1.2 && r.dot > 0.97),
    'every chair faces the centre of its nearest table (min facing dot ' +
      Math.min(...CH.res.map((r) => r.dot)).toFixed(3) +
      ', ' +
      CH.res.length +
      ' chairs)',
  );
  ok(
    CH.res.filter((r) => !r.tipped).length >= 40 &&
      CH.res.filter((r) => !r.tipped).every((r) => r.backDot < -0.9),
    'every upright chair has its backrest on the far side from the table (max back-to-table dot ' +
      Math.max(...CH.res.filter((r) => !r.tipped).map((r) => r.backDot)).toFixed(3) +
      ')',
  );

  // ---- 11c. accurate maps: per-floor, per-viewing-direction map textures + a YOU ARE HERE marker at the kiosk's true position ----
  const MP = await p.evaluate(() => {
    const g = __game,
      out = { faces: [], texs: new Set(), px: 0 };
    const texList = [];
    const sample = (img, x, y) => {
      const d = img
        .getContext('2d')
        .getImageData(
          Math.max(0, Math.min(img.width - 1, Math.round(x))),
          Math.max(0, Math.min(img.height - 1, Math.round(y))),
          1,
          1,
        ).data;
      return [d[0], d[1], d[2]];
    };
    for (const k of g.KIOSKS)
      for (const f of k.faces) {
        const km = f.userData.kioskMap;
        if (!km) {
          out.faces.push({ k: [k.x, k.z], missing: true });
          continue;
        }
        const m = km.tex.userData.kioskMap,
          img = km.tex.image,
          N = m.N,
          S = m.scale,
          C = [m.cx, m.cz],
          size = m.size;
        if (!texList.includes(km.tex)) texList.push(km.tex);
        f.updateWorldMatrix(true, true);
        km.mapMesh.updateWorldMatrix(true, false);
        km.marker.updateWorldMatrix(true, false);
        km.labelMesh.updateWorldMatrix(true, false);
        // viewer frame, taken from a real camera standing in front of this lit face and looking at it
        const fp = new THREE.Vector3().setFromMatrixPosition(f.matrixWorld),
          nrm = new THREE.Vector3(0, 0, 1).transformDirection(f.matrixWorld);
        const cam = new THREE.PerspectiveCamera();
        cam.position.copy(fp).addScaledVector(nrm, 2);
        cam.lookAt(fp);
        cam.updateMatrixWorld(true);
        const e = cam.matrixWorld.elements,
          right = [e[0], e[2]],
          fwd = [-e[8], -e[10]];
        const inv = new THREE.Matrix4().copy(km.mapMesh.matrixWorld).invert();
        const toCanvas = (obj) => {
          const wp = new THREE.Vector3().setFromMatrixPosition(obj.matrixWorld).applyMatrix4(inv);
          return [(wp.x / size + 0.5) * N, (0.5 - wp.y / size) * N, wp.z];
        };
        const toWorld = (cx, cy) => [
          C[0] + right[0] * ((cx - N / 2) / S) + fwd[0] * ((N / 2 - cy) / S),
          C[1] + right[1] * ((cx - N / 2) / S) + fwd[1] * ((N / 2 - cy) / S),
        ];
        const toPx = (x, z) => {
          const dx = x - C[0],
            dz = z - C[1];
          return [
            N / 2 + (dx * right[0] + dz * right[1]) * S,
            N / 2 - (dx * fwd[0] + dz * fwd[1]) * S,
          ];
        };
        const dotPx = toCanvas(km.marker),
          labPx = toCanvas(km.labelMesh);
        const mw = toWorld(dotPx[0], dotPx[1]);
        const lw = (km.labelMesh.geometry.parameters.width / size) * N,
          lh = (km.labelMesh.geometry.parameters.height / size) * N;
        const labRect = {
          x0: labPx[0] - lw / 2,
          x1: labPx[0] + lw / 2,
          y0: labPx[1] - lh / 2,
          y1: labPx[1] + lh / 2,
        };
        const dr = ((km.marker.geometry.parameters.width / size) * N) / 2;
        const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
        const dotRect = {
          x0: dotPx[0] - dr,
          x1: dotPx[0] + dr,
          y0: dotPx[1] - dr,
          y1: dotPx[1] + dr,
        };
        const baseHits = m.labels.filter((l) => hit(labRect, l) || hit(dotRect, l)).length;
        const obsHits = m.obstacles.filter((o) => o.k !== 'dot' && hit(labRect, o)).length; // the marker itself may sit on a connector it really stands beside
        const baseOverlap = [];
        for (let i = 0; i < m.labels.length; i++)
          for (let j = i + 1; j < m.labels.length; j++)
            if (hit(m.labels[i], m.labels[j]))
              baseOverlap.push(m.labels[i].t + '/' + m.labels[j].t);
        const labObs = m.labels.filter((l) => m.obstacles.some((o) => hit(l, o))).map((l) => l.t);
        const inBounds =
          [labRect.x0, labRect.y0].every((v) => v >= 0) &&
          [labRect.x1, labRect.y1].every((v) => v <= N) &&
          dotRect.x0 >= 0 &&
          dotRect.y0 >= 0 &&
          dotRect.x1 <= N &&
          dotRect.y1 <= N &&
          m.labels.every((l) => l.x0 >= 0 && l.y0 >= 0 && l.x1 <= N && l.y1 <= N);
        // landmarks: pixels of the drawn map at the positions where the real level has them
        const lum = (c) => c[0] + c[1] + c[2];
        const fp1 = toPx(-30, 0),
          atr = toPx(20, 0),
          nwStrip = toPx(-18, 80),
          voidPts = [
            [0, 10],
            [30, -10],
            [60, 12],
            [-55, -12],
            [115, 8],
          ].map((q) => sample(img, ...toPx(q[0], q[1]))),
          nwOut = toPx(-60, 80),
          spawn = toPx(k.x, k.z),
          wingOut = toPx(60, 80);
        const lv = km.tex.userData.kioskMap.lv;
        out.faces.push({
          k: [k.x, k.z, k.y],
          lv,
          key: m.key,
          N,
          imgW: img.width,
          imgH: img.height,
          aniso: km.tex.anisotropy,
          mapW: km.mapMesh.geometry.parameters.width,
          side: km.mapMesh.parent === f,
          dotErr: Math.hypot(mw[0] - k.x, mw[1] - k.z),
          dotZ: dotPx[2],
          dotPx: dotPx.map((v) => +v.toFixed(1)),
          baseHits,
          obsHits,
          baseOverlap,
          labObs,
          inBounds,
          clash: km.clash,
          upright:
            Math.abs(
              new THREE.Vector3(1, 0, 0)
                .transformDirection(km.labelMesh.matrixWorld)
                .dot(new THREE.Vector3(1, 0, 0).transformDirection(f.matrixWorld)) - 1,
            ) < 1e-3,
          fountain: sample(img, fp1[0], fp1[1]),
          atrium: sample(img, atr[0], atr[1]),
          nwStrip: sample(img, nwStrip[0], nwStrip[1]),
          nwOut: sample(img, nwOut[0], nwOut[1]),
          wingOut: sample(img, wingOut[0], wingOut[1]),
          here: sample(img, spawn[0], spawn[1]),
          voidPts,
          right,
          fwd,
          nrm: [nrm.x, nrm.z],
          lumF: lum(sample(img, fp1[0], fp1[1])),
        });
      }
    return {
      faces: out.faces,
      nTex: texList.length,
      texPx: texList.reduce((a, t) => a + t.image.width * t.image.height, 0),
      nKiosk: g.KIOSKS.length,
    };
  });
  const MF = MP.faces;
  ok(
    MF.length === 22 &&
      MF.every((i) => !i.missing && i.side && i.imgW >= 512 && i.imgW === i.imgH && i.aniso > 1),
    'every kiosk face has its own map plane over the shared directory, map textures are >= 512 px with anisotropic filtering (' +
      MF.length +
      ' faces)',
  );
  ok(
    MP.nTex >= 6 && MP.nTex <= 8 && MP.texPx <= 8 * 768 * 768,
    'map textures are shared per floor and viewing direction, not per kiosk: ' +
      MP.nTex +
      ' textures for ' +
      MP.nKiosk +
      ' kiosks (' +
      (MP.texPx / 1e6).toFixed(2) +
      ' Mpx total)',
  );
  ok(
    MF.every((i) => i.dotErr < 0.4 && i.dotZ >= -1e-4),
    "YOU ARE HERE marker sits at the kiosk's true world position on every face (max error " +
      Math.max(...MF.map((i) => i.dotErr)).toFixed(3) +
      ' m)',
  );
  ok(
    new Set(MF.map((i) => i.key + '@' + i.dotPx.join(','))).size === MF.length,
    'every face has its own marker position (' +
      new Set(MF.map((i) => i.key + '@' + i.dotPx.join(','))).size +
      ' distinct)',
  );
  ok(
    MF.every((i) => {
      const rr = Math.round(i.right[0]) * 1,
        ff = [Math.round(i.fwd[0]), Math.round(i.fwd[1])];
      return (
        Math.abs(i.fwd[0] + i.nrm[0]) < 1e-3 && Math.abs(i.fwd[1] + i.nrm[1]) < 1e-3 && i.upright
      );
    }),
    'map up = the way the viewer faces (opposite the lit face normal); marker and labels stay upright on the panel',
  );
  ok(
    MF.filter((i) => i.lv === 0).length > 0 &&
      MF.filter((i) => i.lv === 0).every((i) => i.fountain[2] > 115 && i.fountain[1] > 95),
    'ground maps draw the fountain exactly where it stands in the level, in every rotation (' +
      MF.filter((i) => i.lv === 0)
        .map((i) => i.fountain.join('/'))
        .slice(0, 3)
        .join(' | ') +
      ' ...)',
  );
  ok(
    MF.every(
      (i) =>
        i.nwStrip[1] > 30 &&
        i.nwOut[1] < 22 &&
        i.wingOut[1] < 22 &&
        (i.lv === 0
          ? i.voidPts.filter((c) => c[1] >= 40).length >= 3
          : i.voidPts.filter((c) => c[1] < 24).length >= 3) &&
        i.here[1] > 30,
    ),
    'maps show the real floor plan in every rotation: north-wing walkway lit, outside dark; atrium floor on the ground, open void on levels 2 and 3; kiosk stands on floor (' +
      MF.filter(
        (i) =>
          !(
            i.nwStrip[1] > 30 &&
            i.nwOut[1] < 22 &&
            i.wingOut[1] < 22 &&
            (i.lv === 0
              ? i.voidPts.filter((c) => c[1] >= 40).length >= 3
              : i.voidPts.filter((c) => c[1] < 24).length >= 3) &&
            i.here[1] > 30
          ),
      )
        .map(
          (i) => i.key + JSON.stringify([i.nwStrip, i.nwOut, i.here, i.voidPts.map((c) => c[1])]),
        )
        .join(' ') +
      ')',
  );
  ok(
    MF.every((i) => i.baseOverlap.length === 0 && i.labObs.length === 0),
    'map labels never overlap each other or the fountain, carousel, escalators or compass' +
      (MF.some((i) => i.baseOverlap.length || i.labObs.length)
        ? ' -> ' +
          JSON.stringify(
            MF.filter((i) => i.baseOverlap.length || i.labObs.length).map((i) => [
              i.key,
              i.baseOverlap,
              i.labObs,
            ]),
          )
        : ''),
  );
  ok(
    MF.every((i) => i.baseHits === 0 && i.obsHits === 0 && i.inBounds),
    'YOU ARE HERE marker and its label overlap no other label or landmark and stay inside the map (' +
      MF.filter((i) => i.baseHits || i.obsHits || !i.inBounds)
        .map((i) => i.k.join(',') + '/' + i.key)
        .join('; ') +
      ')',
  );
  // ---- 12. intro still lands on the full mix ----
  await p.evaluate(() => {
    __game.quitToTitle();
    __game.startIntro();
    const g = __game;
    g.manual = true;
    while (g.INTRO.on && !g.INTRO.music) g.step(1 / 60, true);
    for (let i = 0; i < 30; i++) g.step(1 / 60, true);
  });
  ok(
    await p.evaluate(
      () =>
        __game.state === 'intro' &&
        __game.INTRO.music &&
        __game.A.wantTrack === 1 &&
        __game.A.cur &&
        __game.A.cur.i === 1 &&
        __game.A.cur.tr === __game.TRACKS[1],
    ),
    'intro title slam still drops into the level-1 Future Club mix',
  );
  await p.evaluate(() => {
    __game.finishIntro(false);
    __game.manual = false;
  });
  ok(
    !/robert|kandle/i.test(await p.evaluate(() => document.documentElement.outerHTML)),
    'no "Robert"/"Kandle" in the page',
  );
  // ---- 11f. photo booths: count, open high-traffic placement, clearance, solid to player/enemies/bullets ----
  const PBOOTH = await p.evaluate(() => {
    const g = __game,
      B = g.PHOTO_BOOTHS || [];
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    const clearKeys = () => {
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) g.keys[k] = false;
    };
    const items = B.map((b) => {
      const F = b.y,
        ca = Math.abs(Math.cos(b.ry)),
        sa = Math.abs(Math.sin(b.ry));
      const hx = (b.w * ca + b.d * sa) / 2,
        hz = (b.w * sa + b.d * ca) / 2;
      const dist = (x0, x1, z0, z1) =>
        Math.hypot(
          Math.max(x0 - (b.x + hx), 0, b.x - hx - x1),
          Math.max(z0 - (b.z + hz), 0, b.z - hz - z1),
        );
      let tall = 99,
        any = 99;
      for (const s of g.solids) {
        if (!(s.minY < F + 0.6 && s.maxY > F + 0.6)) continue;
        if (
          Math.abs((s.minX + s.maxX) / 2 - b.x) < 0.05 &&
          Math.abs((s.minZ + s.maxZ) / 2 - b.z) < 0.05 &&
          Math.abs(s.minY - F) < 0.01 &&
          s.maxY - s.minY > 1.9
        )
          continue; // the booth's own collider
        const d = dist(s.minX, s.maxX, s.minZ, s.maxZ),
          w = s.maxX - s.minX,
          dd = s.maxZ - s.minZ;
        if (s.maxY - s.minY >= 1.2 && (w > 4 || dd > 4)) tall = Math.min(tall, d);
        any = Math.min(any, d);
      }
      let rail = 99;
      for (const R of g.RAILS) {
        if (Math.abs(R[4] - F) > 0.3)
          rail = Math.min(
            rail,
            dist(
              Math.min(R[0], R[1]) - 0.1,
              Math.max(R[0], R[1]) + 0.1,
              Math.min(R[2], R[3]) - 0.1,
              Math.max(R[2], R[3]) + 0.1,
            ),
          );
      }
      let kiosk = 99;
      for (const k of g.KIOSKS)
        if (Math.abs(k.y - F) < 0.1) kiosk = Math.min(kiosk, Math.hypot(k.x - b.x, k.z - b.z));
      let spawn = 99;
      for (const q of g.SPAWNS)
        if (Math.abs(q[1] - F) < 0.3) spawn = Math.min(spawn, Math.hypot(q[0] - b.x, q[2] - b.z));
      let tree = 99;
      for (const t of g.TREES || []) {
        const tx = t.x ?? t[0],
          tz = t.z ?? t[2],
          ty = t.y ?? t[1] ?? 0;
        if (Math.abs(ty - F) < 0.3) tree = Math.min(tree, Math.hypot(tx - b.x, tz - b.z));
      }
      // collider covers the booth footprint, from the floor up to its top
      const col = g.solids.find(
        (s) =>
          Math.abs((s.minX + s.maxX) / 2 - b.x) < 0.05 &&
          Math.abs((s.minZ + s.maxZ) / 2 - b.z) < 0.05 &&
          s.maxY - s.minY > 1.9 &&
          s.minY <= F + 0.01,
      );
      // bullets: rays through the booth from 4 sides at chest height
      const yb = F + 1.0,
        L = 3;
      let shotsBlocked = 0;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const a = new THREE.Vector3(b.x + dx * L, yb, b.z + dz * L),
          e = new THREE.Vector3(b.x - dx * L, yb, b.z - dz * L);
        if (g.segmentSolidProj(a, e)) shotsBlocked++;
      }
      // walk / hop straight at it from 4 sides
      let minIn = 99,
        climbs = 0,
        skipped = 0,
        approaches = 0;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        for (const jump of [false, true]) {
          if (Math.abs(g.groundAt(b.x + dx * 5, b.z + dz * 5, F + 0.3, 0.3) - F) > 0.05) {
            skipped++;
            continue;
          } // start would be off the floor (atrium void / past the railing)
          g.player.pos.set(b.x + dx * 5, F, b.z + dz * 5);
          g.player.vel.set(0, 0, 0);
          g.player.onGround = true;
          g.player.health = 100;
          clearKeys();
          g.keys.KeyW = true;
          approaches++;
          for (let i = 0; i < 300; i++) {
            g.player.yaw = Math.atan2(-(b.x - g.player.pos.x), -(b.z - g.player.pos.z));
            g.keys.Space = jump && i % 24 < 3;
            g.step(1 / 60, true);
            const inside =
              Math.abs(g.player.pos.x - b.x) < hx && Math.abs(g.player.pos.z - b.z) < hz;
            if (inside && g.player.onGround) climbs++;
            const dEdge = Math.hypot(
              Math.max(Math.abs(g.player.pos.x - b.x) - hx, 0),
              Math.max(Math.abs(g.player.pos.z - b.z) - hz, 0),
            );
            minIn = Math.min(minIn, dEdge);
          }
          clearKeys();
        }
      // walk around it (octagon of waypoints 0.9 m outside the footprint), no snagging
      const R = Math.hypot(hx, hz) + 0.9,
        wps = [];
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        wps.push([b.x + R * Math.cos(a), b.z + R * Math.sin(a)]);
      }
      g.player.pos.set(wps[0][0], F, wps[0][1]);
      g.player.vel.set(0, 0, 0);
      g.player.onGround = true;
      clearKeys();
      g.keys.KeyW = true;
      let reached = 0,
        stuck = null;
      const startBlk = g.blocked(wps[0][0], wps[0][1], F + 0.05, F + 1.75, 0.35);
      for (const [wx, wz] of wps.slice(1)) {
        let stall = 0;
        for (let i = 0; i < 400; i++) {
          const dx = wx - g.player.pos.x,
            dz = wz - g.player.pos.z;
          if (Math.hypot(dx, dz) < 0.3) {
            reached++;
            break;
          }
          g.player.yaw = Math.atan2(-dx, -dz);
          const px = g.player.pos.x,
            pz = g.player.pos.z;
          g.step(1 / 60, true);
          if (Math.hypot(g.player.pos.x - px, g.player.pos.z - pz) < 0.001) stall++;
          else stall = 0;
          if (stall > 25) {
            stuck = [+g.player.pos.x.toFixed(2), +g.player.pos.z.toFixed(2)];
            break;
          }
        }
        if (stuck) break;
      }
      clearKeys();
      // enemy nav around the booth
      const lv = F < 1 ? 0 : F < 8 ? 1 : 2;
      const np = g.navPath(lv, b.x - 8, b.z, b.x + 8, b.z);
      const np2 = g.navPath(lv, b.x, b.z - 6, b.x, b.z + 6);
      const insidePath = (q) => Math.abs(q.x - b.x) < hx + 0.3 && Math.abs(q.z - b.z) < hz + 0.3;
      return {
        x: b.x,
        z: b.z,
        F,
        tall: +tall.toFixed(2),
        any: +any.toFixed(2),
        rail: +rail.toFixed(2),
        kiosk: +kiosk.toFixed(1),
        spawn: +spawn.toFixed(1),
        tree: +tree.toFixed(1),
        colTop: col ? +(col.maxY - F).toFixed(2) : 0,
        shotsBlocked,
        climbs,
        approaches,
        skipped,
        reached,
        need: wps.length - 1,
        stuck,
        startBlk,
        navX: !!np && !np.some(insidePath),
        navZ: !!np2 && !np2.some(insidePath),
      };
    });
    // shared textures/materials: collect unique textures on booth meshes
    const texs = new Set(),
      mats = new Set();
    for (const b of B)
      b.group.traverse((o) => {
        if (o.isMesh) {
          mats.add(o.material);
          if (o.material.map) texs.add(o.material.map);
        }
      });
    return { n: B.length, items, nTex: texs.size, nMat: mats.size };
  });
  const BI = PBOOTH.items;
  ok(
    PBOOTH.n >= 2 && PBOOTH.n <= 3,
    'there are 2-3 photo booths: ' +
      PBOOTH.n +
      ' at ' +
      BI.map((i) => '(' + i.x + ',' + i.z + ' F' + i.F + ')').join(' '),
  );
  ok(
    BI.length && BI.every((i) => i.tall >= 2.5 && i.rail >= 2.5),
    'every photo booth is out in the open, >= 2.5 m from walls, storefronts and railings (min wall/storefront ' +
      Math.min(...BI.map((i) => i.tall)).toFixed(2) +
      ' m, min rail ' +
      Math.min(...BI.map((i) => i.rail)).toFixed(2) +
      ' m)',
  );
  ok(
    BI.length && BI.every((i) => i.any >= 2.5),
    'every photo booth keeps >= 2.5 m from every other solid (planters, benches, columns, kiosks, trees): min ' +
      Math.min(...BI.map((i) => i.any)).toFixed(2) +
      ' m',
  );
  ok(
    BI.length && BI.every((i) => i.kiosk >= 6 && i.spawn >= 3 && i.tree >= 3),
    'photo booths do not crowd the kiosks, spawns or trees (min kiosk ' +
      Math.min(...BI.map((i) => i.kiosk)) +
      ' m, spawn ' +
      Math.min(...BI.map((i) => i.spawn)) +
      ' m, tree ' +
      Math.min(...BI.map((i) => i.tree)) +
      ' m)',
  );
  ok(
    BI.length && BI.every((i) => i.colTop >= 2.0),
    'each photo booth has a solid collider from the floor to its top (' +
      BI.map((i) => i.colTop).join(', ') +
      ' m)',
  );
  ok(
    BI.length && BI.every((i) => i.shotsBlocked === 4),
    'bullets do not pass through a photo booth (rays blocked from 4 sides: ' +
      BI.map((i) => i.shotsBlocked + '/4').join(', ') +
      ')',
  );
  ok(
    BI.length && BI.every((i) => i.climbs === 0 && i.approaches >= 4),
    'walking or hopping straight at a photo booth from every side that is on its floor never gets the player inside it (' +
      BI.map((i) => i.approaches + ' approaches').join(', ') +
      ')',
  );
  ok(
    BI.length && BI.every((i) => !i.stuck && !i.startBlk && i.reached === i.need),
    'the player can walk all the way around each photo booth without snagging (' +
      BI.map((i) => i.reached + '/' + i.need).join(', ') +
      ')',
  );
  ok(
    BI.length && BI.every((i) => i.navX && i.navZ),
    'enemy navigation routes around every photo booth on both axes (' +
      BI.map((i) => i.navX + '/' + i.navZ).join(', ') +
      ')',
  );
  ok(
    PBOOTH.nTex <= 8 && PBOOTH.nMat <= 12,
    'photo booths share their textures and materials (' +
      PBOOTH.nTex +
      ' textures, ' +
      PBOOTH.nMat +
      ' materials for ' +
      PBOOTH.n +
      ' booths)',
  );

  // ---- 11g. roped-off display car on the ground floor: placement, rope (blocks walking, jumpable), hood (jumpable), cabin (blocks), shots ----
  const CARX = await p.evaluate(() => {
    const g = __game,
      C = g.DISPLAY_CAR,
      cx = C.x,
      cz = C.z,
      RX = C.ropeX,
      RZ = C.ropeZ;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    const clearKeys = () => {
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) g.keys[k] = false;
    };
    const own = new Set([...Object.values(C.solidRefs), ...C.ropeSolids]);
    // ---- placement / clearance: rope rectangle vs everything else ----
    const rect = [cx - RX - 0.07, cx + RX + 0.07, cz - RZ - 0.07, cz + RZ + 0.07];
    const dRect = (a, b, c, d) =>
      Math.hypot(Math.max(a - rect[1], 0, rect[0] - b), Math.max(c - rect[3], 0, rect[2] - d));
    let anySolid = 99,
      anyBox = null;
    for (const s of g.solids) {
      if (own.has(s) || !(s.minY < 2.0 && s.maxY > 0.25)) continue;
      const d = dRect(s.minX, s.maxX, s.minZ, s.maxZ);
      if (d < anySolid) {
        anySolid = d;
        anyBox = [s.minX, s.maxX, s.minZ, s.maxZ, s.minY, s.maxY].map((v) => +v.toFixed(1));
      }
    }
    let rail = 99;
    for (const R of g.RAILS) {
      if (Math.abs(R[4]) > 0.3) continue;
      rail = Math.min(
        rail,
        dRect(
          Math.min(R[0], R[1]) - 0.1,
          Math.max(R[0], R[1]) + 0.1,
          Math.min(R[2], R[3]) - 0.1,
          Math.max(R[2], R[3]) + 0.1,
        ),
      );
    }
    let esc = 99;
    for (const k of g.CONNS)
      if (k.fa === 0 || k.fb === 0)
        esc = Math.min(esc, dRect(k.zone[0], k.zone[1], k.zone[2], k.zone[3]));
    let kiosk = 99;
    for (const k of g.KIOSKS)
      kiosk = Math.min(kiosk, Math.hypot(k.x - cx, k.z - cz) - (k.y > 1 ? -99 : 0));
    let kioskG = 99;
    for (const k of g.KIOSKS)
      if (k.y < 1) kioskG = Math.min(kioskG, dRect(k.x - 1.2, k.x + 1.2, k.z - 1.2, k.z + 1.2));
    let booth = 99;
    for (const b of g.PHOTO_BOOTHS)
      if (b.y < 1) booth = Math.min(booth, dRect(b.x - 1, b.x + 1, b.z - 1, b.z + 1));
    const FX = -30;
    const fount = dRect(FX - 3.6, FX + 3.6, -3.6, 3.6);
    let tree = 99;
    for (const t of g.TREES)
      if (Math.abs(t[2]) < 0.3) tree = Math.min(tree, dRect(t[0], t[0], t[1], t[1]));
    let spawn = 99;
    for (const q of g.SPAWNS)
      if (Math.abs(q[1]) < 0.3) spawn = Math.min(spawn, dRect(q[0], q[0], q[2], q[2]));
    let pick = 99;
    for (const q of g.PICK_SPOTS || [])
      if (Math.abs(q[1] || 0) < 0.3) pick = Math.min(pick, dRect(q[0], q[0], q[2], q[2]));
    // food court chairs (instanced seats) and carousel
    let chair = 99;
    {
      const m4 = new THREE.Matrix4(),
        v = new THREE.Vector3();
      g.scene.traverse((o) => {
        if (!o.isInstancedMesh || !o.geometry || !o.geometry.parameters) return;
        const q = o.geometry.parameters;
        if (q.width === 0.42 && q.height === 0.05 && q.depth === 0.42)
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, m4);
            v.setFromMatrixPosition(m4);
            chair = Math.min(chair, dRect(v.x, v.x, v.z, v.z));
          }
      });
    }
    const carousel = Math.max(0, Math.hypot(g.CAR_X - cx, 0 - cz) - g.CAR_R) - Math.hypot(RX, RZ);
    // traffic: share of random ground-floor spawn-to-spawn routes that pass within 8 m of the car (deterministic LCG)
    let s = 4242;
    const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const sp = g.SPAWNS.filter((q) => Math.abs(q[1]) < 0.3);
    let routes = 0,
      near = 0;
    for (let i = 0; i < 400; i++) {
      const a = sp[(rnd() * sp.length) | 0],
        c = sp[(rnd() * sp.length) | 0];
      if (Math.hypot(a[0] - c[0], a[2] - c[2]) < 30) continue;
      const path = g.navPath(0, a[0], a[2], c[0], c[2]);
      if (!path) continue;
      routes++;
      if (path.some((q) => Math.hypot(q.x - cx, q.z - cz) < 8)) near++;
    }
    // geometry budget
    let nMesh = 0,
      tris = 0;
    const mats = new Set();
    C.group.traverse((o) => {
      if (o.isMesh) {
        nMesh++;
        tris += o.geometry.attributes.position.count / 3;
        mats.add(o.material);
      }
    });
    // solid heights
    const hood = C.solidRefs.hood,
      deck = C.solidRefs.deck,
      cab = C.solidRefs.cabin;
    // post height: tallest point of the chrome post mesh
    let postTop = 0;
    C.group.traverse((o) => {
      if (
        o.isMesh &&
        o.material.metalness === 1 &&
        o.material.roughness < 0.3 &&
        o.material.color.getHex() === 0xd5dcee
      ) {
        o.geometry.computeBoundingBox();
        postTop = Math.max(postTop, o.geometry.boundingBox.max.y);
      }
    });
    // ---- helper: run the real player step toward a target ----
    const run = (sx, sz, tx, tz, frames, jumpEvery, opts = {}) => {
      g.player.pos.set(sx, opts.y0 || 0, sz);
      g.player.vel.set(0, 0, 0);
      g.player.onGround = true;
      g.player.health = 100;
      clearKeys();
      g.keys.KeyW = true;
      let maxY = 0,
        minDx = 99,
        minDz = 99,
        onTopFrames = 0,
        topX = 99,
        enteredRope = false,
        hoodStand = 0,
        deckStand = 0,
        cabinIn = 0;
      for (let i = 0; i < frames; i++) {
        g.player.yaw = Math.atan2(-(tx - g.player.pos.x), -(tz - g.player.pos.z));
        g.player.pitch = 0;
        g.keys.Space = jumpEvery > 0 && i % jumpEvery < 3;
        g.step(1 / 60, true);
        const P = g.player.pos,
          dx = P.x - cx,
          dz = P.z - cz;
        maxY = Math.max(maxY, P.y);
        minDx = Math.min(minDx, Math.abs(dx));
        minDz = Math.min(minDz, Math.abs(dz));
        if (Math.abs(dx) < RX - 0.1 && Math.abs(dz) < RZ - 0.1) enteredRope = true;
        if (
          g.player.onGround &&
          Math.abs(P.y - C.hoodTop) < 0.06 &&
          dx > 0.55 &&
          dx < C.halfLen + 0.3 &&
          Math.abs(dz) < 1.1
        )
          hoodStand++;
        if (
          g.player.onGround &&
          Math.abs(P.y - C.deckTop) < 0.06 &&
          dx < -1.55 &&
          dx > -C.halfLen - 0.3 &&
          Math.abs(dz) < 1.1
        )
          deckStand++;
        if (P.x - 0.3 < cx + 0.55 && P.x + 0.3 > cx - 1.55 && Math.abs(dz) < 0.9 && P.y < 3.0)
          cabinIn++;
      }
      clearKeys();
      return {
        x: +(g.player.pos.x - cx).toFixed(2),
        z: +(g.player.pos.z - cz).toFixed(2),
        y: +g.player.pos.y.toFixed(2),
        maxY: +maxY.toFixed(2),
        enteredRope,
        hoodStand,
        deckStand,
        cabinIn,
        minDx: +minDx.toFixed(2),
        minDz: +minDz.toFixed(2),
      };
    };
    // rope blocks walking: walk at it from 4 sides (straight at the car centre) and at the middle of each rope run
    const walkIn = [];
    for (const [nm, sx, sz, tx, tz] of [
      ['east', cx + 7, cz, cx, cz],
      ['west', cx - 7, cz, cx, cz],
      ['north', cx - 1.1, cz + 6.5, cx - 1.1, cz],
      ['south', cx + 1.1, cz - 6.5, cx + 1.1, cz],
      ['east-mid', cx + 7, cz + 1.0, cx, cz + 1.0],
      ['north-east corner', cx + RX + 3, cz + RZ + 3, cx, cz],
    ]) {
      const r = run(sx, sz, tx, tz, 360, 0);
      walkIn.push({ nm, ...r, outside: !r.enteredRope && r.maxY < 0.3 });
    }
    // rope is jumpable: hop at it (spam jump) from the long side and from the nose side
    const jumpIn = [];
    for (const [nm, sx, sz, tx, tz] of [
      ['north side', cx - 1.1, cz + 5.2, cx - 1.1, cz],
      ['south side', cx - 1.1, cz - 5.2, cx - 1.1, cz],
      ['east end', cx + 5.2, cz + 0.7, cx, cz + 0.7],
      ['west end', cx - 5.2, cz + 0.7, cx, cz + 0.7],
    ]) {
      let best = null;
      for (const ev of [20, 26, 32, 40]) {
        const r = run(sx, sz, tx, tz, 200, ev);
        if (!best || (r.enteredRope && !best.enteredRope)) best = { nm, ev, ...r };
        if (best.enteredRope) break;
      }
      jumpIn.push(best);
    }
    // hood: start inside the rope in front of the nose, walk at the car while hopping -> stands on the hood, then on across it; cabin blocks
    const hoodRun = run(cx + 2.85, cz + 0.4, cx - 3, cz + 0.4, 420, 45);
    const hoodRun2 = run(cx + 2.85, cz - 0.4, cx - 3, cz - 0.4, 420, 30);
    const deckRun = run(cx - 2.85, cz + 0.4, cx + 3, cz + 0.4, 420, 45);
    // cabin from the floor beside the car (lane between car and rope): hop into the side of the cabin
    const cabinSide = run(cx - 0.4, cz + 1.5, cx - 0.4, cz - 3, 300, 22);
    const cabinSide2 = run(cx - 0.4, cz - 1.5, cx - 0.4, cz + 3, 300, 22);
    // standing on the hood and trying to climb the cabin / jump over it
    const cabinClimb = run(cx + 1.3, cz, cx - 1.2, cz, 360, 18, { y0: C.hoodTop + 0.01 });
    // blocked/ground probes
    const standHood = g.groundAt(cx + 1.5, cz, 1.5, 0.3),
      standDeck = g.groundAt(cx - 1.9, cz, 1.5, 0.3),
      standCabin = g.groundAt(cx - 0.5, cz, 1.5, 0.3);
    const ropeBlocked = [
      [cx + RX, cz],
      [cx - RX, cz + 0.4],
      [cx - 1.5, cz + RZ],
      [cx + 2, cz - RZ],
    ].map(([x, z]) => g.blocked(x, z, 0.05, 1.8, 0.3));
    const ropeClear = [[cx + RX, cz]].map(([x, z]) => !g.blocked(x, z, 0.55, 2.4, 0.3));
    // shots: real level raycast (same meshes the weapons hit) at body, cabin and roof heights from 4 sides + along the hood; rope and posts are ignored
    const shot = [];
    for (const y of [0.55, 0.9, 1.1])
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const L = 9;
        const d = g.rayLevel([cx + dx * L, y, cz + dz * L], [cx - dx * L, y, cz - dz * L]);
        if (y === 1.3 && dx !== 0) {
          /* hood/deck are lower than 1.3 at the ends: cabin only */
        }
        shot.push({ y, dx, dz, d: +d.toFixed(2), hit: d > 0 && d < L - 0.05 });
      } // any intersection before the ray end (the set-back windshield is ~8.9 m from a start 9 m in front)
    const ropeShots = [];
    for (const x of [cx - 2.27, cx + 2.27])
      for (const sgn of [1, -1]) {
        const a = [x, 0.85, cz + sgn * 5],
          b2 = [x, 0.85, cz + sgn * 1.45];
        const d = g.rayLevel(a, b2);
        const A = new THREE.Vector3(...a),
          Bv = new THREE.Vector3(...b2);
        ropeShots.push({ meshHit: d >= 0, projHit: !!g.segmentSolidProj(A, Bv) });
      }
    // enemy navigation
    const navX = g.navPath(0, cx - 11, cz, cx + 11, cz),
      navZ = g.navPath(0, cx, cz - 9, cx, cz + 9);
    const inRect = (q) => Math.abs(q.x - cx) < RX + 0.2 && Math.abs(q.z - cz) < RZ + 0.2;
    // no snag walking around the rope line at 1.3 m outside
    const wps = [];
    {
      const hx = RX + 1.3,
        hz = RZ + 1.3;
      for (let i = 0; i < 4; i++) {
        const [a, b2, c, d] = [
          [hx, hz, -hx, hz],
          [-hx, hz, -hx, -hz],
          [-hx, -hz, hx, -hz],
          [hx, -hz, hx, hz],
        ][i];
        for (let j = 0; j < 6; j++)
          wps.push([cx + a + ((c - a) * j) / 6, cz + b2 + ((d - b2) * j) / 6]);
      }
      wps.push(wps[0]);
    }
    g.player.pos.set(wps[0][0], 0, wps[0][1]);
    g.player.vel.set(0, 0, 0);
    g.player.onGround = true;
    clearKeys();
    g.keys.KeyW = true;
    let reached = 0,
      stuck = null,
      startBlk = g.blocked(wps[0][0], wps[0][1], 0.05, 1.8, 0.35);
    for (const [wx, wz] of wps.slice(1)) {
      let stall = 0;
      for (let i = 0; i < 400; i++) {
        const dx = wx - g.player.pos.x,
          dz = wz - g.player.pos.z;
        if (Math.hypot(dx, dz) < 0.3) {
          reached++;
          break;
        }
        g.player.yaw = Math.atan2(-dx, -dz);
        const px = g.player.pos.x,
          pz = g.player.pos.z;
        g.step(1 / 60, true);
        if (Math.hypot(g.player.pos.x - px, g.player.pos.z - pz) < 0.001) stall++;
        else stall = 0;
        if (stall > 25) {
          stuck = [+g.player.pos.x.toFixed(2), +g.player.pos.z.toFixed(2)];
          break;
        }
      }
      if (stuck) break;
    }
    clearKeys();
    // walking around the car inside the rope ring (lane between car and rope): no snag corners on the car or the rope
    const iw = [];
    {
      const hx = (C.halfLen + RX) / 2 + 0.0,
        hz = (C.halfWid + RZ) / 2;
      const ax = hx,
        az = hz;
      for (const [a, b2, c, d] of [
        [ax, az, -ax, az],
        [-ax, az, -ax, -az],
        [-ax, -az, ax, -az],
        [ax, -az, ax, az],
      ])
        for (let j = 0; j < 4; j++)
          iw.push([cx + a + ((c - a) * j) / 4, cz + b2 + ((d - b2) * j) / 4]);
      iw.push(iw[0]);
    }
    g.player.pos.set(iw[0][0], 0, iw[0][1]);
    g.player.vel.set(0, 0, 0);
    g.player.onGround = true;
    clearKeys();
    g.keys.KeyW = true;
    let ireached = 0,
      istuck = null;
    const istart = g.blocked(iw[0][0], iw[0][1], 0.05, 1.8, 0.35);
    for (const [wx, wz] of iw.slice(1)) {
      let stall = 0;
      for (let i = 0; i < 400; i++) {
        const dx = wx - g.player.pos.x,
          dz = wz - g.player.pos.z;
        if (Math.hypot(dx, dz) < 0.3) {
          ireached++;
          break;
        }
        g.player.yaw = Math.atan2(-dx, -dz);
        const px = g.player.pos.x,
          pz = g.player.pos.z;
        g.step(1 / 60, true);
        if (Math.hypot(g.player.pos.x - px, g.player.pos.z - pz) < 0.001) stall++;
        else stall = 0;
        if (stall > 25) {
          istuck = [+g.player.pos.x.toFixed(2), +g.player.pos.z.toFixed(2)];
          break;
        }
      }
      if (istuck) break;
    }
    clearKeys();
    return {
      cx,
      cz,
      y: C.group.position.y,
      anySolid: +anySolid.toFixed(2),
      anyBox,
      rail: +rail.toFixed(2),
      esc: +esc.toFixed(2),
      kioskG: +kioskG.toFixed(1),
      booth: +booth.toFixed(1),
      fount: +fount.toFixed(1),
      tree: +tree.toFixed(1),
      spawn: +spawn.toFixed(1),
      pick: +pick.toFixed(1),
      chair: +chair.toFixed(1),
      carousel: +carousel.toFixed(1),
      routes,
      near,
      nMesh,
      tris: Math.round(tris),
      nMat: mats.size,
      hoodH: +hood.maxY.toFixed(2),
      deckH: +deck.maxY.toFixed(2),
      cabH: +cab.maxY.toFixed(2),
      ropeH: +C.ropeSolids[0].maxY.toFixed(2),
      postTop: +postTop.toFixed(2),
      nRope: C.ropeSolids.length,
      nPost: C.posts.length,
      walkIn,
      jumpIn,
      hoodRun,
      hoodRun2,
      deckRun,
      cabinSide,
      cabinSide2,
      cabinClimb,
      standHood,
      standDeck,
      standCabin,
      ropeBlocked,
      ropeClear,
      shot,
      ropeShots,
      navX: !!navX && !navX.some(inRect),
      navZ: !!navZ && !navZ.some(inRect),
      reached,
      need: wps.length - 1,
      stuck,
      startBlk,
      ireached,
      ineed: iw.length - 1,
      istuck,
      istart,
    };
  });
  ok(
    Math.abs(CARX.y) < 0.01 &&
      Math.abs(CARX.cz) > 10 &&
      Math.abs(CARX.cz) < 26 &&
      Math.abs(CARX.cx + 20) < 15,
    'display car stands on the ground floor in the open concourse at (' +
      CARX.cx +
      ', ' +
      CARX.cz +
      ')',
  );
  ok(
    CARX.anySolid >= 2.5 && CARX.rail >= 2.5 && CARX.esc >= 2.5,
    'rope line keeps >= 2.5 m of walkway to every solid, railing and escalator (solids ' +
      CARX.anySolid +
      ' m, rails ' +
      CARX.rail +
      ' m, escalators ' +
      CARX.esc +
      ' m)',
  );
  ok(
    CARX.kioskG >= 6 &&
      CARX.booth >= 6 &&
      CARX.fount >= 6 &&
      CARX.tree >= 2.5 &&
      CARX.chair >= 6 &&
      CARX.carousel >= 6,
    'clear of kiosks, photo booths, fountain, trees, food-court seating and carousel (kiosk ' +
      CARX.kioskG +
      ', booth ' +
      CARX.booth +
      ', fountain ' +
      CARX.fount +
      ', tree ' +
      CARX.tree +
      ', chairs ' +
      CARX.chair +
      ', carousel ' +
      CARX.carousel +
      ' m)',
  );
  ok(
    CARX.spawn >= 2.5 && CARX.pick >= 2.5,
    'no spawn or pickup inside or beside the rope line (spawn ' +
      CARX.spawn +
      ' m, pickup ' +
      CARX.pick +
      ' m)',
  );
  ok(
    CARX.routes > 100 && CARX.near / CARX.routes >= 0.15,
    'high-traffic spot: ' +
      CARX.near +
      ' of ' +
      CARX.routes +
      ' random ground-floor routes pass within 8 m (median open spot on the ground floor: about 8%)',
  );
  ok(
    CARX.nMesh <= 20 && CARX.tris <= 12000 && CARX.nMat <= 16,
    'car geometry is modest (' +
      CARX.nMesh +
      ' meshes, ' +
      CARX.tris +
      ' triangles, ' +
      CARX.nMat +
      ' materials)',
  );
  ok(
    CARX.hoodH >= 1.0 &&
      CARX.hoodH <= 1.1 &&
      CARX.deckH >= 1.0 &&
      CARX.deckH <= 1.1 &&
      CARX.cabH >= 2.5 &&
      CARX.ropeH >= 0.9 &&
      CARX.ropeH <= 1.0 &&
      CARX.postTop >= 0.9 &&
      CARX.postTop <= 1.0,
    'collision heights: hood ' +
      CARX.hoodH +
      ' m, rear deck ' +
      CARX.deckH +
      ' m, cabin ' +
      CARX.cabH +
      ' m, rope ' +
      CARX.ropeH +
      ' m (posts ' +
      CARX.postTop +
      ' m)',
  );
  ok(
    CARX.nRope === 4 &&
      CARX.nPost >= 10 &&
      CARX.ropeBlocked.length === 4 &&
      CARX.ropeBlocked.every(Boolean) &&
      CARX.ropeClear.length === 1 &&
      CARX.ropeClear.every(Boolean),
    'rope is a wall for a walker but a jumper clears it (' +
      CARX.nPost +
      ' stanchions, blocked at ' +
      CARX.ropeBlocked.join('/') +
      ', clear when feet are at 0.55 m: ' +
      CARX.ropeClear.join('/') +
      ')',
  );
  ok(
    CARX.walkIn.length === 6 && CARX.walkIn.every((w) => w.outside),
    'walking straight into the rope from every side stops outside it (' +
      CARX.walkIn.map((w) => w.nm + ' ' + w.x + ',' + w.z).join('; ') +
      ')',
  );
  ok(
    CARX.jumpIn.length === 4 && CARX.jumpIn.every((w) => w.enteredRope),
    'the player can jump over the rope from the long sides and from both ends (' +
      CARX.jumpIn.map((w) => w.nm + (w.enteredRope ? ' in' : ' OUT') + ' @' + w.ev).join(', ') +
      ')',
  );
  ok(
    CARX.hoodRun.hoodStand > 10 &&
      CARX.hoodRun2.hoodStand > 10 &&
      Math.abs(CARX.standHood - 1.02) < 0.05,
    'the low hood is jumpable onto and walkable across (hood standing frames ' +
      CARX.hoodRun.hoodStand +
      '/' +
      CARX.hoodRun2.hoodStand +
      ', top ' +
      CARX.standHood +
      ' m)',
  );
  ok(
    CARX.deckRun.deckStand > 10 && Math.abs(CARX.standDeck - 1.1) < 0.05,
    'the rear deck is jumpable onto too (standing frames ' +
      CARX.deckRun.deckStand +
      ', top ' +
      CARX.standDeck +
      ' m)',
  );
  ok(
    CARX.cabinSide.cabinIn === 0 &&
      CARX.cabinSide2.cabinIn === 0 &&
      CARX.cabinSide.maxY < 0.1 + 1.0 &&
      CARX.cabinClimb.cabinIn === 0 &&
      CARX.cabinClimb.maxY < 1.3 + 0.9 &&
      CARX.standCabin < 0.05,
    'the cabin and roof block: hopping into its sides or climbing from the hood never gets the player in or on it (peak ' +
      Math.max(CARX.cabinSide.maxY, CARX.cabinSide2.maxY, CARX.cabinClimb.maxY) +
      ' m, floor at cabin ' +
      CARX.standCabin +
      ')',
  );
  ok(
    CARX.shot.length === 12 &&
      CARX.shot.every((s) => s.hit || (s.y > 1.2 && s.dx !== 0)) &&
      CARX.shot.filter((s) => s.y <= 0.9).every((s) => s.hit),
    'shots at the body, windows and cabin are stopped (' +
      CARX.shot.filter((s) => s.hit).length +
      '/' +
      CARX.shot.length +
      ' rays blocked; low rays from all four sides blocked)',
  );
  ok(
    CARX.ropeShots.length === 4 && CARX.ropeShots.every((s) => !s.meshHit && !s.projHit),
    'shots and grenades pass the rope (nothing stopped at rope height between posts: ' +
      CARX.ropeShots.map((s) => s.meshHit + '/' + s.projHit).join(', ') +
      ')',
  );
  ok(
    CARX.navX && CARX.navZ,
    'enemy navigation routes around the car and rope on both axes (' +
      CARX.navX +
      '/' +
      CARX.navZ +
      ')',
  );
  ok(
    !CARX.stuck && !CARX.startBlk && CARX.reached === CARX.need,
    'no snag corners: walking all the way around the outside of the rope line (' +
      CARX.reached +
      '/' +
      CARX.need +
      ', stuck ' +
      JSON.stringify(CARX.stuck) +
      ')',
  );
  ok(
    !CARX.istuck && !CARX.istart && CARX.ireached === CARX.ineed,
    'no snag corners: walking all the way around the car inside the rope ring (' +
      CARX.ireached +
      '/' +
      CARX.ineed +
      ', stuck ' +
      JSON.stringify(CARX.istuck) +
      ')',
  );
  const BR = await p.evaluate(() =>
    __game.PHOTO_BOOTHS.map((b) => {
      let n = 0;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const L = 4;
        const d = __game.rayLevel(
          [b.x + dx * L, b.y + 1.0, b.z + dz * L],
          [b.x - dx * L, b.y + 1.0, b.z - dz * L],
        );
        if (d > 0 && d < L - 0.3) n++;
      }
      return n;
    }),
  );
  ok(
    BR.length === 3 && BR.every((n) => n === 4),
    'photo booths also stop real weapon shots (level raycast blocked from 4 sides: ' +
      BR.join(', ') +
      ')',
  );
  ok(
    !/delorean|\bdmc\b/i.test(await p.evaluate(() => document.documentElement.outerHTML)),
    'no DMC / DeLorean badge, logo or text anywhere in the page',
  );

  // ---- 12. v17 mall PA announcer in gameplay (08d_pa.js): level start, wave clear, boss warning, calm stretches; gaps; silent in menu/pause/results; intro skip leaves no intro audio; music duck ----
  {
    const crypto = require('crypto'),
      fs = require('fs');
    const aPath = path.join(ROOT, 'src/parts/04_audio.js');
    const aSrc = fs.existsSync(aPath) ? fs.readFileSync(aPath, 'utf8') : null;
    // src/parts/04_audio.js is tracked in the repo, so a missing file is a failure, not a skip
    ok(
      !!aSrc &&
        crypto.createHash('md5').update(aSrc).digest('hex') === '87db7a6a8a829c1cc42cdb24fc54fe58',
      '04_audio.js is present and its logic is unchanged (md5 87db7a6a...; Prettier + comment-only edits, AST identical to v16)',
    );
    const html = fs.readFileSync(URL.replace('file://', '').replace(/[?].*$/, ''), 'utf8');
    const embedded =
      html.includes('AUDIO: synthesized guns + Kavinsky-style outrun score') &&
      !!aSrc &&
      html.includes(aSrc);
    ok(embedded, 'the built page embeds the unchanged 04_audio.js');
    await load();
    await p.evaluate(() => {
      __game.PREF.sfx = 1;
      __game.A.muted = false;
      __game.manual = true;
    });
    const PA0 = await p.evaluate(() => {
      const g = __game;
      const a = g.paScript(12345, 'level'),
        a2 = g.paScript(12345, 'level'),
        seeds = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => g.paScript(s * 7919, 'level'));
      const sig = (s) =>
        JSON.stringify([s.chime, s.f0.toFixed(2), s.rate.toFixed(3), s.syl.length]);
      const bands = [...new Set(seeds.map(sig))].length;
      const n = seeds.map((s) => s.n),
        f0 = seeds.map((s) => s.f0),
        rate = seeds.map((s) => s.rate),
        tot = seeds.map((s) => s.total);
      return {
        type: typeof g.playPA,
        same: JSON.stringify(a) === JSON.stringify(a2),
        distinct: bands,
        nMin: Math.min(...n),
        nMax: Math.max(...n),
        f0Min: Math.min(...f0),
        f0Max: Math.max(...f0),
        rMin: Math.min(...rate),
        rMax: Math.max(...rate),
        tMin: Math.min(...tot),
        tMax: Math.max(...tot),
        chimes: new Set(seeds.map((s) => s.chime.join())).size,
        kinds: ['level', 'wave', 'calm', 'boss']
          .map((k) => g.paScript(99, k).total.toFixed(1))
          .join('/'),
        chance: g.PA.waveChance,
        minGap: g.PA.minGap,
        calm: [g.PA.calmMin, g.PA.calmMax],
        hasPA: !!g.PA,
      };
    });
    console.log('PA script', JSON.stringify(PA0));
    ok(PA0.type === 'function' && PA0.hasPA, 'playPA() exists');
    ok(
      PA0.same &&
        PA0.distinct >= 7 &&
        PA0.nMax - PA0.nMin >= 3 &&
        PA0.f0Max - PA0.f0Min > 10 &&
        PA0.rMax - PA0.rMin > 0.15 &&
        PA0.chimes >= 2,
      'announcements come from a seeded script (same seed -> identical; different seeds differ in syllables ' +
        PA0.nMin +
        '-' +
        PA0.nMax +
        ', pitch ' +
        PA0.f0Min.toFixed(0) +
        '-' +
        PA0.f0Max.toFixed(0) +
        ' Hz, rate ' +
        PA0.rMin.toFixed(2) +
        '-' +
        PA0.rMax.toFixed(2) +
        ', ' +
        PA0.chimes +
        ' chime variants, ' +
        PA0.distinct +
        '/8 distinct)',
    );
    ok(
      PA0.chance === 0.4 && PA0.minGap === 25 && PA0.calm[0] === 60 && PA0.calm[1] === 120,
      'rules: wave-clear chance 0.4, gap >= 25 s, calm stretch 60-120 s',
    );
    // --- level start: 3-5 s after the level starts ---
    const LV = await p.evaluate(() => {
      const g = __game;
      g.startGame(true);
      const P = g.PA;
      let lvStart = -1,
        i = 0;
      const t0 = P.clock;
      let wave1 = -1;
      for (; i < 600 && !P.log.length; i++) {
        g.step(0.05, true);
        if (wave1 < 0 && g.G.wave >= 1) wave1 = P.clock;
      }
      const e = P.log[0],
        cur = P.cur;
      return {
        n: P.log.length,
        kind: e && e.kind,
        start: e && +e.start.toFixed(2),
        wave1: +wave1.toFixed(2),
        after: e && +(e.start - wave1).toFixed(2),
        len: e && +(e.end - e.start).toFixed(2),
        hasCur: !!cur,
        srcs: cur ? cur.sources.length : 0,
        level: g.G.level,
        state: g.state,
        duckT: P.duckTarget,
      };
    });
    console.log('PA level start', JSON.stringify(LV));
    ok(
      LV.n === 1 &&
        LV.kind === 'level' &&
        LV.after >= 3 - 0.06 &&
        LV.after <= 5 + 0.1 &&
        LV.level === 1,
      'a PA announcement fires 3-5 s after level 1 starts (' +
        LV.after +
        ' s after the wave-1 start, ' +
        LV.len +
        ' s long)',
    );
    ok(
      LV.hasCur && LV.srcs > 20,
      'the announcement is really built: ' + LV.srcs + ' oscillator / noise sources scheduled',
    );
    // --- ducking: the music bus ducks ~3.5 dB while it plays, and restores; the music's own gain is not touched ---
    // a timeout here is not swallowed silently: it is recorded and fails the ducking check below
    const duckSeen = await p
      .waitForFunction(() => __game.A.paDuck.gain.value < 0.7, null, { timeout: 15000 })
      .then(
        () => true,
        () => false,
      );
    await p.waitForTimeout(300);
    const DK = await p.evaluate(() => {
      const g = __game;
      return {
        duck: g.A.paDuck.gain.value,
        music: g.A.music.gain.value,
        level: g.musicLevel(),
        target: g.PA.duckTarget,
        db: 20 * Math.log10(g.A.paDuck.gain.value),
      };
    });
    ok(
      duckSeen && DK.db <= -3.0 && DK.db >= -4.0 && Math.abs(DK.music - DK.level) < 1e-6,
      'music bus ducked ' +
        DK.db.toFixed(2) +
        ' dB (target -3.5 dB) while the PA plays; the music track gain itself is unchanged (' +
        DK.music.toFixed(3) +
        ')',
    );
    await p.evaluate(() => __game.stopPA(false));
    await p.waitForTimeout(1000);
    const DK2 = await p.evaluate(() => ({
      duck: __game.A.paDuck.gain.value,
      cur: !!__game.PA.cur,
      target: __game.PA.duckTarget,
    }));
    ok(
      Math.abs(DK2.duck - 1) < 0.01 && !DK2.cur && DK2.target === 1,
      'music duck restores to unity after the PA is stopped (' + DK2.duck.toFixed(3) + ')',
    );
    const DK3 = await p.evaluate(async () => {
      const g = __game;
      g.PA.last = -1e9;
      const sc = g.playPA({ kind: 'wave', n: 5 });
      await new Promise((r) => setTimeout(r, 300));
      const d1 = g.A.paDuck.gain.value;
      await new Promise((r) => setTimeout(r, sc.total * 1000 + 900));
      return { d1, d2: g.A.paDuck.gain.value, total: sc.total };
    });
    ok(
      DK3.d1 < 0.8 && Math.abs(DK3.d2 - 1) < 0.01,
      'duck engages while a short announcement plays (' +
        DK3.d1.toFixed(3) +
        ') and restores when it ends on its own (' +
        DK3.d2.toFixed(3) +
        ', ' +
        DK3.total.toFixed(1) +
        ' s long)',
    );
    // --- SFX volume and mute ---
    const SV = await p.evaluate(() => {
      const g = __game;
      g.stopPA(true);
      g.PREF.sfx = 0;
      const a = g.playPA({ kind: 'wave', n: 4 });
      g.PREF.sfx = 0.5;
      g.A.sfx.gain.value = 0.5;
      const b = g.playPA({ kind: 'wave', n: 4 });
      const wet = g.PA.cur && g.PA.cur.wet.gain.value;
      g.stopPA(true);
      g.PREF.sfx = 1;
      g.A.sfx.gain.value = 1;
      g.A.muted = true;
      const c = g.playPA({ kind: 'wave', n: 4 });
      g.A.muted = false;
      return { silentSfx0: a === null, playsHalf: !!b, wet, mutedNull: c === null };
    });
    ok(
      SV.silentSfx0 && SV.playsHalf && Math.abs(SV.wet - 0.25) < 0.01 && SV.mutedNull,
      'PA follows the SFX volume (0 -> not played, 0.5 -> sends scaled to ' +
        SV.wet +
        ') and respects mute',
    );
    // --- pause: the PA stops, nothing new plays, resume continues ---
    const PS = await p.evaluate(async () => {
      const g = __game;
      g.stopPA(true);
      const P = g.PA;
      P.last = -1e9;
      const sc = g.playPA({ kind: 'calm', n: 12 });
      const srcs = P.cur.sources.slice();
      await new Promise((r) => setTimeout(r, 400));
      g.pauseGame();
      g.step(0.05, true);
      const stopped = !P.cur;
      const n0 = P.log.length;
      P.pending.push({ kind: 'level', at: 0, exp: 1e9 });
      for (let i = 0; i < 1200; i++) g.step(0.05, true);
      const n1 = P.log.length;
      const clk = P.clock;
      await new Promise((r) => setTimeout(r, 500));
      const ended = srcs.every((s) => s.__ended);
      const duck = g.A.paDuck.gain.value;
      g.resumeGame(true);
      return {
        stopped,
        quiet: n1 === n0,
        ended,
        duck,
        nsrc: srcs.length,
        clockFrozen: clk === P.clock,
        pend: P.pending.length,
      };
    });
    ok(
      PS.stopped && PS.quiet && PS.ended && Math.abs(PS.duck - 1) < 0.01,
      'pause stops the announcement (all ' +
        PS.nsrc +
        ' sources ended, duck restored) and nothing plays while paused (60 s of paused steps)',
    );
    // --- title menu / results / game over: silent ---
    const SL = await p.evaluate(async () => {
      const g = __game;
      g.stopPA(true);
      const P = g.PA;
      const out = {};
      P.pending.length = 0;
      P.last = -1e9;
      P.pending.push({ kind: 'level', at: 0, exp: 1e9 });
      g.quitToTitle();
      const n0 = P.log.length;
      for (let i = 0; i < 600; i++) g.step(0.05, true);
      out.title = { state: g.state, n: P.log.length - n0, pend: P.pending.length };
      g.startGame(true);
      P.last = -1e9;
      P.pending.length = 0;
      g.G.startDelay = 1e9;
      g.G.intermission = 1e9;
      g.showResults(1);
      P.pending.push({ kind: 'wave', at: 0, exp: 1e9 });
      const n1 = P.log.length;
      for (let i = 0; i < 400; i++) g.step(0.05, true);
      out.results = { n: P.log.length - n1, res: g.RES.on };
      g.RES.on = false;
      document.getElementById('results').classList.remove('show');
      g.G.intermission = 1e9;
      const sc = g.playPA({ kind: 'calm', n: 10 });
      g.showResults(1);
      g.step(0.05, true);
      out.cutByResults = !P.cur;
      g.RES.on = false;
      document.getElementById('results').classList.remove('show');
      g.G.intermission = 0;
      g.gameOver();
      const n2 = P.log.length;
      P.pending.push({ kind: 'level', at: 0, exp: 1e9 });
      for (let i = 0; i < 400; i++) g.step(0.05, true);
      out.over = { state: g.state, n: P.log.length - n2 };
      return out;
    });
    ok(
      SL.title.state === 'title' && SL.title.n === 0 && SL.title.pend === 0,
      'no PA on the title menu (state ' +
        SL.title.state +
        ', 30 s stepped, queued announcement dropped)',
    );
    ok(
      SL.results.res && SL.results.n === 0 && SL.cutByResults,
      'no PA during the results screen, and a PA already playing is cut when it opens',
    );
    ok(SL.over.state === 'over' && SL.over.n === 0, 'no PA on the game-over screen');
    // --- gaps >= 25 s, wave clears ~40%, kinds ---
    const WV = await p.evaluate(() => {
      const g = __game;
      g.startGame(true);
      const P = g.PA;
      P.log.length = 0;
      P.last = -1e9;
      P.waveChance = 1;
      P.calmAt = 1e9;
      g.player.health = 1e9;
      let waves = 0,
        lastC = P.clock;
      const seen = [];
      for (let i = 0; i < 20000 && waves < 8; i++) {
        g.step(0.05, true);
        g.player.health = 1e9;
        if (g.G.wave !== seen[seen.length - 1]) {
          seen.push(g.G.wave);
        }
        if (
          g.G.intermission <= 0 &&
          (g.G.toSpawn > 0 || g.enemies.length > 0) &&
          P.clock - lastC > 30
        ) {
          lastC = P.clock;
          for (const e of g.enemies.slice()) g.scene.remove(e.root);
          g.enemies.length = 0;
          g.G.toSpawn = 0;
          waves++;
        }
        if (g.G.boss) break;
        if (g.RES.on && g.G.intermission > 0) {
          g.continueResults();
        }
      }
      P.waveChance = 0.4;
      let hits = 0;
      const N = 600;
      for (let i = 0; i < N; i++) {
        P.pending.length = 0;
        g.paWaveCleared();
        if (P.pending.length) hits++;
      }
      P.pending.length = 0;
      return {
        log: P.log.map((e) => ({ k: e.kind, s: +e.start.toFixed(1), e: +e.end.toFixed(1) })),
        waves,
        hits,
        N,
        wave: g.G.wave,
        level: g.G.level,
        seen,
      };
    });
    const gaps = WV.log.slice(1).map((e, i) => +(e.s - WV.log[i].e).toFixed(1));
    console.log(
      'PA over waves',
      JSON.stringify({ log: WV.log, gaps, waves: WV.waves, hits: WV.hits / WV.N }),
    );
    ok(
      WV.log.length >= 4 &&
        WV.log.some((e) => e.k === 'wave') &&
        WV.log.filter((e) => e.k === 'level').length >= 2 &&
        gaps.every((g2) => g2 >= 25 - 0.06),
      'across ' +
        WV.waves +
        ' forced wave clears over levels 1-' +
        WV.level +
        ': ' +
        WV.log.length +
        ' announcements (' +
        WV.log.map((e) => e.k).join(',') +
        '), every gap >= 25 s (min ' +
        Math.min(...gaps) +
        ' s)',
    );
    ok(
      WV.hits / WV.N > 0.33 && WV.hits / WV.N < 0.47,
      'a wave clear triggers an announcement ' +
        Math.round((100 * WV.hits) / WV.N) +
        '% of the time (target 40%, n = ' +
        WV.N +
        ')',
    );
    // --- calm stretches: every 60-120 s, only when nothing is awake ---
    const CM = await p.evaluate(() => {
      const g = __game;
      g.startGame(true);
      const P = g.PA;
      P.log.length = 0;
      P.pending.length = 0;
      g.G.startDelay = 0;
      g.G.wave = 1;
      g.G.intermission = 1e9;
      const c00 = P.clock;
      for (const e of g.enemies.slice()) g.scene.remove(e.root);
      g.enemies.length = 0;
      for (let i = 0; i < 9000; i++) g.step(0.05, true); // 450 s of nothing happening
      const L = P.log.map((e) => ({ k: e.kind, s: e.start - c00, e: e.end - c00 }));
      const gaps = L.slice(1).map((e, i) => e.s - L[i].e);
      const first = L[0] && L[0].s;
      // not while something is awake: a hunting mannequin blocks a calm announcement
      P.log.length = 0;
      P.last = -1e9;
      P.calmAt = P.clock + 1;
      const e0 = g.spawnAt(g.player.pos.x + 12, 0, g.player.pos.z, {});
      if (e0) {
        e0.state = 'hunt';
        e0.wakeTimer = 1e9;
      }
      const c0 = P.clock;
      for (let i = 0; i < 200; i++) {
        g.step(0.05, true);
        if (e0) e0.state = 'hunt';
        g.player.health = 100;
      }
      const blocked = P.log.length === 0;
      return { L, gaps, first, blocked, hasE: !!e0 };
    });
    console.log(
      'PA calm',
      JSON.stringify({
        n: CM.L.length,
        first: +(CM.first || 0).toFixed(1),
        gaps: CM.gaps.map((v) => +v.toFixed(1)),
      }),
    );
    ok(
      CM.L.length >= 3 &&
        CM.L.every((e) => e.k === 'calm') &&
        CM.first >= 59.9 &&
        CM.first <= 120.1 &&
        CM.gaps.every((v) => v >= 59.9 && v <= 120.3),
      'calm stretches: ' +
        CM.L.length +
        ' announcements in 450 s of no combat, first at ' +
        (CM.first || 0).toFixed(0) +
        ' s, then every ' +
        CM.gaps.map((v) => v.toFixed(0)).join('/') +
        ' s (60-120 s apart)',
    );
    ok(CM.blocked && CM.hasE, 'a calm announcement waits while a mannequin is hunting you');
    // --- boss warning ---
    const BS = await p.evaluate(() => {
      const g = __game;
      g.startGame(true);
      const P = g.PA;
      P.log.length = 0;
      P.pending.length = 0;
      P.last = -1e9;
      g.G.startDelay = 1e9;
      for (const e of g.enemies.slice()) g.scene.remove(e.root);
      g.enemies.length = 0;
      const c0 = P.clock;
      g.startBoss();
      for (let i = 0; i < 100; i++) g.step(0.05, true);
      const e = P.log[0];
      const cine = g.G.cine;
      return {
        kind: e && e.kind,
        start: e && +(e.start - c0).toFixed(2),
        end: e && +(e.end - c0).toFixed(2),
        dur: g.BOSS.CINE,
        cine: !!cine,
      };
    });
    ok(
      BS.kind === 'boss' && BS.start <= 1.0 && BS.end <= BS.dur - 2,
      'the boss warning announcement plays at the start of the boss intro (' +
        BS.start +
        ' s to ' +
        BS.end +
        ' s of the ' +
        BS.dur +
        ' s cinematic, before the roar)',
    );
    // --- skipping the intro stops ALL intro audio (muzak, chime, PA, hum, drop, reverb send); the level-start announcement then plays alone ---
    await load();
    await p.evaluate(() => {
      __game.PREF.sfx = 1;
      __game.A.muted = false;
      __game.manual = true;
      __game.quitToTitle();
    });
    const IN = await p.evaluate(async () => {
      const g = __game;
      g.PA.log.length = 0;
      g.startIntro();
      await new Promise((r) => setTimeout(r, 1500));
      const S = g.INTRO.srcs.slice(),
        before = {
          ctx: g.A.ctx.state,
          now: g.A.ctx.currentTime,
          n: S.length,
          running: S.filter((s) => !s.__ended).length,
          hasM: !!g.A.iM,
          hasPrv: !!g.A.iPrv,
          paDuring: g.PA.log.length,
        };
      g.INTRO.t = Math.max(g.INTRO.t, 1);
      g.skipIntro();
      for (let k = 0; k < 40 && (S.some((s) => !s.__ended) || g.state !== 'playing'); k++)
        await new Promise((r) => setTimeout(r, 250));
      const after = {
        ctx: g.A.ctx.state,
        now: g.A.ctx.currentTime,
        running: S.filter((s) => !s.__ended).length,
        hasM: !!g.A.iM,
        hasS: !!g.A.iS,
        hasPrv: !!g.A.iPrv,
        hasSrc: !!g.A.iSrc,
        state: g.state,
        paCur: !!g.PA.cur,
        paLog: g.PA.log.length,
      };
      // from here, the level-start announcement replaces the intro one: step to it and make sure no intro audio is alive at that moment
      const P = g.PA;
      P.log.length = 0;
      let atFire = null;
      for (let i = 0; i < 400 && !P.log.length; i++) {
        g.step(0.05, true);
      }
      atFire = {
        introAlive: S.filter((s) => !s.__ended).length,
        hasM: !!g.A.iM,
        kind: P.log[0] && P.log[0].kind,
        intro: g.INTRO.on,
      };
      return { before, after, atFire };
    });
    console.log('PA intro skip', JSON.stringify(IN));
    ok(
      IN.before.n > 200 && IN.before.hasM && IN.before.hasPrv,
      'intro schedules its audio on tracked sources (' +
        IN.before.n +
        ' oscillator / noise sources, bus + reverb send up)',
    );
    ok(
      IN.after.running === 0 &&
        !IN.after.hasM &&
        !IN.after.hasS &&
        !IN.after.hasPrv &&
        !IN.after.hasSrc &&
        IN.after.state === 'playing',
      'skipping the intro leaves no intro audio nodes active (' +
        IN.before.n +
        ' sources all ended, intro buses and reverb send disconnected)',
    );
    ok(
      IN.after.paLog === 0 &&
        IN.atFire.kind === 'level' &&
        IN.atFire.introAlive === 0 &&
        !IN.atFire.hasM &&
        !IN.atFire.intro,
      'the level-start announcement then plays alone (kind ' +
        IN.atFire.kind +
        ', 0 intro sources alive when it fires)',
    );
    // natural intro end still drops into the level-1 Future Club mix, with no PA during the intro
    const NI = await p.evaluate(async () => {
      const g = __game;
      g.quitToTitle();
      g.startIntro();
      g.INTRO.t = g.INTRO.dur - 0.2;
      const log0 = g.PA.log.length;
      for (let i = 0; i < 20 && g.INTRO.on; i++) g.step(0.05, true);
      const st = g.state;
      await new Promise((r) => setTimeout(r, 300));
      return {
        state: st,
        track: g.A.wantTrack,
        cur: g.A.cur && g.A.cur.i,
        pa: g.PA.log.length - log0,
        on: g.INTRO.on,
      };
    });
    console.log('PA intro natural end', JSON.stringify(NI));
    ok(
      NI.state === 'playing' && NI.track === 1 && NI.cur === 1 && !NI.on && NI.pa === 0,
      'the intro still drops into the level-1 Future Club mix (track ' +
        NI.track +
        ') and plays no gameplay PA while it runs',
    );
  }

  // ---- 13. v17j: mall ends (STARLIGHT CINEMA 8 + five anchor department stores), wing-end fills, no blank wall runs, every sign drawn, carousel + fountain neon ----
  await load();
  const EN = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    window.__noAutoQ = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    const inScene = (o) => {
      while (o) {
        if (o === g.scene) return true;
        o = o.parent;
      }
      return false;
    };
    // a sign's face is drawn if it is in the scene, or it was merged into a static chunk (same material) that is
    const mergedMats = new Set();
    g.scene.traverse((o) => {
      if (o.userData.merged && o.material) mergedMats.add(o.material);
    });
    const faceOf = (m) => m.userData.face || m.children[0] || m,
      faceDrawn = (m) => {
        const f = faceOf(m);
        return inScene(f) || mergedMats.has(f.material);
      };
    const rooms = g.ENDS.rooms.map((r) => ({
      sd: r.sd,
      fl: r.fl,
      name: r.name,
      kind: r.kind,
      x0: r.x0,
      x1: r.x1,
      z0: r.z0,
      z1: r.z1,
      X: r.X,
      o: r.o,
      ent: r.entrances,
      win: r.windows,
      doors: r.doors || 0,
      sign:
        r.kind === 'cinema'
          ? !!(g.ENDS.theater && inScene(g.ENDS.theater.name))
          : !!(r.sign && faceOf(r.sign) !== r.sign && faceDrawn(r.sign)),
    }));
    // every sign face is in the scene (or was merged into a static chunk): none vanish with a merged parent box
    let lost = 0;
    const lostNames = [];
    for (const m of g.SIGN_MESHES) {
      if (!faceDrawn(m)) {
        lost++;
        lostNames.push(m.userData.signName);
      }
    }
    const signNames = new Set(g.SIGN_MESHES.map((m) => m.userData.signName));
    const audit = g.endsWallAudit(9);
    const filled = g.ENDS.filled.map((f) => f.name),
      filledSigned = filled.filter((n) => signNames.has(n)).length;
    const T = g.ENDS.theater;
    // walk into every room through a doorway (players fit under the 3.2 m lintel) + enemy navigation reaches inside
    const clearKeys = () => {
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) g.keys[k] = false;
    };
    const walk = [];
    for (const r of g.ENDS.rooms)
      for (const zc of [-7, 7]) {
        const fy = g.FLOORS[r.fl],
          sx = r.X - r.o * 5;
        g.player.pos.set(sx, fy, zc);
        g.player.vel.set(0, 0, 0);
        g.player.onGround = true;
        g.player.health = 100;
        clearKeys();
        g.keys.KeyW = true;
        let maxIn = -9;
        for (let i = 0; i < 240; i++) {
          g.player.yaw = Math.atan2(-r.o, 0);
          g.player.pitch = 0;
          g.step(1 / 60, true);
          maxIn = Math.max(maxIn, (g.player.pos.x - r.X) * r.o);
        }
        clearKeys();
        const path = g.navPath(r.fl, sx, zc, r.X + r.o * 4, zc);
        const last = path && path[path.length - 1];
        walk.push({
          room: r.name,
          zc,
          depth: +maxIn.toFixed(2),
          y: +g.player.pos.y.toFixed(2),
          fy,
          nav: !!path,
          navIn: last ? +((last.x - r.X) * r.o).toFixed(2) : -9,
        });
      }
    // carousel: chase lights, horses, poles, canopy neon
    const A = g.ATTR.car,
      F = g.ATTR.fount;
    const cols = (t) => {
      g.updateCarousel(t);
      const a = A.bulbs.instanceColor.array;
      return Array.from(a);
    };
    const c0 = cols(0),
      c1 = cols(0.21),
      c2 = cols(0.41);
    let changed = 0;
    for (let i = 0; i < 48; i++)
      if (Math.abs(c0[i * 3] - c1[i * 3]) + Math.abs(c0[i * 3 + 1] - c1[i * 3 + 1]) > 0.1)
        changed++;
    let brightN = 0;
    for (let i = 0; i < 48; i++) if (c2[i * 3] + c2[i * 3 + 1] + c2[i * 3 + 2] > 3) brightN++;
    const hm = A.horses.map((h) => h.count),
      hv = A.horses.map((h) => h.geometry.attributes.position.count);
    const m4 = new THREE.Matrix4(),
      yA = [],
      yB = [];
    g.updateCarousel(0);
    A.horses[0].getMatrixAt(0, m4);
    yA.push(m4.elements[13]);
    g.updateCarousel(1.0);
    A.horses[0].getMatrixAt(0, m4);
    yB.push(m4.elements[13]);
    const bp = new THREE.Vector3();
    let bulbR = 0,
      bulbY = 0;
    for (let i = 0; i < 48; i++) {
      A.bulbs.getMatrixAt(i, m4);
      bp.setFromMatrixPosition(m4);
      bulbR += Math.hypot(bp.x, bp.z) / 48;
      bulbY += bp.y / 48;
    }
    const car = {
      horses: hm.reduce((a, b) => a + b, 0),
      horseVerts: Math.min(...hv),
      poles: A.poles.count,
      bulbs: A.bulbs.count,
      changed,
      brightN,
      bob: +Math.abs(yA[0] - yB[0]).toFixed(3),
      bulbR: +bulbR.toFixed(2),
      bulbY: +bulbY.toFixed(2),
      neon: A.neon.map((t) => +t.position.y.toFixed(2)),
      scallops: A.scallops.count,
      finial: !!A.detail.finial,
      board: !!A.detail.board,
      inScene: inScene(A.bulbs) && A.horses.every(inScene),
    };
    const ringR = F.rings.map((t) => ({
      k: t.userData.fountainNeon,
      R: +t.geometry.parameters.radius.toFixed(2),
      y: +t.position.y.toFixed(2),
      x: +t.position.x.toFixed(2),
      vis: inScene(t),
    }));
    const fount = {
      rings: ringR,
      lights: F.lights ? F.lights.count : 0,
      tile: !!F.tile,
      FX: g.FOUNT_X,
      colOk: !!g.solids.find(
        (s) => Math.abs((s.minX + s.maxX) / 2 - g.FOUNT_X) < 0.01 && s.maxX - s.minX > 7,
      ),
    };
    return {
      rooms,
      lost,
      lostNames: lostNames.slice(0, 8),
      nSigns: g.SIGN_MESHES.length,
      audit: { maxRun: audit.maxRun, big: audit.big, walls: audit.walls },
      filled,
      filledSigned,
      names: g.END_NAMES,
      theater: T
        ? {
            marquee: !!T.marquee,
            mq: T.marquee,
            strips: T.strips.length,
            board: !!T.board,
            titles: (T.board.userData.cinemaBoard || []).length,
            booth: !!T.booth,
            popcorn: !!T.popcorn,
          }
        : null,
      walk,
      car,
      fount,
      WX0: g.WX0,
      WX1: g.WX1,
    };
  });
  console.log(
    'v17j ends',
    JSON.stringify({
      rooms: EN.rooms.map((r) => [r.sd, r.fl, r.name, r.kind, r.sign]),
      audit: EN.audit,
      lost: EN.lost,
      theater: EN.theater,
    }),
  );
  console.log('v17j walk', JSON.stringify(EN.walk));
  console.log('v17j carousel', JSON.stringify(EN.car));
  console.log('v17j fountain', JSON.stringify(EN.fount));
  const R = (sd, fl) => EN.rooms.find((r) => r.sd === sd && r.fl === fl) || {};
  ok(
    EN.rooms.length === 6,
    'six end rooms: three storeys at each end of the mall (' + EN.rooms.length + ')',
  );
  ok(
    R('W', 2).name === 'STARLIGHT CINEMA 8' &&
      R('W', 2).kind === 'cinema' &&
      R('W', 0).name === 'ASHFORD & KNOX' &&
      R('W', 1).name === "HOLLINGSWORTH'S",
    "west end (opposite the food court): STARLIGHT CINEMA 8 over ASHFORD & KNOX and HOLLINGSWORTH'S",
  );
  ok(
    R('E', 0).name === 'CRESTWOOD & VALE' &&
      R('E', 1).name === 'MAYFIELD & MARCH' &&
      R('E', 2).name === "CHROMEDALE'S" &&
      ['E'].every((sd) => [0, 1, 2].every((f) => R(sd, f).kind === 'anchor')),
    "east end: CRESTWOOD & VALE, MAYFIELD & MARCH, CHROMEDALE'S, one anchor per floor",
  );
  ok(
    EN.rooms.every((r) =>
      r.sd === 'W'
        ? r.x1 <= EN.WX0 + 0.01 && r.x0 < EN.WX0 - 6
        : r.x0 >= EN.WX1 - 0.01 && r.x1 > EN.WX1 + 6,
    ),
    'every end room is a real walk-in space built behind the end-wall line (walkways in front unchanged)',
  );
  ok(
    EN.rooms.every((r) => r.ent.length === 2) &&
      EN.rooms.filter((r) => r.kind === 'anchor').every((r) => r.win.length === 2),
    'every end room has two open entrances; every anchor has two display windows',
  );
  ok(
    EN.rooms.every((r) => r.sign),
    'every anchor storefront sign and the cinema marquee name are in the scene (' +
      EN.rooms
        .filter((r) => !r.sign)
        .map((r) => r.name)
        .join(', ') +
      ')',
  );
  ok(
    EN.theater &&
      EN.theater.marquee &&
      EN.theater.strips >= 6 &&
      EN.theater.board &&
      EN.theater.titles === 8 &&
      EN.theater.booth &&
      EN.theater.popcorn &&
      R('W', 2).doors === 8,
    'cinema has a bulb-lit marquee, an 8-title NOW SHOWING board, a glass ticket booth, a concession lobby and auditorium doors 1-8',
  );
  ok(
    EN.theater && EN.theater.mq[2] >= 14.4 && EN.theater.mq[3] <= 16.8,
    'the marquee hangs above head height on level 3 (bottom ' +
      (EN.theater && EN.theater.mq[2].toFixed(2)) +
      ' m, top ' +
      (EN.theater && EN.theater.mq[3].toFixed(2)) +
      ' m)',
  );
  ok(
    EN.audit.big.length === 0 && EN.audit.maxRun <= 9,
    'no blank perimeter wall run longer than 9 m on any level (' +
      EN.audit.walls +
      ' walls x 3 floors, longest ' +
      EN.audit.maxRun +
      ' m' +
      (EN.audit.big.length ? ' -> ' + JSON.stringify(EN.audit.big.slice(0, 4)) : '') +
      ')',
  );
  ok(
    EN.filled.length === 12 && EN.filledSigned === 12 && new Set(EN.filled).size === 12,
    'twelve new wing-end storefronts, each with its own lit sign (' + EN.filled.join(', ') + ')',
  );
  ok(
    EN.lost === 0,
    'every shop / anchor / EXIT sign face is drawn (' +
      EN.nSigns +
      ' signs, ' +
      EN.lost +
      ' lost' +
      (EN.lost ? ': ' + EN.lostNames.join(', ') : '') +
      ')',
  );
  ok(
    EN.walk.length === 12 && EN.walk.every((w) => w.depth >= 2.0 && Math.abs(w.y - w.fy) < 0.3),
    'the player walks into every end room through both doorways on its own floor (shallowest ' +
      Math.min(...EN.walk.map((w) => w.depth)).toFixed(2) +
      ' m inside)',
  );
  ok(
    EN.walk.every((w) => w.nav && w.navIn > 2.5),
    'enemy navigation reaches inside every end room (' +
      EN.walk
        .filter((w) => !(w.nav && w.navIn > 2.5))
        .map((w) => w.room + ' z' + w.zc)
        .join(', ') +
      ')',
  );
  ok(
    EN.car.inScene &&
      EN.car.bulbs === 48 &&
      Math.abs(EN.car.bulbR - 4.92) < 0.05 &&
      EN.car.bulbY > 4.8,
    'carousel canopy: 48 bulbs around the top edge of the tent (r ' +
      EN.car.bulbR +
      ' m, y ' +
      EN.car.bulbY +
      ' m)',
  );
  ok(
    EN.car.changed >= 12 && EN.car.brightN >= 10 && EN.car.brightN <= 14,
    'canopy lights chase (' +
      EN.car.changed +
      ' bulbs change between frames, ' +
      EN.car.brightN +
      '/48 lit bright)',
  );
  ok(
    EN.car.neon.length === 2 &&
      EN.car.neon.some((y) => y >= 4.9) &&
      EN.car.scallops === 36 &&
      EN.car.board &&
      EN.car.finial,
    'canopy neon tubes top + bottom of the rounding board, 36 scalloped valance panels, finial (' +
      EN.car.neon.join(', ') +
      ')',
  );
  ok(
    EN.car.horses === 8 && EN.car.poles === 8 && EN.car.horseVerts > 1500 && EN.car.bob > 0.02,
    'eight detailed horses (saddle, mane, bridle, tail; ' +
      EN.car.horseVerts +
      ' verts each) on twisted brass poles that bob (' +
      EN.car.bob +
      ' m)',
  );
  const rim = EN.fount.rings.find((r) => r.k === 'rim'),
    foot = EN.fount.rings.find((r) => r.k === 'foot'),
    bowl = EN.fount.rings.find((r) => r.k === 'bowl');
  ok(
    rim &&
      foot &&
      bowl &&
      rim.R >= 3.4 &&
      foot.R >= 3.4 &&
      bowl.R > 1 &&
      EN.fount.rings.every((r) => r.vis && Math.abs(r.x - EN.fount.FX) < 0.01),
    'fountain neon rings around the basin rim, the basin foot and the upper bowl (' +
      EN.fount.rings.map((r) => r.k + ' r' + r.R).join(', ') +
      ')',
  );
  ok(
    EN.fount.lights === 8 && EN.fount.tile && EN.fount.colOk,
    'fountain underwater accent lights + tile trim; fountain collider unchanged',
  );
  // the fountain stays silent: no positional audio, and standing at the rim creates no more audio sources than standing far away
  const FS = await p.evaluate(async () => {
    const g = __game,
      AC = window.AudioContext || window.webkitAudioContext,
      P = AC.prototype,
      cnt = { src: 0, osc: 0, pan: 0 },
      orig = { src: P.createBufferSource, osc: P.createOscillator, pan: P.createPanner };
    const notMusic = () => !/musicTick|schedule|playTrack|compose/.test(new Error().stack); // the score keeps scheduling notes wherever you stand
    P.createBufferSource = function () {
      if (notMusic()) cnt.src++;
      return orig.src.apply(this, arguments);
    };
    P.createOscillator = function () {
      if (notMusic()) cnt.osc++;
      return orig.osc.apply(this, arguments);
    };
    P.createPanner = function () {
      cnt.pan++;
      return orig.pan.apply(this, arguments);
    };
    const idle = async (x, z) => {
      g.player.pos.set(x, 0, z);
      g.player.vel.set(0, 0, 0);
      g.player.onGround = true;
      cnt.src = cnt.osc = cnt.pan = 0;
      for (let i = 0; i < 180; i++) {
        g.player.pos.set(x, 0, z);
        g.step(1 / 60, true);
      }
      await new Promise((r) => setTimeout(r, 200));
      return { ...cnt };
    };
    const near = await idle(g.FOUNT_X + 4.3, 0),
      far = await idle(60, -20),
      near2 = await idle(g.FOUNT_X, 4.4);
    P.createBufferSource = orig.src;
    P.createOscillator = orig.osc;
    P.createPanner = orig.pan;
    return { near, far, near2 };
  });
  console.log('v17j fountain audio', JSON.stringify(FS));
  ok(
    FS.near.pan === 0 &&
      FS.near2.pan === 0 &&
      FS.near.src + FS.near.osc <= FS.far.src + FS.far.osc + 2 &&
      FS.near2.src + FS.near2.osc <= FS.far.src + FS.far.osc + 2,
    'the fountain stays silent: no positional/ambience audio beside it (near ' +
      JSON.stringify(FS.near) +
      ', far ' +
      JSON.stringify(FS.far) +
      ')',
  );

  // ---- v17k A-D ----
  const AD = await p.evaluate(async () => {
    const g = __game,
      V = g.VOL;
    const r = {
      cones: V.cones.length,
      neon: V.neonCount,
      haze: V.haze.children.length,
      dust: V.dust.N,
      shader: V.coneMats.every((m) => m.isShaderMaterial && m.blending === 2 && !m.depthWrite),
      hp: g.BOSS_DEF.HP,
      gl: g.GLOVES.map((h) => h.children.length),
      gcol: g.WM.glove.color.getHex(),
      gsmooth: g.GLOVES.every((h) => {
        let ok = true;
        h.traverse((o) => {
          if (!o.isMesh) return;
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          if (
            ms.some((m) => m.flatShading) ||
            o.geometry.attributes.position.count < 60 ||
            !o.geometry.attributes.normal
          )
            ok = false;
        });
        return ok;
      }),
      gloveInView: g.GLOVES.some((h) => {
        let o = h;
        while (o.parent) o = o.parent;
        return o.isScene || o.type === 'Scene';
      }),
    };
    g.startGame(true);
    g.G.startDelay = 1e9;
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    g.startBoss();
    const bb = g.boss;
    let k = 0;
    while ((g.G.cine || bb.state !== 'fight') && k++ < 2000) g.step(1 / 60, true);
    r.maxHp = bb.maxHp;
    r.wpSum = Object.values(bb.wp).reduce((a, w) => a + w.hp, 0);
    const texts = new Set();
    bb.defeat();
    r.endAtDefeat = !!g.G.ending;
    let shatterT = -1,
      burst = 0;
    for (let i = 0; i < 60 * 9; i++) {
      g.step(1 / 60, true);
      texts.add(
        document.getElementById('bannerBig').textContent +
          ' | ' +
          document.getElementById('bannerSmall').textContent,
      );
      if (bb.dead && shatterT < 0) shatterT = g.G.ending ? +g.G.ending.t.toFixed(2) : -2;
      if (g.G.ending) burst = g.G.ending.bursts || 0;
    }
    r.shatterT = shatterT;
    r.bursts = burst;
    r.stillEnding = !!g.G.ending;
    r.colossusInBanners = [...texts].some((t) => /THE COLOSSUS/.test(t));
    r.texts = [...texts].slice(0, 6);
    const sk = document.getElementById('eSkip');
    r.skipHint = !!sk && +sk.style.opacity > 0.5;
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true }),
    );
    g.step(1 / 60, true);
    await new Promise((z) => setTimeout(z, 300));
    r.afterSkip = {
      state: g.state,
      won: g.G.won,
      skipped: !!g.G.endingSkipped,
      ending: !!g.G.ending,
    };
    // a click right away (before the shatter) no longer skips the ending
    g.startGame(true);
    g.G.startDelay = 1e9;
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    g.startBoss();
    const b2 = g.boss;
    k = 0;
    while ((g.G.cine || b2.state !== 'fight') && k++ < 2000) g.step(1 / 60, true);
    b2.defeat();
    for (let i = 0; i < 60; i++) g.step(1 / 60, true);
    window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    g.step(1 / 60, true);
    await new Promise((z) => setTimeout(z, 300));
    r.earlySkip = { state: g.state, won: g.G.won, dead: b2.dead, ending: !!g.G.ending };
    r.bodyText = document.body.innerText.replace(
      (document.getElementById('bossHud') || {}).innerText || '',
      '',
    );
    return r;
  });
  console.log('v17k A-D', JSON.stringify({ ...AD, bodyText: undefined }));
  ok(
    AD.shader && AD.cones >= 40 && AD.neon >= 8 && AD.haze === 10 && AD.dust >= 500,
    'A: volumetric light cones (' +
      AD.cones +
      ', neon ' +
      AD.neon +
      '), haze and dust are in the level',
  );
  ok(
    AD.hp === 4875 && AD.maxHp === 4875 && Math.abs(AD.wpSum - 0.75 * 4680) < 1,
    'B: Colossus HP and weak points cut 25% (' + AD.maxHp + ', weak points ' + AD.wpSum + ')',
  );
  ok(
    AD.endAtDefeat && AD.shatterT > 2 && AD.shatterT < 3 && AD.bursts === 2 && AD.stillEnding,
    'C: ending cinematic frames the boss, shatters it into shards, two extra shard bursts (' +
      AD.shatterT +
      's)',
  );
  ok(
    !AD.colossusInBanners && AD.texts.some((t) => /MALL SECURED/.test(t)),
    'C: no THE COLOSSUS text in the ending banners ' + JSON.stringify(AD.texts),
  );
  ok(
    AD.skipHint &&
      AD.afterSkip.state === 'over' &&
      AD.afterSkip.won &&
      AD.afterSkip.skipped &&
      AD.earlySkip.state === 'playing' &&
      AD.earlySkip.ending &&
      !AD.earlySkip.won,
    'C: ending is skippable with Enter (after 2 s) and lands on the victory screen',
  );
  ok(
    AD.gl.length >= 2 &&
      AD.gl.every((n) => n >= 7) &&
      AD.gcol <= 0x111111 &&
      AD.gloveInView &&
      AD.gsmooth,
    'D: smooth sculpted black gloved hands, smooth-shaded lofted meshes (' +
      AD.gl.join('/') +
      ' parts, colour #' +
      AD.gcol.toString(16) +
      ')',
  );

  // ---- 10. Ion Sidearm QuickDraw: weapon 4 draws 2x as fast as every other weapon ----
  await load();
  const QD = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    g.G.cine = null;
    const DT = 1 / 240;
    const key = (code, extra) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code, ...extra }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code, ...extra }));
    };
    const wheel = (dy) => window.dispatchEvent(new WheelEvent('wheel', { deltaY: dy }));
    const pistolIdx = g.WDEF.findIndex((w) => w.id === 'pistol');
    const semiOther = g.WDEF.findIndex((w) => w.id !== 'pistol' && !w.auto);
    const settle = (idx) => {
      g.gun.sw = null;
      g.gun.idx = idx;
      g.gun.swapK = 0;
      g.gun.reloading = false;
      g.gun.queued = false;
      g.gun.fireCd = 0;
      g.gun.ads = 0;
      g.player.sprint = 0;
      g.gun.sprint = 0;
      g.gun.sinceShot = 9;
      for (const w of g.WDEF) {
        w.st.mag = w.mag;
        w.st.res = w.resMax;
      }
    };
    // time (s) from the switch request until the swap clears and until the first queued shot fires
    const measure = (from, trigger, to) => {
      settle(from);
      trigger();
      const out = {
        swapStarted: !!g.gun.sw,
        target: g.gun.sw && g.gun.sw.to,
        shotDuring: false,
        early: 0,
      };
      const w = g.WDEF[to];
      const mag0 = w.st.mag;
      let t = 0;
      let clearT = null;
      let fireT = null;
      for (let i = 0; i < 400 && fireT === null; i++) {
        if (!w.auto) g.gun.queued = true;
        g.gun.queuedT = 1;
        g.step(DT, true);
        t += DT;
        if (clearT === null && !g.gun.sw) clearT = t;
        if (g.WDEF[to].st.mag < mag0 && fireT === null) fireT = t;
        if (fireT !== null && clearT === null) out.shotDuring = true;
      }
      out.clearT = clearT;
      out.fireT = fireT;
      out.idxAfter = g.gun.idx;
      return out;
    };
    const R = { pistolIdx, semiOther };
    R.k4 = measure(0, () => key('Digit4'), pistolIdx);
    R.kStd = measure(0, () => key('Digit' + (semiOther + 1)), semiOther);
    R.q = measure(pistolIdx - 1, () => key('KeyQ'), pistolIdx);
    R.qBack = measure(pistolIdx + 1, () => key('KeyQ', { shiftKey: true }), pistolIdx);
    R.wheel = measure(pistolIdx - 1, () => wheel(100), pistolIdx);
    R.wheelUp = measure(pistolIdx + 1, () => wheel(-100), pistolIdx);
    // every non-pistol weapon takes the standard time to come up
    R.std = g.WDEF.map((w, i) => i)
      .filter((i) => i !== pistolIdx)
      .map((i) => {
        settle(pistolIdx);
        g.selectWeapon(i);
        let t = 0;
        while (g.gun.sw && t < 2) {
          g.step(DT, true);
          t += DT;
        }
        return { i, t, ok: g.gun.idx === i };
      });
    R.speeds = g.WDEF.map((w) => w.drawSpeed || 1);
    // the sidearm's own draw is not shortened by what it replaced, and the viewmodel raise is 2x as fast too
    settle(0);
    g.selectWeapon(pistolIdx);
    const dip = [];
    for (let i = 0; i < 60 && g.gun.sw; i++) {
      g.step(DT, true);
      dip.push(g.gun.swapK);
    }
    R.dipSteps = dip.length;
    R.dipMax = Math.max(...dip);
    settle(0);
    g.selectWeapon(semiOther);
    const dip2 = [];
    for (let i = 0; i < 200 && g.gun.sw; i++) {
      g.step(DT, true);
      dip2.push(g.gun.swapK);
    }
    R.dipSteps2 = dip2.length;
    R.dipMax2 = Math.max(...dip2);
    // after the draw the pistol shoots normally (semi-auto, 0.14 s cooldown still applies)
    settle(pistolIdx);
    const m0 = g.WDEF[pistolIdx].st.mag;
    g.fire();
    R.firedAfter = g.WDEF[pistolIdx].st.mag === m0 - 1;
    return R;
  });
  const near = (a, b, tol) => a !== null && Math.abs(a - b) <= tol;
  ok(
    QD.speeds[QD.pistolIdx] === 2 &&
      QD.speeds.every((s, i) => i === QD.pistolIdx || s === 1) &&
      QD.pistolIdx === 3,
    'QuickDraw: only weapon 4 (Ion Sidearm) has drawSpeed 2; every other weapon is standard (' +
      QD.speeds.join('/') +
      ')',
  );
  ok(
    QD.k4.swapStarted &&
      QD.k4.idxAfter === 3 &&
      near(QD.k4.clearT, 0.18, 0.02) &&
      QD.kStd.swapStarted &&
      near(QD.kStd.clearT, 0.36, 0.02),
    'QuickDraw: draw window is 0.18 s for the Ion Sidearm vs 0.36 s for a standard weapon (' +
      QD.k4.clearT +
      ' / ' +
      QD.kStd.clearT +
      ')',
  );
  ok(
    QD.kStd.clearT / QD.k4.clearT > 1.9 && QD.kStd.clearT / QD.k4.clearT < 2.1,
    'QuickDraw: the Ion Sidearm is drawn exactly 2x as fast as a standard weapon (ratio ' +
      (QD.kStd.clearT / QD.k4.clearT).toFixed(2) +
      ')',
  );
  ok(
    QD.k4.fireT !== null &&
      QD.kStd.fireT !== null &&
      !QD.k4.shotDuring &&
      !QD.kStd.shotDuring &&
      QD.k4.fireT >= QD.k4.clearT - 0.005 &&
      QD.kStd.fireT >= QD.kStd.clearT - 0.005 &&
      QD.kStd.fireT - QD.k4.fireT > 0.15,
    'QuickDraw: firing is blocked during the draw and the sidearm is ready first (' +
      QD.k4.fireT +
      ' s vs ' +
      QD.kStd.fireT +
      ' s)',
  );
  ok(
    QD.std.length === 5 && QD.std.every((s) => s.ok && near(s.t, 0.36, 0.02)),
    'QuickDraw: switching from the sidearm to any other weapon keeps the standard 0.36 s draw (' +
      QD.std.map((s) => s.t.toFixed(3)).join(' / ') +
      ')',
  );
  ok(
    [QD.q, QD.qBack, QD.wheel, QD.wheelUp].every(
      (m) => m.swapStarted && m.target === 3 && m.idxAfter === 3 && near(m.clearT, 0.18, 0.02),
    ),
    'QuickDraw: Q, Shift+Q and the mouse wheel (both directions) also draw the sidearm in 0.18 s',
  );
  ok(
    QD.dipSteps > 0 &&
      QD.dipSteps2 > 0 &&
      near(QD.dipSteps2 / QD.dipSteps, 2, 0.15) &&
      QD.dipMax > 0.9 &&
      QD.dipMax2 > 0.9,
    'QuickDraw: the viewmodel lower/raise animation also runs 2x as fast (' +
      QD.dipSteps +
      ' vs ' +
      QD.dipSteps2 +
      ' steps)',
  );
  ok(QD.firedAfter, 'QuickDraw: the Ion Sidearm fires normally once drawn');

  // ---- ending skip rules: no click skip, no Space skip, Enter/Esc/Start only after 2 s and only on a fresh press ----
  {
    const ES = await p.evaluate(async () => {
      const g = __game;
      const pad = (window.__pad = {
        id: 'Mock Pad (STANDARD GAMEPAD)',
        index: 0,
        connected: true,
        mapping: 'standard',
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      });
      Object.defineProperty(navigator, 'getGamepads', {
        value: () => [pad, null, null, null],
        configurable: true,
      });
      const btn = (i, v) => {
        pad.buttons[i].pressed = !!v;
        pad.buttons[i].value = v ? 1 : 0;
      };
      const key = (type, code, repeat = false) =>
        window.dispatchEvent(
          new KeyboardEvent(type, { code, key: code, repeat, bubbles: true, cancelable: true }),
        );
      const run = (n) => {
        for (let i = 0; i < n; i++) g.step(1 / 60, true);
      };
      const hint = () => {
        const el = document.getElementById('eSkip');
        return el ? { op: +el.style.opacity, text: el.textContent } : null;
      };
      let waveCalls = 0;
      const origWave = g.SFX.wave;
      g.SFX.wave = function (...a) {
        waveCalls++;
        return origWave.apply(this, a);
      };
      const begin = () => {
        g.startGame(true);
        g.manual = true;
        g.G.startDelay = 1e9;
        for (const e of g.enemies.slice()) g.scene.remove(e.root);
        g.enemies.length = 0;
        g.startBoss();
        const bb = g.boss;
        let k = 0;
        while ((g.G.cine || bb.state !== 'fight') && k++ < 2000) g.step(1 / 60, true);
        bb.defeat();
        waveCalls = 0;
      };
      const snap = () => ({
        state: g.state,
        ending: !!g.G.ending,
        t: g.G.ending ? +g.G.ending.t.toFixed(2) : null,
        won: !!g.G.won,
        vy: +g.player.vel.y.toFixed(2),
        grounded: !!g.player.grounded,
        space: !!g.keys.Space,
        waveCalls,
        hint: hint(),
      });
      const out = {};
      // 1. clicks and Space during the ending
      begin();
      run(30);
      out.hintEarly = hint();
      for (let i = 0; i < 5; i++) {
        window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        window.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        window.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }
      run(2);
      out.clickEarly = snap();
      key('keydown', 'Space');
      run(10);
      key('keyup', 'Space');
      out.spaceEarly = snap();
      run(150); // ~3.2 s into the ending
      out.hintLate = hint();
      for (let i = 0; i < 5; i++)
        window.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      run(2);
      out.clickLate = snap();
      key('keydown', 'Space');
      run(10);
      key('keyup', 'Space');
      out.spaceLate = snap();
      // 2. Enter before 2 s does not skip; still held past 2 s does not skip; fresh Enter after 2 s skips once
      begin();
      run(30);
      key('keydown', 'Enter');
      run(2);
      out.enterEarly = snap();
      run(120); // past 2 s while Enter is still held
      key('keydown', 'Enter', true);
      run(5);
      out.enterHeld = snap();
      key('keyup', 'Enter');
      key('keydown', 'Enter');
      run(2);
      key('keydown', 'Enter', true);
      key('keydown', 'Enter', true);
      run(2);
      out.enterFresh = snap();
      key('keydown', 'Enter', true);
      key('keydown', 'Enter', true);
      run(2);
      out.enterFreshAfterRepeats = snap();
      key('keyup', 'Enter');
      // 3. Enter held from before the ending started does not skip once past 2 s; Escape fresh after 2 s skips
      begin();
      // restart the ending with Enter already held: hold Enter during the fight, then defeat
      g.startGame(true);
      g.manual = true;
      g.G.startDelay = 1e9;
      for (const e of g.enemies.slice()) g.scene.remove(e.root);
      g.enemies.length = 0;
      g.startBoss();
      let bb = g.boss;
      let k = 0;
      while ((g.G.cine || bb.state !== 'fight') && k++ < 2000) g.step(1 / 60, true);
      key('keydown', 'Enter');
      bb.defeat();
      waveCalls = 0;
      run(180);
      key('keydown', 'Enter', true);
      run(5);
      out.enterHeldFromBefore = snap();
      key('keyup', 'Enter');
      key('keydown', 'Escape');
      run(2);
      key('keyup', 'Escape');
      out.escFresh = snap();
      // 4. gamepad: A never skips, Start before 2 s does not, Start held does not, fresh Start after 2 s skips once
      begin();
      run(30);
      btn(0, 1);
      run(5);
      btn(0, 0);
      run(2);
      out.padAEarly = snap();
      btn(9, 1);
      run(5);
      out.padStartEarly = snap();
      run(150);
      out.padStartHeld = snap();
      btn(9, 0);
      run(2);
      btn(0, 1);
      run(5);
      btn(0, 0);
      run(2);
      out.padALate = snap();
      btn(9, 1);
      run(3);
      btn(9, 0);
      run(2);
      out.padStartFresh = snap();
      g.SFX.wave = origWave;
      return out;
    });
    console.log('ending skip rules', JSON.stringify(ES));
    const still = (s) => s.state === 'playing' && s.ending && !s.won && s.waveCalls === 0;
    const skipped = (s) => s.state === 'over' && s.won && !s.ending && s.waveCalls === 1;
    ok(
      still(ES.clickEarly) && still(ES.clickLate),
      'ending: mouse clicks during the ending do not skip it (early ' +
        JSON.stringify(ES.clickEarly.state + '/' + ES.clickEarly.ending) +
        ', late ' +
        JSON.stringify(ES.clickLate.state + '/' + ES.clickLate.ending) +
        ')',
    );
    ok(
      still(ES.spaceEarly) &&
        still(ES.spaceLate) &&
        !ES.spaceEarly.space &&
        !ES.spaceLate.space &&
        ES.spaceEarly.vy <= 0.01 &&
        ES.spaceLate.vy <= 0.01,
      'ending: Space does not skip the ending and is swallowed so it does not jump (vy ' +
        ES.spaceEarly.vy +
        ' / ' +
        ES.spaceLate.vy +
        ')',
    );
    ok(
      ES.hintEarly && ES.hintEarly.op < 0.1 && ES.hintLate && ES.hintLate.op > 0.5,
      'ending: the skip hint is hidden before 2 s and shown after (' +
        JSON.stringify(ES.hintEarly) +
        ' -> ' +
        JSON.stringify(ES.hintLate) +
        ')',
    );
    ok(
      ES.hintLate && ES.hintLate.text === 'PRESS ENTER TO SKIP',
      'ending: the skip hint reads PRESS ENTER TO SKIP (' +
        JSON.stringify(ES.hintLate && ES.hintLate.text) +
        ')',
    );
    ok(
      still(ES.enterEarly) && still(ES.enterHeld) && still(ES.enterHeldFromBefore),
      'ending: Enter before 2 s does not skip, and Enter held from before 2 s or from before the ending does not skip after 2 s (' +
        [ES.enterEarly, ES.enterHeld, ES.enterHeldFromBefore]
          .map((s) => s.state + '/' + s.ending)
          .join(', ') +
        ')',
    );
    ok(
      skipped(ES.enterFresh) && skipped(ES.enterFreshAfterRepeats) && skipped(ES.escFresh),
      'ending: a fresh Enter or Escape after 2 s skips, and victory happens exactly once (victory calls ' +
        ES.enterFresh.waveCalls +
        ' / ' +
        ES.escFresh.waveCalls +
        ')',
    );
    ok(
      still(ES.padAEarly) && still(ES.padALate),
      'ending: gamepad A does not skip the ending (' +
        [ES.padAEarly, ES.padALate].map((s) => s.state + '/' + s.ending).join(', ') +
        ')',
    );
    ok(
      still(ES.padStartEarly) && still(ES.padStartHeld) && skipped(ES.padStartFresh),
      'ending: gamepad Start before 2 s or held through 2 s does not skip, a fresh Start after 2 s skips, victory once (' +
        [ES.padStartEarly, ES.padStartHeld, ES.padStartFresh]
          .map((s) => s.state + '/' + s.ending + '/' + s.waveCalls)
          .join(', ') +
        ')',
    );
  }

  console.log('console errors:', errs.length, errs.slice(0, 5));
  ok(errs.length === 0, 'no console errors (v17 suite)');
  console.log(`RESULT ${pass} passed, ${fail} failed`);
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
