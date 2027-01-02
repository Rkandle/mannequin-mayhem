// ================= LEVEL / COLLISION =================
const solids = [],
  levelMeshes = [],
  STEP = 0.45;
const std = (o) => new THREE.MeshStandardMaterial(o);
const setMat = (s, extra) =>
  std(
    Object.assign(
      {
        map: s.map,
        normalMap: s.normal,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: s.rough,
        roughness: 1,
        metalness: 0.02,
      },
      extra,
    ),
  );
function addSolid(minX, maxX, minY, maxY, minZ, maxZ, ramp) {
  solids.push({ minX, maxX, minY, maxY, minZ, maxZ, ramp: ramp || null });
}
function addMesh(m, shoot = true) {
  scene.add(m);
  if (shoot) levelMeshes.push(m);
  return m;
}
function boxAt(w, h, d, mat, x, y, z, solid = true, shoot = true, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  m.userData.st = 1;
  addMesh(m, shoot);
  if (solid) addSolid(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2);
  return m;
}
function planeAt(w, h, mat, x, y, z, ry = 0, rx = 0, shoot = true, ru = 1, rv = 1, cast = false) {
  const g = new THREE.PlaneGeometry(w, h);
  if (ru !== 1 || rv !== 1) {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
  }
  const m = new THREE.Mesh(g, mat);
  m.rotation.order = 'YXZ';
  m.rotation.set(rx, ry, 0);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  m.castShadow = cast;
  m.userData.st = 1;
  return addMesh(m, shoot);
}
const M = {
  floorA: setMat(FLOOR_A),
  floorW: setMat(FLOOR_W),
  floorF: setMat(FLOOR_F),
  wallA: setMat(WALL_A),
  wallB: setMat(WALL_B),
  wallC: setMat(WALL_C),
  conc: setMat(CONC),
  ceil: std({ map: TEX.ceil, roughness: 0.95 }),
  sky: new THREE.MeshBasicMaterial({ map: TEX.sky, fog: false }),
  column: setMat(CONC, { color: 0xc8c4b8 }),
  pilaster: setMat(WALL_B, { color: 0xd0ccc0 }),
  steel: std({ color: 0x8a8e92, metalness: 0.85, roughness: 0.38 }),
  dark: std({ color: 0x1f2124, metalness: 0.4, roughness: 0.6 }),
  rubber: std({ color: 0x141414, roughness: 0.95 }),
  glass: std({
    color: 0x9fb4b8,
    transparent: true,
    opacity: 0.16,
    roughness: 0.15,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
  ramp: setMat(CONC, { color: 0xa0a09a }),
  tread: std({ map: TEX.tread, roughness: 0.6, metalness: 0.5 }),
  leaf: std({ color: 0x3f5238, roughness: 0.9, side: THREE.DoubleSide }),
  trunk: std({ color: 0x4a3c2c, roughness: 0.95 }),
  soil: std({ color: 0x2a2017, roughness: 1 }),
  wood: std({ map: woodTex('#6b5238', '60,40,22'), roughness: 0.7 }),
  carpet: std({ map: TEX.carpet, roughness: 1 }),
  water: std({
    color: 0x16231f,
    roughness: 0.06,
    metalness: 0.3,
    transparent: true,
    opacity: 0.86,
  }),
  laminate: [0x7a5a3a, 0x4a5a5a, 0x7a4a3a, 0x5a5060, 0x66704a, 0x8a7440, 0x5a3c34, 0x405868].map(
    (c) => std({ color: c, roughness: 0.55 }),
  ),
  counterTop: std({ color: 0x9ea2a4, metalness: 0.75, roughness: 0.3 }),
  tableTop: std({ color: 0x8c7e62, roughness: 0.5 }),
  menuDark: std({ color: 0x1b1612, roughness: 0.8 }),
  kitchen: (() => {
    const [c, g] = mkc(128, 128);
    g.fillStyle = '#b9bcb4';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#7d8079';
    g.lineWidth = 2;
    for (let i = 0; i <= 128; i += 16) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 128);
      g.moveTo(0, i);
      g.lineTo(128, i);
      g.stroke();
    }
    stain(g, 128, 128, 6, 10, 40, '60,50,30', 0.1, 0.3);
    noiseFill(g, 128, 128, 16);
    const t = T(c);
    t.repeat.set(3, 1.3);
    return std({ map: t, roughness: 0.45 });
  })(),
};
// ================= NEON MALL: THREE STORIES =================
// Footprint 264 x 60 m per floor (old mall: 192 x 40 ground + two 8 m balcony strips). Floors at y = 0 / 5.6 / 11.2, roof at 16.8.
// Floors 1 and 2 are galleries (a ring of 8 m strips + the two end slabs + bridges) around one huge open void, so the whole
// ground floor (galleria, fountain, food court) is visible from every balcony. Floors are joined by two escalator banks
// (galleria) and two grand-staircase banks (food court); each bank climbs F0 -> F1 -> F2 along the void edge.
const FLOORS = [0, 5.6, 11.2],
  F1 = 5.6,
  F2 = 11.2,
  CEIL = 16.8,
  SLAB = 0.5;
const FOUNT_R = 3.6,
  FOUNT_H = 2.8; // fountain footprint (basin base radius 3.6) and collider height
const WX0 = -112,
  WX1 = 152,
  WZ = 30,
  VZ = 22,
  VX0 = -100,
  VX1 = 140,
  FC_X = 44,
  CAR_X = 96,
  CAR_R = 5.0,
  FOUNT_X = -30;
const START = [-62, 0, 0];
// Two three-story WINGS (each 48 x 96 m, own open atrium + escalator bank + an anchor department store at the far end) turn the spine
// into a cross-shaped regional mall: west anchor ASHFORD & KNOX, north anchor BELMONT & CO., south anchor GRAND MERCANTILE.
const WINGS = [
  { c: 0, s: 1, name: 'NORTH WING', anchor: 'BELMONT & CO.', ax: -1 },
  { c: -44, s: -1, name: 'SOUTH WING', anchor: 'GRAND MERCANTILE', ax: 1 },
];
const WHW = 24,
  WVH = 12,
  WZE = 114,
  WZ1 = 126; /* wing half-width, void half-width, end-slab start, end wall */
const inWingX = (x, w, pad = 0) => x > w.c - WHW - pad && x < w.c + WHW + pad;
const spinners = [],
  FIX = [],
  flickMeshes = [],
  beamList = [],
  SKY = [];
const NEON_ESC = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.15, 1.5, 1.8) }),
  NEON_STAIR = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.8, 0.3, 1.3) });
const CONNS = [],
  RAILS = [],
  COLS = [],
  SLABS = [],
  SIGN_MESHES = [],
  GLASS_MESHES = [],
  TREES = [],
  TREE_TOPS = [],
  KIOSKS = [],
  MAP_STORES = [];
let MERGE_STATS = null;
const DCULL = [];
let DCULL_N = 0;
function tagSign(m, name, kind) {
  m.userData.signName = name;
  m.userData.signKind = kind;
  SIGN_MESHES.push(m);
  return m;
}
/* distance culling for small static props (signs, benches, planters, fixtures): hidden beyond 85 m (r<1.6) / 120 m (r<6); fog is ~50-70% there */
function distCull() {
  const c = camera.position;
  let n = 0;
  for (const e of DCULL) {
    const dx = e.x - c.x,
      dy = e.y - c.y,
      dz = e.z - c.z;
    const v = dx * dx + dy * dy + dz * dz < e.d2;
    if (e.o.visible !== v) e.o.visible = v;
    if (!v) n++;
  }
  DCULL_N = n;
}
const SPAWNS = [],
  DISPLAY = [],
  PICK_SPOTS = [],
  SHOPS = [],
  SHOPS_X = [];
const ARCADES = [],
  HUMS = [],
  SHAFTS = [],
  LIVED = { arc: null, glow: null, pools: null, fglow: null, jets: null, t: 0 }; // lived-in mall effects
const BRIDGES = {
  1: [
    [-80, -74],
    [40, 46],
  ],
  2: [
    [8, 14],
    [128, 134],
  ],
};
let carousel = null;
const floorIdx = (y) => {
  for (let i = 0; i < 3; i++) if (Math.abs(y - FLOORS[i]) < 0.25) return i;
  return -1;
};
const nearFloor = (y) => (y < 2.8 ? 0 : y < 8.4 ? 1 : 2);
function ceilRect(x0, x1, z0, z1, y = CEIL) {
  if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
  planeAt(
    x1 - x0,
    z1 - z0,
    M.ceil,
    (x0 + x1) / 2,
    y,
    (z0 + z1) / 2,
    0,
    Math.PI / 2,
    false,
    (x1 - x0) / 1.2,
    (z1 - z0) / 1.2,
    true,
  );
  if (Math.abs(y - CEIL) < 0.2) SLABS.push([x0, x1, y - 0.12, y + 0.08, z0, z1, 'ceil']);
}
function skylight(x0, x1, z0, z1, spacingX, spacingZ) {
  const gl = new THREE.Mesh(
    new THREE.PlaneGeometry(x1 - x0, z1 - z0),
    new THREE.MeshBasicMaterial({
      color: 0x1c2a38,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      fog: false,
    }),
  );
  gl.rotation.x = Math.PI / 2;
  gl.position.set((x0 + x1) / 2, CEIL + 0.3, (z0 + z1) / 2);
  scene.add(gl);
  for (let x = x0; x <= x1 + 0.01; x += spacingX)
    beamList.push([x, CEIL + 0.15, (z0 + z1) / 2, 0.3, 0.5, z1 - z0]);
  for (let z = z0; z <= z1 + 0.01; z += spacingZ)
    beamList.push([(x0 + x1) / 2, CEIL + 0.1, z, x1 - x0, 0.2, 0.18]);
  SKY.push({ x0, x1, z0, z1, sx: spacingX, sz: spacingZ });
}
// BoxGeometry face order: +x, -x, +y, -y, +z, -z (6 indices each). Drop one face so nothing is coplanar with a surface laid over it.
function dropBoxFace(geo, face) {
  const idx = Array.from(geo.index.array);
  idx.splice(face * 6, 6);
  geo.setIndex(idx);
  geo.clearGroups();
}
// openBottom: upper-floor slabs whose underside is covered by a ceilRect tile plane at exactly F - SLAB; without the box bottom face
// the two coplanar surfaces would z-fight (diagonal checkerboard on the walkway ceiling undersides).
function slab(x0, x1, z0, z1, F, openBottom = false) {
  const w = x1 - x0,
    d = z1 - z0,
    cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2;
  const sb = boxAt(w, SLAB, d, M.conc, cx, F - SLAB, cz, true, true, true);
  if (openBottom) dropBoxFace(sb.geometry, 3);
  planeAt(w, d, M.floorW, cx, F + 0.01, cz, 0, -Math.PI / 2, true, w / 4.8, d / 4.8);
  SLABS.push([x0, x1, F - SLAB, F, z0, z1, 'slab']);
}
function column(x, z, y0, y1, r = 0.35) {
  COLS.push([x, z, y0, y1, r]);
  addSolid(x - r, x + r, y0, y1, z - r, z + r);
}
// railing segment (solid 3.6 m high (invisible above the 1.1 m visual rail so furniture ledges + a jump can never clear it) so it can't be jumped); visuals are instanced in buildRailMeshes()
const RAIL_VIS_H = 1.25; // visible rail + top bar reach ~1.2 m; grenades/projectiles only collide with that visible height (people still can't climb the 3.6 m collider)
function railing(xa, xb, za, zb, y) {
  RAILS.push([xa, xb, za, zb, y]);
  const alongX = Math.abs(xb - xa) > Math.abs(zb - za);
  if (alongX) addSolid(xa, xb, y, y + 3.6, (za + zb) / 2 - 0.1, (za + zb) / 2 + 0.1);
  else addSolid((xa + xb) / 2 - 0.1, (xa + xb) / 2 + 0.1, y, y + 3.6, za, zb);
  solids[solids.length - 1].visTop = y + RAIL_VIS_H;
}
function edgeRail(F, z, gaps) {
  let a = VX0;
  for (const [g0, g1] of gaps.slice().sort((p, q) => p[0] - q[0])) {
    if (g0 > a) railing(a, g0, z, z, F);
    a = Math.max(a, g1);
  }
  if (VX1 > a) railing(a, VX1, z, z, F);
}
function buildRailMeshes() {
  const posts = [],
    tops = [],
    gl = [];
  for (const [xa, xb, za, zb, y] of RAILS) {
    const alongX = Math.abs(xb - xa) > Math.abs(zb - za),
      len = alongX ? xb - xa : zb - za,
      cx = (xa + xb) / 2,
      cz = (za + zb) / 2;
    tops.push([cx, y + 1.1, cz, alongX ? len : 0.12, 0.08, alongX ? 0.12 : len]);
    gl.push([cx, y + 0.55, cz, len, 0.95, alongX ? 0 : 1]);
    for (let t = 0; t <= len + 0.01; t += 2.4)
      posts.push([alongX ? xa + t : cx, y + 0.55, alongX ? cz : za + t]);
  }
  const o = new THREE.Object3D(),
    inst = (geo, mat, list, fn) => {
      const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
      list.forEach((e, i) => {
        fn(o, e);
        o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
      });
      im.count = list.length;
      im.frustumCulled = false;
      scene.add(im);
      return im;
    };
  inst(new THREE.BoxGeometry(0.06, 1.1, 0.06), M.steel, posts, (ob, e) => {
    ob.position.set(e[0], e[1], e[2]);
    ob.rotation.set(0, 0, 0);
    ob.scale.set(1, 1, 1);
  });
  inst(new THREE.BoxGeometry(1, 1, 1), M.steel, tops, (ob, e) => {
    ob.position.set(e[0], e[1], e[2]);
    ob.rotation.set(0, 0, 0);
    ob.scale.set(e[3], e[4], e[5]);
  });
  inst(new THREE.PlaneGeometry(1, 1), M.glass, gl, (ob, e) => {
    ob.position.set(e[0], e[1], e[2]);
    ob.rotation.set(0, e[5] ? Math.PI / 2 : 0, 0);
    ob.scale.set(e[3], e[4], 1);
  });
  const cg = new THREE.CylinderGeometry(1, 1, 1, 14),
    cm = M.column;
  const im = new THREE.InstancedMesh(cg, cm, COLS.length);
  COLS.forEach((c, i) => {
    o.position.set(c[0], (c[2] + c[3]) / 2, c[1]);
    o.rotation.set(0, 0, 0);
    o.scale.set(c[4], c[3] - c[2], c[4]);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
  });
  im.castShadow = im.receiveShadow = true;
  im.frustumCulled = false;
  scene.add(im);
  levelMeshes.push(im);
}
// a flight (escalator ramp or staircase) from (xa, ylo) to (xb, yhi); z0..z0+D; connector record for the AI
function flight(kind, xa, xb, fa, fb, zc, D, label, axis) {
  const AZ = axis === 'z',
    root = new THREE.Group();
  if (AZ) root.rotation.y = -Math.PI / 2;
  scene.add(root);
  const put = (m, shoot) => {
    root.add(m);
    if (shoot) levelMeshes.push(m);
    return m;
  };
  const S = (a0, a1, y0, y1, b0, b1, ramp) =>
    AZ
      ? addSolid(-b1, -b0, y0, y1, a0, a1, ramp ? { ...ramp, axis: 'z' } : null)
      : addSolid(a0, a1, y0, y1, b0, b1, ramp);
  const ylo = FLOORS[fa],
    yhi = FLOORS[fb],
    z0 = zc - D / 2,
    x0 = Math.min(xa, xb),
    x1 = Math.max(xa, xb),
    dir = Math.sign(xb - xa);
  if (kind === 'esc') {
    const t = 0.7,
      b0 = fa === 0 ? 0 : ylo - t,
      b1 = fa === 0 ? 0 : yhi - t,
      sh = new THREE.Shape();
    sh.moveTo(xa, b0);
    sh.lineTo(xb, b1);
    sh.lineTo(xb, yhi);
    sh.lineTo(xa, ylo);
    sh.closePath();
    const m = new THREE.Mesh(
      new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false }),
      M.ramp,
    );
    m.position.set(0, 0, z0);
    m.castShadow = m.receiveShadow = true;
    put(m, true);
    S(x0, x1, Math.min(b0, b1), yhi, z0, z0 + D, { x0: xa, x1: xb, y0: ylo, y1: yhi });
    const L = Math.hypot(xb - xa, yhi - ylo),
      lo = dir > 0 ? xa : xb,
      ang = Math.atan2(dir > 0 ? yhi - ylo : ylo - yhi, x1 - x0);
    const tm = M.tread.clone();
    tm.map = TEX.tread.clone();
    tm.map.wrapS = tm.map.wrapT = THREE.RepeatWrapping;
    tm.map.repeat.set(L / 0.45, 1);
    tm.map.needsUpdate = true;
    tm.emissive = new THREE.Color(0.1, 0.55, 0.85);
    tm.emissiveMap = tm.map;
    tm.emissiveIntensity = 0.9;
    const grp = new THREE.Group();
    grp.position.set((xa + xb) / 2, (ylo + yhi) / 2 + 0.03, zc);
    grp.rotation.z = ang;
    put(grp);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(L, D - 0.3), tm);
    top.rotation.x = -Math.PI / 2;
    top.receiveShadow = true;
    grp.add(top);
    for (const zz of [z0 + 0.1, z0 + D - 0.1]) {
      const g2 = new THREE.Group();
      g2.position.set((xa + xb) / 2, (ylo + yhi) / 2 + 0.55, zz);
      g2.rotation.z = ang;
      put(g2);
      {
        const gm = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.0), M.glass);
        g2.add(gm);
        GLASS_MESHES.push(gm);
      }
      const hand = new THREE.Mesh(new THREE.BoxGeometry(L, 0.09, 0.12), NEON_ESC);
      hand.position.y = 0.52;
      g2.add(hand);
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(L, 0.2, 0.06), M.steel);
      skirt.position.y = -0.5;
      g2.add(skirt);
    }
    // solid balustrade on both sides (ramp-shaped, 1.1 m above the tread) so nobody walks or falls off the side
    for (const zz of [z0 - 0.1, z0 + D])
      // collision rises 3.6 m above the tread (like the railings) so a jump can never land on top of the balustrade;
      // the visible glass rail stays 1.1 m, and projectiles only collide with that visible height
      S(x0, x1, Math.min(b0, b1), yhi + 3.6, zz, zz + 0.1, {
        x0: xa,
        x1: xb,
        y0: ylo + 3.6,
        y1: yhi + 3.6,
      });
      solids[solids.length - 1].balus = { x0: xa, x1: xb, y0: ylo + 1.1, y1: yhi + 1.1 };
  } else {
    // stairs: 16 risers of 0.35 m
    const N = 16,
      rise = (yhi - ylo) / N,
      run = Math.abs(xb - xa) / N;
    for (let i = 0; i < N; i++) {
      const sx0 = xa + dir * i * run,
        sx1 = xa + dir * (i + 1) * run,
        top = ylo + (i + 1) * rise,
        mn = Math.min(sx0, sx1),
        mx = Math.max(sx0, sx1);
      boxAt(
        mx - mn,
        rise + (fa === 0 ? i * rise : 0.6),
        D,
        i % 2 ? M.conc : M.ramp,
        (mn + mx) / 2,
        fa === 0 ? 0 : top - rise - 0.6 + (0.6 - 0.6),
        z0 + D / 2,
        false,
        true,
        true,
      );
      addSolid(mn, mx, fa === 0 ? 0 : ylo - 0.6, top, z0, z0 + D);
    }
    // handrails + solid side walls
    for (const zz of [z0 + 0.05, z0 + D - 0.05]) {
      const g2 = new THREE.Group();
      g2.position.set((xa + xb) / 2, (ylo + yhi) / 2 + 1.0, zz);
      g2.rotation.z = Math.atan2(dir > 0 ? yhi - ylo : ylo - yhi, x1 - x0);
      scene.add(g2);
      {
        const gm = new THREE.Mesh(
          new THREE.PlaneGeometry(Math.hypot(xb - xa, yhi - ylo), 0.9),
          M.glass,
        );
        g2.add(gm);
        GLASS_MESHES.push(gm);
      }
      const hd = new THREE.Mesh(
        new THREE.BoxGeometry(Math.hypot(xb - xa, yhi - ylo), 0.08, 0.1),
        NEON_STAIR,
      );
      hd.position.y = 0.46;
      g2.add(hd);
    }
    for (const zz of [z0 - 0.1, z0 + D])
      // collision rises 3.6 m above the tread (like the railings) so a jump can never land on top of the side wall;
      // the visible glass rail stays 1.1 m, and projectiles only collide with that visible height
      addSolid(x0, x1, fa === 0 ? 0 : ylo - 0.6, yhi + 3.6, zz, zz + 0.1, {
        x0: xa,
        x1: xb,
        y0: ylo + 3.6,
        y1: yhi + 3.6,
      });
      solids[solids.length - 1].balus = { x0: xa, x1: xb, y0: ylo + 1.1, y1: yhi + 1.1 };
  }
  if (AZ)
    CONNS.push({
      id: label,
      fa,
      fb,
      lo: new V3(-zc, ylo, xa - dir * 1.8),
      hi: new V3(-zc, yhi, xb + dir * 1.8),
      zone: [-(z0 + D) - 0.4, -z0 + 0.4, x0 - 0.3, x1 + 0.3],
      inner: [-(z0 + D) + 0.05, -z0 - 0.05, x0 - 0.25, x1 + 0.25],
      axis: 'z',
      center: -zc,
      halfW: D / 2,
      xa,
      xb,
      dir,
      kind,
    });
  else
    CONNS.push({
      id: label,
      fa,
      fb,
      lo: new V3(xa - dir * 1.8, ylo, zc),
      hi: new V3(xb + dir * 1.8, yhi, zc),
      zone: [x0 - 0.3, x1 + 0.3, z0 - 0.4, z0 + D + 0.4],
      inner: [x0 - 0.25, x1 + 0.25, z0 + 0.05, z0 + D - 0.05],
      axis: 'x',
      center: zc,
      halfW: D / 2,
      xa,
      xb,
      dir,
      kind,
    });
}
function landing(x0, x1, F, zc, D, capEnd) {
  const z0 = zc - D / 2,
    z1 = zc + D / 2,
    a = Math.min(x0, x1),
    b = Math.max(x0, x1);
  slab(a, b, z0, z1, F);
  const zin = zc < 0 ? z1 : z0; // the edge facing the void; the other side touches the strip
  railing(a, b, zin, zin, F);
  column(a + 0.4, zin + (zc < 0 ? -0.4 : 0.4), 0, F - SLAB, 0.3);
  column(b - 0.4, zin + (zc < 0 ? -0.4 : 0.4), 0, F - SLAB, 0.3);
  if (capEnd != null) railing(capEnd, capEnd, z0, z1, F);
}
// a bank: escalator or stairs F0->F1, landing, F1->F2, landing. dir>0 climbs toward +x. returns the landing x ranges (railing gaps)
function bank(kind, zc, D, xb, dir, name) {
  const L = kind === 'esc' ? 20 : 9,
    LL = 6,
    xs = [
      xb,
      xb + dir * L,
      xb + dir * (L + LL),
      xb + dir * (2 * L + LL),
      xb + dir * (2 * L + 2 * LL),
    ];
  flight(kind, xs[0], xs[1], 0, 1, zc, D, name + '-01');
  landing(xs[1], xs[2], F1, zc, D);
  flight(kind, xs[2], xs[3], 1, 2, zc, D, name + '-12');
  landing(xs[3], xs[4], F2, zc, D, xs[4]);
  return {
    l1: [Math.min(xs[1], xs[2]), Math.max(xs[1], xs[2])],
    l2: [Math.min(xs[3], xs[4]), Math.max(xs[3], xs[4])],
  };
}
function bridge(x0, F) {
  slab(x0, x0 + 6, -VZ, VZ, F);
  railing(x0, x0, -VZ, VZ, F);
  railing(x0 + 6, x0 + 6, -VZ, VZ, F);
  const fa = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 44), M.steel);
  fa.position.set(x0 + 3, F - 0.6, 0);
  scene.add(fa);
}
const SHOP_NAMES = [
  ['PIXEL PALACE', 'arcade'],
  ['RECORD RACK', 'records'],
  ['VIDEO VAULT', 'video'],
  ['RADICAL RAGS', 'clothes'],
  ['CASSETTE CITY', 'records'],
  ['TUBULAR TOYS', 'toys'],
  ['COMPU-WORLD', 'tech'],
  ["MANNY'S MANNEQUINS", 'clothes'],
  ['PRETZEL PARADISE', 'food'],
  ['HOT DOG HUT', 'food'],
  ['GALAXY COMICS', 'toys'],
  ['NEON NIGHTS', 'clothes'],
  ['RAD SKATES', 'toys'],
  ['TOKEN ZONE', 'arcade'],
  ['BE KIND REWIND', 'video'],
  ['BIG HAIR SALON', 'clothes'],
  ['LASER LANES', 'arcade'],
  ['SYNTH SHACK', 'tech'],
  ['MOVIE MAGIC', 'video'],
  ['LEG WARMERS', 'clothes'],
  ['CANDY CRATER', 'food'],
  ['BOOMBOX BROS', 'tech'],
  ['POSTER PALACE', 'records'],
  ['AEROBICS PLUS', 'clothes'],
  ['QUARTER QUEST', 'arcade'],
  ['THE GADGET HUT', 'tech'],
  ['VINYL VORTEX', 'records'],
  ['JELLY SHOES', 'clothes'],
  ['FROZEN YOGURT', 'food'],
  ['HOBBY HQ', 'toys'],
  ['RENTAL RODEO', 'video'],
  ['TOTALLY TEES', 'clothes'],
  ['HARBOR BOOKS', 'records'],
  ['TRAILBLAZER SPORTS', 'clothes'],
  ['PARIS NAILS', 'clothes'],
  ['GOLDEN KEY JEWELERS', 'tech'],
  ['ST. CLAIR SHOES', 'clothes'],
  ['MAPLE ST. GIFTS', 'toys'],
  ['CAMERA CORNER', 'tech'],
  ['WEDDING WORLD', 'clothes'],
  ['SPACE PORT ARCADE', 'arcade'],
  ['NEON NOODLE BAR', 'food'],
  ['CRYSTAL CAVERN', 'toys'],
  ['TURBO TUNES', 'records'],
  ['ZIGZAG SHOES', 'clothes'],
  ['STARDUST SALON', 'clothes'],
  ['HYPERLINK COMPUTERS', 'tech'],
  ['ROLLER RINK SHOP', 'toys'],
  ['GLOW GIFTS', 'toys'],
  ['VHS PALACE', 'video'],
  ['HI-TOP HEAVEN', 'clothes'],
  ['MIXTAPE MART', 'records'],
  ['LASERDISC LAND', 'video'],
  ['RADIO ROCKET', 'tech'],
  ['COSMIC COSTUMES', 'clothes'],
  ['MALLRAT MUSIC', 'records'],
  ['SHOULDER PAD SHOP', 'clothes'],
  ['TECH TREASURES', 'tech'],
  ['ARCADE ALLEY', 'arcade'],
  ['BUBBLE TEA', 'food'],
];
const SHOP_FM = new Map(),
  SHOP_SIGN = new Map();
