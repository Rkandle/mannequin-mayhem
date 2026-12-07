// ================= LEVEL / COLLISION =================
const solids = [], levelMeshes = [], STEP = 0.45;
const std = o => new THREE.MeshStandardMaterial(o);
const setMat = (s, extra) => std(Object.assign({ map: s.map, normalMap: s.normal, normalScale: new THREE.Vector2(0.9, 0.9), roughnessMap: s.rough, roughness: 1, metalness: 0.02 }, extra));
function addSolid(minX, maxX, minY, maxY, minZ, maxZ, ramp) { solids.push({ minX, maxX, minY, maxY, minZ, maxZ, ramp: ramp || null }); }
function addMesh(m, shoot = true) { scene.add(m); if (shoot) levelMeshes.push(m); return m; }
function boxAt(w, h, d, mat, x, y, z, solid = true, shoot = true, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = cast; m.receiveShadow = true; m.userData.st = 1; addMesh(m, shoot);
  if (solid) addSolid(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2); return m;
}
function planeAt(w, h, mat, x, y, z, ry = 0, rx = 0, shoot = true, ru = 1, rv = 1, cast = false) {
  const g = new THREE.PlaneGeometry(w, h);
  if (ru !== 1 || rv !== 1) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv); }
  const m = new THREE.Mesh(g, mat); m.rotation.order = 'YXZ'; m.rotation.set(rx, ry, 0); m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = cast; m.userData.st = 1; return addMesh(m, shoot);
}
const M = {
  floorA: setMat(FLOOR_A), floorW: setMat(FLOOR_W), floorF: setMat(FLOOR_F),
  wallA: setMat(WALL_A), wallB: setMat(WALL_B), wallC: setMat(WALL_C), conc: setMat(CONC),
  ceil: std({ map: TEX.ceil, roughness: .95 }),
  sky: new THREE.MeshBasicMaterial({ map: TEX.sky, fog: false }),
  column: setMat(CONC, { color: 0xc8c4b8 }), pilaster: setMat(WALL_B, { color: 0xd0ccc0 }),
  steel: std({ color: 0x8a8e92, metalness: 0.85, roughness: 0.38 }), dark: std({ color: 0x1f2124, metalness: 0.4, roughness: 0.6 }),
  rubber: std({ color: 0x141414, roughness: 0.95 }),
  glass: std({ color: 0x9fb4b8, transparent: true, opacity: 0.16, roughness: 0.15, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide }),
  ramp: setMat(CONC, { color: 0xa0a09a }), tread: std({ map: TEX.tread, roughness: .6, metalness: .5 }),
  leaf: std({ color: 0x3f5238, roughness: .9, side: THREE.DoubleSide }), trunk: std({ color: 0x4a3c2c, roughness: .95 }), soil: std({ color: 0x2a2017, roughness: 1 }),
  wood: std({ map: woodTex('#6b5238', '60,40,22'), roughness: .7 }), carpet: std({ map: TEX.carpet, roughness: 1 }),
  water: std({ color: 0x16231f, roughness: 0.06, metalness: 0.3, transparent: true, opacity: 0.86 }),
  laminate: [0x7a5a3a, 0x4a5a5a, 0x7a4a3a, 0x5a5060, 0x66704a, 0x8a7440, 0x5a3c34, 0x405868].map(c => std({ color: c, roughness: .55 })),
  counterTop: std({ color: 0x9ea2a4, metalness: 0.75, roughness: 0.3 }),
  tableTop: std({ color: 0x8c7e62, roughness: 0.5 }),
  menuDark: std({ color: 0x1b1612, roughness: .8 }),
  kitchen: (() => { const [c, g] = mkc(128, 128); g.fillStyle = '#b9bcb4'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#7d8079'; g.lineWidth = 2; for (let i = 0; i <= 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } stain(g, 128, 128, 6, 10, 40, '60,50,30', .1, .3); noiseFill(g, 128, 128, 16); const t = T(c); t.repeat.set(3, 1.3); return std({ map: t, roughness: .45 }); })(),
};
// ================= NEON MALL v10: THREE STORIES =================
// Footprint 264 x 60 m per floor (old mall: 192 x 40 ground + two 8 m balcony strips). Floors at y = 0 / 5.6 / 11.2, roof at 16.8.
// Floors 1 and 2 are galleries (a ring of 8 m strips + the two end slabs + bridges) around one huge open void, so the whole
// ground floor (galleria, fountain, food court) is visible from every balcony. Floors are joined by two escalator banks
// (galleria) and two grand-staircase banks (food court); each bank climbs F0 -> F1 -> F2 along the void edge.
const FLOORS = [0, 5.6, 11.2], F1 = 5.6, F2 = 11.2, CEIL = 16.8, SLAB = 0.5;
const WX0 = -112, WX1 = 152, WZ = 30, VZ = 22, VX0 = -100, VX1 = 140, FC_X = 44, CAR_X = 96, CAR_R = 5.0, FOUNT_X = -30;
const START = [-62, 0, 0];
// Two three-story WINGS (each 48 x 96 m, own open atrium + escalator bank + an anchor department store at the far end) turn the spine
// into a cross-shaped regional mall: west anchor ASHFORD & KNOX, north anchor BELMONT & CO., south anchor GRAND MERCANTILE.
const WINGS = [{ c: 0, s: 1, name: 'NORTH WING', anchor: 'BELMONT & CO.', ax: -1 }, { c: -44, s: -1, name: 'SOUTH WING', anchor: 'GRAND MERCANTILE', ax: 1 }];
const WHW = 24, WVH = 12, WZE = 114, WZ1 = 126; /* wing half-width, void half-width, end-slab start, end wall */
const inWingX = (x, w, pad = 0) => x > w.c - WHW - pad && x < w.c + WHW + pad;
const spinners = [], FIX = [], flickMeshes = [], beamList = [], SKY = [];
const NEON_ESC = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.15, 1.5, 1.8) }), NEON_STAIR = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.8, 0.3, 1.3) });
const CONNS = [], RAILS = [], COLS = [], SLABS = [], SIGN_MESHES = [], GLASS_MESHES = [], TREES = []; let MERGE_STATS = null; const DCULL = []; let DCULL_N = 0;
function tagSign(m, name, kind) { m.userData.signName = name; m.userData.signKind = kind; SIGN_MESHES.push(m); return m; }
/* distance culling for small static props (signs, benches, planters, fixtures): hidden beyond 85 m (r<1.6) / 120 m (r<6); fog is ~50-70% there */
function distCull() { const c = camera.position; let n = 0; for (const e of DCULL) { const dx = e.x - c.x, dy = e.y - c.y, dz = e.z - c.z; const v = dx * dx + dy * dy + dz * dz < e.d2; if (e.o.visible !== v) e.o.visible = v; if (!v) n++; } DCULL_N = n; }
const SPAWNS = [], DISPLAY = [], PICK_SPOTS = [], SHOPS = [], SHOPS_X = [];
const ARCADES = [], HUMS = [], SHAFTS = [], LIVED = { arc: null, glow: null, pools: null, fglow: null, jets: null, t: 0 };   // v17 lived-in mall
const BRIDGES = { 1: [[-80, -74], [40, 46]], 2: [[8, 14], [128, 134]] };
let carousel = null;
const floorIdx = y => { for (let i = 0; i < 3; i++) if (Math.abs(y - FLOORS[i]) < 0.25) return i; return -1; };
const nearFloor = y => y < 2.8 ? 0 : y < 8.4 ? 1 : 2;
function ceilRect(x0, x1, z0, z1, y = CEIL) { if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return; planeAt(x1 - x0, z1 - z0, M.ceil, (x0 + x1) / 2, y, (z0 + z1) / 2, 0, Math.PI / 2, false, (x1 - x0) / 1.2, (z1 - z0) / 1.2, true); if (Math.abs(y - CEIL) < 0.2) SLABS.push([x0, x1, y - 0.12, y + 0.08, z0, z1, 'ceil']); }
function skylight(x0, x1, z0, z1, spacingX, spacingZ) {
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshBasicMaterial({ color: 0x1c2a38, transparent: true, opacity: 0.35, depthWrite: false, fog: false }));
  gl.rotation.x = Math.PI / 2; gl.position.set((x0 + x1) / 2, CEIL + 0.3, (z0 + z1) / 2); scene.add(gl);
  for (let x = x0; x <= x1 + 0.01; x += spacingX) beamList.push([x, CEIL + 0.15, (z0 + z1) / 2, 0.3, 0.5, z1 - z0]);
  for (let z = z0; z <= z1 + 0.01; z += spacingZ) beamList.push([(x0 + x1) / 2, CEIL + 0.1, z, x1 - x0, 0.2, 0.18]);
  SKY.push({ x0, x1, z0, z1, sx: spacingX, sz: spacingZ });
}
function slab(x0, x1, z0, z1, F) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  boxAt(w, SLAB, d, M.conc, cx, F - SLAB, cz, true, true, true);
  planeAt(w, d, M.floorW, cx, F + 0.01, cz, 0, -Math.PI / 2, true, w / 4.8, d / 4.8);
  SLABS.push([x0, x1, F - SLAB, F, z0, z1, 'slab']);
}
function column(x, z, y0, y1, r = 0.35) { COLS.push([x, z, y0, y1, r]); addSolid(x - r, x + r, y0, y1, z - r, z + r); }
// railing segment (solid 3.6 m high (invisible above the 1.1 m visual rail so furniture ledges + a jump can never clear it) so it can't be jumped); visuals are instanced in buildRailMeshes()
const RAIL_VIS_H = 1.25; // visible rail + top bar reach ~1.2 m; grenades/projectiles only collide with that visible height (people still can't climb the 3.6 m collider)
function railing(xa, xb, za, zb, y) { RAILS.push([xa, xb, za, zb, y]); const alongX = Math.abs(xb - xa) > Math.abs(zb - za); if (alongX) addSolid(xa, xb, y, y + 3.6, (za + zb) / 2 - 0.1, (za + zb) / 2 + 0.1); else addSolid((xa + xb) / 2 - 0.1, (xa + xb) / 2 + 0.1, y, y + 3.6, za, zb); solids[solids.length - 1].visTop = y + RAIL_VIS_H; }
function edgeRail(F, z, gaps) { let a = VX0; for (const [g0, g1] of gaps.slice().sort((p, q) => p[0] - q[0])) { if (g0 > a) railing(a, g0, z, z, F); a = Math.max(a, g1); } if (VX1 > a) railing(a, VX1, z, z, F); }
function buildRailMeshes() {
  const posts = [], tops = [], gl = [];
  for (const [xa, xb, za, zb, y] of RAILS) { const alongX = Math.abs(xb - xa) > Math.abs(zb - za), len = alongX ? xb - xa : zb - za, cx = (xa + xb) / 2, cz = (za + zb) / 2;
    tops.push([cx, y + 1.1, cz, alongX ? len : 0.12, 0.08, alongX ? 0.12 : len]); gl.push([cx, y + 0.55, cz, len, 0.95, alongX ? 0 : 1]);
    for (let t = 0; t <= len + 0.01; t += 2.4) posts.push([alongX ? xa + t : cx, y + 0.55, alongX ? cz : za + t]); }
  const o = new THREE.Object3D(), inst = (geo, mat, list, fn) => { const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); list.forEach((e, i) => { fn(o, e); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.count = list.length; im.frustumCulled = false; scene.add(im); return im; };
  inst(new THREE.BoxGeometry(0.06, 1.1, 0.06), M.steel, posts, (ob, e) => { ob.position.set(e[0], e[1], e[2]); ob.rotation.set(0, 0, 0); ob.scale.set(1, 1, 1); });
  inst(new THREE.BoxGeometry(1, 1, 1), M.steel, tops, (ob, e) => { ob.position.set(e[0], e[1], e[2]); ob.rotation.set(0, 0, 0); ob.scale.set(e[3], e[4], e[5]); });
  inst(new THREE.PlaneGeometry(1, 1), M.glass, gl, (ob, e) => { ob.position.set(e[0], e[1], e[2]); ob.rotation.set(0, e[5] ? Math.PI / 2 : 0, 0); ob.scale.set(e[3], e[4], 1); });
  const cg = new THREE.CylinderGeometry(1, 1, 1, 14), cm = M.column;
  const im = new THREE.InstancedMesh(cg, cm, COLS.length); COLS.forEach((c, i) => { o.position.set(c[0], (c[2] + c[3]) / 2, c[1]); o.rotation.set(0, 0, 0); o.scale.set(c[4], c[3] - c[2], c[4]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); levelMeshes.push(im);
}
// a flight (escalator ramp or staircase) from (xa, ylo) to (xb, yhi); z0..z0+D; connector record for the AI
function flight(kind, xa, xb, fa, fb, zc, D, label, axis) {
  const AZ = axis === 'z', root = new THREE.Group(); if (AZ) root.rotation.y = -Math.PI / 2; scene.add(root);
  const put = (m, shoot) => { root.add(m); if (shoot) levelMeshes.push(m); return m; };
  const S = (a0, a1, y0, y1, b0, b1, ramp) => AZ ? addSolid(-b1, -b0, y0, y1, a0, a1, ramp ? { ...ramp, axis: 'z' } : null) : addSolid(a0, a1, y0, y1, b0, b1, ramp);
  const ylo = FLOORS[fa], yhi = FLOORS[fb], z0 = zc - D / 2, x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), dir = Math.sign(xb - xa);
  if (kind === 'esc') {
    const t = 0.7, b0 = fa === 0 ? 0 : ylo - t, b1 = fa === 0 ? 0 : yhi - t, sh = new THREE.Shape();
    sh.moveTo(xa, b0); sh.lineTo(xb, b1); sh.lineTo(xb, yhi); sh.lineTo(xa, ylo); sh.closePath();
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false }), M.ramp); m.position.set(0, 0, z0); m.castShadow = m.receiveShadow = true; put(m, true);
    S(x0, x1, Math.min(b0, b1), yhi, z0, z0 + D, { x0: xa, x1: xb, y0: ylo, y1: yhi });
    const L = Math.hypot(xb - xa, yhi - ylo), lo = dir > 0 ? xa : xb, ang = Math.atan2((dir > 0 ? yhi - ylo : ylo - yhi), x1 - x0);
    const tm = M.tread.clone(); tm.map = TEX.tread.clone(); tm.map.wrapS = tm.map.wrapT = THREE.RepeatWrapping; tm.map.repeat.set(L / 0.45, 1); tm.map.needsUpdate = true; tm.emissive = new THREE.Color(0.1, 0.55, 0.85); tm.emissiveMap = tm.map; tm.emissiveIntensity = 0.9;
    const grp = new THREE.Group(); grp.position.set((xa + xb) / 2, (ylo + yhi) / 2 + 0.03, zc); grp.rotation.z = ang; put(grp);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(L, D - 0.3), tm); top.rotation.x = -Math.PI / 2; top.receiveShadow = true; grp.add(top);
    for (const zz of [z0 + 0.1, z0 + D - 0.1]) {
      const g2 = new THREE.Group(); g2.position.set((xa + xb) / 2, (ylo + yhi) / 2 + 0.55, zz); g2.rotation.z = ang; put(g2);
      { const gm = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.0), M.glass); g2.add(gm); GLASS_MESHES.push(gm); }
      const hand = new THREE.Mesh(new THREE.BoxGeometry(L, 0.09, 0.12), NEON_ESC); hand.position.y = 0.52; g2.add(hand);
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(L, 0.2, 0.06), M.steel); skirt.position.y = -0.5; g2.add(skirt);
    }
    // solid balustrade on both sides (ramp-shaped, 1.1 m above the tread) so nobody walks or falls off the side
    for (const zz of [z0 - 0.1, z0 + D]) S(x0, x1, Math.min(b0, b1), yhi + 1.1, zz, zz + 0.1, { x0: xa, x1: xb, y0: ylo + 1.1, y1: yhi + 1.1 });
  } else { // stairs: 16 risers of 0.35 m
    const N = 16, rise = (yhi - ylo) / N, run = Math.abs(xb - xa) / N;
    for (let i = 0; i < N; i++) { const sx0 = xa + dir * i * run, sx1 = xa + dir * (i + 1) * run, top = ylo + (i + 1) * rise, mn = Math.min(sx0, sx1), mx = Math.max(sx0, sx1);
      boxAt(mx - mn, rise + (fa === 0 ? i * rise : 0.6), D, i % 2 ? M.conc : M.ramp, (mn + mx) / 2, fa === 0 ? 0 : top - rise - 0.6 + (0.6 - 0.6), z0 + D / 2, false, true, true);
      addSolid(mn, mx, fa === 0 ? 0 : ylo - 0.6, top, z0, z0 + D); }
    // handrails + solid side walls
    for (const zz of [z0 + 0.05, z0 + D - 0.05]) { const g2 = new THREE.Group(); g2.position.set((xa + xb) / 2, (ylo + yhi) / 2 + 1.0, zz); g2.rotation.z = Math.atan2(dir > 0 ? yhi - ylo : ylo - yhi, x1 - x0); scene.add(g2);
      { const gm = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(xb - xa, yhi - ylo), 0.9), M.glass); g2.add(gm); GLASS_MESHES.push(gm); } const hd = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(xb - xa, yhi - ylo), 0.08, 0.1), NEON_STAIR); hd.position.y = 0.46; g2.add(hd); }
    for (const zz of [z0 - 0.1, z0 + D]) addSolid(x0, x1, fa === 0 ? 0 : ylo - 0.6, yhi + 1.1, zz, zz + 0.1, { x0: xa, x1: xb, y0: ylo + 1.1, y1: yhi + 1.1 });
  }
  if (AZ) CONNS.push({ id: label, fa, fb, lo: new V3(-zc, ylo, xa - dir * 1.8), hi: new V3(-zc, yhi, xb + dir * 1.8), zone: [-(z0 + D) - 0.4, -z0 + 0.4, x0 - 0.3, x1 + 0.3], kind });
  else CONNS.push({ id: label, fa, fb, lo: new V3(xa - dir * 1.8, ylo, zc), hi: new V3(xb + dir * 1.8, yhi, zc), zone: [x0 - 0.3, x1 + 0.3, z0 - 0.4, z0 + D + 0.4], kind });
}
function landing(x0, x1, F, zc, D, capEnd) {
  const z0 = zc - D / 2, z1 = zc + D / 2, a = Math.min(x0, x1), b = Math.max(x0, x1); slab(a, b, z0, z1, F);
  const zin = zc < 0 ? z1 : z0; // the edge facing the void; the other side touches the strip
  railing(a, b, zin, zin, F);
  column(a + 0.4, zin + (zc < 0 ? -0.4 : 0.4), 0, F - SLAB, 0.3); column(b - 0.4, zin + (zc < 0 ? -0.4 : 0.4), 0, F - SLAB, 0.3);
  if (capEnd != null) railing(capEnd, capEnd, z0, z1, F);
}
// a bank: escalator or stairs F0->F1, landing, F1->F2, landing. dir>0 climbs toward +x. returns the landing x ranges (railing gaps)
function bank(kind, zc, D, xb, dir, name) {
  const L = kind === 'esc' ? 20 : 9, LL = 6, xs = [xb, xb + dir * L, xb + dir * (L + LL), xb + dir * (2 * L + LL), xb + dir * (2 * L + 2 * LL)];
  flight(kind, xs[0], xs[1], 0, 1, zc, D, name + '-01'); landing(xs[1], xs[2], F1, zc, D);
  flight(kind, xs[2], xs[3], 1, 2, zc, D, name + '-12'); landing(xs[3], xs[4], F2, zc, D, xs[4]);
  return { l1: [Math.min(xs[1], xs[2]), Math.max(xs[1], xs[2])], l2: [Math.min(xs[3], xs[4]), Math.max(xs[3], xs[4])] };
}
function bridge(x0, F) { slab(x0, x0 + 6, -VZ, VZ, F); railing(x0, x0, -VZ, VZ, F); railing(x0 + 6, x0 + 6, -VZ, VZ, F);
  const fa = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 44), M.steel); fa.position.set(x0 + 3, F - 0.6, 0); scene.add(fa); }
