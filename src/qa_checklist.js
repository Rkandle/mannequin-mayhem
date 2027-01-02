// Rendered visual-regression checklist pass against the built beta.
// Run: node src/qa_checklist.js <outdir>
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2] || '/opt/cursor/artifacts/qa/checklist';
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
  await p.goto('file://' + path.resolve('/workspace/index.html') + '?debug', { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });

  const data = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    for (const id of ['hud', 'banner', 'crosshair']) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    }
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

    const palmHits = [];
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
          palmHits.push({
            x: t.x,
            z: t.z,
            y: t.y,
            top: t.top,
            slabY0: +s.y0.toFixed(2),
            slab: [s.x0, s.x1, s.z0, s.z1].map((v) => +v.toFixed(1)),
          });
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
        src: 'group',
        x: +o.position.x.toFixed(2),
        y: +o.position.y.toFixed(2),
        z: +o.position.z.toFixed(2),
        ry: +ry.toFixed(2),
        fx: +Math.sin(ry).toFixed(2),
        fz: +Math.cos(ry).toFixed(2),
      });
    });
    const benchSolids = [];
    for (const s of g.solids || []) {
      const w = s[1] - s[0],
        d = s[5] - s[4],
        h = s[3] - s[2];
      const benchLike =
        Math.abs(h - 0.5) < 0.08 &&
        ((Math.abs(w - 2.4) < 0.15 && Math.abs(d - 0.7) < 0.15) ||
          (Math.abs(w - 0.7) < 0.15 && Math.abs(d - 2.4) < 0.15));
      if (!benchLike) continue;
      benchSolids.push({
        x: +((s[0] + s[1]) / 2).toFixed(2),
        y: +s[2].toFixed(2),
        z: +((s[4] + s[5]) / 2).toFixed(2),
        w: +w.toFixed(2),
        d: +d.toFixed(2),
      });
    }

    const kiosks = (g.KIOSKS || []).map((k) => ({
      x: k.x,
      z: k.z,
      y: k.y,
      ry: k.ry,
      long: k.long,
      short: k.short,
    }));

    // kiosk clearance vs storefront walls / railings / other solids
    const kioskClear = kiosks.map((k) => {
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
      return { ...k, minSolid: +minWall.toFixed(2) };
    });

    // chairs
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

    // hidden planter boxes / old fountain tile
    let hiddenPlantersVisible = 0,
      hiddenPlanters = 0,
      oldTileVisible = false;
    g.scene.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.geometry.type !== 'BoxGeometry') return;
      const q = o.geometry.parameters;
      if (q && Math.abs(q.width - 3) < 0.01 && Math.abs(q.height - 0.9) < 0.01 && Math.abs(q.depth - 3) < 0.01) {
        hiddenPlanters++;
        if (o.visible) hiddenPlantersVisible++;
      }
    });
    if (g.ATTR && g.ATTR.fount && g.ATTR.fount.tile) oldTileVisible = !!g.ATTR.fount.tile.visible;

    // flyers
    let flyerVisible = 0;
    g.scene.traverse((o) => {
      if (o.isInstancedMesh && o.geometry && o.geometry.type === 'PlaneGeometry') {
        const q = o.geometry.parameters;
        if (q && Math.abs(q.width - 0.3) < 0.01 && Math.abs(q.height - 0.21) < 0.01 && o.visible) flyerVisible += o.count;
      }
    });

    // signs audit
    const signs = typeof g.auditSigns === 'function' ? g.auditSigns() : null;

    // cinema door numbers: look for cinema door planes near west end L3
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

    // hanging food court signs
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

    // carousel wires / sign
    let carouselKids = 0;
    g.scene.traverse((o) => {
      if (o.userData && o.userData.blenderCarousel) carouselKids++;
    });

    const nan = [];
    g.scene.traverse((o) => {
      const pos = o.position;
      if (!pos) return;
      if (![pos.x, pos.y, pos.z].every(Number.isFinite)) nan.push(o.type);
    });

    return {
      palmHits,
      palmCount: palms.length,
      palms,
      slabCount: slabs.length,
      benches,
      benchSolids,
      kiosks: kioskClear,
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
      oldTileVisible,
      flyerVisible,
      signs,
      cinemaDoors,
      hangSigns,
      nan: nan.length,
      quality: g.POST ? g.POST.quality : null,
      photoBooths: (g.PHOTO_BOOTHS || []).map((b) => ({ x: b.x, z: b.z, y: b.y })),
    };
  });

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

  const views = [
    ['food-court-signs', [90, 8.5, 0, 90, 13.2, 0]],
    ['food-court-sign-64', [64, 10.5, 8, 64, 13.4, 0]],
    ['food-court-sign-118', [118, 10.5, 8, 118, 13.4, 0]],
    ['food-court-stalls-n', [76, 1.7, 18, 76, 2.6, 29]],
    ['food-court-stalls-s', [76, 1.7, -18, 76, 2.6, -29]],
    ['burger-baron', [76, 1.7, 20, 76, 3.4, 29.5]],
    ['food-court-chairs', [96, 2.4, 6, 110, 0.8, 4]],
    ['tipped-table', [64, 1.7, -4, 64, 0.7, -7.3]],
    ['kiosk-68', [-68, 1.7, 4.2, -68, 1.4, 0]],
    ['kiosk-68-back', [-68, 1.7, -4.2, -68, 1.4, 0]],
    ['kiosk-42', [-42, 1.7, 4.2, -42, 1.4, 0]],
    ['kiosk-2', [2, 1.7, 4.2, 2, 1.4, 0]],
    ['kiosk-wing-n', [0, 1.7, 52, 0, 1.4, 56]],
    ['kiosk-wing-s', [-44, 1.7, -52, -44, 1.4, -56]],
    ['kiosk-l2', [-18, 7.3, 22, -18, 6.9, 26]],
    ['kiosk-l3', [18, 12.9, 22, 18, 12.5, 26]],
    ['mall-west-l1', [-100, 1.8, 0, -112, 2.4, 0]],
    ['mall-west-l2', [-100, 7.3, 0, -112, 8.0, 0]],
    ['cinema-l3', [-100, 12.9, 0, -112, 13.6, 0]],
    ['cinema-doors', [-106, 13.2, 0, -111.5, 13.4, 0]],
    ['cinema-doors-right', [-106, 13.2, -12, -111.5, 13.4, -12]],
    ['cinema-doors-left', [-106, 13.2, 12, -111.5, 13.4, 12]],
    ['anchor-east', [140, 1.8, 0, 152, 3.2, 0]],
    ['anchor-north', [0, 1.8, 110, 0, 3.4, 126]],
    ['anchor-south', [-44, 1.8, -110, -44, 3.4, -126]],
    ['fountain', [-30, 1.8, 8.5, -30, 1.3, 0]],
    ['fountain-close', [-30, 1.5, 4.6, -30, 1.1, 0]],
    ['fountain-nozzles', [-26.6, 1.35, 2.2, -30, 1.15, 0]],
    ['fountain-approach', [-30, 1.7, 14, -30, 1.2, 0]],
    ['fountain-bench-n', [-30, 1.55, 9.0, -30, 0.55, 6.2]],
    ['fountain-bench-s', [-30, 1.55, -9.0, -30, 0.55, -6.2]],
    ['fountain-bench-w', [-39.2, 1.55, 0, -36, 0.55, 0]],
    ['fountain-bench-e', [-20.8, 1.55, 0, -24, 0.55, 0]],
    ['palm-bridge', [-76, 1.7, 6, -76, 4.4, 0]],
    ['palm-bridge-side', [-70, 4.8, 0, -76, 4.6, 0]],
    ['palm-west', [-92, 1.7, 4, -92, 5.2, 10]],
    ['palm-west-side', [-86, 4.6, 10, -92, 5.4, 10]],
    ['wing-palm-north', [4, 1.6, 42, 4, 5.4, 48]],
    ['wing-palm-north-74', [4, 1.6, 68, 4, 5.4, 74]],
    ['wing-palm-north-100', [4, 1.6, 94, 4, 5.4, 100]],
    ['wing-palm-south', [-48, 1.6, -42, -48, 5.4, -48]],
    ['wing-palm-south-74', [-48, 1.6, -68, -48, 5.4, -74]],
    ['wing-palm-south-100', [-48, 1.6, -94, -48, 5.4, -100]],
    ['palm-l2-balcony', [-86, 7.3, 22, -86, 8.4, 25.4]],
    ['radio-rocket', [131, 7.3, -22, 131, 8.4, -29.5]],
    ['store-sign-head', [16, 1.7, 18, 16, 3.4, 29.5]],
    ['storefront-close', [16, 1.7, 24, 16, 2.2, 29.6]],
    ['gap-l2-south-120', [120, 7.3, -23.2, 120, 6.4, -25.4]],
    ['gap-l2-north-34', [34, 7.3, 23.2, 34, 6.4, 25.4]],
    ['pillar-slab', [-94, 4.6, -18, -94, 5.4, -21.5]],
    ['pillar-ground', [-94, 1.7, -18.5, -94, 2.4, -21.5]],
    ['pillar-wing', [0, 4.6, 42, 11.5, 5.4, 36]],
    ['ceiling-l2', [16, 7.2, 24, 16, 10.6, 24]],
    ['ceiling-l3', [16, 12.8, 24, 16, 16.2, 24]],
    ['carousel', [96, 2.2, 9, 96, 2.6, 0]],
    ['carousel-wires', [96, 3.4, 8.2, 96, 3.2, 4.5]],
    ['carousel-under', [96, 1.4, 3.2, 96, 3.6, 0]],
    ['carousel-ceiling', [96, 2.0, 0.2, 96, 12, 0]],
    ['car-side', [-20, 1.5, -14, -20, 0.8, -20]],
    ['car-rear', [-24.5, 1.3, -20, -20, 0.7, -20]],
    ['car-front', [-15.5, 1.3, -20, -20, 0.7, -20]],
    ['car-under', [-20, 0.55, -16.5, -20, 0.25, -20]],
    ['photo-booth', [-16, 1.7, 4, -16, 1.4, 0]],
    ['tray-n', [48, 1.6, 8, 48, 1.1, 12]],
    ['tray-s', [48, 1.6, -8, 48, 1.1, -12]],
    ['tray-e', [140, 1.6, 0, 146, 1.1, 0]],
    ['planter-rim', [-60, 1.5, 14.2, -60, 0.7, 12]],
    ['planter-close', [-60, 1.15, 13.4, -60, 0.7, 12]],
    ['bench-aerobics', [-52, 1.6, 10.5, -52, 0.55, 14]],
    ['bench-end-l2', [-100, 7.2, 0, -106, 6.2, 0]],
    ['bench-end-l3', [-100, 12.8, 0, -106, 11.8, 0]],
    ['bench-end-l2-east', [140, 7.2, 0, 146, 6.2, 0]],
    ['bench-end-l3-east', [140, 12.8, 0, 146, 11.8, 0]],
    ['bench-balcony-l2-n', [2, 7.2, 22.2, 2, 6.2, 25.4]],
    ['bench-balcony-l2-s', [24, 7.2, -22.2, 24, 6.2, -25.4]],
    ['escalator-landing-n', [ -9, 1.7, 34, -9, 0.6, 34]],
    ['escalator-landing-s', [-35, 1.7, -34, -35, 0.6, -34]],
    ['be-kind-rewind', [-1, 1.7, -22, -1, 2.4, -29.5]],
    ['concourse-bench-10n', [10, 1.6, 10.5, 10, 0.55, 14]],
    ['concourse-bench-10s', [10, 1.6, -10.5, 10, 0.55, -14]],
    ['concourse-bench-70n', [-70, 1.6, 4.5, -70, 0.55, 8]],
    ['concourse-bench-70s', [-70, 1.6, -4.5, -70, 0.55, -8]],
    ['wing-bench-n', [4, 1.6, 34, 4, 0.55, 37]],
    ['wing-bench-s', [-48, 1.6, -34, -48, 0.55, -37]],
    ['rubble-floor', [8, 1.6, 4, 16, 0.2, 8]],
  ];
  for (const [name, cam] of views) await shot(name, cam);

  // Recover every bench solid and shoot its four sides so facing can be judged from the render.
  const benchShots = [];
  for (let i = 0; i < data.benchSolids.length; i++) {
    const b = data.benchSolids[i];
    const known = data.benches.find((g) => Math.hypot(g.x - b.x, g.z - b.z) < 0.4 && Math.abs(g.y - b.y) < 0.2);
    const tag = 'bench-' + String(i).padStart(2, '0');
    if (known) {
      await shot(tag + '-front', [b.x + known.fx * 2.3, b.y + 1.45, b.z + known.fz * 2.3, b.x, b.y + 0.55, b.z]);
      await shot(tag + '-context', [
        b.x + known.fx * 3.4 + known.fz * 1.6,
        b.y + 1.7,
        b.z + known.fz * 3.4 - known.fx * 1.6,
        b.x,
        b.y + 0.6,
        b.z,
      ]);
      benchShots.push({ i, ...b, facing: known, shots: [tag + '-front', tag + '-context'] });
    } else {
      await shot(tag + '-px', [b.x + 2.3, b.y + 1.45, b.z, b.x, b.y + 0.55, b.z]);
      await shot(tag + '-nx', [b.x - 2.3, b.y + 1.45, b.z, b.x, b.y + 0.55, b.z]);
      await shot(tag + '-pz', [b.x, b.y + 1.45, b.z + 2.3, b.x, b.y + 0.55, b.z]);
      await shot(tag + '-nz', [b.x, b.y + 1.45, b.z - 2.3, b.x, b.y + 0.55, b.z]);
      benchShots.push({ i, ...b, facing: null, shots: [tag + '-px', tag + '-nx', tag + '-pz', tag + '-nz'] });
    }
  }

  // Collision / movement probes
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
    const planterLoop = [];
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
    planterLoop.push({ loopMin: +loopMin.toFixed(2), loopMax: +loopMax.toFixed(2) });

    // mannequin block
    const e = g.spawnAt(-50, 0, 0);
    const mannequin = walkAt(-54, 0, 0, -50, 0, 240, false);
    const mannequinDist = e ? +Math.hypot(g.player.pos.x - e.pos.x, g.player.pos.z - e.pos.z).toFixed(2) : null;

    // grenade over railing: stand on L2 balcony, aim over rail into atrium
    g.player.pos.set(16, 5.6, 23.2);
    g.player.vel.set(0, 0, 0);
    g.aimAt(16, 4.2, 10);
    const nadeBefore = (g.nades || []).length;
    // fire grenade if API allows
    let nade = null;
    try {
      g.selectWeapon(5);
      g.fire();
      for (let i = 0; i < 8; i++) g.step(1 / 60, true);
      const last = (g.nades || [])[g.nades.length - 1];
      nade = last
        ? {
            x: +last.pos.x.toFixed(2),
            y: +last.pos.y.toFixed(2),
            z: +last.pos.z.toFixed(2),
            distToPlayer: +last.pos.distanceTo(g.player.pos).toFixed(2),
          }
        : { spawned: (g.nades || []).length - nadeBefore };
    } catch (err) {
      nade = { error: String(err) };
    }

    return { fountain, palm, planterLoop, mannequin, mannequinDist, nade };
  });

  // Weapon viewmodels
  const weapons = ['rifle', 'ak', 'shotgun', 'pistol', 'sniper', 'gl'];
  for (let i = 0; i < weapons.length; i++) {
    await p.evaluate((i) => {
      const g = __game;
      g.startGame(true);
      g.G.startDelay = 1e9;
      g.player.pos.set(-62, 0, 0);
      g.player.yaw = 0;
      g.player.pitch = 0;
      g.selectWeapon(i);
      const hud = document.getElementById('hud');
      if (hud) hud.style.display = '';
      g.doRender();
    }, i);
    await p.screenshot({ path: path.join(OUT, 'weapon-' + weapons[i] + '.png') });
  }

  // Controls menu small window
  await p.setViewportSize({ width: 640, height: 400 });
  await p.evaluate(() => {
    const btn = document.querySelector('[data-act="controls"]') || document.getElementById('tControls');
    if (btn) btn.click();
    else {
      const c = document.getElementById('controls');
      if (c) c.classList.add('show');
    }
  });
  await p.screenshot({ path: path.join(OUT, 'controls-small.png') });
  await p.setViewportSize({ width: 1280, height: 720 });

  // Intro cinematic: reload and start from title so the kiosk dolly actually plays.
  await p.goto('file://' + path.resolve('/workspace/index.html'), { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });
  await p.evaluate(() => {
    const skip = document.querySelector('#tSkip button[data-v="0"]');
    if (skip) skip.click();
  });
  await p.click('#playBtn');
  await p.waitForFunction(() => window.__game && __game.state === 'intro', null, { timeout: 30000 }).catch(() => {});
  const intro = await p.evaluate(async () => {
    const g = __game;
    g.manual = true;
    const samples = [];
    // step intro in chunks and record camera near the kiosk window (~32-39s)
    for (let t = 0; t < 42; t += 0.25) {
      for (let i = 0; i < 15; i++) g.step(1 / 60, true);
      const x = g.camera.position.x,
        y = g.camera.position.y,
        z = g.camera.position.z;
      if (x > -86 && x < -64) samples.push({ t: +t.toFixed(2), x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) });
    }
    return { state: g.state, samples, cam: [g.camera.position.x, g.camera.position.y, g.camera.position.z] };
  });
  // screenshots around kiosk pass: jump intro time if possible by stepping more carefully from reload
  await p.goto('file://' + path.resolve('/workspace/index.html'), { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });
  await p.click('#playBtn');
  await p.waitForFunction(() => window.__game && __game.state === 'intro', null, { timeout: 30000 }).catch(() => {});
  const introShots = [];
  for (const mark of [32.2, 34.8, 36.2, 37.4, 38.4]) {
    await p.evaluate((mark) => {
      const g = __game;
      g.manual = true;
      // step until intro time if INTRO is reachable; otherwise step a fixed budget
      let guard = 0;
      while (guard++ < 4000) {
        g.step(1 / 60, true);
        if (g.camera.position.x > -84 && g.INTRO && g.INTRO.t >= mark) break;
        if (!g.INTRO && g.camera.position.x >= -84 + (mark - 31.9) * 2) break;
      }
      g.doRender();
    }, mark);
    const name = 'intro-' + String(mark).replace('.', '_');
    await p.screenshot({ path: path.join(OUT, name + '.png') });
    introShots.push(name);
  }

  const out = { errs, ...data, benchShots, collision, intro, views: views.length };
  fs.writeFileSync(path.join(OUT, 'checklist.json'), JSON.stringify(out, null, 2));
  console.log(
    JSON.stringify(
      {
        errs: errs.slice(0, 12),
        palmHits: data.palmHits,
        palms: data.palmCount,
        benches: data.benches.length,
        benchSolids: data.benchSolids.length,
        chairs: data.chairs.n,
        chairMinDot: data.chairs.minDot,
        chairBad: data.chairs.bad.length,
        kiosks: data.kiosks,
        hiddenPlantersVisible: data.hiddenPlantersVisible,
        oldTileVisible: data.oldTileVisible,
        flyerVisible: data.flyerVisible,
        cinemaDoors: data.cinemaDoors,
        collision,
        introSamples: intro.samples.slice(0, 8),
        introState: intro.state,
        shots: views.length + benchShots.reduce((n, b) => n + b.shots.length, 0),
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
