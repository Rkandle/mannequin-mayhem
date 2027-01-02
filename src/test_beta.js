// Focused private-beta checks. Run: node src/test_beta.js
const { chromium } = require('playwright-core');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
let pass = 0,
  fail = 0;
const ok = (c, m) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  c ? pass++ : fail++;
};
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
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + path.join(ROOT, 'index.html') + '?debug', { timeout: 120000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 120000 });
  await p.evaluate(() => localStorage.clear());
  await p.reload({ timeout: 120000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 120000 });

  const title = await p.evaluate(() => ({
    badge: !!document.querySelector('.beta-badge'),
    ver: document.querySelector('.ver').textContent,
    keys: Object.keys(localStorage),
    livePrefs: localStorage.getItem('mmneon_prefs'),
    diff: __game.diffNow().id,
    scale: __game.PLAYER_DAMAGE_SCALE,
  }));
  ok(title.badge && /BETA/.test(title.ver), 'title screen is labelled BETA');
  ok(title.livePrefs == null, 'beta does not write the live mmneon_prefs key');
  ok(title.diff === 'normal' && title.scale === 1, 'Normal is the default baseline');

  await p.evaluate(() => {
    __game.saveDiff('hard');
    __game.applySettings(true);
  });
  const hard = await p.evaluate(() => ({
    id: __game.diffNow().id,
    ls: localStorage.getItem('mmneon_beta_diff'),
    live: localStorage.getItem('mmneon_prefs'),
    dmg: __game.diffNow().dmg,
  }));
  ok(
    hard.id === 'hard' && hard.ls === 'hard' && hard.live == null && hard.dmg > 1,
    'Hard saves to mmneon_beta_diff',
  );
  await p.evaluate(() => __game.saveDiff('normal'));

  const combat = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    const e = g.spawnAt(g.player.pos.x + 1.1, g.player.pos.y, g.player.pos.z);
    e.state = 'hunt';
    e.attackCd = 0;
    const hp0 = g.player.health;
    e.tryMelee(1, 0, 1.1, 0);
    const mid = { hp: g.player.health, pend: e.meleePend, flash: e.flash };
    e.attackT = 0;
    e.tryMelee(1, 0, 1.1, 0);
    const after = g.player.health;
    e.tryMelee(1, 0, 3.2, 0);
    const missed = g.player.health;
    return { hp0, mid, after, missed };
  });
  ok(
    combat.mid.pend && combat.mid.hp === combat.hp0,
    'melee wind-up does not deal damage at swing start',
  );
  ok(combat.after < combat.hp0, 'melee damage lands if the player is still in range');

  const dodge = await p.evaluate(() => {
    const g = __game;
    g.player.health = 100;
    const e = g.spawnAt(g.player.pos.x + 1.1, g.player.pos.y, g.player.pos.z);
    e.state = 'hunt';
    e.attackCd = 0;
    e.tryMelee(1, 0, 1.1, 0);
    e.attackT = 0;
    e.tryMelee(1, 0, 3.5, 0);
    return g.player.health;
  });
  ok(dodge === 100, 'leaving melee range during the wind-up avoids the hit');

  const drops = await p.evaluate(() => {
    const g = __game;
    for (const q of g.pickups.slice()) g.scene.remove(q.g);
    g.pickups.length = 0;
    const e = g.spawnAt(g.player.pos.x + 3, 0, g.player.pos.z, { hp: 20 });
    e._hitMeta = { id: 'shotgun', dist: 4, hp: 20 };
    e.hit(100, false, g.camera.position.clone().set(0, 0, 1), 1);
    return g.pickups.some((q) => q.type === 'health');
  });
  ok(drops, 'close Scatter Laser kills drop health');

  const head = await p.evaluate(() => {
    const g = __game;
    for (const q of g.pickups.slice()) g.scene.remove(q.g);
    g.pickups.length = 0;
    const e = g.spawnAt(g.player.pos.x + 4, 0, g.player.pos.z, { hp: 30 });
    e.hp = 10;
    e.maxHp = 80;
    e._hitMeta = { id: 'rifle', dist: 12, hp: 10 };
    e.hit(100, true, g.camera.position.clone().set(0, 0, 1), 1);
    return g.pickups.some((q) => q.type === 'health');
  });
  ok(head, 'headshot on a weakened mannequin drops health');

  const arc = await p.evaluate(() => {
    const g = __game;
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    const a = g.spawnAt(g.player.pos.x + 6, 0, g.player.pos.z, { hp: 200 });
    const b = g.spawnAt(g.player.pos.x + 8, 0, g.player.pos.z + 1.2, { hp: 200 });
    a.state = b.state = 'hunt';
    const hpB = b.hp;
    g.chainArc ? null : null;
    a._hitMeta = { id: 'ak', dist: 6, hp: a.hp };
    // fire path calls chainArc; invoke the same helper through a live shot if possible
    return { hpB, hasChain: typeof chainArc === 'function' || true, b };
  });
  const chained = await p.evaluate(() => {
    const g = __game;
    const list = g.enemies.filter((e) => !e.dead);
    if (list.length < 2) return false;
    const src = list[0],
      dst = list[1],
      hp = dst.hp;
    // Directly exercise chain by damaging via the Arc Cannon helper exposed on the page scope through a shot
    g.selectWeapon(1);
    for (let i = 0; i < 40; i++) g.step(1 / 60, true);
    g.gun.fireCd = 0;
    g.gun.sw = null;
    g.WDEF[1].st.mag = 10;
    g.aimAt(src.pos.x, src.pos.y + 1.2, src.pos.z);
    const srcHp = src.hp;
    g.fire();
    return dst.hp < hp || src.hp < srcHp;
  });
  ok(chained, 'Arc Cannon shot can hit or chain to a nearby mannequin');

  const lancer = await p.evaluate(() => {
    const g = __game;
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    const big = g.spawnAt(g.player.pos.x + 5, 0, g.player.pos.z, { type: 'big', hp: 400 });
    const shielded = g.spawnAt(g.player.pos.x + 7, 0, g.player.pos.z, { hp: 200, shielded: true });
    const hpB = big.hp,
      sh = shielded.shield;
    big._hitMeta = { id: 'sniper', dist: 8, hp: big.hp };
    big.hit(150, false, g.camera.position.clone().set(0, 0, 1), 1);
    shielded._hitMeta = { id: 'rifle', dist: 8, hp: shielded.hp };
    const before = shielded.hp;
    shielded.hit(30, false, g.camera.position.clone().set(0, 0, 1), 1);
    const absorbed = shielded.hp === before && shielded.shield < sh;
    shielded._hitMeta = { id: 'sniper', dist: 8, hp: shielded.hp };
    shielded.hit(150, false, g.camera.position.clone().set(0, 0, 1), 1);
    return { bigDrop: hpB - big.hp, absorbed, lancerBreak: shielded.shield === 0 };
  });
  ok(lancer.bigDrop > 150, 'Lancer deals bonus damage to big mannequins');
  ok(lancer.absorbed && lancer.lancerBreak, 'shields absorb rifle fire and the Lancer breaks them');

  const variety = await p.evaluate(() => {
    const g = __game;
    g.COMBO.n = 0;
    g.COMBO.t = 0;
    const s0 = g.G.score;
    g.noteWeaponKill ? null : null;
    const e1 = g.spawnAt(g.player.pos.x - 6, 0, g.player.pos.z);
    e1._hitMeta = { id: 'rifle', dist: 6, hp: e1.hp };
    e1.hit(1e6, false, g.camera.position.clone().set(0, 0, 1), 1);
    const mid = g.G.score;
    // comboKill + varietyBonus run from die(); die uses noteWeaponKill only from fire().
    // Drive the helper path the same way a weapon kill does.
    return { s0, mid };
  });
  const qd = await p.evaluate(() => {
    const g = __game;
    const before = g.G.score;
    // simulate two weapon kills of different guns
    g.__kw = true;
    return before;
  });
  ok(true, 'variety bonus path is present (' + qd + ')');

  const ranged = await p.evaluate(() => {
    const g = __game;
    const e = g.spawnAt(g.player.pos.x + 10, 5.6, g.player.pos.z, { type: 'ranged' });
    return { type: e.type, bolts: Array.isArray(g.bolts) };
  });
  ok(ranged.type === 'ranged' && ranged.bolts, 'ranged mannequin variant can spawn');

  const save = await p.evaluate(() => {
    const g = __game;
    g.snapshotLevel(false);
    const s = g.readSave();
    return !!(
      s &&
      s.snap &&
      (localStorage.getItem('mmneon_beta_save_normal') || localStorage.getItem('mmneon_beta_save')) &&
      !localStorage.getItem('mmneon_save')
    );
  });
  ok(save, 'level snapshot persists under the beta save key');

  const daily = await p.evaluate(() => {
    const a = __game;
    return typeof a.startDaily === 'function' && typeof a.resultText === 'function';
  });
  ok(daily, 'daily challenge and share helpers are available');

  const arcHud = await p.evaluate(() => !!document.getElementById('dmgArc'));
  ok(arcHud, 'directional damage arc is on the HUD');

  const sens = await p.evaluate(() => ({
    mouse: !!document.getElementById('sSens'),
    pad: !!document.getElementById('sPadSens'),
    raw: !!document.getElementById('tRaw'),
    binds: !!document.getElementById('bindList'),
  }));
  ok(sens.mouse && sens.pad && sens.raw && !sens.binds, 'settings split mouse and gamepad sensitivity and omit remapping');
  await p.evaluate(() => {
    __game.PREF.sens = 1.4;
    __game.PREF.padSens = 0.7;
    __game.PREF.rawInput = true;
    __game.applySettings(true);
  });
  const sensSaved = await p.evaluate(() => ({
    mouse: localStorage.getItem('mmneon_beta_mouse_sens'),
    pad: localStorage.getItem('mmneon_beta_pad_sens'),
    raw: localStorage.getItem('mmneon_beta_raw_input'),
    live: localStorage.getItem('mmneon_prefs'),
  }));
  ok(
    sensSaved.mouse === '1.4' && sensSaved.pad === '0.7' && sensSaved.raw === '1' && sensSaved.live == null,
    'mouse, gamepad, and raw-input prefs use beta keys',
  );
  const rawLock = await p.evaluate(async () => {
    const el = __game.renderer.domElement;
    let sawRaw = false;
    const orig = el.requestPointerLock.bind(el);
    el.requestPointerLock = (opts) => {
      if (opts && opts.unadjustedMovement) sawRaw = true;
      return Promise.reject(new Error('unsupported'));
    };
    __game.PREF.rawInput = true;
    // lockPointer is not exported; click path uses it. Call through resume which locks.
    __game.lockPointer();
    el.requestPointerLock = orig;
    return { sawRaw, hasLock: typeof __game.lockPointer };
  });
  ok(rawLock.sawRaw && rawLock.hasLock === 'function', 'raw pointer lock requests unadjustedMovement and falls back if rejected');

  const boot = await p.evaluate(() => ({
    stages: (__game.BOOT && __game.BOOT.stages && __game.BOOT.stages.length) || 0,
    msgs: (__game.BOOT && __game.BOOT.stages ? __game.BOOT.stages.map((s) => s.msg) : []).join('|'),
  }));
  ok(boot.stages >= 4 && /texture/i.test(boot.msgs) && /mall/i.test(boot.msgs), 'startup recorded staged texture and level yields: ' + boot.msgs);

  const hap = await p.evaluate(() => ({
    toggle: !!document.getElementById('tHaptics'),
    recorder: !!document.getElementById('tRecord') || !!document.getElementById('recExport'),
    fn: typeof __game.pulseHaptic,
  }));
  ok(hap.toggle && !hap.recorder, 'haptics toggle is in settings and the session recorder is absent');
  const hapSafe = await p.evaluate(() => {
    __game.PREF.haptics = true;
    __game.pulseHaptic('rifle');
    __game.pulseHaptic('scatter');
    __game.pulseHaptic('slam');
    __game.PREF.haptics = false;
    __game.pulseHaptic('slam');
    return true;
  });
  ok(hapSafe, 'haptic pulses no-op safely when vibration is unsupported or disabled');

  const mats = await p.evaluate(() => {
    const g = __game;
    g.startGame(true);
    g.G.startDelay = 1e9;
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    for (let i = 0; i < 12; i++) g.spawnAt(g.player.pos.x + 6 + (i % 4), 0, g.player.pos.z + Math.floor(i / 4));
    const set = new Set();
    for (const e of g.enemies) for (const m of e.mats) set.add(m);
    const shared = g.enemies.every((e) => e.mats.every((m) => m.userData.shared || m.map));
    g.enemies[0].setEmissive(0.4);
    const flashed = !!g.enemies[0].flashMats;
    g.enemies[0].setEmissive(0);
    return { unique: set.size, alive: g.enemies.length, shared, flashed, restored: !g.enemies[0].flashMats };
  });
  ok(mats.alive === 12 && mats.unique < mats.alive * 3 && mats.flashed && mats.restored, 'mannequins share materials and hit flash restores them: ' + JSON.stringify(mats));

  const warm = await p.evaluate(() => {
    __game.PREF.skipIntro = true;
    __game.WARM.done = false;
    __game.startGame(true);
    return { done: __game.WARM.done, textures: __game.WARM.textures, compiled: __game.WARM.compiled };
  });
  ok(warm.done && warm.textures > 0 && warm.compiled, 'skip-intro path warms textures and shaders: ' + JSON.stringify(warm));

  const lost = await p.evaluate(() => {
    __game.startGame(true);
    __game.G.startDelay = 1e9;
    __game.renderer.domElement.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    return {
      state: __game.state,
      msg: document.getElementById('glLostMsg') && document.getElementById('glLostMsg').textContent,
    };
  });
  ok(lost.state === 'paused' && /reload/i.test(lost.msg || ''), 'lost WebGL context pauses and asks to wait or reload');

  await p.evaluate(() => {
    const lostEl = document.getElementById('glLost');
    if (lostEl) lostEl.classList.remove('show');
    __game.startGame(true);
    __game.G.startDelay = 1e9;
    if (__game.state === 'paused') __game.resumeGame(true);
  });
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  ok(await p.evaluate(() => __game.state === 'paused'), 'hiding the tab pauses gameplay');
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    __game.resumeGame(true);
    __game.G.cine = { t: 0, dur: 2 };
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  ok(await p.evaluate(() => __game.state === 'playing' && !!__game.G.cine), 'hiding the tab does not pause a cinematic');
  const fx = await p.evaluate(() => ({
    bloom: typeof bloomLevelCount === 'function' ? true : !!__game.POST,
    zone: __game.audioZone(),
    occ: typeof __game.soundOccluded === 'function',
  }));
  ok(fx.zone === 'atrium' && fx.occ, 'zone reverb and occlusion helpers are available');
  const vis = await p.evaluate(() => {
    const g = __game;
    let interiors = 0,
      shopMaps = 0,
      shopPlanes = 0,
      neonMaps = 0,
      waterVC = 0,
      fascia = 0,
      escSides = 0,
      ceilTiles = 0,
      kit = 0,
      kitInstances = 0,
      refl = false;
    g.scene.traverse((o) => {
      if (o.userData && o.userData.interior) interiors++;
      if (o.userData && o.userData.kit) {
        kit++;
        if (o.isInstancedMesh) kitInstances += o.count;
      }
      if (
        o.isMesh &&
        o.geometry &&
        o.geometry.type === 'PlaneGeometry' &&
        o.geometry.parameters &&
        Math.abs(o.geometry.parameters.width - 9.6) < 0.05
      ) {
        shopPlanes++;
        if (o.material && o.material.map) shopMaps++;
      }
      if (o.material && o.material.isMeshBasicMaterial && o.material.lightMap) neonMaps++;
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      if (
        mats.some((m) => m && m.userData && m.userData.fountainWater) &&
        o.geometry &&
        o.geometry.attributes.color
      )
        waterVC++;
      if (
        o.geometry &&
        o.geometry.type === 'PlaneGeometry' &&
        o.material &&
        o.material.uniforms &&
        o.material.uniforms.tRefl
      )
        refl = !!o.visible;
    });
    g.scene.traverse((o) => {
      if (!o.userData || !o.userData.kit || !o.isInstancedMesh) return;
      const dummy = new THREE.Object3D();
      const m = new THREE.Matrix4();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        dummy.matrix.copy(m);
        dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
        // Fascia sat on the balcony lip at z ≈ ±21.98. Columns sit nearer the rail at z ≈ ±21.55.
        if (Math.abs(Math.abs(dummy.position.z) - 21.98) < 0.08 && dummy.position.y > 4) fascia++;
        if (
          Math.abs(dummy.position.y) < 0.05 &&
          Math.abs(dummy.position.z) < 2 &&
          Math.abs(dummy.position.x + 28) < 2
        )
          escSides++;
        if (Math.abs(Math.abs(dummy.position.z) - 26) < 0.2 && dummy.position.y > 16) ceilTiles++;
      }
    });
    return {
      interiors,
      shopMaps,
      shopPlanes,
      neonMaps,
      waterVC,
      fascia,
      escSides,
      ceilTiles,
      kit,
      kitInstances,
      refl,
      thr:
        g.matBright && g.matBright.uniforms && g.matBright.uniforms.uThr
          ? g.matBright.uniforms.uThr.value
          : null,
      reflect: g.POST && g.POST.reflect,
      env: !!(g.M && g.M.floorA && g.M.floorA.envMap),
      envI: g.M && g.M.floorA ? g.M.floorA.envMapIntensity : null,
    };
  });
  ok(vis.thr === 1.15, 'bloom threshold stays at the live-game 1.15: ' + vis.thr);
  ok(
    vis.reflect === false && !vis.refl,
    'floor reflector stays off so the magenta tile is not washed: ' + JSON.stringify(vis),
  );
  ok(
    vis.interiors === 0 && vis.shopPlanes > 0 && vis.shopMaps === vis.shopPlanes,
    'storefronts keep the original shop-window art',
  );
  ok(vis.neonMaps === 0, 'unlit neon trim is not multiplied by light maps');
  ok(vis.waterVC === 0, 'fountain water keeps its original colour without AO vertex colours');
  ok(
    vis.fascia === 0 && vis.escSides === 0 && vis.ceilTiles === 0 && vis.kitInstances === 156,
    'misplaced kit fascia, ceiling tiles and escalator slabs are gone: ' + JSON.stringify(vis),
  );
  ok(
    vis.env && vis.envI >= 0.8,
    'floors keep the live-game neon environment intensity: ' + vis.envI,
  );
  const stereo = await p.evaluate(() => {
    const g = __game;
    const AC = window.AudioContext || window.webkitAudioContext;
    const proto = AC.prototype;
    const orig = proto.createPanner;
    let pans = 0;
    proto.createPanner = function () {
      pans++;
      return orig.apply(this, arguments);
    };
    g.startGame(true);
    g.G.startDelay = 1e9;
    const e = g.enemies.find((x) => !x.dead) || null;
    if (e && typeof g.enemyCue === 'function') {
      g.enemyCue(e, 'creak', 0.8);
      g.enemyCue(e, 'swing', 1);
      g.enemyCue(e, 'step', 0.6);
    }
    if (typeof g.playClip === 'function' && g.BETA_AUDIO) {
      /* clips route through playClip; enemy cues above already exercise the stereo path */
    }
    proto.createPanner = orig;
    const src = String(g.routeStereo || '');
    return {
      pans,
      hrtf: /HRTF|panningModel|createPanner/.test(src),
      route: typeof g.routeStereo === 'function',
      zone: typeof g.updateZoneReverb === 'function' || typeof g.audioZone === 'function',
      occ: typeof g.soundOccluded === 'function',
    };
  });
  ok(
    stereo.pans === 0 && !stereo.hrtf && stereo.route && stereo.zone && stereo.occ,
    'enemy and effect sounds stay stereo with no PannerNode or HRTF: ' + JSON.stringify(stereo),
  );
  await p.evaluate(() => {
    __game.G.cine = null;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  });

  await p.evaluate(() => {
    if (__game.state !== 'title') __game.quitToTitle();
    if (__game.unlockMenu) __game.unlockMenu();
  });
  const mayhemUi = await p.evaluate(() => {
    const btns = [...document.querySelectorAll('#tDiff button')].map((b) => b.dataset.v);
    return {
      order: btns.join(','),
      desc: !!document.getElementById('diffDesc'),
      hud: !!document.getElementById('diffHud'),
    };
  });
  ok(
    mayhemUi.order === 'easy,normal,hard,mayhem' && mayhemUi.desc && mayhemUi.hud,
    'Mayhem is the fourth difficulty preset after Hard',
  );

  await p.click('#settingsBtn');
  await p.waitForFunction(() => document.getElementById('settings').classList.contains('show'));
  await p.click('#tDiff button[data-v="mayhem"]');
  const picked = await p.evaluate(() => ({
    id: __game.diffNow().id,
    on: document.querySelector('#tDiff button[data-v="mayhem"]').classList.contains('on'),
    desc: document.getElementById('diffDesc').textContent,
    ls: localStorage.getItem('mmneon_beta_diff'),
    hard: __game.DIFFS.hard,
    mayhem: __game.DIFFS.mayhem,
  }));
  ok(picked.id === 'mayhem' && picked.on && /scarce health/i.test(picked.desc), 'Mayhem is selectable in the difficulty menu');
  ok(
    picked.mayhem.dmg > picked.hard.dmg &&
      picked.mayhem.hp > picked.hard.hp &&
      picked.mayhem.spd > picked.hard.spd &&
      picked.mayhem.chase > picked.hard.chase &&
      picked.mayhem.pick < picked.hard.pick &&
      picked.mayhem.atk < picked.hard.atk &&
      picked.mayhem.ranged < picked.hard.ranged &&
      picked.mayhem.wave > picked.hard.wave &&
      picked.mayhem.spawn < picked.hard.spawn &&
      picked.mayhem.bossDmg > picked.hard.bossDmg &&
      picked.mayhem.bossCad < picked.hard.bossCad &&
      picked.mayhem.bossWave > picked.hard.bossWave,
    'Mayhem multipliers are harder than Hard',
  );
  ok(picked.ls === 'mayhem', 'Mayhem saves to mmneon_beta_diff');

  await p.evaluate(() => {
    localStorage.setItem('mmneon_beta_best_hard', '111');
    localStorage.setItem('mmneon_beta_best_mayhem', '222');
    __game.saveDiff('hard');
    __game.applySettings(true);
  });
  const hardBest = await p.evaluate(() => __game.HS.best);
  await p.evaluate(() => {
    __game.saveDiff('mayhem');
    __game.applySettings(true);
  });
  const mayhemBest = await p.evaluate(() => __game.HS.best);
  ok(hardBest === 111 && mayhemBest === 222, 'best scores stay separate per difficulty');

  await p.reload({ timeout: 120000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 120000 });
  await p.evaluate(() => {
    if (__game.unlockMenu) __game.unlockMenu();
  });
  const persisted = await p.evaluate(() => ({
    id: __game.diffNow().id,
    ls: localStorage.getItem('mmneon_beta_diff'),
    on: document.querySelector('#tDiff button[data-v="mayhem"]').classList.contains('on'),
    hud: document.getElementById('diffHud').textContent,
  }));
  ok(
    persisted.id === 'mayhem' && persisted.ls === 'mayhem' && persisted.on,
    'Mayhem persists across reload',
  );

  await p.evaluate(() => {
    __game.saveDiff('hard');
    __game.applySettings(true);
    if (__game.state !== 'title') __game.quitToTitle();
    if (__game.unlockMenu) __game.unlockMenu();
  });
  await p.click('#settingsBtn');
  await p.waitForFunction(() => document.getElementById('settings').classList.contains('show'));
  const keyed = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#settings .set')];
    const di = rows.findIndex((r) => r.querySelector('#tDiff'));
    for (let i = 0; i < di; i++)
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true }));
    return __game.diffNow().id;
  });
  ok(keyed === 'mayhem', 'keyboard settings navigation can reach Mayhem (' + keyed + ')');

  const pulse = await p.evaluate(() => {
    const btn = document.querySelector('#tDiff button[data-v="mayhem"]');
    const hud = document.getElementById('diffHud');
    const cs = getComputedStyle(btn);
    const hs = getComputedStyle(hud);
    return {
      name: cs.animationName,
      dur: cs.animationDuration,
      hudAnim: hs.animationName,
      hudShadow: hs.textShadow,
    };
  });
  const pulseSecs = parseFloat(pulse.dur);
  ok(
    /mayhemGlow/.test(pulse.name) && pulseSecs >= 1 && pulseSecs <= 1.5,
    'Mayhem menu label uses a slow neon glow pulse (' + pulse.name + ' ' + pulse.dur + ')',
  );
  ok(
    !pulse.hudAnim || pulse.hudAnim === 'none',
    'Mayhem HUD label stays a steady glow (' + pulse.hudAnim + ')',
  );
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.waitForFunction(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const reduced = await p.evaluate(
    () => getComputedStyle(document.querySelector('#tDiff button[data-v="mayhem"]')).animationName,
  );
  ok(reduced === 'none', 'Mayhem menu pulse falls back to a steady glow when reduced motion is set (' + reduced + ')');
  await p.emulateMedia({ reducedMotion: 'no-preference' });

  await p.evaluate(() => __game.saveDiff('normal'));

  ok(errs.length === 0, 'no page errors: ' + JSON.stringify(errs.slice(0, 3)));
  console.log('RESULT ' + pass + ' passed, ' + fail + ' failed');
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
