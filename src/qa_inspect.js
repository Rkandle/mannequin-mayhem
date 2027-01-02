// Rendered inspection of the built beta. Run: node src/qa_inspect.js <outdir>
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2] || '/opt/cursor/artifacts/qa/inspect';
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
    const hud = document.getElementById('hud');
    if (hud) hud.style.display = 'none';
    const banner = document.getElementById('banner');
    if (banner) banner.style.display = 'none';
    g.scene.updateMatrixWorld(true);

    const slabs = [];
    // Recover slab boxes from visible concourse meshes is hard; use known floor bands plus mesh bounds of large horizontal boxes.
    g.scene.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      const box = new THREE.Box3().setFromObject(o);
      const sx = box.max.x - box.min.x;
      const sy = box.max.y - box.min.y;
      const sz = box.max.z - box.min.z;
      if (sy < 0.7 && sx > 4 && sz > 4 && box.min.y > 4) {
        slabs.push({
          x0: box.min.x,
          x1: box.max.x,
          y0: box.min.y,
          y1: box.max.y,
          z0: box.min.z,
          z1: box.max.z,
        });
      }
    });

    const palmHits = [];
    for (const t of g.TREE_TOPS || []) {
      const crown = { x0: t[4], x1: t[5], y1: t[3], z0: t[6], z1: t[7], y0: t[2] + 1.2 };
      for (const s of slabs) {
        const overlap =
          crown.x0 < s.x1 - 0.05 &&
          crown.x1 > s.x0 + 0.05 &&
          crown.z0 < s.z1 - 0.05 &&
          crown.z1 > s.z0 + 0.05 &&
          crown.y1 > s.y0 + 0.02 &&
          crown.y0 < s.y1;
        if (overlap) {
          palmHits.push({
            x: t[0],
            z: t[1],
            y: t[2],
            top: +t[3].toFixed(2),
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
      if (!o.children.some((c) => c.userData && String(c.userData.blenderFurniture || '').startsWith('bench:'))) return;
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

    const kit = [];
    let hiddenCols = 0;
    let visibleCyl = 0;
    g.scene.traverse((o) => {
      if (o.userData && o.userData.kit) kit.push({ count: o.count, visible: o.visible });
      if (o.isInstancedMesh && o.geometry && o.geometry.type === 'CylinderGeometry' && o.count > 10) {
        if (o.visible) visibleCyl += o.count;
        else hiddenCols += o.count;
      }
    });

    let interiors = 0;
    let lightMaps = 0;
    g.scene.traverse((o) => {
      if (o.userData && o.userData.interior) interiors++;
      if (o.material && o.material.lightMap) lightMaps++;
    });

    const nan = [];
    g.scene.traverse((o) => {
      const p = o.position;
      if (!p) return;
      if (![p.x, p.y, p.z, o.rotation.x, o.rotation.y, o.rotation.z].every(Number.isFinite)) nan.push(o.type);
    });

    return {
      palmHits,
      palmCount: (g.TREE_TOPS || []).length,
      slabCount: slabs.length,
      benches,
      kit,
      hiddenCols,
      visibleCyl,
      interiors,
      lightMaps,
      nan: nan.length,
      assets: g.betaAssets ? g.betaAssets() : null,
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
    ['column-close', [-90, 1.7, -18.5, -94, 2.4, -21.5]],
    ['palm-bridge', [-76, 1.7, 6, -76, 4.2, 0]],
    ['palm-west', [-92, 1.7, 4, -92, 4.5, 10]],
    ['wing-palm-north', [4, 1.6, 42, 4, 5.4, 48]],
    ['wing-palm-south', [-48, 1.6, -42, -48, 5.4, -48]],
    ['fountain', [-30, 1.8, 8, -30, 1.4, 0]],
    ['fountain-bench', [-30, 1.6, 9.2, -30, 0.6, 6.2]],
    ['bench-aerobics', [-52, 1.6, 10, -52, 0.6, 14]],
    ['bench-end-l2', [-100, 7.2, 0, -106, 6.2, 0]],
    ['bench-balcony-south', [34, 7.2, -23, 34, 6.2, -25.4]],
    ['food-court', [96, 1.8, 0, 110, 1.5, 0]],
    ['carousel', [96, 2.2, 8, 96, 2.4, 0]],
    ['car', [-20, 1.6, -14, -20, 0.8, -20]],
    ['cinema', [-108, 1.8, 0, -112, 2.2, 0]],
    ['anchor-north', [0, 1.8, 110, 0, 3.2, 126]],
    ['kiosk', [-68, 1.7, 4, -68, 1.4, 0]],
    ['storefront', [16, 1.7, 18, 16, 2.2, 29]],
    ['ceiling-l3', [16, 12.8, 24, 16, 16.2, 24]],
    ['pillar-slab', [-94, 4.6, -18, -94, 5.4, -21.5]],
    ['tray', [48, 1.6, 8, 48, 1.0, 12]],
    ['burger', [100, 1.7, -16, 100, 2.4, -28]],
  ];
  for (const [name, cam] of views) await shot(name, cam);

  // Bench facing: stand in front of each bench and see whether the seat front looks into open floor.
  const benchViews = data.benches.map((b, i) => ({
    i,
    ...b,
    cam: [b.x + b.fx * 2.2, b.y + 1.45, b.z + b.fz * 2.2, b.x, b.y + 0.55, b.z],
  }));
  for (const b of benchViews) await shot('bench-' + String(b.i).padStart(2, '0'), b.cam);

  const out = { errs, ...data, shots: views.length + benchViews.length };
  fs.writeFileSync(path.join(OUT, 'inspect.json'), JSON.stringify(out, null, 2));
  console.log(
    JSON.stringify(
      {
        errs: errs.slice(0, 12),
        palmHits: data.palmHits,
        palms: data.palmCount,
        benches: data.benches.length,
        kit: data.kit,
        hiddenCols: data.hiddenCols,
        interiors: data.interiors,
        lightMaps: data.lightMaps,
        nan: data.nan,
        shots: out.shots,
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