const SHOP_NAMES = [
  ['PIXEL PALACE', 'arcade'], ['RECORD RACK', 'records'], ['VIDEO VAULT', 'video'], ['RADICAL RAGS', 'clothes'], ['CASSETTE CITY', 'records'], ['TUBULAR TOYS', 'toys'], ['COMPU-WORLD', 'tech'], ["MANNY'S MANNEQUINS", 'clothes'],
  ['PRETZEL PARADISE', 'food'], ['HOT DOG HUT', 'food'], ['GALAXY COMICS', 'toys'], ['NEON NIGHTS', 'clothes'], ['RAD SKATES', 'toys'], ['TOKEN ZONE', 'arcade'], ['BE KIND REWIND', 'video'], ['BIG HAIR SALON', 'clothes'],
  ['LASER LANES', 'arcade'], ['SYNTH SHACK', 'tech'], ['MOVIE MAGIC', 'video'], ['LEG WARMERS', 'clothes'], ['CANDY CRATER', 'food'], ['BOOMBOX BROS', 'tech'], ['POSTER PALACE', 'records'], ['AEROBICS PLUS', 'clothes'],
  ['QUARTER QUEST', 'arcade'], ['THE GADGET HUT', 'tech'], ['VINYL VORTEX', 'records'], ['JELLY SHOES', 'clothes'], ['FROZEN YOGURT', 'food'], ['HOBBY HQ', 'toys'], ['RENTAL RODEO', 'video'], ['TOTALLY TEES', 'clothes'],
  ['HARBOR BOOKS', 'records'], ['TRAILBLAZER SPORTS', 'clothes'], ['PARIS NAILS', 'clothes'], ['GOLDEN KEY JEWELERS', 'tech'], ['ST. CLAIR SHOES', 'clothes'], ['MAPLE ST. GIFTS', 'toys'], ['CAMERA CORNER', 'tech'], ['WEDDING WORLD', 'clothes'],
  ['SPACE PORT ARCADE', 'arcade'], ['NEON NOODLE BAR', 'food'], ['CRYSTAL CAVERN', 'toys'], ['TURBO TUNES', 'records'], ['ZIGZAG SHOES', 'clothes'], ['STARDUST SALON', 'clothes'], ['HYPERLINK COMPUTERS', 'tech'], ['ROLLER RINK SHOP', 'toys'],
  ['GLOW GIFTS', 'toys'], ['VHS PALACE', 'video'], ['HI-TOP HEAVEN', 'clothes'], ['MIXTAPE MART', 'records'], ['LASERDISC LAND', 'video'], ['RADIO ROCKET', 'tech'], ['COSMIC COSTUMES', 'clothes'], ['MALLRAT MUSIC', 'records'],
  ['SHOULDER PAD SHOP', 'clothes'], ['TECH TREASURES', 'tech'], ['ARCADE ALLEY', 'arcade'], ['BUBBLE TEA', 'food']];
const SHOP_FM = new Map(), SHOP_SIGN = new Map();
function signBox(w, h, d, mat) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.dark), f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); f.position.z = d / 2 + 0.002; b.add(f); return b; } /* sign on the +z face; 2 draw calls instead of 6 */
function shop(name, t, idx, x, fy, fh, s) {
  const key = t + '|' + (idx % 6) + '|' + fh; let fm = SHOP_FM.get(key);
  if (!fm) { fm = std({ map: drawShop(t, idx, 512, Math.round(512 * fh / 9.6)), roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.22 }); fm.emissiveMap = fm.map; SHOP_FM.set(key, fm); }
  planeAt(9.6, fh, fm, x, fy + fh / 2, s * (WZ - 0.2), s > 0 ? Math.PI : 0);
  const mode = Math.random() < 0.88 ? 'on' : 'flicker', sk = name + '|' + mode; let sm = SHOP_SIGN.get(sk); if (!sm) { sm = signMat(name, idx, mode); SHOP_SIGN.set(sk, sm); }
  const box = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.15, 0.22), M.dark); { const face = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.15), sm); face.position.z = 0.112; box.add(face); } /* 2 draw calls instead of 6 */
  box.rotation.y = s > 0 ? Math.PI : 0; box.position.set(x, fy + fh - 0.75, s * (WZ - 0.34)); box.castShadow = fy < 1; scene.add(box); tagSign(box, name, 'sign');
  boxAt(0.5, fh, 0.4, M.pilaster, x - 5.5, fy, s * (WZ - 0.4), true, false, false); SHOPS.push([x, fy, fh, s, idx]); if (t === 'arcade') ARCADES.push({ x, y: fy, z: s * (WZ - 0.2), ry: s > 0 ? Math.PI : 0, idx });
}

// ---- wings ----
function landingZ(za, zb, F, xc, D, innerX, capEnd) { const a = Math.min(za, zb), b = Math.max(za, zb); slab(xc - D / 2, xc + D / 2, a, b, F); railing(innerX, innerX, a, b, F);
  const cx = innerX + (innerX > xc ? -0.4 : 0.4); column(cx, a + 0.4, 0, F - SLAB, 0.3); column(cx, b - 0.4, 0, F - SLAB, 0.3); if (capEnd != null) railing(xc - D / 2, xc + D / 2, capEnd, capEnd, F); }
// escalator bank climbing along z next to a wing void edge: F0->F1, landing, F1->F2, landing. returns the landing z ranges (railing gaps)
function bankZ(xc, D, zb, dir, name, innerX) {
  const L = 20, LL = 6, zs = [zb, zb + dir * L, zb + dir * (L + LL), zb + dir * (2 * L + LL), zb + dir * (2 * L + 2 * LL)];
  flight('esc', zs[0], zs[1], 0, 1, -xc, D, name + '-01', 'z'); landingZ(zs[1], zs[2], F1, xc, D, innerX);
  flight('esc', zs[2], zs[3], 1, 2, -xc, D, name + '-12', 'z'); landingZ(zs[3], zs[4], F2, xc, D, innerX, zs[4]);
  return { l1: [Math.min(zs[1], zs[2]), Math.max(zs[1], zs[2])], l2: [Math.min(zs[3], zs[4]), Math.max(zs[3], zs[4])] };
}
function shopX(name, t, idx, z, fy, fh, sx, wallX) {
  const key = t + '|' + (idx % 6) + '|' + fh; let fm = SHOP_FM.get(key);
  if (!fm) { fm = std({ map: drawShop(t, idx, 512, Math.round(512 * fh / 9.6)), roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.22 }); fm.emissiveMap = fm.map; SHOP_FM.set(key, fm); }
  const ry = sx < 0 ? Math.PI / 2 : -Math.PI / 2; planeAt(9.6, fh, fm, wallX - sx * 0.2, fy + fh / 2, z, ry);
  const mode = Math.random() < 0.88 ? 'on' : 'flicker', sk = name + '|' + mode; let sm = SHOP_SIGN.get(sk); if (!sm) { sm = signMat(name, idx, mode); SHOP_SIGN.set(sk, sm); }
  const box = signBox(6.2, 1.15, 0.22, sm); box.rotation.y = ry; box.position.set(wallX - sx * 0.34, fy + fh - 0.75, z); box.castShadow = fy < 1; scene.add(box); tagSign(box, name, 'sign');
  boxAt(0.4, fh, 0.5, M.pilaster, wallX - sx * 0.4, fy, z - 5.5, true, false, false); SHOPS_X.push([z, fy, fh, sx, idx, wallX]); if (t === 'arcade') ARCADES.push({ x: wallX - sx * 0.2, y: fy, z, ry, idx });
}
function anchorTex() { const [c, g] = mkc(1024, 512); g.fillStyle = '#6c665a'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(i * 175, 0, 6, 512); }
  for (const fyy of [20, 190, 360]) { g.fillStyle = '#26292b'; g.fillRect(40, fyy + 20, 250, 120); g.fillRect(734, fyy + 20, 250, 120);
    for (const bx of [40, 734]) { g.fillStyle = '#34393b'; g.fillRect(bx + 6, fyy + 26, 238, 108); g.fillStyle = '#9a9588'; for (let k = 0; k < 4; k++) { const mx = bx + 40 + k * 55; g.beginPath(); g.arc(mx, fyy + 60, 9, 0, 7); g.fill(); g.fillRect(mx - 11, fyy + 70, 22, 48); g.fillRect(mx - 8, fyy + 118, 6, 14); g.fillRect(mx + 2, fyy + 118, 6, 14); } }
    g.fillStyle = '#101214'; g.fillRect(380, fyy + 10, 264, 140); g.fillStyle = 'rgba(80,100,110,.35)'; g.fillRect(392, fyy + 20, 118, 120); g.fillRect(522, fyy + 20, 118, 120); g.strokeStyle = '#7a7e80'; g.lineWidth = 6; g.strokeRect(380, fyy + 10, 264, 140); g.beginPath(); g.moveTo(512, fyy + 10); g.lineTo(512, fyy + 150); g.stroke(); }
  g.fillStyle = '#7a7466'; g.fillRect(0, 168, 1024, 14); g.fillRect(0, 338, 1024, 14); stain(g, 1024, 512, 30, 20, 120, '30,26,20', .08, .22); noiseFill(g, 1024, 512, 18); return std({ map: T(c, true, false), roughness: .6 }); }