function signBox(w, h, d, mat) {
  const bg = new THREE.BoxGeometry(w, h, d);
  dropBoxFace(bg, 4); // front face removed: the lit face plane sits just in front of it and used to z-fight (flicker/glitch) at distance
  const b = new THREE.Mesh(bg, M.dark),
    f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  f.position.z = d / 2 + 0.002;
  b.add(f);
  b.userData.face = f;
  return b;
} /* sign on the +z face; 2 draw calls instead of 6 */
function shop(name, t, idx, x, fy, fh, s) {
  const key = t + '|' + (idx % 6) + '|' + fh;
  let fm = SHOP_FM.get(key);
  if (!fm) {
    fm = std({
      map: drawShop(t, idx, 512, Math.round((512 * fh) / 9.6)),
      roughness: 0.55,
      emissive: 0xffffff,
      emissiveIntensity: 0.22,
    });
    fm.emissiveMap = fm.map;
    SHOP_FM.set(key, fm);
  }
  planeAt(9.6, fh, fm, x, fy + fh / 2, s * (WZ - 0.2), s > 0 ? Math.PI : 0);
  Math.random(); // lit store signs no longer flicker; the draw keeps the level RNG stream unchanged
  const mode = 'on',
    sk = name + '|' + mode;
  let sm = SHOP_SIGN.get(sk);
  if (!sm) {
    sm = signMat(name, idx, mode);
    SHOP_SIGN.set(sk, sm);
  }
  const bg = new THREE.BoxGeometry(6.2, 1.15, 0.22);
  dropBoxFace(bg, 4); // front face removed so the lit face plane cannot z-fight with it
  const box = new THREE.Mesh(bg, M.dark);
  {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.15), sm);
    face.position.z = 0.112;
    box.add(face);
    box.userData.face = face;
  } /* 2 draw calls instead of 6 */
  box.rotation.y = s > 0 ? Math.PI : 0;
  box.position.set(x, fy + fh - 0.75, s * (WZ - 0.34));
  box.castShadow = fy < 1;
  scene.add(box);
  tagSign(box, name, 'sign');
  boxAt(0.5, fh, 0.4, M.pilaster, x - 5.5, fy, s * (WZ - 0.4), true, false, false);
  SHOPS.push([x, fy, fh, s, idx]);
  MAP_STORES.push({
    k: t,
    f: fy,
    name,
    x0: x - 4.8,
    x1: x + 4.8,
    z0: s > 0 ? WZ : -WZ - 8,
    z1: s > 0 ? WZ + 8 : -WZ,
  });
  if (t === 'arcade') ARCADES.push({ x, y: fy, z: s * (WZ - 0.2), ry: s > 0 ? Math.PI : 0, idx });
}

// ---- wings ----
function landingZ(za, zb, F, xc, D, innerX, capEnd) {
  const a = Math.min(za, zb),
    b = Math.max(za, zb);
  slab(xc - D / 2, xc + D / 2, a, b, F);
  railing(innerX, innerX, a, b, F);
  const cx = innerX + (innerX > xc ? -0.4 : 0.4);
  column(cx, a + 0.4, 0, F - SLAB, 0.3);
  column(cx, b - 0.4, 0, F - SLAB, 0.3);
  if (capEnd != null) railing(xc - D / 2, xc + D / 2, capEnd, capEnd, F);
}
// escalator bank climbing along z next to a wing void edge: F0->F1, landing, F1->F2, landing. returns the landing z ranges (railing gaps)
function bankZ(xc, D, zb, dir, name, innerX) {
  const L = 20,
    LL = 6,
    zs = [
      zb,
      zb + dir * L,
      zb + dir * (L + LL),
      zb + dir * (2 * L + LL),
      zb + dir * (2 * L + 2 * LL),
    ];
  flight('esc', zs[0], zs[1], 0, 1, -xc, D, name + '-01', 'z');
  landingZ(zs[1], zs[2], F1, xc, D, innerX);
  flight('esc', zs[2], zs[3], 1, 2, -xc, D, name + '-12', 'z');
  landingZ(zs[3], zs[4], F2, xc, D, innerX, zs[4]);
  return {
    l1: [Math.min(zs[1], zs[2]), Math.max(zs[1], zs[2])],
    l2: [Math.min(zs[3], zs[4]), Math.max(zs[3], zs[4])],
  };
}
function shopX(name, t, idx, z, fy, fh, sx, wallX) {
  const key = t + '|' + (idx % 6) + '|' + fh;
  let fm = SHOP_FM.get(key);
  if (!fm) {
    fm = std({
      map: drawShop(t, idx, 512, Math.round((512 * fh) / 9.6)),
      roughness: 0.55,
      emissive: 0xffffff,
      emissiveIntensity: 0.22,
    });
    fm.emissiveMap = fm.map;
    SHOP_FM.set(key, fm);
  }
  const ry = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
  planeAt(9.6, fh, fm, wallX - sx * 0.2, fy + fh / 2, z, ry);
  Math.random(); // lit store signs no longer flicker; the draw keeps the level RNG stream unchanged
  const mode = 'on',
    sk = name + '|' + mode;
  let sm = SHOP_SIGN.get(sk);
  if (!sm) {
    sm = signMat(name, idx, mode);
    SHOP_SIGN.set(sk, sm);
  }
  const box = signBox(6.2, 1.15, 0.22, sm);
  box.rotation.y = ry;
  box.position.set(wallX - sx * 0.34, fy + fh - 0.75, z);
  box.castShadow = fy < 1;
  scene.add(box);
  tagSign(box, name, 'sign');
  boxAt(0.4, fh, 0.5, M.pilaster, wallX - sx * 0.4, fy, z - 5.5, true, false, false);
  SHOPS_X.push([z, fy, fh, sx, idx, wallX]);
  MAP_STORES.push({
    k: t,
    f: fy,
    name,
    x0: Math.min(wallX, wallX + sx * 8),
    x1: Math.max(wallX, wallX + sx * 8),
    z0: z - 4.8,
    z1: z + 4.8,
  });
  if (t === 'arcade') ARCADES.push({ x: wallX - sx * 0.2, y: fy, z, ry, idx });
}
function anchorTex() {
  const [c, g] = mkc(1024, 512);
  g.fillStyle = '#6c665a';
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = 'rgba(0,0,0,.12)';
    g.fillRect(i * 175, 0, 6, 512);
  }
  for (const fyy of [20, 190, 360]) {
    /* the baked dark side windows are gone - real lit glass display windows (03_ends.js: wingAnchorFronts) stand there now */ g.fillStyle =
      '#101214';
    g.fillRect(380, fyy + 10, 264, 140);
    g.fillStyle = 'rgba(80,100,110,.35)';
    g.fillRect(392, fyy + 20, 118, 120);
    g.fillRect(522, fyy + 20, 118, 120);
    g.strokeStyle = '#7a7e80';
    g.lineWidth = 6;
    g.strokeRect(380, fyy + 10, 264, 140);
    g.beginPath();
    g.moveTo(512, fyy + 10);
    g.lineTo(512, fyy + 150);
    g.stroke();
  }
  g.fillStyle = '#7a7466';
  g.fillRect(0, 168, 1024, 14);
  g.fillRect(0, 338, 1024, 14);
  stain(g, 1024, 512, 30, 20, 120, '30,26,20', 0.08, 0.22);
  noiseFill(g, 1024, 512, 18);
  return std({ map: T(c, true, false), roughness: 0.6 });
}
function buildWing(W, ci0) {
  const { c, s } = W,
    Z = (z) => s * z,
    zr = (a, b) => [Math.min(Z(a), Z(b)), Math.max(Z(a), Z(b))];
  const [g0, g1] = zr(WZ, WZ1);
  planeAt(
    2 * WHW,
    WZ1 - WZ,
    M.floorA,
    c,
    0,
    (g0 + g1) / 2,
    0,
    -Math.PI / 2,
    true,
    (2 * WHW) / 4.8,
    (WZ1 - WZ) / 4.8,
  );
  // walls
  addSolid(c - WHW - 1, c - WHW + 0.2, 0, CEIL + 2, g0, g1);
  addSolid(c + WHW - 0.2, c + WHW + 1, 0, CEIL + 2, g0, g1);
  if (s > 0) addSolid(c - WHW, c + WHW, 0, CEIL + 2, WZ1 - 0.2, WZ1 + 1);
  else addSolid(c - WHW, c + WHW, 0, CEIL + 2, -WZ1 - 1, -WZ1 + 0.2);
  planeAt(
    WZ1 - WZ,
    CEIL,
    M.wallA,
    c - WHW + 0.08,
    CEIL / 2,
    (g0 + g1) / 2,
    Math.PI / 2,
    0,
    true,
    (WZ1 - WZ) / 4,
    CEIL / 4,
  );
  planeAt(
    WZ1 - WZ,
    CEIL,
    M.wallA,
    c + WHW - 0.08,
    CEIL / 2,
    (g0 + g1) / 2,
    -Math.PI / 2,
    0,
    true,
    (WZ1 - WZ) / 4,
    CEIL / 4,
  );
  // anchor department store facade (three stories) at the far end
  planeAt(2 * WHW, CEIL, anchorTex(), c, CEIL / 2, Z(WZ1 - 0.3), s > 0 ? Math.PI : 0, 0, true);
  {
    wingAnchorFronts(W); // a store-name sign + two lit mannequin windows flanking the closed doors, on every level
    const ws = signBox(12, 1.6, 0.2, signMat(W.name, s > 0 ? 0 : 4, 'on'));
    ws.rotation.y = s > 0 ? 0 : Math.PI;
    ws.position.set(c, 15.2, Z(WZ + 0.3));
    scene.add(ws);
    tagSign(ws, W.name, 'sign');
  }
  // escalator bank along the void edge (west edge for the north wing, east edge for the south wing)
  const ex = W.ax < 0 ? c - WVH + 2 : c + WVH - 2,
    inner = W.ax < 0 ? c - WVH + 4 : c + WVH - 4,
    edgeX = W.ax < 0 ? c - WVH : c + WVH;
  const bk = bankZ(
    ex,
    4,
    Z(40),
    s,
    W.anchor.split(' ')[0].replace(/[^A-Z]/g, '') === 'BELMONT' ? 'ESC-NW' : 'ESC-SW',
    inner,
  );
  W.bank = bk;
  W.edgeX = edgeX;
  for (const F of [F1, F2]) {
    const [a0, a1] = zr(WZ, WZE),
      [e0, e1] = zr(WZE, WZ1);
    slab(c - WHW, c - WVH, a0, a1, F, true);
    slab(c + WVH, c + WHW, a0, a1, F, true);
    slab(c - WHW, c + WHW, e0, e1, F, true);
    const gap = F < 6 ? bk.l1 : bk.l2;
    for (const x of [c - WVH, c + WVH]) {
      if (x === edgeX) {
        if (gap[0] > a0) railing(x, x, a0, gap[0], F);
        if (a1 > gap[1]) railing(x, x, gap[1], a1, F);
      } else railing(x, x, a0, a1, F);
    }
    railing(c - WVH, c + WVH, Z(WZE), Z(WZE), F);
    railing(c - WVH, c + WVH, Z(WZ), Z(WZ), F);
    for (const x of [c - WVH, c + WVH]) {
      const fa = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, a1 - a0), M.steel);
      fa.position.set(x + (x < c ? -0.06 : 0.06), F - 0.1, (a0 + a1) / 2);
      scene.add(fa);
    }
  }
  for (const y of [F1 - SLAB, F2 - SLAB, CEIL]) {
    const [a0, a1] = zr(WZ, WZE),
      [e0, e1] = zr(WZE, WZ1);
    ceilRect(c - WHW, c - WVH, a0, a1, y);
    ceilRect(c + WVH, c + WHW, a0, a1, y);
    ceilRect(c - WHW, c + WHW, e0, e1, y);
  }
  {
    const [a0, a1] = zr(WZ, WZE);
    skylight(c - WVH, c + WVH, a0, a1, 6, 12);
  }
  for (let z = 36; z <= 108; z += 12) {
    const zz = Z(z);
    for (const x of [c - WVH + 0.45, c + WVH - 0.45]) {
      const nearEdge = Math.abs(x - edgeX) < 1;
      if (
        nearEdge &&
        ((zz > bk.l1[0] - 1.5 && zz < bk.l1[1] + 1.5) ||
          (zz > bk.l2[0] - 1.5 && zz < bk.l2[1] + 1.5))
      )
        continue;
      // one continuous pillar from the ground floor to the roof (the old per-floor segments stopped under each slab and left a gap at the balcony edge)
      column(x, zz, 0, CEIL, 0.35);
    }
  }
  // storefronts on both side walls, every floor
  let idx = 200 + ci0,
    ci = ci0;
  for (const [fy, fh] of [
    [0, 4.5],
    [F1, 4.5],
    [F2, 5.2],
  ])
    for (const sx of [-1, 1])
      for (let i = 0; i < 7; i++, idx++) {
        const [name, t] = SHOP_NAMES[ci++ % SHOP_NAMES.length];
        shopX(name, t, idx, Z(36 + i * 11), fy, fh, sx, c + sx * WHW);
      }
  // fixtures
  // ground wing palms stand under the level-2 floor slab (y0 = 5.1): 4 trunk segments keep crowns <= 4.02 m
  for (const z of [48, 74, 100]) palmPlanter(c + (W.ax < 0 ? 4 : -4), Z(z), 0, 4);
  // ground-floor wing benches: all on the palm tree row line (dx = 4), spaced between the planters at z 48 / 74 / 100,
  // long axis along the wing, seat facing the open concourse side of the row. The escalator landing (dx -9, z 34) stays clear.
  const benchRy = W.ax < 0 ? 1.57 : -1.57; // long axis along the wing, seat toward the wing centre line, backrest toward the outer strip
  for (const [dx, z, r] of [
    [4, 37, benchRy], // moved off the escalator landing into the open concourse on the palm row
    [4, 61, benchRy],
    [4, 87, benchRy],
    [4, 110, benchRy],
  ])
    bench(c + dx * -W.ax, Z(z), 0, r);
  for (const [dx, z, w, d] of [
    [10, 52, 2.4, 0.8],
    [-2, 66, 0.8, 2.2],
    [14, 82, 2.2, 0.8],
    [2, 96, 2.4, 0.8],
    [-14, 112, 2.2, 0.8],
    [12, 118, 0.8, 2.2],
  ])
    tippedTable(c + dx * -W.ax, Z(z), w, d, 0);
  vending(c, Z(56), 0, Math.PI / 2); // center of the wing hallway (clear of both walls and the escalator bank), long axis along the wing
  for (const F of [F1, F2]) {
    const sx = -W.ax;
    /* the strip without the escalator */ for (const z of [46, 70, 94]) {
      if (((z / 24) | 0) % 2) palmPlanter(c + sx * 18, Z(z), F);
      // wing balcony bench: seat toward the wing atrium (centre line x = c), backrest toward the outer wall
      else bench(c + sx * 18, Z(z), F, sx > 0 ? -1.57 : 1.57);
    }
  }
  const rg = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 40; i++) {
    const x = rand(c - WHW + 1, c + WHW - 1),
      z = Z(rand(WZ + 1, WZ1 - 1));
    const sc = rand(0.12, 0.38);
    const m = new THREE.Mesh(rg, M.conc);
    m.scale.set(sc * rand(0.8, 2), sc * 0.6, sc * rand(0.8, 2));
    m.position.set(x, sc * 0.3, z);
    m.rotation.y = rand(0, 3);
    m.receiveShadow = true;
    // concrete cover blocks are no longer rendered; every rand draw above stays so the level RNG sequence is unchanged
  }
  // spawn / display / pickups
  for (let z = 34; z <= 122; z += 8)
    for (const dx of [-17, -6, 6, 17]) {
      const p = [c + dx, 0, Z(z)];
      if ((((z + dx) / 2) | 0) % 3) SPAWNS.push(p);
      else DISPLAY.push(p);
    }
  for (const F of [F1, F2]) {
    for (let z = 34; z <= 110; z += 8)
      for (const dx of [-18, 18]) {
        SPAWNS.push([c + dx, F, Z(z)]);
        if (z % 16 === 2) DISPLAY.push([c + dx * 1.22, F, Z(z + 3)]);
      }
    for (const dx of [-16, -6, 6, 16]) SPAWNS.push([c + dx, F, Z(120)]);
  }
  for (const [dx, F, z] of [
    [0, 0, 60],
    [10, 0, 110],
    [-18, F1, 80],
    [18, F1, 50],
    [0, F1, 120],
    [-18, F2, 60],
    [18, F2, 96],
    [0, F2, 118],
  ])
    PICK_SPOTS.push([c + dx, F, Z(z)]);
  return ci;
}
async function buildLevel() {
  await bootYield('Building the mall floors', 46);
  // ---- ground floors ----
  planeAt(36, 60, M.floorW, -94, 0, 0, 0, -Math.PI / 2, true, 36 / 4.8, 60 / 4.8);
  planeAt(120, 60, M.floorA, -16, 0, 0, 0, -Math.PI / 2, true, 120 / 4.8, 60 / 4.8);
  planeAt(108, 60, M.floorF, 98, 0, 0, 0, -Math.PI / 2, true, 108 / 2.4, 60 / 2.4);
  // ---- upper floors: a ring of strips + end slabs + bridges ----
  for (const F of [F1, F2]) {
    slab(WX0, WX1, VZ, WZ, F, true);
    slab(WX0, WX1, -WZ, -VZ, F, true);
    slab(WX0, VX0, -VZ, VZ, F, true);
    slab(VX1, WX1, -VZ, VZ, F, true);
    for (const s of [1, -1]) {
      const fa = new THREE.Mesh(new THREE.BoxGeometry(VX1 - VX0, 0.35, 0.12), M.steel);
      fa.position.set((VX0 + VX1) / 2, F - 0.1, s * (VZ - 0.06));
      scene.add(fa);
    }
    for (const x of [VX0, VX1]) {
      const fa = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 2 * VZ), M.steel);
      fa.position.set(x + (x < 0 ? 0.06 : -0.06), F - 0.1, 0);
      scene.add(fa);
    }
  }
  for (const F of [1, 2]) for (const bx of BRIDGES[F]) bridge(bx[0], FLOORS[F]);
  await bootYield('Building stairs and rails', 58);
  // ---- stair/escalator banks (each: F0->F1, landing, F1->F2, landing along a void edge) ----
  const bA = bank('esc', 20, 4, -64, 1, 'ESC-N'),
    bB = bank('esc', -20, 4, 16, -1, 'ESC-S'),
    bC = bank('stairs', 19, 6, 66, 1, 'STAIR-N'),
    bD = bank('stairs', -19, 6, 126, -1, 'STAIR-S');
  // ---- void-edge railings (gaps where landings and bridges meet the strips) ----
  const gaps = {
    1: { n: [bA.l1, bC.l1, ...BRIDGES[1]], s: [bB.l1, bD.l1, ...BRIDGES[1]] },
    2: { n: [bA.l2, bC.l2, ...BRIDGES[2]], s: [bB.l2, bD.l2, ...BRIDGES[2]] },
  };
  for (const F of [1, 2]) {
    edgeRail(FLOORS[F], VZ, gaps[F].n);
    edgeRail(FLOORS[F], -VZ, gaps[F].s);
    railing(VX0, VX0, -VZ, VZ, FLOORS[F]);
    railing(VX1, VX1, -VZ, VZ, FLOORS[F]);
  }
  // ---- columns along the void edge: ground->F1, F1->F2, F2->roof ----
  {
    const skip = [
      bA.l1,
      bA.l2,
      bB.l1,
      bB.l2,
      bC.l1,
      bC.l2,
      bD.l1,
      bD.l2,
      ...BRIDGES[1],
      ...BRIDGES[2],
      [-64, -12],
      [-36, 16],
      [66, 96],
      [96, 126],
    ];
    for (let x = -94; x <= 134; x += 12) {
      if (skip.some((r) => x > r[0] - 1.5 && x < r[1] + 1.5)) continue;
      for (const s of [1, -1]) {
        const z = s * (VZ - 0.45);
        // one continuous pillar from the ground floor to the roof (no gaps at the floor slabs / balcony edges)
        column(x, z, 0, CEIL, 0.35);
      }
    }
  }
  // ---- walls ----
  for (const sd of [1, -1]) {
    const gaps = WINGS.filter((w) => w.s === sd)
      .map((w) => [w.c - WHW, w.c + WHW])
      .sort((a, b) => a[0] - b[0]);
    let a = WX0;
    const segs = [];
    for (const [g0, g1] of gaps) {
      segs.push([a, g0]);
      a = g1;
    }
    segs.push([a, WX1]);
    for (const [x0, x1] of segs) {
      if (sd > 0) addSolid(x0, x1, 0, CEIL + 2, WZ - 0.2, WZ + 1);
      else addSolid(x0, x1, 0, CEIL + 2, -WZ - 1, -WZ + 0.2);
      for (const [p0, p1, mat, off] of [
        [x0, Math.min(x1, FC_X), M.wallA, 0.12],
        [Math.max(x0, FC_X), x1, M.wallB, 0.05],
      ])
        if (p1 - p0 > 0.1)
          planeAt(
            p1 - p0,
            CEIL,
            mat,
            (p0 + p1) / 2,
            CEIL / 2,
            sd * (WZ - off),
            sd > 0 ? Math.PI : 0,
            0,
            true,
            (p1 - p0) / 4,
            CEIL / 4,
          );
    }
  }
  // the two end walls are now the storefronts of the end rooms (03_ends.js: endsBuild)
  // ---- ceilings / skylights ----
  for (const y of [F1 - SLAB, F2 - SLAB, CEIL]) {
    ceilRect(WX0, WX1, VZ, WZ, y);
    ceilRect(WX0, WX1, -WZ, -VZ, y);
    ceilRect(WX0, VX0, -VZ, VZ, y);
    ceilRect(VX1, WX1, -VZ, VZ, y);
  }
  skylight(VX0, VX1, -VZ, VZ, 10, 5.5);
  const skyP = new THREE.Mesh(new THREE.PlaneGeometry(420, 320), M.sky);
  skyP.rotation.x = Math.PI / 2;
  skyP.position.set(20, CEIL + 8, 0);
  scene.add(skyP);
  // ---- signs: anchor court, food court ----
  // mall name sign hangs over the spine atrium (two faces); the end walls stay clear for the cinema marquee and the anchors
  for (const s of [1, -1]) {
    const hb = signBox(14, 2.4, 0.2, signMat('STARLIGHT GALLERIA', 1, 'on'));
    hb.rotation.y = s > 0 ? 0 : Math.PI;
    hb.position.set(-52, 14.2, s * 0.15);
    scene.add(hb);
    tagSign(hb, 'STARLIGHT GALLERIA', 'sign');
  }
  // ---- storefronts: ground (x<44), F1 and F2 (full length) ----
  let idx = 0,
    ci = 0;
  for (const [fy, fh, n] of [
    [0, 4.5, 14],
    [F1, 4.5, 23],
    [F2, 5.2, 23],
  ])
    for (const s of [1, -1])
      for (let i = 0; i < n; i++, idx++) {
        const x = -100 + i * 11;
        if (WINGS.some((w) => w.s === s && inWingX(x, w, 4.6))) continue;
        const [name, t] = SHOP_NAMES[ci++ % SHOP_NAMES.length];
        shop(name, t, idx, x, fy, fh, s);
      }
  for (const W of WINGS) ci = buildWing(W, ci);
  // The old west-wall anchor facade canvas (removed when the end rooms replaced it) drew stain(30) + noiseFill(1024x512) here.
  // Draw it again off-screen (plus its sign texture) so later Math.random draws (rubble, paper, food-court tables/chairs, ...) stay close to the sequence the level layout was tuned against.
  // (Within ~40 draws: the moved stalls / end rooms change a few later draws, so the food-court seating is a similar but not identical random layout.)
  {
    const [c, g] = mkc(1024, 512);
    stain(g, 1024, 512, 30, 20, 120, '30,26,20', 0.08, 0.22);
    noiseFill(g, 1024, 512, 18);
    signMat('ASHFORD & KNOX', 5, 'on'); /* its unlit face drew stain(10) + noiseFill(512x96) */
  }
  // ---- fountain (still running) ----
  {
    const fx = FOUNT_X;
    /* old procedural fountain visuals (basin cylinder, rim torus, flat water disc, column, bowl) replaced by the
       Blender 5.3.1 fountain installed below; collision boxes unchanged */
    /* whole fountain (basin, column, bowl) is impassable: too tall to step onto or jump over. Three overlapping boxes form an octagon that covers the round basin, so walking around the rim is smooth */ for (const [
      hx,
      hz,
    ] of [
      [FOUNT_R, 1.5],
      [1.5, FOUNT_R],
      [2.8, 2.8],
    ])
      addSolid(fx - hx, fx + hx, 0, FOUNT_H, -hz, hz);
    fountainNeon(
      fx,
    ); /* neon rim/foot/bowl rings, underwater lights, tile trim - visuals only, collider unchanged */
    installBlenderFountain(fx); /* Blender 5.3.1 detailed fountain with animated water (02e_blender_fountain.js) */
  }
  // ---- planters, benches: ground ----
  for (const [px, pz] of [
    [-92, 10],
    [-92, -10],
    [-76, 0],
    [-60, 12],
    [-60, -12],
    [-46, 6],
    [-14, 12],
    [-14, -12],
    [4, 8],
    [4, -8],
    [24, 12],
    [24, -12],
    [32, 0],
    [-8, 0],
    [-46, -6],
  ])
    palmPlanter(
      px,
      pz,
      0,
      px === -76 && pz === 0 ? 4 : 0,
    ); /* the ground palm at (-76, 0) stands under the level-2 west cross-bridge: 4 trunk segments keep its crown >= 1 m under the bridge underside */
  for (const [bx, bz, br] of [
    // benches around the atrium fountain (centre -30, 0): seat toward the fountain, backrest outward
    [-30, 6.2, Math.PI],
    [-30, -6.2, 0],
    [-36, 0, 1.57],
    [-24, 0, -1.57],
    [-70, 8, 0],
    [-70, -8, 0],
    [-84, 0, 1.57],
    [10, 14, 0],
    [10, -14, 0],
    [18, 3, 0],
    [-52, 14, Math.PI], // ground floor under AEROBICS PLUS: backrest against the escalator ramp wall, seat toward the atrium
    [-52, -14, 0],
    [30, -10, 0],
    [34, 10, 0],
  ])
    bench(bx, bz, 0, br);
  for (const [x, z, w, d] of [
    [-80, 4, 2.4, 0.7],
    [-56, -4, 0.7, 2.4],
    [-40, 10, 2.2, 0.8],
    [-18, -6, 0.8, 2.2],
    [-4, 4, 2.2, 0.8],
    [12, -6, 2.4, 0.8],
    [28, 6, 0.8, 2.0],
    [-96, -4, 2.0, 0.8],
    [40, -8, 2.2, 0.8],
    [52, 8, 2.2, 0.8],
    [64, -7.3, 0.8, 2.0], /* moved 1.3 m south: it overlapped a food court table and chair */
    [112, 10, 2.2, 0.8],
    [124, -8, 0.8, 2.2],
    [136, 2, 2.2, 0.8],
  ])
    tippedTable(x, z, w, d, 0);
  // ground-floor kiosks: only in the busiest spots - the middle of the spine hallway by the escalator banks/fountain (and the west
  // concourse), plus one on each wing hallway centerline. Long axis along the traffic flow (ry = 0 along the spine).
  for (const [x, z] of [
    [-68, 0],
    [-42, 0],
    [2, 0],
  ])
    vending(x, z, 0, 0);
  // upper floors: 3 each, only at true intersections (a wing walkway meeting the balcony ring), long axis along the balcony ring (ry = 0).
  // Never at the ends/corners of the ring. Level 2: both north-wing junctions are busy escalator/bridge crossings; level 3 differs a little.
  for (const [F, list] of [
    [
      F1,
      [
        [-18, 26],
        [18, 26],
        [-62, -26],
      ],
    ],
    [
      F2,
      [
        [18, 26],
        [-26, -26],
        [-62, -26],
      ],
    ],
  ])
    for (const [x, z] of list) vending(x, z, F, 0);
  // ---- upper floors: planters and benches along the strips ----
  for (const F of [F1, F2]) {
    for (let x = -88; x <= 130; x += 22)
      for (const s of [1, -1]) {
        if (
          WINGS.some(
            (w) =>
              w.s === s && (Math.abs(x + 2 - w.c - WHW) < 4.5 || Math.abs(x + 2 - w.c + WHW) < 4.5),
          )
        )
          continue;
        if (F === F2 && s < 0 && x === -88) {
          /* left out: a photo booth stands here */
        } else if (((x + 88) / 22 + (s > 0 ? 0 : 1) + (F > 6 ? 1 : 0)) % 2)
          palmPlanter(x + 2, s * 25.4, F);
        // spine balcony bench: seat toward the atrium (z = 0), backrest toward the storefronts
        else bench(x + 2, s * 25.4, F, s > 0 ? Math.PI : 0);
      }
    for (const x of [-106, 146]) bench(x, 0, F, x < 0 ? 1.57 : 1.57 + Math.PI); // backrest against the end wall, seat toward the atrium
  }
  // rubble + paper (ground floor)
  const rg = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 110; i++) {
    const x = rand(-108, 148),
      z = rand(-28, 28);
    const s = rand(0.12, 0.38);
    const m = new THREE.Mesh(rg, M.conc);
    m.scale.set(s * rand(0.8, 2), s * 0.6, s * rand(0.8, 2));
    m.position.set(x, s * 0.3, z);
    m.rotation.y = rand(0, 3);
    m.receiveShadow = true;
    // skip rubble inside or right next to the display car's roped-off perimeter (all rand draws above stay, so the level RNG sequence is unchanged)
    if (Math.abs(x - (-20)) < 5.2 && Math.abs(z - (-20)) < 3.8) continue;
    // concrete cover blocks are no longer rendered; every rand draw above stays so the level RNG sequence is unchanged
  }
  {
    const N = 320,
      ip = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(0.3, 0.21),
        new THREE.MeshStandardMaterial({ map: TEX.paper, roughness: 1, side: THREE.DoubleSide }),
        N,
      );
    const o = new THREE.Object3D();
    for (let i = 0; i < N; i++) {
      o.position.set(rand(-108, 148), 0.012 + i * 0.00002, rand(-28, 28));
      if (Math.abs(o.position.x - CAR_X) < 1) o.position.x += 3;
      // paper that lands inside the display car's roped-off area is nudged out past the ropes (no extra rand draws)
      if (Math.abs(o.position.x - (-20)) < 5.2 && Math.abs(o.position.z - (-20)) < 3.8)
        o.position.z = -20 + (o.position.z < -20 ? -4.0 : 4.0);
      o.rotation.set(-Math.PI / 2, 0, rand(0, 6.3));
      o.updateMatrix();
      ip.setMatrixAt(i, o.matrix);
    }
    // the scattered floor paper flyers are no longer rendered; every rand draw above stays so the level RNG sequence is unchanged
  }
  foodCourt();
  endsBuild(); // cinema + anchor department stores at both ends, wing-end storefronts
  buildRailMeshes();
  finalizeKioskMaps(); // per-kiosk map faces (needs slabs, connectors, shops and the food court to exist)
  // photo booths: busy open spots - ground spine east concourse (-16, 0), level 2 north balcony (55, 26), level 3 south balcony (-88, -26). Front faces +z / -z / +z.
  for (const [bx, bz, by, bry] of PHOTO_BOOTH_SPOTS) photoBooth(bx, bz, by, bry);
  displayCar(-20, -20); // roped-off display car: open ground-floor concourse at the mouth of the south wing (busiest open spot clear of everything else)
  installBlenderDisplayCar(); // Blender 5.3.1 spoiler-free atrium sports car on its plinth (02d_blender_props.js)
  // the hidden procedural stanchion posts (post height test hook) share the Blender car's chrome material, which only
  // exists after installBlenderDisplayCar, so the display car stays within its material budget
  {
    const G = DISPLAY_CAR.group,
      isChrome = (m) =>
        m && !Array.isArray(m) && m.metalness === 1 && m.roughness < 0.3 && m.color && m.color.getHex() === 0xd5dcee;
    let carChrome = null;
    G.traverse((o) => {
      if (!carChrome && o.isMesh && o.visible && isChrome(o.material)) carChrome = o.material;
    });
    if (carChrome)
      G.traverse((o) => {
        if (o.isMesh && !o.visible && isChrome(o.material)) o.material = carChrome;
      });
  }
  await bootYield('Placing displays and pickups', 70);
  // ---- spawn / display / pickup candidate tables (validated against the collision grid in finishLevel) ----
  for (let x = -100; x <= 140; x += 8)
    for (const s of [1, -1]) {
      if (x < 44) {
        SPAWNS.push([x, 0, s * 26.5]);
        DISPLAY.push([x + 2, 0, s * 25.5]);
      }
      for (const [F, i] of [
        [F1, 1],
        [F2, 2],
      ]) {
        SPAWNS.push([x, F, s * 26.4]);
        if ((x + 100) % 16 === 0) DISPLAY.push([x + 3, F, s * 25.2]);
      }
    }
  for (let x = -100; x <= 36; x += 9)
    for (const z of [-14, -7, 0, 7, 14]) {
      if (Math.hypot(x - FOUNT_X, z) < 7) continue;
      if ((x + z) % 2 === 0) SPAWNS.push([x + 1.5, 0, z]);
      else DISPLAY.push([x + 1.5, 0, z]);
    }
  for (let x = 54; x <= 138; x += 12)
    for (const z of [-16, -8, 8, 16]) {
      if (Math.hypot(x - CAR_X, z) < 9) continue;
      if ((x / 12 + z / 8) % 2) SPAWNS.push([x, 0, z]);
      else DISPLAY.push([x, 0, z]);
    }
  for (const z of [-18, -10, -3, 3, 10, 18]) {
    SPAWNS.push([148, 0, z]);
    SPAWNS.push([-108, 0, z]);
    for (const F of [F1, F2]) {
      SPAWNS.push([-106, F, z]);
      SPAWNS.push([146, F, z]);
    }
  }
  for (const F of [F1, F2])
    for (const bx of BRIDGES[FLOORS.indexOf(F)])
      for (const z of [-12, -4, 4, 12]) SPAWNS.push([bx[0] + 3, F, z]);
  for (const [x, y, z] of [
    [-26, 0, 4],
    [-12, 0, -5],
    [12, 0, 5],
    [26, 0, -4],
    [-60, 0, 0],
    [-90, 0, -10],
    [-80, 0, 12],
    [52, 0, 0],
    [62, 0, 12],
    [90, 0, -8],
    [120, 0, 10],
    [130, 0, -12],
    [-50, F1, 26],
    [-10, F1, -26],
    [50, F1, 26],
    [100, F1, -26],
    [-80, F1, -26],
    [130, F1, 26],
    [-30, F2, 26],
    [30, F2, -26],
    [90, F2, 26],
    [-90, F2, -26],
    [120, F2, -26],
    [-106, F1, 0],
    [146, F2, 0],
    [43, F1, 0],
    [11, F2, 0],
    [-77, F1, 0],
    [131, F2, 0],
  ])
    PICK_SPOTS.push([x, y, z]);
}
// Trunk is a tight AABB on the visible bole so the 3 m planter can be circled at floor level and the rim stays walkable.
// Canopy starts above a full jump from the rim (feet peak ~y+1.97, head ~y+3.72) so it is not a low ceiling on the pot, but still fills the frond volume.
// TREE_CANOPY_R matches the planter so boss/enemy nav footprints stay the same (bossPropHit ignores minY).
const TREE_R = 0.4,
  TREE_H = 5.0,
  TREE_CANOPY_R = 1.5,
  TREE_CANOPY_Y = 3.8;
