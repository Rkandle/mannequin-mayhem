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
  p.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  await p.goto('file://' + path.join(ROOT, 'index.html') + '?debug', { timeout: 120000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 120000 });
  const T = await p.evaluate(() => {
    const t = ($) => document.getElementById($).textContent;
    const meta = document.querySelector('meta[name="author"]');
    return {
      title: t('title'),
      over: t('over'),
      hud: t('hud'),
      dmg: getComputedStyle(document.getElementById('dmg')).backgroundImage,
      loadingDone: document.getElementById('loading').classList.contains('done'),
      page: document.documentElement.outerHTML,
      docTitle: document.title,
      author: meta ? meta.content : '',
    };
  });
  await p.evaluate(() => {
    __game.manual = true;
    window.__noAutoQ = true;
  });
  const R = await p.evaluate(() => {
    const g = __game,
      out = {};
    const T = (k, v) => (out[k] = v);
    g.startGame(true);
    g.G.startDelay = 1e9;
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    for (let i = 0; i < 20; i++) g.step(1 / 60, true);
    const clearEnemies = () => {
      for (const e of g.enemies.slice()) g.scene.remove(e.root);
      g.enemies.length = 0;
    };
    const key = (code, shift) =>
      dispatchEvent(new KeyboardEvent('keydown', { code, shiftKey: !!shift }));
    const run = (n) => {
      for (let i = 0; i < n; i++) g.step(1 / 60, true);
    };
    // ---- weapon switching ----
    const sw = [];
    for (let i = 1; i <= 6; i++) {
      key('Digit' + i);
      run(40);
      sw.push(g.gun.idx);
    }
    T('digits', sw.join(','));
    key('KeyQ');
    run(40);
    T('q', g.gun.idx);
    key('KeyQ', true);
    run(40);
    T('shiftq', g.gun.idx);
    dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
    run(40);
    T('wheelDown', g.gun.idx);
    dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));
    run(40);
    T('wheelUp', g.gun.idx);
    T(
      'wdef',
      g.WDEF.map((w) => w.short + ':' + w.mag + '/' + w.st.res),
    );
    // ---- ammo pickup refill ----
    for (const w of g.WDEF) w.st.res = 0;
    g.pickups.length = 0;
    // use internal spawn through step of waves is complex; emulate via hooks
    // ---- long range hitscan ----
    const rows = [];
    function lane(D, y0, zRange, xRange) {
      // find a clear horizontal lane at eye height
      for (let z = zRange[0]; z <= zRange[1]; z += 1)
        for (let x = xRange[0]; x <= xRange[1]; x += 2) {
          const a = [x, y0 + 1.62, z],
            bb = [x + D, y0 + 1.15, z],
            a2 = [x, y0 + 1.62, z + 0.12],
            b2 = [x + D, y0 + 1.15, z - 0.12];
          if (
            g.rayLevel(a, bb) < 0 &&
            g.rayLevel(bb, a) < 0 &&
            g.rayLevel(a2, b2) < 0 &&
            g.rayLevel(a, [x + D, y0 + 1.6, z]) < 0 &&
            !g.blocked(x, z, y0, y0 + 1.8, 0.6) &&
            !g.blocked(x + D, z, y0, y0 + 1.8, 0.8) &&
            (() => {
              for (let q = 0; q <= D; q += 0.5)
                if (g.blocked(x + q, z, y0 + 0.9, y0 + 1.7, 0.2)) return false;
              return true;
            })()
          )
            return [x, z];
        }
      return null;
    }
    function trial(wid, D, x0, z0, y0, y1, ads, n) {
      g.selectWeapon(wid);
      run(40);
      const w = g.WDEF[wid];
      let hits = 0,
        head = 0;
      for (let t = 0; t < n; t++) {
        clearEnemies();
        g.player.pos.set(x0, y0, z0);
        g.player.vel.set(0, 0, 0);
        const e = g.spawnAt(x0 + D, y1, z0);
        e.hp = e.maxHp = 1000;
        e.root.updateMatrixWorld(true);
        run(2);
        g.aimAt(x0 + D, y1 + 1.15, z0);
        w.st.mag = w.mag;
        g.gun.fireCd = 0;
        g.gun.sinceShot = 5;
        g.gun.bloom = 0;
        g.gun.recoil = 0;
        g.gun.ads = ads ? 1 : 0;
        g.gun.reloading = false;
        g.player.onGround = true;
        const hp0 = e.hp;
        g.fire();
        if (e.hp < hp0) hits++;
        run(60);
      }
      clearEnemies();
      return hits;
    }
    for (const D of [60, 80, 100, 140, 175]) {
      const ln = lane(D, 0, [-12, 12], [-104, 148 - D]);
      if (!ln) {
        rows.push({ D, lane: null });
        continue;
      }
      const r = {
        D,
        lane: ln,
        rifleHip: trial(0, D, ln[0], ln[1], 0, 0, false, 30),
        rifleAds: trial(0, D, ln[0], ln[1], 0, 0, true, 30),
        ak: trial(1, D, ln[0], ln[1], 0, 0, true, 30),
        sniper: trial(4, D, ln[0], ln[1], 0, 0, true, 30),
        pistol: trial(3, D, ln[0], ln[1], 0, 0, false, 5),
      };
      rows.push(r);
    }
    T('ground', rows);
    // upper level -> floor
    const up = [];
    const MZ = 5.6;
    for (let z = 24; z <= 28; z += 1)
      for (let x = -90; x <= 80; x += 3) {
        const a = [x, MZ + 1.7, z],
          bb = [x + 40, 1.1, z - 30];
        if (
          g.rayLevel(a, bb) < 0 &&
          g.rayLevel(bb, a) < 0 &&
          !g.blocked(x + 40, z - 30, 0, 1.8, 0.8)
        ) {
          up.push([x, z]);
          if (up.length > 3) break;
        }
      }
    T('upperLanes', up.length);
    if (up.length) {
      const [x, z] = up[0];
      const res = {};
      for (const [nm, wid, ads] of [
        ['rifle', 0, true],
        ['sniper', 4, true],
      ]) {
        g.selectWeapon(wid);
        run(40);
        const w = g.WDEF[wid];
        let hits = 0;
        for (let t = 0; t < 8; t++) {
          clearEnemies();
          g.player.pos.set(x, MZ, z);
          const e = g.spawnAt(x + 40, 0, z - 30);
          e.hp = e.maxHp = 1000;
          e.root.updateMatrixWorld(true);
          run(2);
          g.aimAt(x + 40, 1.1, z - 30);
          w.st.mag = w.mag;
          g.gun.fireCd = 0;
          g.gun.sinceShot = 5;
          g.gun.bloom = 0;
          g.gun.recoil = 0;
          g.gun.ads = 1;
          g.gun.reloading = false;
          const h0 = e.hp;
          g.fire();
          if (e.hp < h0) hits++;
          run(60);
        }
        res[nm] = hits;
      }
      res.at = [x, MZ, z];
      T('upper', res);
      clearEnemies();
    }
    // ---- sniper one-shot ----
    {
      g.selectWeapon(4);
      run(40);
      clearEnemies();
      const ln = lane(40, 0, [-12, 12], [-60, 60]),
        px = ln[0],
        pz = ln[1];
      const w = g.WDEF[4];
      const shoot = (ty) => {
        clearEnemies();
        g.player.pos.set(px, 0, pz);
        const e = g.spawnAt(px + 40, 0, pz);
        e.root.updateMatrixWorld(true);
        run(2);
        g.aimAt(px + 40, ty, pz);
        w.st.mag = 5;
        g.gun.fireCd = 0;
        g.gun.sinceShot = 5;
        g.gun.bloom = 0;
        g.gun.recoil = 0;
        g.gun.ads = 1;
        g.gun.reloading = false;
        g.fire();
        run(3);
        return e;
      };
      let e = shoot(1.72);
      T('sniperHead', Math.round(e.hp) + ' dead=' + e.dead);
      e = shoot(1.0);
      T('sniperBodyHp', Math.round(e.hp) + '/' + Math.round(e.maxHp) + ' dead=' + e.dead);
      clearEnemies();
    }
    // ---- grenade ----
    {
      g.selectWeapon(5);
      run(40);
      clearEnemies();
      const ln = lane(20, 0, [-12, 12], [-60, 60]);
      const px = ln[0],
        pz = ln[1];
      g.player.pos.set(px, 0, pz);
      g.player.vel.set(0, 0, 0);
      const grp = [];
      const D = 18;
      for (const [dx, dz] of [
        [0, 0],
        [1.5, 1],
        [-1.2, 1.4],
        [1.8, -1.2],
        [0, -2],
        [-1.5, -1],
      ]) {
        const e = g.spawnAt(px + D + dx, 0, pz + dz);
        grp.push(e);
      }
      const w = g.WDEF[5];
      w.st.mag = 1;
      w.st.res = 5;
      g.gun.fireCd = 0;
      g.gun.reloading = false;
      run(2);
      const tt = D / 28;
      g.aimAt(px + D, 0.4 + 0.5 * 13 * tt * tt, pz);
      g.fire();
      let t = 0;
      while (g.nades.length && t < 400) {
        g.step(1 / 60, true);
        t++;
      }
      run(10);
      T(
        'grenadeKilled',
        grp.filter((e) => e.dead).length +
          '/' +
          grp.length +
          ' flight=' +
          (t / 60).toFixed(2) +
          's',
      );
      T('grenadeHp', grp.map((e) => Math.round(e.hp)).join(','));
      clearEnemies();
    }
    // ---- spawn sanity (all three floors) ----
    {
      const sp = g.heavy();
      T('heavy', sp);
      let bad = 0,
        unreach = 0,
        up = [0, 0, 0],
        noFloor = 0;
      for (const s of g.SPAWNS) {
        if (g.blocked(s[0], s[2], s[1], s[1] + 1.8, 0.4)) bad++;
        const fl = s[1] < 1 ? 0 : s[1] < 8 ? 1 : 2;
        up[fl]++;
        if (Math.abs(g.groundAt(s[0], s[2], s[1], 0.3) - s[1]) > 0.2) noFloor++;
        const hub = [
          [-60, 0],
          [-100, 0],
          [-100, 0],
        ][fl];
        const pth = g.navPath(fl, s[0], s[2], hub[0], hub[1]),
          p2 = g.navPath(fl, s[0], s[2], fl ? 140 : 110, fl ? 0 : 0);
        if (!pth || !p2) unreach++;
      }
      T(
        'spawns',
        g.SPAWNS.length +
          ' total, floors ' +
          up.join('/') +
          ', blockedInSolid=' +
          bad +
          ', unreachableSameFloor=' +
          unreach +
          ', noFloor=' +
          noFloor,
      );
      T('display', g.DISPLAY.length);
      T('spawnFloors', up);
    }
    // ---- waves + routing ----
    {
      g.startGame(true);
      run(5);
      g.G.startDelay = 0.1;
      run(30);
      T('waveStarted', g.G.wave);
      T('enemiesAfterStart', g.enemies.length);
      g.player.health = 1000;
      g.player.pos.set(20, 0, 0);
      const x0 = g.enemies.map((e) => e.pos.x);
      for (let i = 0; i < 60 * 40; i++) {
        g.player.health = 100;
        g.step(1 / 60, true);
      }
      T('enemyXsBefore', x0.slice(0, 8).map(Math.round).join(','));
      T(
        'enemyXsAfter',
        g.enemies
          .slice(0, 8)
          .map((e) => Math.round(e.pos.x))
          .join(','),
      );
      T(
        'nearPlayer',
        g.enemies.filter((e) => Math.hypot(e.pos.x - 20, e.pos.z) < 16 && Math.abs(e.pos.y) < 1)
          .length +
          '/' +
          g.enemies.length,
      );
      T(
        'enemyDump',
        g.enemies.map((e) =>
          [e.state, Math.round(e.pos.x), Math.round(e.pos.y), Math.round(e.pos.z), e.type].join(
            ' ',
          ),
        ),
      );
    }
    {
      const gs = g.SPAWNS.filter((s) => s[1] < 1),
        f1 = g.SPAWNS.filter((s) => s[1] > 4 && s[1] < 8),
        f2 = g.SPAWNS.filter((s) => s[1] > 9),
        east = gs.reduce((a, b) => (b[0] > a[0] ? b : a)),
        west = gs.reduce((a, b) => (b[0] < a[0] ? b : a)),
        hall = gs.find((s) => Math.abs(s[2]) > 17 && s[0] > -30 && s[0] < 30) || gs[3];
      const f1n = f1.find((s) => s[2] > 0 && s[0] > 40),
        f1s = f1.find((s) => s[2] < 0 && s[0] < -20),
        f2n = f2.find((s) => s[2] > 0 && s[0] < 0),
        f2s = f2.find((s) => s[2] < 0 && s[0] > 60);
      const cases = [
          [east, [-60, 0, 0]],
          [west, [100, 0, 0]],
          [hall, [-60, 0, 0]],
          [f1s, [-20, 0, 0]],
          [f2s, [40, 0, 0]],
          [gs[0], [-30, 11.2, 26]],
          [west, [120, 5.6, -26]],
          [f1n, [-50, 11.2, -26]],
          [f2n, [60, 5.6, 26]],
          [f2s, [-60, 0, 10]],
          [
            [120, 0, 0],
            [0, 11.2, 118],
          ],
          [
            [100, 5.6, -26],
            [-44, 5.6, -118],
          ],
          [
            [-90, 0, 0],
            [0, 0, 118],
          ],
          [
            [60, 11.2, -26],
            [-44, 0, -118],
          ],
          [
            [18, 5.6, 100],
            [-62, 11.2, -100],
          ],
        ],
        rr = [];
      for (const [s0, pl] of cases) {
        g.startGame(true);
        g.G.startDelay = 1e9;
        clearEnemies();
        run(3);
        g.player.pos.set(...pl);
        g.player.vel.set(0, 0, 0);
        const e = g.spawnAt(...s0);
        e.state = 'hunt';
        e.wakeTimer = 0;
        let t = 0,
          d = 1e9,
          reachD = s0[1] > 4 || pl[1] > 4 ? 2.5 : 4;
        for (; t < 60 * 180; t++) {
          g.player.health = 100;
          g.player.pos.set(...pl);
          g.step(1 / 60, true);
          d = Math.hypot(e.pos.x - pl[0], e.pos.z - pl[2]) + Math.abs(e.pos.y - pl[1]);
          if (d < reachD) break;
        }
        rr.push(
          JSON.stringify(s0) +
            '->' +
            JSON.stringify(pl) +
            ' ' +
            (d < reachD
              ? 'reached in ' + (t / 60).toFixed(1) + 's'
              : 'FAILED dist=' +
                d.toFixed(1) +
                ' at ' +
                [e.pos.x, e.pos.y, e.pos.z].map(Math.round)),
        );
      }
      T('routing', rr);
    }
    // ---- three-story mall: floors, stairs/escalators, railings, bridges ----
    {
      const M3 = {};
      const hold = (codes, on) => {
        for (const c of codes) g.keys[c] = on;
      };
      const face = (dx, dz) => {
        g.player.yaw = Math.atan2(-dx, -dz);
      };
      const stand = (x, y, z) => {
        clearEnemies();
        g.player.pos.set(x, y, z);
        g.player.vel.set(0, 0, 0);
        g.player.onGround = true;
        g.G.startDelay = 1e9;
        g.player.health = 100;
        run(2);
      };
      M3.floors = [0, 1, 2].map((i) => g.FLOORS[i]);
      M3.start = g.START;
      M3.wings = [g.WINGS.length, g.CONNS.length];
      M3.startBlocked = g.blocked(g.START[0], g.START[2], 0, 1.8, 0.4);
      const xs = g.solids.reduce(
          (a, s) => [Math.min(a[0], s.minX), Math.max(a[1], s.maxX)],
          [1e9, -1e9],
        ),
        zs = g.solids.reduce(
          (a, s) => [Math.min(a[0], s.minZ), Math.max(a[1], s.maxZ)],
          [1e9, -1e9],
        );
      M3.extent = [Math.round(xs[1] - xs[0]), Math.round(zs[1] - zs[0])];
      M3.stripFloors = [
        g.groundAt(0, 26, 6, 0.3),
        g.groundAt(0, 26, 12, 0.3),
        g.groundAt(0, 0, 0.1, 0.3),
        g.groundAt(0, 0, 8, 0.3),
      ];
      // every connector: walk up it, then walk back down it (heights, no sticking)
      M3.conn = [];
      for (const c of g.CONNS) {
        const up = { x: c.hi.x - c.lo.x, z: c.hi.z - c.lo.z };
        stand(c.lo.x, c.lo.y, c.lo.z);
        face(up.x, up.z);
        hold(['KeyW'], true);
        let t = 0;
        const yHi = c.hi.y;
        for (; t < 60 * 20; t++) {
          g.step(1 / 60, true);
          if (g.player.pos.y > yHi - 0.05 && Math.abs(g.player.pos.y - yHi) < 0.1) break;
        }
        const upT = t / 60,
          yUp = g.player.pos.y;
        hold(['KeyW'], false);
        stand(c.hi.x, c.hi.y, c.hi.z);
        face(-up.x, -up.z);
        hold(['KeyW'], true);
        t = 0;
        for (; t < 60 * 20; t++) {
          g.step(1 / 60, true);
          if (Math.abs(g.player.pos.y - c.lo.y) < 0.1) break;
        }
        hold(['KeyW'], false);
        M3.conn.push({
          id: c.id,
          kind: c.kind,
          up: +upT.toFixed(1),
          yUp: +yUp.toFixed(2),
          down: +(t / 60).toFixed(1),
          yDown: +g.player.pos.y.toFixed(2),
        });
      }
      // railings: run at every void edge of floors 1 and 2 (sprinting, jumping) - never fall, never leave the floor
      const edge = [];
      let fell = 0,
        tested = 0;
      const inGap = (x, F, sgn) => {
        const fi = F > 6 ? 2 : 1;
        return (
          g.CONNS.some(
            (c) =>
              (c.fa === fi || c.fb === fi) &&
              Math.sign(c.lo.z) === sgn &&
              x > c.zone[0] - 1.2 &&
              x < c.zone[1] + 1.2,
          ) || g.BRIDGES[fi].some((b) => x > b[0] - 1.2 && x < b[1] + 1.2)
        );
      };
      for (const F of [5.6, 11.2])
        for (const sgn of [1, -1])
          for (let x = -96; x <= 136; x += 3) {
            if (inGap(x, F, sgn)) continue;
            stand(x, F, sgn * 26.5);
            if (Math.abs(g.groundAt(x, sgn * 26.5, F, 0.3) - F) > 0.2) continue;
            face(0, -sgn);
            hold(['KeyW', 'ShiftLeft'], true);
            let minY = 1e9;
            for (let t = 0; t < 60 * 3; t++) {
              g.keys.Space = t % 20 === 5;
              g.step(1 / 60, true);
              minY = Math.min(minY, g.player.pos.y);
            }
            hold(['KeyW', 'ShiftLeft', 'Space'], false);
            tested++;
            if (minY < F - 0.6 || g.player.pos.y < F - 0.3) {
              fell++;
              edge.push([F, sgn, x, +minY.toFixed(2)]);
            }
          }
      for (const F of [5.6, 11.2])
        for (const [ex, dir] of [
          [-104, 1],
          [144, -1],
        ])
          for (const z of [-16, -6, 6, 16]) {
            stand(ex, F, z);
            face(-dir * -1 * 1 * -1, 0);
            g.player.yaw = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
            hold(['KeyW', 'ShiftLeft'], true);
            let minY = 1e9;
            for (let t = 0; t < 60 * 3; t++) {
              g.step(1 / 60, true);
              minY = Math.min(minY, g.player.pos.y);
            }
            hold(['KeyW', 'ShiftLeft'], false);
            tested++;
            if (minY < F - 0.6) {
              fell++;
              edge.push([F, 'end', ex, z]);
            }
          }
      // wing balconies: run at both void edges of each wing (floors 1/2), and at the cross rails at the wing mouth and end slab
      {
        const D = g.WING_DIM;
        for (const W of g.WINGS)
          for (const F of [5.6, 11.2]) {
            const fi = F > 6 ? 2 : 1,
              wc = g.CONNS.filter(
                (c) =>
                  (c.fa === fi || c.fb === fi) &&
                  Math.abs(c.lo.x - W.c) < D.WHW &&
                  Math.abs(c.lo.z) > D.WZ,
              );
            for (const sd of [-1, 1])
              for (let az = D.WZ + 4; az <= D.WZE - 3; az += 4) {
                const z = W.s * az,
                  ex = W.c + sd * D.WVH;
                if (
                  wc.some(
                    (c) =>
                      Math.abs(c.zone[0] - ex) < 6 &&
                      z > Math.min(c.zone[2], c.zone[3]) - 1.5 &&
                      z < Math.max(c.zone[2], c.zone[3]) + 1.5,
                  )
                )
                  continue;
                if (
                  wc.some((c) => {
                    const x0 = Math.min(c.zone[0], c.zone[1]),
                      x1 = Math.max(c.zone[0], c.zone[1]);
                    return (
                      Math.abs((x0 + x1) / 2 - ex) < 6 &&
                      Math.abs(z) > Math.min(Math.abs(c.lo.z), Math.abs(c.hi.z)) - 8 &&
                      Math.abs(z) < Math.max(Math.abs(c.lo.z), Math.abs(c.hi.z)) + 8
                    );
                  })
                )
                  continue;
                const sx = ex + sd * 2.5;
                stand(sx, F, z);
                if (Math.abs(g.groundAt(sx, z, F, 0.3) - F) > 0.2) continue;
                face(-sd, 0);
                hold(['KeyW', 'ShiftLeft'], true);
                let minY = 1e9;
                for (let t = 0; t < 60 * 3; t++) {
                  g.keys.Space = t % 20 === 5;
                  g.step(1 / 60, true);
                  minY = Math.min(minY, g.player.pos.y);
                }
                hold(['KeyW', 'ShiftLeft', 'Space'], false);
                tested++;
                if (minY < F - 0.6 || g.player.pos.y < F - 0.3) {
                  fell++;
                  edge.push([F, W.name, sx, z, +minY.toFixed(2)]);
                }
              }
            for (let x = W.c - D.WVH + 2; x <= W.c + D.WVH - 2; x += 4)
              for (const [az, dz] of [
                [D.WZE + 2.5, -1],
                [D.WZ - 4, 1],
              ]) {
                const z = W.s * az;
                stand(x, F, z);
                if (Math.abs(g.groundAt(x, z, F, 0.3) - F) > 0.2) continue;
                face(0, W.s * dz);
                hold(['KeyW', 'ShiftLeft'], true);
                let minY = 1e9;
                for (let t = 0; t < 60 * 3; t++) {
                  g.keys.Space = t % 20 === 5;
                  g.step(1 / 60, true);
                  minY = Math.min(minY, g.player.pos.y);
                }
                hold(['KeyW', 'ShiftLeft', 'Space'], false);
                tested++;
                M3.wingRuns = (M3.wingRuns || 0) + 1;
                if (minY < F - 0.6 || g.player.pos.y < F - 0.3) {
                  fell++;
                  edge.push([F, W.name, 'cross', x, z, +minY.toFixed(2)]);
                }
              }
          }
      }
      M3.railings = { tested, fell, edge: edge.slice(0, 6) };
      // bridges join the two strips on floors 1 and 2
      M3.bridges = [];
      for (const [F, bx] of [
        [5.6, -77],
        [5.6, 43],
        [11.2, 11],
        [11.2, 131],
      ]) {
        stand(bx, F, 26);
        face(0, -1);
        hold(['KeyW'], true);
        for (let t = 0; t < 60 * 14; t++) {
          g.step(1 / 60, true);
          if (g.player.pos.z < -24) break;
        }
        hold(['KeyW'], false);
        M3.bridges.push([F, bx, +g.player.pos.z.toFixed(1), +g.player.pos.y.toFixed(2)]);
      }
      // solid player-vs-mannequin collision also works on the upper floors
      {
        stand(10, 11.2, 26);
        face(1, 0);
        const em = g.spawnAt(18, 11.2, 26, { type: 'big' });
        em.hp = em.maxHp = 1e6;
        hold(['KeyW', 'ShiftLeft'], true);
        let minD = 1e9,
          maxDx = -1e9;
        for (let t = 0; t < 60 * 4; t++) {
          g.step(1 / 60, true);
          minD = Math.min(minD, Math.hypot(g.player.pos.x - em.pos.x, g.player.pos.z - em.pos.z));
          maxDx = Math.max(maxDx, g.player.pos.x - em.pos.x);
        }
        hold(['KeyW', 'ShiftLeft'], false);
        M3.upperCollision = {
          minD: +minD.toFixed(3),
          rr: +(g.player.r + em.r).toFixed(3),
          maxDx: +maxDx.toFixed(2),
          y: +g.player.pos.y.toFixed(2),
        };
        clearEnemies();
      }
      // level progression: every level has spawn points; level 4 spans floors 1 and 2
      M3.levels = [1, 2, 3, 4, 5].map((l) => {
        const z = g.LEVELS[l].zone;
        const pts = z ? g.SPAWNS.filter(z) : g.SPAWNS;
        return { l, n: pts.length, floors: [...new Set(pts.map((p) => p[1]))].sort().join('/') };
      });
      out.multi = M3;
      clearEnemies();
      hold(['KeyW', 'ShiftLeft', 'Space'], false);
    }
    // ---- GB-2: player vs mannequin collision ----
    {
      const C = {};
      const hold = (codes, on) => {
        for (const c of codes) g.keys[c] = on;
      };
      const reset = (x, z, yaw) => {
        clearEnemies();
        g.player.pos.set(x, 0, z);
        g.player.vel.set(0, 0, 0);
        g.player.yaw = yaw;
        g.player.onGround = true;
        g.G.startDelay = 1e9;
        g.player.health = 100;
        run(3);
      };
      const lane2 = (() => {
        for (let z = -10; z <= 10; z += 1)
          for (let x = -20; x <= 20; x += 2) {
            const a = [x, 1, z],
              bb = [x - 10, 1, z + 6];
            if (
              g.rayLevel(a, bb) < 0 &&
              g.rayLevel(bb, a) < 0 &&
              !g.blocked(x, z, 0, 1.8, 0.4) &&
              !g.blocked(x - 8, z, 0, 1.8, 0.6)
            )
              return [x, z];
          }
        return null;
      })();
      C.lane = lane2;
      const [lx, lz] = lane2 || [0, 0];
      // yaw = -PI/2 faces +x (forward = (-sin yaw, -cos yaw))
      for (const type of ['norm', 'fast', 'big']) {
        // (a) walking straight at a mannequin and (b) sprinting straight at one, holding the key for 4 s: never inside it, never beyond it
        for (const sprint of [false, true]) {
          reset(lx, lz, -Math.PI / 2);
          const e = g.spawnAt(lx + 4, 0, lz, { type });
          e.hp = e.maxHp = 1e6;
          const rr = g.player.r + e.r;
          let minD = 1e9,
            maxX = -1e9;
          hold(['KeyW'], true);
          hold(['ShiftLeft'], sprint);
          for (let i = 0; i < 240; i++) {
            g.step(1 / 60, true);
            const d = Math.hypot(g.player.pos.x - e.pos.x, g.player.pos.z - e.pos.z);
            minD = Math.min(minD, d);
            maxX = Math.max(maxX, g.player.pos.x - e.pos.x);
          }
          hold(['KeyW', 'ShiftLeft'], false);
          C[type + (sprint ? 'Sprint' : 'Walk')] = {
            minD: +minD.toFixed(3),
            rr: +rr.toFixed(3),
            maxDx: +maxX.toFixed(2),
            r: +e.r.toFixed(2),
          };
        }
        // (c) a huge frame time (0.05 = the in-game cap) at sprint speed must not tunnel either
        reset(lx, lz, -Math.PI / 2);
        const e2 = g.spawnAt(lx + 2, 0, lz, { type });
        e2.hp = e2.maxHp = 1e6;
        hold(['KeyW', 'ShiftLeft'], true);
        let minD2 = 1e9,
          crossed = false;
        for (let i = 0; i < 60; i++) {
          g.step(0.05, true);
          minD2 = Math.min(minD2, Math.hypot(g.player.pos.x - e2.pos.x, g.player.pos.z - e2.pos.z));
          if (g.player.pos.x > e2.pos.x) crossed = true;
        }
        hold(['KeyW', 'ShiftLeft'], false);
        C[type + 'BigDt'] = {
          minD: +minD2.toFixed(3),
          rr: +(g.player.r + e2.r).toFixed(3),
          crossed,
        };
      }
      // (d) slide: run at a mannequin at ~45 degrees; the player keeps moving along it (not stopped dead) and does not jitter
      reset(lx, lz, -Math.PI / 2 + 0.6);
      const es = g.spawnAt(lx + 3, 0, lz - 2.0, { type: 'norm' });
      es.hp = es.maxHp = 1e6;
      hold(['KeyW'], true);
      const tr = [];
      for (let i = 0; i < 180; i++) {
        g.step(1 / 60, true);
        tr.push([
          g.player.pos.x,
          g.player.pos.z,
          Math.hypot(g.player.pos.x - es.pos.x, g.player.pos.z - es.pos.z),
        ]);
      }
      hold(['KeyW'], false);
      let rev = 0,
        maxStep = 0;
      for (let i = 2; i < tr.length; i++) {
        const ax = tr[i - 1][0] - tr[i - 2][0],
          az = tr[i - 1][1] - tr[i - 2][1],
          bx = tr[i][0] - tr[i - 1][0],
          bz = tr[i][1] - tr[i - 1][1];
        if (ax * bx + az * bz < -1e-9) rev++;
        maxStep = Math.max(maxStep, Math.hypot(bx, bz));
      }
      const pathLen = tr.reduce(
        (a, c, i) => (i ? a + Math.hypot(c[0] - tr[i - 1][0], c[1] - tr[i - 1][1]) : 0),
        0,
      );
      C.slide = {
        minD: +Math.min(...tr.map((t) => t[2])).toFixed(3),
        rr: +(g.player.r + es.r).toFixed(3),
        reversals: rev,
        maxStep: +maxStep.toFixed(3),
        pathLen: +pathLen.toFixed(2),
        endX: +g.player.pos.x.toFixed(2),
        startX: lx,
      };
      // (e) pinned against a mannequin then strafing away: not stuck
      reset(lx, lz, -Math.PI / 2);
      const ep = g.spawnAt(lx + 2, 0, lz, { type: 'norm' });
      ep.hp = ep.maxHp = 1e6;
      hold(['KeyW'], true);
      run(120);
      hold(['KeyW'], false);
      const z0 = g.player.pos.z;
      hold(['KeyA'], true);
      run(60);
      hold(['KeyA'], false);
      C.unstick = { moved: +Math.abs(g.player.pos.z - z0).toFixed(2) };
      // (f) dead / shattered mannequins stop blocking
      reset(lx, lz, -Math.PI / 2);
      const ed = g.spawnAt(lx + 3, 0, lz, { type: 'norm' });
      ed.hp = ed.maxHp = 1;
      hold(['KeyW'], true);
      run(100);
      const dBefore = Math.hypot(g.player.pos.x - ed.pos.x, g.player.pos.z - ed.pos.z);
      ed.hit(999, false, { x: 1, y: 0, z: 0 }, 1);
      run(120);
      hold(['KeyW'], false);
      C.dead = {
        dead: !!ed.dead,
        inList: g.enemies.includes(ed),
        dBefore: +dBefore.toFixed(2),
        playerX: +g.player.pos.x.toFixed(2),
        edX: +ed.pos.x.toFixed(2),
      };
      // (g) heavy mannequin-vs-mannequin overlap is relaxed away
      clearEnemies();
      const m1 = g.spawnAt(lx + 6, 0, lz + 3, { type: 'norm' }),
        m2 = g.spawnAt(lx + 6.05, 0, lz + 3.02, { type: 'big' });
      m1.hp = m2.hp = 1e6;
      run(90);
      C.pair = {
        d: +Math.hypot(m1.pos.x - m2.pos.x, m1.pos.z - m2.pos.z).toFixed(2),
        min: +((m1.r + m2.r) * 0.85).toFixed(2),
      };
      out.collision = C;
      clearEnemies();
    }
    out.signAudit = g.auditSigns();
    return out;
  });
  console.log(JSON.stringify(R, null, 1));
  ok(R.digits === '0,1,2,3,4,5', 'number keys 1-6 select weapons 0..5 (' + R.digits + ')');
  // after Digit6 (weapon 5), Q steps to the next weapon and wraps to 0; Shift+Q steps back to 5
  ok(R.q === 0, 'Q next wraps 5 -> 0: ' + R.q);
  ok(R.shiftq === 5, 'Shift+Q previous wraps 0 -> 5: ' + R.shiftq);
  ok(
    R.wheelDown === 0 && R.wheelUp === 5,
    'wheel down = next (5 -> 0), wheel up = previous (0 -> 5): ' + R.wheelDown + '/' + R.wheelUp,
  );
  ok(R.ground.length === 5, 'long-range trials ran at all 5 distances: ' + R.ground.length);
  for (const r of R.ground) {
    if (!r.lane) {
      ok(false, 'no clear lane for ' + r.D);
      continue;
    }
    ok(r.rifleAds >= 24, `rifle ADS @${r.D}: ${r.rifleAds}/30`);
    ok(r.rifleHip >= 14, `rifle hip first-shot @${r.D}: ${r.rifleHip}/30`);
    ok(r.ak >= 18, `AK ADS @${r.D}: ${r.ak}/30`);
    ok(r.sniper === 30, `sniper scoped @${r.D}: ${r.sniper}/30`);
  }
  ok(
    R.upperLanes > 0 && R.upper && R.upper.rifle >= 7 && R.upper.sniper >= 7,
    'upper level->floor rifle/sniper: ' + JSON.stringify(R.upper),
  );
  ok(/dead=true/.test(R.sniperHead), 'sniper one-shot headshot: ' + R.sniperHead);
  ok(/dead=true/.test(R.sniperBodyHp), 'sniper body kill early waves ' + R.sniperBodyHp);
  const gk = +R.grenadeKilled.split('/')[0];
  ok(gk >= 6, 'grenade kills group: ' + R.grenadeKilled);
  ok(R.routing.length === 15, 'all 15 routing cases ran: ' + R.routing.length);
  for (const r of R.routing) ok(/reached/.test(r), 'routing ' + r);
  ok(
    /blockedInSolid=0, unreachableSameFloor=0, noFloor=0/.test(R.spawns),
    'spawn points: ' + R.spawns,
  );
  ok(R.waveStarted === 1 && R.enemiesAfterStart > 0, 'wave 1 spawns enemies');
  ok(parseInt(R.nearPlayer) >= 1, 'enemies route to player across map: ' + R.nearPlayer);

  // ---------- NEON EDITION checks ----------
  const N = await p.evaluate(() => {
    const g = __game,
      out = {};
    out.names = g.WDEF.map((w) => w.name);
    out.colors = g.WDEF.map((w) => w.color);
    out.glow = g.WDEF.map((w) => {
      let n = 0;
      w.vm.g.traverse((o) => {
        if (o.isMesh && o.material && o.material.userData && o.material.userData.glow) n++;
      });
      return n;
    });
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 0.05;
    for (let i = 0; i < 30; i++) g.step(1 / 60, true);
    const e = g.spawnAt(g.player.pos.x + 0, 0, g.player.pos.z - 6);
    const k = {};
    let rough = 1;
    e.root.traverse((o) => {
      const kd = o.userData && o.userData.kind;
      if (kd) k[kd] = (k[kd] || 0) + 1;
      if (o.isMesh && o.userData.part === 'torso' && o.material.roughness != null)
        rough = Math.min(rough, o.material.roughness);
    });
    e.root.traverse((o) => {
      if (
        o.isMesh &&
        o.material &&
        o.material.roughness != null &&
        !(o.userData && o.userData.kind)
      )
        rough = Math.min(rough, o.material.roughness);
    });
    out.kinds = k;
    out.rough = rough;
    out.hasHead = e.root.getObjectByProperty
      ? !!(function f(o) {
          if (o.userData && o.userData.part === 'head') return true;
          return o.children.some(f);
        })(e.root)
      : false;
    const before = Array.from(g.shards.life).filter((x) => x > 0).length;
    e.hit(1e4, false, { x: 0, y: 0, z: -1 }, 1);
    g.step(1 / 60, true);
    out.confetti = Array.from(g.shards.life).filter((x) => x > 0).length - before;
    g.selectWeapon(0);
    for (let i = 0; i < 40; i++) g.step(1 / 60, true);
    g.fire();
    out.tracers = g.tracers.filter((t) => t.life > 0).length;
    g.applyQuality(2);
    out.q2 = [g.POST.quality, g.POST.on, g.POST.bloom];
    g.applyQuality(0);
    out.q0 = [g.POST.quality, g.POST.on, g.POST.bloom];
    out.tracks = g.TRACKS.map((t) => ({
      name: t.name,
      bpm: t.bpm,
      key: t.keyName || t.key,
      lead: t.lead,
    }));
    out.lv = [1, 2, 3, 4, 5, 6, 9, 10, 30].map(g.levelOf);
    out.levels = g.LEVELS.filter(Boolean).map((l) => l.name);
    g.startWave(3);
    out.trackAfterWave3 = g.A.cur ? g.A.cur.i : (g.A.wantTrack ?? null);
    out.hasCtx = !!g.A.ctx;
    g.SFX.shot && g.SFX.shot('rifle');
    g.SFX.breakApart && g.SFX.breakApart({ x: 0, y: 1, z: 0 });
    return out;
  });
  console.log(JSON.stringify(N));
  ok(
    !N.names.some((n) =>
      /M4|AK|MP5|GLOCK|BARRETT|REMINGTON|M79|BERETTA|SPAS|AWP|M1911|SHOTGUN|SNIPER/i.test(n),
    ),
    'no real-gun or goofy names: ' + N.names.join(', '),
  );
  ok(
    JSON.stringify(N.names) ===
      JSON.stringify([
        'PHOTON RIFLE',
        'ARC CANNON',
        'SCATTER LASER',
        'ION SIDEARM',
        'LANCER BEAM RIFLE',
        'PLASMA MORTAR',
      ]),
    'sci-fi weapon names 1-6: ' + N.names.join(' / '),
  );
  ok(new Set(N.colors).size === 6, 'six distinct neon palettes');
  ok(
    N.glow.every((n) => n >= 2),
    'every blaster has neon glow meshes: ' + N.glow.join(','),
  );
  ok((N.kinds.joint || 0) >= 10, 'mannequin ball joints: ' + N.kinds.joint);
  ok((N.kinds.stand || 0) >= 2, 'mannequin stand/rod parts: ' + N.kinds.stand);
  ok((N.kinds.seam || 0) >= 2, 'mannequin seams: ' + N.kinds.seam);
  ok(!N.kinds.wig, 'no wigs (faceless egg heads)');
  ok(N.rough < 0.3, 'glossy fiberglass roughness ' + N.rough);
  ok(N.hasHead, 'head hit volume present');
  ok(N.confetti > 30, 'downed mannequin spawns shards: ' + N.confetti);
  ok(N.tracers >= 1, 'firing spawns neon tracers: ' + N.tracers);
  ok(
    JSON.stringify(N.q2) === '[2,false,false]' && N.q0[1] === true && N.q0[2] === true,
    'quality low/high reversible ' + JSON.stringify([N.q2, N.q0]),
  );
  {
    const L6 = N.tracks.slice(0, 6);
    ok(
      L6.length === 6 &&
        new Set(L6.map((t) => t.bpm)).size === 6 &&
        new Set(L6.map((t) => t.key)).size === 6,
      '6 level tracks w/ distinct BPM & key',
    );
    ok(
      L6.every((t) => t.bpm >= 110 && t.bpm <= 150),
      'level track tempos 110-150 BPM',
    );
  }
  ok(
    N.tracks.length === 8 &&
      N.tracks[6].lead === 'dist' &&
      !N.tracks.slice(0, 6).some((t) => t.key === N.tracks[6].key),
    'separate boss track (index 6) + v15 menu track (index 7): ' + JSON.stringify(N.tracks[6]),
  );
  ok(JSON.stringify(N.lv) === '[1,1,2,2,3,3,5,5,5]', 'levelOf mapping ' + JSON.stringify(N.lv));
  ok(
    N.hasCtx && N.trackAfterWave3 === 2,
    'wave 3 => level 2 track (' + N.trackAfterWave3 + ', ctx=' + N.hasCtx + ')',
  );
  const words =
    /\b(kill|kills|killed|blood|gore|dead|death|die|murder|corpse|gun|guns|confetti|disco|glitter|pop|pops|toy|toys|blaster|blasters|party)\b/i;
  ok(!words.test(T.title), 'title has no violent words');
  ok(!words.test(T.over), 'results screen has no violent words');
  ok(!words.test(T.hud), 'HUD has no violent words');
  ok(
    !/Robert\s*Kandle/i.test(T.title + T.over + T.hud + T.page + T.docTitle + T.author) &&
      !T.author,
    'no "Robert Kandle" in the title screen, victory screen, HUD, meta or page',
  );
  ok(/63,\s*240,\s*255/.test(T.dmg), 'hurt overlay is cyan, not red');
  ok(T.loadingDone, 'loading screen hands off');
  {
    const M3 = R.multi;
    console.log('multi-floor', JSON.stringify(M3));
    ok(JSON.stringify(M3.floors) === '[0,5.6,11.2]', 'three floors at y 0 / 5.6 / 11.2');
    ok(!M3.startBlocked, 'player start is clear');
    ok(
      M3.extent[0] >= 260 && M3.extent[1] >= 250,
      'mall footprint (spine + wings) >= 260 x 250 m: ' + M3.extent,
    );
    ok(
      M3.wings[0] === 2 && M3.wings[1] >= 12 && M3.wingRuns > 10,
      'two wings, ' +
        M3.wings[1] +
        ' escalator/stair flights, ' +
        M3.wingRuns +
        ' wing cross-rail runs',
    );
    ok(
      Math.abs(M3.stripFloors[0] - 5.6) < 0.01 &&
        Math.abs(M3.stripFloors[1] - 11.2) < 0.01 &&
        M3.stripFloors[2] === 0 &&
        M3.stripFloors[3] === 0,
      'balcony strips are floors 1 and 2, the atrium void is open: ' + M3.stripFloors,
    );
    ok(
      M3.conn.length >= 8,
      'escalators + stairs connect all floors: ' + M3.conn.length + ' flights',
    );
    for (const c of M3.conn) {
      ok(
        Math.abs(c.yUp - (c.id.endsWith('01') ? 5.6 : 11.2)) < 0.12 && c.up < 15,
        `walk UP ${c.id} (${c.kind}) to the next floor in ${c.up}s (y ${c.yUp})`,
      );
      ok(
        Math.abs(c.yDown - (c.id.endsWith('01') ? 0 : 5.6)) < 0.12 && c.down < 15,
        `walk DOWN ${c.id} in ${c.down}s (y ${c.yDown})`,
      );
    }
    ok(
      M3.railings.fell === 0 && M3.railings.tested > 60,
      `railings: ${M3.railings.tested} sprint+jump runs at every balcony/void edge, ${M3.railings.fell} falls ` +
        JSON.stringify(M3.railings.edge),
    );
    {
      const S = R.signAudit;
      console.log(
        'signAudit',
        JSON.stringify({
          signs: S.signs,
          menus: S.menus,
          hits: S.hits.length,
          rails: S.rails,
          slabs: S.slabs,
          sample: S.hits.slice(0, 6),
        }),
      );
      ok(S.signs >= 20, 'tagged signs: ' + S.signs);
      ok(S.menus >= 24, 'tagged food-stall menus: ' + S.menus);
      ok(
        S.hits.length === 0,
        'no sign or menu overlaps a railing, glass, ceiling or slab: ' +
          JSON.stringify(S.hits.slice(0, 8)),
      );
    }
    for (const b of M3.bridges)
      ok(
        b[2] < -23 && Math.abs(b[3] - b[0]) < 0.1,
        'bridge crossing floor ' + b[0] + ' x=' + b[1] + ' -> z ' + b[2],
      );
    ok(
      M3.upperCollision.minD >= M3.upperCollision.rr - 0.02 &&
        M3.upperCollision.maxDx < 0 &&
        Math.abs(M3.upperCollision.y - 11.2) < 0.05,
      'mannequin collision works on floor 2: ' + JSON.stringify(M3.upperCollision),
    );
    for (const l of M3.levels)
      ok(l.n >= 10, `level ${l.l} has ${l.n} spawn points on floors ${l.floors}`);
    ok(
      /5.6/.test(M3.levels[3].floors) && /11.2/.test(M3.levels[3].floors),
      'level 4 uses floors 1 and 2: ' + M3.levels[3].floors,
    );
    ok(
      R.spawnFloors.every((n) => n >= 40),
      'spawn points on every floor: ' + R.spawnFloors,
    );
  }
  {
    const C = R.collision;
    console.log('collision', JSON.stringify(C));
    ok(!!C.lane, 'collision test lane found');
    for (const t of ['norm', 'fast', 'big']) {
      for (const m of ['Walk', 'Sprint']) {
        const c = C[t + m];
        ok(
          c.minD >= c.rr - 0.02,
          `player cannot enter a ${t} mannequin (${m.toLowerCase()}): min dist ${c.minD} >= ${c.rr}`,
        );
        ok(
          c.maxDx < 0,
          `player cannot pass through a ${t} mannequin (${m.toLowerCase()}): max dx ${c.maxDx} < 0`,
        );
      }
      ok(
        C[t + 'BigDt'].minD >= C[t + 'BigDt'].rr - 0.02 && !C[t + 'BigDt'].crossed,
        `no tunnelling through a ${t} mannequin at 50 ms frames: ${JSON.stringify(C[t + 'BigDt'])}`,
      );
    }
    ok(C.slide.minD >= C.slide.rr - 0.02, 'sliding: stays outside the mannequin ' + C.slide.minD);
    ok(
      C.slide.pathLen > 3,
      'sliding: keeps moving along it, not stopped dead (path ' + C.slide.pathLen + ' m)',
    );
    ok(
      C.slide.reversals === 0 && C.slide.maxStep < 0.2,
      `sliding: no jitter (reversals ${C.slide.reversals}, max step ${C.slide.maxStep})`,
    );
    ok(C.unstick.moved > 1.5, 'pinned player can strafe away (moved ' + C.unstick.moved + ' m)');
    ok(
      C.dead.dead && !C.dead.inList && C.dead.playerX > C.dead.edX,
      'shattered mannequin stops blocking: ' + JSON.stringify(C.dead),
    );
    ok(
      C.pair.d >= C.pair.min - 0.05,
      'mannequins do not heavily overlap each other: ' + JSON.stringify(C.pair),
    );
  }

  // ---------- FINAL BOSS: the Colossus ----------

  // ---- full fight with a simple bot: real weapons/ammo/aim (ADS at exposed weak points), dodges blades, jumps shockwaves, grabs health; no god mode ----
  // DETERMINISM: this used to flake (~50%: the bot wins but lands at 6/8 weak points or 285-340 s) because every run drew from an
  // unseeded Math.random whose state also depended on how many title/particle frames had rendered before the fight. Now the fight runs
  // in a dedicated fresh page with Math.random seeded from page load, requestAnimationFrame callbacks named `frame` dropped, performance.now frozen
  // until the game is ready, and G.time reset to 0, so a given seed always plays out identically. The pass thresholds are unchanged
  // (won, lowest health > 0, >= 7/8 weak points shattered, < 300 s). The bot is still noisy across seeds (observed 4 of 6 seeds pass), so the
  // original "up to 3 attempts" is kept, but the attempts use fixed seeds 220, 221, 222 and are therefore reproducible.
  const BOT_SEEDS = [220, 221, 222];
  async function runBotFight() {
    const pf = await b.newPage({ viewport: { width: 640, height: 360 } });
    pf.on('pageerror', (e) => errs.push('PAGEERROR(fight) ' + e.message));
    await pf.addInitScript((seed) => {
      const mul = (a) => () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      Math.random = mul(seed);
      const ra = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => (cb && cb.name === 'frame' ? 0 : ra(cb));
      const rn = performance.now.bind(performance);
      window.__frozen = 1000;
      performance.now = () => (window.__frozen != null ? window.__frozen : rn());
    }, BOT_SEEDS[0]);
    await pf.goto('file://' + path.join(ROOT, 'index.html') + '?debug', { timeout: 120000 });
    await pf.waitForFunction(() => window.__game && __game.ready, null, { timeout: 120000 });
    await pf.evaluate(() => {
      window.__frozen = null;
      __game.manual = true;
      window.__noAutoQ = true;
    });
    let fight = null;
    const tried = [];
    for (let attempt = 0; attempt < BOT_SEEDS.length; attempt++) {
      fight = await pf.evaluate(
        ([seed, attempt]) => {
          const g = __game,
            out = {};
          const run = (n) => {
            for (let i = 0; i < n; i++) g.step(1 / 60, true);
          };
          const mul = (a) => () => {
            a = (a + 0x6d2b79f5) >>> 0;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
          };
          g.G.time = 0;
          Math.random = mul(seed);
          const fresh = () => {
            g.startGame(true);
            g.G.startDelay = 1e9;
            run(2);
          };
          fresh();
          // The boss fight no longer refills ammo: the player arrives with whatever was carried through Levels 1-5.
          // A player who cleared those levels has picked up energy cells along the way, so stock the reserves to
          // full capacity here to model that realistic pre-boss ammo (magazines start full, as on a fresh start).
          for (const w of g.WDEF) {
            w.st.res = w.resMax;
            w.st.mag = w.mag;
          }
          g.startBoss();
          const bb = g.boss;
          run(60 * 7.4);
          const P = g.player,
            spots = { 1: [86, 0, -17], 2: [92, 5.6, 23.5], 3: [100, 11.2, 23.5] };
          let curPh = 0,
            t = 0,
            minHp = 100;
          const order = [1, 0, 4, 3, 2];
          g.selectWeapon(1);
          for (; t < 60 * 360 && !g.G.won && g.state === 'playing'; t++) {
            if (bb.ph !== curPh && bb.state === 'fight') {
              curPh = bb.ph;
              P.pos.set(...spots[curPh]);
              P.vel.set(0, 0, 0);
            }
            if (P.health < 80) {
              const hp = g.pickups.find((q) => q.type === 'health');
              if (hp) {
                P.pos.set(hp.g.position.x, hp.g.position.y, hp.g.position.z);
                P.vel.set(0, 0, 0);
              }
            }
            g.keys.KeyW = g.keys.ShiftLeft = g.keys.Space = false;
            const a = bb.act;
            let wantX = null;
            if (
              a &&
              a.k === 'blade' &&
              a.zone &&
              !a.fired &&
              P.pos.x > a.zone.x0 - 0.8 &&
              P.pos.x < a.zone.x1 + 0.8 &&
              Math.abs(P.pos.y - a.zone.y) < 2 &&
              P.pos.z > a.zone.z0 - 0.8 &&
              P.pos.z < a.zone.z1 + 0.8
            )
              wantX = P.pos.x < 100 ? a.zone.x1 + 1.5 : a.zone.x0 - 1.5;
            for (const R of g.bossFx.rings) {
              const d = Math.hypot(P.pos.x - R.c.x, P.pos.z - R.c.z);
              if (P.pos.y < 1 && d - R.r > 0.6 && d - R.r < 2.8 && P.onGround) g.keys.Space = true;
            }
            let tgt = null;
            const mins = g.enemies
              .filter((e) => !e.boss && !e.dead && e.pos.distanceTo(P.pos) < 28)
              .sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos));
            if (mins.length) {
              const e = mins[0];
              tgt = [e.pos.x, e.pos.y + 1.3, e.pos.z];
              if (e.pos.distanceTo(P.pos) < 3.2) {
                const dx = P.pos.x - e.pos.x,
                  dz = P.pos.z - e.pos.z,
                  L = Math.hypot(dx, dz) || 1;
                P.yaw = Math.atan2(-dx, -dz);
                g.keys.KeyW = true;
              }
            } else if (bb.state === 'fight') {
              const w = Object.values(bb.wp).find((w) => w.exposed && !w.broken);
              if (w) {
                const q = bb.wpWorld(w);
                tgt = [q.x, q.y, q.z];
              } else tgt = [bb.pos.x, bb.pos.y + bb.h * 0.55, bb.pos.z];
            }
            if (wantX != null) {
              P.yaw = wantX > P.pos.x ? -Math.PI / 2 : Math.PI / 2;
              P.pitch = 0;
              g.keys.KeyW = true;
              g.keys.ShiftLeft = true;
              g.setMouse(false);
            } else if (tgt) {
              g.aimAt(...tgt);
              g.setMouse(true, !mins.length);
            }
            const cd = Math.hypot(P.pos.x - g.CAR_X, P.pos.z);
            if (cd < g.CAR_R + 2.2 && P.pos.y < 1.2) {
              const ax = P.pos.x - g.CAR_X,
                az = P.pos.z || 0.01;
              P.yaw = Math.atan2(-ax, -az);
              g.keys.KeyW = true;
              g.keys.ShiftLeft = true;
            }
            const w = g.WDEF[g.gun.idx];
            if (w.st.mag + w.st.res === 0) {
              const nx = order.find((i) => g.WDEF[i].st.mag + g.WDEF[i].st.res > 0);
              if (nx != null) g.selectWeapon(nx);
            }
            g.step(1 / 60, true);
            minHp = Math.min(minHp, P.health);
          }
          out.fight = null;
          g.setMouse(false);
          return {
            won: !!g.G.won,
            secs: +(t / 60).toFixed(1),
            minHp: Math.round(minHp),
            state: g.state,
            broken: bb.stats.broken,
            stats: bb.stats,
            hitsTaken: g.G.bossHits || 0,
            shots: g.G.shots,
            attempt: attempt + 1,
            seed,
          };
        },
        [BOT_SEEDS[attempt], attempt],
      );
      tried.push(`${fight.seed}:${fight.won ? 'won' : 'lost'}/${fight.secs}s/${fight.broken}`);
      if (fight.won && fight.minHp > 0 && fight.broken >= 7 && fight.secs < 300) break;
    }
    fight.tried = tried.join(' ');
    await pf.close();
    return fight;
  }
  const B = await p.evaluate(() => {
    const g = __game,
      out = {};
    const run = (n) => {
      for (let i = 0; i < n; i++) g.step(1 / 60, true);
    };
    const fresh = () => {
      g.startGame(true);
      g.G.startDelay = 1e9;
      run(2);
    };
    // trigger: clearing the last wave of level 5 brings the boss
    fresh();
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    g.G.wave = g.FINAL_WAVE;
    g.G.level = 5;
    g.G.toSpawn = 0;
    g.G.startDelay = 0;
    run(60 * 7);
    const b0 = g.boss;
    out.trigger = {
      boss: !!g.G.boss,
      has: !!b0,
      state: b0 && b0.state,
      cine: !!g.G.cine,
      track: g.A.wantTrack,
      cineT: g.G.cine && +g.G.cine.t.toFixed(2),
    };
    run(60 * 4);
    out.trigger.card = document.getElementById('bossCard').classList.contains('show');
    out.trigger.headYaw = +b0.headYaw.toFixed(2);
    run(60 * 3);
    out.afterCine = {
      state: b0 && b0.state,
      cine: !!g.G.cine,
      hud: document.getElementById('bossHud').classList.contains('show'),
      ph: b0 && b0.ph,
    };
    const b = b0;
    out.spawn = {
      x: b.pos.x,
      y: b.pos.y,
      z: b.pos.z,
      h: +b.h.toFixed(2),
      r: +b.r.toFixed(2),
      wp: Object.keys(b.wp).sort().join(','),
      inEnemies: g.enemies.includes(b),
      hits: b.hits.length,
      inFoodCourt: b.pos.x > 44 && b.pos.x < 140 && Math.abs(b.pos.z) < 22,
      seams: b.parts.filter((m) => m.material === b.neon || m.material === b.neon2).length,
      exposed: Object.values(b.wp)
        .filter((w) => w.exposed)
        .map((w) => w.name)
        .join(','),
    };
    // damage model: exposed weak point > armoured body; unexposed weak points count as body
    b.cd = 1e9;
    const dir = { x: -1, y: 0, z: 0 };
    const hp0 = b.hp;
    b.hit(
      100,
      false,
      dir,
      1,
      b.hits.find((h) => h.userData.part === 'body'),
    );
    const dBody = hp0 - b.hp;
    const hp1 = b.hp;
    b.hit(100, false, dir, 1, b.wp.lKn.hit);
    const dWeak = hp1 - b.hp;
    const hp2 = b.hp;
    b.hit(100, false, dir, 1, b.wp.lSh.hit);
    const dHidden = hp2 - b.hp;
    const kn = b.wp.rKn;
    const hp3 = b.hp;
    b.hit(kn.hp + 1, false, dir, 1, kn.hit);
    out.damage = {
      dBody,
      dWeak,
      dHidden,
      kneeBroken: kn.broken,
      breakBonus: +(hp3 - b.hp - (kn.hp0 - 100 * 0 > 0 ? 0 : 0)).toFixed(0),
      crackMeshScale: +kn.mesh.scale.x.toFixed(2),
    };
    // phases
    b.damage(b.hp - b.maxHp * 0.65);
    out.ph2 = {
      ph: b.ph,
      exposed: Object.values(b.wp)
        .filter((w) => w.exposed)
        .map((w) => w.name)
        .sort()
        .join(','),
      p1Broken: b.wp.lKn.broken && b.wp.rKn.broken,
    };
    b.act = null;
    b.cd = 0;
    b.summonT = 0;
    g.player.pos.set(70, 0, -17);
    run(60 * 2.0);
    out.summon = {
      minions: g.enemies.filter((e) => !e.boss).length,
      awake: g.enemies.filter((e) => !e.boss && e.state === 'hunt').length,
    };
    for (const e of g.enemies.slice()) if (!e.boss) e.hit(1e6, false, dir, 1);
    b.damage(b.hp - b.maxHp * 0.3);
    out.ph3 = {
      ph: b.ph,
      exposed: Object.values(b.wp)
        .filter((w) => w.exposed)
        .map((w) => w.name)
        .sort()
        .join(','),
      p2Broken: ['lSh', 'rSh', 'lEl', 'rEl'].every((k) => b.wp[k].broken),
    };
    // collision: sprint into it from 4 sides, it stays solid (and does not get shoved)
    const col = [];
    b.cd = 1e9;
    b.act = null;
    b.hold = true;
    const bp = b.pos.clone(); // hold = stand its ground (the boss normally lumbers after you), so this checks the player can't shove it

    for (const [dx, dz] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      const sx = b.pos.x + dx * 9,
        sz = b.pos.z + dz * 7;
      g.player.pos.set(sx, 0, sz);
      g.player.vel.set(0, 0, 0);
      g.player.yaw = Math.atan2(dx, dz);
      g.player.health = 100;
      g.keys.KeyW = true;
      g.keys.ShiftLeft = true;
      let minD = 1e9;
      for (let i = 0; i < 60 * 3; i++) {
        g.step(1 / 60, true);
        g.player.health = 100;
        minD = Math.min(minD, Math.hypot(g.player.pos.x - b.pos.x, g.player.pos.z - b.pos.z));
      }
      g.keys.KeyW = false;
      g.keys.ShiftLeft = false;
      const crossed = dx
        ? Math.sign(g.player.pos.x - b.pos.x) !== Math.sign(sx - b.pos.x)
        : Math.sign(g.player.pos.z - b.pos.z) !== Math.sign(sz - b.pos.z);
      col.push({ minD: +minD.toFixed(3), crossed });
    }
    out.collision = {
      runs: col,
      rr: +(b.r + g.player.r).toFixed(3),
      moved: +b.pos.distanceTo(bp).toFixed(3),
    };
    b.hold = false;
    // telegraphed shockwave: standing still on the ground gets hit; jumping it does not; never before the telegraph ends
    const slamTest = (jump) => {
      b.state = 'fight';
      b.act = null;
      b.cd = 1e9;
      for (const r of g.bossFx.rings) g.scene.remove(r.g);
      g.bossFx.rings.length = 0;
      g.player.pos.set(b.pos.x - 16, 0, b.pos.z - 17.5);
      g.player.vel.set(0, 0, 0);
      g.player.health = 100;
      run(30);
      b.lastKinds = [];
      b.summonT = 99;
      b.choose();
      const tele = b.act.tele,
        kind = b.act.k;
      let t = 0,
        firstHit = -1;
      for (; t < 60 * 5; t++) {
        if (jump) {
          const R = g.bossFx.rings[0];
          if (R) {
            const d = Math.hypot(g.player.pos.x - R.c.x, g.player.pos.z - R.c.z);
            g.keys.Space = d - R.r < 2.6 && d - R.r > 0.5;
          }
        }
        g.step(1 / 60, true);
        if (firstHit < 0 && g.player.health < 100) firstHit = t / 60;
      }
      g.keys.Space = false;
      return { kind, tele: +tele.toFixed(2), firstHit: +firstHit.toFixed(2), hp: g.player.health };
    };
    b.ph = 1;
    out.slamStand = slamTest(false);
    out.slamJump = slamTest(true);
    // telegraphed sweep blade at a balcony: staying = hit, moving out of the red zone during the telegraph = safe
    const bladeTest = (move) => {
      b.act = null;
      b.cd = 1e9;
      g.player.pos.set(96, 5.6, 23.5);
      g.player.vel.set(0, 0, 0);
      g.player.health = 100;
      run(30);
      b.lastKinds = [];
      b.summonT = 99;
      b.choose();
      const a = b.act,
        z = a.zone;
      if (move) {
        g.player.yaw = -Math.PI / 2;
        g.keys.KeyW = true;
        g.keys.ShiftLeft = true;
      }
      let t = 0,
        firstHit = -1;
      for (; t < 60 * 3; t++) {
        g.step(1 / 60, true);
        if (g.player.pos.x > z.x1 + 2) {
          g.keys.KeyW = false;
          g.keys.ShiftLeft = false;
        }
        if (firstHit < 0 && g.player.health < 100) firstHit = t / 60;
      }
      g.keys.KeyW = false;
      g.keys.ShiftLeft = false;
      return {
        kind: a.k,
        tele: +a.tele.toFixed(2),
        zone: [z.x0, z.x1, z.z0, z.z1, z.y].map((v) => +v.toFixed(1)),
        firstHit: +firstHit.toFixed(2),
        hp: g.player.health,
        endX: +g.player.pos.x.toFixed(1),
      };
    };
    out.bladeStay = bladeTest(false);
    out.bladeMove = bladeTest(true);
    // defeat -> shatter into neon shards -> ending -> victory screen with the credit
    for (const e of g.enemies.slice()) if (!e.boss) e.hit(1e6, false, dir, 1);
    g.player.pos.set(70, 0, -17);
    g.player.health = 100;
    const sh0 = Array.from(g.shards.life).filter((x) => x > 0).length;
    b.damage(b.hp + 10);
    out.dying = { state: b.state, defeated: g.G.bossDefeated };
    run(60 * 2.6);
    out.shatter = {
      dead: b.dead,
      inEnemies: g.enemies.includes(b),
      shards: Array.from(g.shards.life).filter((x) => x > 0).length - sh0,
      debris: true,
      ending: !!g.G.ending,
    };
    run(60 * 8.5);
    out.victory = {
      state: g.state,
      won: g.G.won,
      title: document.getElementById('overTitle').textContent,
      credit: document.getElementById('overCredit').classList.contains('on')
        ? document.getElementById('overCredit').textContent
        : '',
      stats: document.getElementById('overStats').textContent,
    };
    // (the full bot fight runs afterwards in its own deterministic page; see runBotFight)
    out.fight = null;
    // boss vs carousel and other large food-court props
    fresh();
    g.startBoss();
    const bp2 = g.boss;
    run(60 * 8);
    bp2.state = 'fight';
    g.G.cine = null;
    bp2.act = null;
    bp2.cd = 1e9;
    const cx = g.CAR_X,
      cr = g.CAR_R,
      need = cr + bp2.r;
    bp2.pos.set(cx - 18, 0, 0);
    bp2.state = 'march';
    bp2.marchTo = [cx + 18, 0];
    bp2.marchSpd = 8;
    bp2.gait = 0;
    let minD = 1e9,
      inside = 0;
    for (let i = 0; i < 60 * 8; i++) {
      bp2.update(1 / 60);
      const d = Math.hypot(bp2.pos.x - cx, bp2.pos.z);
      minD = Math.min(minD, d);
      if (d < need - 0.05) inside++;
    }
    out.carWalk = {
      minD: +minD.toFixed(3),
      inside,
      end: [+bp2.pos.x.toFixed(2), +bp2.pos.z.toFixed(2)],
      need: +need.toFixed(3),
    };
    bp2.state = 'fight';
    bp2.act = null;
    bp2.cd = 1e9;
    bp2.pos.set(cx + 0.2, 0, 0.3);
    const okU = g.unstickBoss(bp2);
    out.carUnstick = {
      ok: !!okU,
      d: +Math.hypot(bp2.pos.x - cx, bp2.pos.z).toFixed(3),
      need: +need.toFixed(3),
    };
    bp2.pos.set(60, 0, 16);
    g.resolveBossMove(bp2, 60, 29);
    out.stall = {
      z: +bp2.pos.z.toFixed(3),
      hitAhead: !!g.bossPropHit(60, 29, bp2.r),
      stayedOut: bp2.pos.z < 24,
    };
    let aisleClear = true;
    for (let x = 58; x <= 84; x += 0.5) if (g.bossPropHit(x, 0, bp2.r)) aisleClear = false;
    out.aisle = { clear: aisleClear };
    return out;
  });
  B.fight = await runBotFight();
  console.log('boss', JSON.stringify(B));
  ok(
    B.trigger.boss &&
      B.trigger.has &&
      B.trigger.state === 'intro' &&
      B.trigger.cine &&
      B.trigger.track === 6,
    'clearing wave ' +
      10 +
      ' (end of level 5) starts the boss intro + boss track: ' +
      JSON.stringify(B.trigger),
  );
  ok(B.trigger.card, 'intro shows the boss name card');
  ok(
    B.afterCine.state === 'fight' && !B.afterCine.cine && B.afterCine.hud && B.afterCine.ph === 1,
    'intro (camera pans up, head turns) hands over to the fight with the boss health bar: ' +
      JSON.stringify(B.afterCine),
  );
  ok(
    B.spawn.inFoodCourt && B.spawn.y === 0 && B.spawn.inEnemies,
    'boss stands on the food court atrium floor: ' + [B.spawn.x, B.spawn.y, B.spawn.z],
  );
  ok(
    B.spawn.h >= 4.7 && B.spawn.h < 4.85 && B.spawn.h > 1.85 * 2,
    'boss is a 4.8 m giant (largest that clears ground-floor fascias, still much taller than a regular mannequin): ' +
      B.spawn.h +
      ' m',
  );
  ok(
    B.spawn.wp === 'core,head,lEl,lKn,lSh,rEl,rKn,rSh' && B.spawn.exposed === 'lKn,rKn',
    'weak points (knees exposed first): ' + B.spawn.wp,
  );
  ok(B.spawn.seams >= 14, 'glowing neon seams: ' + B.spawn.seams);
  ok(
    B.damage.dWeak === 100 && B.damage.dBody < 30 && B.damage.dHidden === B.damage.dBody,
    'damage: exposed weak point 100%, body ' + B.damage.dBody + '%, hidden weak point = body',
  );
  ok(
    B.damage.kneeBroken && B.damage.crackMeshScale < 1.0,
    'weak point cracks and shards off when depleted: ' + JSON.stringify(B.damage),
  );
  ok(
    B.ph2.ph === 2 && B.ph2.exposed === 'lEl,lSh,rEl,rSh' && B.ph2.p1Broken,
    'phase 2 at 66%: shoulders + elbows exposed, knees shattered',
  );
  ok(
    B.summon.minions >= 2 && B.summon.awake === B.summon.minions,
    'phase 2 summons a mannequin wave: ' + JSON.stringify(B.summon),
  );
  ok(
    B.ph3.ph === 3 && B.ph3.exposed === 'core,head' && B.ph3.p2Broken,
    'phase 3 at 33%: head + chest core exposed',
  );
  for (const r of B.collision.runs)
    ok(
      r.minD >= B.collision.rr - 0.03 && !r.crossed,
      `player cannot walk through the boss: min dist ${r.minD} >= ${B.collision.rr}`,
    );
  ok(B.collision.moved < 0.01, 'boss is not shoved by the player: moved ' + B.collision.moved);
  ok(
    B.slamStand.kind === 'slam' && B.slamStand.firstHit >= B.slamStand.tele && B.slamStand.hp < 100,
    'ground slam is telegraphed (' +
      B.slamStand.tele +
      ' s) then the shockwave hits a standing player at ' +
      B.slamStand.firstHit +
      ' s',
  );
  ok(
    B.slamJump.kind === 'slam' && B.slamJump.hp === 100,
    'jumping the shockwave avoids it: ' + JSON.stringify(B.slamJump),
  );
  ok(
    B.bladeStay.kind === 'blade' &&
      B.bladeStay.tele >= 1.2 &&
      B.bladeStay.firstHit >= B.bladeStay.tele &&
      B.bladeStay.hp < 100,
    'balcony sweep is telegraphed (' +
      B.bladeStay.tele +
      ' s, red zone ' +
      B.bladeStay.zone +
      ') and hits a player who stays',
  );
  ok(
    B.bladeMove.hp === 100,
    'running out of the red zone during the telegraph avoids the sweep: ' +
      JSON.stringify(B.bladeMove),
  );
  ok(
    B.dying.state === 'dying' &&
      B.dying.defeated &&
      B.shatter.dead &&
      !B.shatter.inEnemies &&
      B.shatter.shards > 60 &&
      B.shatter.ending,
    'defeat: the boss shatters into neon shards (no gore): ' + JSON.stringify(B.shatter),
  );
  ok(
    B.victory.state === 'over' &&
      B.victory.won &&
      B.victory.title === 'Mall Secured' &&
      /YOU SURVIVED THE NIGHT/i.test(B.victory.credit) &&
      !/Robert|Kandle/i.test(B.victory.credit),
    'ending sequence -> victory screen with "YOU SURVIVED THE NIGHT": ' + JSON.stringify(B.victory),
  );
  ok(
    B.fight.won && B.fight.minHp > 0 && B.fight.broken >= 7 && B.fight.secs < 300,
    `beatable + fair: a simple bot (no god mode, real ammo) wins in ${B.fight.secs}s, lowest health ${B.fight.minHp}, weak points shattered ${B.fight.broken}/8, hits taken ${B.fight.hitsTaken}, seeded attempts: ${B.fight.tried}`,
  );
  console.log(
    'bossProps',
    JSON.stringify({
      carWalk: B.carWalk,
      carUnstick: B.carUnstick,
      stall: B.stall,
      aisle: B.aisle,
    }),
  );
  ok(
    B.carWalk.minD >= B.carWalk.need - 0.05 && B.carWalk.inside === 0,
    'boss cannot walk through the carousel: ' + JSON.stringify(B.carWalk),
  );
  ok(
    B.carUnstick.ok && B.carUnstick.d >= B.carUnstick.need - 0.05,
    'boss overlapping the carousel is pushed out: ' + JSON.stringify(B.carUnstick),
  );
  ok(
    B.stall.hitAhead && B.stall.stayedOut,
    'boss cannot walk through a food-court stall: ' + JSON.stringify(B.stall),
  );
  ok(
    B.aisle.clear,
    'west food-court aisle is a clear path for the boss: ' + JSON.stringify(B.aisle),
  );
  // ================= v14: boss roams + lumbers (nav, collision, overpasses), grenade over-rail, auto-reload =================
  const V = await p.evaluate(() => {
    const g = __game,
      out = {};
    const run = (n) => {
      for (let i = 0; i < n; i++) g.step(1 / 60, true);
    };
    const wrap = (a) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
    const clearEnemies = () => {
      for (const e of g.enemies.slice()) g.scene.remove(e.root);
      g.enemies.length = 0;
    };
    const key = (code) => dispatchEvent(new KeyboardEvent('keydown', { code }));
    // ---------- boss navigation: overpasses are never in its graph ----------
    const onABridge = (x, y, z) => {
      for (const lv in g.BRIDGES)
        if (Math.abs(y - g.FLOORS[lv]) < 0.45) {
          for (const [x0, x1] of g.BRIDGES[lv])
            if (x >= x0 - 0.5 && x <= x1 + 0.5 && Math.abs(z) <= 22.6) return true;
        }
      return false;
    };
    const onBridge = []; // cells ON each bridge deck, on every floor: must be out of the boss graph
    for (const lv in g.BRIDGES)
      for (const [x0, x1] of g.BRIDGES[lv])
        for (let x = x0 + 1; x < x1; x += 2)
          for (let z = -18; z <= 18; z += 4) onBridge.push([x, z, +lv]);
    out.bridgeCells = onBridge.length;
    out.bridgeFree = onBridge.filter(([x, z, lv]) => g.isOverpassCell(x, z, lv) === false).length;
    out.bridgeFreeCells = [];
    for (const [x, z, lv] of onBridge) {
      const p = g.bossNavPath(lv, 114, 0, x, z);
      if (p && p.some((n) => onABridge(n.x, n.y, n.z) || g.isOverpassCell(n.x, n.z, lv)))
        out.bridgeFreeCells.push([lv, x, z]);
    }
    // sample many targets across the whole mall on all floors and check every node of every path
    let nPaths = 0,
      badNodes = 0,
      floorNodes = 0,
      lvNonNull = [0, 0, 0];
    const starts = [
      [114, 0],
      [60, 10],
      [74, -12],
    ];
    for (const [sx, sz] of starts)
      for (let x = -112; x <= 138; x += 10)
        for (let z = -122; z <= 122; z += 12)
          for (const lv of [0, 1, 2]) {
            const pa = g.bossNavPath(lv, sx, sz, x, z);
            if (!pa) continue;
            lvNonNull[lv]++;
            nPaths++;
            for (const n of pa) {
              if (onABridge(n.x, n.y, n.z) || g.isOverpassCell(n.x, n.z, lv)) badNodes++;
              if (Math.abs(n.y - g.FLOORS[lv]) > 0.01) floorNodes++;
            }
          }
    out.paths = { nPaths, badNodes, floorNodes, lvNonNull };
    // regular mannequins + the player can still use the overpasses
    const f1 = g.navPath(1, 43, -16, 43, 16);
    out.mannequinBridge = {
      len: f1 && f1.length,
      crosses: !!f1 && f1.some((n) => Math.abs(n.z) < 4 && n.x > 40 && n.x < 46),
    };
    out.playerOnBridge = +g.groundAt(43, 0, g.FLOORS[1] + 0.2, 0.35).toFixed(2);
    // ---------- representative points ----------
    const reach = (x, z, lv = 0) => {
      const pa = g.bossNavPath(lv, 114, 0, x, z);
      if (!pa) return 'none';
      const e = pa[pa.length - 1];
      return pa.reached && Math.hypot(e.x - x, e.z - z) < 3.5 ? 'ok' : 'partial';
    };
    out.reach = {};
    for (const [k, x, z] of [
      ['stageE', 122, 0],
      ['north stalls', 100, 14],
      ['south stalls', 100, -14],
      ['west aisle', 60, 0],
      ['west corner NW', 56, 16],
      ['west corner SW', 56, -16],
      ['east of carousel', 108, 6],
      ['near carousel S', 96, -8],
      ['near carousel N', 96, 8],
      ['west of carousel', 86, 0],
      ['mid court', 76, -8],
      ['under W bridge', 43, 0],
      ['spine', 0, 0],
      ['west wing', -60, 0],
      ['far west', -90, 0],
      ['north wing', 0, 70],
      ['north end', 0, 110],
      ['south wing', -44, -70],
      ['south end', -44, -110],
      ['under E approach', 130, 0],
      ['fountain', -20, 0],
    ])
      out.reach[k] = reach(x, z);
    out.reachOther = {};
    for (const [k, x, z, lv] of [
      ['floor 1 balcony', 60, 26, 1],
      ['floor 2', 60, 26, 2],
      ['floor-1 bridge W', -77, 0, 1],
      ['floor-1 bridge E', 43, 0, 1],
    ])
      out.reachOther[k] = reach(x, z, lv);
    out.scale = {
      S: g.BOSS.S,
      H: +g.BOSS_H.toFixed(3),
      R: +g.BOSS_R.toFixed(3),
      trailer: g.BOSS_TRAILER_S,
      mannequinH: 1.85,
    };
    out.headroom = { bossH: +g.BOSS_H.toFixed(2), fits: [0, 1, 2].map((l) => g.bossFitsLevel(l)) };
    // ---------- simulate: boss roams/chases, player out of reach ----------
    const solidHit = (x, z, r) => {
      // independent overlap check against the level solids (taller than a stair, lower than its head) + carousel
      if (Math.hypot(x - g.CAR_X, z) < g.CAR_R + r - 0.05) return 'carousel';
      for (const s of g.solids) {
        if (s.ramp || s.maxY <= 0.85 || s.minY >= g.BOSS_H - 0.2) continue;
        const cx = Math.max(s.minX, Math.min(x, s.maxX)),
          cz = Math.max(s.minZ, Math.min(z, s.maxZ));
        if (Math.hypot(x - cx, z - cz) < r - 0.03) return 'solid';
      }
      return null;
    };
    const sim = (label, px, py, pz, secs) => {
      g.startGame(true);
      g.G.startDelay = 1e9;
      clearEnemies();
      run(2);
      g.startBoss();
      const b = g.boss;
      run(60 * 9);
      b.cd = 1e9;
      b.act = null;
      b.hold = false;
      b.stats.steps = b.stats.steps || 0;
      g.player.pos.set(px, py, pz);
      g.player.vel.set(0, 0, 0);
      g.player.onGround = true;
      const start = b.pos.clone();
      let prev = b.pos.clone(),
        path = 0,
        idle = 0,
        longest = 0,
        over = 0,
        maxV = 0,
        minD = 1e9,
        maxAcc = 0,
        maxTurn = 0,
        bridge = 0,
        yDev = 0,
        pv = b.v,
        pf = b.facing,
        modes = new Set(),
        s0 = b.stats.steps,
        dmin = 1e9;
      for (let i = 0; i < 60 * secs; i++) {
        g.player.pos.set(px, py, pz);
        g.player.health = 100;
        g.player.vel.set(0, 0, 0);
        b.cd = 1e9;
        b.act = null;
        g.step(1 / 60, true);
        const d = Math.hypot(b.pos.x - prev.x, b.pos.z - prev.z);
        path += d;
        const spd = d * 60;
        maxV = Math.max(maxV, spd);
        if (spd < 0.3) {
          idle++;
          longest = Math.max(longest, idle / 60);
        } else idle = 0;
        prev.copy(b.pos);
        if (solidHit(b.pos.x, b.pos.z, g.BOSS_R)) over++;
        if (onABridge(b.pos.x, b.pos.y, b.pos.z)) bridge++;
        yDev = Math.max(yDev, Math.abs(b.pos.y));
        maxAcc = Math.max(maxAcc, (b.v - pv) * 60);
        pv = b.v;
        maxTurn = Math.max(maxTurn, Math.abs(wrap(b.facing - pf)) * 60);
        pf = b.facing;
        modes.add(b.nav.mode);
        minD = Math.min(minD, Math.hypot(b.pos.x - px, b.pos.z - pz));
      }
      return {
        label,
        state: b.state,
        disp: +b.pos.distanceTo(start).toFixed(1),
        path: +path.toFixed(1),
        longestIdle: +longest.toFixed(2),
        overlaps: over,
        onBridge: bridge,
        yDev: +yDev.toFixed(2),
        maxV: +maxV.toFixed(2),
        maxAcc: +maxAcc.toFixed(2),
        maxTurn: +maxTurn.toFixed(2),
        steps: b.stats.steps - s0,
        modes: [...modes].join('/'),
        minD: +minD.toFixed(1),
        end: [+b.pos.x.toFixed(1), +b.pos.z.toFixed(1)],
      };
    };
    out.simBalcony = sim('player on a floor-1 balcony (out of reach)', 60, 5.6, 26, 45);
    out.simWest = sim('player far away in the west wing', -60, 0, 0, 75);
    out.simNorth = sim('player in the north wing', 0, 0, 80, 70);
    out.simGround = sim('player on the court floor', 64, 0, 0, 45);
    out.simNear = sim('player beside the carousel', 100, 0, 12, 40);
    // ---------- footfall thud + camera shake scale with distance ----------
    g.startGame(true);
    g.G.startDelay = 1e9;
    clearEnemies();
    run(2);
    g.startBoss();
    const bb = g.boss;
    run(60 * 9);
    let stomps = [],
      realStomp = g.SFX.bossStomp;
    g.SFX.bossStomp = (...a) => {
      stomps.push(a[0]);
      return realStomp && realStomp.apply(g.SFX, a);
    };
    const shakeAt = (d) => {
      g.player.pos.set(bb.pos.x - d, 0, bb.pos.z);
      g.player.shake = 0;
      bb.footfall(1);
      return +g.player.shake.toFixed(3);
    };
    out.shake = { near: shakeAt(12), mid: shakeAt(35), far: shakeAt(80), stomps: stomps.length };
    g.SFX.bossStomp = realStomp;
    out.speedCap = { walk: g.BOSS_WALK, playerWalk: 5.0 };
    out.spawnClear = !g.bossBlockedAt(g.BOSS.X, g.BOSS.Z, g.BOSS_R);
    return out;
  });
  console.log('v14 boss', JSON.stringify(V));
  ok(
    V.bridgeCells > 20 && V.bridgeFreeCells.length === 0,
    `boss nav: no path ever touches an overpass (${V.bridgeCells} bridge-deck targets on every floor, paths through them: ${V.bridgeFreeCells.length})`,
  );
  ok(
    V.paths.nPaths > 400 && V.paths.badNodes === 0 && V.paths.floorNodes === 0,
    `boss nav: ${V.paths.nPaths} sampled paths across the whole mall, 0 nodes on an overpass (${V.paths.badNodes}), all on the floor they belong to`,
  );
  ok(
    V.mannequinBridge.crosses && V.playerOnBridge > 5.4,
    'overpasses stay walkable for regular mannequins and the player: ' +
      JSON.stringify([V.mannequinBridge, V.playerOnBridge]),
  );
  ok(
    V.scale.H > 4.7 &&
      V.scale.H < 4.85 &&
      V.scale.R > 0.7 &&
      V.scale.R < 0.9 &&
      V.scale.H > V.scale.mannequinH * 2 &&
      V.scale.trailer === 2.6 &&
      V.scale.trailer === V.scale.S,
    'boss is the largest height that still clears the 4.85 m bridge fascia, still reads as a giant (2.6× a regular mannequin), and the trailer march uses the same 2.6 scale: ' +
      JSON.stringify(V.scale),
  );
  ok(
    Object.values(V.reach).every((v) => v === 'ok'),
    'boss reaches every representative ground-floor point, including both wings, the spine, and under-bridge corridors: ' +
      JSON.stringify(V.reach),
  );
  ok(
    V.headroom.fits[0] &&
      !V.headroom.fits[1] &&
      !V.headroom.fits[2] &&
      Object.values(V.reachOther).every((v) => v !== 'ok'),
    'upper floors / overpasses stay off the boss graph (stairs pinch at the landing; it stays on the ground floor): ' +
      JSON.stringify([V.headroom, V.reachOther]),
  );
  for (const S of [V.simBalcony, V.simWest, V.simNorth, V.simGround, V.simNear]) {
    ok(
      S.state === 'fight' && (S.disp > 8 || S.path > 40) && S.path > 40 && S.steps >= 8,
      `boss keeps moving with the player out of reach / far away [${S.label}]: displaced ${S.disp} m, walked ${S.path} m, ${S.steps} footfalls, modes ${S.modes}`,
    );
    ok(
      S.longestIdle <= 3 && S.maxV > 1.5,
      `boss is never stuck idle [${S.label}]: longest pause ${S.longestIdle} s, top speed ${S.maxV} m/s`,
    );
    ok(
      S.overlaps === 0 && S.onBridge === 0 && S.yDev < 0.05,
      `boss never overlaps a solid collider or steps on an overpass [${S.label}]: ${S.overlaps} overlapping frames, ${S.onBridge} on a bridge`,
    );
    ok(
      S.maxV < 5.0 && S.maxAcc <= 1.0 && S.maxTurn <= 0.65,
      `boss lumbers [${S.label}]: top speed ${S.maxV} m/s < player walk 5.0, peak accel ${S.maxAcc} m/s², peak turn ${S.maxTurn} rad/s`,
    );
  }
  ok(
    V.simGround.minD < 13 &&
      V.simGround.end &&
      Math.hypot(V.simGround.end[0] - 64, V.simGround.end[1]) < 16,
    'boss chases the player across the court and closes to melee-ish range: ' +
      JSON.stringify([V.simGround.minD, V.simGround.end]),
  );
  ok(
    V.simWest.minD < 16,
    'boss chases the player into the west wing: ' + JSON.stringify([V.simWest.minD, V.simWest.end]),
  );
  ok(
    V.simNorth.minD < 16,
    'boss chases the player into the north wing: ' +
      JSON.stringify([V.simNorth.minD, V.simNorth.end]),
  );
  ok(
    V.shake.near > V.shake.mid &&
      V.shake.mid > V.shake.far &&
      V.shake.near > 0.1 &&
      V.shake.stomps === 3,
    'each footfall = one thud + camera shake that scales with distance: ' + JSON.stringify(V.shake),
  );
  ok(V.spawnClear, 'boss spawn spot is clear of every collider');

  // ---------- grenade launcher: over the rail vs into the rail ----------
  const GL = await p.evaluate(() => {
    const g = __game,
      out = {};
    const run = (n) => {
      for (let i = 0; i < n; i++) g.step(1 / 60, true);
    };
    const clearEnemies = () => {
      for (const e of g.enemies.slice()) g.scene.remove(e.root);
      g.enemies.length = 0;
    };
    g.startGame(true);
    g.G.startDelay = 1e9;
    clearEnemies();
    run(2);
    const rail = g.RAILS.filter(
      (r) =>
        r[4] === g.FLOORS[1] &&
        Math.abs(r[2] - r[3]) < 0.01 &&
        Math.abs(r[2] - 22) < 0.6 &&
        Math.abs(r[1] - r[0]) > 20,
    ).sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
    out.rail = rail;
    if (!rail) return out;
    const mx = (rail[0] + rail[1]) / 2,
      rz = rail[2],
      gl = g.WDEF.findIndex((w) => w.id === 'gl');
    const shot = (dist, pitch, yaw = 0) => {
      clearEnemies();
      g.nades.length = 0;
      g.selectWeapon(gl);
      run(40);
      const w = g.WDEF[gl];
      w.st.mag = 1;
      w.st.res = 8;
      g.gun.fireCd = 0;
      g.gun.reloading = false;
      g.gun.sw = null;
      g.player.pos.set(mx, g.FLOORS[1], rz + dist);
      g.player.vel.set(0, 0, 0);
      g.player.onGround = true;
      g.player.health = 100;
      g.player.yaw = yaw;
      g.player.pitch = pitch;
      run(3);
      const hp0 = g.player.health,
        p0 = g.player.pos.clone();
      let last = null,
        crossed = false,
        maxAir = 0,
        det = null,
        minDistFirst = null;
      g.fire();
      for (let i = 0; i < 60 * 4; i++) {
        const n = g.nades[0];
        if (n) {
          last = n.pos.clone();
          if (minDistFirst === null) minDistFirst = n.pos.distanceTo(p0);
          if (n.pos.z < rz - 0.5) crossed = true;
        } else if (last && !det) {
          det = last;
        }
        g.step(1 / 60, true);
      }
      if (!det) det = last;
      return {
        dist,
        pitch,
        hurt: +(hp0 - g.player.health).toFixed(1),
        crossed,
        detDist: det ? +det.distanceTo(p0).toFixed(1) : null,
        detZ: det ? +det.z.toFixed(2) : null,
        detY: det ? +det.y.toFixed(2) : null,
        mag: w.st.mag,
      };
    };
    out.over = [shot(0.5, 0.2), shot(0.5, 0.45), shot(0.8, 0.3), shot(1.4, 0.25), shot(2.5, 0.15)];
    out.into = [shot(0.8, -0.45), shot(0.6, -0.55), shot(1.4, -0.35)];
    // yaw pi/2-ish: rail runs along x; aim along the rail = never through it
    out.wall = shot(0.8, 0.0, Math.PI); // face back at the shop wall / solid behind the balcony
    return out;
  });
  console.log('grenade', JSON.stringify(GL));
  ok(!!GL.rail, 'found a first-floor balcony railing to test with: ' + JSON.stringify(GL.rail));
  ok(
    GL.over && GL.over.every((s) => s.crossed && s.hurt === 0 && s.detDist > 6),
    'grenade fired with the barrel over a railing launches and arcs out over it: no self-damage, detonates well away: ' +
      JSON.stringify(GL.over),
  );
  ok(
    GL.into &&
      GL.into.every((s) => !s.crossed && s.detZ !== null && Math.abs(s.detZ - GL.rail[2]) < 1.3),
    'barrel aimed INTO the railing is still blocked (cannot shoot through it): detonates at the rail: ' +
      JSON.stringify(GL.into),
  );
  ok(
    GL.into && GL.into.every((s) => s.hurt < 40),
    'aimed-into-rail keeps the existing point-blank behaviour only for that case (capped blast, never a one-shot): ' +
      GL.into.map((s) => s.hurt).join(', ') +
      ' dmg',
  );
  ok(
    GL.wall && !GL.wall.crossed && GL.wall.detDist !== null && GL.wall.detDist < 12,
    'aimed into a wall behind the player: stays blocked: ' + JSON.stringify(GL.wall),
  );

  // ---------- auto-reload ----------
  const AR = await p.evaluate(() => {
    const g = __game,
      out = {};
    const run = (n) => {
      for (let i = 0; i < n; i++) g.step(1 / 60, true);
    };
    const clearEnemies = () => {
      for (const e of g.enemies.slice()) g.scene.remove(e.root);
      g.enemies.length = 0;
    };
    const key = (code) => dispatchEvent(new KeyboardEvent('keydown', { code }));
    g.startGame(true);
    g.G.startDelay = 1e9;
    clearEnemies();
    run(2);
    g.player.pos.set(-62, 0, -4);
    g.player.health = 100;
    const calls = { open: 0, magOut: 0, shellIn: 0 };
    const orig = {};
    for (const k in calls) {
      orig[k] = g.SFX[k];
      g.SFX[k] = (...a) => {
        calls[k]++;
        return orig[k] && orig[k].apply(g.SFX, a);
      };
    }
    const gl = g.WDEF.findIndex((w) => w.id === 'gl'),
      W = g.WDEF[gl];
    g.selectWeapon(gl);
    run(60);
    W.st.mag = 1;
    W.st.res = 8;
    g.gun.fireCd = 0;
    g.gun.reloading = false;
    g.aimAt(g.player.pos.x + 20, 6, g.player.pos.z);
    g.nades.length = 0;
    g.fire();
    const t0 = { reloading: g.gun.reloading, mag: W.st.mag };
    run(20);
    const t1 = { reloading: g.gun.reloading };
    run(60 * 1.0);
    const t2 = {
      reloading: g.gun.reloading,
      mag: W.st.mag,
      open: calls.open,
      magOut: calls.magOut,
    };
    run(60 * 2.2);
    const t3 = { reloading: g.gun.reloading, mag: W.st.mag, res: W.st.res };
    out.mortar = { t0, t1, t2, t3, soundsOnAuto: calls.open + calls.magOut + calls.shellIn };
    // R still works (manual): partial mag, press R
    g.selectWeapon(0);
    run(60);
    const rf = g.WDEF[0];
    rf.st.mag = 10;
    rf.st.res = 100;
    g.gun.reloading = false;
    g.gun.fireCd = 0;
    run(2);
    const r0 = g.gun.reloading;
    key('KeyR');
    run(2);
    const r1 = g.gun.reloading;
    run(60 * 2.5);
    out.manualR = { before: r0, started: r1, mag: rf.st.mag, res: rf.st.res };
    // a non-empty magazine is never auto-reloaded
    rf.st.mag = 5;
    run(60);
    out.noAutoWhenNotEmpty = !g.gun.reloading && rf.st.mag === 5;
    // switching weapons mid auto-reload cancels it; coming back restarts it consistently
    g.selectWeapon(gl);
    run(60);
    W.st.mag = 0;
    W.st.res = 6;
    g.gun.fireCd = 0;
    run(3);
    const m0 = g.gun.reloading;
    run(40);
    g.selectWeapon(0);
    run(5);
    const m1 = { reloading: g.gun.reloading, glMag: W.st.mag, glRes: W.st.res, idx: g.gun.idx };
    run(60);
    const m2 = { reloading: g.gun.reloading, idx: g.gun.idx, rifleMag: rf.st.mag };
    g.selectWeapon(gl);
    run(60);
    const m3 = g.gun.reloading;
    run(60 * 3);
    const m4 = { reloading: g.gun.reloading, mag: W.st.mag, res: W.st.res };
    out.switch = { m0, m1, m2, m3, m4 };
    // no reserve: no reload, no loop
    W.st.mag = 0;
    W.st.res = 0;
    g.gun.reloading = false;
    run(60);
    out.noReserve = { reloading: g.gun.reloading, mag: W.st.mag };
    // every magazine weapon empties then refills by itself
    out.others = [];
    for (let i = 0; i < g.WDEF.length; i++) {
      const w = g.WDEF[i];
      if (i === gl) continue;
      g.selectWeapon(i);
      run(60);
      g.gun.reloading = false;
      w.st.mag = 1;
      w.st.res = 99;
      g.gun.fireCd = 0;
      g.gun.sinceShot = 5;
      g.aimAt(g.player.pos.x + 30, 6, g.player.pos.z);
      g.fire();
      const afterFire = w.st.mag;
      let started = false,
        t = 0;
      for (; t < 60 * 9; t++) {
        g.step(1 / 60, true);
        if (g.gun.reloading) started = true;
        if (started && !g.gun.reloading) break;
      }
      out.others.push({
        id: w.id,
        afterFire,
        started,
        mag: w.st.mag,
        full: w.st.mag === w.mag,
        secs: +(t / 60).toFixed(1),
      });
    }
    for (const k in calls) g.SFX[k] = orig[k];
    return out;
  });
  console.log('autoreload', JSON.stringify(AR));
  ok(
    AR.mortar.t0.mag === 0 &&
      AR.mortar.t3.mag === 1 &&
      AR.mortar.t3.res === 7 &&
      !AR.mortar.t3.reloading,
    'mortar: after the shot it reloads by itself (no R, no click) and ends up loaded with reserve 8 -> 7: ' +
      JSON.stringify(AR.mortar),
  );
  ok(
    AR.mortar.t2.reloading && AR.mortar.soundsOnAuto >= 3,
    'mortar auto-reload plays the reload animation + sounds (' +
      AR.mortar.soundsOnAuto +
      ' sound calls)',
  );
  ok(
    AR.manualR.started === true && AR.manualR.mag === 30 && AR.manualR.res === 80,
    'R still reloads manually (partial magazine): ' + JSON.stringify(AR.manualR),
  );
  ok(AR.noAutoWhenNotEmpty, 'a part-full magazine is not auto-reloaded (only on empty)');
  ok(
    AR.switch.m0 &&
      !AR.switch.m1.reloading &&
      AR.switch.m1.glMag === 0 &&
      AR.switch.m1.glRes === 6 &&
      !AR.switch.m2.reloading &&
      AR.switch.m3 &&
      AR.switch.m4.mag === 1 &&
      AR.switch.m4.res === 5,
    'switching away mid-reload cancels it cleanly (no ammo lost); switching back restarts it and completes: ' +
      JSON.stringify(AR.switch),
  );
  ok(!AR.noReserve.reloading && AR.noReserve.mag === 0, 'no reserve ammo: no auto-reload');
  ok(
    AR.others.length === 5 && AR.others.every((o) => o.afterFire === 0 && o.started && o.full),
    'every other magazine weapon (rifle, arc, scatter, sidearm, lancer) auto-reloads on empty: ' +
      AR.others.map((o) => `${o.id} ${o.secs}s`).join(', '),
  );

  // ---------- reinforcement waves ----------
  const WV = await p.evaluate(() => {
    const g = __game,
      out = {};
    const run = (n) => {
      for (let i = 0; i < n; i++) g.step(1 / 60, true);
    };
    const clearEnemies = () => {
      for (const e of g.enemies.slice())
        if (!e.boss) {
          g.scene.remove(e.root);
          const i = g.enemies.indexOf(e);
          if (i >= 0) g.enemies.splice(i, 1);
        }
    };
    const minions = () => g.enemies.filter((e) => !e.boss && !e.dead);
    const distP = (e) => Math.hypot(e.pos.x - g.player.pos.x, e.pos.z - g.player.pos.z);
    g.startGame(true);
    g.G.startDelay = 1e9;
    clearEnemies();
    run(2);
    g.startBoss();
    const b = g.boss;
    run(60 * 8);
    b.cd = 1e9;
    b.act = null;
    g.player.pos.set(64, 0, 0);
    g.player.health = 100;
    const cues = [];
    const orig = g.SFX.reinforce;
    let stings = 0;
    g.SFX.reinforce = (...a) => {
      stings++;
      return orig && orig.apply(g.SFX, a);
    };
    const fireAt = (frac) => {
      clearEnemies();
      b.waveLog.length = 0;
      const target = Math.floor(b.maxHp * frac) - 20;
      if (b.hp > target) b.damage(b.hp - target);
      run(8);
      const ms = minions();
      const warn = document.getElementById('bossWarn');
      return {
        frac,
        hp: b.hp,
        n: ms.length,
        minDist: ms.length ? Math.min(...ms.map(distP)) : null,
        cue: warn ? warn.textContent : '',
        fired: b.waveFired.slice(),
        log: b.waveLog.slice(),
      };
    };
    out.w75 = fireAt(0.75);
    out.w50 = fireAt(0.5);
    out.w25 = fireAt(0.25);
    out.grew = out.w75.n < out.w50.n && out.w50.n < out.w25.n && out.w75.n >= 2;
    // cap: try to overflow
    clearEnemies();
    const capWant = b.spawnMinions(20, []);
    run(4);
    out.cap = {
      made: capWant,
      alive: minions().length,
      cap: g.BOSS_MINION_CAP,
      more: b.spawnMinions(8, []),
      alive2: 0,
    };
    run(2);
    out.cap.alive2 = minions().length;
    out.minDist = Math.min(out.w75.minDist || 99, out.w50.minDist || 99, out.w25.minDist || 99);
    // leftovers shatter on death; no further waves
    clearEnemies();
    b.spawnMinions(4, []);
    run(4);
    const before = minions().length;
    b.defeat();
    run(8);
    out.cleanup = {
      before,
      after: minions().length,
      deadOrGone: g.enemies.filter((e) => !e.boss).every((e) => e.dead || !g.enemies.includes(e)),
      state: b.state,
    };
    const nBefore = g.enemies.length;
    b.checkWaves();
    b.dripT = 0;
    b.dripMinions(20);
    run(4);
    out.noWaveAfterDeath =
      g.enemies.filter((e) => !e.boss && !e.dead).length === 0 && g.enemies.length <= nBefore;
    out.stings = stings;
    out.cues = [out.w75.cue, out.w50.cue, out.w25.cue];
    g.SFX.reinforce = orig;
    return out;
  });
  console.log('waves', JSON.stringify(WV));
  ok(
    WV.w75.n >= 2 && WV.w75.fired[0] && WV.w75.cue === 'REINFORCEMENTS',
    'wave at 75% HP: ' + JSON.stringify(WV.w75),
  );
  ok(
    WV.w50.n >= WV.w75.n && WV.w50.fired[1] && WV.w50.cue === 'REINFORCEMENTS',
    'wave at 50% HP is at least as big: ' + JSON.stringify(WV.w50),
  );
  ok(
    WV.w25.n >= WV.w50.n && WV.w25.fired[2] && WV.w25.cue === 'REINFORCEMENTS',
    'wave at 25% HP is at least as big: ' + JSON.stringify(WV.w25),
  );
  ok(
    WV.grew,
    'each wave is a bit bigger than the last: ' + [WV.w75.n, WV.w50.n, WV.w25.n].join(' -> '),
  );
  ok(
    WV.cap.alive <= WV.cap.cap && WV.cap.alive2 <= WV.cap.cap && WV.cap.more === 0,
    'alive minions are capped at ' + WV.cap.cap + ': ' + JSON.stringify(WV.cap),
  );
  ok(
    WV.minDist >= 16,
    'reinforcements never spawn on top of the player (min distance ' + WV.minDist + ' m)',
  );
  ok(
    WV.cleanup.before >= 1 && WV.cleanup.after === 0 && WV.noWaveAfterDeath,
    'waves stop when the boss dies and leftovers shatter: ' + JSON.stringify(WV.cleanup),
  );
  ok(
    WV.stings >= 3 &&
      WV.cues.every((c) => c === 'REINFORCEMENTS') &&
      WV.cues.every((c) => !/colossus|boss/i.test(c)),
    'each wave has a sting + a REINFORCEMENTS cue that does not name the boss',
  );

  // ---------- restart level + main menu ----------
  const RS = await p.evaluate(() => {
    const g = __game,
      out = {};
    const run = (n) => {
      for (let i = 0; i < n; i++) g.step(1 / 60, true);
    };
    const key = (code) => dispatchEvent(new KeyboardEvent('keydown', { code }));
    // regular level snapshot
    g.startGame(true);
    g.G.startDelay = 0;
    g.startWave(3);
    run(30); // level 2 starts at wave 3
    const snap = JSON.parse(JSON.stringify(g.levelSnap));
    g.player.health = 40;
    g.WDEF[0].st.mag = 3;
    g.WDEF[0].st.res = 20;
    g.selectWeapon(3);
    run(4);
    const mid = {
      health: g.player.health,
      mag: g.WDEF[0].st.mag,
      res: g.WDEF[0].st.res,
      idx: g.gun.idx,
      wave: g.G.wave,
      n: g.enemies.length,
      ids: g.enemies.map((e) => e.root && e.root.uuid),
    };
    g.player.health = 0;
    g.gameOver();
    run(4);
    out.over = {
      state: g.state,
      again: document.getElementById('againBtn').textContent,
      menu: document.getElementById('menuBtn').textContent,
      lock: !!document.pointerLockElement,
    };
    g.restartLevel(true);
    run(20);
    const ids2 = g.enemies.map((e) => e.root && e.root.uuid);
    const overlap = ids2.filter((id) => mid.ids.includes(id)).length;
    out.level = {
      state: g.state,
      health: g.player.health,
      mag: g.WDEF[0].st.mag,
      res: g.WDEF[0].st.res,
      idx: g.gun.idx,
      wave: g.G.wave,
      level: g.G.level,
      n: g.enemies.length,
      overlap,
      snapHealth: snap.health,
      snapMag: snap.ammo[0].mag,
      snapRes: snap.ammo[0].res,
      snapIdx: snap.gunIdx,
      snapWave0: snap.wave0,
      won: !!g.G.won,
      cine: !!g.G.cine,
    };
    // keyboard R from a fresh death
    g.player.health = 0;
    g.gameOver();
    run(2);
    key('KeyR');
    run(15);
    out.keyR = { state: g.state, wave: g.G.wave, health: g.player.health };
    // boss fight restart: damage the boss, spawn a wave, die, restart -> full HP, no leftover minions, one boss
    g.startGame(true);
    g.G.startDelay = 1e9;
    run(2);
    g.startBoss();
    run(60 * 8);
    const b1 = g.boss;
    b1.cd = 1e9;
    b1.act = null;
    b1.damage(Math.floor(b1.maxHp * 0.4));
    run(8);
    const midBoss = {
      hp: b1.hp,
      minions: g.enemies.filter((e) => !e.boss && !e.dead).length,
      fired: b1.waveFired.slice(),
      id: b1.root.uuid,
    };
    g.player.health = 0;
    g.gameOver();
    run(2);
    g.restartLevel(true);
    run(60 * 8);
    const b2 = g.boss;
    out.boss = {
      state: g.state,
      hasBoss: !!b2,
      hp: b2 && b2.hp,
      max: b2 && b2.maxHp,
      ph: b2 && b2.ph,
      fired: b2 && b2.waveFired.slice(),
      minions: g.enemies.filter((e) => !e.boss && !e.dead).length,
      bosses: g.enemies.filter((e) => e.boss).length,
      newId: b2 && b2.root.uuid !== midBoss.id,
      mid: midBoss,
      cineDone: !g.G.cine && b2 && b2.state === 'fight',
    };
    // main menu resets everything
    g.player.health = 0;
    g.gameOver();
    run(2);
    key('KeyM');
    run(8);
    out.menu = {
      state: g.state,
      wave: g.G.wave,
      level: g.G.level,
      boss: !!g.boss,
      gBoss: !!g.G.boss,
      snap: g.levelSnap,
      cine: !!g.G.cine,
      ending: !!g.G.ending,
      won: !!g.G.won,
      hud: document.getElementById('hud').classList.contains('cine'),
      title: document.getElementById('title').classList.contains('show'),
      over: document.getElementById('over').classList.contains('show'),
      lock: !!document.pointerLockElement,
    };
    return out;
  });
  console.log('restart', JSON.stringify(RS));
  ok(
    RS.over.state === 'over' &&
      RS.over.again === 'RESTART LEVEL' &&
      RS.over.menu === 'MAIN MENU' &&
      !RS.over.lock,
    'on death the game-over screen offers RESTART LEVEL and MAIN MENU, and pointer lock is released: ' +
      JSON.stringify(RS.over),
  );
  ok(
    RS.level.state === 'playing' &&
      RS.level.health === RS.level.snapHealth &&
      RS.level.mag === RS.level.snapMag &&
      RS.level.res === RS.level.snapRes &&
      RS.level.idx === RS.level.snapIdx &&
      RS.level.wave === RS.level.snapWave0 &&
      RS.level.overlap === 0 &&
      !RS.level.won &&
      !RS.level.cine,
    'restart restores the level-start snapshot (health, ammo, loadout) and rebuilds the wave with no leftover entities: ' +
      JSON.stringify(RS.level),
  );
  ok(RS.keyR.state === 'playing', 'R on the game-over screen restarts the level');
  ok(
    RS.boss.hasBoss &&
      RS.boss.hp === RS.boss.max &&
      RS.boss.ph === 1 &&
      RS.boss.fired.every((f) => !f) &&
      RS.boss.minions === 0 &&
      RS.boss.bosses === 1 &&
      RS.boss.newId &&
      RS.boss.cineDone,
    'boss level restarts at full health with clear reinforcement flags and a single fresh boss, no leftover minions: ' +
      JSON.stringify(RS.boss),
  );
  ok(
    RS.menu.state === 'title' &&
      RS.menu.wave === 0 &&
      !RS.menu.boss &&
      !RS.menu.gBoss &&
      !RS.menu.snap &&
      !RS.menu.cine &&
      !RS.menu.ending &&
      !RS.menu.won &&
      RS.menu.title &&
      !RS.menu.over &&
      !RS.menu.lock,
    'MAIN MENU (M) returns to the title screen and resets fully: ' + JSON.stringify(RS.menu),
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