function buildWing(W, ci0) {
  const { c, s } = W, Z = z => s * z, zr = (a, b) => [Math.min(Z(a), Z(b)), Math.max(Z(a), Z(b))];
  const [g0, g1] = zr(WZ, WZ1); planeAt(2 * WHW, WZ1 - WZ, M.floorA, c, 0, (g0 + g1) / 2, 0, -Math.PI / 2, true, 2 * WHW / 4.8, (WZ1 - WZ) / 4.8);
  // walls
  addSolid(c - WHW - 1, c - WHW + 0.2, 0, CEIL + 2, g0, g1); addSolid(c + WHW - 0.2, c + WHW + 1, 0, CEIL + 2, g0, g1);
  if (s > 0) addSolid(c - WHW, c + WHW, 0, CEIL + 2, WZ1 - 0.2, WZ1 + 1); else addSolid(c - WHW, c + WHW, 0, CEIL + 2, -WZ1 - 1, -WZ1 + 0.2);
  planeAt(WZ1 - WZ, CEIL, M.wallA, c - WHW + 0.08, CEIL / 2, (g0 + g1) / 2, Math.PI / 2, 0, true, (WZ1 - WZ) / 4, CEIL / 4); planeAt(WZ1 - WZ, CEIL, M.wallA, c + WHW - 0.08, CEIL / 2, (g0 + g1) / 2, -Math.PI / 2, 0, true, (WZ1 - WZ) / 4, CEIL / 4);
  // anchor department store facade (three stories) at the far end
  planeAt(2 * WHW, CEIL, anchorTex(), c, CEIL / 2, Z(WZ1 - 0.3), s > 0 ? Math.PI : 0, 0, true);
  { const sg = signBox(18, 2.4, 0.3, signMat(W.anchor, s > 0 ? 2 : 3, 'on')); sg.rotation.y = s > 0 ? Math.PI : 0; sg.position.set(c, 14.4, Z(WZ1 - 0.6)); scene.add(sg); tagSign(sg, W.anchor, 'sign');
    const ws = signBox(12, 1.6, 0.2, signMat(W.name, s > 0 ? 0 : 4, 'on')); ws.rotation.y = s > 0 ? 0 : Math.PI; ws.position.set(c, 15.2, Z(WZ + 0.3)); scene.add(ws); tagSign(ws, W.name, 'sign'); }
  // escalator bank along the void edge (west edge for the north wing, east edge for the south wing)
  const ex = W.ax < 0 ? c - WVH + 2 : c + WVH - 2, inner = W.ax < 0 ? c - WVH + 4 : c + WVH - 4, edgeX = W.ax < 0 ? c - WVH : c + WVH;
  const bk = bankZ(ex, 4, Z(40), s, W.anchor.split(' ')[0].replace(/[^A-Z]/g, '') === 'BELMONT' ? 'ESC-NW' : 'ESC-SW', inner);
  W.bank = bk; W.edgeX = edgeX;
  for (const F of [F1, F2]) { const [a0, a1] = zr(WZ, WZE), [e0, e1] = zr(WZE, WZ1);
    slab(c - WHW, c - WVH, a0, a1, F); slab(c + WVH, c + WHW, a0, a1, F); slab(c - WHW, c + WHW, e0, e1, F);
    const gap = F < 6 ? bk.l1 : bk.l2;
    for (const x of [c - WVH, c + WVH]) { if (x === edgeX) { if (gap[0] > a0) railing(x, x, a0, gap[0], F); if (a1 > gap[1]) railing(x, x, gap[1], a1, F); } else railing(x, x, a0, a1, F); }
    railing(c - WVH, c + WVH, Z(WZE), Z(WZE), F); railing(c - WVH, c + WVH, Z(WZ), Z(WZ), F);
    for (const x of [c - WVH, c + WVH]) { const fa = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, a1 - a0), M.steel); fa.position.set(x + (x < c ? -0.06 : 0.06), F - 0.1, (a0 + a1) / 2); scene.add(fa); } }
  for (const y of [F1 - SLAB, F2 - SLAB, CEIL]) { const [a0, a1] = zr(WZ, WZE), [e0, e1] = zr(WZE, WZ1); ceilRect(c - WHW, c - WVH, a0, a1, y); ceilRect(c + WVH, c + WHW, a0, a1, y); ceilRect(c - WHW, c + WHW, e0, e1, y); }
  { const [a0, a1] = zr(WZ, WZE); skylight(c - WVH, c + WVH, a0, a1, 6, 12); }
  for (let z = 36; z <= 108; z += 12) { const zz = Z(z); for (const x of [c - WVH + 0.45, c + WVH - 0.45]) { const nearEdge = Math.abs(x - edgeX) < 1; if (nearEdge && ((zz > bk.l1[0] - 1.5 && zz < bk.l1[1] + 1.5) || (zz > bk.l2[0] - 1.5 && zz < bk.l2[1] + 1.5))) continue; column(x, zz, 0, F1 - SLAB, 0.35); column(x, zz, F1, F2 - SLAB, 0.32); column(x, zz, F2, CEIL, 0.3); } }
  // storefronts on both side walls, every floor
  let idx = 200 + ci0, ci = ci0;
  for (const [fy, fh] of [[0, 4.5], [F1, 4.5], [F2, 5.2]]) for (const sx of [-1, 1]) for (let i = 0; i < 7; i++, idx++) { const [name, t] = SHOP_NAMES[ci++ % SHOP_NAMES.length]; shopX(name, t, idx, Z(36 + i * 11), fy, fh, sx, c + sx * WHW); }
  // fixtures
  for (const z of [48, 74, 100]) palmPlanter(c + (W.ax < 0 ? 4 : -4), Z(z), 0);
  for (const [dx, z, r] of [[6, 60, 0], [-6, 88, 0], [9, 104, 1.57], [-9, 34, 1.57]]) bench(c + dx * -W.ax, Z(z), 0, r);
  for (const [dx, z, w, d] of [[10, 52, 2.4, 0.8], [-2, 66, 0.8, 2.2], [14, 82, 2.2, 0.8], [2, 96, 2.4, 0.8], [-14, 112, 2.2, 0.8], [12, 118, 0.8, 2.2]]) tippedTable(c + dx * -W.ax, Z(z), w, d, 0);
  for (const z of [44, 92]) vending(c + (W.ax < 0 ? WHW - 1.2 : -WHW + 1.2), Z(z), 0);
  for (const F of [F1, F2]) { const sx = -W.ax; /* the strip without the escalator */ for (const z of [46, 70, 94]) { if (((z / 24) | 0) % 2) palmPlanter(c + sx * 18, Z(z), F); else bench(c + sx * 18, Z(z), F, 1.57); }
    boxAt(2.4, 1.0, 0.9, M.conc, c, F, Z(120)); boxAt(0.9, 1.0, 2.4, M.conc, c - sx * 18, F, Z(104)); }
  const rg = new THREE.BoxGeometry(1, 1, 1); for (let i = 0; i < 40; i++) { const x = rand(c - WHW + 1, c + WHW - 1), z = Z(rand(WZ + 1, WZ1 - 1)); const sc = rand(0.12, 0.38); const m = new THREE.Mesh(rg, M.conc); m.scale.set(sc * rand(.8, 2), sc * .6, sc * rand(.8, 2)); m.position.set(x, sc * .3, z); m.rotation.y = rand(0, 3); m.receiveShadow = true; scene.add(m); }
  // spawn / display / pickups
  for (let z = 34; z <= 122; z += 8) for (const dx of [-17, -6, 6, 17]) { const p = [c + dx, 0, Z(z)]; if (((z + dx) / 2 | 0) % 3) SPAWNS.push(p); else DISPLAY.push(p); }
  for (const F of [F1, F2]) { for (let z = 34; z <= 110; z += 8) for (const dx of [-18, 18]) { SPAWNS.push([c + dx, F, Z(z)]); if (z % 16 === 2) DISPLAY.push([c + dx * 1.22, F, Z(z + 3)]); } for (const dx of [-16, -6, 6, 16]) SPAWNS.push([c + dx, F, Z(120)]); }
  for (const [dx, F, z] of [[0, 0, 60], [10, 0, 110], [-18, F1, 80], [18, F1, 50], [0, F1, 120], [-18, F2, 60], [18, F2, 96], [0, F2, 118]]) PICK_SPOTS.push([c + dx, F, Z(z)]);
  return ci;
}
function buildLevel() {
  // ---- ground floors ----
  planeAt(36, 60, M.floorW, -94, 0, 0, 0, -Math.PI / 2, true, 36 / 4.8, 60 / 4.8);
  planeAt(120, 60, M.floorA, -16, 0, 0, 0, -Math.PI / 2, true, 120 / 4.8, 60 / 4.8);
  planeAt(108, 60, M.floorF, 98, 0, 0, 0, -Math.PI / 2, true, 108 / 2.4, 60 / 2.4);
  // ---- upper floors: a ring of strips + end slabs + bridges ----
  for (const F of [F1, F2]) {
    slab(WX0, WX1, VZ, WZ, F); slab(WX0, WX1, -WZ, -VZ, F); slab(WX0, VX0, -VZ, VZ, F); slab(VX1, WX1, -VZ, VZ, F);
    for (const s of [1, -1]) { const fa = new THREE.Mesh(new THREE.BoxGeometry(VX1 - VX0, 0.35, 0.12), M.steel); fa.position.set((VX0 + VX1) / 2, F - 0.1, s * (VZ - 0.06)); scene.add(fa); }
    for (const x of [VX0, VX1]) { const fa = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 2 * VZ), M.steel); fa.position.set(x + (x < 0 ? 0.06 : -0.06), F - 0.1, 0); scene.add(fa); }
  }
  for (const F of [1, 2]) for (const bx of BRIDGES[F]) bridge(bx[0], FLOORS[F]);
  // ---- stair/escalator banks (each: F0->F1, landing, F1->F2, landing along a void edge) ----
  const bA = bank('esc', 20, 4, -64, 1, 'ESC-N'), bB = bank('esc', -20, 4, 16, -1, 'ESC-S'), bC = bank('stairs', 19, 6, 66, 1, 'STAIR-N'), bD = bank('stairs', -19, 6, 126, -1, 'STAIR-S');
  // ---- void-edge railings (gaps where landings and bridges meet the strips) ----
  const gaps = { '1': { n: [bA.l1, bC.l1, ...BRIDGES[1]], s: [bB.l1, bD.l1, ...BRIDGES[1]] }, '2': { n: [bA.l2, bC.l2, ...BRIDGES[2]], s: [bB.l2, bD.l2, ...BRIDGES[2]] } };
  for (const F of [1, 2]) { edgeRail(FLOORS[F], VZ, gaps[F].n); edgeRail(FLOORS[F], -VZ, gaps[F].s); railing(VX0, VX0, -VZ, VZ, FLOORS[F]); railing(VX1, VX1, -VZ, VZ, FLOORS[F]); }
  // ---- columns along the void edge: ground->F1, F1->F2, F2->roof ----
  { const skip = [bA.l1, bA.l2, bB.l1, bB.l2, bC.l1, bC.l2, bD.l1, bD.l2, ...BRIDGES[1], ...BRIDGES[2], [-64, -12], [-36, 16], [66, 96], [96, 126]];
    for (let x = -94; x <= 134; x += 12) { if (skip.some(r => x > r[0] - 1.5 && x < r[1] + 1.5)) continue; for (const s of [1, -1]) { const z = s * (VZ - 0.45); column(x, z, 0, F1 - SLAB, 0.35); column(x, z, F1, F2 - SLAB, 0.32); column(x, z, F2, CEIL, 0.3); } } }
  // ---- walls ----
  for (const sd of [1, -1]) { const gaps = WINGS.filter(w => w.s === sd).map(w => [w.c - WHW, w.c + WHW]).sort((a, b) => a[0] - b[0]); let a = WX0; const segs = [];
    for (const [g0, g1] of gaps) { segs.push([a, g0]); a = g1; } segs.push([a, WX1]);
    for (const [x0, x1] of segs) { if (sd > 0) addSolid(x0, x1, 0, CEIL + 2, WZ - 0.2, WZ + 1); else addSolid(x0, x1, 0, CEIL + 2, -WZ - 1, -WZ + 0.2);
      for (const [p0, p1, mat, off] of [[x0, Math.min(x1, FC_X), M.wallA, 0.12], [Math.max(x0, FC_X), x1, M.wallB, 0.05]]) if (p1 - p0 > 0.1) planeAt(p1 - p0, CEIL, mat, (p0 + p1) / 2, CEIL / 2, sd * (WZ - off), sd > 0 ? Math.PI : 0, 0, true, (p1 - p0) / 4, CEIL / 4); } }
  addSolid(WX0 - 1, WX0 + 0.2, 0, CEIL + 2, -WZ, WZ); addSolid(WX1 - 0.2, WX1 + 1, 0, CEIL + 2, -WZ, WZ);
  planeAt(2 * WZ, CEIL, M.wallB, WX1 - 0.05, CEIL / 2, 0, -Math.PI / 2, 0, true, 15, CEIL / 4);
  // ---- ceilings / skylights ----
  for (const y of [F1 - SLAB, F2 - SLAB, CEIL]) { ceilRect(WX0, WX1, VZ, WZ, y); ceilRect(WX0, WX1, -WZ, -VZ, y); ceilRect(WX0, VX0, -VZ, VZ, y); ceilRect(VX1, WX1, -VZ, VZ, y); }
  skylight(VX0, VX1, -VZ, VZ, 10, 5.5);
  const skyP = new THREE.Mesh(new THREE.PlaneGeometry(420, 320), M.sky); skyP.rotation.x = Math.PI / 2; skyP.position.set(20, CEIL + 8, 0); scene.add(skyP);
  // ---- signs: anchor court, food court ----
  { const m2 = signMat('STARLIGHT GALLERIA', 1, 'on'); const hb = signBox(14, 2.4, 0.2, m2); hb.rotation.y = Math.PI / 2; hb.position.set(VX0 + 0.3, 14.2, 0); scene.add(hb); tagSign(hb, 'STARLIGHT GALLERIA', 'sign');
    const m3 = signMat('ANCHOR COURT', 4, 'on'); const hb2 = signBox(12, 1.8, 0.2, m3); hb2.rotation.y = Math.PI / 2; hb2.position.set(WX0 + 4, 3.5, 0); scene.add(hb2); tagSign(hb2, 'ANCHOR COURT', 'sign'); }
  // ---- storefronts: ground (x<44), F1 and F2 (full length) ----
  let idx = 0, ci = 0;
  for (const [fy, fh, n] of [[0, 4.5, 14], [F1, 4.5, 23], [F2, 5.2, 23]]) for (const s of [1, -1]) for (let i = 0; i < n; i++, idx++) { const x = -100 + i * 11; if (WINGS.some(w => w.s === s && inWingX(x, w, 4.6))) continue; const [name, t] = SHOP_NAMES[ci++ % SHOP_NAMES.length]; shop(name, t, idx, x, fy, fh, s); }
  for (const W of WINGS) ci = buildWing(W, ci);
  // ---- department store anchor on the west wall (three stories) ----
  { const [c, g] = mkc(1024, 512); g.fillStyle = '#6c665a'; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(i * 175, 0, 6, 512); }
    for (const fyy of [20, 190, 360]) { g.fillStyle = '#26292b'; g.fillRect(40, fyy + 20, 250, 120); g.fillRect(734, fyy + 20, 250, 120);
      for (const bx of [40, 734]) { g.fillStyle = '#34393b'; g.fillRect(bx + 6, fyy + 26, 238, 108); g.fillStyle = '#9a9588'; for (let k = 0; k < 4; k++) { const mx = bx + 40 + k * 55; g.beginPath(); g.arc(mx, fyy + 60, 9, 0, 7); g.fill(); g.fillRect(mx - 11, fyy + 70, 22, 48); g.fillRect(mx - 8, fyy + 118, 6, 14); g.fillRect(mx + 2, fyy + 118, 6, 14); } }
      g.fillStyle = '#101214'; g.fillRect(380, fyy + 10, 264, 140); g.fillStyle = 'rgba(80,100,110,.35)'; g.fillRect(392, fyy + 20, 118, 120); g.fillRect(522, fyy + 20, 118, 120); g.strokeStyle = '#7a7e80'; g.lineWidth = 6; g.strokeRect(380, fyy + 10, 264, 140); g.beginPath(); g.moveTo(512, fyy + 10); g.lineTo(512, fyy + 150); g.stroke(); }
    g.fillStyle = '#7a7466'; g.fillRect(0, 168, 1024, 14); g.fillRect(0, 338, 1024, 14); stain(g, 1024, 512, 30, 20, 120, '30,26,20', .08, .22); noiseFill(g, 1024, 512, 18);
    const fm = std({ map: T(c, true, false), roughness: .6 }); planeAt(2 * VZ + 14, CEIL, fm, WX0 + 0.3, CEIL / 2, 0, Math.PI / 2, 0, true);
    const sg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.4, 16), [M.dark, M.dark, M.dark, M.dark, signMat('ASHFORD & KNOX', 5, 'on'), M.dark]); sg.rotation.y = Math.PI / 2; sg.position.set(WX0 + 0.5, 14.6, 0); scene.add(sg); tagSign(sg, 'ASHFORD & KNOX', 'sign'); }
  // exit signs
  for (const [x, y, z, ry] of [[-99, 3.4, WZ - 0.5, Math.PI], [-99, 3.4, -WZ + 0.5, 0], [-109, 3.8, 0, Math.PI / 2], [149, 3.8, 19, -Math.PI / 2], [149, 3.8, -19, -Math.PI / 2], [38, 3.4, -WZ + 0.5, 0], [-99, F1 + 3.4, WZ - 0.5, Math.PI], [140, F1 + 3.4, -WZ + 0.5, 0], [-99, F2 + 3.4, -WZ + 0.5, 0], [140, F2 + 3.4, WZ - 0.5, Math.PI]]) {
    const [c, g] = mkc(128, 48); g.fillStyle = '#2a0808'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#ff3a2a'; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.fillText('EXIT', 64, 37);
    const t = T(c, true, false); const m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.8 });
    const b = signBox(0.7, 0.26, 0.1, m); b.rotation.y = ry; b.position.set(x, y, z); scene.add(b); tagSign(b, 'EXIT', 'sign');
  }
  // ---- fountain (still running) ----
  { const fx = FOUNT_X; const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.7, 32), M.conc); base.position.set(fx, 0.35, 0); base.receiveShadow = base.castShadow = true; addMesh(base); addSolid(fx - 3.4, fx + 3.4, 0, 0.7, -3.4, 3.4);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.14, 8, 40), M.conc); rim.rotation.x = Math.PI / 2; rim.position.set(fx, 0.72, 0); scene.add(rim);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.25, 0.05, 32), M.water); water.position.set(fx, 0.6, 0); scene.add(water);
    const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.8, 16), M.conc); c1.position.set(fx, 1.4, 0); c1.castShadow = true; addMesh(c1);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.4, 0.35, 24), M.conc); bowl.position.set(fx, 2.3, 0); bowl.castShadow = true; addMesh(bowl); }
  // ---- planters, benches, covers: ground ----
  for (const [px, pz] of [[-92, 10], [-92, -10], [-76, 0], [-60, 12], [-60, -12], [-46, 6], [-14, 12], [-14, -12], [4, 8], [4, -8], [24, 12], [24, -12], [32, 0], [-8, 0], [-46, -6]]) palmPlanter(px, pz, 0);
  for (const [bx, bz, br] of [[-30, 6.2, 0], [-30, -6.2, 0], [-36, 0, 1.57], [-24, 0, 1.57], [-70, 8, 0], [-70, -8, 0], [-84, 0, 1.57], [10, 14, 0], [10, -14, 0], [18, 3, 0], [-52, 14, 0], [-52, -14, 0], [30, -10, 0], [34, 10, 0]]) bench(bx, bz, 0, br);
  for (const [x, z, w, d] of [[-80, 4, 2.4, 0.7], [-56, -4, 0.7, 2.4], [-40, 10, 2.2, 0.8], [-18, -4, 0.8, 2.2], [-4, 4, 2.2, 0.8], [12, -6, 2.4, 0.8], [28, 6, 0.8, 2.0], [-96, -4, 2.0, 0.8], [40, -8, 2.2, 0.8], [52, 8, 2.2, 0.8], [64, -6, 0.8, 2.0], [112, 10, 2.2, 0.8], [124, -8, 0.8, 2.2], [136, 2, 2.2, 0.8]]) tippedTable(x, z, w, d, 0);
  for (const [x, z] of [[-96, 12], [-66, -17], [-20, 17], [8, -17], [38, 17], [38, -17], [-98, -20], [60, 17], [130, 17], [138, -17]]) vending(x, z, 0);
  for (const [x, y, z, w, h, d] of [[-72, 0, -10, 2.2, 1.0, 1.0], [-50, 0, 8, 2.0, 1.1, 1.0], [-10, 0, 8, 1.0, 1.1, 2.0], [16, 0, 9, 1.0, 1.1, 2.0], [-84, 0, 14, 2.0, 1.0, 1.0]]) boxAt(w, h, d, M.conc, x, y, z);
  // ---- upper floors: planters, benches and low cover along the strips ----
  for (const F of [F1, F2]) { for (let x = -88; x <= 130; x += 22) for (const s of [1, -1]) { if (WINGS.some(w => w.s === s && (Math.abs(x + 2 - w.c - WHW) < 4.5 || Math.abs(x + 2 - w.c + WHW) < 4.5))) continue; if (((x + 88) / 22 + (s > 0 ? 0 : 1) + (F > 6 ? 1 : 0)) % 2) palmPlanter(x + 2, s * 25.4, F); else bench(x + 2, s * 25.4, F, 0); }
    for (const [x, z, w, d] of [[-70, 24, 2.4, 0.9], [-30, -24, 2.4, 0.9], [20, 24.2, 1.0, 2.4], [60, -24, 2.4, 0.9], [104, 24, 2.4, 0.9], [120, -24, 0.9, 2.4], [-106, 8, 1.0, 2.4], [146, -8, 1.0, 2.4]]) boxAt(w, 1.0, d, M.conc, x, F, z);
    for (const x of [-106, 146]) bench(x, 0, F, 1.57); }
  // rubble + paper (ground floor)
  const rg = new THREE.BoxGeometry(1, 1, 1); for (let i = 0; i < 110; i++) { const x = rand(-108, 148), z = rand(-28, 28); const s = rand(0.12, 0.38); const m = new THREE.Mesh(rg, M.conc); m.scale.set(s * rand(.8, 2), s * .6, s * rand(.8, 2)); m.position.set(x, s * .3, z); m.rotation.y = rand(0, 3); m.receiveShadow = true; scene.add(m); }
  { const N = 320, ip = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 0.21), new THREE.MeshStandardMaterial({ map: TEX.paper, roughness: 1, side: THREE.DoubleSide }), N); const o = new THREE.Object3D();
    for (let i = 0; i < N; i++) { o.position.set(rand(-108, 148), 0.012 + i * 0.00002, rand(-28, 28)); if (Math.abs(o.position.x - CAR_X) < 1) o.position.x += 3; o.rotation.set(-Math.PI / 2, 0, rand(0, 6.3)); o.updateMatrix(); ip.setMatrixAt(i, o.matrix); } ip.receiveShadow = true; scene.add(ip); }
  foodCourt();
  buildRailMeshes();
  // ---- spawn / display / pickup candidate tables (validated against the collision grid in finishLevel) ----
  for (let x = -100; x <= 140; x += 8) for (const s of [1, -1]) {
    if (x < 44) { SPAWNS.push([x, 0, s * 26.5]); DISPLAY.push([x + 2, 0, s * 25.5]); }
    for (const [F, i] of [[F1, 1], [F2, 2]]) { SPAWNS.push([x, F, s * 26.4]); if ((x + 100) % 16 === 0) DISPLAY.push([x + 3, F, s * 25.2]); }
  }
  for (let x = -100; x <= 36; x += 9) for (const z of [-14, -7, 0, 7, 14]) { if (Math.hypot(x - FOUNT_X, z) < 7) continue; if ((x + z) % 2 === 0) SPAWNS.push([x + 1.5, 0, z]); else DISPLAY.push([x + 1.5, 0, z]); }
  for (let x = 54; x <= 138; x += 12) for (const z of [-16, -8, 8, 16]) { if (Math.hypot(x - CAR_X, z) < 9) continue; if ((x / 12 + z / 8) % 2) SPAWNS.push([x, 0, z]); else DISPLAY.push([x, 0, z]); }
  for (const z of [-18, -10, -3, 3, 10, 18]) { SPAWNS.push([148, 0, z]); SPAWNS.push([-108, 0, z]); for (const F of [F1, F2]) { SPAWNS.push([-106, F, z]); SPAWNS.push([146, F, z]); } }
  for (const F of [F1, F2]) for (const bx of BRIDGES[FLOORS.indexOf(F)]) for (const z of [-12, -4, 4, 12]) SPAWNS.push([bx[0] + 3, F, z]);
  for (const [x, y, z] of [[-26, 0, 4], [-12, 0, -5], [12, 0, 5], [26, 0, -4], [-60, 0, 0], [-90, 0, -10], [-80, 0, 12], [52, 0, 0], [62, 0, 12], [90, 0, -8], [120, 0, 10], [130, 0, -12], [-50, F1, 26], [-10, F1, -26], [50, F1, 26], [100, F1, -26], [-80, F1, -26], [130, F1, 26], [-30, F2, 26], [30, F2, -26], [90, F2, 26], [-90, F2, -26], [120, F2, -26], [-106, F1, 0], [146, F2, 0], [43, F1, 0], [11, F2, 0], [-77, F1, 0], [131, F2, 0]]) PICK_SPOTS.push([x, y, z]);
}
// Trunk is a tight AABB on the visible bole so the 3 m planter can be circled at floor level and the rim stays walkable.
// Canopy starts above a full jump from the rim (feet peak ~y+1.97, head ~y+3.72) so it is not a low ceiling on the pot, but still fills the frond volume.
// TREE_CANOPY_R matches the planter so boss/enemy nav footprints stay the same (bossPropHit ignores minY).
const TREE_R = 0.4, TREE_H = 5.0, TREE_CANOPY_R = 1.5, TREE_CANOPY_Y = 3.8;
function palmPlanter(x, z, y = 0) {
  boxAt(3, 0.9, 3, M.conc, x, y, z); const soil = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.05, 2.7), M.soil); soil.position.set(x, y + 0.9, z); scene.add(soil);
  addSolid(x - TREE_R, x + TREE_R, y + 0.9, y + TREE_H, z - TREE_R, z + TREE_R);
  addSolid(x - TREE_CANOPY_R, x + TREE_CANOPY_R, y + TREE_CANOPY_Y, y + TREE_H, z - TREE_CANOPY_R, z + TREE_CANOPY_R);
  TREES.push([x, z, y]);
  let px = x, py = y + 0.9, pz = z; const lean = rand(-0.15, 0.15);
  for (let i = 0; i < 7; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - i * 0.012, 0.19 - i * 0.012, 0.6, 8), M.trunk); px += lean * 0.25; seg.position.set(px, py + 0.3, pz); seg.rotation.z = -lean; seg.castShadow = true; addMesh(seg); py += 0.58; }
  for (let i = 0; i < 8; i++) { const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 2.4), M.leaf); const g = new THREE.Group(); g.position.set(px, py, pz); g.rotation.y = i / 8 * Math.PI * 2; scene.add(g); leaf.position.set(0, 0, 1.0); leaf.rotation.x = -Math.PI / 2 + 0.7; leaf.castShadow = true; g.add(leaf); levelMeshes.push(leaf); }
}
function bench(x, z, y = 0, ry = 0) { const gr = new THREE.Group(); gr.position.set(x, y, z); gr.rotation.y = ry; scene.add(gr); const a = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.7), M.wood), b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.5), M.dark); a.position.y = 0.47; b.position.y = 0.25; a.receiveShadow = b.receiveShadow = true; gr.add(a, b); levelMeshes.push(a, b);
  if (ry) addSolid(x - 0.35, x + 0.35, y, y + 0.5, z - 1.2, z + 1.2); else addSolid(x - 1.2, x + 1.2, y, y + 0.5, z - 0.35, z + 0.35); }
