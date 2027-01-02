// Re-render only the ground wing palms under the L2 slab, plus TREE_TOPS clearance.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2] || '/opt/cursor/artifacts/qa/palms-fix';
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
  await p.goto('file://' + path.resolve('/workspace/index.html') + '?debug', { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });

  const data = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    for (const id of ['hud', 'banner', 'crosshair', 'title']) {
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
    const wing = palms.filter(
      (t) =>
        t.y === 0 &&
        ((Math.abs(t.x - 4) < 0.2 && [48, 74, 100].some((z) => Math.abs(t.z - z) < 0.2)) ||
          (Math.abs(t.x + 48) < 0.2 && [-48, -74, -100].some((z) => Math.abs(t.z - z) < 0.2))),
    );
    return { palmHits, palmCount: palms.length, wing, slabCount: slabs.length, state: g.state };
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
    ['wing-palm-north-48', [4, 1.6, 42, 4, 4.2, 48]],
    ['wing-palm-north-48-up', [4, 2.4, 46.2, 4, 5.3, 48]],
    ['wing-palm-north-74', [4, 1.6, 68, 4, 4.2, 74]],
    ['wing-palm-north-74-up', [4, 2.4, 72.2, 4, 5.3, 74]],
    ['wing-palm-north-100', [4, 1.6, 94, 4, 4.2, 100]],
    ['wing-palm-north-100-up', [4, 2.4, 98.2, 4, 5.3, 100]],
    ['wing-palm-south-48', [-48, 1.6, -42, -48, 4.2, -48]],
    ['wing-palm-south-48-up', [-48, 2.4, -46.2, -48, 5.3, -48]],
    ['wing-palm-south-74', [-48, 1.6, -68, -48, 4.2, -74]],
    ['wing-palm-south-74-up', [-48, 2.4, -72.2, -48, 5.3, -74]],
    ['wing-palm-south-100', [-48, 1.6, -94, -48, 4.2, -100]],
    ['wing-palm-south-100-up', [-48, 2.4, -98.2, -48, 5.3, -100]],
  ];
  for (const [name, cam] of views) await shot(name, cam);

  const out = { errs, ...data, shots: views.length };
  fs.writeFileSync(path.join(OUT, 'palms.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  await b.close();
  if (errs.length || data.palmHits.length) process.exit(2);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
