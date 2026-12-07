// v17 tests: lived-in mall, retro filter, pause menu, score/combo/best, level results, gamepad. Music is the v16 Future Club score. Run:  node src/test17.js
const { chromium } = require('playwright-core');
let pass = 0, fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); c ? pass++ : fail++; };
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const URL = 'file://' + path.join(ROOT, process.argv[2] || 'index.html');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 960, height: 540 } }); const p = await ctx.newPage();
  const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  const load = async () => { await p.goto(URL, { timeout: 120000 }); await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 120000 }); await p.evaluate(() => { window.__noAutoQ = true; }); };
  const sh = id => p.evaluate(id => document.getElementById(id).classList.contains('show'), id);
  const W = (fn, arg, t = 8000) => p.waitForFunction(fn, arg, { timeout: t });
  const steps = (n, dt = 1 / 60) => p.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) __game.step(dt, true); }, [n, dt]);
  await p.goto(URL, { timeout: 120000 }); await p.evaluate(() => localStorage.clear()); await load();
  // ---- 1. defaults ----
  const D = await p.evaluate(() => ({ retro: __game.PREF.retro, style: __game.PREF.musicStyle, body: document.body.className, ver: document.querySelector('.ver').textContent, menu: [...document.querySelectorAll('#mItems .mi')].map(e => e.textContent.trim()), hasStyle: !!document.getElementById('tMusic') }));
  ok(D.retro === false && !/retro/.test(D.body), 'retro filter is OFF by default');
  ok(!D.hasStyle && D.style == null, 'Music Style option is gone; no musicStyle pref');
  ok(/v17/.test(D.ver), 'version label reads v17');
  ok(D.menu.length === 3 && /start/i.test(D.menu[0]) && /controls/i.test(D.menu[1]) && /settings/i.test(D.menu[2]), 'main menu is still Start Game / Controls / Settings: ' + D.menu.join(' | '));
  // ---- 1b. Controls page KEYBOARD heading matches GAMEPAD and ARSENAL ----
  await p.evaluate(() => { __game.unlockMenu(); __game.menuAct('controls'); });
  const KB = await p.evaluate(() => {
    const root = document.getElementById('controls');
    const hs = [...root.querySelectorAll('h4')];
    const find = re => hs.find(h => re.test(h.textContent));
    const kb = find(/keyboard/i), gp = find(/gamepad/i), ar = find(/arsenal/i);
    const keys = root.querySelector('.keys:not(.pad)');
    const props = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'color', 'letterSpacing', 'textTransform', 'textShadow', 'textDecoration', 'textDecorationLine', 'border', 'borderBottom', 'borderTop', 'borderLeft', 'borderRight', 'boxShadow', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'padding', 'paddingTop', 'paddingBottom', 'opacity', 'textAlign', 'background', 'backgroundColor', 'backgroundImage', 'filter', 'outline', 'webkitTextStroke', 'textUnderlineOffset'];
    const cs = el => { const s = getComputedStyle(el); const o = { tag: el.tagName, className: el.className }; for (const k of props) o[k] = s[k]; return o; };
    const styles = { Keyboard: kb && cs(kb), Gamepad: gp && cs(gp), Arsenal: ar && cs(ar) };
    const diffs = [];
    for (const name of ['Gamepad', 'Arsenal']) {
      const a = styles.Keyboard, b = styles[name];
      if (!a || !b) { diffs.push('missing ' + name); continue; }
      for (const k of ['tag', 'className', ...props]) if (String(a[k]) !== String(b[k])) diffs.push(name + '.' + k + ': ' + a[k] + ' vs ' + b[k]);
    }
    const before = !!(kb && keys) && !!(kb.compareDocumentPosition(keys) & Node.DOCUMENT_POSITION_FOLLOWING);
    const display = el => el && getComputedStyle(el).textTransform === 'uppercase' ? el.textContent.trim().toUpperCase() : (el && el.textContent.trim());
    return { n: hs.length, labels: hs.map(display), kb: display(kb), gp: display(gp), ar: display(ar), before, diffs, k: styles.Keyboard };
  });
  ok(KB.kb === 'KEYBOARD' && KB.before && KB.n === 3 && KB.labels && KB.labels[0] === 'KEYBOARD' && KB.labels[1] === 'GAMEPAD' && KB.labels[2] === 'ARSENAL', 'KEYBOARD heading exists, comes before the keyboard controls, and sits with GAMEPAD and ARSENAL (' + (KB.labels && KB.labels.join(' / ')) + ')');
  ok(KB.diffs && KB.diffs.length === 0, 'KEYBOARD computed style matches GAMEPAD and ARSENAL on type, font, size, weight, color, letter-spacing, uppercase, text-shadow, decoration, border and margins' + (KB.diffs && KB.diffs.length ? ' (' + KB.diffs.join('; ') + ')' : ''));
  await p.evaluate(() => __game.menuAct('back'));
  // ---- 2. retro toggle persists + no console errors with it on (High = shader path, Low = CSS fallback) ----
  await p.evaluate(() => { __game.unlockMenu(); __game.openSettings(); }); await p.click('#tRetro [data-v="1"]');
  const R1 = await p.evaluate(() => { __game.doRender(); return { pref: __game.PREF.retro, ls: JSON.parse(localStorage.getItem('mmneon_prefs')).retro, body: document.body.className, u: __game.retroUniform() }; });
  ok(R1.pref === true && R1.ls === true, 'retro toggle saves to localStorage');
  ok(/\bretro\b/.test(R1.body) && R1.u === 1, 'retro on: body class + post-process uniform active (uRetro=' + R1.u + ')');
  await load();
  const R2 = await p.evaluate(() => ({ pref: __game.PREF.retro, on: document.querySelector('#tRetro .on').dataset.v, body: document.body.className }));
  ok(R2.pref === true && R2.on === '1' && /\bretro\b/.test(R2.body), 'retro setting persists across a reload');
  const e0 = errs.length;
  await p.evaluate(() => { __game.startGame(true); __game.G.startDelay = 1e9; }); await p.waitForTimeout(1500);
  await p.evaluate(() => { __game.PREF.quality = 2; __game.applySettings(false); }); await p.waitForTimeout(800);
  const R3 = await p.evaluate(() => ({ css: document.body.classList.contains('retro-css'), post: __game.POST.on, disp: getComputedStyle(document.getElementById('retroCss')).display }));
  ok(!R3.post && R3.css && R3.disp === 'block', 'retro on Low quality (no post-processing) falls back to a CSS scanline overlay');
  ok(errs.length === e0, 'no console errors while playing with the retro filter on (High + Low)');
  await p.evaluate(() => { __game.PREF.quality = 'auto'; __game.applySettings(true); __game.openSettings(); }); await p.click('#tRetro [data-v="0"]');
  ok(await p.evaluate(() => !__game.PREF.retro && !/retro/.test(document.body.className) && !JSON.parse(localStorage.getItem('mmneon_prefs')).retro), 'retro toggle turns back off (and saves)');
  await p.evaluate(() => __game.closeSettings());
  // ---- 5. lived-in mall ---- (music is the v16 Future Club score; no reactive layers / Dark Drive)
  const LV = await p.evaluate(() => { const g = __game; let env = 0; g.scene.traverse(o => { if (o.material && o.material.envMap && o.material.roughness < 0.7) env++; }); return { arc: g.ARCADES.length, hums: g.HUMS.length, jets: !!g.LIVED.jets, arcM: !!g.LIVED.arc, pools: !!g.LIVED.pools, env }; });
  ok(LV.arc > 0 && LV.arcM, 'arcade cabinets with glowing screens are placed (' + LV.arc + ' arcade fronts)');
  ok(LV.hums > 5, 'flickering signs and tubes are placed (' + LV.hums + ' sources)');
  ok(LV.jets, 'fountain jets are visible');
  ok(LV.pools && LV.env > 0, 'skylight haze pools + glossy env-mapped floors (' + LV.env + ' meshes)');
  // ---- 6. pause menu ----
  await p.evaluate(() => { const g = __game; if (g.state !== 'playing') { g.startGame(true); g.G.startDelay = 1e9; } }); await p.waitForTimeout(300);
  await p.keyboard.press('KeyP'); ok(await p.evaluate(() => __game.state === 'paused') && await sh('pause'), 'P pauses');
  const PB = await p.evaluate(() => [...document.querySelectorAll('#pause .btn')].map(b => b.textContent.trim()));
  ok(PB.join('|') === 'Resume|Restart Level|Settings|Main Menu', 'pause menu: ' + PB.join(' / '));
  await p.waitForTimeout(350); await p.keyboard.press('Escape'); ok(await p.evaluate(() => __game.state === 'playing'), 'Esc resumes from pause');
  await p.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); }); await p.waitForTimeout(250); await p.evaluate(() => { if (__game.state === 'paused') __game.resumeGame(true); });
  await p.keyboard.press('Escape'); ok(await p.evaluate(() => __game.state === 'paused'), 'Esc pauses when the mouse is not captured');
  await p.keyboard.press('Escape'); ok(await p.evaluate(() => __game.state === 'paused'), 'the same Esc that released the mouse does not instantly resume');
  await p.waitForTimeout(700); await p.click('#resumeBtn'); ok(await p.evaluate(() => __game.state === 'playing'), 'Resume button resumes');
  await p.evaluate(() => { const g = __game; g.G.startDelay = 0.01; }); await p.waitForTimeout(500);
  await p.evaluate(() => { const g = __game; g.G.score = 4321; g.player.health = 40; g.pauseGame(); }); await p.waitForTimeout(700); await p.evaluate(() => document.getElementById('pRestartBtn').click()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => __game.state === 'playing' && __game.player.health === 100 && __game.G.score === 0 && __game.G.level === 1), 'Restart Level restores the level start (health, score)');
  await p.evaluate(() => __game.pauseGame()); await p.waitForTimeout(700); await p.evaluate(() => document.getElementById('pSettingsBtn').click()); ok(await sh('settings'), 'pause > Settings opens settings'); await p.waitForTimeout(700); await p.evaluate(() => document.getElementById('setBack').click()); ok(await sh('pause'), 'settings Done returns to pause');
  await p.waitForTimeout(700); await p.evaluate(() => document.getElementById('quitBtn').click()); await W(() => __game.state === 'title'); ok(await sh('title'), 'pause > Main Menu returns to the title');
  // ---- 7. score, combo, high score ----
  await p.evaluate(() => localStorage.removeItem('mmneon_best'));
  await load();
  const C1 = await p.evaluate(() => { const g = __game; g.manual = true; g.startGame(true); g.G.startDelay = 1e9; const s0 = g.G.score; const V = g.camera.position.clone().set(0, 0, 1);
    const es = [0, 1, 2].map(k => g.spawnAt(g.player.pos.x - 8, g.player.pos.y, g.player.pos.z + k * 2 - 2)); g.step(1 / 60, true); es.forEach(e => { e.hit(1e6, false, V.clone(), 1); g.step(1 / 60, true); });
    return { n: g.COMBO.n, mult: g.COMBO.mult, gained: g.G.score - s0, on: document.getElementById('combo').classList.contains('on'), x: document.getElementById('comboX').textContent }; });
  ok(C1.n === 3 && C1.mult === 1.5 && C1.gained === 100 + 125 + 150, 'combo: 3 quick shatters = x1.5 and bonus points (' + C1.gained + ')');
  ok(C1.on && C1.x === '\u00d71.5', 'combo counter shows on the HUD');
  ok(await p.evaluate(() => { const g = __game; for (let i = 0; i < 4.2 * 60; i++) g.step(1 / 60, true); return g.COMBO.n === 0 && !document.getElementById('combo').classList.contains('on'); }), 'combo expires after 4 s without a shatter');
  const H1 = await p.evaluate(() => { const g = __game; g.G.score = 12345; g.step(1 / 60, true); const hud = document.getElementById('bestHud').textContent; g.saveBest(); return { hud, ls: +localStorage.getItem('mmneon_best') }; });
  ok(/012345/.test(H1.hud) && H1.ls === 12345, 'high score shown on the HUD and saved to localStorage (' + H1.hud + ')');
  await p.evaluate(() => { __game.manual = false; __game.quitToTitle(); }); await load();
  ok(await p.evaluate(() => /12,345/.test(document.getElementById('bestTitle').textContent) && __game.HS.best === 12345), 'high score persists across a reload');
  // ---- 8. level results screen ----
  const RS = await p.evaluate(() => { const g = __game; g.manual = true; g.startGame(true); for (let i = 0; i < 120; i++) g.step(1 / 60, true);   // start delay -> wave 1 (level 1)
    g.G.wave = 2; g.G.toSpawn = 0; g.G.shots += 10; g.G.hits += 7; const V = g.camera.position.clone().set(0, 0, 1); for (const e of [...g.enemies]) if (!e.dead) e.hit(1e6, false, V.clone(), 1);
    let n = 0; while (!g.RES.on && n++ < 600) g.step(1 / 60, true);
    return { on: g.RES.on, show: document.getElementById('results').classList.contains('show'), txt: document.getElementById('results').textContent, vis: getComputedStyle(document.getElementById('results')).visibility + '/' + getComputedStyle(document.getElementById('hud')).visibility + '/' + document.getElementById('hud').className, st: g.RES.stats, lb: JSON.parse(localStorage.getItem('mmneon_lvbest') || '{}') }; });
  ok(RS.on && RS.show, 'results card appears after clearing a level');
  ok(/time/i.test(RS.txt) && /accuracy/i.test(RS.txt) && /shards/i.test(RS.txt) && /best/i.test(RS.txt) && /score/i.test(RS.txt), 'results show time, accuracy, shards, score and best (' + RS.vis + '): ' + RS.txt.replace(/\s+/g, ' ').slice(0, 200));
  ok(RS.st && RS.st.acc === 70 && RS.st.kills > 0 && RS.st.lscore > 0 && RS.lb[1] === RS.st.lscore, 'results stats are right (acc ' + (RS.st && RS.st.acc) + '%, ' + (RS.st && RS.st.kills) + ' shards) and the level best is saved');
  await p.keyboard.press('Enter');
  const RS2 = await p.evaluate(() => { const g = __game; for (let i = 0; i < 60; i++) g.step(1 / 60, true); return { on: g.RES.on, lv: g.G.level, w: g.G.wave }; });
  ok(!RS2.on && RS2.lv === 2 && RS2.w === 3, 'Enter continues to the next level');
  const RS3 = await p.evaluate(() => { const g = __game; g.G.wave = g.FINAL_WAVE; g.G.level = 5; g.G.toSpawn = 0; for (const e of [...g.enemies]) if (!e.dead) e.hit(1e6, false, g.camera.position.clone().set(0, 0, 1), 1); let n = 0; while (!g.RES.on && n++ < 600) g.step(1 / 60, true);
    const r = { on: g.RES.on, pend: g.G.bossPending > 0, txt: document.getElementById('resNext').textContent }; let k = 0; while (!g.G.boss && k++ < 900) g.step(1 / 60, true); r.boss = g.G.boss; r.after = g.RES.on; return r; });
  ok(RS3.on && RS3.pend && /something huge/i.test(RS3.txt), 'level 5 results lead into the boss warning');
  ok(RS3.boss && !RS3.after, 'boss fight still starts after the level-5 results');
  await p.evaluate(() => { __game.manual = false; __game.quitToTitle(); });
  // ---- 9. gamepad (mocked Gamepad API) ----
  await p.evaluate(() => { const pad = window.__pad = { id: 'Mock Pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
    window.__btn = (i, v) => { pad.buttons[i].pressed = !!v; pad.buttons[i].value = v ? 1 : 0; }; __game.manual = true; });
  const tap = async (i, n = 2) => { await p.evaluate(i => { __btn(i, 1); __game.step(1 / 60, true); __btn(i, 0); __game.step(1 / 60, true); }, i); };
  await load();
  await p.evaluate(() => { const pad = window.__pad = { id: 'Mock Pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
    window.__btn = (i, v) => { pad.buttons[i].pressed = !!v; pad.buttons[i].value = v ? 1 : 0; }; __game.manual = true; __game.step(1 / 60, true); });
  ok(await p.evaluate(() => __game.PAD.on), 'gamepad detected');
  await tap(0); ok(await p.evaluate(() => __game.menuReady), 'pad A unlocks the title menu');
  await tap(13); ok(await p.evaluate(() => __game.menuSel === 1), 'pad d-pad down moves the menu selection');
  await tap(0); ok(await sh('controls'), 'pad A opens the selected item (Controls)'); await tap(1); ok(await sh('title'), 'pad B goes back');
  await tap(13); await tap(0); ok(await sh('settings'), 'pad opens Settings');
  const PS = await p.evaluate(() => { const g = __game, rows = [...document.querySelectorAll('#settings .set')], i = rows.findIndex(r => r.querySelector('#tRetro')); for (let k = 0; k < i; k++) { __btn(13, 1); g.step(1 / 60, true); __btn(13, 0); g.step(1 / 60, true); }
    const foc = document.querySelector('.padf'); __btn(15, 1); g.step(1 / 60, true); __btn(15, 0); g.step(1 / 60, true); return { foc: foc && !!foc.querySelector('#tRetro'), retro: g.PREF.retro }; });
  ok(PS.foc && PS.retro === true, 'pad navigates settings rows and d-pad right flips a toggle (retro on)');
  await p.evaluate(() => { __game.PREF.retro = false; __game.applySettings(true); }); await tap(1); ok(await sh('title'), 'pad B closes settings');
  await p.evaluate(() => { __game.startGame(true); __game.G.startDelay = 1e9; __game.step(1 / 60, true); });
  const G1 = await p.evaluate(() => { const g = __game, p0 = g.player.pos.clone(), y0 = g.player.yaw; __pad.axes[1] = -1; for (let i = 0; i < 40; i++) g.step(1 / 60, true); __pad.axes[1] = 0; const fw = new p0.constructor(-Math.sin(y0), 0, -Math.cos(y0)), d = g.player.pos.clone().sub(p0);
    __pad.axes[2] = 1; for (let i = 0; i < 20; i++) g.step(1 / 60, true); __pad.axes[2] = 0; g.step(1 / 60, true); return { fwd: d.dot(fw), yaw: g.player.yaw - y0 }; });
  ok(G1.fwd > 1, 'left stick moves the player forward (' + G1.fwd.toFixed(2) + ' m)');
  ok(G1.yaw < -0.2, 'right stick turns the view (' + G1.yaw.toFixed(2) + ' rad)');
  const G2 = await p.evaluate(() => { const g = __game, s0 = g.G.shots; __btn(7, 1); for (let i = 0; i < 30; i++) g.step(1 / 60, true); __btn(7, 0); g.step(1 / 60, true); return g.G.shots - s0; });
  ok(G2 > 0, 'right trigger fires (' + G2 + ' shots)');
  const G3 = await p.evaluate(() => { const g = __game, i0 = g.gun.idx; __btn(3, 1); g.step(1 / 60, true); __btn(3, 0); for (let i = 0; i < 60; i++) g.step(1 / 60, true); return [i0, g.gun.idx]; });
  ok(G3[1] !== G3[0], 'Y switches weapon');
  await tap(9); ok(await p.evaluate(() => __game.state === 'paused'), 'Start pauses');
  await tap(13); ok(await p.evaluate(() => document.querySelector('#pause .btn.padf') && document.querySelector('#pause .btn.padf').id === 'pRestartBtn'), 'pad navigates the pause menu');
  await tap(1); ok(await p.evaluate(() => __game.state === 'playing'), 'B resumes from pause');
  await p.evaluate(() => { Object.defineProperty(navigator, 'getGamepads', { value: () => [null, null, null, null], configurable: true }); __game.step(1 / 60, true); __game.manual = false; });
  ok(await p.evaluate(() => !__game.PAD.on && __game.PAD.f === 0), 'pad disconnect is handled');
  // ---- 10. small mall trees are solid (walk + jump); navigation still works ----
  const TR = await p.evaluate(() => {
    const g = __game;
    g.manual = true; g.startGame(true); g.G.startDelay = 1e9;
    const trees = g.TREES, R = g.TREE_R, H = g.TREE_H, pr = g.player.r;
    if (!trees || !trees.length) return { n: 0 };
    const t = trees.find(p => p[2] === 0 && Math.abs(p[0] + 8) < 0.01 && Math.abs(p[1]) < 0.01) || trees.find(p => p[2] === 0);
    const [tx, tz, ty] = t;
    const mid = g.blocked(tx, tz, ty + 1.0, ty + 2.8, 0.2);
    const air = g.blocked(tx, tz, ty + 2.2, ty + 3.6, 0.2);
    const canopy = g.blocked(tx, tz, ty + 3.6, ty + 4.8, 0.2);
    const clearKeys = () => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) g.keys[k] = false; };
    // walk inward from the planter rim (the 3 m box already stops you at ground level; this is the new trunk collider)
    g.player.pos.set(tx + R + pr + 0.15, ty + 0.9, tz); g.player.vel.set(0, 0, 0); g.player.onGround = true; g.player.yaw = Math.PI / 2; g.player.pitch = 0;
    clearKeys(); g.keys.KeyW = true;
    for (let i = 0; i < 240; i++) g.step(1 / 60, true);
    const walkDist = Math.hypot(g.player.pos.x - tx, g.player.pos.z - tz), walkY = g.player.pos.y;
    // jump from the rim toward the trunk, holding forward
    g.player.pos.set(tx + R + pr + 0.15, ty + 0.9, tz); g.player.vel.set(0, 0, 0); g.player.onGround = true; g.player.yaw = Math.PI / 2;
    clearKeys(); g.keys.KeyW = true; g.keys.Space = true;
    let minDist = 99, maxFeet = ty, penetrated = false;
    for (let i = 0; i < 240; i++) {
      g.step(1 / 60, true);
      const d = Math.hypot(g.player.pos.x - tx, g.player.pos.z - tz);
      if (d < minDist) minDist = d;
      if (g.player.pos.y > maxFeet) maxFeet = g.player.pos.y;
      if (d < R + pr - 0.02 && g.player.pos.y < ty + H - 0.05 && g.player.pos.y + g.player.h > ty + 0.9 + 0.05) penetrated = true;
    }
    // sprint-jump into the tree from the ground beside the planter
    g.player.pos.set(tx + 2.4, ty, tz); g.player.vel.set(0, 0, 0); g.player.onGround = true; g.player.yaw = Math.PI / 2;
    clearKeys(); g.keys.KeyW = true; g.keys.ShiftLeft = true; g.keys.Space = true;
    let minDist2 = 99, penetrated2 = false, maxFeet2 = ty;
    for (let i = 0; i < 240; i++) {
      g.step(1 / 60, true);
      const d = Math.hypot(g.player.pos.x - tx, g.player.pos.z - tz);
      if (d < minDist2) minDist2 = d;
      if (g.player.pos.y > maxFeet2) maxFeet2 = g.player.pos.y;
      if (d < R + pr - 0.02 && g.player.pos.y > ty + 0.4 && g.player.pos.y < ty + H - 0.05 && g.player.pos.y + g.player.h > ty + 0.9) penetrated2 = true;
    }
    clearKeys();
    let bad = 0;
    for (const [x, z, y] of trees) if (!g.blocked(x, z, y + 1.2, y + 2.7, 0.25)) bad++;
    const startBlocked = g.blocked(g.START[0], g.START[2], g.START[1], g.START[1] + 1.8, 0.4);
    const path0 = !!g.navPath(0, -60, 0, 20, 0), path1 = !!g.navPath(1, 43, -16, 43, 16);
    let spawnBad = 0;
    for (const s of g.SPAWNS) if (g.blocked(s[0], s[2], s[1], s[1] + 1.8, 0.4)) spawnBad++;
    const rimX = tx + R + pr + 0.08, rimG = g.groundAt(rimX, tz, ty + 0.9, pr), rimBlocked = g.blocked(rimX, tz, ty + 0.9, ty + 0.9 + 1.75, pr);
    // floor-level ring just outside the 3 m planter must stay clear (canopy must not clip a standing player)
    const pathR = 1.5 + pr + 0.15, ph = g.player.h;
    let ringBlk = 0, ringN = 0;
    for (const [x, z, y] of trees) {
      for (const [px, pz] of [[x + pathR, z], [x - pathR, z], [x, z + pathR], [x, z - pathR]]) {
        ringN++; if (g.blocked(px, pz, y, y + ph, pr)) ringBlk++;
      }
    }
    const picks = [];
    const add = pred => { const u = trees.find(pred); if (u && !picks.some(q => q[0] === u[0] && q[1] === u[1] && q[2] === u[2])) picks.push(u); };
    add(q => q[2] === 0 && Math.abs(q[0] + 8) < 0.01 && Math.abs(q[1]) < 0.01); // open galleria
    add(q => q[2] === 0 && Math.abs(q[0] + 46) < 0.01 && Math.abs(q[1] - 6) < 0.01); // near the fountain
    add(q => q[2] === 0 && Math.abs(q[0] + 92) < 0.01); // west end
    add(q => q[2] === 0 && Math.abs(q[1]) > 40); // wing
    add(q => q[2] === 5.6 && Math.abs(q[1] - 25.4) < 0.01); // F1 gallery (rail side)
    add(q => q[2] === 5.6 && Math.abs(q[1] + 25.4) < 0.01);
    add(q => q[2] === 11.2 && Math.abs(q[1] - 25.4) < 0.01);
    add(q => q[2] === 11.2 && Math.abs(q[1] + 25.4) < 0.01);
    add(q => q[2] === 5.6 && Math.abs(q[1]) > 40); // F1 wing if present
    const walkLoop = (ax, az, ay) => {
      const wps = [[ax + pathR, az], [ax + pathR, az + pathR], [ax - pathR, az + pathR], [ax - pathR, az - pathR], [ax + pathR, az - pathR], [ax + pathR, az]];
      g.player.pos.set(wps[0][0], ay, wps[0][1]); g.player.vel.set(0, 0, 0); g.player.onGround = true;
      if (g.blocked(wps[0][0], wps[0][1], ay, ay + ph, pr)) return { t: [ax, az, ay], reached: 0, need: wps.length - 1, stuck: 'start' };
      clearKeys(); g.keys.KeyW = true;
      let reached = 0, stuck = null;
      for (const [wx, wz] of wps.slice(1)) {
        let stall = 0;
        for (let i = 0; i < 500; i++) {
          const dx = wx - g.player.pos.x, dz = wz - g.player.pos.z, d = Math.hypot(dx, dz);
          if (d < 0.2) { reached++; break; }
          g.player.yaw = Math.atan2(-dx, -dz);
          const px = g.player.pos.x, pz = g.player.pos.z;
          g.step(1 / 60, true);
          if (Math.abs(g.player.pos.y - ay) > 0.3) { stuck = 'fell:' + g.player.pos.y.toFixed(2); break; }
          if (Math.hypot(g.player.pos.x - px, g.player.pos.z - pz) < 0.001) stall++; else stall = 0;
          if (stall > 20) { stuck = { x: +g.player.pos.x.toFixed(2), z: +g.player.pos.z.toFixed(2), y: +g.player.pos.y.toFixed(2) }; break; }
        }
        if (stuck) break;
      }
      clearKeys();
      return { t: [ax, az, ay], reached, need: wps.length - 1, stuck };
    };
    const loops = picks.map(q => walkLoop(q[0], q[1], q[2]));
    const loopFail = loops.filter(l => l.stuck || l.reached < l.need);
    const floors = [...new Set(picks.map(q => q[2]))].sort((a, b) => a - b);
    return { n: trees.length, mid, air, canopy, walkDist, walkY, minDist, maxFeet, penetrated, minDist2, maxFeet2, penetrated2, bad, startBlocked, path0, path1, spawnBad, rimG, rimBlocked, R, H, pr, ringBlk, ringN, loops, loopFail, floors, nPicks: picks.length };
  });
  ok(TR.n > 20 && TR.mid && TR.air && TR.canopy, 'tree trunk and canopy are solid at walk and jump height (' + TR.n + ' trees)');
  ok(TR.walkDist >= TR.R + TR.pr - 0.08 && Math.abs(TR.walkY - 0.9) < 0.15, 'player cannot walk into a tree from the planter rim (stopped at ' + (TR.walkDist && TR.walkDist.toFixed(2)) + ' m)');
  ok(!TR.penetrated && TR.minDist >= TR.R + TR.pr - 0.08 && TR.maxFeet > 1.2 && TR.maxFeet < TR.H - 0.5, 'player cannot jump through a tree from the planter rim (min dist ' + (TR.minDist && TR.minDist.toFixed(2)) + ', peak ' + (TR.maxFeet && TR.maxFeet.toFixed(2)) + ')');
  ok(!TR.penetrated2 && TR.minDist2 >= TR.R + 0.2, 'player cannot jump through a tree from the ground (min dist ' + (TR.minDist2 && TR.minDist2.toFixed(2)) + ')');
  ok(TR.bad === 0, 'every small tree blocks its trunk (unblocked=' + TR.bad + ')');
  ok(!TR.startBlocked && TR.path0 && TR.path1 && TR.spawnBad === 0, 'start, spawns and nav paths still work after tree collision');
  ok(!TR.rimBlocked && Math.abs(TR.rimG - 0.9) < 0.05, 'planter rim is still landable');
  ok(TR.ringBlk === 0, 'floor-level ring just outside every planter is clear (' + TR.ringBlk + '/' + TR.ringN + ' blocked)');
  ok(TR.nPicks >= 6 && TR.floors && TR.floors.length === 3 && TR.loopFail && TR.loopFail.length === 0, 'player can walk a full loop around planters on every floor (' + (TR.loops && TR.loops.length) + ' loops, floors ' + (TR.floors && TR.floors.join('/') ) + (TR.loopFail && TR.loopFail.length ? ', fail ' + JSON.stringify(TR.loopFail) : '') + ')');
  // ---- 11. intro still lands on the full mix ----
  await p.evaluate(() => { __game.quitToTitle(); __game.startIntro(); const g = __game; g.manual = true; while (g.INTRO.on && !g.INTRO.music) g.step(1 / 60, true); for (let i = 0; i < 30; i++) g.step(1 / 60, true); });
  ok(await p.evaluate(() => __game.state === 'intro' && __game.INTRO.music && __game.A.wantTrack === 1 && __game.A.cur && __game.A.cur.i === 1 && __game.A.cur.tr === __game.TRACKS[1]), 'intro title slam still drops into the level-1 Future Club mix');
  await p.evaluate(() => { __game.finishIntro(false); __game.manual = false; });
  ok(!/robert|kandle/i.test(await p.evaluate(() => document.documentElement.outerHTML)), 'no "Robert"/"Kandle" in the page');
  console.log('console errors:', errs.length, errs.slice(0, 5)); ok(errs.length === 0, 'no console errors (v17 suite)'); console.log(`RESULT ${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