function tippedTable(x, z, w, d, y = 0) { boxAt(w, 0.9, d, M.tableTop, x, y, z, true, true, true); const m = new THREE.Mesh(new THREE.BoxGeometry(w > d ? w : 0.06, 0.06, w > d ? 0.06 : d), M.steel); m.position.set(x, y + 0.95, z); scene.add(m); }
function vending(x, z, y = 0) {
  const [c, g] = mkc(128, 256); g.fillStyle = '#58341f'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#c8bfa0'; g.fillRect(14, 20, 100, 150); for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { g.fillStyle = pick(['#a02a24', '#2a5a8a', '#d0a030', '#3a7a3a']); g.fillRect(20 + k * 24, 28 + r * 36, 18, 28); }
  g.fillStyle = '#111'; g.fillRect(30, 190, 68, 30); const t = T(c, true, false); const m = std({ map: t, roughness: .5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25 });
  boxAt(1.1, 1.9, 0.85, M.dark, x, y, z, true, true, true); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.8), m); f.position.set(x, y + 0.95, z + (z > 0 ? -0.43 : 0.43)); f.rotation.y = z > 0 ? Math.PI : 0; scene.add(f);
}

function foodCourt() {
  const KD = [["MAMMA ROSSI'S PIZZA", 'pizza'], ['BURGER BARON', 'burger'], ['GOLDEN LOTUS CHINESE', 'chinese'], ['SALTY SAM PRETZELS', 'pretzel'], ['JUICY JUNCTION', 'juice'], ['CRUMBS & CO COOKIES', 'cookie'], ['DOGGIE DAYS HOT DOGS', 'hotdog'], ['SALSA SHACK TACOS', 'taco']];
  const defs = []; [60, 76, 92, 108, 124].forEach((p, i) => { defs.push({ n: KD[i][0], k: KD[i][1], wall: 'N', p }); defs.push({ n: KD[(i + 5) % 8][0], k: KD[(i + 5) % 8][1], wall: 'S', p }); }); [-14, 0, 14].forEach((p, i) => defs.push({ n: KD[6 + (i % 2)][0], k: KD[6 + (i % 2)][1], wall: 'E', p }));
  defs.forEach((d, i) => {
    const g = new THREE.Group(); const rotY = d.wall === 'N' ? Math.PI : d.wall === 'S' ? 0 : -Math.PI / 2;
    if (d.wall === 'N') g.position.set(d.p, 0, WZ); else if (d.wall === 'S') g.position.set(d.p, 0, -WZ); else g.position.set(WX1, 0, d.p);
    g.rotation.y = rotY; scene.add(g); g.updateMatrixWorld(true);
    const add = (geo, mat, x, y, z, shoot = true, cast = false) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = cast; g.add(m); if (shoot) levelMeshes.push(m); return m; };
    const W = 14, lam = M.laminate[i % M.laminate.length];
    add(new THREE.PlaneGeometry(W, 4.4), M.kitchen, 0, 2.2, 0.06, true);
    const mt = menuTex(d.k, d.n); const mm = std({ map: mt, emissive: 0xffffff, emissiveMap: mt, emissiveIntensity: i % 5 === 3 ? 0 : 1.2, roughness: .6 });
    // Menus sit on the back wall, fully below the canopy. The stall sign is the canopy fascia,
    // kept under the floor-1 slab (underside 5.1 m) so nothing punches through the ceiling.
    for (let k = 0; k < 3; k++) tagSign(add(new THREE.BoxGeometry(3.9, 1.15, 0.12), [M.dark, M.dark, M.dark, M.dark, mm, M.dark], -4.4 + k * 4.4, 2.35, 0.18, true), d.n + ' menu', 'menu');
    add(new THREE.BoxGeometry(W, 0.8, 2.0), M.dark, 0, 3.65, 1.0, true, true);
    const sg = signMat(d.n, i + 1, i === 5 ? 'flicker' : i === 2 ? 'broken' : 'on'); tagSign(add(new THREE.BoxGeometry(10.4, 0.85, 0.18), [M.dark, M.dark, M.dark, M.dark, sg, M.dark], 0, 3.65, 2.08, true, true), d.n, 'sign');
    add(new THREE.BoxGeometry(W - 0.4, 1.0, 0.9), lam, 0, 0.5, 3.45, true, true); add(new THREE.BoxGeometry(W - 0.1, 0.06, 1.15), M.counterTop, 0, 1.03, 3.45, true);
    add(new THREE.PlaneGeometry(W - 1, 0.7), M.glass, 0, 1.45, 3.1, false);
    for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(2.2, 0.95, 0.9), M.steel, -4.8 + k * 3.2, 0.48, 1.6, true, true);
    add(new THREE.BoxGeometry(W, 0.08, 1.0), M.conc, 0, 3.22, 1.15, false);
    const lt = add(new THREE.BoxGeometry(W - 1, 0.04, 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.4, 1.9, 1.2) }), 0, 3.22, 1.55, false);
    // solid footprint (staff side)
    const pts = [[-W / 2, 0], [W / 2, 0], [-W / 2, 3.95], [W / 2, 3.95]].map(([x, z]) => g.localToWorld(new V3(x, 0, z)));
    addSolid(Math.min(...pts.map(p => p.x)), Math.max(...pts.map(p => p.x)), 0, 4.6, Math.min(...pts.map(p => p.z)), Math.max(...pts.map(p => p.z)));
  });
  // seating: instanced tables and chairs
  const tops = [], chairs = [];
  for (let x = 56; x <= 136; x += 8) for (const z of [-12, -4, 4, 12]) {
    if (Math.abs(x - CAR_X) < 9.5 && Math.abs(z) < 9.5) continue; if (Math.random() < 0.12) continue;
    const tx = x + rand(-0.6, 0.6), tz = z + rand(-0.6, 0.6); tops.push([tx, tz]); addSolid(tx - 0.62, tx + 0.62, 0, 0.78, tz - 0.62, tz + 0.62);
    for (let k = 0; k < 4; k++) { const a = k * 1.5708 + rand(-0.4, 0.4); chairs.push([tx + Math.cos(a) * 1.0, tz + Math.sin(a) * 1.0, -a + 1.5708, Math.random() < 0.12]); }
  }
  const dummy = new THREE.Object3D();
  const mkI = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.receiveShadow = true; scene.add(m); return m; };
  const topI = mkI(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 20), M.tableTop, tops.length), pedI = mkI(new THREE.CylinderGeometry(0.06, 0.06, 0.72, 8), M.steel, tops.length), baseI = mkI(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 12), M.steel, tops.length);
  topI.castShadow = true; tops.forEach(([x, z], i) => { dummy.rotation.set(0, 0, 0); dummy.position.set(x, 0.75, z); dummy.updateMatrix(); topI.setMatrixAt(i, dummy.matrix); dummy.position.set(x, 0.37, z); dummy.updateMatrix(); pedI.setMatrixAt(i, dummy.matrix); dummy.position.set(x, 0.015, z); dummy.updateMatrix(); baseI.setMatrixAt(i, dummy.matrix); });
  levelMeshes.push(topI);
  const seatMat = std({ color: 0xffffff, roughness: .55 }), seatI = mkI(new THREE.BoxGeometry(0.42, 0.05, 0.42), seatMat, chairs.length), backI = mkI(new THREE.BoxGeometry(0.42, 0.42, 0.04), seatMat, chairs.length), postI = mkI(new THREE.BoxGeometry(0.05, 0.42, 0.05), M.steel, chairs.length);
  const col = new THREE.Color(); chairs.forEach(([x, z, ry, tip], i) => {
    const c = pick(['#7a5a3a', '#4a5a5a', '#8a4a3a', '#5a5060', '#66704a', '#8a7440']); col.set(c); seatI.setColorAt(i, col); backI.setColorAt(i, col);
    const set = (inst, ox, oy, oz) => { dummy.position.set(x, 0, z); dummy.rotation.set(0, ry, 0); dummy.translateX(ox); dummy.translateY(oy); dummy.translateZ(oz); if (tip) { dummy.rotateX(1.4 * 1); dummy.position.y = 0.2; } dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix); };
    set(seatI, 0, 0.45, 0); set(backI, 0, 0.7, -0.2); set(postI, 0, 0.22, 0);
  });
  levelMeshes.push(seatI, backI);
  // trash cans, tray returns
  const tcGeo = new THREE.CylinderGeometry(0.32, 0.28, 0.9, 12), tcMat = std({ color: 0x4a4e48, roughness: .5, metalness: .5 });
  for (const [x, z] of [[46, 2], [46, -2], [140, 18], [140, -18], [58, 21], [88, -21], [132, 21], [134, -21], [40, 16], [40, -16], [-45, 12], [-45, -12]]) { const m = new THREE.Mesh(tcGeo, tcMat); m.position.set(x, 0.45, z); m.castShadow = m.receiveShadow = true; addMesh(m); addSolid(x - 0.3, x + 0.3, 0, 0.9, z - 0.3, z + 0.3); }
  for (const [x, z, ry] of [[48, 12, 0], [48, -12, 0], [146, 0, Math.PI / 2]]) {
    const gp = new THREE.Group(); gp.position.set(x, 0, z); gp.rotation.y = ry; scene.add(gp); const mk = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; gp.add(m); levelMeshes.push(m); };
    mk(new THREE.BoxGeometry(1.4, 1.5, 0.6), M.steel, 0, 0.75, 0);
    for (let k = 0; k < 5; k++) mk(new THREE.BoxGeometry(1.3, 0.04, 0.5), M.dark, 0, 0.35 + k * 0.25, 0.05);
    const s2 = signMat('TRAYS', 2, 'on'); const b = signBox(1.2, 0.3, 0.08, s2); b.position.set(0, 1.7, 0.32); gp.add(b); tagSign(b, 'TRAYS', 'sign');
    gp.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(gp); addSolid(bb.min.x, bb.max.x, 0, 1.6, bb.min.z, bb.max.z);
  }
  // carousel
  carousel = new THREE.Group(); carousel.position.set(CAR_X, 0, 0); scene.add(carousel); carousel.userData.dynamic = true;
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.3, 0.4, 28), std({ color: 0x6a645a, roughness: .7 })); platform.position.y = 0.2; platform.receiveShadow = platform.castShadow = true; scene.add(platform); platform.position.set(CAR_X, 0.2, 0);
  addSolid(CAR_X - CAR_R, CAR_X + CAR_R, 0, 6.5, -CAR_R, CAR_R); // carousel: player + boss (cylinder test is tighter; this AABB also stops the player)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 4.6, 16), M.steel); pole.position.y = 2.5; pole.castShadow = true; carousel.add(pole);
  const [cc, cg] = mkc(256, 64); for (let i = 0; i < 16; i++) { cg.fillStyle = i % 2 ? '#8a8272' : '#7a2c26'; cg.fillRect(i * 16, 0, 16, 64); } stain(cg, 256, 64, 8, 10, 40, '30,25,18', .15, .4); const ct = T(cc);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 1.8, 24, 1, true), std({ map: ct, roughness: .8, side: THREE.DoubleSide })); roof.position.y = 5.6; roof.castShadow = true; carousel.add(roof);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.3, 24, 1, true), std({ map: ct, roughness: .8, side: THREE.DoubleSide })); rim.position.y = 4.65; carousel.add(rim);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3, 2.2, 1.1) }), 24); const bd = new THREE.Object3D();
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; bd.position.set(Math.cos(a) * 4.7, 4.45, Math.sin(a) * 4.7); const lit = (i % 5 !== 2); bd.scale.setScalar(lit ? 1 : 0.0001); bd.updateMatrix(); bulbs.setMatrixAt(i, bd.matrix); } carousel.add(bulbs);
  const horseMat = std({ color: 0xb0a898, roughness: .45 }), brass = std({ color: 0xa08840, metalness: .8, roughness: .35 });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.283, hg = new THREE.Group(); hg.position.set(Math.cos(a) * 2.8, 0, Math.sin(a) * 2.8); hg.rotation.y = -a + Math.PI / 2; carousel.add(hg);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 4.2, 6), brass); p.position.y = 2.5; hg.add(p);
    const y0 = 1.2 + (i % 2) * 0.5, part = (w, h, d, x, y, z, rx) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), horseMat); m.position.set(x, y0 + y, z); if (rx) m.rotation.x = rx; m.castShadow = true; hg.add(m); };
    part(0.38, 0.5, 1.0, 0, 0, 0); part(0.2, 0.55, 0.22, 0, 0.35, 0.55, -0.5); part(0.2, 0.22, 0.4, 0, 0.62, 0.8, -0.2);
    for (const lx of [-0.12, 0.12]) { part(0.1, 0.45, 0.1, lx, -0.4, 0.38); part(0.1, 0.45, 0.1, lx, -0.4, -0.38); } part(0.1, 0.4, 0.1, 0, -0.1, -0.6, 0.5);
  }
  boxAt(7.4, 0.5, 2.6, M.conc, CAR_X, 0, 0, true, false, false); boxAt(2.6, 0.5, 7.4, M.conc, CAR_X, 0, 0, true, false, false);
  const cs = signMat('STARLIGHT CAROUSEL', 0, 'on'); const cb = signBox(5, 0.9, 0.2, cs); cb.position.set(0, 3.0, 4.5); carousel.add(cb); tagSign(cb, 'STARLIGHT CAROUSEL', 'sign');
  // hanging signs over the seating (cables to the skylight beams)
  const hs = signMat('FOOD COURT', 3, 'flicker'); for (const X of [64, 118]) { for (const sx of [1, -1]) { const b = signBox(9, 1.6, 0.2, hs); b.rotation.y = sx > 0 ? 0 : Math.PI; b.position.set(X, 13.4, 0.12 * sx); b.castShadow = true; scene.add(b); tagSign(b, 'FOOD COURT', 'sign'); }
    for (const dx of [-3.5, 3.5]) { const cb2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6), M.dark); cb2.position.set(X + dx, 15.5, 0); scene.add(cb2); } }
  { const m = signMat('FOOD COURT', 3, 'on'); const b = signBox(22, 2.6, 0.3, m); b.rotation.y = -Math.PI / 2; b.position.set(WX1 - 0.5, 8.2, 0); scene.add(b); tagSign(b, 'FOOD COURT wall', 'sign'); }
}
// ---------- lights: fixtures + dynamic nearest-light pool ----------
function addFix(x, y, z, floor, state) { FIX.push({ x, y, z, floor, state, id: FIX.length }); }
function buildFixtures() {
  for (let x = -94; x <= 140; x += 12) for (const s of [1, -1]) { addFix(x, F1 - 0.75, s * 26, 0, 'on'); addFix(x, F2 - 0.75, s * 26, F1, 'on'); addFix(x, CEIL - 0.3, s * 26, F2, 'on'); }
  for (let x = -90; x <= 134; x += 18) for (const z of [-8, 8]) addFix(x, 13.4, z, 0, 'on');
  for (const F of [F1, F2]) for (const x of [-106, 146]) addFix(x, F + 4.2, 0, F, 'on');
  FIX.forEach((f, i) => { const r = ((i * 7919) % 100) / 100; f.state = r < 0.62 ? 'on' : r < 0.74 ? 'flick' : 'off'; f.lit = f.state !== 'off'; });
  const hg = new THREE.BoxGeometry(1.5, 0.09, 0.36), tg = new THREE.BoxGeometry(1.3, 0.03, 0.22);
  const hous = new THREE.InstancedMesh(hg, M.dark, FIX.length); const onF = FIX.filter(f => f.state === 'on'); const tubes = new THREE.InstancedMesh(tg, new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.2, 3.5, 3.0) }), onF.length);
  const o = new THREE.Object3D(); FIX.forEach((f, i) => { o.position.set(f.x, f.y, f.z); o.rotation.set(0, (f.id % 2) * 1.5708, 0); o.updateMatrix(); hous.setMatrixAt(i, o.matrix); });
  onF.forEach((f, i) => { o.position.set(f.x, f.y - 0.06, f.z); o.rotation.set(0, (f.id % 2) * 1.5708, 0); o.updateMatrix(); tubes.setMatrixAt(i, o.matrix); });
  scene.add(hous); scene.add(tubes);
  const fm = [new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.2, 3.5, 3.0) }), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.0, 3.4, 3.0) })];
  FIX.filter(f => f.state === 'flick').forEach((f, i) => { const m = new THREE.Mesh(tg, fm[i % 2]); m.position.set(f.x, f.y - 0.06, f.z); m.rotation.y = (f.id % 2) * 1.5708; f.mesh = m; scene.add(m); });
  flickMeshes.push(...fm);
}
function flickerVal(t, id) { const ph = (t * 0.7 + id * 1.73) % 4.7; return ph < 0.1 ? 0.08 : ph < 0.17 ? 1 : ph < 0.26 ? 0.25 : ph < 0.31 ? 0.9 : 1; }
const LIGHTS = { power: 1 };
function buildLights() {
  scene.add(new THREE.HemisphereLight(0xa898ff, 0x40203c, 1.0));
  const moon = LIGHTS.moon = new THREE.DirectionalLight(0xb8a8ff, 2.4); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
  const sc = moon.shadow.camera; sc.left = -38; sc.right = 38; sc.top = 38; sc.bottom = -38; sc.near = 1; sc.far = 140; moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.05; moon.target.userData.dynamic = true; scene.add(moon, moon.target);
  LIGHTS.moonOff = new V3(14, 45, 10);
  LIGHTS.slots = [];
  for (let i = 0; i < 5; i++) {
    const spot = i < 2; const l = spot ? new THREE.SpotLight(0xffeaf6, 0, 26, 1.0, 0.75, 2) : new THREE.PointLight(0xf0e6ff, 0, 24, 2);
    if (spot) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = 0.5; l.shadow.camera.far = 26; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.04; l.target.userData.dynamic = true; scene.add(l.target); }
    scene.add(l); LIGHTS.slots.push({ l, spot, fix: null, k: 0, drop: false, base: spot ? 420 : 150 });
  }
  LIGHTS.fx = new THREE.PointLight(0xffa850, 0, 40, 2); scene.add(LIGHTS.fx); LIGHTS.t = 0;
}
const _cand = [];
function updateLights(dt, time, pp) {
  const moon = LIGHTS.moon; moon.position.set(pp.x + LIGHTS.moonOff.x, LIGHTS.moonOff.y, pp.z + LIGHTS.moonOff.z); moon.target.position.set(pp.x, 0, pp.z);
  LIGHTS.t -= dt;
  if (LIGHTS.t <= 0) { LIGHTS.t = 0.2; _cand.length = 0; for (const f of FIX) { if (!f.lit) continue; const dx = f.x - pp.x, dz = f.z - pp.z, dy = (f.y - pp.y - 1.6); const d = dx * dx + dz * dz + dy * dy * 0.6; _cand.push([d, f]); } _cand.sort((a, b) => a[0] - b[0]); LIGHTS.want = _cand.slice(0, 5).map(c => c[1]); }
  const want = LIGHTS.want || []; const held = new Set(LIGHTS.slots.map(s => s.fix).filter(Boolean));
  for (const s of LIGHTS.slots) {
    if (s.fix && !want.includes(s.fix)) s.drop = true;
    if (s.drop) { s.k -= dt * 5; if (s.k <= 0) { s.k = 0; s.drop = false; held.delete(s.fix); s.fix = null; } }
    if (!s.fix) { const nf = want.find(f => !held.has(f)); if (nf) { s.fix = nf; held.add(nf); s.l.position.set(nf.x, nf.y - 0.15, nf.z); if (s.spot) s.l.target.position.set(nf.x, nf.floor, nf.z); } }
    else if (!s.drop) s.k = Math.min(1, s.k + dt * 4);
    const fl = s.fix ? (s.fix.state === 'flick' ? flickerVal(time, s.fix.id) : 1) : 0; s.l.intensity = s.base * s.k * fl * LIGHTS.power;
  }
  const a = flickerVal(time, 3) * LIGHTS.power, b = flickerVal(time, 11) * LIGHTS.power; flickMeshes[0].color.setRGB(3.2 * a, 3.5 * a, 3.0 * a); flickMeshes[1].color.setRGB(3.0 * b, 3.4 * b, 3.0 * b);
  FLICK_SIGNS.forEach((m, i) => { m.emissiveIntensity = 1.7 * flickerVal(time, 20 + i * 5) * LIGHTS.power; });
}
// drop spawn / display / pickup candidates that are inside geometry or hover over a void (checked against the collision grid)
function validateTables() {
  const ok = (p, r) => { if (blocked(p[0], p[2], p[1], p[1] + 1.9, r)) return false; return Math.abs(groundAt(p[0], p[2], p[1], 0.3) - p[1]) < 0.2; };
  for (const [arr, r] of [[SPAWNS, 0.5], [DISPLAY, 0.5], [PICK_SPOTS, 0.4]]) { const keep = arr.filter(p => ok(p, r)); arr.length = 0; arr.push(...keep); }
}
// ---------- spatial grid for collisions ----------
const CELL = 4, GX0 = -118, GZ0 = -132, GNX = Math.ceil(278 / CELL) + 1, GNZ = Math.ceil(266 / CELL) + 1, cells = [];
function buildGrid() {
  for (let i = 0; i < GNX * GNZ; i++) cells.push([]);
  for (const s of solids) {
    const x0 = Math.max(0, Math.floor((s.minX - GX0) / CELL)), x1 = Math.min(GNX - 1, Math.floor((s.maxX - GX0) / CELL)), z0 = Math.max(0, Math.floor((s.minZ - GZ0) / CELL)), z1 = Math.min(GNZ - 1, Math.floor((s.maxZ - GZ0) / CELL));
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) cells[iz * GNX + ix].push(s);
  }
}
const NEAR = []; let nearN = 0;
function gather(x, z, r) {
  nearN = 0; const x0 = Math.max(0, Math.floor((x - r - GX0) / CELL)), x1 = Math.min(GNX - 1, Math.floor((x + r - GX0) / CELL)), z0 = Math.max(0, Math.floor((z - r - GZ0) / CELL)), z1 = Math.min(GNZ - 1, Math.floor((z + r - GZ0) / CELL));
  for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) { const c = cells[iz * GNX + ix]; for (let k = 0; k < c.length; k++) NEAR[nearN++] = c[k]; }
  return nearN;
}
function topAt(s, x, r, z) { if (!s.ramp) return s.maxY; const R = s.ramp, u = R.axis === 'z' ? z : x, f = xx => R.y0 + clamp((xx - R.x0) / (R.x1 - R.x0), 0, 1) * (R.y1 - R.y0); return Math.max(f(u - r), f(u + r)); }
const overl = (s, x, z, r) => !(x + r <= s.minX || x - r >= s.maxX || z + r <= s.minZ || z - r >= s.maxZ);