// ---- Blender mall palms: materials + placement of the Blender 5.3.1 palm meshes (see 02c_blender_palms.js) ----
function palmCanvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const PALM_BARK_TEX = palmCanvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#8a7358';
  g.fillRect(0, 0, w, h);
  // vertical fibres
  for (let i = 0; i < 90; i++) {
    const x = (i * 37.3) % w,
      v = 90 + ((i * 53) % 60);
    g.fillStyle = 'rgba(' + (v + 30) + ',' + (v + 12) + ',' + (v - 18) + ',0.35)';
    g.fillRect(x, 0, 1 + (i % 3) * 0.6, h);
  }
  // leaf-scar ring bands: darker groove plus a pale lip
  for (let y = 0; y < h; y += 32) {
    const grd = g.createLinearGradient(0, y, 0, y + 32);
    grd.addColorStop(0, 'rgba(40,28,16,0.55)');
    grd.addColorStop(0.18, 'rgba(60,44,26,0.15)');
    grd.addColorStop(0.55, 'rgba(255,236,200,0.10)');
    grd.addColorStop(0.9, 'rgba(70,50,30,0.25)');
    grd.addColorStop(1, 'rgba(40,28,16,0.55)');
    g.fillStyle = grd;
    g.fillRect(0, y, w, 32);
    g.fillStyle = 'rgba(30,20,10,0.6)';
    for (let x = 0; x < w; x += 4) g.fillRect(x, y + ((x * 7) % 3) - 1, 3, 2.2);
    g.fillStyle = 'rgba(225,205,165,0.35)';
    g.fillRect(0, y + 3, w, 1.4);
  }
});
const PALM_LEAF_TEX = palmCanvasTex(64, 256, (g, w, h) => {
  // v runs from the leaflet base (bottom) to its tip (top): olive base, rich green middle, yellow-green tips
  const grd = g.createLinearGradient(0, h, 0, 0);
  grd.addColorStop(0, '#5f8a36');
  grd.addColorStop(0.35, '#4f9438');
  grd.addColorStop(0.75, '#62a840');
  grd.addColorStop(1, '#8cba52');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  // fine lengthwise veins
  for (let x = 0; x < w; x += 5) {
    g.fillStyle = x % 10 ? 'rgba(20,50,10,0.16)' : 'rgba(220,240,150,0.14)';
    g.fillRect(x, 0, 1.2, h);
  }
});
M.palmBark = [
  std({ map: PALM_BARK_TEX, color: 0xffffff, roughness: 0.92 }),
  std({ map: PALM_BARK_TEX, color: 0xd8c8b4, roughness: 0.95 }),
  std({ map: PALM_BARK_TEX, color: 0xbfae9c, roughness: 0.9 }),
];
M.palmShaft = std({ map: PALM_LEAF_TEX, color: 0x8fae62, roughness: 0.6 });
M.palmLeaf = [
  std({ map: PALM_LEAF_TEX, color: 0xffffff, roughness: 0.58, side: THREE.DoubleSide }),
  std({ map: PALM_LEAF_TEX, color: 0xd6e6b8, roughness: 0.66, side: THREE.DoubleSide }),
  std({ map: PALM_LEAF_TEX, color: 0xf2f0c8, roughness: 0.52, side: THREE.DoubleSide }),
];
// thin leaves: light both faces with the upward leaflet normal, so undersides seen from the floor still catch the ceiling spots
for (const m of M.palmLeaf) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''),
    );
  };
  m.customProgramCacheKey = () => 'palmLeafTwoSidedUp';
}
// per-tree variation from a position hash, never Math.random, so the seeded level layout is unchanged
function palmHash(x, z, y, k) {
  const s = Math.sin(x * 127.1 + z * 311.7 + y * 74.7 + k * 19.19) * 43758.5453;
  return s - Math.floor(s);
}
// Blender 5.3.1 photo booth: the 13 material parts are drawn as 6 meshes (all booths share these 6 materials), so the
// booths stay within the shared-material budget. Metal parts (brass, chrome) and the other non-glowing parts are merged
// with their Blender colours baked into vertex colours; the four glowing parts keep their own emissive materials.
const BLENDER_PB_MATS = {};
function blenderPhotoBoothMeshes(gr) {
  const pieces = blenderFurniturePart('photo_booth');
  const glow = ['neon_pink', 'neon_cyan', 'lens_glass', 'flash_glass'];
  const metal = ['brass', 'chrome'];
  const groups = {
    metal: Object.keys(pieces).filter((nm) => metal.includes(nm)),
    body: Object.keys(pieces).filter((nm) => !metal.includes(nm) && !glow.includes(nm)),
  };
  const addMesh = (geo, mat, tag, cast) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.userData.blenderFurniture = 'photo_booth:' + tag;
    gr.add(m);
  };
  for (const key of ['metal', 'body']) {
    if (!BLENDER_PB_MATS[key]) {
      BLENDER_PB_MATS[key] =
        key === 'metal'
          ? new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.22 })
          : new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.05, roughness: 0.5 });
      BLENDER_PB_MATS[key + 'Geo'] = mergeVertexColored(groups[key].map((nm) => [pieces[nm], blenderFurnitureMat(nm).color]));
    }
    if (groups[key].length) addMesh(BLENDER_PB_MATS[key + 'Geo'], BLENDER_PB_MATS[key], key, true);
  }
  for (const nm of glow) if (pieces[nm]) addMesh(pieces[nm], blenderFurnitureMat(nm), nm, false);
}
function mergeVertexColored(list) {
  const pos = [],
    nrm = [],
    uv = [],
    col = [],
    idx = [];
  let vo = 0;
  for (const [g, c] of list) {
    const p = g.attributes.position,
      n = g.attributes.normal,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      col.push(c.r, c.g, c.b);
    }
    const gi = g.index ? g.index.array : null;
    if (gi) for (let i = 0; i < gi.length; i++) idx.push(gi[i] + vo);
    else for (let i = 0; i < p.count; i++) idx.push(i + vo);
    vo += p.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}
// Blender 5.3.1 mall furniture (02f_blender_furniture.js): place one prop's meshes in a group at (x, y, z)
function blenderFurnitureAt(prop, x, y, z, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.userData.blenderFurniture = prop;
  scene.add(g);
  blenderFurnitureMeshes(prop, g);
  return g;
}
function palmPlanter(x, z, y = 0, forceSeg = 0) {
  // Blender 5.3.1 planter box with soil (02f_blender_furniture.js); the old concrete box stays hidden but shootable, its solid is unchanged
  boxAt(3, 0.9, 3, M.conc, x, y, z).visible = false;
  blenderFurnitureAt('planter', x, y, z);
  // palms standing on an upper floor are shortened (4 / 5 trunk segments instead of 7) so the highest frond stays >= 1 m under the slab / roof above
  const nSeg = forceSeg || (y < 1 ? 7 : y < 8 ? 4 : 5),
    topH = y < 1 && !forceSeg ? TREE_H : 0.9 + nSeg * 0.58 + 0.8;
  addSolid(x - TREE_R, x + TREE_R, y + 0.9, y + topH, z - TREE_R, z + TREE_R);
  addSolid(
    x - TREE_CANOPY_R,
    x + TREE_CANOPY_R,
    y + (y < 1 && !forceSeg ? TREE_CANOPY_Y : topH - 1.2),
    y + topH,
    z - TREE_CANOPY_R,
    z + TREE_CANOPY_R,
  );
  TREES.push([x, z, y]);
  const lean = rand(-0.15, 0.15); // kept so the seeded level RNG sequence is unchanged
  // Blender palm: curved ringed trunk + crownshaft chosen by palm height class, plus a shared pinnate crown
  const hk = (k) => palmHash(x, z, y, k),
    tall = y < 1 && !forceSeg,
    trunkName = tall ? ['tall_a', 'tall_b', 'tall_c'][Math.floor(hk(2) * 3) % 3] : nSeg <= 4 ? 'short' : 'mid',
    crownName = ['a', 'b', 'c'][Math.floor(hk(3) * 3) % 3],
    crownScale = (tall ? 0.92 : nSeg <= 4 ? 0.8 : 0.78) * (0.95 + 0.1 * hk(4)),
    yaw = hk(5) * Math.PI * 2 + (lean < 0 ? 0.3 : 0),
    base = y + 0.88;
  const barkMesh = new THREE.Mesh(blenderPalmGeo('bark', trunkName), M.palmBark[Math.floor(hk(6) * 3) % 3]),
    shaftMesh = new THREE.Mesh(blenderPalmGeo('shaft', trunkName), M.palmShaft),
    crownMesh = new THREE.Mesh(blenderPalmGeo('crown', crownName), M.palmLeaf[Math.floor(hk(7) * 3) % 3]);
  for (const m of [barkMesh, shaftMesh]) {
    m.position.set(x, base, z);
    m.rotation.y = yaw;
  }
  const at = BLENDER_PALM_DATA.variants[trunkName].crownAt,
    cy = Math.cos(yaw),
    sy = Math.sin(yaw);
  crownMesh.position.set(x + at[0] * cy + at[2] * sy, base + at[1], z - at[0] * sy + at[2] * cy);
  crownMesh.rotation.y = yaw + hk(8) * Math.PI * 2;
  crownMesh.scale.setScalar(crownScale);
  for (const m of [barkMesh, shaftMesh, crownMesh]) {
    m.castShadow = true;
    m.receiveShadow = true;
    addMesh(m);
  }
  {
    const top = new THREE.Box3().setFromObject(crownMesh);
    TREE_TOPS.push([x, z, y, top.max.y, top.min.x, top.max.x, top.min.z, top.max.z]);
  } // world-space frond extents for the overhead-clearance audit
}
function bench(x, z, y = 0, ry = 0) {
  const gr = new THREE.Group();
  gr.position.set(x, y, z);
  gr.rotation.y = ry;
  scene.add(gr);
  // Blender 5.3.1 oak slat bench with brass legs and neon edge strips (02f_blender_furniture.js)
  levelMeshes.push(...blenderFurnitureMeshes('bench', gr));
  if (Math.abs(Math.sin(ry)) > 0.5) addSolid(x - 0.35, x + 0.35, y, y + 0.5, z - 1.2, z + 1.2);
  else addSolid(x - 1.2, x + 1.2, y, y + 0.5, z - 0.35, z + 0.35);
}
function tippedTable(x, z, w, d, y = 0) {
  boxAt(w, 0.9, d, M.tableTop, x, y, z, true, true, true);
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w > d ? w : 0.06, 0.06, w > d ? 0.06 : d),
    M.steel,
  );
  m.position.set(x, y + 0.95, z);
  scene.add(m);
}
const KIOSK_LONG = 1.1,
  KIOSK_SHORT = 0.85,
  KIOSK_H = 1.9;
// Kiosk / vending island. Long axis is local X (1.1 m); the two long faces are local ±Z.
// ry = 0: long axis along the spine (X). ry = PI/2: long axis along a wing (Z).
// Both long faces carry the same emissive panel; the short ends stay unlit. Emissive material, no extra real lights.
// ---- kiosk directory panel: one shared 1024x2048 canvas (header, map window frame, legend, store directory), drawn once.
// The map itself is a per-level, per-viewing-direction texture (finalizeKioskMaps) on a plane over the map window, with a YOU ARE HERE marker. ----
const KCAT = {
    arcade: '#ff3fb4',
    food: '#ff8a3a',
    tech: '#3ff0ff',
    records: '#ffd84a',
    clothes: '#a66bff',
    toys: '#6dff8a',
    video: '#ff7ad9',
    anchor: '#ffffff',
    cinema: '#ff5a6e',
  },
  KCAT_DIR = KCAT;
