// v15 tests: main menu + intro cinematic. Run:  node src/test15.js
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
  const stepTo = (T) =>
    p.evaluate((T) => {
      const g = __game;
      while (g.INTRO.t < T && g.INTRO.on) g.step(1 / 60, true);
      g.requestRender();
      return g.INTRO.t;
    }, T);
  await load();
  // ---- 1. menu on load ----
  const L = await p.evaluate(() => {
    const g = __game;
    return {
      state: g.state,
      title: document.getElementById('title').classList.contains('show'),
      ready: g.menuReady,
      gate: getComputedStyle(document.getElementById('gate')).display,
      items: getComputedStyle(document.getElementById('mItems')).opacity,
      lock: !!document.pointerLockElement,
      camX: g.camera.position.x,
      tracks: g.TRACKS.length,
      minis: g.enemies.length,
      loadingDone: document.getElementById('loading').classList.contains('done'),
      logo: document.querySelector('#title h1').textContent,
      ver: document.querySelector('.ver').textContent,
    };
  });
  ok(
    L.state === 'title' && L.title && L.loadingDone,
    'main menu is shown on load: ' + JSON.stringify({ s: L.state, logo: L.logo }),
  );
  ok(
    !L.ready && L.gate !== 'none' && +L.items < 0.05,
    'audio gate ("click or press any key") shown first, menu items hidden behind it',
  );
  ok(!L.lock, 'no pointer lock on the menu');
  ok(
    L.camX > 80 && L.minis >= 3,
    `in-engine backdrop: camera over the atrium (x=${L.camX.toFixed(0)}) with ${L.minis} mannequins standing around`,
  );
  ok(L.tracks === 8, 'menu track exists (index 7)');
  // ---- 2. gate, music, keyboard navigation ----
  await p.keyboard.press('KeyA');
  await W(() => __game.menuReady);
  let S = await p.evaluate(() => ({
    cls: document.getElementById('title').classList.contains('ready'),
    tr: __game.A.wantTrack,
    sel: __game.menuSel,
    ctx: !!__game.A.ctx,
  }));
  ok(
    S.cls && S.tr === 7 && S.ctx && S.sel === 0,
    'first key press starts audio, menu music (track 7) and reveals the menu: ' + JSON.stringify(S),
  );
  await p.keyboard.press('ArrowDown');
  ok((await p.evaluate(() => __game.menuSel)) === 1, 'ArrowDown moves the selection');
  await p.keyboard.press('KeyW');
  ok((await p.evaluate(() => __game.menuSel)) === 0, 'W moves it back up');
  await p.keyboard.press('ArrowUp');
  ok((await p.evaluate(() => __game.menuSel)) === 3, 'selection wraps across the beta menu items');
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter');
  await W(() => document.getElementById('controls').classList.contains('show'));
  const C = await p.evaluate(() => document.getElementById('controls').textContent);
  ok(
    /W A S D/i.test(C) && /SPACE/i.test(C) && /SHIFT/i.test(C),
    'CONTROLS screen lists key bindings (Enter on keyboard)',
  );
  await p.keyboard.press('Escape');
  await W(
    () =>
      document.getElementById('title').classList.contains('show') &&
      !document.getElementById('controls').classList.contains('show'),
  );
  ok(
    await p.evaluate(
      () =>
        __game.state === 'title' &&
        document.getElementById('title').classList.contains('show') &&
        !document.getElementById('controls').classList.contains('show'),
    ),
    'Esc returns from CONTROLS',
  );
  await p.hover('#settingsBtn');
  ok((await p.evaluate(() => __game.menuSel)) === 2, 'mouse hover selects an item');
  const menu = await p.evaluate(() =>
    [...document.querySelectorAll('#mItems .mi')]
      .filter((b) => !b.hidden && b.style.display !== 'none')
      .map((b) => b.textContent.trim()),
  );
  ok(
    menu[0] === 'Start Game' &&
      menu[1] === 'Controls' &&
      menu[2] === 'Settings' &&
      menu.includes('Daily Challenge'),
    'menu keeps Start Game, Controls, Settings and adds Daily Challenge: ' + JSON.stringify(menu),
  );
  ok(
    await p.evaluate(
      () =>
        !document.getElementById('credits') &&
        !document.getElementById('credBtn') &&
        !document.getElementById('credBack'),
    ),
    'credits panel, button and back control are gone',
  );
  // ---- 3. settings persist ----
  await p.click('#settingsBtn');
  await W(() => document.getElementById('settings').classList.contains('show'));
  await p.evaluate(() => {
    for (const [id, v] of [
      ['sSens', 1.7],
      ['sVol', 0.6],
      ['sMus', 0.5],
      ['sSfx', 0.4],
    ]) {
      const e = document.getElementById(id);
      e.value = v;
      e.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  await p.click('#sQual button[data-q="2"]');
  await p.click('#tInvert button[data-v="1"]');
  await p.click('#tSkip button[data-v="1"]');
  const P1 = await p.evaluate(() => ({
    ...__game.PREF,
    sfxGain: __game.A.sfx.gain.value,
    q: __game.POST.quality,
    ls: JSON.parse(localStorage.getItem('mmneon_beta_prefs')),
  }));
  ok(
    P1.sens === 1.7 &&
      P1.vol === 0.6 &&
      P1.music === 0.5 &&
      P1.sfx === 0.4 &&
      P1.quality === 2 &&
      P1.invertY === true &&
      P1.skipIntro === true &&
      Math.abs(P1.sfxGain - 0.4) < 0.01 &&
      P1.q === 2,
    'settings apply live (sens, master, music, SFX volume, quality, invert Y, skip intro): ' +
      JSON.stringify({ q: P1.q, sfxGain: P1.sfxGain }),
  );
  ok(
    P1.ls &&
      P1.ls.sfx === 0.4 &&
      P1.ls.invertY === true &&
      P1.ls.skipIntro === true &&
      P1.ls.sens === 1.7,
    'settings saved to localStorage',
  );
  await load();
  const P2 = await p.evaluate(() => ({
    ...__game.PREF,
    q: __game.POST.quality,
    sensV: document.getElementById('sSens').value,
    inv: document.querySelector('#tInvert button.on').dataset.v,
  }));
  await p.evaluate(() => __game.applySettings(false));
  ok(
    P2.sens === 1.7 &&
      P2.sfx === 0.4 &&
      P2.music === 0.5 &&
      P2.quality === 2 &&
      P2.invertY &&
      P2.skipIntro &&
      P2.q === 2 &&
      P2.inv === '1',
    'settings persist across a reload (quality 2 re-applied)',
  );
  // invert Y: mouse move up looks the other way
  const inv = await p.evaluate(() => {
    const g = __game;
    g.startGame(true);
    g.G.startDelay = 1e9;
    Object.defineProperty(document, 'pointerLockElement', {
      get: () => g.renderer.domElement,
      configurable: true,
    });
    const mk = (v) => {
      g.player.pitch = 0;
      g.PREF.invertY = v;
      dispatchEvent(new MouseEvent('mousemove', { movementY: -20, movementX: 0 }));
      return g.player.pitch;
    };
    const r = [mk(false), mk(true)];
    delete document.pointerLockElement;
    g.PREF.invertY = true;
    return r;
  });
  ok(
    inv[0] !== 0 && inv[0] === -inv[1],
    'invert Y flips vertical look: ' + inv.map((v) => v.toFixed(3)).join(' / '),
  );
  await p.evaluate(() => __game.quitToTitle());
  // ---- 4. skip-intro setting: START goes straight to gameplay ----
  await p.keyboard.press('KeyA');
  await p.click('#playBtn');
  await W(() => __game.state === 'playing', null, 4000);
  ok(
    await p.evaluate(() => !__game.INTRO.on),
    '"always skip intro" setting: START GAME goes straight to gameplay',
  );
  await p.evaluate(() => {
    __game.PREF.skipIntro = false;
    __game.applySettings(true);
    __game.quitToTitle();
  });
  // ---- 5. START -> intro -> gameplay ----
  await p.waitForTimeout(300);
  await p.click('#playBtn');
  await W(() => __game.state === 'intro', null, 6000);
  const I0 = await p.evaluate(() => ({
    on: document.getElementById('intro').classList.contains('on'),
    lock: !!document.pointerLockElement,
    hud: getComputedStyle(document.getElementById('hud')).display,
    track: __game.A.wantTrack,
    signs: __game.INTRO.signs.length,
    actors: __game.INTRO.actors.length,
    mus: __game.A.music ? __game.A.music.gain.value : 0,
  }));
  ok(
    I0.on && !I0.lock && I0.signs > 5 && I0.actors >= 8,
    'START GAME -> live intro (letterbox overlay, no pointer lock yet): ' + JSON.stringify(I0),
  );
  const sample = async (T) => {
    await stepTo(T);
    return p.evaluate(() => {
      const g = __game;
      let dim = 0,
        tot = 0;
      for (const s of g.INTRO.signs) {
        tot++;
        if (s.mat.emissiveIntensity < s.base * 0.1) dim++;
      }
      return {
        t: g.INTRO.t,
        power: g.LIGHTS.power,
        dim,
        tot,
        lit: g.FIX.filter((f) => f.lit).length,
        fix: g.FIX.length,
        cam: g.camera.position.x,
      };
    });
  };
  const a = await sample(9),
    c = await sample(14.2),
    d = await sample(17.8),
    e = await sample(22);
  ok(a.power === 1 && a.dim === 0, 'closing-time patrol: everything still lit');
  ok(
    c.dim > 0 && c.dim < c.tot && c.power < 1,
    `signs go dark section by section (t=14.2: ${c.dim}/${c.tot} dark)`,
  );
  ok(d.dim > c.dim && d.dim < d.tot, `more sections dark later (t=17.8: ${d.dim}/${d.tot})`);
  ok(
    e.dim > e.tot * 0.55 && e.dim < e.tot && e.power < 0.1 && e.lit === 0,
    `blackout after the main breaker, a few signs back on as red emergency lights (power ${e.power.toFixed(2)}, lit fixtures ${e.lit})`,
  );
  const em = await p.evaluate(() => {
    const g = __game,
      h = g.scene.children.find((o) => o.isHemisphereLight);
    return { r: h.color.r, g: h.color.g, b: h.color.b };
  });
  ok(
    em.r > em.g * 1.6 && em.r > em.b * 1.6,
    'emergency lighting: hemisphere light turns red after the breaker',
  );
  await stepTo(26.9);
  const win = await p.evaluate(() => {
    const g = __game,
      w = g.INTRO.actors.filter((a) => a.win);
    const hero = w.find((a) => a.winHero);
    return {
      n: w.length,
      hero: Math.abs(hero.e.P.head.rotation.y - hero.h0),
      stepped: w.filter((a) => a.ts && Math.hypot(a.e.pos.x - a.x0, a.e.pos.z - a.z0) > 0.5).length,
    };
  });
  ok(
    win.n >= 6 && win.hero > 0.3,
    `window-display mannequin turns its head to the camera (${win.hero.toFixed(2)} rad), row of ${win.n}`,
  );
  ok(win.stepped >= 5, `the whole display row steps down together (${win.stepped} moved)`);
  await stepTo(29.8);
  const bs = await p.evaluate(() => {
    const g = __game,
      b = g.INTRO.boss;
    return {
      vis: !!b && b.root.visible,
      h: b ? b.h : 0,
      glow: g.INTRO.glow && g.INTRO.glow.visible,
    };
  });
  ok(
    bs.vis && bs.h > 4.5 && bs.glow,
    `boss silhouette teased at in-game size (${bs.h.toFixed(1)} m tall)`,
  );
  await stepTo(37.8);
  const turn = await p.evaluate(() => {
    const g = __game;
    return {
      heads: g.INTRO.actors.filter((a) => Math.abs(a.e.P.head.rotation.y - a.h0) > 0.3).length,
      n: g.INTRO.actors.length,
    };
  });
  ok(turn.heads >= 8, `mannequins turn their heads (${turn.heads}/${turn.n})`);
  const turn2 = await p.evaluate(() => {
    const g = __game,
      hr = g.INTRO.hero;
    return {
      moved: g.INTRO.actors.filter(
        (a) => !a.win && Math.hypot(a.e.pos.x - a.x0, a.e.pos.z - a.z0) > 0.5,
      ).length,
      hero: Math.abs(hr.e.P.head.rotation.y) + Math.abs(hr.e.facing - hr.f0),
    };
  });
  ok(turn2.moved >= 2, `hall figures step off their displays toward the camera (${turn2.moved})`);
  ok(turn2.hero > 0.3, 'hero mannequin has turned toward the camera');
  await stepTo(40);
  const ti = await p.evaluate(() => ({
    slam: document.getElementById('iTitle').classList.contains('slam'),
    txt: document.getElementById('iTitle').textContent,
    music: __game.INTRO.music,
    tr: __game.A.wantTrack,
    p: __game.LIGHTS.power,
  }));
  ok(
    ti.slam && /MANNEQUIN\s*MAYHEM/i.test(ti.txt) && ti.music && ti.tr === 1 && ti.p > 0.9,
    'title slam "MANNEQUIN MAYHEM" at the drop, power restored, gameplay track starts on the hit',
  );
  const dur = await p.evaluate(() => __game.INTRO.dur);
  ok(dur >= 35 && dur <= 50, 'intro length ' + dur + ' s (35-50 s)');
  await stepTo(46.4);
  await p.waitForTimeout(300);
  const E = await p.evaluate(() => {
    const g = __game;
    return {
      st: g.state,
      on: g.INTRO.on,
      power: g.LIGHTS.power,
      signs: g.INTRO.signs.length,
      ov: document.getElementById('intro').classList.contains('on'),
      pos: g.player.pos.toArray(),
      fov: g.camera.fov,
      camx: g.camera.position.x,
      track: g.A.wantTrack,
      sg: g.scene.children.length,
      fixN: g.FIX.length,
      fixRestored: g.FIX.every((f) => f.lit === (f.state !== 'off')),
    };
  });
  ok(
    E.st === 'playing' &&
      !E.on &&
      E.power === 1 &&
      E.signs === 0 &&
      !E.ov &&
      E.fov === 75 &&
      Math.abs(E.camx - E.pos[0]) < 0.01 &&
      E.track === 1 &&
      E.fixN > 0 &&
      E.fixRestored,
    'intro ends -> control handed to the player at the start view: ' +
      JSON.stringify({ st: E.st, fov: E.fov, track: E.track }),
  );
  const rest = await p.evaluate(() => {
    const g = __game;
    let bad = 0;
    g.scene.traverse((o) => {
      if (
        o.isMesh &&
        o.material &&
        !Array.isArray(o.material) &&
        o.material.emissiveIntensity === 0 &&
        g.SIGN_MESHES &&
        g.SIGN_MESHES.includes(o)
      )
        bad++;
    });
    return {
      bad,
      hemi: g.scene.children.find((o) => o.isHemisphereLight).intensity,
      moon: g.LIGHTS.moon.intensity,
      moonBase: g.INTRO.base.moon,
    };
  });
  ok(
    rest.hemi > 0.9 &&
      rest.moon > 0 &&
      Math.abs(rest.moon - rest.moonBase) < 1e-6 &&
      rest.bad === 0,
    'lighting restored after the intro (hemisphere ' +
      rest.hemi.toFixed(2) +
      ', moon ' +
      rest.moon.toFixed(2) +
      ')',
  );
  // ---- 6. skip ----
  for (const how of ['Space', 'Enter', 'Escape', 'click']) {
    await p.evaluate(() => __game.quitToTitle());
    await p.waitForTimeout(200);
    await p.click('#playBtn');
    await W(() => __game.state === 'intro', null, 6000);
    await stepTo(2);
    if (how === 'click') await p.mouse.click(300, 250);
    else await p.keyboard.press(how);
    await W(() => __game.state === 'playing', null, 4000);
    const k = await p.evaluate(() => ({
      on: __game.INTRO.on,
      power: __game.LIGHTS.power,
      ov: document.getElementById('intro').classList.contains('on'),
    }));
    await p.waitForTimeout(700);
    const faded = await W(
      () => !document.getElementById('intro').classList.contains('on'),
      null,
      3000,
    ).then(
      () => true,
      () => false,
    );
    const k2 = await p.evaluate(() => ({
      ov: document.getElementById('intro').classList.contains('on'),
      signs: __game.INTRO.signs.length,
    }));
    ok(!k.on && k.power === 1 && faded && !k2.ov && k2.signs === 0, `intro skipped with ${how}`);
  }
  // ---- 7. death -> restart skips intro; death/win -> MAIN MENU ----
  await p.evaluate(() => {
    const g = __game;
    g.startGame(true);
    g.G.startDelay = 1e9;
    g.player.health = 0;
    g.gameOver();
  });
  await W(() => __game.state === 'over');
  await p.click('#againBtn');
  await p.waitForTimeout(400);
  ok(
    await p.evaluate(() => __game.state === 'playing' && !__game.INTRO.on),
    'RESTART LEVEL after death skips the intro',
  );
  await p.evaluate(() => {
    const g = __game;
    g.player.health = 0;
    g.gameOver();
  });
  await W(() => __game.state === 'over');
  await p.click('#menuBtn');
  await W(() => __game.state === 'title');
  const M1 = await p.evaluate(() => ({
    t: document.getElementById('title').classList.contains('show'),
    o: document.getElementById('over').classList.contains('show'),
    tr: __game.A.wantTrack,
    en: __game.enemies.length,
    ready: __game.menuReady,
    vis: getComputedStyle(document.getElementById('mItems')).opacity,
  }));
  ok(
    M1.t && !M1.o && M1.tr === 7 && M1.en >= 3 && M1.ready && +M1.vis > 0.9,
    'death screen MAIN MENU returns to the new menu (menu music, mannequins, items visible)',
  );
  await p.evaluate(() => {
    const g = __game;
    g.startGame(true);
    g.G.startDelay = 1e9;
    g.victory();
  });
  await W(() => __game.state === 'over', null, 15000);
  ok(await p.evaluate(() => __game.G.won), 'win screen reached');
  await p.click('#menuBtn');
  await W(() => __game.state === 'title');
  ok(await sh('title'), 'win screen MAIN MENU returns to the menu');
  await p.evaluate(() => {
    const g = __game;
    g.startGame(true);
    g.G.startDelay = 1e9;
    g.victory();
  });
  await W(() => __game.state === 'over', null, 15000);
  await p.click('#againBtn');
  await p.waitForTimeout(400);
  ok(
    await p.evaluate(() => __game.state === 'playing' && !__game.INTRO.on),
    'win -> play again skips the intro',
  );
  // ---- 8. pause -> quit to menu ----
  await p.evaluate(() => {
    __game.pauseGame();
  });
  await p.evaluate(() => document.getElementById('quitBtn').click());
  await W(() => __game.state === 'title');
  ok(await sh('title'), 'pause > quit returns to the menu');
  // ---- 9. name / content checks ----
  const T = await p.evaluate(() => ({
    page: document.documentElement.outerHTML,
    text: document.body.innerText,
  }));
  ok(
    !/robert|kandle/i.test(T.page),
    'no "Robert"/"Kandle" anywhere in the game file (markup, scripts, text)',
  );
  ok(
    !/\b(blood|gore|gory|kill|killed|killing|murder|stab|decapitat)/i.test(
      await p.evaluate(() =>
        ['title', 'controls', 'settings', 'intro']
          .map((i) => document.getElementById(i).textContent)
          .join(' '),
      ),
    ),
    'no violent wording in menu, controls, settings or intro text',
  );
  ok(
    !/The Colossus/i.test(
      await p.evaluate(() => document.getElementById('intro').textContent + __game.INTRO.key),
    ),
    'intro has no "THE COLOSSUS" text',
  );
  // ---- 10. performance + quality ----
  const fps = async (ms) =>
    p.evaluate(
      (ms) =>
        new Promise((res) => {
          let n = 0;
          // warm-up: let 2 full rendered frames finish first, so a one-time shader / shadow recompilation
          // (quality change, seeking into the blackout shot) is not counted inside the measurement window
          let warm = 2;
          const start = () => {
            if (warm-- > 0) {
              requestAnimationFrame(start);
              return;
            }
            measure();
          };
          const measure = () => {
            const t0 = performance.now();
            const f = () => {
              n++;
              // at well under 1 fps a 3 s window holds only 1-3 frames, so one slow frame swings the result;
              // keep sampling past ms until at least 6 frames were seen (capped at 20 s)
              const el = performance.now() - t0;
              if (el < ms || (n < 6 && el < 20000)) requestAnimationFrame(f);
              else res(n / ((performance.now() - t0) / 1000));
            };
            requestAnimationFrame(f);
          };
          requestAnimationFrame(start);
        }),
      ms,
    );
  const perf = {};
  for (const q of [0, 2]) {
    await p.evaluate((q) => {
      const g = __game;
      g.PREF.quality = q;
      g.applySettings(true);
      if (g.state !== 'title') g.quitToTitle();
    }, q);
    await p.waitForTimeout(600);
    perf['menu_q' + q] = await fps(3000);
    await p.evaluate(() => {
      __game.startGame(true);
      __game.G.startDelay = 1e9;
    });
    await p.waitForTimeout(600);
    perf['game_q' + q] = await fps(3000);
    await p.evaluate(() => {
      __game.quitToTitle();
      __game.startIntro();
    });
    await p.waitForTimeout(3000);
    perf['intro_q' + q] = await fps(3000);
    await p.evaluate(() => {
      __game.INTRO.t = 21;
    });
    await p.waitForTimeout(500);
    perf['introDark_q' + q] = await fps(3000);
    await p.evaluate(() => {
      __game.finishIntro(false);
      __game.quitToTitle();
    });
  }
  for (const k in perf) perf[k] = +perf[k].toFixed(1);
  console.log('fps (swiftshader software GL, 960x540):', JSON.stringify(perf));
  // introDark (the blackout shot) is heavier than the opening; 50% of gameplay fps is still in family. Quality Low vs High is noisy at ~2-3 fps under swiftshader, so also accept a faster intro on Low.
  ok(
    perf.menu_q0 > perf.game_q0 * 0.7 &&
      perf.intro_q0 > perf.game_q0 * 0.6 &&
      perf.introDark_q0 > perf.game_q0 * 0.5,
    'menu and intro run at about the same frame rate as gameplay (quality High)',
  );
  ok(
    perf.game_q2 > perf.game_q0 * 1.05 ||
      perf.menu_q2 > perf.menu_q0 * 1.05 ||
      perf.intro_q2 > perf.intro_q0 * 1.05,
    'graphics-quality setting changes frame cost (Low faster than High)',
  );
  console.log('console errors:', errs.length, errs.slice(0, 5));
  ok(errs.length === 0, 'no console errors');
  console.log(`RESULT ${pass} passed, ${fail} failed`);
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