function isLargeBossProp(s) {
  const h = s.maxY - s.minY, w = s.maxX - s.minX, d = s.maxZ - s.minZ;
  return h >= 1.5 || (h >= 0.6 && w >= 3 && d >= 3);
}
function bossPropHit(x, z, r) {
  if (Math.hypot(x - CAR_X, z) < r + CAR_R - 0.001) return 'carousel';
  const n = gather(x, z, r);
  for (let i = 0; i < n; i++) {
    const s = NEAR[i];
    if (!isLargeBossProp(s)) continue;
    if (overl(s, x, z, r) && s.maxY > 0.5) return s;
  }
  return null;
}
function unstickBoss(b) {
  let guard = 0;
  while (bossPropHit(b.pos.x, b.pos.z, b.r) && guard++ < 24) {
    const hit = bossPropHit(b.pos.x, b.pos.z, b.r);
    if (hit === 'carousel') {
      const dx = b.pos.x - CAR_X, dz = b.pos.z, d = Math.hypot(dx, dz) || 1, need = CAR_R + b.r + 0.06;
      b.pos.x = CAR_X + dx / d * need; b.pos.z = dz / d * need; continue;
    }
    if (hit && hit.minX != null) {
      const cx = (hit.minX + hit.maxX) / 2, cz = (hit.minZ + hit.maxZ) / 2;
      const dx = b.pos.x - cx, dz = b.pos.z - cz, d = Math.hypot(dx, dz) || 1;
      b.pos.x += dx / d * 0.45; b.pos.z += dz / d * 0.45;
    } else break;
  }
  return !bossPropHit(b.pos.x, b.pos.z, b.r);
}
function resolveBossMove(b, nx, nz) {
  unstickBoss(b);
  const r = b.r;
  if (!bossPropHit(nx, nz, r)) { b.pos.x = nx; b.pos.z = nz; return 'ok'; }
  if (!bossPropHit(nx, b.pos.z, r)) { b.pos.x = nx; return 'slide'; }
  if (!bossPropHit(b.pos.x, nz, r)) { b.pos.z = nz; return 'slide'; }
  const dx = nx - b.pos.x, dz = nz - b.pos.z, L = Math.hypot(dx, dz) || 1;
  const px = -dz / L, pz = dx / L;
  for (const s of [1, -1]) {
    for (const a of [1.6, 3.2, 5.0, 7.0, 9.0]) {
      const tx = b.pos.x + dx + px * s * a, tz = b.pos.z + dz + pz * s * a;
      if (!bossPropHit(tx, tz, r)) { b.pos.x = tx; b.pos.z = tz; return 'around'; }
    }
  }
  return 'blocked';
}
function blocked(x, z, feet, head, r) { const n = gather(x, z, r); for (let i = 0; i < n; i++) { const s = NEAR[i]; if (!overl(s, x, z, r)) continue; if (topAt(s, x, r, z) > feet + STEP && s.minY < head) return true; } return false; }
function groundAt(x, z, feet, r) { let g = 0; const n = gather(x, z, r); for (let i = 0; i < n; i++) { const s = NEAR[i]; if (!overl(s, x, z, r)) continue; const t = topAt(s, x, r, z); if (t <= feet + STEP && t > g) g = t; } return g; }
function ceilingAt(x, z, feet, r) { let c = 1e9; const n = gather(x, z, r); for (let i = 0; i < n; i++) { const s = NEAR[i]; if (!overl(s, x, z, r)) continue; if (s.minY > feet + 0.5 && s.minY < c) c = s.minY; } return c; }
function pointInSolid(x, y, z) { const n = gather(x, z, 0.05); for (let i = 0; i < n; i++) { const s = NEAR[i]; if (x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ && y > s.minY && y < topAt(s, x, 0, z)) return s; } return null; }
// projectile (grenade) solidity: like pointInSolid, but railing colliders only count up to their VISIBLE top (a grenade that clears the visible rail is over it)
function pointInSolidProj(x, y, z) { const n = gather(x, z, 0.05); for (let i = 0; i < n; i++) { const s = NEAR[i]; if (x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ && y > s.minY && y < (s.visTop != null ? s.visTop : topAt(s, x, 0, z))) return s; } return null; }
// first solid hit by the straight segment a->b (projectile rules), sampled every <= 0.08 m; returns {p:V3 last clear point, s:solid} or null
function segmentSolidProj(a, b) { const L = a.distanceTo(b), n = Math.max(1, Math.ceil(L / 0.08)); let prev = a; for (let i = 1; i <= n; i++) { const q = _segP.copy(a).lerp(b, i / n); const s = pointInSolidProj(q.x, q.y, q.z); if (s) return { p: prev.clone(), s }; prev = _segP2.copy(q); } return null; }
const _segP = new V3(), _segP2 = new V3();
function moveEntity(e, dt) {
  const p = e.pos;
  const nx = p.x + e.vel.x * dt; if (!blocked(nx, p.z, p.y, p.y + e.h, e.r)) p.x = nx; else e.vel.x = 0;
  const nz = p.z + e.vel.z * dt; if (!blocked(p.x, nz, p.y, p.y + e.h, e.r)) p.z = nz; else e.vel.z = 0;
  const g = groundAt(p.x, p.z, p.y, e.r); let ny = p.y + e.vel.y * dt;
  if (e.vel.y > 0) { const c = ceilingAt(p.x, p.z, p.y, e.r); if (ny + e.h > c) { ny = c - e.h; e.vel.y = 0; } }
  if (ny <= g) { ny = g; e.vel.y = Math.max(0, e.vel.y); e.onGround = true; } else if (e.onGround && e.vel.y <= 0 && p.y - g < 0.55) { ny = g; e.vel.y = 0; } else e.onGround = false;
  p.y = ny; if (p.y < -20) { p.set(START[0], START[1], START[2]); e.vel.set(0, 0, 0); }
}
// ---------- atmosphere: light shafts + dust motes + fountain spray ----------
function buildAtmosphere() {
  const L = new V3(-14, -45, -10), dx = L.x / -L.y * (CEIL - 0.2), dz = L.z / -L.y * (CEIL - 0.2);
  const shaftMat = new THREE.MeshBasicMaterial({ map: TEX.shaft, color: 0xc09cff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const sk of SKY) {
    let n = 0; for (let x = sk.x0 + sk.sx / 2; x < sk.x1; x += sk.sx) for (let z = sk.z0 + sk.sz / 2; z < sk.z1; z += sk.sz) {
      if (Math.random() > 0.3 || n > 14) continue; n++; const w = sk.sx * 0.8, d = sk.sz * 0.8;
      for (const along of [0, 1]) {
        const geo = new THREE.BufferGeometry(); const x0 = x - (along ? 0 : w / 2), x1 = x + (along ? 0 : w / 2), z0 = z - (along ? d / 2 : 0), z1 = z + (along ? d / 2 : 0);
        const pos = new Float32Array([x0, CEIL, z0, x1, CEIL, z1, x1 + dx, 0.1, z1 + dz, x0 + dx, 0.1, z0 + dz]); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
        const m = new THREE.Mesh(geo, shaftMat); m.frustumCulled = false; scene.add(m);
      }
      SHAFTS.push([x + dx, z + dz, w, d]);
    }
  }
  LIVED.shaftMat = shaftMat;
  // dust motes
  const N = 450, g = new THREE.BufferGeometry(); const p = new Float32Array(N * 3); for (let i = 0; i < N; i++) { p[i * 3] = rand(-30, 30); p[i * 3 + 1] = rand(0.5, 10); p[i * 3 + 2] = rand(-30, 30); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const motes = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffb8ec, size: 0.045, map: TEX.dot, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); motes.frustumCulled = false; scene.add(motes);
  LIGHTS.motes = { p, g, vel: Array.from({ length: N }, () => [rand(-.08, .08), rand(-.04, .05), rand(-.08, .08)]) };
}
function updateMotes(dt, pp) {
  const M2 = LIGHTS.motes; if (!M2) return; const p = M2.p;
  for (let i = 0; i < p.length / 3; i++) {
    const j = i * 3, v = M2.vel[i]; p[j] += v[0] * dt; p[j + 1] += v[1] * dt; p[j + 2] += v[2] * dt;
    if (p[j] < pp.x - 30) p[j] += 60; else if (p[j] > pp.x + 30) p[j] -= 60; if (p[j + 2] < pp.z - 30) p[j + 2] += 60; else if (p[j + 2] > pp.z + 30) p[j + 2] -= 60;
    if (p[j + 1] > 10.5) p[j + 1] = 0.5; else if (p[j + 1] < 0.3) p[j + 1] = 10;
  }
  M2.g.attributes.position.needsUpdate = true;
}
const SPRAY_N = 160, sprayGeo = new THREE.BufferGeometry(), sprayPos = new Float32Array(SPRAY_N * 3), sprayVel = new Float32Array(SPRAY_N * 3);
for (let i = 0; i < SPRAY_N; i++) sprayPos[i * 3 + 1] = -99;
sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ color: 0x8fa4a8, size: 0.06, map: TEX.dot, transparent: true, opacity: 0.6, depthWrite: false })); spray.frustumCulled = false; scene.add(spray);
function updateSpray(dt) {
  for (let i = 0; i < SPRAY_N; i++) { const j = i * 3;
    if (sprayPos[j + 1] < 0.62) { const a = Math.random() * 6.283, sp = rand(0.3, 1.1); sprayPos[j] = FOUNT_X; sprayPos[j + 1] = 2.6; sprayPos[j + 2] = 0; sprayVel[j] = Math.cos(a) * sp; sprayVel[j + 1] = rand(1.2, 2.8); sprayVel[j + 2] = Math.sin(a) * sp; if (Math.random() < 0.5) sprayPos[j + 1] += Math.random() * 1.4; }
    sprayVel[j + 1] -= 9.8 * dt; sprayPos[j] += sprayVel[j] * dt; sprayPos[j + 1] += sprayVel[j + 1] * dt; sprayPos[j + 2] += sprayVel[j + 2] * dt; }
  sprayGeo.attributes.position.needsUpdate = true;
}
// ---------- NEON EDITION: glowing tube lighting (instanced per colour, ~6 draw calls) ----------
function buildNeon() {
  const lists = new Map(), tube = (col, x0, y0, z0, x1, y1, z1, t = 0.05) => { let l = lists.get(col); if (!l) lists.set(col, l = []); l.push([x0, y0, z0, x1, y1, z1, t]); };
  const [P, C, Y, U, G, O] = NEON_COLS;
  for (const F of [F1, F2]) for (const s of [1, -1]) { const c = (s > 0) === (F < 6) ? P : C, z = s * (VZ - 0.16); tube(c, VX0, F - 0.25, z, VX1, F - 0.25, z); tube(s > 0 ? U : P, VX0, F + 0.05, z, VX1, F + 0.05, z, 0.04); }
  for (const [x, fy, fh, s, idx] of SHOPS) { const c = NEON_COLS[idx % 6], z = s * (WZ - 0.48); tube(c, x - 3.1, fy + fh - 1.39, z, x + 3.1, fy + fh - 1.39, z, 0.04); tube(NEON_COLS[(idx + 3) % 6], x - 5.5, fy + 0.15, s * (WZ - 0.64), x - 5.5, fy + fh - 0.25, s * (WZ - 0.64), 0.05); }
  for (const [z, fy, fh, sx, idx, wx] of SHOPS_X) { const c = NEON_COLS[idx % 6], x = wx - sx * 0.48; tube(c, x, fy + fh - 1.39, z - 3.1, x, fy + fh - 1.39, z + 3.1, 0.04); }
  for (const W of WINGS) for (const F of [F1, F2]) for (const x of [W.c - WVH + 0.16, W.c + WVH - 0.16]) { const z0 = W.s * WZ, z1 = W.s * WZE; tube(F < 6 ? P : C, x, F - 0.25, Math.min(z0, z1), x, F - 0.25, Math.max(z0, z1)); }
  for (const s of [1, -1]) for (let x = 46; x < 150; x += 10) tube([P, C, Y, O][((x - 46) / 10) % 4], x, 5.2, s * (WZ - 0.14), Math.min(x + 9.4, 150), 5.2, s * (WZ - 0.14), 0.07);
  tube(C, WX1 - 0.16, 5.2, -28, WX1 - 0.16, 5.2, 28, 0.07); tube(P, WX0 + 0.5, 0.12, -28, WX0 + 0.5, 0.12, 28, 0.06); tube(U, WX0 + 0.4, 11.0, -22, WX0 + 0.4, 11.0, 22, 0.08);
  const geo = new THREE.BoxGeometry(1, 1, 1), o = new THREE.Object3D();
  for (const [col, l] of lists) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.4), toneMapped: false }), im = new THREE.InstancedMesh(geo, mat, l.length);
    l.forEach((t, i) => { o.position.set((t[0] + t[3]) / 2, (t[1] + t[4]) / 2, (t[2] + t[5]) / 2); o.scale.set(Math.max(Math.abs(t[3] - t[0]), t[6]), Math.max(Math.abs(t[4] - t[1]), t[6]), Math.max(Math.abs(t[5] - t[2]), t[6])); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.frustumCulled = false; scene.add(im);
  }
}

