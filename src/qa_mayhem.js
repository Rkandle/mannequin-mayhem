// Full Mayhem beatability pass: five levels plus every Colossus phase.
// Run: node src/qa_mayhem.js [outdir]
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2] || '/opt/cursor/artifacts/qa/mayhem';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
      '--disable-dev-shm-usage',
    ],
  });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + path.resolve('/workspace/index.html') + '?debug', { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });

  const report = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.saveDiff('mayhem');
    g.applySettings(true);
    g.startGame(true);
    g.G.startDelay = 0.05;
    for (const id of ['hud', 'banner', 'crosshair', 'title']) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    }

    const ammoTotal = () => g.WDEF.reduce((n, w) => n + w.st.mag + w.st.res, 0);
    const live = () => g.enemies.filter((e) => !e.dead);
    const posOf = (o) => (o && o.pos) || (o && o.g && o.g.position) || null;
    const nearest = (list) =>
      list
        .filter((o) => posOf(o))
        .sort((a, b) => posOf(a).distanceTo(g.player.pos) - posOf(b).distanceTo(g.player.pos))[0];

    const levels = {};
    const ensureLv = (lv) => {
      if (!levels[lv])
        levels[lv] = {
          lv,
          startHp: g.player.health,
          minHp: g.player.health,
          endHp: g.player.health,
          startAmmo: ammoTotal(),
          minAmmo: ammoTotal(),
          endAmmo: ammoTotal(),
          healthPickupsSeen: 0,
          ammoPickupsSeen: 0,
          healthTaken: 0,
          ammoTaken: 0,
          kills: 0,
          secs: 0,
          died: false,
          cleared: false,
          waves: [],
        };
      return levels[lv];
    };

    const seenPick = new Set();
    const notePickups = (L) => {
      for (const q of g.pickups) {
        const qp = posOf(q);
        if (!qp) continue;
        const id = q.type + ':' + qp.x.toFixed(1) + ':' + qp.z.toFixed(1);
        if (seenPick.has(id)) continue;
        seenPick.add(id);
        if (q.type === 'health') L.healthPickupsSeen++;
        if (q.type === 'ammo') L.ammoPickupsSeen++;
      }
    };

    const clearKeys = () => {
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) g.keys[k] = false;
      g.mouseDown = false;
    };

    const floorOf = (y) => (y < 3 ? 0 : y < 8.5 ? 1 : 2);
    const huntGoal = (target) => {
      const pf = floorOf(g.player.pos.y),
        tf = floorOf(target.y);
      if (pf === tf) return target;
      let best = null,
        bd = 1e9;
      for (const c of g.CONNS || []) {
        const goesUp = tf > pf && c.fa === pf;
        const goesDown = tf < pf && c.fb === pf;
        if (!goesUp && !goesDown) continue;
        const end = goesUp ? c.hi : c.lo;
        const d = Math.hypot(end.x - g.player.pos.x, end.z - g.player.pos.z);
        if (d < bd) {
          bd = d;
          best = end;
        }
      }
      return best || target;
    };

    const botStep = (bossMode) => {
      const P = g.player;
      if (g.RES && g.RES.on && typeof g.continueResults === 'function') g.continueResults();
      clearKeys();
      const L = bossMode ? { minHp: 100, minAmmo: 0, kills: 0 } : ensureLv(Math.max(g.G.level, 1));
      notePickups(L);
      L.minHp = Math.min(L.minHp, P.health);
      L.minAmmo = Math.min(L.minAmmo, ammoTotal());

      const hpDrop = nearest(g.pickups.filter((q) => q.type === 'health'));
      const ammoDrop = nearest(g.pickups.filter((q) => q.type === 'ammo'));
      if (P.health < 88 && hpDrop) {
        g.aimAt(hpDrop.g.position.x, P.pos.y + 1.2, hpDrop.g.position.z);
        g.keys.KeyW = true;
        g.keys.ShiftLeft = true;
      } else if (ammoTotal() < 80 && ammoDrop) {
        g.aimAt(ammoDrop.g.position.x, P.pos.y + 1.2, ammoDrop.g.position.z);
        g.keys.KeyW = true;
      }

      if (bossMode && g.boss) {
        const bb = g.boss;
        const a = bb.act;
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
        ) {
          const wantX = P.pos.x < 100 ? a.zone.x1 + 1.6 : a.zone.x0 - 1.6;
          g.aimAt(wantX, P.pos.y + 1.2, P.pos.z);
          g.keys.KeyW = true;
          g.keys.ShiftLeft = true;
        }
        for (const R of g.bossFx.rings) {
          const d = Math.hypot(P.pos.x - R.c.x, P.pos.z - R.c.z);
          if (P.pos.y < 1.2 && d - R.r > 0.4 && d - R.r < 3.0 && P.onGround) g.keys.Space = true;
        }
        const mins = live().filter((e) => !e.boss && e.pos.distanceTo(P.pos) < 26);
        if (mins.length) {
          const e = nearest(mins);
          g.aimAt(e.pos.x, e.pos.y + 1.3 * e.scale, e.pos.z);
          if (e.pos.distanceTo(P.pos) < 3.2) {
            g.keys.KeyS = true;
            g.keys.ShiftLeft = true;
          }
        } else if (bb.state === 'fight') {
          const spots = { 1: [86, 0, -17], 2: [92, 5.6, 23.5], 3: [100, 11.2, 23.5] };
          const s = spots[bb.ph] || spots[1];
          if (Math.hypot(P.pos.x - s[0], P.pos.z - s[2]) > 2.2 || Math.abs(P.pos.y - s[1]) > 1) {
            g.aimAt(s[0], s[1] + 1.2, s[2]);
            g.keys.KeyW = true;
            g.keys.ShiftLeft = true;
          }
          const wp = Object.values(bb.wp || {}).find((w) => w.exposed && !w.broken);
          if (wp && wp.mesh) {
            const wpos = wp.mesh.getWorldPosition(P.pos.clone());
            g.aimAt(wpos.x, wpos.y, wpos.z);
          } else g.aimAt(bb.pos.x, bb.pos.y + bb.h * 0.7, bb.pos.z);
        }
      } else {
        const foes = live().filter((e) => !e.boss);
        if (foes.length && !(P.health < 80 && hpDrop) && !(ammoTotal() < 80 && ammoDrop)) {
          const e = nearest(foes);
          g.aimAt(e.pos.x, e.pos.y + 1.35 * e.scale, e.pos.z);
          const d = e.pos.distanceTo(P.pos);
          if (d < 4.2) {
            g.keys.KeyS = true;
            g.keys.KeyA = true;
            g.keys.ShiftLeft = true;
          } else if (d > 11) {
            g.keys.KeyW = true;
            g.keys.ShiftLeft = d > 18;
          } else {
            g.keys.KeyA = Math.floor(g.G.played * 1.4) % 2 === 0;
            g.keys.KeyD = !g.keys.KeyA;
          }
        }
      }

      const w = g.WDEF[g.gun.idx];
      if (w.st.mag <= 0 && w.st.res > 0) g.startReload();
      else if (w.st.mag + w.st.res <= 0) {
        const alt = g.WDEF.findIndex((x) => x.st.mag + x.st.res > 0);
        if (alt >= 0) g.selectWeapon(alt);
      }
      const canFire = g.WDEF[g.gun.idx].st.mag > 0 && !g.gun.reloading;
      if (typeof g.setMouse === 'function') g.setMouse(canFire, canFire);
      else g.mouseDown = canFire;
      g.step(1 / 60, true);
      L.kills = g.G.kills;
      L.minHp = Math.min(L.minHp, g.player.health);
    };

    // ---- five levels ----
    let guard = 0;
    let lastLv = 0;
    while (guard++ < 60 * 60 * 18 && g.state === 'playing' && !g.G.boss && g.G.bossPending <= 0) {
      const lv = Math.max(g.G.level, 1);
      const L = ensureLv(lv);
      if (lv !== lastLv) {
        if (lastLv) {
          const prev = levels[lastLv];
          prev.endHp = g.player.health;
          prev.endAmmo = ammoTotal();
          prev.cleared = !prev.died && g.player.health > 0;
          prev.kills = g.G.kills;
        }
        L.startHp = g.player.health;
        L.startAmmo = ammoTotal();
        lastLv = lv;
      }
      if (!L.waves.includes(g.G.wave) && g.G.wave) L.waves.push(g.G.wave);
      botStep(false);
      L.secs += 1 / 60;
      if (g.player.health <= 0 || g.state === 'over') {
        L.died = true;
        L.endHp = 0;
        L.endAmmo = ammoTotal();
        break;
      }
    }
    if (lastLv && levels[lastLv] && !levels[lastLv].died) {
      levels[lastLv].endHp = g.player.health;
      levels[lastLv].endAmmo = ammoTotal();
      levels[lastLv].cleared = !levels[lastLv].died && (g.G.bossPending > 0 || g.G.boss || g.G.wave >= 10 || g.G.level > lastLv);
      levels[lastLv].kills = g.G.kills;
    }

    const campaignAlive = g.state === 'playing' && g.player.health > 0 && !Object.values(levels).some((L) => L.died);
    const carried = {
      hp: g.player.health,
      ammo: ammoTotal(),
      level: g.G.level,
      wave: g.G.wave,
      bossPending: g.G.bossPending,
    };

    // If the campaign bot stalled before the boss, still start the boss with the carried supplies
    // so every Colossus phase can be judged. A failed campaign remains a fail.
    const campaignCleared = !!(levels[5] && levels[5].cleared);
    if (!g.G.boss && g.state === 'playing' && campaignCleared) {
      if (g.G.bossPending > 0) {
        while (g.G.bossPending > 0 && g.state === 'playing') g.step(1 / 60, true);
      } else {
        g.startBoss();
      }
    }
    if (g.G.cine) {
      g.G.cine.t = g.G.cine.dur;
      for (let i = 0; i < 8; i++) g.step(1 / 60, true);
    }

    const phases = {
      1: { seen: false, cleared: false, minHp: g.player.health, teleMin: 99, unavoidable: false },
      2: { seen: false, cleared: false, minHp: g.player.health, teleMin: 99, unavoidable: false },
      3: { seen: false, cleared: false, minHp: g.player.health, teleMin: 99, unavoidable: false },
    };
    let bossSecs = 0;
    let minTele = 99;
    const teleFails = [];
    if (g.boss) {
      for (let t = 0; t < 60 * 360 && !g.G.won && g.state === 'playing'; t++) {
        const bb = g.boss;
        if (bb && bb.ph) {
          phases[bb.ph].seen = true;
          phases[bb.ph].minHp = Math.min(phases[bb.ph].minHp, g.player.health);
        }
        if (bb && bb.act && bb.act.tele != null) {
          minTele = Math.min(minTele, bb.act.tele);
          if (bb.ph) phases[bb.ph].teleMin = Math.min(phases[bb.ph].teleMin, bb.act.tele);
          if (bb.act.tele < 1.1) teleFails.push({ ph: bb.ph, k: bb.act.k, tele: bb.act.tele });
        }
        botStep(true);
        bossSecs += 1 / 60;
        if (bb && bb.ph > 1) phases[bb.ph - 1].cleared = true;
        if (g.player.health <= 0 || g.state === 'over') break;
      }
      if (g.G.won) {
        phases[1].cleared = phases[2].cleared = phases[3].cleared = true;
        phases[3].seen = true;
      }
    }

    const meleeWindup = g.enemies && 0.35;
    return {
      diff: g.diffNow(),
      levels,
      carried,
      campaignAlive,
      boss: {
        started: !!g.boss || !!g.G.bossDefeated || !!g.G.won,
        won: !!g.G.won,
        secs: +bossSecs.toFixed(1),
        minTele: minTele === 99 ? null : +minTele.toFixed(2),
        teleFails,
        phases,
        endHp: g.player.health,
        endAmmo: ammoTotal(),
        state: g.state,
      },
      meleeWindup,
      state: g.state,
      hp: g.player.health,
    };
  });

  const shot = async (name) => {
    await p.evaluate(() => {
      const g = __game;
      g.doRender();
    });
    await p.screenshot({ path: path.join(OUT, name + '.png') });
  };
  await p.evaluate(() => {
    const hud = document.getElementById('hud');
    if (hud) hud.style.display = '';
  });
  await shot('mayhem-end-state');

  const levelLines = [];
  for (let lv = 1; lv <= 5; lv++) {
    const L = report.levels[lv];
    const pass = !!(L && L.cleared && !L.died && L.minHp > 0 && L.endAmmo > 0);
    levelLines.push({
      lv,
      pass,
      ...(L || { missing: true }),
    });
  }
  const phaseLines = [1, 2, 3].map((ph) => {
    const P = report.boss.phases[ph];
    return {
      ph,
      pass: !!(P && P.seen && P.cleared && P.minHp > 0 && (P.teleMin === 99 || P.teleMin >= 1.1)),
      ...P,
    };
  });
  const out = {
    errs,
    diff: report.diff,
    levels: levelLines,
    boss: report.boss,
    phases: phaseLines,
    carried: report.carried,
    campaignAlive: report.campaignAlive,
    allPass:
      levelLines.every((L) => L.pass) &&
      phaseLines.every((P) => P.pass) &&
      report.boss.won &&
      report.boss.teleFails.length === 0 &&
      errs.length === 0,
  };
  fs.writeFileSync(path.join(OUT, 'mayhem.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  await b.close();
  process.exit(out.allPass ? 0 : 2);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
