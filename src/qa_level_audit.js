// Systematic level geometry and prop audit against the local beta HTML.
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2] || '/tmp/qa-shots/audit';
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
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text().slice(0, 200));
  });
  await p.goto('file://' + path.resolve('/workspace/index.html') + '?debug', { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });
  const report = await p.evaluate(() => {
    const g = __game;
    g.manual = true;
    g.startGame(true);
    g.G.startDelay = 1e9;
    const scene = g.scene;
    scene.updateMatrixWorld(true);

    const cols = [];
    scene.traverse((o) => {
      if (o.isInstancedMesh && o.geometry && o.geometry.type === 'CylinderGeometry' && o.count > 10) {
        const m = new THREE.Matrix4();
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const q = new THREE.Quaternion();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m);
          m.decompose(pos, q, scl);
          cols.push({ x: pos.x, y: pos.y, z: pos.z, h: scl.y, r: scl.x });
        }
      }
    });

    const benches = [];
    scene.traverse((o) => {
      if (!o.isGroup || !o.children.some((c) => c.userData && String(c.userData.blenderFurniture || '').startsWith('bench:')))
        return;
      const ry = o.rotation.y;
      const fx = Math.sin(ry);
      const fz = Math.cos(ry);
      const x = o.position.x;
      const z = o.position.z;
      const y = o.position.y;
      const front = { x: x + fx * 1.6, z: z + fz * 1.6 };
      const back = { x: x - fx * 1.1, z: z - fz * 1.1 };
      const frontBlocked = g.blocked ? null : null;
      benches.push({
        x: +x.toFixed(2),
        z: +z.toFixed(2),
        y: +y.toFixed(2),
        ry: +ry.toFixed(2),
        fx: +fx.toFixed(2),
        fz: +fz.toFixed(2),
        front,
        back,
      });
    });

    const trees = (g.TREE_TOPS || []).map((t) => ({
      x: t[0],
      z: t[1],
      y: t[2],
      top: +t[3].toFixed(2),
      minx: +t[4].toFixed(2),
      maxx: +t[5].toFixed(2),
      minz: +t[6].toFixed(2),
      maxz: +t[7].toFixed(2),
    }));

    const props = [];
    scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const tag = o.userData && (o.userData.blenderFurniture || o.userData.blenderProp);
      if (!tag) return;
      const box = new THREE.Box3().setFromObject(o);
      if (!isFinite(box.min.x)) return;
      props.push({
        tag,
        min: box.min.toArray().map((v) => +v.toFixed(2)),
        max: box.max.toArray().map((v) => +v.toFixed(2)),
      });
    });

    return {
      colMeshes: cols.length,
      cols: cols.slice(0, 8),
      benches,
      trees,
      propCount: props.length,
      state: g.state,
    };
  });

  // Bench facing and tree clearance need blocked/ground helpers from the page.
  const checks = await p.evaluate(({ trees }) => {
    const treeHits = [];
    const ceilings = [
      [0, 5.1],
      [5.6, 10.7],
      [11.2, 16.8],
    ];
    for (const t of trees) {
      const ceil = t.y < 1 ? 5.1 : t.y < 8 ? 10.7 : 16.8;
      if (t.top > ceil - 0.15) treeHits.push({ ...t, ceil, poke: +(t.top - ceil).toFixed(2) });
    }
    return { treeHits, treeCount: trees.length };
  }, { benches: report.benches, trees: report.trees });

  const benchChecks = await p.evaluate((benches) => {
    const g = __game;
    const bad = [];
    for (const b of benches) {
      const fy = b.y + 0.1;
      const frontGround = g.groundAt(b.front.x, b.front.z, fy, 0.25);
      const backGround = g.groundAt(b.back.x, b.back.z, fy, 0.25);
      const frontBlocked = Math.abs(frontGround - b.y) > 0.45;
      const backBlocked = Math.abs(backGround - b.y) > 0.45;
      // seat should face open floor; backrest may sit near a wall
      if (frontBlocked) bad.push({ ...b, why: 'seat faces blocked or void space', frontGround, backGround, frontBlocked, backBlocked });
    }
    return { bad, total: benches.length };
  }, report.benches);

  // Column coverage: every layout column should have a cylinder instance nearby.
  const colAudit = await p.evaluate(() => {
    const g = __game;
    // COLS is not on debug API; recover from instanced cylinders and from solids that are thin vertical pillars.
    const instances = [];
    g.scene.traverse((o) => {
      if (!(o.isInstancedMesh && o.geometry && o.geometry.type === 'CylinderGeometry')) return;
      const m = new THREE.Matrix4();
      const pos = new THREE.Vector3();
      const scl = new THREE.Vector3();
      const q = new THREE.Quaternion();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        m.decompose(pos, q, scl);
        instances.push([pos.x, pos.z, scl.y]);
      }
    });
    return { instances: instances.length };
  });

  // Screenshot grid
  const shots = [];
  const views = [];
  for (const [floor, y] of [
    [0, 1.7],
    [1, 7.3],
    [2, 12.9],
  ]) {
    for (let x = -96; x <= 136; x += 28) {
      for (const z of [-24, 0, 24]) views.push({ name: `f${floor}_x${x}_z${z}`, x, y, z, lx: x + 8, ly: y - 0.2, lz: z });
    }
  }
  // wings
  for (const [floor, y] of [
    [0, 1.7],
    [1, 7.3],
    [2, 12.9],
  ]) {
    for (const z of [48, 78, 108]) views.push({ name: `f${floor}_north_z${z}`, x: 0, y, z, lx: 0, ly: y, lz: z + 8 });
    for (const z of [-48, -78, -108]) views.push({ name: `f${floor}_south_z${z}`, x: -44, y, z, lx: -44, ly: y, lz: z - 8 });
  }

  for (const v of views) {
    await p.evaluate((v) => {
      const g = __game;
      g.camera.position.set(v.x, v.y, v.z);
      g.camera.lookAt(v.lx, v.ly, v.lz);
      g.camera.updateMatrixWorld(true);
      g.requestRender();
      g.doRender();
    }, v);
    const file = path.join(OUT, v.name + '.png');
    await p.screenshot({ path: file });
    shots.push(file);
  }

  const out = {
    errs,
    colMeshes: report.colMeshes,
    colAudit,
    benchTotal: benchChecks.total,
    benchBad: benchChecks.bad,
    treeHits: checks.treeHits,
    treeCount: checks.treeCount,
    shots: shots.length,
  };
  fs.writeFileSync(path.join(OUT, 'audit.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ errs: errs.slice(0, 8), colMeshes: out.colMeshes, benches: out.benchTotal, benchBad: out.benchBad.length, treeHits: out.treeHits, shots: out.shots }, null, 2));
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