// ---- draw-call diet: static boxes/planes that share a material are merged into ~20 m chunks (keeps frustum culling + raycasting) ----
function mergeStatic() {
  scene.updateMatrixWorld(true);
  const groups = new Map(), shootSet = new Set(levelMeshes), cand = [];
  const walk = (o) => { if (o === carousel || o.userData.dynamic || o === camera || o.isLight) return;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.visible && !Array.isArray(o.material) && !o.material.transparent && o.geometry.attributes.position && o.geometry.attributes.normal && o.geometry.attributes.uv && !o.userData.merged && !o.onBeforeRender.length) cand.push(o);
    for (const c of o.children) walk(c); };
  walk(scene);
  for (const m of cand) { const e = m.matrixWorld.elements, key = [m.material.uuid, Math.floor(e[12] / 20), Math.floor(e[13] / 5.5), e[14] > 0 ? 1 : 0, m.castShadow ? 1 : 0, m.receiveShadow ? 1 : 0, shootSet.has(m) ? 1 : 0].join('|'); let a = groups.get(key); if (!a) groups.set(key, a = []); a.push(m); }
  const v = new THREE.Vector3(), n3 = new THREE.Matrix3(); let after = 0; const dead = new Set();
  for (const list of groups.values()) { after++; if (list.length < 2) continue;
    let nv = 0, ni = 0; for (const m of list) { nv += m.geometry.attributes.position.count; ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni); let vo = 0, io = 0;
    for (const m of list) { const g = m.geometry, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv; n3.getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld); P[(vo + i) * 3] = v.x; P[(vo + i) * 3 + 1] = v.y; P[(vo + i) * 3 + 2] = v.z; v.fromBufferAttribute(na, i).applyMatrix3(n3).normalize(); N[(vo + i) * 3] = v.x; N[(vo + i) * 3 + 1] = v.y; N[(vo + i) * 3 + 2] = v.z; U[(vo + i) * 2] = ua.getX(i); U[(vo + i) * 2 + 1] = ua.getY(i); }
      if (g.index) for (let i = 0; i < g.index.count; i++) I[io++] = g.index.getX(i) + vo; else for (let i = 0; i < pa.count; i++) I[io++] = vo + i; vo += pa.count; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setIndex(new THREE.BufferAttribute(I, 1)); geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mm = new THREE.Mesh(geo, list[0].material); mm.castShadow = list[0].castShadow; mm.receiveShadow = list[0].receiveShadow; mm.userData.merged = list.length; scene.add(mm); if (shootSet.has(list[0])) levelMeshes.push(mm);
    for (const m of list) { if (m.parent) m.parent.remove(m); dead.add(m); m.geometry.dispose(); } }
  if (dead.size) { for (let i = levelMeshes.length - 1; i >= 0; i--) if (dead.has(levelMeshes[i])) levelMeshes.splice(i, 1); }
  return { candidates: cand.length, chunks: after, removed: dead.size };
}
function aabbHit(a, b, eps) { return a[0] < b[1] - eps && a[1] > b[0] + eps && a[2] < b[3] - eps && a[3] > b[2] + eps && a[4] < b[5] - eps && a[5] > b[4] + eps; }
function meshWorldBox(m) { m.updateWorldMatrix(true, false); const bb = new THREE.Box3().setFromObject(m); return [bb.min.x, bb.max.x, bb.min.y, bb.max.y, bb.min.z, bb.max.z]; }
function auditSigns() {
  scene.updateMatrixWorld(true);
  const railBoxes = RAILS.map(([xa, xb, za, zb, y]) => {
    const alongX = Math.abs(xb - xa) > Math.abs(zb - za), t = 0.08;
    return alongX ? [Math.min(xa, xb), Math.max(xa, xb), y, y + 1.15, (za + zb) / 2 - t, (za + zb) / 2 + t, 'rail']
                  : [(xa + xb) / 2 - t, (xa + xb) / 2 + t, y, y + 1.15, Math.min(za, zb), Math.max(za, zb), 'rail'];
  });
  const glassBoxes = [];
  for (const m of GLASS_MESHES) { const b = meshWorldBox(m); // inflate thin planes so a piercing sign registers
    const dx = Math.max(0.04, (b[1] - b[0]) * 0.5), dy = Math.max(0.04, (b[3] - b[2]) * 0.5), dz = Math.max(0.04, (b[5] - b[4]) * 0.5);
    const cx = (b[0] + b[1]) / 2, cy = (b[2] + b[3]) / 2, cz = (b[4] + b[5]) / 2;
    glassBoxes.push([cx - dx, cx + dx, cy - dy, cy + dy, cz - dz, cz + dz, 'escGlass']); }
  const obstacles = railBoxes.concat(SLABS.map(s => s.concat()), glassBoxes);
  const hits = [], items = [];
  for (const m of SIGN_MESHES) {
    if (!m.parent) continue;
    const box = meshWorldBox(m), rec = { name: m.userData.signName || '?', kind: m.userData.signKind || 'sign', box: box.map(v => +v.toFixed(3)) };
    items.push(rec);
    for (const o of obstacles) {
      if (aabbHit(box, o, 0.03)) hits.push({ name: rec.name, kind: rec.kind, with: o[6] || 'slab', box: rec.box, other: o.slice(0, 6).map(v => +((+v).toFixed(3))) });
    }
  }
  return { signs: items.filter(i => i.kind === 'sign').length, menus: items.filter(i => i.kind === 'menu').length, total: items.length, hits, rails: RAILS.length, slabs: SLABS.length };
}

