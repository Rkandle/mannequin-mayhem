// Remaining visual-regression checklist pass against the built beta.
// Run: node src/qa_remain.js <outdir>
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2] || '/opt/cursor/artifacts/qa/remain';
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
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('page: ' + e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 240));
  });
  const url = 'file://' + path.resolve('/workspace/index.html') + '?debug';
  await p.goto(url, { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });

  const hideHud = async () => {
    await p.evaluate(() => {
      for (const id of ['hud', 'banner', 'crosshair', 'title', 'bossHud', 'bossWarn', 'bossCard']) {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      }
    });
  };

  const data = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    g.scene.updateMatrixWorld(true);

    const slabs = (g.SLABS || []).map((s) => ({
      x0: s[0],
      x1: s[1],
      y0: s[2],
      y1: s[3],
      z0: s[4],
      z1: s[5],
      kind: s[6],
    }));
    const palms = (g.TREE_TOPS || []).map((t) => ({
      x: t[0],
      z: t[1],
      y: t[2],
      top: +t[3].toFixed(2),
      x0: t[4],
      x1: t[5],
      z0: t[6],
      z1: t[7],
    }));
    const palmHits = [];
    for (const t of palms) {
      for (const s of slabs) {
        if (s.kind === 'ceil') continue;
        const overlap =
          t.x0 < s.x1 - 0.05 &&
          t.x1 > s.x0 + 0.05 &&
          t.z0 < s.z1 - 0.05 &&
          t.z1 > s.z0 + 0.05 &&
          t.top > s.y0 + 0.02 &&
          t.y + 1.2 < s.y1;
        if (overlap) {
          palmHits.push({ x: t.x, z: t.z, y: t.y, top: t.top, slabY0: +s.y0.toFixed(2) });
          break;
        }
      }
    }

    const benches = [];
    g.scene.traverse((o) => {
      if (!o.isGroup) return;
      if (!o.children.some((c) => c.userData && String(c.userData.blenderFurniture || '').startsWith('bench:')))
        return;
      const ry = o.rotation.y;
      benches.push({
        x: +o.position.x.toFixed(2),
        y: +o.position.y.toFixed(2),
        z: +o.position.z.toFixed(2),
        ry: +ry.toFixed(2),
        fx: +Math.sin(ry).toFixed(2),
        fz: +Math.cos(ry).toFixed(2),
      });
    });

    const kiosks = (g.KIOSKS || []).map((k) => {
      let minWall = 99;
      const hx = (Math.abs(Math.sin(k.ry)) > 0.5 ? k.short : k.long) / 2;
      const hz = (Math.abs(Math.sin(k.ry)) > 0.5 ? k.long : k.short) / 2;
      for (const s of g.solids || []) {
        if (s[3] - s[2] < 1.2) continue;
        const cx = (s[0] + s[1]) / 2,
          cz = (s[4] + s[5]) / 2;
        if (Math.hypot(cx - k.x, cz - k.z) < 0.4) continue;
        const dx = Math.max(s[0] - (k.x + hx), k.x - hx - s[1], 0);
        const dz = Math.max(s[4] - (k.z + hz), k.z - hz - s[5], 0);
        const gap = Math.hypot(dx, dz);
        if (gap < minWall) minWall = gap;
      }
      return {
        x: k.x,
        z: k.z,
        y: k.y,
        ry: +k.ry.toFixed(2),
        minSolid: +minWall.toFixed(2),
      };
    });

    const seats = [],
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
    const chairs = [];
    const S = seats[0],
      B = backs[0];
    if (S && B)
      for (let i = 0; i < S.count; i++) {
        S.getMatrixAt(i, m4);
        const sp = new THREE.Vector3().setFromMatrixPosition(m4);
        const e = m4.elements;
        const face = new THREE.Vector2(e[8], e[10]).normalize();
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
        const bk = new THREE.Vector2(bp.x - sp.x, bp.z - sp.z);
        const bkLen = bk.length();
        bk.normalize();
        chairs.push({
          x: +sp.x.toFixed(2),
          z: +sp.z.toFixed(2),
          dot: +face.dot(toT).toFixed(3),
          backDot: bkLen > 0.05 ? +bk.dot(toT).toFixed(3) : -1,
          tableDist: +bd.toFixed(2),
          tipped: sp.y < 0.3,
        });
      }

    let hiddenPlantersVisible = 0,
      hiddenPlanters = 0,
      coverBlocks = 0,
      flyerVisible = 0;
    g.scene.traverse((o) => {
      if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry') {
        const q = o.geometry.parameters;
        if (q && Math.abs(q.width - 3) < 0.01 && Math.abs(q.height - 0.9) < 0.01 && Math.abs(q.depth - 3) < 0.01) {
          hiddenPlanters++;
          if (o.visible) hiddenPlantersVisible++;
        }
        if (
          q &&
          Math.abs(q.width - 1) < 0.01 &&
          Math.abs(q.height - 1) < 0.01 &&
          Math.abs(q.depth - 1) < 0.01 &&
          o.visible &&
          o.position.y < 0.5 &&
          o.scale.y < 0.5
        )
          coverBlocks++;
      }
      if (o.isInstancedMesh && o.geometry && o.geometry.type === 'PlaneGeometry') {
        const q = o.geometry.parameters;
        if (q && Math.abs(q.width - 0.3) < 0.01 && Math.abs(q.height - 0.21) < 0.01 && o.visible)
          flyerVisible += o.count;
      }
    });

    const signs = [];
    for (const m of g.SIGN_MESHES || []) {
      const wp = new THREE.Vector3();
      m.getWorldPosition(wp);
      signs.push({
        name: m.userData.signName || '',
        kind: m.userData.signKind || '',
        x: +wp.x.toFixed(2),
        y: +wp.y.toFixed(2),
        z: +wp.z.toFixed(2),
      });
    }
    const want = ['BE KIND REWIND', 'RADIO ROCKET', 'AEROBICS PLUS', 'BELMONT & CO.', 'GRAND MERCANTILE', 'BURGER BARON'];
    const named = {};
    for (const n of want) named[n] = signs.filter((s) => s.name === n);

    const cinemaDoors = [];
    g.scene.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.geometry.type !== 'PlaneGeometry') return;
      const q = o.geometry.parameters;
      if (!q) return;
      if (Math.abs(q.width - 0.7) < 0.05 && Math.abs(q.height - 0.7) < 0.05 && o.position.y > 13 && o.position.x < -100) {
        cinemaDoors.push({ x: +o.position.x.toFixed(2), y: +o.position.y.toFixed(2), z: +o.position.z.toFixed(2) });
      }
    });
    cinemaDoors.sort((a, b) => a.z - b.z);

    const hangSigns = [];
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (Math.abs(o.position.y - 13.4) < 0.2 && (Math.abs(o.position.x - 64) < 0.2 || Math.abs(o.position.x - 118) < 0.2)) {
        hangSigns.push({
          x: +o.position.x.toFixed(2),
          y: +o.position.y.toFixed(2),
          z: +o.position.z.toFixed(2),
        });
      }
    });

    const signAudit = typeof g.auditSigns === 'function' ? g.auditSigns() : null;
    const flickCount = typeof FLICK_SIGNS !== 'undefined' ? FLICK_SIGNS.length : null;

    return {
      palmHits,
      palmCount: palms.length,
      benches,
      kiosks,
      chairs: {
        n: chairs.length,
        minDot: chairs.length ? Math.min(...chairs.map((c) => c.dot)) : null,
        maxBack: chairs.filter((c) => !c.tipped).length
          ? Math.max(...chairs.filter((c) => !c.tipped).map((c) => c.backDot))
          : null,
        bad: chairs.filter((c) => c.dot < 0.97 || (!c.tipped && c.backDot > -0.9)),
      },
      hiddenPlanters,
      hiddenPlantersVisible,
      coverBlocks,
      flyerVisible,
      named,
      cinemaDoors,
      hangSigns,
      signAudit,
      flickCount,
      photoBooths: (g.PHOTO_BOOTHS || []).map((b) => ({ x: b.x, z: b.z, y: b.y })),
    };
  });

  await hideHud();

  const shot = async (name, cam) => {
    await p.evaluate((cam) => {
      const g = __game;
      g.camera.position.set(cam[0], cam[1], cam[2]);
      g.camera.lookAt(cam[3], cam[4], cam[5]);
      g.camera.updateMatrixWorld(true);
      g.doRender();
    }, cam);
    await p.screenshot({ path: path.join(OUT, name + '.png') });
  };

  const findSign = (name) => (data.named[name] && data.named[name][0]) || null;
  const radio = findSign('RADIO ROCKET');
  const rewind = findSign('BE KIND REWIND');
  const aerobics = findSign('AEROBICS PLUS');
  const belmont = findSign('BELMONT & CO.');
  const merc = findSign('GRAND MERCANTILE');
  const burger = findSign('BURGER BARON');

  const views = [
    ['rubble-floor', [8, 1.6, 4, 16, 0.2, 8]],
    ['rubble-wing-n', [0, 1.6, 50, 8, 0.2, 56]],
    ['food-court-signs', [90, 8.5, 0, 90, 13.2, 0]],
    ['food-court-sign-64', [64, 10.5, 8, 64, 13.4, 0]],
    ['food-court-sign-118', [118, 10.5, 8, 118, 13.4, 0]],
    ['tipped-table', [64, 1.7, -4.2, 64, 0.55, -7.3]],
    ['tipped-table-side', [61.2, 1.5, -7.3, 64, 0.5, -7.3]],
    ['kiosk-wing-n-a', [4.4, 1.7, 56, 0, 1.4, 56]],
    ['kiosk-wing-n-b', [-4.4, 1.7, 56, 0, 1.4, 56]],
    ['kiosk-wing-s-a', [-39.6, 1.7, -56, -44, 1.4, -56]],
    ['kiosk-wing-s-b', [-48.4, 1.7, -56, -44, 1.4, -56]],
    ['cinema-doors', [-107.2, 13.4, 0, -111.6, 13.5, 0]],
    ['cinema-door-1', [-107.2, 13.4, -14, -111.6, 13.5, -14]],
    ['cinema-door-8', [-107.2, 13.4, 14, -111.6, 13.5, 14]],
    ['carousel', [96, 2.2, 10, 96, 2.8, 0]],
    ['carousel-wires', [96, 2.6, 7.4, 96, 3.15, 4.2]],
    ['carousel-under', [96, 1.55, 8.4, 96, 3.8, 0]],
    ['carousel-ceiling', [96, 2.0, 0.2, 96, 12, 0]],
    ['car-rear-tire', [-23.6, 0.7, -18.4, -21.4, 0.35, -20]],
    ['gap-l2-south-120', [120, 7.35, -22.4, 120, 6.5, -25.4]],
    ['gap-l2-north-34', [34, 7.35, 22.4, 34, 6.5, 25.4]],
    ['gap-l3-south-120', [120, 12.95, -22.4, 120, 12.1, -25.4]],
    ['escalator-landing-n', [-9, 1.7, 30.5, -9, 0.5, 34]],
    ['escalator-landing-s', [-35, 1.7, -30.5, -35, 0.5, -34]],
    ['escalator-top-n', [-9, 6.3, 36, -9, 5.7, 40]],
    ['palm-l2-balcony', [-86, 7.3, 22.2, -86, 8.6, 25.4]],
    ['fountain-nozzles', [-26.4, 1.25, 1.8, -30, 1.05, 0]],
    ['fountain-approach-far', [-30, 1.7, 18, -30, 1.2, 0]],
    ['planter-rim', [-60, 1.15, 13.6, -60, 0.55, 12]],
    ['storefront-flicker-a', [16, 1.7, 24, 16, 3.2, 29.6]],
    ['ceiling-l2', [16, 7.2, 24, 16, 10.6, 24]],
    ['ceiling-fluorescent', [8, 1.7, 0, 8, 16.5, 0]],
  ];
  if (radio) {
    const zOff = radio.z > 0 ? -4.2 : 4.2;
    views.push(['radio-rocket', [radio.x, radio.y - 0.4, radio.z + zOff, radio.x, radio.y, radio.z]]);
    views.push(['radio-rocket-above', [radio.x, radio.y + 1.4, radio.z + zOff, radio.x, radio.y + 1.6, radio.z]]);
  }
  if (rewind) {
    const zOff = rewind.z > 0 ? -5.5 : 5.5;
    views.push(['be-kind-rewind', [rewind.x, 1.7, rewind.z + zOff, rewind.x, 2.4, rewind.z]]);
    views.push(['be-kind-benches', [rewind.x, 1.6, rewind.z + zOff * 0.55, rewind.x, 0.55, rewind.z + zOff * 0.25]]);
  }
  if (aerobics) {
    const zOff = aerobics.z > 0 ? -3.6 : 3.6;
    views.push(['aerobics-sign', [aerobics.x, 1.7, aerobics.z + zOff, aerobics.x, 3.2, aerobics.z]]);
    views.push(['bench-aerobics-front', [-52, 1.55, 11.6, -52, 0.55, 14]]);
    views.push(['bench-aerobics-back', [-52, 1.55, 16.4, -52, 0.55, 14]]);
  }
  if (belmont) views.push(['anchor-belmont', [belmont.x, 1.8, belmont.z - 8, belmont.x, belmont.y, belmont.z]]);
  if (merc) views.push(['anchor-mercantile', [merc.x, 1.8, merc.z + 8, merc.x, merc.y, merc.z]]);
  if (burger) views.push(['burger-baron', [burger.x, 1.7, burger.z > 0 ? burger.z - 8 : burger.z + 8, burger.x, burger.y, burger.z]]);

  for (const [name, cam] of views) await shot(name, cam);

  // flicker pair: same storefront after advancing time
  await p.evaluate(() => {
    const g = __game;
    for (let i = 0; i < 90; i++) g.step(1 / 60, true);
  });
  await shot('storefront-flicker-b', [16, 1.7, 24, 16, 3.2, 29.6]);
  await p.evaluate(() => {
    const g = __game;
    for (let i = 0; i < 90; i++) g.step(1 / 60, true);
  });
  await shot('ceiling-fluorescent-b', [8, 1.7, 0, 8, 16.5, 0]);

  const signFlicker = await p.evaluate(() => {
    const g = __game;
    const samples = [];
    const faces = [];
    g.scene.traverse((o) => {
      if (o.userData && o.userData.face && o.userData.face.material && o.userData.face.material.emissiveIntensity != null)
        faces.push(o.userData.face);
    });
    for (let k = 0; k < 8; k++) {
      for (let i = 0; i < 20; i++) g.step(1 / 60, true);
      samples.push(faces.slice(0, 12).map((f) => +f.material.emissiveIntensity.toFixed(3)));
    }
    const flat = samples.flat();
    return {
      faces: faces.length,
      min: flat.length ? Math.min(...flat) : null,
      max: flat.length ? Math.max(...flat) : null,
      samples: samples.slice(0, 3),
    };
  });

  // every bench from its rendered front
  const benchShots = [];
  for (let i = 0; i < data.benches.length; i++) {
    const bch = data.benches[i];
    const tag = 'bench-' + String(i).padStart(2, '0');
    await shot(tag + '-front', [bch.x + bch.fx * 2.4, bch.y + 1.45, bch.z + bch.fz * 2.4, bch.x, bch.y + 0.55, bch.z]);
    await shot(tag + '-context', [
      bch.x + bch.fx * 3.6 + bch.fz * 1.8,
      bch.y + 1.75,
      bch.z + bch.fz * 3.6 - bch.fx * 1.8,
      bch.x,
      bch.y + 0.6,
      bch.z,
    ]);
    benchShots.push({ i, ...bch, shots: [tag + '-front', tag + '-context'] });
  }

  const collision = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    for (const e of g.enemies.slice()) g.scene.remove(e.root);
    g.enemies.length = 0;
    const clearKeys = () => {
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft']) g.keys[k] = false;
    };
    const walkAt = (sx, sy, sz, tx, tz, frames, jump) => {
      g.player.pos.set(sx, sy, sz);
      g.player.vel.set(0, 0, 0);
      g.player.onGround = true;
      g.player.health = 100;
      clearKeys();
      g.keys.KeyW = true;
      let minD = 99;
      for (let i = 0; i < frames; i++) {
        g.player.yaw = Math.atan2(-(tx - g.player.pos.x), -(tz - g.player.pos.z));
        g.player.pitch = 0;
        g.keys.Space = jump && i % 24 < 3;
        g.step(1 / 60, true);
        minD = Math.min(minD, Math.hypot(g.player.pos.x - tx, g.player.pos.z - tz));
      }
      clearKeys();
      return {
        minD: +minD.toFixed(2),
        end: [+g.player.pos.x.toFixed(2), +g.player.pos.y.toFixed(2), +g.player.pos.z.toFixed(2)],
      };
    };

    const fountain = [];
    for (const [name, ang] of [
      ['east', 0],
      ['west', Math.PI],
      ['north', Math.PI / 2],
      ['south', -Math.PI / 2],
    ]) {
      fountain.push({
        name,
        ...walkAt(-30 + 10 * Math.cos(ang), 0, 10 * Math.sin(ang), -30, 0, 360, true),
      });
    }

    const palm = walkAt(-60, 0, 16.5, -60, 12, 240, true);
    g.player.pos.set(-60, 0, 14.4);
    g.player.vel.set(0, 0, 0);
    clearKeys();
    g.keys.KeyW = true;
    let loopMin = 99,
      loopMax = 0;
    for (let i = 0; i < 480; i++) {
      const ang = (i / 480) * Math.PI * 2;
      const tx = -60 + Math.cos(ang) * 2.3,
        tz = 12 + Math.sin(ang) * 2.3;
      g.player.yaw = Math.atan2(-(tx - g.player.pos.x), -(tz - g.player.pos.z));
      g.step(1 / 60, true);
      const d = Math.hypot(g.player.pos.x + 60, g.player.pos.z - 12);
      loopMin = Math.min(loopMin, d);
      loopMax = Math.max(loopMax, d);
    }
    clearKeys();

    const e = g.spawnAt(-50, 0, 0);
    const mannequin = walkAt(-54, 0, 0, -50, 0, 240, false);
    const mannequinDist = e ? +Math.hypot(g.player.pos.x - e.pos.x, g.player.pos.z - e.pos.z).toFixed(2) : null;

    g.player.pos.set(16, 5.6, 23.2);
    g.player.vel.set(0, 0, 0);
    g.aimAt(16, 4.2, 10);
    let nade = null;
    try {
      g.selectWeapon(5);
      g.fire();
      for (let i = 0; i < 12; i++) g.step(1 / 60, true);
      const last = (g.nades || [])[g.nades.length - 1];
      nade = last
        ? {
            x: +last.pos.x.toFixed(2),
            y: +last.pos.y.toFixed(2),
            z: +last.pos.z.toFixed(2),
            distToPlayer: +last.pos.distanceTo(g.player.pos).toFixed(2),
          }
        : { spawned: (g.nades || []).length };
    } catch (err) {
      nade = { error: String(err) };
    }

    // escalator top: walk onto the north-wing landing from the ramp
    const escTop = walkAt(-9, 0, 28, -9, 40, 420, false);

    // mannequin on atrium stairs / photo booth
    const booth = (g.PHOTO_BOOTHS || [])[0];
    let boothStuck = null;
    if (booth) {
      const m = g.spawnAt(booth.x + 2.2, booth.y, booth.z, { type: 'normal' });
      if (m) {
        m.state = 'chase';
        m.wakeTimer = 0;
        g.player.pos.set(booth.x - 3, booth.y, booth.z);
        const start = [m.pos.x, m.pos.z];
        for (let i = 0; i < 360; i++) g.step(1 / 60, true);
        boothStuck = {
          moved: +Math.hypot(m.pos.x - start[0], m.pos.z - start[1]).toFixed(2),
          end: [+m.pos.x.toFixed(2), +m.pos.y.toFixed(2), +m.pos.z.toFixed(2)],
        };
      }
    }

    return {
      fountain,
      palm,
      planterLoop: { loopMin: +loopMin.toFixed(2), loopMax: +loopMax.toFixed(2) },
      mannequin,
      mannequinDist,
      nade,
      escTop,
      boothStuck,
    };
  });

  // weapons in first person
  const weapons = ['rifle', 'ak', 'shotgun', 'pistol', 'sniper', 'gl'];
  for (let i = 0; i < weapons.length; i++) {
    await p.evaluate((i) => {
      const g = __game;
      g.startGame(true);
      g.G.startDelay = 1e9;
      g.player.pos.set(-62, 0, 0);
      g.player.yaw = -Math.PI / 2;
      g.player.pitch = 0;
      g.selectWeapon(i);
      g.drawW(true);
      for (let k = 0; k < 12; k++) g.step(1 / 60, true);
      const hud = document.getElementById('hud');
      if (hud) hud.style.display = '';
      g.doRender();
    }, i);
    await p.screenshot({ path: path.join(OUT, 'weapon-' + weapons[i] + '.png') });
  }
  await p.evaluate(() => {
    const g = __game;
    g.keys.ShiftLeft = true;
    g.keys.KeyW = true;
    for (let k = 0; k < 30; k++) g.step(1 / 60, true);
    g.fire();
    for (let k = 0; k < 8; k++) g.step(1 / 60, true);
    g.doRender();
  });
  await p.screenshot({ path: path.join(OUT, 'weapon-sprint-fire.png') });
  await p.evaluate(() => {
    const g = __game;
    g.keys.ShiftLeft = false;
    g.keys.KeyW = false;
    g.selectWeapon(4);
    g.keys.Mouse = false;
    for (let k = 0; k < 8; k++) g.step(1 / 60, true);
    g.doRender();
  });
  await p.screenshot({ path: path.join(OUT, 'weapon-sniper-hip.png') });

  // controls menu in a small window, from the title screen
  await p.evaluate(() => {
    const g = __game;
    if (typeof quitToTitle === 'function') quitToTitle();
  });
  await p.goto(url, { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });
  await p.setViewportSize({ width: 640, height: 400 });
  await p.click('#ctrlBtn');
  await p.waitForTimeout(300);
  const controls = await p.evaluate(() => {
    const el = document.getElementById('controls');
    return {
      show: !!(el && el.classList.contains('show')),
      scrollHeight: el ? el.scrollHeight : 0,
      clientHeight: el ? el.clientHeight : 0,
      overflowY: el ? getComputedStyle(el).overflowY : '',
      caption: !!document.querySelector('#bossCaption, #colossusCaption, .pa-sub, #paSub'),
    };
  });
  await p.screenshot({ path: path.join(OUT, 'controls-small.png') });
  await p.evaluate(() => {
    const el = document.getElementById('controls');
    if (el) el.scrollTop = el.scrollHeight;
  });
  await p.screenshot({ path: path.join(OUT, 'controls-small-scrolled.png') });
  await p.setViewportSize({ width: 1280, height: 720 });

  // intro kiosk pass
  await p.goto(url, { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });
  await p.click('#playBtn');
  await p.waitForFunction(() => window.__game && __game.state === 'intro', null, { timeout: 30000 }).catch(() => {});
  const intro = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    const samples = [];
    for (let t = 0; t < 42; t += 0.25) {
      for (let i = 0; i < 15; i++) g.step(1 / 60, true);
      const x = g.camera.position.x,
        y = g.camera.position.y,
        z = g.camera.position.z;
      if (x > -86 && x < -64) samples.push({ t: +t.toFixed(2), x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) });
    }
    return { state: g.state, samples };
  });
  await p.goto(url, { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });
  await p.click('#playBtn');
  await p.waitForFunction(() => window.__game && __game.state === 'intro', null, { timeout: 30000 }).catch(() => {});
  for (const mark of [34.8, 36.2, 37.2, 37.8, 38.4]) {
    await p.evaluate((mark) => {
      const g = __game;
      g.manual = true;
      let guard = 0;
      while (guard++ < 5000) {
        g.step(1 / 60, true);
        if (g.camera.position.x > -84 && g.state === 'intro') {
          // approximate intro time from dolly x: 31.9s at -84, 38.3s at -67
          const tApprox = 31.9 + ((-84 - g.camera.position.x) / -17) * 6.4;
          if (g.camera.position.x >= -84 && tApprox >= mark) break;
        }
        if (g.state !== 'intro') break;
      }
      g.doRender();
    }, mark);
    await p.screenshot({ path: path.join(OUT, 'intro-' + String(mark).replace('.', '_') + '.png') });
  }

  // boss: laser warn clear, path, ending
  await p.goto(url, { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });
  const boss = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    g.startBoss();
    if (g.G.cine) g.G.cine.t = g.G.cine.dur;
    for (let i = 0; i < 8; i++) g.step(1 / 60, true);
    const b = g.boss;
    if (!b) return { error: 'no boss' };
    // wait for a telegraph warning
    let sawWarn = false;
    for (let i = 0; i < 900 && !sawWarn; i++) {
      g.step(1 / 60, true);
      if ((g.bossFx.warns || []).some((w) => w.life > 1)) sawWarn = true;
    }
    const warnBefore = (g.bossFx.warns || []).map((w) => ({ life: +w.life.toFixed(2), y: +w.m.position.y.toFixed(2) }));
    b.setPhase(2);
    for (let i = 0; i < 20; i++) g.step(1 / 60, true);
    const warnAfterPhase = (g.bossFx.warns || []).map((w) => ({ life: +w.life.toFixed(2) }));
    const path = [];
    let maxY = 0,
      minCarousel = 99,
      overpass = 0;
    for (let i = 0; i < 720; i++) {
      g.step(1 / 60, true);
      if (!g.boss) break;
      maxY = Math.max(maxY, g.boss.pos.y);
      minCarousel = Math.min(minCarousel, Math.hypot(g.boss.pos.x - 96, g.boss.pos.z));
      if (typeof g.isOverpassCell === 'function' && g.isOverpassCell(g.boss.pos.x, g.boss.pos.z, g.boss.pos.y)) overpass++;
      if (i % 60 === 0)
        path.push({
          x: +g.boss.pos.x.toFixed(2),
          y: +g.boss.pos.y.toFixed(2),
          z: +g.boss.pos.z.toFixed(2),
        });
    }
    const fall = { x: +g.boss.pos.x.toFixed(2), y: +g.boss.pos.y.toFixed(2), z: +g.boss.pos.z.toFixed(2) };
    g.boss.defeat();
    for (let i = 0; i < 30; i++) g.step(1 / 60, true);
    const warnAfterDeath = (g.bossFx.warns || []).map((w) => ({ life: +w.life.toFixed(2) }));
    const endingEarly = { on: !!g.G.ending, t: g.G.ending ? +g.G.ending.t.toFixed(2) : 0 };
    return {
      sawWarn,
      warnBefore,
      warnAfterPhase,
      warnAfterDeath,
      maxY: +maxY.toFixed(2),
      minCarousel: +minCarousel.toFixed(2),
      overpass,
      path,
      fall,
      endingEarly,
      caption: !!document.querySelector('#bossCaption, #colossusCaption, .pa-sub, #paSub'),
    };
  });
  await p.evaluate(() => {
    const g = __game;
    for (let i = 0; i < 90; i++) g.step(1 / 60, true);
    g.doRender();
  });
  await p.screenshot({ path: path.join(OUT, 'ending-early.png') });
  const skipEarly = await p.evaluate(() => {
    const before = !!(__game.G && __game.G.ending);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true }));
    return { before, after: !!(__game.G && __game.G.ending), t: __game.G.ending ? +__game.G.ending.t.toFixed(2) : null, state: __game.state };
  });
  await p.evaluate(() => {
    const g = __game;
    for (let i = 0; i < 180; i++) g.step(1 / 60, true);
    g.doRender();
  });
  await p.screenshot({ path: path.join(OUT, 'ending-late.png') });

  const out = {
    errs,
    ...data,
    radio,
    rewind,
    aerobics,
    belmont,
    merc,
    burger,
    signFlicker,
    benchShots,
    collision,
    controls,
    intro,
    boss,
    skipEarly,
    views: views.length,
  };
  fs.writeFileSync(path.join(OUT, 'remain.json'), JSON.stringify(out, null, 2));
  console.log(
    JSON.stringify(
      {
        errs: errs.slice(0, 12),
        palmHits: data.palmHits,
        palms: data.palmCount,
        benches: data.benches.length,
        chairs: data.chairs.n,
        chairMinDot: data.chairs.minDot,
        chairBad: data.chairs.bad.length,
        kiosks: data.kiosks,
        hiddenPlantersVisible: data.hiddenPlantersVisible,
        coverBlocks: data.coverBlocks,
        flyerVisible: data.flyerVisible,
        named: data.named,
        cinemaDoors: data.cinemaDoors,
        signFlicker,
        collision,
        controls,
        introSamples: intro.samples.slice(0, 8),
        introState: intro.state,
        boss,
        skipEarly,
        shots: views.length + benchShots.length * 2,
      },
      null,
      2,
    ),
  );
  await b.close();
  if (errs.length) process.exit(2);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
