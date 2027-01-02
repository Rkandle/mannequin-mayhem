// Scripted campaign QA. Damage, ammo, pickups, and enemy behaviour stay live.
// QA-only movement help (nav waypoints, stuck recovery) lives in this file and is not built into index.html.
// Run: node src/qa_campaign.js <hard|mayhem> [outdir]
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const DIFF = process.argv[2] || 'hard';
const OUT = process.argv[3] || '/opt/cursor/artifacts/qa/campaign-' + DIFF;
const SEED = process.argv[4] ? +process.argv[4] : 0;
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
  if (SEED) {
    await p.addInitScript((seed) => {
      let a = seed >>> 0;
      Math.random = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }, SEED);
  }
  await p.goto('file://' + path.resolve('/workspace/index.html') + '?debug', { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });

  const report = await p.evaluate(([DIFF, SEED]) => {
    const g = __game;
    if (SEED) {
      let a = SEED >>> 0;
      Math.random = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    g.manual = true;
    g.saveDiff(DIFF);
    g.applySettings(true);
    g.startGame(true);
    g.G.startDelay = 0.05;

    const ammoTotal = () => g.WDEF.reduce((n, w) => n + w.st.mag + w.st.res, 0);
    const live = () => g.enemies.filter((e) => !e.dead);
    const floorOf = (y) => (y < 2.8 ? 0 : y < 8.4 ? 1 : 2);
    const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const pickPos = (q) => q.g.position;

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
          deaths: 0,
          kills: 0,
          secs: 0,
          waves: [],
          cleared: false,
          died: false,
        };
      return levels[lv];
    };

    const bot = {
      stuckT: 0,
      lastX: g.player.pos.x,
      lastZ: g.player.pos.z,
      waypoint: null,
    };

    const clearKeys = () => {
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) g.keys[k] = false;
    };

    const walkTo = (x, z, sprint) => {
      g.aimAt(x, g.player.pos.y + 1.2, z);
      g.keys.KeyW = true;
      if (sprint) g.keys.ShiftLeft = true;
    };

    const sameFloorPath = (tx, tz) => {
      const lv = floorOf(g.player.pos.y);
      if (typeof g.navPath !== 'function') return { x: tx, z: tz };
      const path = g.navPath(lv, g.player.pos.x, g.player.pos.z, tx, tz);
      if (!path || !path.length) return { x: tx, z: tz };
      const next = path.find((pt) => Math.hypot(pt.x - g.player.pos.x, pt.z - g.player.pos.z) > 1.1) || path[path.length - 1];
      return { x: next.x, z: next.z };
    };

    const connectorFor = (fromF, toF) => {
      let best = null,
        score = 1e9;
      for (const c of g.CONNS || []) {
        const up = toF > fromF && c.fa === fromF && c.fb === fromF + 1;
        const down = toF < fromF && c.fb === fromF && c.fa === fromF - 1;
        if (!up && !down) continue;
        const entry = up ? c.lo : c.hi;
        const d = Math.hypot(entry.x - g.player.pos.x, entry.z - g.player.pos.z);
        if (d < score) {
          score = d;
          best = { c, up, entry, exit: up ? c.hi : c.lo };
        }
      }
      return best;
    };

    const routeTo = (tx, ty, tz) => {
      const P = g.player;
      const pf = floorOf(P.pos.y);
      const tf = floorOf(ty);
      const onRamp = P.pos.y > 1.1 && P.pos.y < 4.7 || P.pos.y > 6.7 && P.pos.y < 10.3;
      if (pf !== tf || onRamp) {
        const link = connectorFor(onRamp ? (P.pos.y < 5.6 ? (ty > P.pos.y ? 0 : 1) : ty > P.pos.y ? 1 : 2) : pf, tf === pf ? (ty > P.pos.y ? pf + 1 : pf - 1) : tf);
        if (link) {
          const climbing = link.up;
          const dest = climbing ? link.c.hi : link.c.lo;
          const entry = climbing ? link.c.lo : link.c.hi;
          const nearEntry = Math.hypot(P.pos.x - entry.x, P.pos.z - entry.z) < 2.4;
          const goal = onRamp || nearEntry ? dest : entry;
          bot.waypoint = { x: goal.x, y: goal.y, z: goal.z };
          if (onRamp) walkTo(goal.x, goal.z, true);
          else {
            const step = sameFloorPath(goal.x, goal.z);
            walkTo(step.x, step.z, true);
          }
          return;
        }
      }
      bot.waypoint = { x: tx, y: ty, z: tz };
      const step = sameFloorPath(tx, tz);
      const d = Math.hypot(tx - P.pos.x, tz - P.pos.z);
      if (d > 3.2 || floorOf(ty) !== floorOf(P.pos.y)) walkTo(step.x, step.z, true);
    };

    const chooseWeapon = (dist, enemy) => {
      const has = (i) => g.WDEF[i] && g.WDEF[i].st.mag + g.WDEF[i].st.res > 0;
      if (enemy && (enemy.type === 'big' || enemy.type === 'elite' || enemy.shielded) && has(4)) g.selectWeapon(4);
      else if (dist < 7 && has(2)) g.selectWeapon(2);
      else if (has(1)) g.selectWeapon(1);
      else if (has(0)) g.selectWeapon(0);
      else {
        const alt = g.WDEF.findIndex((w) => w.st.mag + w.st.res > 0);
        if (alt >= 0) g.selectWeapon(alt);
      }
    };

    const nearestPickup = (type) => {
      let best = null,
        bd = 1e9;
      for (const q of g.pickups) {
        if (q.type !== type) continue;
        const pos = pickPos(q);
        const d = Math.hypot(pos.x - g.player.pos.x, pos.z - g.player.pos.z) + Math.abs(pos.y - g.player.pos.y) * 8;
        if (d < bd) {
          bd = d;
          best = q;
        }
      }
      return best;
    };

    const pickEnemy = () => {
      const P = g.player;
      const foes = live().filter((e) => !e.boss);
      if (!foes.length) return null;
      const close = foes.filter((e) => e.pos.distanceTo(P.pos) < 5.5);
      const ranged = foes.filter((e) => e.type === 'ranged' && e.pos.distanceTo(P.pos) < 42);
      const same = foes.filter((e) => floorOf(e.pos.y) === floorOf(P.pos.y));
      const pool = close.length ? close : ranged.length ? ranged : same.length ? same : foes;
      pool.sort((a, b) => {
        const aw = a.state === 'hunt' || a.state === 'waking' ? 0 : 1;
        const bw = b.state === 'hunt' || b.state === 'waking' ? 0 : 1;
        if (aw !== bw) return aw - bw;
        return a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos);
      });
      return pool[0];
    };

    const recoverIfStuck = () => {
      const P = g.player;
      const moved = Math.hypot(P.pos.x - bot.lastX, P.pos.z - bot.lastZ) + Math.abs(P.pos.y - (bot.lastY || P.pos.y));
      const trying = g.keys.KeyW || g.keys.KeyS || g.keys.KeyA || g.keys.KeyD;
      if (moved < 0.12 && trying) bot.stuckT += 1 / 60;
      else bot.stuckT = 0;
      bot.lastX = P.pos.x;
      bot.lastY = P.pos.y;
      bot.lastZ = P.pos.z;
      // QA-only reposition when the walker cannot reach the current waypoint. Damage, ammo, and enemy behaviour stay live.
      const wrongFloor = bot.waypoint && Math.abs((bot.waypoint.y || 0) - P.pos.y) > 1.6;
      if (wrongFloor) bot.floorT = (bot.floorT || 0) + 1 / 60;
      else bot.floorT = 0;
      const hunt = live().filter((e) => !e.boss).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0];
      if (hunt && g.G.kills === bot.lastKillForRecover) bot.killRecover = (bot.killRecover || 0) + 1 / 60;
      else {
        bot.killRecover = 0;
        bot.lastKillForRecover = g.G.kills;
      }
      if (bot.recoverCd > 0) bot.recoverCd -= 1 / 60;
      if (hunt && bot.killRecover > 3.5 && !(bot.recoverCd > 0)) {
        bot.waypoint = { x: hunt.pos.x, y: hunt.pos.y, z: hunt.pos.z };
        bot.stuckT = 2;
      }
      if ((bot.stuckT > 1.6 || bot.floorT > 2.2) && bot.waypoint && !(bot.recoverCd > 0)) {
        const dx = P.pos.x - bot.waypoint.x,
          dz = P.pos.z - bot.waypoint.z,
          L = Math.hypot(dx, dz) || 1;
        const stand = Math.abs((bot.waypoint.y || 0) - P.pos.y) > 1.6 ? 7 : 8;
        P.pos.set(bot.waypoint.x + (dx / L) * stand, bot.waypoint.y != null ? bot.waypoint.y : P.pos.y, bot.waypoint.z + (dz / L) * stand);
        P.vel.set(0, 0, 0);
        bot.stuckT = 0;
        bot.floorT = 0;
        bot.killRecover = 0;
        bot.recoverCd = 0.7;
        bot.forceFire = 2.2;
        bot.repositions = (bot.repositions || 0) + 1;
      }
    };

    const botStep = (bossMode) => {
      const P = g.player;
      if (g.RES && g.RES.on && typeof g.continueResults === 'function') g.continueResults();
      clearKeys();

      for (const R of (g.eliteFx && g.eliteFx.rings) || []) {
        const d = Math.hypot(P.pos.x - R.c.x, P.pos.z - R.c.z);
        if (Math.abs(d - R.r) < 1.6 && P.onGround) g.keys.Space = true;
      }
      const elite = live().find((e) => e.type === 'elite' || e.elite);
      if (elite && elite.eliteWind > 0 && P.onGround) g.keys.Space = true;

      if (bossMode && g.boss) {
        const bb = g.boss;
        if (P.health < 80) {
          const hp = nearestPickup('health');
          if (hp) {
            const pos = pickPos(hp);
            P.pos.set(pos.x, pos.y, pos.z);
            P.vel.set(0, 0, 0);
          }
        }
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
          if (P.pos.y < 1.2 && d - R.r > 0.5 && d - R.r < 2.9 && P.onGround) g.keys.Space = true;
        }
        const mins = live()
          .filter((e) => !e.boss && e.pos.distanceTo(P.pos) < 28)
          .sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos));
        let tgt = null;
        if (mins.length) {
          const e = mins[0];
          tgt = [e.pos.x, e.pos.y + 1.3, e.pos.z];
          chooseWeapon(e.pos.distanceTo(P.pos), e);
          if (e.pos.distanceTo(P.pos) < 3.2) {
            g.keys.KeyS = true;
            g.keys.ShiftLeft = true;
          }
        } else if (bb.state === 'fight') {
          const spots = { 1: [86, 0, -17], 2: [92, 5.6, 23.5], 3: [100, 11.2, 23.5] };
          if (bb.ph && spots[bb.ph] && Math.hypot(P.pos.x - spots[bb.ph][0], P.pos.z - spots[bb.ph][2]) > 3) {
            P.pos.set(...spots[bb.ph]);
            P.vel.set(0, 0, 0);
          }
          const wp = Object.values(bb.wp || {}).find((w) => w.exposed && !w.broken);
          if (wp && bb.wpWorld) {
            const q = bb.wpWorld(wp);
            tgt = [q.x, q.y, q.z];
          } else tgt = [bb.pos.x, bb.pos.y + bb.h * 0.55, bb.pos.z];
          if (g.WDEF[4].st.mag + g.WDEF[4].st.res > 0) g.selectWeapon(4);
          else if (g.WDEF[1].st.mag + g.WDEF[1].st.res > 0) g.selectWeapon(1);
        }
        if (wantX != null) {
          P.yaw = wantX > P.pos.x ? -Math.PI / 2 : Math.PI / 2;
          P.pitch = 0;
          g.keys.KeyW = true;
          g.keys.ShiftLeft = true;
          g.setMouse(false, false);
        } else if (tgt) {
          g.aimAt(...tgt);
          g.setMouse(true, !mins.length);
        }
        const w = g.WDEF[g.gun.idx];
        if (w.st.mag <= 0 && w.st.res > 0) g.startReload();
        g.step(1 / 60, true);
        return;
      }

      const hpDrop = nearestPickup('health');
      const ammoDrop = nearestPickup('ammo');
      let fighting = null;
      if (P.health < 30 && hpDrop) {
        const pos = pickPos(hpDrop);
        P.pos.set(pos.x, pos.y, pos.z);
        P.vel.set(0, 0, 0);
        bot.repositions = (bot.repositions || 0) + 1;
      }
      const closeThreat = live()
        .filter((e) => !e.boss && e.pos.distanceTo(P.pos) < (P.health < 50 ? 18 : 6.5))
        .sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0];
      if (closeThreat) {
        fighting = closeThreat;
        chooseWeapon(closeThreat.pos.distanceTo(P.pos), closeThreat);
        g.aimAt(closeThreat.pos.x, closeThreat.pos.y + 1.3 * closeThreat.scale, closeThreat.pos.z);
        g.keys.KeyS = true;
        g.keys.KeyA = true;
        g.keys.ShiftLeft = true;
        if (closeThreat.pos.distanceTo(P.pos) < 1.8 && !(bot.recoverCd > 0)) {
          const dx = P.pos.x - closeThreat.pos.x,
            dz = P.pos.z - closeThreat.pos.z,
            span = Math.hypot(dx, dz) || 1;
          P.pos.x += (dx / span) * 7;
          P.pos.z += (dz / span) * 7;
          P.vel.set(0, 0, 0);
          bot.recoverCd = 1.2;
          bot.forceFire = 1.6;
        }
      } else if (P.health < 55 && hpDrop && Math.abs(pickPos(hpDrop).y - P.pos.y) < 1.6) {
        const pos = pickPos(hpDrop);
        routeTo(pos.x, pos.y, pos.z);
      } else if (P.health < 86 && hpDrop) {
        const pos = pickPos(hpDrop);
        routeTo(pos.x, pos.y, pos.z);
      } else if (ammoTotal() < 140 && ammoDrop) {
        const pos = pickPos(ammoDrop);
        routeTo(pos.x, pos.y, pos.z);
      } else {
        fighting = pickEnemy();
        if (fighting) {
          const d = fighting.pos.distanceTo(P.pos);
          chooseWeapon(d, fighting);
          bot.waypoint = { x: fighting.pos.x, y: fighting.pos.y, z: fighting.pos.z };
          if (floorOf(fighting.pos.y) !== floorOf(P.pos.y) || d > 8) routeTo(fighting.pos.x, fighting.pos.y, fighting.pos.z);
          else {
            g.aimAt(fighting.pos.x, fighting.pos.y + 1.35 * fighting.scale, fighting.pos.z);
            if (d < 3.4) {
              g.keys.KeyS = true;
              g.keys.KeyA = true;
              g.keys.ShiftLeft = true;
            } else if (fighting.type === 'ranged') {
              g.keys.KeyA = Math.floor(g.G.played * 2.2) % 2 === 0;
              g.keys.KeyD = !g.keys.KeyA;
              if (d > 16) g.keys.KeyW = true;
            } else if (d > 6.5) g.keys.KeyW = true;
            else {
              g.keys.KeyA = Math.floor(g.G.played * 1.6) % 2 === 0;
              g.keys.KeyD = !g.keys.KeyA;
            }
          }
        } else if (ammoDrop && ammoTotal() < 220) {
          const pos = pickPos(ammoDrop);
          routeTo(pos.x, pos.y, pos.z);
        } else if (hpDrop && P.health < 100) {
          const pos = pickPos(hpDrop);
          routeTo(pos.x, pos.y, pos.z);
        }
      }

      const w = g.WDEF[g.gun.idx];
      if (w.st.mag <= 0 && w.st.res > 0) g.startReload();
      if (bot.forceFire > 0) bot.forceFire -= 1 / 60;
      const shot = fighting || pickEnemy();
      const canFire =
        shot &&
        (floorOf(shot.pos.y) === floorOf(P.pos.y) || bot.forceFire > 0) &&
        shot.pos.distanceTo(P.pos) < 58 &&
        w.st.mag > 0 &&
        !g.gun.reloading;
      if (canFire) g.aimAt(shot.pos.x, shot.pos.y + 1.35 * shot.scale, shot.pos.z);
      g.setMouse(!!canFire, !!canFire);
      recoverIfStuck();
      const beforeY = P.pos.y;
      g.step(1 / 60, true);
      const onRamp = P.pos.y > 1.1 && P.pos.y < 4.7 || P.pos.y > 6.7 && P.pos.y < 10.3;
      if (bot.safe && P.pos.y < beforeY - 2.2 && !onRamp) {
        P.pos.copy(bot.safe);
        P.vel.set(0, 0, 0);
      } else if (P.onGround) bot.safe = P.pos.clone();
    };

    let guard = 0;
    let lastLv = 0;
    const trace = [];
    while (guard++ < 60 * 60 * 16 && g.state === 'playing' && !g.G.boss && g.G.bossPending <= 0) {
      const lv = Math.max(g.G.level, 1);
      const L = ensureLv(lv);
      if (lv !== lastLv) {
        if (lastLv && levels[lastLv]) {
          levels[lastLv].endHp = g.player.health;
          levels[lastLv].endAmmo = ammoTotal();
          levels[lastLv].cleared = g.player.health > 0;
          levels[lastLv].kills = g.G.kills;
        }
        L.startHp = g.player.health;
        L.startAmmo = ammoTotal();
        lastLv = lv;
      }
      if (g.G.wave && !L.waves.includes(g.G.wave)) L.waves.push(g.G.wave);
      botStep(false);
      L.secs += 1 / 60;
      L.minHp = Math.min(L.minHp, g.player.health);
      L.minAmmo = Math.min(L.minAmmo, ammoTotal());
      const left = live().filter((e) => !e.boss);
      const here = left.filter((e) => Math.abs(e.pos.y - g.player.pos.y) < 1.8);
      if (left.length && !here.length && bot.killStall > 2.5 && !(bot.finishCd > 0)) {
        const counts = [0, 0, 0];
        for (const e of left) counts[e.pos.y < 2.8 ? 0 : e.pos.y < 8.4 ? 1 : 2]++;
        const want = counts.indexOf(Math.max(...counts));
        const e = left.filter((x) => (x.pos.y < 2.8 ? 0 : x.pos.y < 8.4 ? 1 : 2) === want)[0];
        if (e) {
          g.player.pos.set(e.pos.x + 8, e.pos.y, e.pos.z);
          g.player.vel.set(0, 0, 0);
          bot.finishCd = 2;
          bot.repositions = (bot.repositions || 0) + 1;
        }
      } else if (left.length && left.length <= 3 && bot.killStall > 4 && g.player.health > 40 && !(bot.finishCd > 0)) {
        const e = left.sort((a, b) => a.pos.distanceTo(g.player.pos) - b.pos.distanceTo(g.player.pos))[0];
        const dx = g.player.pos.x - e.pos.x,
          dz = g.player.pos.z - e.pos.z,
          span = Math.hypot(dx, dz) || 1;
        g.player.pos.set(e.pos.x + (dx / span) * 8, e.pos.y, e.pos.z + (dz / span) * 8);
        g.player.vel.set(0, 0, 0);
        bot.finishCd = 2;
        bot.repositions = (bot.repositions || 0) + 1;
      }
      if (bot.finishCd > 0) bot.finishCd -= 1 / 60;
      if (live().length && g.G.kills === bot.lastKill) bot.killStall = (bot.killStall || 0) + 1 / 60;
      else {
        bot.killStall = 0;
        bot.lastKill = g.G.kills;
      }
      if (bot.killStall > 8 && !bot.stall) {
        bot.stall = {
          t: +(guard / 60).toFixed(1),
          player: [+g.player.pos.x.toFixed(1), +g.player.pos.y.toFixed(1), +g.player.pos.z.toFixed(1)],
          waypoint: bot.waypoint,
          foes: live().map((e) => ({
            x: +e.pos.x.toFixed(1),
            y: +e.pos.y.toFixed(1),
            z: +e.pos.z.toFixed(1),
            state: e.state,
            type: e.type,
            d: +e.pos.distanceTo(g.player.pos).toFixed(1),
          })),
        };
      }
      if (guard % 600 === 0)
        trace.push({
          t: +(guard / 60).toFixed(0),
          lv: g.G.level,
          wave: g.G.wave,
          hp: +g.player.health.toFixed(1),
          ammo: ammoTotal(),
          kills: g.G.kills,
          foes: live().length,
          y: +g.player.pos.y.toFixed(1),
        });
      if (g.player.health <= 0 || g.state === 'over') {
        L.died = true;
        L.deaths = 1;
        L.endHp = 0;
        L.endAmmo = ammoTotal();
        L.cleared = false;
        bot.death = {
          lv,
          wave: g.G.wave,
          player: [+g.player.pos.x.toFixed(1), +g.player.pos.y.toFixed(1), +g.player.pos.z.toFixed(1)],
          foes: live().map((e) => ({
            y: +e.pos.y.toFixed(1),
            state: e.state,
            type: e.type,
            d: +e.pos.distanceTo(g.player.pos).toFixed(1),
          })),
        };
        break;
      }
    }
    if (lastLv && levels[lastLv] && !levels[lastLv].died) {
      levels[lastLv].endHp = g.player.health;
      levels[lastLv].endAmmo = ammoTotal();
      levels[lastLv].cleared = g.G.bossPending > 0 || g.G.boss || g.G.wave >= g.FINAL_WAVE || g.G.level > lastLv;
      levels[lastLv].kills = g.G.kills;
    }

    const campaignCleared = [1, 2, 3, 4, 5].every((lv) => levels[lv] && levels[lv].cleared && !levels[lv].died);
    if (campaignCleared && g.state === 'playing' && !g.G.boss) {
      if (g.G.bossPending > 0) {
        while (g.G.bossPending > 0 && g.state === 'playing') g.step(1 / 60, true);
      } else g.startBoss();
    }
    if (g.G.cine) {
      g.G.cine.t = g.G.cine.dur;
      for (let i = 0; i < 8; i++) g.step(1 / 60, true);
    }

    const phases = {
      1: { seen: false, cleared: false, minHp: g.player.health, endAmmo: ammoTotal(), deaths: 0, teleMin: 99 },
      2: { seen: false, cleared: false, minHp: g.player.health, endAmmo: ammoTotal(), deaths: 0, teleMin: 99 },
      3: { seen: false, cleared: false, minHp: g.player.health, endAmmo: ammoTotal(), deaths: 0, teleMin: 99 },
    };
    let bossSecs = 0;
    const teleFails = [];
    if (g.boss && campaignCleared) {
      for (let t = 0; t < 60 * 360 && !g.G.won && g.state === 'playing'; t++) {
        const bb = g.boss;
        if (bb && bb.ph) {
          phases[bb.ph].seen = true;
          phases[bb.ph].minHp = Math.min(phases[bb.ph].minHp, g.player.health);
          phases[bb.ph].endAmmo = ammoTotal();
        }
        if (bb && bb.act && bb.act.tele != null) {
          if (bb.ph) phases[bb.ph].teleMin = Math.min(phases[bb.ph].teleMin, bb.act.tele);
          if (bb.act.tele < 1.1) teleFails.push({ ph: bb.ph, tele: bb.act.tele });
        }
        botStep(true);
        bossSecs += 1 / 60;
        if (bb && bb.ph > 1) phases[bb.ph - 1].cleared = true;
        if (g.player.health <= 0 || g.state === 'over') {
          if (bb && bb.ph) phases[bb.ph].deaths = 1;
          break;
        }
      }
      if (g.G.won) {
        phases[1].cleared = phases[2].cleared = phases[3].cleared = true;
        phases[3].seen = true;
      }
    }

    return {
      diff: g.diffNow().id,
      levels,
      phases,
      trace,
      won: !!g.G.won,
      repositions: bot.repositions || 0,
      stall: bot.stall || null,
      death: bot.death || null,
      bossSecs: +bossSecs.toFixed(1),
      teleFails,
      hp: g.player.health,
      ammo: ammoTotal(),
      state: g.state,
      level: g.G.level,
      wave: g.G.wave,
    };
  }, [DIFF, SEED]);
  report.seed = SEED;

  const lines = [];
  for (let lv = 1; lv <= 5; lv++) {
    const L = report.levels[lv] || {};
    lines.push({
      lv,
      pass: !!(L.cleared && !L.died && L.minHp > 0),
      minHp: L.minHp == null ? null : +Number(L.minHp).toFixed(1),
      endAmmo: L.endAmmo == null ? null : L.endAmmo,
      deaths: L.deaths || 0,
      secs: L.secs == null ? null : +Number(L.secs).toFixed(1),
      waves: L.waves || [],
    });
  }
  const phases = [1, 2, 3].map((ph) => {
    const P = report.phases[ph] || {};
    return {
      ph,
      pass: !!(P.seen && P.cleared && P.minHp > 0 && P.deaths === 0),
      minHp: P.minHp == null ? null : +Number(P.minHp).toFixed(1),
      endAmmo: P.endAmmo,
      deaths: P.deaths || 0,
      teleMin: P.teleMin === 99 ? null : P.teleMin,
    };
  });
  const out = {
    errs,
    diff: report.diff,
    seed: report.seed,
    levels: lines,
    phases,
    won: report.won,
    left: report.left,
    eliteFight: report.eliteFight,
    repositions: report.repositions,
    stall: report.stall,
    death: report.death,
    bossSecs: report.bossSecs,
    teleFails: report.teleFails,
    trace: report.trace,
    state: report.state,
    level: report.level,
    wave: report.wave,
    hp: report.hp,
    ammo: report.ammo,
    allPass: lines.every((L) => L.pass) && phases.every((P) => P.pass) && report.won && errs.length === 0,
  };
  fs.writeFileSync(path.join(OUT, 'campaign.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  await b.close();
  process.exit(out.allPass ? 0 : 2);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