// ================= v17: a more lived-in mall (glossy floors, light pools, arcade glow, fountain jets, buzzing signs) =================
// Everything here is decorative: nothing is added to levelMeshes (shots) or solids (movement / nav), and no Math.random() is used,
// so the layout, collisions and routing are exactly as before. Instanced where it repeats (~6 extra draw calls in total).
function glowTex(kind) { const [c, g] = mkc(64, 64);
  if (kind === 'pool') { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  else { const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const im = g.getImageData(0, 0, 64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const k = Math.min(1, Math.min(x, 63 - x) / 10); im.data[(y * 64 + x) * 4 + 3] *= k; } g.putImageData(im, 0, 0); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const glowMat = (map, op) => new THREE.MeshBasicMaterial({ map, color: 0xffffff, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true });
function flatInst(list, mat, y) {   // list of [x, z, w, d, ry, colorHex, yOverride]
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, list.length), o = new THREE.Object3D(), col = new THREE.Color();
  list.forEach((q, i) => { o.position.set(q[0], q[6] != null ? q[6] : y, q[1]); o.rotation.set(-Math.PI / 2, 0, q[4] || 0, 'YXZ'); o.rotation.set(-Math.PI / 2, 0, 0); o.rotateZ(q[4] || 0); o.scale.set(q[2], q[3], 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, col.set(q[5])); });
  im.frustumCulled = false; im.userData.dynamic = true; im.renderOrder = 2; scene.add(im); return im; }
function buildLivedIn() {
  // ---- glossy floors: a tiny neon "mall at night" environment, prefiltered once (PMREM), on the floor materials only ----
  try {
    const [c, g] = mkc(256, 128); const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#1a0b33'); gr.addColorStop(0.45, '#2a1450'); gr.addColorStop(0.5, '#120822'); gr.addColorStop(1, '#07040e'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    const cols = ['#ff3fb4', '#3ff0ff', '#ffd84a', '#a66bff', '#6dff8a', '#ff8a3a']; for (let i = 0; i < 26; i++) { g.fillStyle = cols[i % 6]; g.globalAlpha = 0.9; g.fillRect((i * 97) % 256, 34 + (i * 13) % 22, 6 + (i * 7) % 18, 3); }
    g.globalAlpha = 0.55; g.fillStyle = '#d9d0ff'; for (let i = 0; i < 9; i++) g.fillRect(i * 29 + 4, 10, 14, 2); g.globalAlpha = 1;
    const et = new THREE.CanvasTexture(c); et.mapping = THREE.EquirectangularReflectionMapping; et.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(et).texture; pm.dispose(); et.dispose();
    for (const m of [M.floorA, M.floorW, M.floorF]) { m.envMap = env; m.envMapIntensity = 0.85; m.roughness = 0.58; m.metalness = 0.06; m.needsUpdate = true; }
    LIVED.env = env;
  } catch (e) { console.warn('glossy floor env unavailable', e); }
  // ---- fake reflections: soft neon streaks on the ground floor under the balcony tubes and in front of ground-floor shop signs ----
  const [P, C] = NEON_COLS, streaks = [];
  for (const s of [1, -1]) for (let x = VX0 + 6; x < VX1; x += 12) streaks.push([x, s * (VZ - 0.9), 11.6, 1.6, 0, s > 0 ? P : C]);
  for (const [x, fy, fh, s, idx] of SHOPS) if (fy < 1) streaks.push([x, s * (WZ - 1.7), 6.6, 1.5, 0, NEON_COLS[idx % 6]]);
  LIVED.streaks = flatInst(streaks, glowMat(glowTex('streak'), 0.16), 0.022);
  // ---- light haze: pools of moonlight where the skylight shafts land, breathing slowly with the shafts ----
  LIVED.pools = flatInst(SHAFTS.map(q => [q[0], q[1], q[2] * 1.5, q[3] * 1.5, 0, 0xb59cff]), glowMat(glowTex('pool'), 0.11), 0.03);
  // ---- arcade glow: cabinets behind the arcade windows (screens cycle colour), plus coloured light spilling onto the floor ----
  if (ARCADES.length) {
    const offs = [-3.43, -1.62, 1.62, 3.43], N = ARCADES.length * offs.length, o = new THREE.Object3D();
    const body = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.82, 1.78), new THREE.MeshBasicMaterial({ color: 0x0a0612 }), N);
    const scr = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.58, 0.46), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), N);
    const mq = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.72, 0.17), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), N);
    let k = 0; const cabs = [], spill = [];
    for (const a of ARCADES) { const nx = Math.sin(a.ry), nz = Math.cos(a.ry), tx = Math.cos(a.ry), tz = -Math.sin(a.ry);
      for (const off of offs) { const bx = a.x + tx * off + nx * 0.035, bz = a.z + tz * off + nz * 0.035; o.rotation.set(0, a.ry, 0); o.scale.set(1, 1, 1);
        o.position.set(bx, a.y + 0.89, bz); o.updateMatrix(); body.setMatrixAt(k, o.matrix);
        o.position.set(bx + nx * 0.01, a.y + 1.24, bz + nz * 0.01); o.updateMatrix(); scr.setMatrixAt(k, o.matrix);
        o.position.set(bx + nx * 0.01, a.y + 1.66, bz + nz * 0.01); o.updateMatrix(); mq.setMatrixAt(k, o.matrix); cabs.push({ h: (k * 0.137 + a.idx * 0.31) % 1, ph: k * 1.7 }); k++; }
      spill.push([a.x + nx * 1.9, a.z + nz * 1.9, 8.2, 3.6, a.ry, 0xff3fb4, a.y + 0.03]); }
    for (const im of [body, scr, mq]) { im.frustumCulled = false; im.userData.dynamic = true; scene.add(im); }
    const col = new THREE.Color(); for (let i = 0; i < N; i++) { scr.setColorAt(i, col.setHSL(cabs[i].h, 1, 0.6)); mq.setColorAt(i, col.setHSL((cabs[i].h + 0.5) % 1, 1, 0.55)); }
    LIVED.arc = { scr, mq, cabs, spill: flatInst(spill, glowMat(glowTex('pool'), 0.22), 0.03), n: N };
  }
  // ---- fountain: a ring of arcing jets from the rim + an underwater glow that slowly shifts colour ----
  { const fx = FOUNT_X, J = 8, PER = 26, n = J * PER, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { seed[i] = ((i * 7919) % 997) / 997; pos[i * 3 + 1] = -99; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xa8c8d0, size: 0.07, map: TEX.dot, transparent: true, opacity: 0.7, depthWrite: false })); pts.frustumCulled = false; pts.userData.dynamic = true; scene.add(pts);
    LIVED.jets = { g, pos, seed, J, PER, n, fx };
    LIVED.fglow = flatInst([[fx, 0, 6.4, 6.4, 0, 0x3ff0ff, 0.64]], glowMat(glowTex('pool'), 0.32), 0.64);
    M.water.emissive = new THREE.Color(0x0b3a44); M.water.emissiveIntensity = 0.6; }
  // ---- buzz sources: flickering shop signs + flickering fluorescent fixtures (used by the positional hum in 08c) ----
  scene.updateMatrixWorld(true); const fs = new Set(FLICK_SIGNS), v = new V3();
  for (const m of SIGN_MESHES) { const mats = [].concat(m.material || [], ...m.children.map(ch => ch.material || [])); const i = mats.findIndex(x => fs.has(x)); if (i < 0) continue; const fi = FLICK_SIGNS.indexOf(mats[i]); m.getWorldPosition(v); HUMS.push({ x: v.x, y: v.y, z: v.z, fid: 20 + fi * 5, kind: 'sign' }); }
  for (const f of FIX) if (f.state === 'flick') HUMS.push({ x: f.x, y: f.y, z: f.z, fid: f.id, kind: 'tube' });
}
function updateLivedIn(dt, time) {
  LIVED.t += dt; const t = LIVED.t, pw = LIGHTS.power;
  if (LIVED.shaftMat) LIVED.shaftMat.opacity = (0.075 + 0.022 * Math.sin(t * 0.37) + 0.01 * Math.sin(t * 1.13)) * Math.min(1, pw + 0.2);
  if (LIVED.pools) LIVED.pools.material.opacity = (0.1 + 0.03 * Math.sin(t * 0.37 + 0.6)) * Math.min(1, pw + 0.2);
  if (LIVED.streaks) LIVED.streaks.material.opacity = 0.16 * pw;
  const A2 = LIVED.arc; if (A2) { const col = new THREE.Color(); let sum = 0;
    for (let i = 0; i < A2.n; i++) { const c = A2.cabs[i], fl = 0.75 + 0.25 * Math.sin(t * 9 + c.ph) * Math.sin(t * 2.3 + c.ph * 0.5), hue = (c.h + t * 0.045) % 1, l = (0.38 + 0.22 * fl) * pw;
      A2.scr.setColorAt(i, col.setHSL(hue, 1, l).multiplyScalar(2.2)); if (i % 2 === 0) A2.mq.setColorAt(i, col.setHSL((c.h + 0.5) % 1, 1, 0.5 * pw).multiplyScalar(1.8)); sum += fl; }
    A2.scr.instanceColor.needsUpdate = true; A2.mq.instanceColor.needsUpdate = true;
    A2.spill.material.color.setHSL((t * 0.045) % 1, 1, 0.6); A2.spill.material.opacity = (0.16 + 0.06 * (sum / A2.n - 0.75) * 4) * pw; }
  const Jt = LIVED.jets; if (Jt && dt > 0) { const p = Jt.pos, T = 1.25;   // each droplet follows a fixed parabola from the rim toward the centre bowl (deterministic, no allocation)
    for (let i = 0; i < Jt.n; i++) { const j = Math.floor(i / Jt.PER), a = j / Jt.J * 6.2832 + 0.2, u = ((t / T) + Jt.seed[i]) % 1, r = 3.05 - 2.2 * u;
      p[i * 3] = Jt.fx + Math.cos(a) * r; p[i * 3 + 2] = Math.sin(a) * r; p[i * 3 + 1] = 0.72 + 2.1 * u * (1 - u) * 2 - 0.25 * u; }
    Jt.g.attributes.position.needsUpdate = true; }
  if (LIVED.fglow) { LIVED.fglow.material.color.setHSL(0.5 + 0.12 * Math.sin(t * 0.21), 1, 0.55); LIVED.fglow.material.opacity = (0.26 + 0.05 * Math.sin(t * 1.7)) * Math.min(1, pw + 0.15); M.water.emissiveIntensity = 0.45 + 0.15 * Math.sin(t * 0.9); }
}