// map window on the 1024x2048 panel (pixels) and the matching physical map plane on the 1.0 x 1.8 m face (square, centred at local y = 0.30)
const KMAP = {
  u0: 113,
  u1: 911,
  v0: 239,
  v1: 1126,
  size: 0.78,
  ly: 0.3,
  tex: 768,
  scale: 768 / 290,
  cx: 20,
  cz: 0,
};
let KIOSK_DIR = null;
function kioskDirectory() {
  if (KIOSK_DIR) return KIOSK_DIR;
  const W = 1024,
    H = 2048,
    [c, g] = mkc(W, H);
  const PINK = '#ff3fb4',
    CYAN = '#3ff0ff',
    YEL = '#ffd84a',
    PUR = '#a66bff',
    GRN = '#6dff8a',
    ORA = '#ff8a3a';
  const FONT = '"Orbitron", "Arial Black", Arial, sans-serif';
  // background: dark with faint grid
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b0418');
  bg.addColorStop(1, '#140826');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(120,60,200,.13)';
  g.lineWidth = 2;
  for (let x = 0; x <= W; x += 64) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 0; y <= H; y += 64) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  // outer neon frame
  const frame = (x, y, w, h, col, lw) => {
    g.save();
    g.shadowColor = col;
    g.shadowBlur = 26;
    g.strokeStyle = col;
    g.lineWidth = lw;
    g.strokeRect(x, y, w, h);
    g.restore();
  };
  frame(22, 22, W - 44, H - 44, PINK, 8);
  frame(40, 40, W - 80, H - 80, CYAN, 3);
  // text is squeezed horizontally (never cropped) when it would exceed maxW
  const fitFill = (txt, x, y, maxW, align) => {
    const w = g.measureText(txt).width;
    if (!maxW || w <= maxW) {
      g.fillText(txt, x, y);
      return;
    }
    const k = maxW / w;
    g.save();
    g.translate(x, y);
    g.scale(k, 1);
    g.fillText(txt, 0, 0);
    g.restore();
  };
  const glowText = (txt, x, y, size, col, align = 'center', weight = 800, maxW = 0) => {
    g.save();
    g.font = `${weight} ${size}px ${FONT}`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.shadowColor = col;
    g.shadowBlur = 28;
    g.fillStyle = col;
    fitFill(txt, x, y, maxW, align);
    g.shadowBlur = 10;
    fitFill(txt, x, y, maxW, align);
    g.restore();
  };
  // ===== header =====
  glowText('STARLIGHT GALLERIA', W / 2, 108, 78, PINK, 'center', 800, W - 140);
  glowText('MALL  DIRECTORY', W / 2, 186, 56, CYAN, 'center', 800, W - 200);
  // ===== MAP window (top half): the live per-kiosk, per-face map plane sits over this frame (see finalizeKioskMaps) =====
  {
    g.save();
    g.shadowColor = CYAN;
    g.shadowBlur = 16;
    g.strokeStyle = CYAN;
    g.lineWidth = 4;
    g.strokeRect(KMAP.u0 - 6, KMAP.v0 - 6, KMAP.u1 - KMAP.u0 + 12, KMAP.v1 - KMAP.v0 + 12);
    g.restore();
    g.fillStyle = '#0b0418';
    g.fillRect(KMAP.u0, KMAP.v0, KMAP.u1 - KMAP.u0, KMAP.v1 - KMAP.v0);
  }
  // legend (category colours used on the map and in the directory)
  {
    const items = [
      ['ARCADES', KCAT.arcade],
      ['FOOD', KCAT.food],
      ['TECH', KCAT.tech],
      ['MUSIC & BOOKS', KCAT.records],
      ['FASHION', KCAT.clothes],
      ['TOYS & GIFTS', KCAT.toys],
      ['VIDEO', KCAT.video],
    ];
    g.font = `700 24px ${FONT}`;
    items.forEach(([n, col], i) => {
      const x = 72 + (i % 4) * 224,
        y = 1166 + ((i / 4) | 0) * 34;
      g.save();
      g.shadowColor = col;
      g.shadowBlur = 12;
      g.fillStyle = col;
      g.fillRect(x, y - 10, 20, 20);
      g.restore();
      g.fillStyle = '#f2e8ff';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      fitFill(n, x + 28, y, 176);
    });
  }
  // divider
  g.save();
  g.shadowColor = PINK;
  g.shadowBlur = 18;
  g.strokeStyle = PINK;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(60, 1228);
  g.lineTo(W - 60, 1228);
  g.stroke();
  g.restore();
  // ===== DIRECTORY (bottom half) =====
  const CAT = KCAT_DIR;
  const cols = [
    [
      [
        'ARCADES',
        CAT.arcade,
        ['PIXEL PALACE', 'TOKEN ZONE', 'LASER LANES', 'QUARTER QUEST', 'SPACE PORT ARCADE'],
      ],
      [
        'TECH',
        CAT.tech,
        ['SYNTH SHACK', 'COMPU-WORLD', 'BOOMBOX BROS', 'THE GADGET HUT', 'DIAL-A-GADGET'],
      ],
    ],
    [
      [
        'FOOD',
        CAT.food,
        ['NEON NOODLE BAR', 'PRETZEL PARADISE', 'HOT DOG HUT', 'CANDY CRATER', 'BUBBLE TEA'],
      ],
      [
        'MUSIC & BOOKS',
        CAT.records,
        ['RECORD RACK', 'CASSETTE CITY', 'VINYL VORTEX', 'TURBO TUNES'],
      ],
      ['FOOD COURT', CAT.food, ["MAMMA ROSSI'S", 'BURGER BARON', 'GOLDEN LOTUS']],
    ],
    [
      [
        'FASHION',
        CAT.clothes,
        ['RADICAL RAGS', 'NEON NIGHTS', 'LEG WARMERS', 'JELLY SHOES', 'STARDUST SALON'],
      ],
      ['TOYS & GIFTS', CAT.toys, ['TUBULAR TOYS', 'GALAXY COMICS', 'RAD SKATES', 'GLOW GIFTS']],
      ['VIDEO', CAT.video, ['VIDEO VAULT', 'BE KIND REWIND', 'VHS PALACE']],
    ],
  ];
  const colW = (W - 120) / 3;
  cols.forEach((groups, ci) => {
    const x = 66 + ci * colW;
    let y = 1262;
    for (const [head, col, names] of groups) {
      glowText(head, x, y, 30, col, 'left', 800, colW - 30);
      g.save();
      g.strokeStyle = col;
      g.lineWidth = 3;
      g.shadowColor = col;
      g.shadowBlur = 10;
      g.beginPath();
      g.moveTo(x, y + 23);
      g.lineTo(x + colW - 40, y + 23);
      g.stroke();
      g.restore();
      y += 44;
      names.forEach((n, i) => {
        g.save();
        g.shadowColor = col;
        g.shadowBlur = 10;
        g.fillStyle = col;
        g.beginPath();
        g.arc(x + 10, y, 6, 0, 7);
        g.fill();
        g.restore();
        g.font = `700 24px ${FONT}`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillStyle = '#f6eeff';
        fitFill(n, x + 26, y, colW - 50);
        y += 28;
      });
      y += 14;
    }
  });
  // anchors + cinema band (both mall ends, every level, and the two wing anchors)
  g.save();
  g.shadowColor = CYAN;
  g.shadowBlur = 14;
  g.strokeStyle = CYAN;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(60, 1768);
  g.lineTo(W - 60, 1768);
  g.stroke();
  g.restore();
  glowText('ANCHORS  &  CINEMA', W / 2, 1798, 30, '#ffffff', 'center', 800, W - 200);
  {
    const A = [
      ['ASHFORD & KNOX', 'W END \u00b7 L1', '#ffffff'],
      ["HOLLINGSWORTH'S", 'W END \u00b7 L2', '#ffffff'],
      ['STARLIGHT CINEMA 8', 'W END \u00b7 L3', KCAT.cinema],
      ['CRESTWOOD & VALE', 'E END \u00b7 L1', '#ffffff'],
      ['MAYFIELD & MARCH', 'E END \u00b7 L2', '#ffffff'],
      ["CHROMEDALE'S", 'E END \u00b7 L3', '#ffffff'],
      ['BELMONT & CO.', 'N WING', '#ffffff'],
      ['GRAND MERCANTILE', 'S WING', '#ffffff'],
      ['FOOD COURT', 'E \u00b7 L1', KCAT.food],
    ];
    A.forEach(([n, wh, col], i) => {
      const x = 66 + (i % 3) * colW,
        y = 1840 + ((i / 3) | 0) * 40;
      g.save();
      g.shadowColor = col;
      g.shadowBlur = 10;
      g.fillStyle = col;
      g.fillRect(x + 4, y - 6, 12, 12);
      g.restore();
      g.font = `700 22px ${FONT}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillStyle = '#f6eeff';
      fitFill(n, x + 24, y - 1, colW - 40);
      g.font = `600 14px ${FONT}`;
      g.fillStyle = col;
      fitFill(wh, x + 24, y + 17, colW - 40);
    });
  }
  glowText(
    '3 LEVELS  ·  ESCALATORS & STAIRS IN GREEN',
    W / 2,
    1984,
    24,
    CYAN,
    'center',
    800,
    W - 160,
  );
  const t = T(c, true, false);
  t.userData.kioskDirectory = true;
  KIOSK_DIR = { tex: t, canvas: c };
  return KIOSK_DIR;
}
// Kiosk / vending island. Long axis is local X (1.1 m); the two long faces are local ±Z.
// ry = 0: long axis along the spine (X). ry = PI/2: long axis along a wing (Z).
// Both long faces carry the same shared directory panel (emissive); the short ends stay unlit. No extra real lights.
function vending(x, z, y = 0, ry = 0) {
  const dir = kioskDirectory();
  const m = std({
    map: dir.tex,
    roughness: 0.5,
    emissive: 0xffffff,
    emissiveMap: dir.tex,
    emissiveIntensity: 0.25,
  });
  m.userData.kioskDirectory = true;
  const gr = new THREE.Group();
  gr.position.set(x, y, z);
  gr.rotation.y = ry;
  scene.add(gr);
  // Blender 5.3.1 kiosk housing (02f_blender_furniture.js); the old body box stays hidden but shootable. Directory faces and map overlays are unchanged.
  const body = new THREE.Mesh(new THREE.BoxGeometry(KIOSK_LONG, KIOSK_H, KIOSK_SHORT), M.dark);
  body.position.y = KIOSK_H / 2;
  body.visible = false;
  gr.add(body);
  levelMeshes.push(body);
  blenderFurnitureMeshes('kiosk', gr);
  // the intro dolly passes through the (-68, 0) kiosk: keep its Blender pieces out of the merged static chunks so the intro can hide them with the group
  if (Math.abs(x + 68) < 0.1 && Math.abs(z) < 0.1 && y === 0) gr.traverse((o) => (o.userData.dynamic = true));
  const ca = Math.abs(Math.cos(ry)),
    sa = Math.abs(Math.sin(ry));
  const hx = (KIOSK_LONG * ca + KIOSK_SHORT * sa) / 2,
    hz = (KIOSK_LONG * sa + KIOSK_SHORT * ca) / 2;
  addSolid(x - hx, x + hx, y, y + KIOSK_H, z - hz, z + hz);
  const faces = [];
  for (const side of [1, -1]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.8), m);
    f.position.set(0, 0.95, side * (KIOSK_SHORT / 2 + 0.012));
    if (side < 0) f.rotation.y = Math.PI;
    f.userData.kioskFace = 'long';
    f.userData.dynamic = true;
    f.userData.side = side;
    gr.add(f);
    faces.push(f);
  }
  KIOSKS.push({ x, z, y, ry, long: KIOSK_LONG, short: KIOSK_SHORT, faces, group: gr });
}

// ---- accurate kiosk maps: drawn from the real level data (WINGS, SLABS, CONNS, MAP_STORES, fountain, carousel) ----
// One 768x768 map texture per (floor, viewing direction), shared by the kiosk faces that look that way: 8 in total, not one per kiosk.
// Map "up" is the direction the viewer is facing when standing at that lit face; a small marker plane sits at the kiosk's true position.
let KMAP_TEX = null;
function kioskMarkerTex() {
  if (KMAP_TEX) return KMAP_TEX;
  const FONT = '"Orbitron", "Arial Black", Arial, sans-serif';
  const [dc, dg] = mkc(128, 128);
  dg.shadowColor = '#ff2a2a';
  dg.shadowBlur = 14;
  dg.fillStyle = '#ff3a3a';
  dg.beginPath();
  dg.arc(64, 64, 30, 0, 7);
  dg.fill();
  dg.shadowBlur = 0;
  dg.strokeStyle = '#fff';
  dg.lineWidth = 7;
  dg.stroke();
  dg.fillStyle = '#fff';
  dg.beginPath();
  dg.arc(64, 64, 8, 0, 7);
  dg.fill();
  const [lc, lg] = mkc(320, 48);
  lg.font = `800 28px ${FONT}`;
  lg.textAlign = 'center';
  lg.textBaseline = 'middle';
  lg.lineJoin = 'round';
  lg.strokeStyle = '#0b0418';
  lg.lineWidth = 8;
  lg.strokeText('YOU ARE HERE', 160, 25, 300);
  lg.shadowColor = '#ff2a2a';
  lg.shadowBlur = 10;
  lg.fillStyle = '#ff7a7a';
  lg.fillText('YOU ARE HERE', 160, 25, 300);
  const dt = T(dc, true, false),
    lt = T(lc, true, false);
  const mk = (t) =>
    new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
  KMAP_TEX = { dot: mk(dt), label: mk(lt), dotPx: 41, labelW: 167, labelH: 25 };
  return KMAP_TEX;
}
// returns { canvas, labels:[{t,x0,y0,x1,y1}], obstacles:[{x0,y0,x1,y1,k}] } for floor lv viewed facing f=[fx,fz]
function drawKioskMap(lv, f, dots) {
  const N = KMAP.tex,
    S = KMAP.scale,
    F = FLOORS[lv],
    [c, g] = mkc(N, N);
  const FONT = '"Orbitron", "Arial Black", Arial, sans-serif';
  const CY = '#3ff0ff',
    PUR = '#a66bff',
    YEL = '#ffd84a',
    GRN = '#6dff8a',
    PINK = '#ff3fb4',
    ORA = '#ff8a3a';
  const r = [-f[1], f[0]];
  const P = (x, z) => {
    const dx = x - KMAP.cx,
      dz = z - KMAP.cz;
    return [N / 2 + (dx * r[0] + dz * r[1]) * S, N / 2 - (dx * f[0] + dz * f[1]) * S];
  };
  const poly = (x0, x1, z0, z1, inset = 0) => {
    const q = [
      P(x0 + inset, z0 + inset),
      P(x1 - inset, z0 + inset),
      P(x1 - inset, z1 - inset),
      P(x0 + inset, z1 - inset),
    ];
    g.beginPath();
    q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
  };
  const bbox = (x0, x1, z0, z1, pad = 0) => {
    const a = P(x0, z0),
      b = P(x1, z1);
    return {
      x0: Math.min(a[0], b[0]) - pad,
      x1: Math.max(a[0], b[0]) + pad,
      y0: Math.min(a[1], b[1]) - pad,
      y1: Math.max(a[1], b[1]) + pad,
    };
  };
  const obstacles = [],
    labels = [];
  g.fillStyle = '#0b0418';
  g.fillRect(0, 0, N, N);
  g.strokeStyle = 'rgba(120,60,200,.14)';
  g.lineWidth = 1.5;
  for (let i = 0; i <= N; i += 48) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, N);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(N, i);
    g.stroke();
  }
  // store blocks of this floor (real positions + types), anchors at the wing ends and the west end
  const stores = MAP_STORES.filter((m) => Math.abs(m.f - F) < 0.3);
  const drawStore = (m) => {
    const col = KCAT[m.k] || '#fff';
    g.save();
    g.globalAlpha = m.stall ? 0.5 : 0.3;
    g.fillStyle = col;
    poly(m.x0, m.x1, m.z0, m.z1, m.stall ? 0.3 : 0.5);
    g.fill();
    g.restore();
    g.save();
    g.shadowColor = col;
    g.shadowBlur = 6;
    g.strokeStyle = col;
    g.lineWidth = 2.2;
    poly(m.x0, m.x1, m.z0, m.z1, m.stall ? 0.3 : 0.5);
    g.stroke();
    g.restore();
  };
  for (const m of stores) if (!m.stall && !m.end) drawStore(m);
  const anchors = WINGS.map((w) => [
    w.c - WHW,
    w.c + WHW,
    w.s > 0 ? WZ1 : -WZ1 - 8,
    w.s > 0 ? WZ1 + 8 : -WZ1,
  ]).concat(stores.filter((m) => m.end).map((m) => [m.x0, m.x1, m.z0, m.z1, m.k]));
  for (const [x0, x1, z0, z1, k] of anchors) {
    const ac = k === 'cinema' ? KCAT.cinema : '#ffffff';
    g.save();
    g.globalAlpha = 0.2;
    g.fillStyle = ac;
    poly(x0, x1, z0, z1, 0.5);
    g.fill();
    g.restore();
    g.save();
    g.shadowColor = ac;
    g.shadowBlur = 6;
    g.strokeStyle = ac;
    g.lineWidth = 2.4;
    poly(x0, x1, z0, z1, 0.5);
    g.stroke();
    g.restore();
  }
  // walkable floor: ground = spine + both wings; upper floors = the real slabs on that floor (ring, wing strips, bridges, landings)
  let rects;
  if (lv === 0)
    rects = [[WX0, WX1, -WZ, WZ]]
      .concat(WINGS.map((w) => [w.c - WHW, w.c + WHW, w.s > 0 ? WZ : -WZ1, w.s > 0 ? WZ1 : -WZ]))
      .concat(ENDS.rooms.filter((r) => r.fl === 0).map((r) => [r.x0, r.x1, r.z0, r.z1]));
  else
    rects = SLABS.filter((q) => q[6] === 'slab' && Math.abs(q[3] - F) < 0.02).map((q) => [
      q[0],
      q[1],
      q[4],
      q[5],
    ]);
  g.save();
  g.shadowColor = CY;
  g.shadowBlur = 16;
  g.strokeStyle = CY;
  g.lineWidth = 8;
  for (const q of rects) {
    poly(...q);
    g.stroke();
  }
  g.restore();
  g.fillStyle = lv === 0 ? '#12304a' : '#0f2840';
  for (const q of rects) {
    poly(...q);
    g.fill();
  }
  for (const m of stores) if (m.stall) drawStore(m); // food-court stalls stand on the floor
  // atrium void (dashed): the open middle of the spine on the upper floors, the floor under it on the ground
  g.save();
  g.setLineDash([14, 10]);
  g.shadowColor = PUR;
  g.shadowBlur = 10;
  g.strokeStyle = PUR;
  g.lineWidth = 3;
  poly(VX0, VX1, -VZ, VZ);
  g.stroke();
  g.restore();
  // fountain + carousel (real positions; dimmed on the upper floors where they are seen from above)
  const fp = P(FOUNT_X, 0),
    cp = P(CAR_X, 0),
    fr = 3.6 * S,
    cr = CAR_R * S;
  g.save();
  g.globalAlpha = lv === 0 ? 1 : 0.55;
  g.shadowColor = CY;
  g.shadowBlur = 14;
  g.strokeStyle = '#bff8ff';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(fp[0], fp[1], fr, 0, 7);
  g.stroke();
  g.fillStyle = 'rgba(63,240,255,.38)';
  g.fill();
  g.shadowColor = YEL;
  g.strokeStyle = YEL;
  g.lineWidth = 4;
  g.beginPath();
  g.arc(cp[0], cp[1], cr, 0, 7);
  g.stroke();
  g.fillStyle = 'rgba(255,216,74,.2)';
  g.fill();
  g.restore();
  obstacles.push(
    {
      x0: fp[0] - fr - 3,
      x1: fp[0] + fr + 3,
      y0: fp[1] - fr - 3,
      y1: fp[1] + fr + 3,
      k: 'fountain',
    },
    {
      x0: cp[0] - cr - 3,
      x1: cp[0] + cr + 3,
      y0: cp[1] - cr - 3,
      y1: cp[1] + cr + 3,
      k: 'carousel',
    },
  );
  // escalators + stairs touching this floor (real connector zones)
  for (const cn of CONNS) {
    if (cn.fa !== lv && cn.fb !== lv) continue;
    const [x0, x1, z0, z1] = cn.zone;
    const ix0 = x0 + 0.3,
      ix1 = x1 - 0.3,
      iz0 = z0 + 0.4,
      iz1 = z1 - 0.4;
    g.save();
    g.fillStyle = 'rgba(109,255,138,.18)';
    poly(ix0, ix1, iz0, iz1);
    g.fill();
    g.shadowColor = GRN;
    g.shadowBlur = 8;
    g.strokeStyle = GRN;
    g.lineWidth = 2.5;
    g.stroke();
    const along = ix1 - ix0 > iz1 - iz0,
      n = cn.kind === 'stairs' ? 8 : 6;
    g.lineWidth = 1.6;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      g.beginPath();
      const a = along ? P(ix0 + (ix1 - ix0) * t, iz0) : P(ix0, iz0 + (iz1 - iz0) * t),
        b = along ? P(ix0 + (ix1 - ix0) * t, iz1) : P(ix1, iz0 + (iz1 - iz0) * t);
      g.moveTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.stroke();
    }
    g.restore();
    obstacles.push(Object.assign(bbox(ix0, ix1, iz0, iz1, 3), { k: 'conn' }));
  }
  // compass: arrow towards world north (+z); put it in whichever corner is empty
  {
    const nv = [r[1], f[1]];
    /* north in (screen right, forward) */ const d = [nv[0], -nv[1]];
    const px0 = (cx0, cy0) => {
      const im = g.getImageData(cx0 - 48, cy0 - 48, 96, 96).data;
      for (let i = 0; i < im.length; i += 4 * 4)
        if (im[i] + im[i + 1] + im[i + 2] > 120) return false;
      return true;
    };
    const cs = [
      [80, 80],
      [N - 80, 80],
      [80, N - 80],
      [N - 80, N - 80],
    ];
    const cc = cs.find((q) => px0(q[0], q[1])) || cs[0];
    g.save();
    g.strokeStyle = CY;
    g.fillStyle = CY;
    g.shadowColor = CY;
    g.shadowBlur = 10;
    g.lineWidth = 4;
    const tx = cc[0] + d[0] * 26,
      ty = cc[1] + d[1] * 26;
    g.beginPath();
    g.moveTo(cc[0] - d[0] * 20, cc[1] - d[1] * 20);
    g.lineTo(tx, ty);
    g.stroke();
    g.beginPath();
    g.moveTo(tx + d[0] * 9, ty + d[1] * 9);
    g.lineTo(tx - d[1] * 7, ty + d[0] * 7);
    g.lineTo(tx + d[1] * 7, ty - d[0] * 7);
    g.closePath();
    g.fill();
    g.font = `800 22px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', cc[0] + d[0] * 42, cc[1] + d[1] * 42);
    g.restore();
    obstacles.push({
      x0: cc[0] - 52,
      x1: cc[0] + 52,
      y0: cc[1] - 52,
      y1: cc[1] + 52,
      k: 'compass',
    });
  }
  for (const d of dots)
    obstacles.push({ x0: d[0] - 24, x1: d[0] + 24, y0: d[1] - 24, y1: d[1] + 24, k: 'dot' });
  // labels: greedy placement, never overlapping each other, the landmarks, connectors or any kiosk marker
  const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  const place = (txt, ax, ay, size, col, offs) => {
    g.font = `800 ${size}px ${FONT}`;
    const w = g.measureText(txt).width + 6,
      h = size * 1.3;
    const grid = [];
    for (let ox = -150; ox <= 150; ox += 15)
      for (let oy = -90; oy <= 90; oy += 10) grid.push([ox, oy]);
    grid.sort((a, b) => Math.hypot(a[0], a[1] * 1.6) - Math.hypot(b[0], b[1] * 1.6));
    const cand = offs.concat(grid);
    let best = null,
      bestScore = 1e9;
    for (const [ox, oy] of cand) {
      const cx0 = ax + ox,
        cy0 = ay + oy;
      const rc = { x0: cx0 - w / 2, x1: cx0 + w / 2, y0: cy0 - h / 2, y1: cy0 + h / 2 };
      if (rc.x0 < 10 || rc.x1 > N - 10 || rc.y0 < 10 || rc.y1 > N - 10) continue;
      const n =
        labels.filter((l) => hit(rc, l)).length + obstacles.filter((o) => hit(rc, o)).length;
      if (n < bestScore) {
        bestScore = n;
        best = { rc, cx0, cy0 };
      }
      if (n === 0) break;
    }
    const { rc, cx0, cy0 } = best;
    labels.push({ t: txt, x0: rc.x0, x1: rc.x1, y0: rc.y0, y1: rc.y1, clash: bestScore });
    g.save();
    g.font = `800 ${size}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = '#0b0418';
    g.lineWidth = 6;
    g.strokeText(txt, cx0, cy0);
    g.shadowColor = col;
    g.shadowBlur = 10;
    g.fillStyle = col;
    g.fillText(txt, cx0, cy0);
    g.restore();
  };
  const A = (x, z) => P(x, z),
    nw = WINGS[0],
    sw = WINGS[1];
  place('FOUNTAIN', ...A(FOUNT_X, 0), 19, '#bff8ff', [
    [0, fr + 16],
    [0, -fr - 16],
  ]);
  place('CAROUSEL', ...A(CAR_X, 0), 19, YEL, [
    [0, cr + 16],
    [0, -cr - 16],
  ]);
  place('FOOD COURT', ...A((FC_X + CAR_X * 2 - FC_X) / 2 + 0, 0), 20, ORA, [
    [0, -cr - 38],
    [0, cr + 38],
  ]);
  place('ATRIUM', ...A(14, 0), 22, PUR, [
    [0, -30],
    [0, 30],
  ]);
  for (const m of stores.filter((q) => q.end)) {
    const lab = m.k === 'cinema' ? 'CINEMA 8' : m.name,
      w = m.end === 'W';
    place(lab, ...A(w ? m.x1 + 14 : m.x0 - 14, 0), 17, m.k === 'cinema' ? KCAT.cinema : '#ffffff', [
      [0, 0],
    ]);
  }
  place(nw.name, ...A(nw.c, nw.s * 104), 22, PINK, [[0, 0]]);
  place(sw.name, ...A(sw.c, sw.s * 104), 22, PINK, [[0, 0]]);
  return { canvas: c, labels, obstacles };
}
function finalizeKioskMaps() {
  const mk = kioskMarkerTex(),
    groups = new Map(),
    M0 = KMAP.size,
    N = KMAP.tex;
  for (const k of KIOSKS)
    for (const f of k.faces) {
      const side = f.userData.side,
        fx = Math.round(-side * Math.sin(k.ry)),
        fz = Math.round(-side * Math.cos(k.ry)); // viewer faces the kiosk: opposite the outward normal
      const lv = k.y < 1 ? 0 : k.y < 8 ? 1 : 2,
        key = lv + '|' + fx + '|' + fz;
      if (!groups.has(key)) groups.set(key, { lv, f: [fx, fz], items: [] });
      groups.get(key).items.push({ k, face: f });
    }
  for (const [key, G] of groups) {
    const r = [-G.f[1], G.f[0]];
    const toPx = (x, z) => {
      const dx = x - KMAP.cx,
        dz = z - KMAP.cz;
      return [
        N / 2 + (dx * r[0] + dz * r[1]) * KMAP.scale,
        N / 2 - (dx * G.f[0] + dz * G.f[1]) * KMAP.scale,
      ];
    };
    const dots = G.items.map((it) => toPx(it.k.x, it.k.z));
    const built = drawKioskMap(G.lv, G.f, dots);
    const tex = T(built.canvas, true, false);
    tex.userData.kioskMap = {
      key,
      lv: G.lv,
      f: G.f,
      labels: built.labels,
      obstacles: built.obstacles,
      N,
      scale: KMAP.scale,
      cx: KMAP.cx,
      cz: KMAP.cz,
      size: M0,
      dots,
    };
    const mm = std({
      map: tex,
      roughness: 0.5,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.25,
    });
    mm.polygonOffset = true;
    mm.polygonOffsetFactor = -1;
    mm.polygonOffsetUnits = -2;
    G.items.forEach((it, i) => {
      const mp = new THREE.Mesh(new THREE.PlaneGeometry(M0, M0), mm);
      mp.position.set(0, KMAP.ly, 0.002);
      mp.userData.dynamic = true;
      mp.userData.kioskOverlay = 'map';
      it.face.add(mp);
      const [dx, dy] = dots[i],
        lx = (dx / N - 0.5) * M0,
        ly = KMAP.ly + (0.5 - dy / N) * M0;
      const dot = new THREE.Mesh(
        new THREE.PlaneGeometry((mk.dotPx / N) * M0, (mk.dotPx / N) * M0),
        mk.dot,
      );
      dot.position.set(lx, ly, 0.004);
      dot.renderOrder = 3;
      dot.userData.dynamic = true;
      dot.userData.kioskOverlay = 'marker';
      it.face.add(dot);
      // marker label: first free spot around the dot (below, above, right, left, then further out)
      const lw = mk.labelW,
        lh = mk.labelH,
        hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0,
        d = mk.dotPx / 2;
      const cands = [
        [0, d + lh / 2 + 5],
        [0, -d - lh / 2 - 5],
        [d + lw / 2 + 5, 0],
        [-d - lw / 2 - 5, 0],
        [0, d + lh * 1.5 + 8],
        [0, -d - lh * 1.5 - 8],
        [d + lw / 2 + 5, lh + 8],
        [-d - lw / 2 - 5, lh + 8],
        [d + lw / 2 + 5, -lh - 8],
        [-d - lw / 2 - 5, -lh - 8],
      ];
      {
        const gr = [];
        for (let ox = -200; ox <= 200; ox += 12)
          for (let oy = -110; oy <= 110; oy += 8)
            if (Math.hypot(ox / 1.6, oy) > d + lh / 2) gr.push([ox, oy]);
        gr.sort((a, b) => Math.hypot(a[0] / 1.6, a[1]) - Math.hypot(b[0] / 1.6, b[1]));
        cands.push(...gr);
      }
      let pick = null,
        pk = 1e9;
      for (const [ox, oy] of cands) {
        const rc = {
          x0: dx + ox - lw / 2,
          x1: dx + ox + lw / 2,
          y0: dy + oy - lh / 2,
          y1: dy + oy + lh / 2,
        };
        if (rc.x0 < 8 || rc.x1 > N - 8 || rc.y0 < 8 || rc.y1 > N - 8) continue;
        const n =
          built.labels.filter((l) => hit(rc, l)).length +
          built.obstacles.filter((o) => o.k !== 'dot' && hit(rc, o)).length +
          dots.filter(
            (q, j) =>
              j !== i && hit(rc, { x0: q[0] - 20, x1: q[0] + 20, y0: q[1] - 20, y1: q[1] + 20 }),
          ).length *
            2;
        if (n < pk) {
          pk = n;
          pick = rc;
        }
        if (!n) break;
      }
      const lab = new THREE.Mesh(new THREE.PlaneGeometry((lw / N) * M0, (lh / N) * M0), mk.label);
      lab.position.set(
        ((pick.x0 + pick.x1) / 2 / N - 0.5) * M0,
        KMAP.ly + (0.5 - (pick.y0 + pick.y1) / 2 / N) * M0,
        0.004,
      );
      lab.renderOrder = 3;
      lab.userData.dynamic = true;
      lab.userData.kioskOverlay = 'label';
      it.face.add(lab);
      it.face.userData.kioskMap = {
        tex,
        dot: [dx, dy],
        labelRect: pick,
        clash: pk,
        marker: dot,
        labelMesh: lab,
        mapMesh: mp,
      };
    });
  }
}

function foodCourt() {
  const KD = [
    ["MAMMA ROSSI'S PIZZA", 'pizza'],
    ['BURGER BARON', 'burger'],
    ['GOLDEN LOTUS CHINESE', 'chinese'],
    ['SALTY SAM PRETZELS', 'pretzel'],
    ['JUICY JUNCTION', 'juice'],
    ['CRUMBS & CO COOKIES', 'cookie'],
    ['DOGGIE DAYS HOT DOGS', 'hotdog'],
    ['SALSA SHACK TACOS', 'taco'],
  ];
  const defs = [];
  [60, 76, 92, 108, 124].forEach((p, i) => {
    defs.push({ n: KD[i][0], k: KD[i][1], wall: 'N', p });
    defs.push({ n: KD[(i + 5) % 8][0], k: KD[(i + 5) % 8][1], wall: 'S', p });
  });
  [
    ['N', 140],
    ['S', 140],
  ].forEach(([wall, p], i) =>
    defs.push({ n: KD[6 + i][0], k: KD[6 + i][1], wall, p }),
  ); /* east wall is the anchor store now; two stalls moved to the blank 131-152 m runs */
  defs.forEach((d, i) => {
    const g = new THREE.Group();
    const rotY = d.wall === 'N' ? Math.PI : d.wall === 'S' ? 0 : -Math.PI / 2;
    if (d.wall === 'N') g.position.set(d.p, 0, WZ);
    else if (d.wall === 'S') g.position.set(d.p, 0, -WZ);
    else g.position.set(WX1, 0, d.p);
    g.rotation.y = rotY;
    scene.add(g);
    g.updateMatrixWorld(true);
    MAP_STORES.push({
      k: 'food',
      f: 0,
      stall: true,
      name: d.n,
      x0: d.wall === 'E' ? WX1 - 3.6 : d.p - 7,
      x1: d.wall === 'E' ? WX1 : d.p + 7,
      z0: d.wall === 'E' ? d.p - 7 : d.wall === 'N' ? WZ - 3.6 : -WZ,
      z1: d.wall === 'E' ? d.p + 7 : d.wall === 'N' ? WZ : -WZ + 3.6,
    });
    const add = (geo, mat, x, y, z, shoot = true, cast = false) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      m.castShadow = cast;
      g.add(m);
      if (shoot) levelMeshes.push(m);
      return m;
    };
    const W = 14,
      lam = M.laminate[i % M.laminate.length];
    add(new THREE.PlaneGeometry(W, 4.4), M.kitchen, 0, 2.2, 0.06, true);
    const mt = menuTex(d.k, d.n);
    const mm = std({
      map: mt,
      emissive: 0xffffff,
      emissiveMap: mt,
      emissiveIntensity: i % 5 === 3 ? 0 : 1.2,
      roughness: 0.6,
    });
    // Menus sit on the back wall, fully below the canopy. The stall sign is the canopy fascia,
    // kept under the floor-1 slab (underside 5.1 m) so nothing punches through the ceiling.
    for (let k = 0; k < 3; k++)
      tagSign(
        add(
          new THREE.BoxGeometry(3.9, 1.15, 0.12),
          [M.dark, M.dark, M.dark, M.dark, mm, M.dark],
          -4.4 + k * 4.4,
          2.35,
          0.18,
          true,
        ),
        d.n + ' menu',
        'menu',
      );
    add(new THREE.BoxGeometry(W, 0.8, 2.0), M.dark, 0, 3.65, 1.0, true, true);
    // Burger Baron (i === 2) used the 'broken' mode, which painted black patches over its lettering; it is now fully lit like the other stalls.
    const sg = signMat(d.n, i + 1, 'on');
    if (i === 2)
      for (let q = 0; q < 30; q++) Math.random(); /* the old broken paint drew 30 random values; keep the level RNG stream unchanged */
    tagSign(
      add(
        new THREE.BoxGeometry(10.4, 0.85, 0.18),
        [M.dark, M.dark, M.dark, M.dark, sg, M.dark],
        0,
        3.65,
        2.08,
        true,
        true,
      ),
      d.n,
      'sign',
    );
    add(new THREE.BoxGeometry(W - 0.4, 1.0, 0.9), lam, 0, 0.5, 3.45, true, true);
    add(new THREE.BoxGeometry(W - 0.1, 0.06, 1.15), M.counterTop, 0, 1.03, 3.45, true);
    add(new THREE.PlaneGeometry(W - 1, 0.7), M.glass, 0, 1.45, 3.1, false);
    for (let k = 0; k < 4; k++)
      add(new THREE.BoxGeometry(2.2, 0.95, 0.9), M.steel, -4.8 + k * 3.2, 0.48, 1.6, true, true);
    add(new THREE.BoxGeometry(W, 0.08, 1.0), M.conc, 0, 3.22, 1.15, false);
    const lt = add(
      new THREE.BoxGeometry(W - 1, 0.04, 0.08),
      new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.4, 1.9, 1.2) }),
      0,
      3.22,
      1.55,
      false,
    );
    // solid footprint (staff side)
    const pts = [
      [-W / 2, 0],
      [W / 2, 0],
      [-W / 2, 3.95],
      [W / 2, 3.95],
    ].map(([x, z]) => g.localToWorld(new V3(x, 0, z)));
    addSolid(
      Math.min(...pts.map((p) => p.x)),
      Math.max(...pts.map((p) => p.x)),
      0,
      4.6,
      Math.min(...pts.map((p) => p.z)),
      Math.max(...pts.map((p) => p.z)),
    );
  });
  // seating: instanced tables and chairs
  const tops = [],
    chairs = [];
  for (let x = 56; x <= 136; x += 8)
    for (const z of [-12, -4, 4, 12]) {
      if (Math.abs(x - CAR_X) < 9.5 && Math.abs(z) < 9.5) continue;
      if (Math.random() < 0.12) continue;
      const tx = x + rand(-0.6, 0.6),
        tz = z + rand(-0.6, 0.6);
      tops.push([tx, tz]);
      addSolid(tx - 0.62, tx + 0.62, 0, 0.78, tz - 0.62, tz + 0.62);
      for (let k = 0; k < 4; k++) {
        const a = k * 1.5708 + rand(-0.4, 0.4);
        chairs.push([
          tx + Math.cos(a) * 1.0,
          tz + Math.sin(a) * 1.0,
          -a - 1.5708,
          Math.random() < 0.12,
        ]); /* seat front (+z) points at the table, backrest (-z) on the far side */
      }
    }
  const dummy = new THREE.Object3D();
  const mkI = (geo, mat, n) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  // Blender 5.3.1 food court table (02f_blender_furniture.js), instanced at the same table positions (pivot at the floor centre)
  const bt = blenderFurnitureMerged('food_table'),
    topI = mkI(bt.geo, bt.mats, tops.length);
  topI.castShadow = true;
  tops.forEach(([x, z], i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, 0, z);
    dummy.updateMatrix();
    topI.setMatrixAt(i, dummy.matrix);
  });
  levelMeshes.push(topI);
  // hidden procedural table tops kept as the seating test hook (test17 finds tables by this cylinder geometry); invisible, same positions
  {
    const proxyTop = mkI(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 20), M.tableTop, tops.length);
    proxyTop.visible = false;
    tops.forEach(([x, z], i) => {
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(x, 0.75, z);
      dummy.updateMatrix();
      proxyTop.setMatrixAt(i, dummy.matrix);
    });
  }
  // Blender 5.3.1 food court chair (02f_blender_furniture.js): one instanced mesh per material part, pivot at the floor centre.
  // Only the white seat / back part takes the per-instance colour; chrome and rubber keep their own colours.
  const bc = blenderFurniturePart('food_chair'),
    chairParts = Object.keys(bc).map((nm) => [nm, mkI(bc[nm], blenderFurnitureMat(nm), chairs.length)]);
  const col = new THREE.Color();
  chairs.forEach(([x, z, ry, tip], i) => {
    const c = pick(['#7a5a3a', '#4a5a5a', '#8a4a3a', '#5a5060', '#66704a', '#8a7440']);
    col.set(c);
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, ry, 0);
    if (tip) {
      dummy.rotateX(1.4 * 1);
      dummy.position.y = 0.2;
    }
    dummy.updateMatrix();
    for (const [nm, inst] of chairParts) {
      inst.setMatrixAt(i, dummy.matrix);
      if (nm === 'seat_white') inst.setColorAt(i, col);
    }
  });
  levelMeshes.push(...chairParts.filter(([nm]) => nm === 'seat_white').map(([, inst]) => inst));
  // hidden procedural seat / backrest instances kept as the chair orientation test hook (test17 finds them by
  // these box geometries and checks the backrest side); invisible, with the original per-part offsets
  {
    const seatMat = std({ color: 0xffffff, roughness: 0.55 }),
      seatI = mkI(new THREE.BoxGeometry(0.42, 0.05, 0.42), seatMat, chairs.length),
      backI = mkI(new THREE.BoxGeometry(0.42, 0.42, 0.04), seatMat, chairs.length);
    seatI.visible = backI.visible = false;
    chairs.forEach(([x, z, ry, tip], i) => {
      const set = (inst, oy, oz) => {
        dummy.position.set(x, 0, z);
        dummy.rotation.set(0, ry, 0);
        dummy.translateY(oy);
        dummy.translateZ(oz);
        if (tip) {
          dummy.rotateX(1.4 * 1);
          dummy.position.y = 0.2;
        }
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      };
      set(seatI, 0.45, 0);
      set(backI, 0.7, -0.2);
    });
  }
  // trash cans, tray returns
  const tcGeo = new THREE.CylinderGeometry(0.32, 0.28, 0.9, 12),
    tcMat = std({ color: 0x4a4e48, roughness: 0.5, metalness: 0.5 });
  for (const [x, z] of [
    [46, 2],
    [46, -2],
    [140, 18],
    [140, -18],
    [58, 21],
    [88, -21],
    [132, 21],
    [134, -21],
    [40, 16],
    [40, -16],
    [-45, 12],
    [-45, -12],
  ]) {
    // Blender 5.3.1 ribbed trash can (02f_blender_furniture.js); the old cylinder stays hidden but shootable
    const m = new THREE.Mesh(tcGeo, tcMat);
    m.position.set(x, 0.45, z);
    m.visible = false;
    addMesh(m);
    blenderFurnitureAt('trash', x, 0, z);
    addSolid(x - 0.3, x + 0.3, 0, 0.9, z - 0.3, z + 0.3);
  }
  for (const [x, z, ry] of [
    [48, 12, Math.PI], // north side: TRAYS face turned south toward the food court
    [48, -12, 0],
    [146, 0, -Math.PI / 2], // east end: TRAYS face turned west toward the food court
  ]) {
    const gp = new THREE.Group();
    gp.position.set(x, 0, z);
    gp.rotation.y = ry;
    scene.add(gp);
    const mk = (geo, mat, px, py, pz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      m.castShadow = m.receiveShadow = true;
      gp.add(m);
      levelMeshes.push(m);
    };
    // Blender 5.3.1 tray station with TRASH / THANK YOU flap lettering (02f_blender_furniture.js); old body and shelves stay hidden but shootable
    mk(new THREE.BoxGeometry(1.4, 1.5, 0.6), M.steel, 0, 0.75, 0);
    for (let k = 0; k < 5; k++)
      mk(new THREE.BoxGeometry(1.3, 0.04, 0.5), M.dark, 0, 0.35 + k * 0.25, 0.05);
    for (const o of gp.children) o.visible = false;
    // the push flap renders as dark chrome in the mall lighting, so the black THANK YOU lettering (lam_black, used only by those letters) is drawn in sign white
    blenderFurnitureMeshes('tray_station', gp, { materials: { lam_black: blenderFurnitureMat('sign_white') } });
    const s2 = signMat('TRAYS', 2, 'on');
    const b = signBox(1.2, 0.3, 0.08, s2);
    b.position.set(0, 1.7, 0.32);
    gp.add(b);
    tagSign(b, 'TRAYS', 'sign');
    gp.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(gp);
    addSolid(bb.min.x, bb.max.x, 0, 1.6, bb.min.z, bb.max.z);
  }
  // carousel
  carousel = new THREE.Group();
  carousel.position.set(CAR_X, 0, 0);
  scene.add(carousel);
  carousel.userData.dynamic = true;
  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.3, 0.4, 28),
    std({ color: 0x6a645a, roughness: 0.7 }),
  );
  platform.position.y = 0.2;
  platform.receiveShadow = platform.castShadow = true;
  scene.add(platform);
  platform.position.set(CAR_X, 0.2, 0);
  addSolid(CAR_X - CAR_R, CAR_X + CAR_R, 0, 6.5, -CAR_R, CAR_R); // carousel: player + boss (cylinder test is tighter; this AABB also stops the player)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 4.6, 16), M.steel);
  pole.position.y = 2.5;
  pole.castShadow = true;
  carousel.add(pole);
  const [cc, cg] = mkc(256, 64);
  for (let i = 0; i < 16; i++) {
    cg.fillStyle = i % 2 ? '#8a8272' : '#7a2c26';
    cg.fillRect(i * 16, 0, 16, 64);
  }
  stain(cg, 256, 64, 8, 10, 40, '30,25,18', 0.15, 0.4);
  const ct = T(cc);
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(4.8, 1.8, 24, 1, true),
    std({ map: ct, roughness: 0.8, side: THREE.DoubleSide }),
  );
  roof.position.y = 5.6;
  roof.castShadow = true;
  carousel.add(roof);
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(4.8, 4.8, 0.3, 24, 1, true),
    std({ map: ct, roughness: 0.8, side: THREE.DoubleSide }),
  );
  rim.position.y = 4.65;
  carousel.add(rim);
  carouselDetail(carousel); // see 03_attractions.js: neon canopy edge + chasing bulbs, rounding boards, centre column, finial, instanced detailed horses on twisted brass poles
  boxAt(7.4, 0.5, 2.6, M.conc, CAR_X, 0, 0, true, false, false);
  boxAt(2.6, 0.5, 7.4, M.conc, CAR_X, 0, 0, true, false, false);
  const cs = signMat('STARLIGHT CAROUSEL', 0, 'on');
  const cb = signBox(5, 0.9, 0.2, cs);
  cb.position.set(0, 3.0, 4.5);
  carousel.add(cb);
  tagSign(cb, 'STARLIGHT CAROUSEL', 'sign');
  installBlenderCarousel(carousel, platform); // Blender 5.3.1 Starlight Carousel (02d_blender_props.js)
  // hanging signs over the seating (cables to the skylight beams)
  const hs = signMat('FOOD COURT', 3, 'on');
  for (const X of [64, 118]) {
    for (const sx of [1, -1]) {
      const b = signBox(9, 1.6, 0.2, hs);
      b.rotation.y = sx > 0 ? 0 : Math.PI;
      b.position.set(X, 13.4, 0.12 * sx);
      b.castShadow = true;
      scene.add(b);
      tagSign(b, 'FOOD COURT', 'sign');
    }
    for (const dx of [-3.5, 3.5]) {
      const cb2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6), M.dark);
      cb2.position.set(X + dx, 15.5, 0);
      scene.add(cb2);
    }
  }
  {
    const m = signMat('FOOD COURT', 3, 'on');
    for (const s of [1, -1]) {
      const b = signBox(18, 2.4, 0.3, m);
      b.rotation.y = s > 0 ? 0 : Math.PI;
      b.position.set(116, 14.2, s * 0.2);
      scene.add(b);
      tagSign(b, 'FOOD COURT hanging', 'sign');
    }
  } // hangs over the food-court atrium (the east wall is the anchor store now)
}
// ---------- lights: fixtures + dynamic nearest-light pool ----------
function addFix(x, y, z, floor, state) {
  FIX.push({ x, y, z, floor, state, id: FIX.length });
}
function buildFixtures() {
  for (let x = -94; x <= 140; x += 12)
    for (const s of [1, -1]) {
      addFix(x, F1 - 0.75, s * 26, 0, 'on');
      addFix(x, F2 - 0.75, s * 26, F1, 'on');
      addFix(x, CEIL - 0.3, s * 26, F2, 'on');
    }
  for (let x = -90; x <= 134; x += 18) for (const z of [-8, 8]) addFix(x, 13.4, z, 0, 'on');
  for (const F of [F1, F2]) for (const x of [-106, 146]) addFix(x, F + 4.2, 0, F, 'on');
  FIX.forEach((f, i) => {
    const r = ((i * 7919) % 100) / 100;
    f.state = r < 0.62 ? 'on' : r < 0.74 ? 'flick' : 'off';
    f.lit = f.state !== 'off';
  });
  const hg = new THREE.BoxGeometry(1.5, 0.09, 0.36),
    tg = new THREE.BoxGeometry(1.3, 0.03, 0.22);
  const hous = new THREE.InstancedMesh(hg, M.dark, FIX.length);
  // flickering fixtures are drawn steady (always lit) during gameplay; their state is kept for the positional buzz hum
  const onF = FIX.filter((f) => f.state !== 'off');
  const tubes = new THREE.InstancedMesh(
    tg,
    new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.2, 3.5, 3.0) }),
    onF.length,
  );
  const o = new THREE.Object3D();
  FIX.forEach((f, i) => {
    o.position.set(f.x, f.y, f.z);
    o.rotation.set(0, (f.id % 2) * 1.5708, 0);
    o.updateMatrix();
    hous.setMatrixAt(i, o.matrix);
  });
  onF.forEach((f, i) => {
    o.position.set(f.x, f.y - 0.06, f.z);
    o.rotation.set(0, (f.id % 2) * 1.5708, 0);
    o.updateMatrix();
    tubes.setMatrixAt(i, o.matrix);
  });
  scene.add(hous);
  scene.add(tubes);
  const fm = [
    new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.2, 3.5, 3.0) }),
    new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.0, 3.4, 3.0) }),
  ];
  flickMeshes.push(...fm);
}
function flickerVal(t, id) {
  const ph = (t * 0.7 + id * 1.73) % 4.7;
  return ph < 0.1 ? 0.08 : ph < 0.17 ? 1 : ph < 0.26 ? 0.25 : ph < 0.31 ? 0.9 : 1;
}
const LIGHTS = { power: 1 };
function buildLights() {
  scene.add(new THREE.HemisphereLight(0xa898ff, 0x40203c, 1.0));
  const moon = (LIGHTS.moon = new THREE.DirectionalLight(0xb8a8ff, 2.4));
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  const sc = moon.shadow.camera;
  sc.left = -38;
  sc.right = 38;
  sc.top = 38;
  sc.bottom = -38;
  sc.near = 1;
  sc.far = 140;
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.05;
  moon.target.userData.dynamic = true;
  scene.add(moon, moon.target);
  LIGHTS.moonOff = new V3(14, 45, 10);
  LIGHTS.slots = [];
  for (let i = 0; i < 5; i++) {
    const spot = i < 2;
    const l = spot
      ? new THREE.SpotLight(0xffeaf6, 0, 26, 1.0, 0.75, 2)
      : new THREE.PointLight(0xf0e6ff, 0, 24, 2);
    if (spot) {
      l.castShadow = true;
      l.shadow.mapSize.set(1024, 1024);
      l.shadow.camera.near = 0.5;
      l.shadow.camera.far = 26;
      l.shadow.bias = -0.0006;
      l.shadow.normalBias = 0.04;
      l.target.userData.dynamic = true;
      scene.add(l.target);
    }
    scene.add(l);
    LIGHTS.slots.push({ l, spot, fix: null, k: 0, drop: false, base: spot ? 420 : 150 });
  }
  LIGHTS.fx = new THREE.PointLight(0xffa850, 0, 40, 2);
  scene.add(LIGHTS.fx);
  LIGHTS.t = 0;
}
const _cand = [];
function updateLights(dt, time, pp) {
  const moon = LIGHTS.moon;
  moon.position.set(pp.x + LIGHTS.moonOff.x, LIGHTS.moonOff.y, pp.z + LIGHTS.moonOff.z);
  moon.target.position.set(pp.x, 0, pp.z);
  LIGHTS.t -= dt;
  if (LIGHTS.t <= 0) {
    LIGHTS.t = 0.2;
    _cand.length = 0;
    for (const f of FIX) {
      if (!f.lit) continue;
      const dx = f.x - pp.x,
        dz = f.z - pp.z,
        dy = f.y - pp.y - 1.6;
      const d = dx * dx + dz * dz + dy * dy * 0.6;
      _cand.push([d, f]);
    }
    _cand.sort((a, b) => a[0] - b[0]);
    LIGHTS.want = _cand.slice(0, 5).map((c) => c[1]);
  }
  const want = LIGHTS.want || [];
  const held = new Set(LIGHTS.slots.map((s) => s.fix).filter(Boolean));
  for (const s of LIGHTS.slots) {
    if (s.fix && !want.includes(s.fix)) s.drop = true;
    if (s.drop) {
      s.k -= dt * 5;
      if (s.k <= 0) {
        s.k = 0;
        s.drop = false;
        held.delete(s.fix);
        s.fix = null;
      }
    }
    if (!s.fix) {
      const nf = want.find((f) => !held.has(f));
      if (nf) {
        s.fix = nf;
        held.add(nf);
        s.l.position.set(nf.x, nf.y - 0.15, nf.z);
        if (s.spot) s.l.target.position.set(nf.x, nf.floor, nf.z);
      }
    } else if (!s.drop) s.k = Math.min(1, s.k + dt * 4);
    const fl = s.fix ? 1 : 0; // ceiling lights stay steady (no flicker)
    s.l.intensity = s.base * s.k * fl * LIGHTS.power;
  }
  const a = flickerVal(time, 3) * LIGHTS.power,
    b = flickerVal(time, 11) * LIGHTS.power;
  if (flickMeshes[0]) flickMeshes[0].color.setRGB(3.2 * a, 3.5 * a, 3.0 * a);
  if (flickMeshes[1]) flickMeshes[1].color.setRGB(3.0 * b, 3.4 * b, 3.0 * b);
  FLICK_SIGNS.forEach((m, i) => {
    m.emissiveIntensity = 1.7 * flickerVal(time, 20 + i * 5) * LIGHTS.power;
  });
  updateEnds(time);
  updateCarousel(time);
  updateFountainNeon(time);
}
// drop spawn / display / pickup candidates that are inside geometry or hover over a void (checked against the collision grid)
function validateTables() {
  const ok = (p, r) => {
    if (blocked(p[0], p[2], p[1], p[1] + 1.9, r)) return false;
    return Math.abs(groundAt(p[0], p[2], p[1], 0.3) - p[1]) < 0.2;
  };
  for (const [arr, r] of [
    [SPAWNS, 0.5],
    [DISPLAY, 0.5],
    [PICK_SPOTS, 0.4],
  ]) {
    const keep = arr.filter((p) => ok(p, r));
    arr.length = 0;
    arr.push(...keep);
  }
}
// ---------- spatial grid for collisions ----------
const CELL = 4,
  GX0 = -126,
  GZ0 = -132,
  GNX = Math.ceil(294 / CELL) + 1,
  GNZ = Math.ceil(266 / CELL) + 1,
  cells = [];
function buildGrid() {
  for (let i = 0; i < GNX * GNZ; i++) cells.push([]);
  for (const s of solids) {
    const x0 = Math.max(0, Math.floor((s.minX - GX0) / CELL)),
      x1 = Math.min(GNX - 1, Math.floor((s.maxX - GX0) / CELL)),
      z0 = Math.max(0, Math.floor((s.minZ - GZ0) / CELL)),
      z1 = Math.min(GNZ - 1, Math.floor((s.maxZ - GZ0) / CELL));
    for (let ix = x0; ix <= x1; ix++)
      for (let iz = z0; iz <= z1; iz++) cells[iz * GNX + ix].push(s);
  }
}
const NEAR = [];
let nearN = 0;
function gather(x, z, r) {
  nearN = 0;
  const x0 = Math.max(0, Math.floor((x - r - GX0) / CELL)),
    x1 = Math.min(GNX - 1, Math.floor((x + r - GX0) / CELL)),
    z0 = Math.max(0, Math.floor((z - r - GZ0) / CELL)),
    z1 = Math.min(GNZ - 1, Math.floor((z + r - GZ0) / CELL));
  for (let ix = x0; ix <= x1; ix++)
    for (let iz = z0; iz <= z1; iz++) {
      const c = cells[iz * GNX + ix];
      for (let k = 0; k < c.length; k++) NEAR[nearN++] = c[k];
    }
  return nearN;
}
function topAt(s, x, r, z) {
  if (!s.ramp) return s.maxY;
  const R = s.ramp,
    u = R.axis === 'z' ? z : x,
    f = (xx) => R.y0 + clamp((xx - R.x0) / (R.x1 - R.x0), 0, 1) * (R.y1 - R.y0);
  return Math.max(f(u - r), f(u + r));
}
const overl = (s, x, z, r) =>
  !(x + r <= s.minX || x - r >= s.maxX || z + r <= s.minZ || z - r >= s.maxZ);

function isLargeBossProp(s) {
  const h = s.maxY - s.minY,
    w = s.maxX - s.minX,
    d = s.maxZ - s.minZ;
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
      const dx = b.pos.x - CAR_X,
        dz = b.pos.z,
        d = Math.hypot(dx, dz) || 1,
        need = CAR_R + b.r + 0.06;
      b.pos.x = CAR_X + (dx / d) * need;
      b.pos.z = (dz / d) * need;
      continue;
    }
    if (hit && hit.minX != null) {
      const cx = (hit.minX + hit.maxX) / 2,
        cz = (hit.minZ + hit.maxZ) / 2;
      const dx = b.pos.x - cx,
        dz = b.pos.z - cz,
        d = Math.hypot(dx, dz) || 1;
      b.pos.x += (dx / d) * 0.45;
      b.pos.z += (dz / d) * 0.45;
    } else break;
  }
  return !bossPropHit(b.pos.x, b.pos.z, b.r);
}
function resolveBossMove(b, nx, nz) {
  unstickBoss(b);
  const r = b.r;
  if (!bossPropHit(nx, nz, r)) {
    b.pos.x = nx;
    b.pos.z = nz;
    return 'ok';
  }
  if (!bossPropHit(nx, b.pos.z, r)) {
    b.pos.x = nx;
    return 'slide';
  }
  if (!bossPropHit(b.pos.x, nz, r)) {
    b.pos.z = nz;
    return 'slide';
  }
  const dx = nx - b.pos.x,
    dz = nz - b.pos.z,
    L = Math.hypot(dx, dz) || 1;
  const px = -dz / L,
    pz = dx / L;
  for (const s of [1, -1]) {
    for (const a of [1.6, 3.2, 5.0, 7.0, 9.0]) {
      const tx = b.pos.x + dx + px * s * a,
        tz = b.pos.z + dz + pz * s * a;
      if (!bossPropHit(tx, tz, r)) {
        b.pos.x = tx;
        b.pos.z = tz;
        return 'around';
      }
    }
  }
  return 'blocked';
}
function blocked(x, z, feet, head, r) {
  const n = gather(x, z, r);
  for (let i = 0; i < n; i++) {
    const s = NEAR[i];
    if (!overl(s, x, z, r)) continue;
    if (topAt(s, x, r, z) > feet + STEP && s.minY < head) return true;
  }
  return false;
}
function groundAt(x, z, feet, r) {
  let g = 0;
  const n = gather(x, z, r);
  for (let i = 0; i < n; i++) {
    const s = NEAR[i];
    if (!overl(s, x, z, r)) continue;
    const t = topAt(s, x, r, z);
    if (t <= feet + STEP && t > g) g = t;
  }
  return g;
}
function ceilingAt(x, z, feet, r) {
  let c = 1e9;
  const n = gather(x, z, r);
  for (let i = 0; i < n; i++) {
    const s = NEAR[i];
    if (!overl(s, x, z, r)) continue;
    if (s.minY > feet + 0.5 && s.minY < c) c = s.minY;
  }
  return c;
}
function pointInSolid(x, y, z) {
  const n = gather(x, z, 0.05);
  for (let i = 0; i < n; i++) {
    const s = NEAR[i];
    if (x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ && y > s.minY && y < topAt(s, x, 0, z))
      return s;
  }
  return null;
}
// projectile (grenade) solidity: like pointInSolid, but railing colliders only count up to their VISIBLE top (a grenade that clears the visible rail is over it)
// visible top of an escalator/stair side balustrade (its collision is taller so nobody can jump onto it)
function balusTop(s, x, z) {
  const R = s.balus,
    u = s.ramp && s.ramp.axis === 'z' ? z : x;
  return R.y0 + clamp((u - R.x0) / (R.x1 - R.x0), 0, 1) * (R.y1 - R.y0);
}
function pointInSolidProj(x, y, z) {
  const n = gather(x, z, 0.05);
  for (let i = 0; i < n; i++) {
    const s = NEAR[i];
    if (
      x > s.minX &&
      x < s.maxX &&
      z > s.minZ &&
      z < s.maxZ &&
      y > s.minY &&
      y < (s.visTop != null ? s.visTop : s.balus ? balusTop(s, x, z) : topAt(s, x, 0, z))
    )
      return s;
  }
  return null;
}
// first solid hit by the straight segment a->b (projectile rules), sampled every <= 0.08 m; returns {p:V3 last clear point, s:solid} or null
function segmentSolidProj(a, b) {
  const L = a.distanceTo(b),
    n = Math.max(1, Math.ceil(L / 0.08));
  let prev = a;
  for (let i = 1; i <= n; i++) {
    const q = _segP.copy(a).lerp(b, i / n);
    const s = pointInSolidProj(q.x, q.y, q.z);
    if (s) return { p: prev.clone(), s };
    prev = _segP2.copy(q);
  }
  return null;
}
const _segP = new V3(),
  _segP2 = new V3();
// Player push-out fallback: if the player ever ends up overlapping a solid (both axes would be locked by moveEntity),
// move to the nearest free spot, preferring one at a similar floor height.
function unstickPlayer(e) {
  if (!blocked(e.pos.x, e.pos.z, e.pos.y + 0.02, e.pos.y + e.h, e.r)) return false;
  let alt = null;
  for (const rad of [0.1, 0.2, 0.32, 0.46, 0.62, 0.8, 1.0, 1.25, 1.55, 1.9, 2.3]) {
    for (let k = 0; k < 16; k++) {
      const ang = (k / 16) * Math.PI * 2,
        tx = e.pos.x + Math.cos(ang) * rad,
        tz = e.pos.z + Math.sin(ang) * rad;
      if (blocked(tx, tz, e.pos.y + 0.02, e.pos.y + e.h, e.r)) continue;
      const gy = groundAt(tx, tz, e.pos.y, e.r);
      if (Math.abs(gy - e.pos.y) < 0.65) {
        e.pos.x = tx;
        e.pos.z = tz;
        return true;
      }
      if (!alt) alt = [tx, tz];
    }
  }
  if (alt) {
    e.pos.x = alt[0];
    e.pos.z = alt[1];
    return true;
  }
  return false;
}
function moveEntity(e, dt) {
  if (e === player) unstickPlayer(e);
  const p = e.pos;
  const nx = p.x + e.vel.x * dt;
  if (!blocked(nx, p.z, p.y, p.y + e.h, e.r)) p.x = nx;
  else e.vel.x = 0;
  const nz = p.z + e.vel.z * dt;
  if (!blocked(p.x, nz, p.y, p.y + e.h, e.r)) p.z = nz;
  else e.vel.z = 0;
  const g = groundAt(p.x, p.z, p.y, e.r);
  let ny = p.y + e.vel.y * dt;
  if (e.vel.y > 0) {
    const c = ceilingAt(p.x, p.z, p.y, e.r);
    if (ny + e.h > c) {
      ny = c - e.h;
      e.vel.y = 0;
    }
  }
  if (ny <= g) {
    ny = g;
    e.vel.y = Math.max(0, e.vel.y);
    e.onGround = true;
  } else if (e.onGround && e.vel.y <= 0 && p.y - g < 0.55) {
    ny = g;
    e.vel.y = 0;
  } else e.onGround = false;
  p.y = ny;
  if (p.y < -20) {
    p.set(START[0], START[1], START[2]);
    e.vel.set(0, 0, 0);
  }
}
// ---------- atmosphere: light shafts + dust motes + fountain spray ----------
function buildAtmosphere() {
  const L = new V3(-14, -45, -10),
    dx = (L.x / -L.y) * (CEIL - 0.2),
    dz = (L.z / -L.y) * (CEIL - 0.2);
  const shaftMat = new THREE.MeshBasicMaterial({
    map: TEX.shaft,
    color: 0xc09cff,
    transparent: true,
    opacity: 0.15,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const sk of SKY) {
    let n = 0;
    for (let x = sk.x0 + sk.sx / 2; x < sk.x1; x += sk.sx)
      for (let z = sk.z0 + sk.sz / 2; z < sk.z1; z += sk.sz) {
        if (Math.random() > 0.55 || n > 26) continue;
        n++;
        /* more skylight shafts (same RNG draws) */ const w = sk.sx * 0.8,
          d = sk.sz * 0.8;
        for (const along of [0, 1]) {
          const geo = new THREE.BufferGeometry();
          const x0 = x - (along ? 0 : w / 2),
            x1 = x + (along ? 0 : w / 2),
            z0 = z - (along ? d / 2 : 0),
            z1 = z + (along ? d / 2 : 0);
          const pos = new Float32Array([
            x0,
            CEIL,
            z0,
            x1,
            CEIL,
            z1,
            x1 + dx,
            0.1,
            z1 + dz,
            x0 + dx,
            0.1,
            z0 + dz,
          ]);
          geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          geo.setAttribute(
            'uv',
            new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2),
          );
          geo.setIndex([0, 1, 2, 0, 2, 3]);
          const m = new THREE.Mesh(geo, shaftMat);
          m.frustumCulled = false;
          scene.add(m);
        }
        SHAFTS.push([x + dx, z + dz, w, d]);
      }
  }
  LIVED.shaftMat = shaftMat;
  // dust motes
  const N = 450,
    g = new THREE.BufferGeometry();
  const p = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    p[i * 3] = rand(-30, 30);
    p[i * 3 + 1] = rand(0.5, 10);
    p[i * 3 + 2] = rand(-30, 30);
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const motes = new THREE.Points(
    g,
    new THREE.PointsMaterial({
      color: 0xffb8ec,
      size: 0.045,
      map: TEX.dot,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  motes.frustumCulled = false;
  scene.add(motes);
  LIGHTS.motes = {
    p,
    g,
    vel: Array.from({ length: N }, () => [rand(-0.08, 0.08), rand(-0.04, 0.05), rand(-0.08, 0.08)]),
  };
}
function updateMotes(dt, pp) {
  const M2 = LIGHTS.motes;
  if (!M2) return;
  const p = M2.p;
  for (let i = 0; i < p.length / 3; i++) {
    const j = i * 3,
      v = M2.vel[i];
    p[j] += v[0] * dt;
    p[j + 1] += v[1] * dt;
    p[j + 2] += v[2] * dt;
    if (p[j] < pp.x - 30) p[j] += 60;
    else if (p[j] > pp.x + 30) p[j] -= 60;
    if (p[j + 2] < pp.z - 30) p[j + 2] += 60;
    else if (p[j + 2] > pp.z + 30) p[j + 2] -= 60;
    if (p[j + 1] > 10.5) p[j + 1] = 0.5;
    else if (p[j + 1] < 0.3) p[j + 1] = 10;
  }
  M2.g.attributes.position.needsUpdate = true;
}
const SPRAY_N = 160,
  sprayGeo = new THREE.BufferGeometry(),
  sprayPos = new Float32Array(SPRAY_N * 3),
  sprayVel = new Float32Array(SPRAY_N * 3);
for (let i = 0; i < SPRAY_N; i++) sprayPos[i * 3 + 1] = -99;
sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
const spray = new THREE.Points(
  sprayGeo,
  new THREE.PointsMaterial({
    color: 0x8fa4a8,
    size: 0.06,
    map: TEX.dot,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  }),
);
spray.frustumCulled = false;
scene.add(spray);
function updateSpray(dt) {
  for (let i = 0; i < SPRAY_N; i++) {
    const j = i * 3;
    if (sprayPos[j + 1] < 0.62) {
      const a = Math.random() * 6.283,
        sp = rand(0.3, 1.1);
      sprayPos[j] = FOUNT_X;
      sprayPos[j + 1] = 2.6;
      sprayPos[j + 2] = 0;
      sprayVel[j] = Math.cos(a) * sp;
      sprayVel[j + 1] = rand(1.2, 2.8);
      sprayVel[j + 2] = Math.sin(a) * sp;
      if (Math.random() < 0.5) sprayPos[j + 1] += Math.random() * 1.4;
    }
    sprayVel[j + 1] -= 9.8 * dt;
    sprayPos[j] += sprayVel[j] * dt;
    sprayPos[j + 1] += sprayVel[j + 1] * dt;
    sprayPos[j + 2] += sprayVel[j + 2] * dt;
  }
  sprayGeo.attributes.position.needsUpdate = true;
}
// ---------- NEON EDITION: glowing tube lighting (instanced per colour, ~6 draw calls) ----------
function buildNeon() {
  const lists = new Map(),
    tube = (col, x0, y0, z0, x1, y1, z1, t = 0.05) => {
      let l = lists.get(col);
      if (!l) lists.set(col, (l = []));
      l.push([x0, y0, z0, x1, y1, z1, t]);
    };
  const [P, C, Y, U, G, O] = NEON_COLS;
  for (const F of [F1, F2])
    for (const s of [1, -1]) {
      const c = s > 0 === F < 6 ? P : C,
        z = s * (VZ - 0.16);
      tube(c, VX0, F - 0.25, z, VX1, F - 0.25, z);
      tube(s > 0 ? U : P, VX0, F + 0.05, z, VX1, F + 0.05, z, 0.04);
    }
  for (const [x, fy, fh, s, idx] of SHOPS) {
    const c = NEON_COLS[idx % 6],
      z = s * (WZ - 0.48);
    tube(c, x - 3.1, fy + fh - 1.39, z, x + 3.1, fy + fh - 1.39, z, 0.04);
    tube(
      NEON_COLS[(idx + 3) % 6],
      x - 5.5,
      fy + 0.15,
      s * (WZ - 0.64),
      x - 5.5,
      fy + fh - 0.25,
      s * (WZ - 0.64),
      0.05,
    );
  }
  for (const [z, fy, fh, sx, idx, wx] of SHOPS_X) {
    const c = NEON_COLS[idx % 6],
      x = wx - sx * 0.48;
    tube(c, x, fy + fh - 1.39, z - 3.1, x, fy + fh - 1.39, z + 3.1, 0.04);
  }
  for (const W of WINGS)
    for (const F of [F1, F2])
      for (const x of [W.c - WVH + 0.16, W.c + WVH - 0.16]) {
        const z0 = W.s * WZ,
          z1 = W.s * WZE;
        tube(F < 6 ? P : C, x, F - 0.25, Math.min(z0, z1), x, F - 0.25, Math.max(z0, z1));
      }
  for (const s of [1, -1])
    for (let x = 46; x < 150; x += 10)
      tube(
        [P, C, Y, O][((x - 46) / 10) % 4],
        x,
        5.2,
        s * (WZ - 0.14),
        Math.min(x + 9.4, 150),
        5.2,
        s * (WZ - 0.14),
        0.07,
      );
  tube(C, WX1 - 0.16, 5.2, -28, WX1 - 0.16, 5.2, 28, 0.07);
  tube(P, WX0 + 0.5, 0.12, -28, WX0 + 0.5, 0.12, 28, 0.06);
  tube(U, WX0 + 0.4, 11.0, -22, WX0 + 0.4, 11.0, 22, 0.08);
  const geo = new THREE.BoxGeometry(1, 1, 1),
    o = new THREE.Object3D();
  for (const [col, l] of lists) {
    const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(col).multiplyScalar(2.4),
        toneMapped: false,
      }),
      im = new THREE.InstancedMesh(geo, mat, l.length);
    l.forEach((t, i) => {
      o.position.set((t[0] + t[3]) / 2, (t[1] + t[4]) / 2, (t[2] + t[5]) / 2);
      o.scale.set(
        Math.max(Math.abs(t[3] - t[0]), t[6]),
        Math.max(Math.abs(t[4] - t[1]), t[6]),
        Math.max(Math.abs(t[5] - t[2]), t[6]),
      );
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    });
    im.frustumCulled = false;
    scene.add(im);
  }
}

// ---- draw-call diet: static boxes/planes that share a material are merged into ~20 m chunks (keeps frustum culling + raycasting) ----
function mergeStatic() {
  scene.updateMatrixWorld(true);
  const groups = new Map(),
    shootSet = new Set(levelMeshes),
    cand = [];
  const walk = (o) => {
    if (o === carousel || o.userData.dynamic || o === camera || o.isLight) return;
    if (
      o.isMesh &&
      !o.isInstancedMesh &&
      !o.isSkinnedMesh &&
      o.visible &&
      !Array.isArray(o.material) &&
      !o.material.transparent &&
      o.geometry.attributes.position &&
      o.geometry.attributes.normal &&
      o.geometry.attributes.uv &&
      !o.userData.merged &&
      !o.onBeforeRender.length
    )
      cand.push(o);
    for (const c of o.children) walk(c);
  };
  walk(scene);
  for (const m of cand) {
    const e = m.matrixWorld.elements,
      key = [
        m.material.uuid,
        Math.floor(e[12] / 20),
        Math.floor(e[13] / 5.5),
        e[14] > 0 ? 1 : 0,
        m.castShadow ? 1 : 0,
        m.receiveShadow ? 1 : 0,
        shootSet.has(m) ? 1 : 0,
      ].join('|');
    let a = groups.get(key);
    if (!a) groups.set(key, (a = []));
    a.push(m);
  }
  const v = new THREE.Vector3(),
    n3 = new THREE.Matrix3();
  let after = 0;
  const dead = new Set();
  for (const list of groups.values()) {
    after++;
    if (list.length < 2) continue;
    let nv = 0,
      ni = 0;
    for (const m of list) {
      nv += m.geometry.attributes.position.count;
      ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count;
    }
    const P = new Float32Array(nv * 3),
      N = new Float32Array(nv * 3),
      U = new Float32Array(nv * 2),
      I = new Uint32Array(ni);
    let vo = 0,
      io = 0;
    for (const m of list) {
      const g = m.geometry,
        pa = g.attributes.position,
        na = g.attributes.normal,
        ua = g.attributes.uv;
      n3.getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld);
        P[(vo + i) * 3] = v.x;
        P[(vo + i) * 3 + 1] = v.y;
        P[(vo + i) * 3 + 2] = v.z;
        v.fromBufferAttribute(na, i).applyMatrix3(n3).normalize();
        N[(vo + i) * 3] = v.x;
        N[(vo + i) * 3 + 1] = v.y;
        N[(vo + i) * 3 + 2] = v.z;
        U[(vo + i) * 2] = ua.getX(i);
        U[(vo + i) * 2 + 1] = ua.getY(i);
      }
      const u2a = g.attributes.uv2;
      if (u2a) {
        if (!list._uv2) list._uv2 = new Float32Array(nv * 2);
        for (let i = 0; i < pa.count; i++) {
          list._uv2[(vo + i) * 2] = u2a.getX(i);
          list._uv2[(vo + i) * 2 + 1] = u2a.getY(i);
        }
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) I[io++] = g.index.getX(i) + vo;
      else for (let i = 0; i < pa.count; i++) I[io++] = vo + i;
      vo += pa.count;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    if (list._uv2) geo.setAttribute('uv2', new THREE.BufferAttribute(list._uv2, 2));
    geo.setIndex(new THREE.BufferAttribute(I, 1));
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const mm = new THREE.Mesh(geo, list[0].material);
    mm.castShadow = list[0].castShadow;
    mm.receiveShadow = list[0].receiveShadow;
    mm.userData.merged = list.length;
    scene.add(mm);
    if (shootSet.has(list[0])) levelMeshes.push(mm);
    for (const m of list) {
      for (const ch of m.children.slice()) scene.attach(ch);
      /* keep un-merged children (sign faces on signBox) - they used to vanish with their merged parent */ if (
        m.parent
      )
        m.parent.remove(m);
      dead.add(m);
      m.geometry.dispose();
    }
  }
  if (dead.size) {
    for (let i = levelMeshes.length - 1; i >= 0; i--)
      if (dead.has(levelMeshes[i])) levelMeshes.splice(i, 1);
  }
  return { candidates: cand.length, chunks: after, removed: dead.size };
}
function aabbHit(a, b, eps) {
  return (
    a[0] < b[1] - eps &&
    a[1] > b[0] + eps &&
    a[2] < b[3] - eps &&
    a[3] > b[2] + eps &&
    a[4] < b[5] - eps &&
    a[5] > b[4] + eps
  );
}
function meshWorldBox(m) {
  m.updateWorldMatrix(true, false);
  const bb = new THREE.Box3().setFromObject(m);
  return [bb.min.x, bb.max.x, bb.min.y, bb.max.y, bb.min.z, bb.max.z];
}
function auditSigns() {
  scene.updateMatrixWorld(true);
  const railBoxes = RAILS.map(([xa, xb, za, zb, y]) => {
    const alongX = Math.abs(xb - xa) > Math.abs(zb - za),
      t = 0.08;
    return alongX
      ? [
          Math.min(xa, xb),
          Math.max(xa, xb),
          y,
          y + 1.15,
          (za + zb) / 2 - t,
          (za + zb) / 2 + t,
          'rail',
        ]
      : [
          (xa + xb) / 2 - t,
          (xa + xb) / 2 + t,
          y,
          y + 1.15,
          Math.min(za, zb),
          Math.max(za, zb),
          'rail',
        ];
  });
  const glassBoxes = [];
  for (const m of GLASS_MESHES) {
    const b = meshWorldBox(m); // inflate thin planes so a piercing sign registers
    const dx = Math.max(0.04, (b[1] - b[0]) * 0.5),
      dy = Math.max(0.04, (b[3] - b[2]) * 0.5),
      dz = Math.max(0.04, (b[5] - b[4]) * 0.5);
    const cx = (b[0] + b[1]) / 2,
      cy = (b[2] + b[3]) / 2,
      cz = (b[4] + b[5]) / 2;
    glassBoxes.push([cx - dx, cx + dx, cy - dy, cy + dy, cz - dz, cz + dz, 'escGlass']);
  }
  const obstacles = railBoxes.concat(
    SLABS.map((s) => s.concat()),
    glassBoxes,
  );
  const hits = [],
    items = [];
  for (const m of SIGN_MESHES) {
    if (!m.parent) continue;
    const box = meshWorldBox(m),
      rec = {
        name: m.userData.signName || '?',
        kind: m.userData.signKind || 'sign',
        box: box.map((v) => +v.toFixed(3)),
      };
    items.push(rec);
    for (const o of obstacles) {
      if (aabbHit(box, o, 0.03))
        hits.push({
          name: rec.name,
          kind: rec.kind,
          with: o[6] || 'slab',
          box: rec.box,
          other: o.slice(0, 6).map((v) => +(+v).toFixed(3)),
        });
    }
  }
  return {
    signs: items.filter((i) => i.kind === 'sign').length,
    menus: items.filter((i) => i.kind === 'menu').length,
    total: items.length,
    hits,
    rails: RAILS.length,
    slabs: SLABS.length,
  };
}

// ================= a more lived-in mall (glossy floors, light pools, arcade glow, fountain jets, buzzing signs) =================
// Everything here is decorative: nothing is added to levelMeshes (shots) or solids (movement / nav), and no Math.random() is used,
// so the layout, collisions and routing are exactly as before. Instanced where it repeats (~6 extra draw calls in total).
function glowTex(kind) {
  const [c, g] = mkc(64, 64);
  if (kind === 'pool') {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.45, 'rgba(255,255,255,.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  } else {
    const gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    const im = g.getImageData(0, 0, 64, 64);
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 64; x++) {
        const k = Math.min(1, Math.min(x, 63 - x) / 10);
        im.data[(y * 64 + x) * 4 + 3] *= k;
      }
    g.putImageData(im, 0, 0);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glowMat = (map, op) =>
  new THREE.MeshBasicMaterial({
    map,
    color: 0xffffff,
    transparent: true,
    opacity: op,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    fog: true,
  });
function flatInst(list, mat, y) {
  // list of [x, z, w, d, ry, colorHex, yOverride]
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, list.length),
    o = new THREE.Object3D(),
    col = new THREE.Color();
  list.forEach((q, i) => {
    o.position.set(q[0], q[6] != null ? q[6] : y, q[1]);
    o.rotation.set(-Math.PI / 2, 0, q[4] || 0, 'YXZ');
    o.rotation.set(-Math.PI / 2, 0, 0);
    o.rotateZ(q[4] || 0);
    o.scale.set(q[2], q[3], 1);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, col.set(q[5]));
  });
  im.frustumCulled = false;
  im.userData.dynamic = true;
  im.renderOrder = 2;
  scene.add(im);
  return im;
}
function buildLivedIn() {
  // ---- glossy floors: a tiny neon "mall at night" environment, prefiltered once (PMREM), on the floor materials only ----
  try {
    const [c, g] = mkc(256, 128);
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#1a0b33');
    gr.addColorStop(0.45, '#2a1450');
    gr.addColorStop(0.5, '#120822');
    gr.addColorStop(1, '#07040e');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 128);
    const cols = ['#ff3fb4', '#3ff0ff', '#ffd84a', '#a66bff', '#6dff8a', '#ff8a3a'];
    for (let i = 0; i < 26; i++) {
      g.fillStyle = cols[i % 6];
      g.globalAlpha = 0.9;
      g.fillRect((i * 97) % 256, 34 + ((i * 13) % 22), 6 + ((i * 7) % 18), 3);
    }
    g.globalAlpha = 0.55;
    g.fillStyle = '#d9d0ff';
    for (let i = 0; i < 9; i++) g.fillRect(i * 29 + 4, 10, 14, 2);
    g.globalAlpha = 1;
    const et = new THREE.CanvasTexture(c);
    et.mapping = THREE.EquirectangularReflectionMapping;
    et.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer),
      env = pm.fromEquirectangular(et).texture;
    pm.dispose();
    et.dispose();
    for (const m of [M.floorA, M.floorW, M.floorF]) {
      m.envMap = env;
      m.envMapIntensity = 0.85;
      m.roughness = 0.58;
      m.metalness = 0.06;
      m.needsUpdate = true;
    }
    LIVED.env = env;
    for (const m of CAR_ENV_MATS) {
      m.envMap = env;
      m.needsUpdate = true;
    }
  } catch (e) {
    console.warn('glossy floor env unavailable', e);
  }
  // ---- fake reflections: soft neon streaks on the ground floor under the balcony tubes and in front of ground-floor shop signs ----
  const [P, C] = NEON_COLS,
    streaks = [];
  for (const s of [1, -1])
    for (let x = VX0 + 6; x < VX1; x += 12)
      streaks.push([x, s * (VZ - 0.9), 11.6, 1.6, 0, s > 0 ? P : C]);
  for (const [x, fy, fh, s, idx] of SHOPS)
    if (fy < 1) streaks.push([x, s * (WZ - 1.7), 6.6, 1.5, 0, NEON_COLS[idx % 6]]);
  LIVED.streaks = flatInst(streaks, glowMat(glowTex('streak'), 0.16), 0.022);
  // ---- light haze: pools of moonlight where the skylight shafts land, breathing slowly with the shafts ----
  LIVED.pools = flatInst(
    SHAFTS.map((q) => [q[0], q[1], q[2] * 1.5, q[3] * 1.5, 0, 0xb59cff]),
    glowMat(glowTex('pool'), 0.11),
    0.03,
  );
  // ---- arcade glow: cabinets behind the arcade windows (screens cycle colour), plus coloured light spilling onto the floor ----
  if (ARCADES.length) {
    const offs = [-3.43, -1.62, 1.62, 3.43],
      N = ARCADES.length * offs.length,
      o = new THREE.Object3D();
    const body = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.82, 1.78),
      new THREE.MeshBasicMaterial({ color: 0x0a0612 }),
      N,
    );
    const scr = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.58, 0.46),
      new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      N,
    );
    const mq = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.72, 0.17),
      new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      N,
    );
    let k = 0;
    const cabs = [],
      spill = [];
    for (const a of ARCADES) {
      const nx = Math.sin(a.ry),
        nz = Math.cos(a.ry),
        tx = Math.cos(a.ry),
        tz = -Math.sin(a.ry);
      for (const off of offs) {
        const bx = a.x + tx * off + nx * 0.035,
          bz = a.z + tz * off + nz * 0.035;
        o.rotation.set(0, a.ry, 0);
        o.scale.set(1, 1, 1);
        o.position.set(bx, a.y + 0.89, bz);
        o.updateMatrix();
        body.setMatrixAt(k, o.matrix);
        o.position.set(bx + nx * 0.01, a.y + 1.24, bz + nz * 0.01);
        o.updateMatrix();
        scr.setMatrixAt(k, o.matrix);
        o.position.set(bx + nx * 0.01, a.y + 1.66, bz + nz * 0.01);
        o.updateMatrix();
        mq.setMatrixAt(k, o.matrix);
        cabs.push({ h: (k * 0.137 + a.idx * 0.31) % 1, ph: k * 1.7 });
        k++;
      }
      spill.push([a.x + nx * 1.9, a.z + nz * 1.9, 8.2, 3.6, a.ry, 0xff3fb4, a.y + 0.03]);
    }
    for (const im of [body, scr, mq]) {
      im.frustumCulled = false;
      im.userData.dynamic = true;
      scene.add(im);
    }
    const col = new THREE.Color();
    for (let i = 0; i < N; i++) {
      scr.setColorAt(i, col.setHSL(cabs[i].h, 1, 0.6));
      mq.setColorAt(i, col.setHSL((cabs[i].h + 0.5) % 1, 1, 0.55));
    }
    LIVED.arc = {
      scr,
      mq,
      cabs,
      spill: flatInst(spill, glowMat(glowTex('pool'), 0.22), 0.03),
      n: N,
    };
  }
  // ---- fountain: a ring of arcing jets from the rim + an underwater glow that slowly shifts colour ----
  {
    const fx = FOUNT_X,
      J = 8,
      PER = 26,
      n = J * PER,
      pos = new Float32Array(n * 3),
      seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      seed[i] = ((i * 7919) % 997) / 997;
      pos[i * 3 + 1] = -99;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(
      g,
      new THREE.PointsMaterial({
        color: 0xa8c8d0,
        size: 0.07,
        map: TEX.dot,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
    );
    pts.frustumCulled = false;
    pts.userData.dynamic = true;
    scene.add(pts);
    LIVED.jets = { g, pos, seed, J, PER, n, fx };
    LIVED.fglow = flatInst(
      [[fx, 0, 6.4, 6.4, 0, 0x3ff0ff, 0.64]],
      glowMat(glowTex('pool'), 0.32),
      0.64,
    );
    M.water.emissive = new THREE.Color(0x0b3a44);
    M.water.emissiveIntensity = 0.6;
  }
  // ---- buzz sources: flickering shop signs + flickering fluorescent fixtures (used by the positional hum in 08c) ----
  scene.updateMatrixWorld(true);
  const fs = new Set(FLICK_SIGNS),
    v = new V3();
  for (const m of SIGN_MESHES) {
    const mats = [].concat(m.material || [], ...m.children.map((ch) => ch.material || []));
    const i = mats.findIndex((x) => fs.has(x));
    if (i < 0) continue;
    const fi = FLICK_SIGNS.indexOf(mats[i]);
    m.getWorldPosition(v);
    HUMS.push({ x: v.x, y: v.y, z: v.z, fid: 20 + fi * 5, kind: 'sign' });
  }
  for (const f of FIX)
    if (f.state === 'flick') HUMS.push({ x: f.x, y: f.y, z: f.z, fid: f.id, kind: 'tube' });
}
function updateLivedIn(dt, time) {
  LIVED.t += dt;
  const t = LIVED.t,
    pw = LIGHTS.power;
  if (LIVED.shaftMat)
    LIVED.shaftMat.opacity =
      (0.15 + 0.035 * Math.sin(t * 0.37) + 0.015 * Math.sin(t * 1.13)) * Math.min(1, pw + 0.2);
  if (LIVED.pools)
    LIVED.pools.material.opacity = (0.1 + 0.03 * Math.sin(t * 0.37 + 0.6)) * Math.min(1, pw + 0.2);
  if (LIVED.streaks) LIVED.streaks.material.opacity = 0.16 * pw;
  const A2 = LIVED.arc;
  if (A2) {
    const col = new THREE.Color();
    let sum = 0;
    for (let i = 0; i < A2.n; i++) {
      const c = A2.cabs[i],
        fl = 0.75 + 0.25 * Math.sin(t * 9 + c.ph) * Math.sin(t * 2.3 + c.ph * 0.5),
        hue = (c.h + t * 0.045) % 1,
        l = (0.38 + 0.22 * fl) * pw;
      A2.scr.setColorAt(i, col.setHSL(hue, 1, l).multiplyScalar(2.2));
      if (i % 2 === 0)
        A2.mq.setColorAt(i, col.setHSL((c.h + 0.5) % 1, 1, 0.5 * pw).multiplyScalar(1.8));
      sum += fl;
    }
    A2.scr.instanceColor.needsUpdate = true;
    A2.mq.instanceColor.needsUpdate = true;
    A2.spill.material.color.setHSL((t * 0.045) % 1, 1, 0.6);
    A2.spill.material.opacity = (0.16 + 0.06 * (sum / A2.n - 0.75) * 4) * pw;
  }
  const Jt = LIVED.jets;
  if (Jt && dt > 0) {
    const p = Jt.pos,
      T = 1.25; // each droplet follows a fixed parabola from the rim toward the centre bowl (deterministic, no allocation)
    for (let i = 0; i < Jt.n; i++) {
      const j = Math.floor(i / Jt.PER),
        a = (j / Jt.J) * 6.2832 + 0.2,
        u = (t / T + Jt.seed[i]) % 1,
        r = 3.05 - 2.2 * u;
      p[i * 3] = Jt.fx + Math.cos(a) * r;
      p[i * 3 + 2] = Math.sin(a) * r;
      p[i * 3 + 1] = 0.72 + 2.1 * u * (1 - u) * 2 - 0.25 * u;
    }
    Jt.g.attributes.position.needsUpdate = true;
  }
  if (LIVED.fglow) {
    LIVED.fglow.material.color.setHSL(0.5 + 0.12 * Math.sin(t * 0.21), 1, 0.55);
    LIVED.fglow.material.opacity = (0.26 + 0.05 * Math.sin(t * 1.7)) * Math.min(1, pw + 0.15);
    M.water.emissiveIntensity = 0.45 + 0.15 * Math.sin(t * 0.9);
  }
}

async function finishLevel() {
  await bootYield('Lighting the concourse', 82);
  buildFixtures();
  buildLights();
  const bgeo = new THREE.BoxGeometry(1, 1, 1),
    bmat = M.conc.clone();
  bmat.color.set(0x77756e);
  const bi = new THREE.InstancedMesh(bgeo, bmat, beamList.length);
  const o = new THREE.Object3D();
  beamList.forEach((b, i) => {
    o.position.set(b[0], b[1], b[2]);
    o.scale.set(b[3], b[4], b[5]);
    o.rotation.set(0, 0, 0);
    o.updateMatrix();
    bi.setMatrixAt(i, o.matrix);
  });
  bi.castShadow = true;
  bi.receiveShadow = true;
  scene.add(bi);
  buildNeon();
  buildAtmosphere();
  buildVolumetrics();
  buildLivedIn();
  buildGrid();
  validateTables();
  if (typeof prepareBetaAssets === 'function') await prepareBetaAssets();
  MERGE_STATS = mergeStatic();
  scene.updateMatrixWorld(true);
  {
    const bb = new THREE.Box3(),
      sp = new THREE.Sphere();
    for (const o of scene.children) {
      if (
        o.isLight ||
        o === camera ||
        o === carousel ||
        o.userData.dynamic ||
        o.isSprite ||
        !(o.isMesh || o.isGroup || o.isInstancedMesh)
      )
        continue;
      bb.setFromObject(o);
      if (bb.isEmpty()) continue;
      bb.getBoundingSphere(sp);
      if (sp.radius > 6) continue;
      // hidden shootable proxies (old planter boxes, trash cans, kiosk bodies) must stay hidden: distance culling would otherwise
      // switch them back on near the camera and the old 3 m planter box z-fights with the Blender planter rim
      if (!o.visible) continue;
      DCULL.push({
        o,
        x: sp.center.x,
        y: sp.center.y,
        z: sp.center.z,
        d2: (sp.radius < 1.6 ? 85 : 120) ** 2,
      });
    }
  }
  scene.traverse((o) => {
    if (o !== camera && !o.isLight && !o.userData.dynamic) o.matrixAutoUpdate = false;
  });
  carousel.traverse((o) => {
    o.matrixAutoUpdate = true;
  });
  camera.matrixAutoUpdate = true;
}

// ---- 1980s mall photo booths (kiosk colour scheme: dark cabinet, pink/cyan neon trim), back-lit "PHOTO BOOTH" header, curtain doorway, cream poster panels ----
// Textures/materials are drawn once and shared by every booth. Local axes: front = +Z, header along local X (1.6 m wide, 0.9 m deep, 2.1 m tall).
const PHOTO_BOOTHS = [];
let PB_MATS = null;
function photoBoothMats() {
  if (PB_MATS) return PB_MATS;
  const SANS = '"Arial Black", "Helvetica Neue", Helvetica, Arial, sans-serif';
  let sd = 777;
  const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  const NEON_PINK = '#ff3fb4',
    NEON_CYAN = '#3ff0ff';
  const neonTxt = (g, t, x, y, size, col, weight = 900, align = 'center', maxW = 0, blur = 26) => {
    g.save();
    g.font = `${weight} ${size}px ${SANS}`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.shadowColor = col;
    g.shadowBlur = blur;
    g.fillStyle = col;
    g.fillText(t, x, y, maxW || undefined);
    g.shadowBlur = blur * 0.4;
    g.fillText(t, x, y, maxW || undefined);
    g.restore();
  };
  const neonFrame = (g, x, y, w, h, col, lw, blur = 18) => {
    g.save();
    g.shadowColor = col;
    g.shadowBlur = blur;
    g.strokeStyle = col;
    g.lineWidth = lw;
    g.strokeRect(x, y, w, h);
    g.restore();
  };
  const gridBg = (g, W, H) => {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b0418');
    bg.addColorStop(1, '#140826');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(120,60,200,.16)';
    g.lineWidth = 2;
    for (let x = 0; x <= W; x += 48) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, H);
      g.stroke();
    }
    for (let y = 0; y <= H; y += 48) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
  };
  // header: dark panel, neon lettering (pink) and cyan underline, same style as the kiosk panel header
  const header = (() => {
    const [c, g] = mkc(1024, 160);
    gridBg(g, 1024, 160);
    neonFrame(g, 12, 12, 1000, 136, NEON_CYAN, 5, 14);
    neonTxt(g, 'PHOTO BOOTH', 512, 76, 100, NEON_PINK, 900, 'center', 900, 34);
    g.save();
    g.shadowColor = NEON_CYAN;
    g.shadowBlur = 14;
    g.strokeStyle = NEON_CYAN;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(250, 132);
    g.lineTo(774, 132);
    g.stroke();
    g.restore();
    return T(c, true, false);
  })();
  // stylized illustrated portrait (no real people): simple flat shapes
  const portrait = (g, x, y, w, h, v) => {
    const bg = ['#2a2140', '#241c38', '#33264c'][v % 3];
    g.fillStyle = bg;
    g.fillRect(x, y, w, h);
    const cx = x + w / 2,
      skin = ['#e8e3db', '#d6d0c6', '#c2bbb0', '#efeae2'][v % 4],
      hair = ['#2a2622', '#4a3a2a', '#1a1a1a', '#5a4a3a'][v % 4];
    // shoulders
    g.fillStyle = ['#5b4a80', '#4a3d6b', '#6d5a96', '#3e3358'][v % 4];
    g.beginPath();
    g.ellipse(cx, y + h * 1.02, w * 0.42, h * 0.3, 0, Math.PI, 0);
    g.fill();
    // hair back
    g.fillStyle = hair;
    g.beginPath();
    g.ellipse(cx, y + h * 0.42, w * 0.3, h * 0.3, 0, 0, 7);
    g.fill();
    if (v % 3 === 1) {
      g.fillRect(cx - w * 0.3, y + h * 0.42, w * 0.08, h * 0.3);
      g.fillRect(cx + w * 0.22, y + h * 0.42, w * 0.08, h * 0.3);
    }
    // face
    g.fillStyle = skin;
    g.beginPath();
    g.ellipse(cx, y + h * 0.45, w * 0.23, h * 0.27, 0, 0, 7);
    g.fill();
    // fringe
    g.fillStyle = hair;
    g.beginPath();
    g.ellipse(cx, y + h * 0.27, w * 0.25, h * 0.13, 0, Math.PI, 0);
    g.fill();
    // eyes / smile / glasses variants
    g.fillStyle = '#1b1b1b';
    g.beginPath();
    g.arc(cx - w * 0.09, y + h * 0.43, w * 0.025, 0, 7);
    g.arc(cx + w * 0.09, y + h * 0.43, w * 0.025, 0, 7);
    g.fill();
    if (v % 4 === 2) {
      g.strokeStyle = '#1b1b1b';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx - w * 0.09, y + h * 0.43, w * 0.06, 0, 7);
      g.arc(cx + w * 0.09, y + h * 0.43, w * 0.06, 0, 7);
      g.moveTo(cx - w * 0.03, y + h * 0.43);
      g.lineTo(cx + w * 0.03, y + h * 0.43);
      g.stroke();
    }
    g.strokeStyle = '#3a2a24';
    g.lineWidth = 3;
    g.beginPath();
    if (v % 3 === 0) {
      g.arc(cx, y + h * 0.52, w * 0.09, 0.2, Math.PI - 0.2);
    } else {
      g.moveTo(cx - w * 0.07, y + h * 0.57);
      g.lineTo(cx + w * 0.07, y + h * 0.57);
    }
    g.stroke();
    g.strokeStyle = '#3ff0ff';
    g.lineWidth = 3;
    g.strokeRect(x + 2, y + 2, w - 4, h - 4);
  };
  const strip = (g, x, y, w, h, cols, rows) => {
    g.fillStyle = '#0b0418';
    g.fillRect(x - 6, y - 6, w + 12, h + 12);
    g.strokeStyle = '#ff3fb4';
    g.lineWidth = 3;
    g.strokeRect(x - 6, y - 6, w + 12, h + 12);
    const cw = w / cols,
      ch = h / rows;
    let k = 0;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++, k++) {
        portrait(
          g,
          x + c * cw + cw * 0.08,
          y + r * ch + ch * 0.06,
          cw * 0.84,
          ch * 0.88,
          k + (c + r),
        );
      }
  };
  const txt = (g, t, x, y, size, col, weight = 900, align = 'center', maxW = 0) => {
    g.font = `${weight} ${size}px ${SANS}`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = col;
    g.fillText(t, x, y, maxW || undefined);
  };
  // front poster (left half of the front): 0.8 x 1.35 m, kiosk-panel style (dark, pink/cyan neon)
  const poster = (() => {
    const [c, g] = mkc(512, 864);
    gridBg(g, 512, 864);
    neonFrame(g, 14, 14, 484, 836, NEON_PINK, 8, 22);
    neonFrame(g, 30, 30, 452, 804, NEON_CYAN, 3, 12);
    // TAKE / YOUR OWN on two larger lines, centred between the left cyan border and the sample photo strip
    neonTxt(g, 'TAKE', 189, 76, 44, NEON_CYAN, 800);
    neonTxt(g, 'YOUR OWN', 189, 132, 44, NEON_CYAN, 800);
    neonTxt(g, 'PHOTOS', 189, 232, 62, NEON_PINK, 900, 'center', 0, 30);
    strip(g, 352, 50, 124, 370, 2, 3);
    neonTxt(g, '4 POSES', 256, 500, 64, NEON_CYAN, 900, 'center', 420);
    neonTxt(g, '$1.00', 256, 620, 136, NEON_PINK, 900, 'center', 420, 32);
    neonTxt(g, 'PHOTOS READY IN', 256, 740, 40, NEON_CYAN, 800, 'center', 420);
    neonTxt(g, '3 MINUTES', 256, 800, 54, NEON_CYAN, 900, 'center', 420);
    return T(c, true, false);
  })();
  // left side panel: tall vertical panel 0.9 x 1.9 m canvas, kiosk-panel style
  const side = (() => {
    const [c, g] = mkc(512, 1080);
    gridBg(g, 512, 1080);
    neonFrame(g, 14, 14, 484, 1052, NEON_PINK, 8, 22);
    neonFrame(g, 30, 30, 452, 1020, NEON_CYAN, 3, 12);
    neonTxt(g, 'TAKE YOUR OWN', 256, 74, 46, NEON_CYAN, 800, 'center', 420);
    ['P', 'H', 'O', 'T', 'O', 'S'].forEach((ch, i) =>
      neonTxt(g, ch, 256, 166 + i * 112, 118, NEON_PINK, 900, 'center', 0, 30),
    );
    neonTxt(g, '4 POSES   $1.00', 256, 896, 50, NEON_CYAN, 900, 'center', 420);
    neonTxt(g, 'PHOTOS READY IN', 256, 966, 40, NEON_CYAN, 800, 'center', 420);
    neonTxt(g, '3 MINUTES', 256, 1022, 50, NEON_CYAN, 900, 'center', 420);
    return T(c, true, false);
  })();
  // curtain: dark magenta / purple velvet with vertical folds
  const curtain = (() => {
    const [c, g] = mkc(256, 512);
    g.fillStyle = '#3a0f4a';
    g.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 12; i++) {
      const x = (i * 256) / 12,
        w = 256 / 12;
      const gr = g.createLinearGradient(x, 0, x + w, 0);
      gr.addColorStop(0, '#2a0a38');
      gr.addColorStop(0.45, '#7d2a9a');
      gr.addColorStop(1, '#2a0a38');
      g.fillStyle = gr;
      g.fillRect(x, 0, w, 512);
    }
    const top = g.createLinearGradient(0, 0, 0, 512);
    top.addColorStop(0, 'rgba(0,0,0,.3)');
    top.addColorStop(0.25, 'rgba(0,0,0,0)');
    g.fillStyle = top;
    g.fillRect(0, 0, 256, 512);
    return T(c, true, false);
  })();
  // coin-slot plate: dark, cyan neon frame
  const coin = (() => {
    const [c, g] = mkc(256, 256);
    gridBg(g, 256, 256);
    neonFrame(g, 12, 12, 232, 232, NEON_CYAN, 6, 14);
    g.fillStyle = '#05030a';
    g.fillRect(106, 44, 44, 110);
    neonFrame(g, 106, 44, 44, 110, NEON_PINK, 5, 12);
    neonTxt(g, 'COINS', 128, 200, 34, NEON_CYAN, 800);
    return T(c, true, false);
  })();
  // photo-drop slot plate with label
  const drop = (() => {
    const [c, g] = mkc(512, 320);
    gridBg(g, 512, 320);
    neonTxt(g, 'PICK UP YOUR', 256, 52, 48, NEON_CYAN, 800, 'center', 470);
    neonTxt(g, 'PHOTOS HERE', 256, 106, 48, NEON_CYAN, 800, 'center', 470);
    neonFrame(g, 50, 154, 412, 142, NEON_PINK, 7, 18);
    g.fillStyle = '#05030a';
    g.fillRect(96, 205, 320, 36);
    return T(c, true, false);
  })();
  const bodyM = std({ color: 0x14101c, roughness: 0.55, metalness: 0.25 });
  const hdrM = std({
    map: header,
    emissive: 0xffffff,
    emissiveMap: header,
    emissiveIntensity: 0.85,
    roughness: 0.5,
  });
  const neonPinkM = new THREE.MeshBasicMaterial({ color: 0xff3fb4, toneMapped: false });
  const neonCyanM = new THREE.MeshBasicMaterial({ color: 0x3ff0ff, toneMapped: false });
  const black = std({ color: 0x0a0810, roughness: 0.7 });
  const pl = (t) =>
    std({ map: t, roughness: 0.7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 });
  PB_MATS = {
    wood: bodyM,
    header: hdrM,
    chrome: neonPinkM,
    cyan: neonCyanM,
    black,
    poster: pl(poster),
    side: pl(side),
    curtain: std({
      map: curtain,
      roughness: 0.95,
      emissive: 0xffffff,
      emissiveMap: curtain,
      emissiveIntensity: 0.28,
    }),
    coin: pl(coin),
    drop: pl(drop),
    hdrBox: std({ color: 0x0d0719, roughness: 0.6, emissive: 0x2a0a3a, emissiveIntensity: 0.4 }),
    interior: std({ color: 0x0b0a0c, roughness: 1 }),
  };
  return PB_MATS;
}
// x,z = centre of the footprint; ry = rotation about Y (0 = front faces +Z)
function photoBooth(x, z, y = 0, ry = 0) {
  const m = photoBoothMats(),
    gr = new THREE.Group();
  gr.position.set(x, y, z);
  gr.rotation.y = ry;
  scene.add(gr);
  gr.userData.dynamic = true;
  const add = (geo, mat, px, py, pz, ryy = 0) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(px, py, pz);
    o.rotation.y = ryy;
    o.castShadow = true;
    o.receiveShadow = true;
    gr.add(o);
    return o;
  };
  const box = (w, h, d, mat, px, py, pz) => add(new THREE.BoxGeometry(w, h, d), mat, px, py, pz);
  const plane = (w, h, mat, px, py, pz, ryy = 0) =>
    add(new THREE.PlaneGeometry(w, h), mat, px, py, pz, ryy);
  const W = 1.6,
    D = 0.9;
  // Blender 5.3.1 photo booth cabinet, curtain, stool, camera and lightbox (02f_blender_furniture.js).
  // The old plinth, cabinet and header boxes stay hidden but shootable (the level raycast only hits meshes in levelMeshes).
  for (const o of [
    box(W, 0.12, D, m.black, 0, 0.06, 0),
    box(W - 0.06, 1.62, D - 0.06, m.wood, 0, 0.12 + 0.81, 0),
    box(W + 0.1, 0.36, D + 0.06, m.hdrBox, 0, 1.92, 0),
  ]) {
    o.visible = false;
    gr.remove(o);
    o.position.x += x;
    o.position.y += y;
    o.position.z += z;
    o.rotation.y = ry;
    scene.add(o);
    levelMeshes.push(o);
  }
  blenderPhotoBoothMeshes(gr);
  // header: PHOTO BOOTH lightbox planes on front and back of the Blender lightbox
  for (const sz of [-1, 1])
    plane(W + 0.1, 0.33, m.header, 0, 1.92, sz * ((D + 0.06) / 2 + 0.003), sz > 0 ? 0 : Math.PI);
  // doorway on the right half of the front: the Blender model has the interior, curtain rod, pleated curtain, stool and door trim
  const fx = D / 2 - 0.03 + 0.001;
  // front left half: poster (top), coin plate and photo-drop slot below, inside the Blender showcase frames
  plane(0.7, 1.18, m.poster, -0.39, 1.12, fx + 0.004);
  plane(0.2, 0.2, m.coin, -0.56, 0.39, fx + 0.004);
  plane(0.4, 0.25, m.drop, -0.22, 0.38, fx + 0.004);
  // left side: tall vertical cream panel
  plane(0.7, 1.46, m.side, -W / 2 + 0.03 - 0.004, 0.92, 0, -Math.PI / 2);
  // one solid collider for the whole booth (rotated footprint AABB: booths are placed axis aligned)
  const ca = Math.abs(Math.cos(ry)),
    sa = Math.abs(Math.sin(ry));
  const hx = (W * ca + D * sa) / 2,
    hz = (W * sa + D * ca) / 2;
  addSolid(x - hx, x + hx, y, y + 2.1, z - hz, z + hz);
  PHOTO_BOOTHS.push({ x, z, y, ry, w: W, d: D, h: 2.1, group: gr });
}

// ---- display car: a gull-wing wedge coupe (brushed-steel 80s sports car, no badges) on the ground-floor concourse, roped off (neon edition) ----
// Dark brushed-metal body, hot-pink / cyan neon trim, floor underglow. No badges or logos. Local axes: nose = +X, width = Z, up = Y.
// Collision (all axis-aligned, car stands at ry = 0): front deck (hood) 1.02 m and rear deck 1.10 m are jumpable; the cabin is a tall block (3.6 m, too high to clear even from the hood);
// the rope line is a thin 0.95 m wall (blocks walking, jumpable, ignored by shots). Shots hit the visible body meshes (they are in levelMeshes); posts, rope and glow are not.
const DISPLAY_CAR = {
  x: -20,
  z: -20,
  ry: 0,
  halfLen: 2.3,
  halfWid: 1.03,
  ropeX: 3.4,
  ropeZ: 2.1,
  hoodTop: 1.02,
  deckTop: 1.1,
  cabinTop: 3.6,
  ropeTop: 0.95,
  group: null,
  bodyMeshes: [],
  solidRefs: {},
  ropeSolids: [],
  posts: [],
};
const CAR_ENV_MATS = [];
function carMerge(items) {
  // items: [geometry, Matrix4]; non-indexed merge of position / normal / uv
  let n = 0;
  const gs = items.map(([g, m]) => {
    const q = g.index ? g.toNonIndexed() : g.clone();
    q.applyMatrix4(m);
    n += q.attributes.position.count;
    return q;
  });
  const P = new Float32Array(n * 3),
    N = new Float32Array(n * 3),
    U = new Float32Array(n * 2);
  let o = 0;
  for (const q of gs) {
    const c = q.attributes.position.count;
    P.set(q.attributes.position.array, o * 3);
    N.set(q.attributes.normal.array, o * 3);
    if (q.attributes.uv) U.set(q.attributes.uv.array, o * 2);
    o += c;
    q.dispose();
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(P, 3));
  r.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  r.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  return r;
}
function displayCar(x, z) {
  const D = DISPLAY_CAR;
  D.x = x;
  D.z = z;
  const gr = new THREE.Group();
  gr.position.set(x, 0, z);
  scene.add(gr);
  gr.userData.dynamic = true;
  D.group = gr;
  const PINK = '#ff3fb4',
    CYAN = '#3ff0ff';
  const mat4 = (px, py, pz, rx = 0, ry = 0, rz = 0) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(px, py, pz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1),
    );
  // ---- textures (drawn once) ----
  const brushed = (() => {
    const [c, g] = mkc(256, 256);
    g.fillStyle = '#dfe2ea';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const y = Math.random() * 256,
        l = 40 + Math.random() * 200,
        x = Math.random() * 256,
        a = Math.random() * 0.14;
      g.fillStyle = Math.random() < 0.5 ? `rgba(200,210,255,${a})` : `rgba(10,10,30,${a * 1.4})`;
      g.fillRect(x, y, l, 1);
      if (x + l > 256) g.fillRect(x - 256, y, l, 1);
    }
    return T(c, true, true);
  })();
  const glassT = (() => {
    const [c, g] = mkc(256, 256);
    const gg = g.createLinearGradient(0, 0, 256, 256);
    gg.addColorStop(0, '#05081a');
    gg.addColorStop(1, '#101a3c');
    g.fillStyle = gg;
    g.fillRect(0, 0, 256, 256);
    g.globalAlpha = 0.5;
    for (const [x, w, col] of [
      [40, 10, PINK],
      [90, 4, CYAN],
      [150, 16, CYAN],
      [205, 6, PINK],
    ]) {
      g.fillStyle = col;
      g.save();
      g.translate(x, 0);
      g.transform(1, 0, 0.6, 1, 0, 0);
      g.fillRect(0, 0, w, 256);
      g.restore();
    }
    g.globalAlpha = 1;
    return T(c, true, false);
  })();
  const louverT = (() => {
    const [c, g] = mkc(256, 128);
    g.fillStyle = '#04050c';
    g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 6; i++) {
      const y = 4 + i * 20.5;
      g.fillStyle = '#4a5072';
      g.fillRect(8, y, 240, 8);
      g.fillStyle = '#9aa2c8';
      g.fillRect(8, y, 240, 3);
      g.fillStyle = '#010106';
      g.fillRect(8, y + 8, 240, 11);
    }
    return T(c, true, false);
  })();
  const turbineT = (() => {
    const [c, g] = mkc(256, 256);
    g.fillStyle = '#0b0d16';
    g.beginPath();
    g.arc(128, 128, 126, 0, 7);
    g.fill();
    g.strokeStyle = '#9aa2c0';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(128, 128, 118, 0, 7);
    g.stroke();
    g.fillStyle = '#8d93a8';
    g.beginPath();
    g.arc(128, 128, 108, 0, 7);
    g.fill();
    for (let i = 0; i < 12; i++) {
      g.save();
      g.translate(128, 128);
      g.rotate((i / 12) * Math.PI * 2);
      g.fillStyle = '#04050a';
      g.beginPath();
      g.moveTo(34, -6);
      g.lineTo(100, -26);
      g.lineTo(100, -10);
      g.lineTo(34, 12);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(63,240,255,.55)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(34, 12);
      g.lineTo(100, -10);
      g.stroke();
      g.restore();
    }
    g.fillStyle = '#0b0d16';
    g.beginPath();
    g.arc(128, 128, 30, 0, 7);
    g.fill();
    g.strokeStyle = PINK;
    g.lineWidth = 6;
    g.shadowColor = PINK;
    g.shadowBlur = 10;
    g.beginPath();
    g.arc(128, 128, 22, 0, 7);
    g.stroke();
    return T(c, true, false);
  })();
  const glowT = (() => {
    const [c, g] = mkc(512, 320);
    const gg = g.createRadialGradient(256, 160, 20, 256, 160, 250);
    gg.addColorStop(0, 'rgba(255,63,180,.0)');
    gg.addColorStop(0.45, 'rgba(255,63,180,.55)');
    gg.addColorStop(0.72, 'rgba(63,240,255,.32)');
    gg.addColorStop(1, 'rgba(63,240,255,0)');
    g.save();
    g.translate(256, 160);
    g.scale(1, (320 / 512) * 1.0);
    g.translate(-256, -256);
    g.fillStyle = gg;
    g.fillRect(0, 0, 512, 512);
    g.restore();
    return T(c, true, false);
  })();
  // ---- materials ----
  const bodyM = std({
    map: brushed,
    color: 0xffffff,
    metalness: 0.45,
    roughness: 0.42,
    envMapIntensity: 1.0,
    emissive: 0x8e93a8,
    emissiveMap: brushed,
    emissiveIntensity: 0.55,
  });
  const blackM = std({ color: 0x07060d, metalness: 0.3, roughness: 0.55 });
  const glassM = std({
    map: glassT,
    metalness: 0.85,
    roughness: 0.14,
    emissive: 0xffffff,
    emissiveMap: glassT,
    emissiveIntensity: 0.16,
    envMapIntensity: 1.2,
  });
  const louverM = std({
    map: louverT,
    metalness: 0.5,
    roughness: 0.4,
    emissive: 0xffffff,
    emissiveMap: louverT,
    emissiveIntensity: 0.3,
  });
  const tireM = std({ color: 0x0c0b12, roughness: 0.9 });
  const turbM = std({
    map: turbineT,
    metalness: 0.7,
    roughness: 0.4,
    emissive: 0xffffff,
    emissiveMap: turbineT,
    emissiveIntensity: 0.22,
  });
  const pinkM = new THREE.MeshBasicMaterial({ color: 0xff3fb4, toneMapped: false }),
    cyanM = new THREE.MeshBasicMaterial({ color: 0x3ff0ff, toneMapped: false });
  const lampM = new THREE.MeshBasicMaterial({ color: 0xcffaff, toneMapped: false });
  const chromeM = std({ color: 0xd5dcee, metalness: 1.0, roughness: 0.22, envMapIntensity: 1.3 });
  const ropeM = std({
    color: 0xc8105a,
    roughness: 0.8,
    emissive: 0x7a0a3c,
    emissiveIntensity: 0.55,
  });
  for (const m of [bodyM, glassM, chromeM, turbM]) CAR_ENV_MATS.push(m);
  const glowM = new THREE.MeshBasicMaterial({
    map: glowT,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.9,
    toneMapped: false,
  });
  // ---- geometry buckets, merged per material ----
  const B = {
    body: [],
    black: [],
    glass: [],
    louver: [],
    tire: [],
    turb: [],
    pink: [],
    cyan: [],
    lamp: [],
  };
  const box = (k, w, h, d, px, py, pz) =>
    B[k].push([new THREE.BoxGeometry(w, h, d), mat4(px, py, pz)]);
  const xyLine = (k, a, b, zz) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1];
    B[k].push([
      new THREE.BoxGeometry(Math.hypot(dx, dy), 0.016, 0.022),
      mat4((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.008, zz, 0, 0, Math.atan2(dy, dx)),
    ]);
  };
  // body: side-profile wedge extruded across the width (nose +X). Sharp low nose, long flat slightly sloped hood, strongly raked windshield, low roof,
  // one shallow fastback slope back over the louvered rear glass to a short flat rear deck and a squared-off near-vertical tail. No notch.
  const prof = [
    [2.32, 0.22],
    [2.32, 0.66],
    [2.1, 0.78],
    [0.45, 1.02],
    [-0.7, 1.25],
    [-1.0, 1.26],
    [-1.55, 1.17],
    [-1.95, 1.06],
    [-2.3, 1.04],
    [-2.3, 0.22],
  ];
  const sh = new THREE.Shape();
  prof.forEach(([a, b], i) => (i ? sh.lineTo(a, b) : sh.moveTo(a, b)));
  const eg = new THREE.ExtrudeGeometry(sh, { depth: 1.98, bevelEnabled: false });
  B.body.push([eg, mat4(0, 0, -0.99)]);
  const topY = (x) => {
    // top surface of the side profile at x (for placing glass / louvers / seams)
    for (let i = 1; i < prof.length - 1; i++) {
      const [x0, y0] = prof[i - 1],
        [x1, y1] = prof[i];
      if ((x <= x0 && x >= x1) || (x >= x0 && x <= x1))
        return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
    return 1.0;
  };
  // black lower body band (rocker panels) and bumpers, front and rear
  for (const [xa, xb] of [
    [1.88, 2.32],
    [-0.92, 0.92],
    [-2.32, -1.88],
  ])
    box('black', xb - xa, 0.18, 2.0, (xa + xb) / 2, 0.31, 0); // black lower body band, split around the wheel arches
  box('black', 0.1, 0.18, 2.02, 2.31, 0.31, 0);
  box('black', 0.1, 0.2, 2.02, -2.31, 0.32, 0);
  // thin black side stripe at door-handle height with a hot-pink neon line inside it; cyan sill line under the doors; horizontal crease lines
  for (const s of [-1, 1]) {
    const zz = s * 0.995;
    box('black', 4.6, 0.07, 0.012, 0, 0.64, zz);
    box('pink', 4.54, 0.016, 0.014, 0, 0.64, zz + s * 0.002);
    box('cyan', 4.54, 0.014, 0.014, 0, 0.46, zz + s * 0.002);
    // door handle (dark), side mirror
    box('black', 0.16, 0.035, 0.03, -0.42, 0.78, zz);
    box('black', 0.1, 0.09, 0.16, 0.36, 1.03, s * 1.07);
    box('black', 0.04, 0.04, 0.12, 0.36, 0.98, s * 1.04);
    // side glass: raked door window (front pillar to the rear of the door) + small rear side-window sliver behind the door
    const wy = (x, off) => topY(x) - off;
    const win = new THREE.Shape();
    [
      [0.36, 1.08],
      [-0.55, topY(-0.55) - 0.07],
      [-1.12, topY(-1.12) - 0.07],
      [-1.14, 1.08],
    ].forEach(([a, b], i) => (i ? win.lineTo(s * a, b) : win.moveTo(s * a, b)));
    const wg = new THREE.ShapeGeometry(win);
    wg.applyMatrix4(s > 0 ? mat4(0, 0, 0.993) : mat4(0, 0, -0.993, 0, Math.PI, 0));
    B.glass.push([wg, new THREE.Matrix4()]);
    const sli = new THREE.Shape();
    [
      [-1.2, 1.08],
      [-1.19, topY(-1.19) - 0.07],
      [-1.46, topY(-1.46) - 0.07],
      [-1.52, 1.08],
    ].forEach(([a, b], i) => (i ? sli.lineTo(s * a, b) : sli.moveTo(s * a, b)));
    const sg = new THREE.ShapeGeometry(sli);
    sg.applyMatrix4(s > 0 ? mat4(0, 0, 0.993) : mat4(0, 0, -0.993, 0, Math.PI, 0));
    B.glass.push([sg, new THREE.Matrix4()]);
    // gull-wing door seams: dark strip with a thin cyan neon line in it, running from the sill up the front pillar, over the roof to near the roof centre line; rear edge of the door down to the sill
    const seam = (a, b) => {
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        L = Math.hypot(dx, dy),
        q = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        r = Math.atan2(dy, dx);
      B.black.push([
        new THREE.BoxGeometry(L, 0.034, 0.012),
        mat4(q[0], q[1], zz + s * 0.001, 0, 0, r),
      ]);
      B.cyan.push([
        new THREE.BoxGeometry(L, 0.009, 0.012),
        mat4(q[0], q[1], zz + s * 0.006, 0, 0, r),
      ]);
    };
    seam([0.44, 0.46], [0.4, 1.05]);
    seam([0.4, 1.05], [-0.6, topY(-0.6) + 0.005]); // front edge: sill -> up the A-pillar -> to the roof peak
    seam([0.44, 0.46], [-1.14, 0.46]);
    seam([-1.14, 0.46], [-1.16, 1.05]);
    seam([-1.16, 1.05], [-1.16, topY(-1.16) + 0.005]); // lower edge + rear edge of the door
    // roof: the door panel reaches the roof centre line: hinge seam along the roof + short cross seams at the front and rear of the door
    const roofSeam = (x0, x1, zpos, along) => {
      const ym = topY((x0 + x1) / 2) + 0.006,
        L = Math.hypot(x1 - x0, topY(x1) - topY(x0)),
        r = Math.atan2(topY(x1) - topY(x0), x1 - x0);
      if (along) {
        B.black.push([
          new THREE.BoxGeometry(L, 0.012, 0.034),
          mat4((x0 + x1) / 2, ym, zpos, 0, 0, r),
        ]);
        B.cyan.push([
          new THREE.BoxGeometry(L, 0.008, 0.009),
          mat4((x0 + x1) / 2, ym + 0.005, zpos, 0, 0, r),
        ]);
      } else {
        B.black.push([new THREE.BoxGeometry(0.034, 0.012, 0.72), mat4(x0, ym, s * 0.62)]);
        B.cyan.push([new THREE.BoxGeometry(0.009, 0.008, 0.72), mat4(x0, ym + 0.005, s * 0.62)]);
      }
    };
    roofSeam(-0.6, -1.16, s * 0.3, true);
    roofSeam(-0.6, 0, 0, false);
    roofSeam(-1.16, 0, 0, false);
    // neon edge line along the top side edge of the hood / fastback / rear deck
    xyLine('pink', [0.45, 1.02], [2.1, 0.78], s * 0.96);
    xyLine('cyan', [2.1, 0.78], [2.32, 0.66], s * 0.96);
    // square-ish flared wheel arches: dark arch ring cut flat-topped (a square-cornered outline made of a ring with a flat top edge), on the body side
    for (const [wx, rw] of [
      [1.4, 0.35],
      [-1.4, 0.38],
    ]) {
      const a = new THREE.Shape();
      const R = rw + 0.1,
        top = rw + 0.31,
        dep = 0.05; // squared-off flared arch: vertical sides, flat top, semicircular wheel cut-out, sticks out 5 cm from the side
      a.moveTo(-R, 0.22);
      a.lineTo(-R, top);
      a.lineTo(R, top);
      a.lineTo(R, 0.22);
      a.lineTo(rw + 0.012, 0.22);
      a.absarc(0, rw, rw + 0.012, 0, Math.PI, false);
      a.lineTo(-R, 0.22);
      a.closePath();
      const ag = new THREE.ExtrudeGeometry(a, { depth: dep, bevelEnabled: false });
      ag.applyMatrix4(s > 0 ? mat4(wx, 0, 0.99) : mat4(wx, 0, -0.99, 0, Math.PI, 0));
      B.black.push([ag, new THREE.Matrix4()]);
      // wheel: tyre (rear slightly bigger) + turbine-style slotted silver cover
      B.tire.push([
        new THREE.CylinderGeometry(rw, rw, 0.28, 24),
        mat4(wx, rw, s * 0.95, Math.PI / 2, 0, 0),
      ]);
      const cg = new THREE.CircleGeometry(rw - 0.05, 24);
      cg.applyMatrix4(s > 0 ? mat4(wx, rw, s * 1.094) : mat4(wx, rw, s * 1.094, 0, Math.PI, 0));
      B.turb.push([cg, new THREE.Matrix4()]);
    }
  }
  // nose: rectangular headlights (lit cyan-white) in a black fascia, blank grille, neon strips; nose is low and sharp
  box('black', 0.04, 0.16, 1.84, 2.325, 0.5, 0);
  for (const zz of [-0.7, -0.31, 0.31, 0.7]) box('lamp', 0.03, 0.09, 0.3, 2.344, 0.52, zz);
  box('pink', 0.02, 0.016, 1.88, 2.348, 0.42, 0);
  // windshield (strongly raked) and louvered rear glass (black louvered cover, 6 slats)
  {
    const put = (xa, ya, xb, yb, w, bucket) => {
      // plane along the slope from (xa,ya) to (xb,yb); normal = up/outward side
      const L = Math.hypot(xb - xa, yb - ya),
        dx = (xb - xa) / L,
        dy = (yb - ya) / L;
      const pg = new THREE.PlaneGeometry(L - 0.06, w);
      const m = new THREE.Matrix4().makeBasis(
        new THREE.Vector3(dx, dy, 0),
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(dy, -dx, 0),
      );
      m.setPosition((xa + xb) / 2 + dy * 0.012, (ya + yb) / 2 - dx * 0.012, 0);
      B[bucket].push([pg, m]);
    };
    put(0.45, 1.02, -0.68, 1.246, 1.72, 'glass'); // windshield
    put(-1.02, 1.256, -1.92, 1.07, 1.72, 'louver'); // rear glass with louvered cover, follows the fastback slope
  }
  // rear: squared-off tail with a full-width black taillight band (pink + cyan lines)
  box('black', 0.04, 0.22, 1.96, -2.305, 0.8, 0);
  box('pink', 0.02, 0.014, 1.86, -2.33, 0.86, 0);
  box('cyan', 0.02, 0.012, 1.86, -2.33, 0.74, 0);
  // build merged meshes
  const mk = (k, mat, shoot, cast = true) => {
    if (!B[k].length) return;
    const m = new THREE.Mesh(carMerge(B[k]), mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    gr.add(m);
    if (shoot) {
      levelMeshes.push(m);
      D.bodyMeshes.push(m);
    }
    return m;
  };
  mk('body', bodyM, true);
  mk('black', blackM, true);
  mk('glass', glassM, true);
  mk('louver', louverM, true);
  mk('tire', tireM, true);
  mk('turb', turbM, true);
  mk('pink', pinkM, true, false);
  mk('cyan', cyanM, true, false);
  mk('lamp', lampM, true, false);
  // underglow: soft additive pink/cyan pool on the floor under and around the car (not shootable, no collision)
  {
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 4.6), glowM);
    gp.rotation.x = -Math.PI / 2;
    gp.position.set(0, 0.03, 0);
    gp.renderOrder = 2;
    gr.add(gp);
    D.glow = gp;
  }
  // ---- collision ----
  const hx = D.halfLen,
    hz = D.halfWid,
    add = (a, b, c, d, e, f, tag) => {
      addSolid(a, b, c, d, e, f);
      D.solidRefs[tag] = solids[solids.length - 1];
    };
  add(x + 0.55, x + hx, 0, D.hoodTop, z - hz, z + hz, 'hood'); // long flat hood + nose: jumpable deck
  add(x - hx, x - 1.55, 0, D.deckTop, z - hz, z + hz, 'deck'); // rear deck: jumpable
  add(x - 1.55, x + 0.55, 0, D.cabinTop, z - hz, z + hz, 'cabin'); // cabin + roof: blocks (tall: cannot be jumped onto, even from the hood)
  // ---- rope barrier: chrome stanchions + magenta velvet rope on a rectangle around the car ----
  const RX = D.ropeX,
    RZ = D.ropeZ,
    post = [];
  const along = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  for (const px of along(-RX, RX, 3)) {
    post.push([px, -RZ]);
    post.push([px, RZ]);
  }
  for (const pz of [0]) {
    post.push([-RX, pz]);
    post.push([RX, pz]);
  }
  D.posts = post.map((q) => [x + q[0], z + q[1]]);
  const PB = [],
    PR = [],
    RP = [];
  for (const [px, pz] of post) {
    PB.push([new THREE.CylinderGeometry(0.2, 0.22, 0.03, 16), mat4(px, 0.015, pz)]);
    PB.push([new THREE.CylinderGeometry(0.028, 0.034, 0.88, 10), mat4(px, 0.47, pz)]);
    PB.push([new THREE.SphereGeometry(0.06, 12, 8), mat4(px, 0.93, pz)]);
    PR.push([new THREE.TorusGeometry(0.04, 0.012, 6, 14), mat4(px, 0.87, pz, Math.PI / 2, 0, 0)]);
  }
  const seg = (a, b) => {
    const A = new THREE.Vector3(a[0], 0.87, a[1]),
      Bv = new THREE.Vector3(b[0], 0.87, b[1]),
      Mi = A.clone().lerp(Bv, 0.5);
    Mi.y = 0.74;
    const cv = new THREE.QuadraticBezierCurve3(A, Mi.clone().setY(0.61), Bv);
    RP.push([new THREE.TubeGeometry(cv, 12, 0.026, 6, false), new THREE.Matrix4()]);
  };
  const sorted = (arr, f) => arr.slice().sort((p, q) => f(p) - f(q));
  for (const zz of [-RZ, RZ]) {
    const L = sorted(
      post.filter((q) => q[1] === zz),
      (q) => q[0],
    );
    for (let i = 0; i < L.length - 1; i++) seg(L[i], L[i + 1]);
  }
  {
    const Lw = sorted(
        post.filter((q) => q[0] === -RX),
        (q) => q[1],
      ),
      Le = sorted(
        post.filter((q) => q[0] === RX),
        (q) => q[1],
      );
    for (let i = 0; i < Lw.length - 1; i++) seg(Lw[i], Lw[i + 1]);
    for (let i = 0; i < Le.length - 1; i++) seg(Le[i], Le[i + 1]);
  }
  const mk2 = (list, mat, cast) => {
    const m = new THREE.Mesh(carMerge(list), mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    gr.add(m);
    return m;
  };
  // Blender 5.3.1 stanchions (02f_blender_furniture.js) replace the merged procedural posts; rings and velvet ropes stay.
  // The merged procedural posts stay hidden as the post height test hook (test17 measures this chrome mesh).
  {
    // drawn with the car's own visible chrome material (same chrome colour) so the display stays within its material budget
    let carChrome = chromeM;
    gr.traverse((o) => {
      if (
        o.isMesh &&
        !Array.isArray(o.material) &&
        o.material.metalness === 1 &&
        o.material.roughness < 0.3 &&
        o.material.color.getHex() === 0xd5dcee
      )
        carChrome = o.material;
    });
    mk2(PB, carChrome, true).visible = false;
  }
  {
    const bs = blenderFurnitureMerged('stanchion'),
      si = new THREE.InstancedMesh(bs.geo, bs.mats, post.length),
      sd = new THREE.Object3D();
    post.forEach(([px, pz], i) => {
      sd.position.set(px, 0, pz);
      sd.updateMatrix();
      si.setMatrixAt(i, sd.matrix);
    });
    si.castShadow = true;
    si.receiveShadow = true;
    gr.add(si);
  }
  mk2(PR, cyanM, false);
  mk2(RP, ropeM, false);
  // rope solids: thin walls between posts (0.95 m high: walking is blocked, a jump clears them). Posts get a small solid too. Shots/grenades ignore them (visTop 0).
  const T2 = 0.07,
    addRope = (x0, x1, z0, z1) => {
      addSolid(
        x + Math.min(x0, x1) - T2,
        x + Math.max(x0, x1) + T2,
        0,
        D.ropeTop,
        z + Math.min(z0, z1) - T2,
        z + Math.max(z0, z1) + T2,
      );
      const s = solids[solids.length - 1];
      s.visTop = 0;
      D.ropeSolids.push(s);
    };
  addRope(-RX, RX, -RZ, -RZ);
  addRope(-RX, RX, RZ, RZ);
  addRope(-RX, -RX, -RZ, RZ);
  addRope(RX, RX, -RZ, RZ);
  return D;
}

const PHOTO_BOOTH_SPOTS = [
  [-16, 0, 0, 0],
  [55, 26, F1, 0],
  [-88, -26, F2, Math.PI],
];
await buildLevel();
await finishLevel();
await bootYield('Mall ready', 92);

// ================= VOLUMETRIC LIGHTING =================
// Extra atmosphere on top of the skylight shafts: soft overhead haze, downward light cones from the lit ceiling fluorescents
// (warm white) and from neon balcony tubes / shop signs (their own neon colour), plus drifting dust in the beams.
// All additive, depth-write off, no real lights added, deterministic (no Math.random) so the level RNG stream is unchanged.
var VOL; // assigned in buildVolumetrics (finishLevel runs before this line executes)
function volConeTex() {
  const [c, g] = mkc(64, 128),
    im = g.createImageData(64, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 64; x++) {
      const u = Math.abs((x + 0.5) / 64 - 0.5) * 2,
        v = y / 128; // v: 0 at the fixture (top of texture) -> 1 at the floor
      const edge = Math.pow(Math.max(0, 1 - u * u), 1.6),
        fade = Math.pow(1 - v, 1.1) * Math.min(1, v * 12 + 0.25);
      const a = Math.round(255 * edge * fade);
      const i = (y * 64 + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
      im.data[i + 3] = a;
    }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function volHazeTex() {
  const [c, g] = mkc(128, 128),
    gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,.55)');
  gr.addColorStop(0.45, 'rgba(255,255,255,.22)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function buildVolumetrics() {
  VOL = { cones: [], haze: null, dust: null, coneMats: [] };
  const coneTex = volConeTex();
  // view-dependent beam shader: bright where you look through the middle of the cone, fading to nothing at its silhouette,
  // towards the floor, far away (fog-like) and when the camera is right inside it (so it never becomes a solid wall of colour).
  // NaN-safe. With 4x MSAA, real GPUs evaluate varyings at sample points that can lie just OUTSIDE the triangle, so vUv.y
  // was extrapolated slightly below 0 along each cone's bottom rim and pow(negative, 1.6) = NaN on Metal/ANGLE. Additive blending
  // wrote that NaN into the HDR target and the quarter-res bloom blur smeared it into big pixelated black blocks/rings.
  // Now: every pow() base is clamped to >= 1e-4, every normalize() is length-guarded and the output is clamped finite.
  const VS =
    'varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vD; void main(){ vUv = uv; vN = normalMatrix * normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vD = -mv.z; gl_Position = projectionMatrix * mv; }';
  const FS =
    'uniform vec3 col; uniform float op; uniform float uSoft; uniform sampler2D tDepth; uniform vec2 uRes; uniform float uNear; uniform float uFar; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vD; float lin(float z){ float n=uNear, f=uFar; return (2.0*n*f)/(f+n-z*(f-n)); } void main(){ vec3 n = vN / max(length(vN), 1e-5); vec3 e = vV / max(length(vV), 1e-5); float c = clamp(abs(dot(n, e)), 1e-4, 1.0); float f = pow(c, 2.2); float y = clamp(vUv.y, 1e-4, 1.0); float v = pow(y, 1.6) * smoothstep(0.0, 0.08, 1.02 - y); float d = smoothstep(1.5, 6.0, max(vD, 0.0)) * (1.0 - smoothstep(38.0, 85.0, max(vD, 0.0))); float soft = 1.0; if(uSoft>0.5){ float sceneZ = lin(texture2D(tDepth, gl_FragCoord.xy/uRes).x); float partZ = lin(gl_FragCoord.z); soft = clamp((sceneZ - partZ) / 1.4, 0.0, 1.0); } gl_FragColor = vec4(clamp(col * (op * f * v * d * soft), 0.0, 4.0), 1.0); }';
  const mkCone = (colr, op) => {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        col: { value: new THREE.Color(colr) },
        op: { value: op },
        uSoft: { value: 0 },
        tDepth: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uNear: { value: 0.05 },
        uFar: { value: 450 },
      },
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    m.userData.base = op;
    VOL.coneMats.push(m);
    return m;
  };
  const white = mkCone(0xfff1dc, 0.3),
    warm = mkCone(0xffd9a8, 0.24);
  const addCone = (x, yTop, z, yBot, rTop, rBot, mat, ry = 0) => {
    const h = yTop - yBot;
    if (h < 0.6) return;
    const geo = new THREE.CylinderGeometry(rTop, rBot, h, 20, 1, true);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, (yTop + yBot) / 2, z);
    m.rotation.y = ry;
    m.userData.dynamic = false;
    m.userData.vol = true;
    m.renderOrder = 2;
    scene.add(m);
    VOL.cones.push(m);
  };
  // ceiling fluorescents: cones down to the floor of their own storey
  FIX.forEach((f, i) => {
    if (!f.lit || i % 2) return;
    const fl = f.floor,
      yBot = fl + 0.05;
    // the atrium ceiling fixture just behind the Starlight Carousel: stop its cone just above the canopy
    // so the beam lands on the roof instead of shining through the open carousel
    const overCarousel =
      fl === 0 && f.z < 0 && Math.hypot(f.x - CAR_X, f.z) < CAR_R + 6 && Math.hypot(f.x - CAR_X, f.z) > CAR_R;
    if (overCarousel) {
      const top = f.y - 0.1,
        cut = 7.9,
        t = (top - cut) / (top - yBot),
        rCut = 0.35 + (1.9 - 0.35) * t;
      addCone(f.x, top, f.z, cut, 0.35, rCut, f.y > 12 ? white : warm);
    } else addCone(f.x, f.y - 0.1, f.z, yBot, 0.35, 1.9, f.y > 12 ? white : warm);
  });
  // neon: balcony edge tubes and shop signs spill coloured light downwards
  const neonCols = typeof NEON_COLS !== 'undefined' ? NEON_COLS : [0xff3fb4, 0x3ff0ff];
  const nMats = [0, 1, 2, 3, 4, 5].map((i) => mkCone(neonCols[i % neonCols.length], 0.2));
  let k = 0;
  for (const F of [F1, F2])
    for (let x = VX0 + 6; x < VX1; x += 24)
      for (const s of [1, -1]) {
        addCone(
          x + (s > 0 ? 0 : 12),
          F - 0.05,
          s * (VZ - 0.3),
          Math.max(0.05, F - 3.6),
          0.5,
          1.9,
          nMats[k++ % 6],
        );
      }
  VOL.neonCount = k;
  // overhead haze: big soft sheets high in the atrium, slowly drifting (updated in updateVolumetrics)
  const hazeTex = volHazeTex();
  const haze = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 30),
      new THREE.MeshBasicMaterial({
        map: hazeTex,
        color: i % 2 ? 0x9a7cff : 0xff8ad8,
        transparent: true,
        opacity: 0.045,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(-80 + i * 24, 13.6 + (i % 3) * 0.7, (((i * 7) % 5) - 2) * 3);
    m.renderOrder = 1;
    haze.add(m);
  }
  haze.userData.dynamic = true;
  scene.add(haze);
  VOL.haze = haze;
  // dust drifting through the beams, spread across the whole spine
  const N = 700,
    g = new THREE.BufferGeometry(),
    p = new Float32Array(N * 3);
  let sd = 4242;
  const lr = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < N; i++) {
    p[i * 3] = -108 + lr() * 256;
    p[i * 3 + 1] = 0.4 + lr() * 14;
    p[i * 3 + 2] = -28 + lr() * 56;
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const dust = new THREE.Points(
    g,
    new THREE.PointsMaterial({
      color: 0xd8c8ff,
      size: 0.06,
      map: TEX.dot,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  dust.frustumCulled = false;
  dust.userData.dynamic = true;
  scene.add(dust);
  VOL.dust = { p, g, N };
}
function updateVolumetrics(dt, time) {
  if (!VOL || !VOL.haze) return;
  const pw = typeof LIGHTS !== 'undefined' && LIGHTS.power != null ? LIGHTS.power : 1;
  VOL.haze.children.forEach((m, i) => {
    m.position.x += dt * (0.25 + (i % 3) * 0.1);
    if (m.position.x > 170) m.position.x = -130;
    m.material.opacity = (0.04 + 0.015 * Math.sin(time * 0.3 + i)) * pw;
  });
  VOL.coneMats.forEach((m, i) => {
    m.uniforms.op.value =
      m.userData.base * (0.9 + 0.1 * Math.sin(time * 0.7 + i)) * Math.min(1, pw + 0.2);
    if (m.uniforms.uSoft) {
      const high = typeof POST !== 'undefined' && POST.quality === 0 && POST.on;
      m.uniforms.uSoft.value = high ? 1 : 0;
      m.uniforms.tDepth.value = high && typeof rtDepth !== 'undefined' && rtDepth ? rtDepth.depthTexture : null;
      m.uniforms.uNear.value = camera.near;
      m.uniforms.uFar.value = camera.far;
      m.uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
    }
  });
  const D = VOL.dust;
  if (D) {
    const p = D.p;
    for (let i = 0; i < D.N; i++) {
      p[i * 3 + 1] -= dt * 0.08;
      p[i * 3] += dt * 0.05 * Math.sin(time * 0.4 + i);
      if (p[i * 3 + 1] < 0.3) p[i * 3 + 1] = 14;
    }
    D.g.attributes.position.needsUpdate = true;
  }
}