function finishLevel() {
  buildFixtures(); buildLights();
  const bgeo = new THREE.BoxGeometry(1, 1, 1), bmat = M.conc.clone(); bmat.color.set(0x77756e); const bi = new THREE.InstancedMesh(bgeo, bmat, beamList.length); const o = new THREE.Object3D();
  beamList.forEach((b, i) => { o.position.set(b[0], b[1], b[2]); o.scale.set(b[3], b[4], b[5]); o.rotation.set(0, 0, 0); o.updateMatrix(); bi.setMatrixAt(i, o.matrix); }); bi.castShadow = true; bi.receiveShadow = true; scene.add(bi);
  buildNeon(); buildAtmosphere(); buildLivedIn(); buildGrid(); validateTables();
  MERGE_STATS = mergeStatic();
  scene.updateMatrixWorld(true);
  { const bb = new THREE.Box3(), sp = new THREE.Sphere(); for (const o of scene.children) { if (o.isLight || o === camera || o === carousel || o.userData.dynamic || o.isSprite || !(o.isMesh || o.isGroup || o.isInstancedMesh)) continue; bb.setFromObject(o); if (bb.isEmpty()) continue; bb.getBoundingSphere(sp); if (sp.radius > 6) continue; DCULL.push({ o, x: sp.center.x, y: sp.center.y, z: sp.center.z, d2: (sp.radius < 1.6 ? 85 : 120) ** 2 }); } }
  scene.traverse(o => { if (o !== camera && !o.isLight && !o.userData.dynamic) o.matrixAutoUpdate = false; });
  carousel.traverse(o => { o.matrixAutoUpdate = true; }); camera.matrixAutoUpdate = true;
}
buildLevel(); finishLevel();
